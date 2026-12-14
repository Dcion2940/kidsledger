import {test,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {SqliteD1} from './helpers/sqlite-d1';
import worker from '../workers/price-sync-cron';
import {onRequest as middleware} from '../functions/api/_middleware';
import {onRequestGet as pricesGet} from '../functions/api/prices/index';
import {onRequestPost as pricesWrite} from '../functions/api/prices/bulk-upsert';
import {onRequestPost as manualSync} from '../functions/api/prices/sync';
import {COOKIE,hashToken} from '../functions/api/auth/_session';

const originalFetch=globalThis.fetch;
const site='https://prices.example.test',trigger='https://sync.example.test';
let db:SqliteD1,env:any,calls:{url:string;method:string;key:string|null}[],workerKey:string;
beforeEach(()=>{
 db=new SqliteD1();
 db.db.exec(`CREATE TABLE prices(symbol TEXT PRIMARY KEY,company_name TEXT,market TEXT,currency TEXT,price REAL,fx_rate_to_twd REAL,updated_at TEXT);
 INSERT INTO prices VALUES('2330','Fixture TW','TW','TWD',10,1,'old'),('AAPL.US','Fixture US','US','USD',20,32,'old');
 CREATE TABLE investments(id TEXT PRIMARY KEY,total_amount REAL);INSERT INTO investments VALUES('existing-fixture',12345);`);
 env={DB:db,APP_AUTH_ENFORCE:'1',PRICE_SYNC_KEY:'fixture-price-key',HOUSEHOLD_LEDGER_MEMBERS:'alice@example.test',PRICES_API_URL:site+'/api/prices',PRICE_SYNC_TRIGGER_URL:trigger};
 workerKey=env.PRICE_SYNC_KEY;calls=[];
 globalThis.fetch=(async(input:any,init:any={})=>{
  const url=new URL(String(input)),headers=new Headers(init.headers),method=init.method||'GET';calls.push({url:String(url),method,key:headers.get('x-price-sync-key')});
  if(url.origin===site){
   assert.equal(headers.get('x-price-sync-key'),workerKey);
   if(method==='GET')assert.equal(init.redirect,'manual');
   const request=new Request(url,{...init,headers});
   const handler=url.pathname==='/api/prices'?pricesGet:pricesWrite;
   assert.ok(url.pathname==='/api/prices'||url.pathname==='/api/prices/bulk-upsert');
   return middleware({request,env,data:{},next:()=>handler({request,env} as any)} as any);
  }
  if(url.origin===trigger)return worker.fetch(new Request(url,init),{...env,PRICE_SYNC_KEY:workerKey});
  assert.equal(url.hostname,'query1.finance.yahoo.com');assert.equal(headers.get('x-price-sync-key'),null);
  assert.equal(url.pathname,'/v7/finance/quote');
  return Response.json({quoteResponse:{result:[{symbol:'2330.TW',regularMarketPrice:50},{symbol:'AAPL',regularMarketPrice:100}]}});
 }) as typeof fetch;
});
afterEach(()=>{globalThis.fetch=originalFetch;db.db.close();});
function syncRequest(key=workerKey,dryRun=true){return new Request(trigger+'/?force=1'+(dryRun?'&dryRun=1':''),{headers:{'x-price-sync-key':key}});}
const rows=()=>db.db.prepare('SELECT * FROM prices ORDER BY symbol').all();

test('worker dry-run reads protected prices with scoped credentials, keeps US/TW shape and writes nothing',async()=>{
 const before=rows();const response=await worker.fetch(syncRequest(),env),data:any=await response.json();
 assert.equal(response.status,200);assert.equal(data.updated,2);assert.equal(data.symbols,2);assert.equal(data.skipped,false);
 assert.deepEqual(data.items.map((x:any)=>[x.symbol,x.market,x.price]),[['2330','TW',50],['AAPL.US','US',100]]);
 assert.deepEqual(rows(),before);assert.equal(calls.filter(c=>c.method==='POST').length,0);
});
test('authenticated manual Pages trigger completes worker read, Yahoo lookup and protected write-back without changing trades',async()=>{
 const now=Date.now(),token='a'.repeat(43);
 db.db.prepare(`INSERT INTO website_sessions(token_hash,member_email,display_name,picture,device_name,created_at,expires_at,unlocked_at,last_seen_at,trusted,locked,idle_ms,revoked_at,verified_method) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(await hashToken(token),'alice@example.test','Fixture','','fixture',now,now+86400000,now,now,1,0,600000,0,'password');
 const request=new Request(site+'/api/prices/sync',{method:'POST',headers:{Cookie:COOKIE+'='+token}});
 const response=await middleware({request,env,data:{},next:(verified:Request)=>manualSync({request:verified,env})} as any),data:any=await response.json();
 assert.equal(response.status,200);assert.equal(data.updated,2);assert.equal(data.ok,true);
 const after:any[]=rows();assert.deepEqual(after.map(r=>r.price),[50,100]);assert.equal(after[1].fx_rate_to_twd,32);assert.ok(after.every(r=>r.updated_at!=='old'));
 assert.equal(db.db.prepare('SELECT total_amount FROM investments').get()!.total_amount,12345);
 assert.equal(calls.filter(c=>c.url===site+'/api/prices/bulk-upsert'&&c.method==='POST').length,1);
});
test('worker rejects absent or incorrect trigger credentials before any external request',async()=>{
 for(const key of ['','wrong'])assert.equal((await worker.fetch(syncRequest(key),env)).status,401);
 assert.equal(calls.length,0);
 const r=await worker.fetch(syncRequest(),{...env,PRICE_SYNC_KEY:''});assert.equal(r.status,500);assert.match((await r.json() as any).error,/not configured/);assert.equal(calls.length,0);
});
test('mismatched Pages/worker credentials fail at symbol read with no Yahoo lookup or write-back',async()=>{
 env.PRICE_SYNC_KEY='different-pages-key';const before=rows();
 const r=await worker.fetch(syncRequest(),{...env,PRICE_SYNC_KEY:workerKey});assert.equal(r.status,500);assert.equal((await r.json() as any).error,'Prices API 401');
 assert.equal(calls.length,1);assert.deepEqual(rows(),before);
});
test('a redirected symbol-list response fails without forwarding credentials or updating prices',async()=>{
 let requests=0;const before=rows();
 globalThis.fetch=(async(input:any,init:any)=>{
  requests++;assert.equal(String(input),site+'/api/prices');assert.equal(init.redirect,'manual');
  return new Response(null,{status:302,headers:{Location:'https://untrusted.example/prices'}});
 }) as typeof fetch;
 const r=await worker.fetch(syncRequest(),env);assert.equal(r.status,500);assert.equal((await r.json() as any).error,'Prices API 302');
 assert.equal(requests,1);assert.deepEqual(rows(),before);
});
