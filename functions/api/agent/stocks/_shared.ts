import {AuthError, authSafe, authJson, hashToken, sameOrigin, type WebsiteAuthEnv} from '../../auth/_session';
import {normalizeInvestment, normalizePrice, normalizeSymbolForMarket} from '../../../../utils/investments';
import {calculatePortfolio} from '../../../../features/investments/portfolio';
export {authSafe,authJson,AuthError};
export interface StockAgentEnv extends WebsiteAuthEnv {HERMES_STOCKS_KEY_HASH?:string; HERMES_STOCKS_KEY_EXPIRES_AT?:string;HERMES_STOCKS_RECORD_KEY_HASH?:string;HERMES_STOCKS_RECORD_KEY_EXPIRES_AT?:string;}
export interface StockActor {keyHash:string;canRecordTrade:boolean;}
export async function authorize(request:Request,env:StockAgentEnv) {
 sameOrigin(request);
 const grants=[{hash:env.HERMES_STOCKS_KEY_HASH||'',expires:Date.parse(env.HERMES_STOCKS_KEY_EXPIRES_AT||''),canRecordTrade:false},{hash:env.HERMES_STOCKS_RECORD_KEY_HASH||'',expires:Date.parse(env.HERMES_STOCKS_RECORD_KEY_EXPIRES_AT||''),canRecordTrade:true}].filter(g=>/^[a-f0-9]{64}$/.test(g.hash)&&Number.isFinite(g.expires));
 if(!grants.length)throw new AuthError(503,'股票助理尚未設定');
 const token=/^Bearer ([-\w]{43,128})$/.exec(request.headers.get('Authorization')||'')?.[1];
 if(token){const keyHash=await hashToken(token),grant=grants.find(g=>g.hash===keyHash&&g.expires>Date.now());if(grant)return {keyHash,canRecordTrade:grant.canRecordTrade};}
 throw new AuthError(401,'股票助理授權無效或已過期');
}
export interface Filters {ownerId?:string; market?:'TW'|'US';symbol?:string;from?:string;to?:string;offset?:number;limit?:number;}
function validDate(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
export function filters(raw:unknown,kind:string):Filters {
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new AuthError(400,'查詢參數需為物件');
 const r=raw as Record<string,unknown>,keys=kind==='trades'?['ownerId','market','symbol','from','to','offset','limit']:['ownerId','market','symbol'];
 if(Object.keys(r).some(k=>!keys.includes(k)))throw new AuthError(400,'不支援的查詢參數');
 const out:Filters={};
 for(const k of ['ownerId','symbol'] as const)if(r[k]!==undefined){if(typeof r[k]!=='string'||!/^[-\w.]{1,80}$/.test(r[k] as string))throw new AuthError(400,'人物或股票代碼格式錯誤');out[k]=r[k] as string;}
 if(r.market!==undefined){if(!['TW','US'].includes(String(r.market)))throw new AuthError(400,'市場限TW或US');out.market=r.market as 'TW'|'US';}
 for(const k of ['from','to'] as const)if(r[k]!==undefined){if(typeof r[k]!=='string'||!validDate(r[k] as string))throw new AuthError(400,'日期格式錯誤');out[k]=r[k] as string;}
 if(out.from&&out.to&&out.from>out.to)throw new AuthError(400,'起日不能晚於迄日');
 for(const k of ['offset','limit'] as const)if(r[k]!==undefined){if(!Number.isInteger(r[k])||Number(r[k])<(k==='limit'?1:0)||Number(r[k])>(k==='limit'?200:10000))throw new AuthError(400,'分頁參數錯誤');out[k]=Number(r[k]);}
 return out;
}
export const investmentColumns='id,child_id,date,market,symbol,company_name,quantity,price,total_amount,action,broker,order_channel,trade_currency,settlement_currency,fx_rate_to_twd,fee_amount,fee_currency,net_amount_twd,sell_strategy,sell_allocations';
export const investmentFromDbRow=(r:any)=>normalizeInvestment({id:r.id,childId:r.child_id,date:r.date,market:r.market,symbol:r.symbol,companyName:r.company_name,quantity:r.quantity,price:r.price,totalAmount:r.total_amount,action:r.action,broker:r.broker,orderChannel:r.order_channel,tradeCurrency:r.trade_currency,settlementCurrency:r.settlement_currency,fxRateToTwd:r.fx_rate_to_twd,feeAmount:r.fee_amount,feeCurrency:r.fee_currency,netAmountTwd:r.net_amount_twd,sellStrategy:r.sell_strategy,sellAllocations:r.sell_allocations});
export async function queryStocks(env:StockAgentEnv,kind:string,raw:unknown) {
 if(!['portfolio','trades','prices'].includes(kind))throw new AuthError(404,'找不到股票查詢');
 const f=filters(raw,kind);
 const results=await env.DB.batch([
  env.DB.prepare(`SELECT ${investmentColumns} FROM investments ORDER BY date ASC,id ASC LIMIT 10001`),
  env.DB.prepare('SELECT symbol,company_name,market,currency,price,fx_rate_to_twd,updated_at FROM prices ORDER BY symbol LIMIT 10001'),
  env.DB.prepare('SELECT id,name FROM children ORDER BY id'),
  env.DB.prepare('SELECT usd_twd_reference_rate,usd_twd_reference_updated_at FROM app_settings WHERE id=1'),
 ]);
 if(results[0].results.length>10000||results[1].results.length>10000)throw new AuthError(503,'資料超過本版完整計算上限，未回傳部分統計');
 const owners=results[2].results.map((r:any)=>({id:String(r.id),name:String(r.name||'')}));
 if(f.ownerId&&!owners.some(o=>o.id===f.ownerId))throw new AuthError(404,'找不到持有人');
 const match=(r:any)=> (!f.market||r.market===f.market)&&(!f.symbol||r.symbol===normalizeSymbolForMarket(f.symbol,r.market));
 const trades=results[0].results.map(investmentFromDbRow).filter(r=>(!f.ownerId||r.childId===f.ownerId)&&match(r));
 const tradeKeys=new Set(trades.map(t=>t.market+':'+t.symbol));
 const prices=results[1].results.map((r:any)=>normalizePrice({symbol:r.symbol,companyName:r.company_name,market:r.market,currency:r.currency,price:r.price,fxRateToTwd:r.fx_rate_to_twd,updatedAt:r.updated_at})).filter(match).filter(p=>f.symbol||tradeKeys.has(p.market+':'+p.symbol));
 const reference:any=results[3].results[0]||{};
 const base={source:'KidsLedger',generatedAt:new Date().toISOString(),filters:f,currency:'TWD',priceMeaning:'網站保存的行情快照，不保證即時；查詢不觸發更新。',owners:owners.filter(o=>!f.ownerId||o.id===f.ownerId)};
 if(kind==='prices')return {...base,prices};
 if(kind==='trades'){
  const rows=trades.filter(t=>(!f.from||t.date>=f.from)&&(!f.to||t.date<=f.to)).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
  const offset=f.offset||0,limit=f.limit||100;
  return {...base,total:rows.length,trades:rows.slice(offset,offset+limit),nextOffset:offset+limit<rows.length?offset+limit:null};
 }
 const priceMap=new Map(prices.map(p=>[p.market+':'+p.symbol,p]));
 const groups=[...new Set(trades.map(t=>t.childId))].map(ownerId=>{
  const rows=trades.filter(t=>t.childId===ownerId),p=calculatePortfolio(rows,priceMap,Number(reference.usd_twd_reference_rate)||0);
  return {ownerId,ownerName:owners.find(o=>o.id===ownerId)?.name||ownerId,holdings:p.holdings,lots:Object.fromEntries(p.lotDetailsByKey),realizedPnlTwd:p.totalRealizedPnlTwd,unrealizedPnlTwd:p.totalUnrealizedPnlTwd};
 });
 const warnings:string[]=[];
 for(const g of groups)for(const h of g.holdings){if(h.marketPriceTrade<=0)warnings.push(`${g.ownerId}/${h.market}:${h.symbol}缺股價；未實現損益不可視為0元。`);if(h.market==='US'&&h.currentFxRateToTwd<=0)warnings.push(`${g.ownerId}/US:${h.symbol}缺估值匯率，台幣估值不可用。`);}
 const invalidOwners=new Set<string>();
 for(const g of groups){
  const own=trades.filter(t=>t.childId===g.ownerId), expected=new Map<string,number>();
  for(const t of own){const key=t.market+':'+t.symbol;expected.set(key,(expected.get(key)||0)+(t.action==='BUY'?t.quantity:-t.quantity));if(!['BUY','SELL'].includes(t.action)||!Number.isFinite(t.quantity)||t.quantity<=0||!Number.isFinite(t.totalAmount))invalidOwners.add(g.ownerId);}
  for(const [key,quantity] of expected){const actual=g.holdings.find(h=>h.key===key)?.shares||0;if(quantity<0||Math.abs(actual-quantity)>0.000001)invalidOwners.add(g.ownerId);}
  if(invalidOwners.has(g.ownerId))warnings.push(`${g.ownerId}成交或指定批次數量無法完整對應，損益暫不作可靠統計。`);
 }
 const safeGroups=groups.map(g=>{const invalidFx=trades.some(t=>t.childId===g.ownerId&&t.market==='US'&&Number(t.fxRateToTwd||0)<=0);if(invalidFx)warnings.push(`${g.ownerId}含缺少成交匯率的美股，已實現台幣損益不可用。`);return {...g,unrealizedPnlTwd:invalidOwners.has(g.ownerId)?null:g.unrealizedPnlTwd,lots:Object.fromEntries(Object.entries(g.lots).map(([k,lots])=>[k,lots.map(l=>{const ok=!invalidOwners.has(g.ownerId)&&l.marketPriceTrade>0&&(l.market!=='US'||l.currentFxRateToTwd>0);return {...l,valuationAvailable:ok,unrealizedPnlTwd:ok?l.unrealizedPnlTwd:null,unrealizedReturnPct:ok?l.unrealizedReturnPct:null};})])),realizedPnlTwd:invalidFx||invalidOwners.has(g.ownerId)?null:g.realizedPnlTwd,holdings:g.holdings.map(h=>{const ok=!invalidOwners.has(g.ownerId)&&h.marketPriceTrade>0&&(h.market!=='US'||h.currentFxRateToTwd>0);return {...h,valuationAvailable:ok,marketValueTwd:ok?h.marketValueTwd:null,unrealizedPnlTwd:ok?h.unrealizedPnlTwd:null,unrealizedReturnPct:ok?h.unrealizedReturnPct:null};})};});
 return {...base,groups:safeGroups,prices,referenceFx:{rate:Number(reference.usd_twd_reference_rate)||null,updatedAt:String(reference.usd_twd_reference_updated_at||'')},warnings,pnlMeaning:'沿用網站：買入成本含費用、已實現使用實際賣出淨額；未實現估計扣賣出費用。持倉重建使用全部歷史，非只看查詢期間。',totals:{realizedPnlTwd:safeGroups.some(g=>g.realizedPnlTwd===null)?null:groups.reduce((n,g)=>n+g.realizedPnlTwd,0),unrealizedPnlTwd:warnings.length?null:groups.reduce((n,g)=>n+g.unrealizedPnlTwd,0)}};
}
