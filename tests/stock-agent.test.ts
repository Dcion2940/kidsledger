import {test,beforeEach,afterEach} from 'node:test';import assert from 'node:assert/strict';
import {SqliteD1} from './helpers/sqlite-d1';
import {authorize,queryStocks,filters} from '../functions/api/agent/stocks/_shared';
import {onRequest as mcp} from '../functions/api/agent/stocks/mcp';
import {onRequest as rest} from '../functions/api/agent/stocks/[query]';
import {onRequest as middleware} from '../functions/api/_middleware';
import {hashToken} from '../functions/api/auth/_session';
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
});afterEach(()=>db.db.close());
function request(path='mcp',body?:unknown,key=token,origin?:string){return new Request('https://fixture.test/api/agent/stocks/'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+key,...(body!==undefined?{'Content-Type':'application/json'}:{}),...(origin?{Origin:origin}:{})},body:body===undefined?undefined:JSON.stringify(body)});}
async function rpc(method:string,params?:unknown){const response=await mcp({request:request('mcp',{jsonrpc:'2.0',id:1,method,params}),env} as any);return {status:response.status,data:await response.json() as any};}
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
