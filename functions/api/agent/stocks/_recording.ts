import {AuthError,hashToken} from '../../auth/_session';
import {normalizeSymbolForMarket,calculateEstimatedFee,calculateTradeTotal,calculateNetAmountTwd,DEFAULT_US_BROKER,DEFAULT_US_ORDER_CHANNEL} from '../../../../utils/investments';
import {investmentColumns,investmentFromDbRow,type StockAgentEnv,type StockActor} from './_shared';
import {calculatePortfolio} from '../../../../features/investments/portfolio';
import type {Investment} from '../../../../types';
type Input=Record<string,unknown>;
interface Draft {id:string;actor_key_hash:string;operation_key:string;payload_hash:string;fingerprint:string;trade_json:string;source_text:string;separate_trade:number;investment_id:string;created_at:number;expires_at:number;committed_at:number;execution_json:string;}
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function fail(message:string):never{throw new AuthError(400,message);}
function number(v:unknown,name:string,zero=false){if(typeof v!=='number'||!Number.isFinite(v)||v<(zero?0:0.000001)||v>1e12)fail(`${name}須為有效${zero?'非負':'正'}數`);return v as number;}
function text(v:unknown,name:string,max=100){if(typeof v!=='string'||!v.trim()||v.trim().length>max)fail(`請提供${name}`);return (v as string).trim();}
function object(raw:unknown,allowed:string[]):Input {if(!raw||typeof raw!=='object'||Array.isArray(raw))fail('請提供成交資料');const r=raw as Input;if(Object.keys(r).some(k=>!allowed.includes(k)))fail('含不支援的成交欄位');return r;}
function checkWriter(actor:StockActor){if(!actor.canRecordTrade)throw new AuthError(403,'目前憑證只有查詢權限，不能新增成交紀錄');}
export async function prepareTrade(env:StockAgentEnv,actor:StockActor,raw:unknown){
 checkWriter(actor);
 const r=object(raw,['action','sellStrategy','sellAllocations','operationKey','sourceText','ownerName','ownerId','stock','companyName','market','date','quantity','quantityUnit','amountKind','amount','feeAmount','unitPrice','fxRateToTwd','separateTrade']);
 const action=r.action;if(action!=='BUY'&&action!=='SELL')fail('請明確說明是買入或賣出成交紀錄');
 const operationKey=text(r.operationKey,'本次記錄編號',80);if(!/^[-\w]{8,80}$/.test(operationKey))fail('記錄編號須8–80位英數字、底線或連字號');
 const source=text(r.sourceText,'使用者原始記帳內容',2000);
 if(!(action==='BUY'?/(買|买|buy)/i:/(賣|卖|sell)/i).test(source))fail('原文沒有對應的已成交買入或賣出意思，請確認');
 if(action==='SELL'&&/成本/.test(source)&&!/(成交[價价]|[賣卖售][價价]|每股[\s$\d]|實收|实收|proceeds|sale price)/i.test(source))fail('賣出需要成交價格或實收金額，不能把買入成本當賣價');
 const evidence={unit_price:/(每股|單價|一股|per\s+share|unit\s+price)/i,gross_total:/(未扣費|扣費前|未含.{0,6}(費|手續)|不含.{0,6}(費|手續)|成交總額|gross|excluding\s+fee)/i,net_total:/(總成本|實付|實收|实收|扣費後|扣费后|含.{0,6}(費|手續)|net\s+total|including\s+fee|proceeds)/i};
 if(!Object.prototype.hasOwnProperty.call(evidence,String(r.amountKind))||!evidence[r.amountKind as keyof typeof evidence].test(source))fail('原文未明確說明成本是單價或總額，請先問清楚再記錄');
 const excludesFee=/(未含.{0,6}(費|手續)|不含.{0,6}(費|手續)|excluding\s+fee)/i.test(source),includesFee=/(?<!未|不)含.{0,6}(費|手續)|including\s+fee/i.test(source);
 if((r.amountKind==='net_total'&&excludesFee)||(r.amountKind==='gross_total'&&includesFee))fail('原文含費／未含費與金額模式相反，請核對成本意思');
 if(r.separateTrade===true&&!/(另外|另一筆|再.{0,3}一筆|separate|another)/i.test(source))fail('請先確認使用者明確表示是另外一筆成交');
 if(r.separateTrade!==undefined&&typeof r.separateTrade!=='boolean')fail('另外一筆交易標記格式錯誤');
 const requestHash=await hashToken(JSON.stringify(Object.keys(r).sort().map(k=>[k,r[k]])));
 const old=await env.DB.prepare('SELECT * FROM agent_stock_trade_drafts WHERE actor_key_hash=? AND operation_key=?').bind(actor.keyHash,operationKey).first<Draft>();
 if(old){if(old.payload_hash!==requestHash)throw new AuthError(409,'同一記錄編號已用於不同內容，請勿覆寫');if(old.committed_at&&!await env.DB.prepare('SELECT id FROM investments WHERE id=?').bind(old.investment_id).first())throw new AuthError(410,'此筆已刪除，不會自動重建');return draftView(old);}
 const owners=await env.DB.prepare('SELECT id,name FROM children').all<{id:string;name:string}>();
 const ownerName=r.ownerName===undefined?'':text(r.ownerName,'持有人姓名');
 const ownerId=r.ownerId===undefined?'':text(r.ownerId,'持有人編號',80);
 if(!ownerName&&!ownerId)fail('請先確認是哪位持有人買入');
 const matches=owners.results.filter(o=>(!ownerId||o.id===ownerId)&&(!ownerName||o.name===ownerName));
 if(matches.length!==1)fail(matches.length?'姓名相同，請補充正確持有人編號':'找不到對應持有人，請使用網站既有姓名，不能自行新增人物');
 const owner=matches[0];const stock=text(r.stock,'股票名稱或代號');
 if(r.market!==undefined&&!['TW','US'].includes(String(r.market)))fail('市場限TW或US');
 const [quotes,history]=await Promise.all([
  env.DB.prepare('SELECT symbol,company_name,market FROM prices').all<any>(),
  env.DB.prepare('SELECT DISTINCT symbol,company_name,market FROM investments').all<any>(),
 ]);
 const candidates=new Map<string,{symbol:string;companyName:string;market:'TW'|'US'}>();
 for(const row of [...history.results,...quotes.results]){const market=row.market==='US'?'US':'TW',symbol=normalizeSymbolForMarket(row.symbol,market);if((!r.market||r.market===market)&&(String(row.company_name).trim()===stock||normalizeSymbolForMarket(stock,market)===symbol))candidates.set(market+':'+symbol,{symbol,companyName:String(row.company_name).trim()||symbol,market});}
 if(candidates.size>1)fail('股票名稱或代號對應多個市場，請補充市場與正確代號');
 let chosen=[...candidates.values()][0];
 if(!chosen){if(!r.market||!r.companyName||!/^([0-9]{4,6}|[A-Za-z][A-Za-z0-9.-]{0,14})$/.test(stock))fail('無法確認股票，請補充市場、股票代號及名稱；不可猜測');chosen={market:r.market as 'TW'|'US',symbol:normalizeSymbolForMarket(stock,r.market as 'TW'|'US'),companyName:text(r.companyName,'股票名稱')};}
 const market=chosen.market;
 const day=r.date===undefined?today():text(r.date,'成交日期',10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day+'T00:00:00Z').toISOString().slice(0,10)!==day||day>today())fail('請提供已發生成交的有效日期，不能預先記錄未來交易');
 const qty=number(r.quantity,'數量');if(!['shares','lots'].includes(String(r.quantityUnit)))fail('請說明數量是股或張');
 if(market==='US'&&r.quantityUnit==='lots')fail('美股請以股數提供，不能使用台股張數');
 const quantity=qty*(r.quantityUnit==='lots'?1000:1);
 if(quantity>1e9||(market==='TW'&&!Number.isInteger(quantity)))fail('台股轉換後須為整數股，且股數不能超過上限');
 const amount=number(r.amount,'金額');
 if(!['unit_price','gross_total','net_total'].includes(String(r.amountKind)))fail('請確認成本是每股單價、未含費成交總額，或已含費總成本');
 const explicitFee=r.feeAmount===undefined?undefined:number(r.feeAmount,'手續費',true);
 const explicitPrice=r.unitPrice===undefined?undefined:number(r.unitPrice,'成交單價');
 let price:number,feeAmount:number,totalAmount:number,feeSource:string;
 if(r.amountKind==='net_total'){
  if(explicitFee===undefined&&explicitPrice===undefined)fail('已含費總成本還需補充成交單價或手續費，才能正確保存成交單價');
  price=explicitPrice??(amount+(action==='SELL'?1:-1)*explicitFee!)/quantity;feeAmount=explicitFee??(action==='SELL'?quantity*price-amount:amount-quantity*price);
  if(price<=0||feeAmount<0||Math.abs(quantity*price+(action==='SELL'?-1:1)*feeAmount-amount)>0.000001)fail('單價、股數、手續費與已含費總成本不一致，請核對');
  totalAmount=amount;feeSource=explicitFee===undefined?'由明確總成本及單價推算':'使用者提供';
 }else{
  if(explicitPrice!==undefined)fail('此金額模式不需另外提供單價，避免兩個單價衝突');
  price=r.amountKind==='unit_price'?amount:amount/quantity;
  feeAmount=explicitFee??calculateEstimatedFee({market,action,quantity,price,broker:market==='US'?DEFAULT_US_BROKER:'',orderChannel:DEFAULT_US_ORDER_CHANNEL});
  totalAmount=calculateTradeTotal({market,action,quantity,price,feeAmount});feeSource=explicitFee===undefined?'沿用網站預估費用，非券商實際對帳':'使用者提供';
 }
 if(feeAmount>=quantity*price)fail('手續費異常，請核對金額');
 const fx=market==='TW'?1:number(r.fxRateToTwd,'美股成交換算台幣匯率');
 if(market==='TW'&&r.fxRateToTwd!==undefined&&r.fxRateToTwd!==1)fail('台股台幣不應套用外幣匯率');
 const trade:Investment={id:'hermes-trade-'+Date.now()+'-'+crypto.randomUUID(),childId:owner.id,date:day,market,symbol:chosen.symbol,companyName:chosen.companyName,quantity,price,totalAmount,action,broker:market==='US'?DEFAULT_US_BROKER:'',orderChannel:DEFAULT_US_ORDER_CHANNEL,tradeCurrency:market==='US'?'USD':'TWD',settlementCurrency:'TWD',fxRateToTwd:fx,feeAmount,feeCurrency:market==='US'?'USD':'TWD',netAmountTwd:calculateNetAmountTwd({market,totalAmount,fxRateToTwd:fx})};
 if(action==='BUY'&&(r.sellStrategy!==undefined||r.sellAllocations!==undefined))fail('買入不能指定賣出批次');
 if(action==='SELL'){if(r.sellStrategy!==undefined&&!['FIFO','LOWEST_COST','SPECIFIC'].includes(String(r.sellStrategy)))fail('賣出策略不支援');trade.sellStrategy=(r.sellStrategy||'FIFO') as Investment['sellStrategy'];if(trade.sellStrategy==='SPECIFIC'){if(!Array.isArray(r.sellAllocations)||!r.sellAllocations.length)fail('請補充指定買入批次及各批賣出股數');const allocations=r.sellAllocations.map(a=>{const v=object(a,['lotId','quantity']);return {lotId:text(v.lotId,'買入批次編號',100),quantity:number(v.quantity,'批次賣出股數')};});trade.sellAllocations=JSON.stringify(allocations);}else if(r.sellAllocations!==undefined)fail('非指定批次策略不能帶入批次分配');}
 const validation=await validateTrade(env,trade);
 const canonical={...trade,id:undefined};const fingerprint=await hashToken(JSON.stringify(canonical));
 const duplicate=await env.DB.prepare('SELECT d.* FROM agent_stock_trade_drafts d JOIN investments i ON i.id=d.investment_id WHERE d.fingerprint=? AND d.committed_at>? ORDER BY d.committed_at DESC LIMIT 1').bind(fingerprint,Date.now()-86400000).first<Draft>();
 if(duplicate&&!r.separateTrade)return {status:'needs_clarification',reason:'最近已記錄相同成交，可能是重送。只有使用者明確表示是另外一筆成交，才可separateTrade=true。',existingInvestmentId:duplicate.investment_id,summary:JSON.parse(duplicate.trade_json).summary};
 const now=Date.now(),id=crypto.randomUUID();
 const saved={trade,summary:{action,ownerId:owner.id,ownerName:owner.name,date:day,market,symbol:trade.symbol,companyName:trade.companyName,quantity,unitPrice:price,currency:trade.tradeCurrency,feeAmount,feeSource,totalAmount,totalAmountTwd:trade.netAmountTwd,amountKind:r.amountKind,quantityInput:qty,quantityUnit:r.quantityUnit,sellStrategy:trade.sellStrategy,...validation.execution}};
 await env.DB.prepare('INSERT INTO agent_stock_trade_drafts(id,actor_key_hash,operation_key,payload_hash,fingerprint,trade_json,source_text,separate_trade,investment_id,created_at,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(actor_key_hash,operation_key) DO NOTHING').bind(id,actor.keyHash,operationKey,requestHash,fingerprint,JSON.stringify(saved),source,r.separateTrade?1:0,trade.id,now,now+900000).run();
 const row=await env.DB.prepare('SELECT * FROM agent_stock_trade_drafts WHERE actor_key_hash=? AND operation_key=?').bind(actor.keyHash,operationKey).first<Draft>();
 if(!row||row.payload_hash!==requestHash)throw new AuthError(409,'記錄編號內容衝突，未新增成交');
 return draftView(row);
}
function draftView(row:Draft){if(!row.committed_at&&row.expires_at<=Date.now())throw new AuthError(410,'記錄草稿已過期，請使用新編號重新整理內容');return {status:row.committed_at?'recorded':'ready',draftId:row.id,investmentId:row.committed_at?row.investment_id:undefined,expiresAt:row.expires_at,summary:{...JSON.parse(row.trade_json).summary,...(row.committed_at?JSON.parse(row.execution_json||'{}'):{})}};}
export async function recordTrade(env:StockAgentEnv,actor:StockActor,raw:unknown){
 checkWriter(actor);const r=object(raw,['draftId']),id=text(r.draftId,'草稿編號',80);
 const row=await env.DB.prepare('SELECT * FROM agent_stock_trade_drafts WHERE id=? AND actor_key_hash=?').bind(id,actor.keyHash).first<Draft>();
 if(!row)throw new AuthError(404,'找不到本憑證的成交草稿');
 const existing=await env.DB.prepare('SELECT id FROM investments WHERE id=?').bind(row.investment_id).first();
 if(row.committed_at){if(!existing)throw new AuthError(410,'此筆先前已記錄但現已刪除，不會自動重建');return {...draftView(row),replayed:true};}
 if(row.expires_at<=Date.now())throw new AuthError(410,'記錄草稿已過期，請重新整理');
 const {trade:t,summary}=JSON.parse(row.trade_json) as {trade:Investment;summary:{ownerName:string}};const validation=await validateTrade(env,t);const now=Date.now();
 const eligible='EXISTS(SELECT 1 FROM agent_stock_trade_drafts WHERE id=? AND actor_key_hash=? AND committed_at=0 AND expires_at>?) AND EXISTS(SELECT 1 FROM children WHERE id=? AND name=?) AND EXISTS(SELECT 1 FROM agent_stock_recording_state WHERE id=1 AND revision=?) AND (?=1 OR NOT EXISTS(SELECT 1 FROM agent_stock_trade_drafts WHERE fingerprint=? AND committed_at>?))';
 const storedSymbol=t.market==='US'?t.symbol+'.US':t.symbol;
 const batch=await env.DB.batch([
  env.DB.prepare(`INSERT INTO investments(id,child_id,date,market,symbol,company_name,quantity,price,total_amount,action,broker,order_channel,trade_currency,settlement_currency,fx_rate_to_twd,fee_amount,fee_currency,net_amount_twd,sell_strategy,sell_allocations,updated_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE ${eligible}`).bind(t.id,t.childId,t.date,t.market,t.symbol,t.companyName,t.quantity,t.price,t.totalAmount,t.action,t.broker,t.orderChannel,t.tradeCurrency,t.settlementCurrency,t.fxRateToTwd,t.feeAmount,t.feeCurrency,t.netAmountTwd,t.sellStrategy||'',t.sellAllocations||'',new Date(now).toISOString(),row.id,actor.keyHash,now,t.childId,summary.ownerName,validation.revision,row.separate_trade,row.fingerprint,now-86400000),
  env.DB.prepare("INSERT INTO prices(symbol,company_name,market,currency,price,fx_rate_to_twd,updated_at) SELECT ?,?,?,?,0,?,'' WHERE ?='BUY' AND EXISTS(SELECT 1 FROM investments WHERE id=?) AND NOT EXISTS(SELECT 1 FROM prices WHERE market=? AND UPPER(symbol) IN (?,?,?,?,?))").bind(storedSymbol,t.companyName,t.market,t.tradeCurrency,t.fxRateToTwd,t.action,t.id,t.market,t.symbol,t.symbol+'.TW',t.symbol+'.TWO',t.symbol+'.US',t.symbol+'.NASDAQ'),
  env.DB.prepare('UPDATE agent_stock_trade_drafts SET committed_at=?,execution_json=? WHERE id=? AND actor_key_hash=? AND committed_at=0 AND EXISTS(SELECT 1 FROM investments WHERE id=investment_id)').bind(now,JSON.stringify(validation.execution),row.id,actor.keyHash),
 ]);
 const done=await env.DB.prepare('SELECT * FROM agent_stock_trade_drafts WHERE id=?').bind(row.id).first<Draft>();
 if(!done?.committed_at)throw new AuthError(409,'沒有新增：可能有其他成交剛更新、相同紀錄重複，或持有人資料已變更；請先查詢核對');
 return {...draftView(done),replayed:batch[0].meta.changes===0};
}

async function validateTrade(env:StockAgentEnv,trade:Investment){
 const data=await env.DB.batch([env.DB.prepare('SELECT revision FROM agent_stock_recording_state WHERE id=1'),env.DB.prepare(`SELECT ${investmentColumns} FROM investments WHERE child_id=? ORDER BY date,id LIMIT 10001`).bind(trade.childId)]);
 if(data[1].results.length>10000)throw new AuthError(503,'歷史超過完整驗證上限，未新增成交');
 const revision=Number((data[0].results[0] as any)?.revision);if(!Number.isFinite(revision))throw new AuthError(503,'成交版本驗證尚未設定');
 const history=data[1].results.map(investmentFromDbRow).filter(t=>t.id!==trade.id&&t.market===trade.market&&t.symbol===trade.symbol);
 if(trade.market==='US'&&history.some(t=>Number(t.fxRateToTwd||0)<=0||Number(t.netAmountTwd||0)<=0))throw new AuthError(409,'既有美股成交匯率或台幣成本缺漏，請先核對，不會猜測成本');
 const result=calculatePortfolio([...history,trade],new Map(),0);
 if(result.issues.length)throw new AuthError(409,'成交日期或批次驗證未通過：'+result.issues[0].reason+'；不會新增或猜測成本');
 const event=result.realizedEvents.find(e=>e.tradeId===trade.id);
 return {revision,execution:event?{costBasis:event.costBasisTrade,costBasisTwd:event.costBasisTwd,realizedPnl:event.realizedPnlTrade,realizedPnlTwd:event.realizedPnlTwd,matchedLots:event.matchedLots}:{}};
}
