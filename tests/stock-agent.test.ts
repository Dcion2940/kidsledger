import {test,beforeEach,afterEach} from 'node:test';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
import {SqliteD1} from './helpers/sqlite-d1';
import {authorize,queryStocks,filters} from '../functions/api/agent/stocks/_shared';
import {onRequest as mcp} from '../functions/api/agent/stocks/mcp';
import {onRequest as rest} from '../functions/api/agent/stocks/[query]';
import {onRequest as middleware} from '../functions/api/_middleware';
import {hashToken} from '../functions/api/auth/_session';
import {prepareTrade,recordTrade} from '../functions/api/agent/stocks/_recording';
const writeToken='fixture-buy-token-'+'w'.repeat(40);
let db:SqliteD1,env:any;const token='fixture-stock-agent-key-'+'x'.repeat(32);
beforeEach(async()=>{db=new SqliteD1();env={DB:db,APP_AUTH_ENFORCE:'1',HOUSEHOLD_LEDGER_MEMBERS:'alice@example.test',HERMES_STOCKS_KEY_HASH:await hashToken(token),HERMES_STOCKS_KEY_EXPIRES_AT:new Date(Date.now()+86400000).toISOString()};db.db.exec(`
 CREATE TABLE children(id TEXT PRIMARY KEY,name TEXT);INSERT INTO children VALUES('a','甲'),('b','乙');
 CREATE TABLE app_settings(id INTEGER PRIMARY KEY,usd_twd_reference_rate REAL,usd_twd_reference_updated_at TEXT);INSERT INTO app_settings VALUES(1,32,'2026-12-14T00:00:00Z');
 CREATE TABLE investments(id TEXT PRIMARY KEY,child_id TEXT,date TEXT,market TEXT,symbol TEXT,company_name TEXT,quantity REAL,price REAL,total_amount REAL,action TEXT,broker TEXT,order_channel TEXT,trade_currency TEXT,settlement_currency TEXT,fx_rate_to_twd REAL,fee_amount REAL,fee_currency TEXT,net_amount_twd REAL,sell_strategy TEXT,sell_allocations TEXT);
 CREATE TABLE prices(symbol TEXT PRIMARY KEY,company_name TEXT,market TEXT,currency TEXT,price REAL,fx_rate_to_twd REAL,updated_at TEXT);
 INSERT INTO prices VALUES('2330.TW','台積電','TW','TWD',130,1,'2026-12-14T00:00:00Z'),('AAPL','蘋果','US','USD',120,32,'2026-12-13T20:00:00Z');
 `);function trade(id:string,owner:string,date:string,symbol:string,market:string,q:number,amount:number,action='BUY',strategy='FIFO',allocation=''){
 db.db.prepare('INSERT INTO investments VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,owner,date,market,symbol,'fixture',q,amount/q,amount,action,'','ELECTRONIC',market==='US'?'USD':'TWD','TWD',market==='US'?30:1,0,market==='US'?'USD':'TWD',market==='US'?amount*30:amount,strategy,allocation);
 }trade('buy1','a','2026-01-01','2330.TW','TW',10,1000);trade('buy2','a','2026-02-01','2330.TW','TW',10,800);trade('sell1','a','2026-03-01','2330.TW','TW',5,600,'SELL');trade('buy-b','b','2026-01-01','2330.TW','TW',2,200);trade('buy-us','a','2026-01-01','AAPL','US',2,200);
 db.db.exec("ALTER TABLE investments ADD COLUMN updated_at TEXT DEFAULT '';");
 db.db.exec(readFileSync('migrations/0026_create_agent_stock_buy_drafts.sql','utf8'));db.db.exec(readFileSync('migrations/0027_extend_agent_stock_recording.sql','utf8'));
 env.HERMES_STOCKS_RECORD_KEY_HASH=await hashToken(writeToken);env.HERMES_STOCKS_RECORD_KEY_EXPIRES_AT=new Date(Date.now()+86400000).toISOString();
});afterEach(()=>db.db.close());
function request(path='mcp',body?:unknown,key=token,origin?:string){return new Request('https://fixture.test/api/agent/stocks/'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+key,...(body!==undefined?{'Content-Type':'application/json'}:{}),...(origin?{Origin:origin}:{})},body:body===undefined?undefined:JSON.stringify(body)});}
async function rpc(method:string,params?:unknown,key=token){const response=await mcp({request:request('mcp',{jsonrpc:'2.0',id:1,method,params},key),env} as any);return {status:response.status,data:await response.json() as any};}
test('dedicated expiring key fails closed; browser session and legacy keys are not accepted',async()=>{
 await authorize(request(),env);await assert.rejects(authorize(request('portfolio',undefined,'wrong'),env));
 await assert.rejects(authorize(request('portfolio',undefined,token,'https://evil.test'),env));
 env.HERMES_STOCKS_KEY_EXPIRES_AT='2020-01-01';await assert.rejects(authorize(request(),env));delete env.HERMES_STOCKS_KEY_HASH;await assert.rejects(authorize(request(),env));
});
test('portfolio keeps owners separate, uses full history and original fee/FX rules',async()=>{
 const r:any=await queryStocks(env,'portfolio',{});assert.equal(r.groups.length,2);
 const a=r.groups.find((g:any)=>g.ownerId==='a'),tw=a.holdings.find((h:any)=>h.market==='TW'),us=a.holdings.find((h:any)=>h.market==='US');
 assert.equal(tw.shares,15);assert.equal(tw.costBasisTwd,1300);assert.equal(tw.realizedPnlTwd,100);assert.equal(tw.unrealizedPnlTwd,641);assert.equal(us.marketValueTwd,7680);assert.equal(a.realizedPnlTwd,100);
 const filtered:any=await queryStocks(env,'portfolio',{ownerId:'a',symbol:'2330.TW',market:'TW'});assert.equal(filtered.groups[0].holdings.length,1);assert.equal(filtered.groups[0].holdings[0].shares,15);
});
test('FIFO, lowest cost and specific allocations retain original lot matching',async()=>{
 for(const [strategy,allocation,cost,realized] of [['LOWEST_COST','',1400,200],['SPECIFIC','[{"lotId":"buy2","quantity":5}]',1400,200]] as const){db.db.prepare('UPDATE investments SET sell_strategy=?,sell_allocations=? WHERE id=?').run(strategy,allocation,'sell1');const r:any=await queryStocks(env,'portfolio',{ownerId:'a',market:'TW'});assert.equal(r.groups[0].holdings[0].costBasisTwd,cost);assert.equal(r.totals.realizedPnlTwd,realized);}
});
test('trade dates, pagination and invalid parameters are explicit; prices carry timestamps',async()=>{
 const r:any=await queryStocks(env,'trades',{ownerId:'a',from:'2026-02-01',to:'2026-03-01',limit:1});assert.equal(r.total,2);assert.equal(r.trades[0].id,'sell1');assert.equal(r.nextOffset,1);
 const next:any=await queryStocks(env,'trades',{ownerId:'a',from:'2026-02-01',to:'2026-03-01',offset:1,limit:1});assert.equal(next.trades[0].id,'buy2');assert.equal(next.nextOffset,null);
 for(const v of [{from:'2026-99-01'},{from:'2026-02-30'},{limit:0},{limit:201},{sql:'DROP TABLE investments'},{symbol:'2330;DROP'}])assert.throws(()=>filters(v,'trades'));
 await assert.rejects(queryStocks(env,'portfolio',{from:'2026-01-01'}));await assert.rejects(queryStocks(env,'portfolio',{ownerId:'missing'}));
 const prices:any=await queryStocks(env,'prices',{symbol:'2330'});assert.equal(prices.prices.length,1);assert.equal(prices.prices[0].updatedAt,'2026-12-14T00:00:00Z');
});
test('missing prices or FX cannot silently become zero profit',async()=>{
 db.db.exec("DELETE FROM prices WHERE market='TW'");const r:any=await queryStocks(env,'portfolio',{});assert.ok(r.warnings.length);assert.equal(r.totals.unrealizedPnlTwd,null);assert.equal(r.groups[0].holdings.find((h:any)=>h.market==='TW').unrealizedPnlTwd,null);
 db.db.exec("UPDATE investments SET fx_rate_to_twd=0,net_amount_twd=0 WHERE market='US'");const bad:any=await queryStocks(env,'portfolio',{});assert.equal(bad.totals.realizedPnlTwd,null);
});
test('MCP initializes, exposes only three read tools and rejects unknown actions',async()=>{
 assert.equal((await rpc('initialize',{protocolVersion:'2025-03-26'})).data.result.protocolVersion,'2025-03-26');
 const list=await rpc('tools/list');assert.equal(list.data.result.tools.length,3);assert.ok(list.data.result.tools.every((t:any)=>t.annotations.readOnlyHint));
 const portfolio=await rpc('tools/call',{name:'stocks_portfolio',arguments:{ownerId:'a'}});assert.equal(portfolio.data.result.isError,false);
 const denied=await rpc('tools/call',{name:'write_file',arguments:{}});assert.equal(denied.data.error.code,-32602);
 assert.equal((await rpc('tools/call',{name:'stocks_trades',arguments:{sql:'SELECT *'}})).data.result.isError,true);
});
test('all queries perform zero database writes, REST denies mutations, token cannot access other APIs',async()=>{
 const before=db.db.prepare('SELECT total_changes() AS n').get()!.n;
 for(const kind of ['portfolio','trades','prices'])await queryStocks(env,kind,{});
 await rpc('tools/list');await rpc('tools/call',{name:'stocks_portfolio',arguments:{}});
 assert.equal(db.db.prepare('SELECT total_changes() AS n').get()!.n,before);
 assert.equal((await rest({request:request('portfolio',{}),env,params:{query:'portfolio'}} as any)).status,405);
 for(const path of ['investments','prices','settings','household-ledger/entries','calendar/status']){const r=await middleware({request:new Request('https://fixture.test/api/'+path,{headers:{Authorization:'Bearer '+token}}),env,data:{},next:async()=>Response.json({})} as any);assert.equal(r.status,401,path);}
});

test('oversells and unmatched specific lots are reported, not represented as reliable profit',async()=>{
 db.db.exec("UPDATE investments SET quantity=100 WHERE id='sell1'");const r:any=await queryStocks(env,'portfolio',{ownerId:'a'});assert.ok(r.warnings.some((w:string)=>w.includes('批次')));assert.equal(r.totals.realizedPnlTwd,null);assert.equal(r.totals.unrealizedPnlTwd,null);
});

const input=()=>({action:'BUY',operationKey:'fixture-command-001',sourceText:'甲今天買台積電2股，每股100元，手續費1元，請記錄',ownerName:'甲',stock:'台積電',quantity:2,quantityUnit:'shares',amountKind:'unit_price',amount:100,feeAmount:1});
const writer=()=>authorize(request('mcp',undefined,writeToken),env);
test('record grant exposes only prepare/record, read token still has three tools and cannot write',async()=>{
 const reader=await authorize(request(),env);await assert.rejects(prepareTrade(env,reader,input()),/查詢權限/);
 assert.equal((await rpc('tools/list')).data.result.tools.length,3);assert.equal((await rpc('tools/list',undefined,writeToken)).data.result.tools.length,5);
 const denied=await rpc('tools/call',{name:'stocks_prepare_trade',arguments:input()});assert.equal(denied.data.error.code,-32602);
});
test('preparation does not add investment; recording adds exact BUY once and retains audit source',async()=>{
 const actor=await writer(),count=()=>db.db.prepare('SELECT COUNT(*) AS n FROM investments').get()!.n;
 const before=count(),draft:any=await prepareTrade(env,actor,input());assert.equal(draft.status,'ready');assert.equal(count(),before);assert.equal(draft.summary.totalAmount,201);
 const saved:any=await recordTrade(env,actor,{draftId:draft.draftId});assert.equal(saved.status,'recorded');assert.equal(count(),Number(before)+1);
 const row:any=db.db.prepare('SELECT * FROM investments WHERE id=?').get(saved.investmentId);assert.equal(row.action,'BUY');assert.equal(row.child_id,'a');assert.equal(row.price,100);assert.equal(row.quantity,2);assert.equal(row.fee_amount,1);assert.equal(row.net_amount_twd,201);
 const audit:any=db.db.prepare('SELECT * FROM agent_stock_trade_drafts WHERE id=?').get(draft.draftId);assert.ok(audit.committed_at);assert.equal(audit.source_text,input().sourceText);
 const repeated:any=await recordTrade(env,actor,{draftId:draft.draftId});assert.equal(repeated.replayed,true);assert.equal(repeated.investmentId,saved.investmentId);assert.equal(count(),Number(before)+1);
 assert.equal((await prepareTrade(env,actor,input())).status,'recorded');
 await assert.rejects(prepareTrade(env,actor,{...input(),amount:101}),/不同內容/);
});
test('share/lot units and amount meanings remain explicit; fees and net cost are not double counted',async()=>{
 const actor=await writer();
 const lots:any=await prepareTrade(env,actor,{...input(),quantity:1,quantityUnit:'lots',feeAmount:10});assert.equal(lots.summary.quantity,1000);assert.equal(lots.summary.totalAmount,100010);
 const net:any=await prepareTrade(env,actor,{...input(),operationKey:'fixture-net-001',amountKind:'net_total',amount:201,feeAmount:1,sourceText:'甲今天買台積電2股，總成本201元含手續費1元'});assert.equal(net.summary.unitPrice,100);assert.equal(net.summary.totalAmount,201);
 const infer:any=await prepareTrade(env,actor,{...input(),operationKey:'fixture-net-002',amountKind:'net_total',amount:201,feeAmount:undefined,unitPrice:100,sourceText:'甲今天買台積電2股，實付201元，每股100元'});assert.equal(infer.summary.feeAmount,1);
 const estimated:any=await prepareTrade(env,actor,{...input(),operationKey:'fixture-estimate-1',feeAmount:undefined});assert.match(estimated.summary.feeSource,/預估/);
 for(const bad of [{amountKind:'cost'},{quantityUnit:'unknown'},{amountKind:'net_total',feeAmount:undefined},{date:'2099-01-01'},{date:'2026-02-30'},{ownerName:'不存在'},{ownerName:undefined,ownerId:undefined},{stock:'不明股票'},{quantity:0},{amount:-1},{amountKind:'net_total',amount:201,unitPrice:99,feeAmount:1}])await assert.rejects(prepareTrade(env,actor,{...input(),...bad}));
});
test('US buy requires actual FX; ambiguous owner and stock names cannot be guessed',async()=>{
 const actor=await writer();await assert.rejects(prepareTrade(env,actor,{...input(),stock:'AAPL'}),/匯率/);
 const us:any=await prepareTrade(env,actor,{...input(),stock:'AAPL',fxRateToTwd:32});assert.equal(us.summary.totalAmountTwd,201*32);
 db.db.exec("INSERT INTO children VALUES('other-a','甲')");await assert.rejects(prepareTrade(env,actor,{...input(),operationKey:'fixture-ambiguous-owner'}),/姓名相同/);
 db.db.exec("INSERT INTO prices VALUES('TSM.US','台積電','US','USD',100,32,'')");await assert.rejects(prepareTrade(env,actor,{...input(),operationKey:'fixture-ambiguous-stock',ownerId:'a'}),/多個市場/);
});
test('recent identical buy requires explicit separate-trade intent, including two drafts prepared before commit',async()=>{
 const actor=await writer(),a:any=await prepareTrade(env,actor,input()),b:any=await prepareTrade(env,actor,{...input(),operationKey:'fixture-second-001'});
 await recordTrade(env,actor,{draftId:a.draftId});await assert.rejects(recordTrade(env,actor,{draftId:b.draftId}),/重複/);
 const duplicate:any=await prepareTrade(env,actor,{...input(),operationKey:'fixture-third-001'});assert.equal(duplicate.status,'needs_clarification');
 const separate:any=await prepareTrade(env,actor,{...input(),operationKey:'fixture-fourth-001',separateTrade:true,sourceText:'是另外一筆相同成交，甲買台積電2股，每股100元，手續費1元，請再記一筆'});assert.equal((await recordTrade(env,actor,{draftId:separate.draftId})).status,'recorded');
});
test('expired/foreign drafts, removed owner, arbitrary payload edits and deleted records fail closed',async()=>{
 const actor=await writer(),a:any=await prepareTrade(env,actor,input());
 await assert.rejects(recordTrade(env,{...actor,keyHash:'other'}, {draftId:a.draftId}),/找不到/);
 await assert.rejects(recordTrade(env,actor,{draftId:a.draftId,amount:1}),/不支援/);
 db.db.prepare('UPDATE agent_stock_trade_drafts SET expires_at=0 WHERE id=?').run(a.draftId);await assert.rejects(recordTrade(env,actor,{draftId:a.draftId}),/過期/);
 const b:any=await prepareTrade(env,actor,{...input(),operationKey:'fixture-owner-removed'});db.db.exec("DELETE FROM children WHERE id='a'");await assert.rejects(recordTrade(env,actor,{draftId:b.draftId}),/持有人/);
 db.db.exec("INSERT INTO children VALUES('a','甲')");const c:any=await prepareTrade(env,actor,{...input(),operationKey:'fixture-deleted-001'});const saved:any=await recordTrade(env,actor,{draftId:c.draftId});db.db.prepare('DELETE FROM investments WHERE id=?').run(saved.investmentId);await assert.rejects(recordTrade(env,actor,{draftId:c.draftId}),/已刪除/);
});
test('atomic failure rolls back investment, quote seed and committed marker; existing quote and old trades stay unchanged',async()=>{
 const actor=await writer(),a:any=await prepareTrade(env,actor,{...input(),stock:'9999',companyName:'測試新股票',market:'TW'});
 const rowsBefore=JSON.stringify(db.db.prepare('SELECT * FROM investments ORDER BY id').all()),pricesBefore=JSON.stringify(db.db.prepare('SELECT * FROM prices ORDER BY symbol').all());
 db.db.exec("CREATE TRIGGER fixture_fail_commit BEFORE UPDATE OF committed_at ON agent_stock_trade_drafts BEGIN SELECT RAISE(ABORT,'fixture'); END;");await assert.rejects(recordTrade(env,actor,{draftId:a.draftId}));
 assert.equal(JSON.stringify(db.db.prepare('SELECT * FROM investments ORDER BY id').all()),rowsBefore);assert.equal(JSON.stringify(db.db.prepare('SELECT * FROM prices ORDER BY symbol').all()),pricesBefore);
 db.db.exec('DROP TRIGGER fixture_fail_commit');await recordTrade(env,actor,{draftId:a.draftId});
 const quote:any=db.db.prepare("SELECT * FROM prices WHERE symbol='9999'").get();assert.equal(quote.price,0);assert.equal(quote.updated_at,'');
 assert.equal(JSON.stringify(db.db.prepare("SELECT * FROM investments WHERE id NOT LIKE 'hermes-trade-%' ORDER BY id").all()),rowsBefore);
 assert.equal(JSON.stringify(db.db.prepare("SELECT * FROM prices WHERE symbol<>'9999' ORDER BY symbol").all()),pricesBefore);
});

test('concurrent commit retries create one trade and identify replay',async()=>{
 const actor=await writer(),a:any=await prepareTrade(env,actor,input());const before:any=db.db.prepare('SELECT COUNT(*) AS n FROM investments').get()!.n;const results:any[]=await Promise.all([recordTrade(env,actor,{draftId:a.draftId}),recordTrade(env,actor,{draftId:a.draftId})]);assert.equal(results[0].investmentId,results[1].investmentId);assert.equal(db.db.prepare('SELECT COUNT(*) AS n FROM investments').get()!.n,before+1);assert.equal(results.filter(r=>r.replayed).length,1);
});

test('a model supplied amountKind cannot bypass ambiguous original cost wording',async()=>{
 const actor=await writer();await assert.rejects(prepareTrade(env,actor,{...input(),sourceText:'甲今天買台積電2股，成本100元，請記錄'}),/單價或總額/);assert.equal(db.db.prepare('SELECT COUNT(*) AS n FROM agent_stock_trade_drafts').get()!.n,0);
});

test('writer expiry and forged action do not open edit/delete permissions',async()=>{
 const actor=await writer();await assert.rejects(prepareTrade(env,actor,{...input(),action:'DELETE'}),/買入或賣出/);
 await assert.rejects(prepareTrade(env,actor,{...input(),amountKind:'net_total',sourceText:'甲買2股，總成本201未含手續費',amount:201}),/相反/);
 await assert.rejects(prepareTrade(env,actor,{...input(),amountKind:'gross_total',sourceText:'甲買2股，成交總額201含手續費',amount:201}),/相反/);
 env.HERMES_STOCKS_RECORD_KEY_EXPIRES_AT='2020-01-01';await assert.rejects(writer(),/過期/);assert.equal((await authorize(request(),env)).canRecordTrade,false);
});
const sellInput=()=>({...input(),action:'SELL',operationKey:'fixture-sell-001',sourceText:'甲今天賣出台積電5股，每股130元，手續費1元，請記錄',quantity:5,amount:130});
test('SELL defaults FIFO, deducts held lots and records proceeds and realized profit, not buy cost as price',async()=>{
 const actor=await writer(),before:any=await queryStocks(env,'portfolio',{ownerId:'a',market:'TW'}),prices=JSON.stringify(db.db.prepare('SELECT * FROM prices ORDER BY symbol').all());
 const d:any=await prepareTrade(env,actor,sellInput());assert.equal(d.summary.action,'SELL');assert.equal(d.summary.sellStrategy,'FIFO');assert.equal(d.summary.totalAmount,649);assert.equal(d.summary.costBasis,500);assert.equal(d.summary.realizedPnl,149);
 const saved:any=await recordTrade(env,actor,{draftId:d.draftId});const r:any=db.db.prepare('SELECT * FROM investments WHERE id=?').get(saved.investmentId);assert.equal(r.action,'SELL');assert.equal(r.sell_strategy,'FIFO');assert.equal(r.price,130);assert.equal(r.total_amount,649);
 const after:any=await queryStocks(env,'portfolio',{ownerId:'a',market:'TW'});assert.equal(after.groups[0].holdings[0].shares,before.groups[0].holdings[0].shares-5);assert.equal(after.totals.realizedPnlTwd,before.totals.realizedPnlTwd+149);
 assert.equal(JSON.stringify(db.db.prepare('SELECT * FROM prices ORDER BY symbol').all()),prices);
});
test('SELL gross and net proceeds use minus fees; a supplied fee is never subtracted twice',async()=>{
 const actor=await writer();
 for(const [kind,amount,extra,source] of [['net_total',649,{feeAmount:1},'甲賣台積電5股，實收649元，手續費1元'],['net_total',649,{feeAmount:undefined,unitPrice:130},'甲賣台積電5股，每股130元，實收649元'],['gross_total',650,{feeAmount:1},'甲賣台積電5股，成交總額650元未扣費，手續費1元']] as const){
  const d:any=await prepareTrade(env,actor,{...sellInput(),operationKey:'fixture-sell-'+kind+source.length,amountKind:kind,amount,sourceText:source,...extra});assert.equal(d.summary.unitPrice,130);assert.equal(d.summary.totalAmount,649);assert.equal(d.summary.feeAmount,1);
 }
 await assert.rejects(prepareTrade(env,actor,{...sellInput(),sourceText:'甲賣台積電5股，每股成本100元，請記錄',amount:100}),/成本當賣價/);
});
test('SELL cannot exceed stock held on the actual date, cross owners or consume future specified lots',async()=>{
 const actor=await writer();for(const extra of [{quantity:16},{date:'2025-12-31'},{date:'2026-01-01',quantity:11},{ownerName:'乙',quantity:3},{sellStrategy:'SPECIFIC',sellAllocations:[{lotId:'buy-b',quantity:5}]},{sellStrategy:'SPECIFIC',sellAllocations:[{lotId:'buy-us',quantity:5}]},{sellStrategy:'SPECIFIC',date:'2026-01-02',sellAllocations:[{lotId:'buy2',quantity:5}]},{sellStrategy:'SPECIFIC',sellAllocations:[{lotId:'buy1',quantity:2},{lotId:'buy1',quantity:3}]}])await assert.rejects(prepareTrade(env,actor,{...sellInput(),...extra}),/股數不足|批次|可用股數/);
 db.db.exec(`UPDATE investments SET sell_strategy='SPECIFIC',sell_allocations='[{"lotId":"buy1","quantity":5}]' WHERE id='sell1'`);
 await assert.rejects(prepareTrade(env,actor,{...sellInput(),date:'2026-02-15',quantity:8}),/批次/);
});
test('SELL lowest-cost and specific lots use the correct existing buy cost',async()=>{
 const actor=await writer();for(const strategy of ['LOWEST_COST','SPECIFIC']){const d:any=await prepareTrade(env,actor,{...sellInput(),operationKey:'fixture-sell-'+strategy,sellStrategy:strategy,...(strategy==='SPECIFIC'?{sellAllocations:[{lotId:'buy2',quantity:5}]}:{})});assert.equal(d.summary.costBasis,400);assert.equal(d.summary.realizedPnl,249);}
});
test('US SELL uses historical TWD cost and new actual sale FX',async()=>{
 const actor=await writer();const d:any=await prepareTrade(env,actor,{...sellInput(),stock:'AAPL',quantity:2,amount:120,fxRateToTwd:32,sourceText:'甲今天賣出AAPL2股，每股120美元，手續費1美元，成交匯率32，請記錄'});assert.equal(d.summary.totalAmount,239);assert.equal(d.summary.totalAmountTwd,7648);assert.equal(d.summary.costBasisTwd,6000);assert.equal(d.summary.realizedPnlTwd,1648);await recordTrade(env,actor,{draftId:d.draftId});
});
test('two simultaneous sells cannot oversell, and concurrent retries of one sell only save once',async()=>{
 const actor=await writer(),a:any=await prepareTrade(env,actor,{...sellInput(),quantity:10}),b:any=await prepareTrade(env,actor,{...sellInput(),quantity:10,operationKey:'fixture-sell-other'});
 const results=await Promise.allSettled([recordTrade(env,actor,{draftId:a.draftId}),recordTrade(env,actor,{draftId:b.draftId})]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const remaining:any=await queryStocks(env,'portfolio',{ownerId:'a',market:'TW'});assert.equal(remaining.groups[0].holdings[0].shares,5);
 const c:any=await prepareTrade(env,actor,{...sellInput(),operationKey:'fixture-sell-retry'});const retried:any[]=await Promise.all([recordTrade(env,actor,{draftId:c.draftId}),recordTrade(env,actor,{draftId:c.draftId})]);assert.equal(retried[0].investmentId,retried[1].investmentId);assert.equal(retried.filter(r=>r.replayed).length,1);
});
test('a normal website trade mutation invalidates the final atomic recording snapshot',async()=>{
 const actor=await writer(),d:any=await prepareTrade(env,actor,{...sellInput(),quantity:10}),original=db.batch.bind(db);let inject=true;
 db.batch=async(statements:any[])=>{if(inject&&statements.some(s=>s.sql.startsWith('INSERT INTO investments'))){inject=false;db.db.exec("UPDATE investments SET quantity=1 WHERE id='buy1'");}return original(statements);};
 await assert.rejects(recordTrade(env,actor,{draftId:d.draftId}),/剛更新/);assert.equal(db.db.prepare("SELECT COUNT(*) AS n FROM investments WHERE id LIKE 'hermes-trade-%'").get()!.n,0);assert.equal(db.db.prepare('SELECT revision FROM agent_stock_recording_state').get()!.revision,1);
 db.batch=original;await assert.rejects(recordTrade(env,actor,{draftId:d.draftId}),/股數不足/);
});
