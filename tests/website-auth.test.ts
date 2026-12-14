import {test,beforeEach,afterEach} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {SqliteD1} from './helpers/sqlite-d1';
import {onRequestGet as sessionGet,onRequestPost as sessionPost} from '../functions/api/auth/session';
import {onRequestPost as unlock} from '../functions/api/verify-app-lock-key';
import {onRequestPost as logout} from '../functions/api/auth/logout';
import {onRequestPost as lock} from '../functions/api/auth/lock';
import {onRequestPost as changeDevice} from '../functions/api/auth/device';
import {onRequestGet as devices,onRequestDelete as revokeDevice} from '../functions/api/auth/devices';
import {onRequest as middleware} from '../functions/api/_middleware';
import {onRequestGet as entries} from '../functions/api/household-ledger/entries/index';
import {newCalendarState,consumeCalendarState} from '../functions/api/auth/_oauth-state';
import {onRequestPost as calendarStart} from '../functions/api/calendar/connect/start';
import {encryptSecret,decryptSecret,getAuthorizedGoogleAccessToken} from '../functions/api/calendar/_shared';
import {onRequestPost as passkeyOptions} from '../functions/api/app-lock/passkeys/auth/options';
import {onRequestPost as passkeyVerify} from '../functions/api/app-lock/passkeys/auth/verify';
import {ACCOUNT_SCOPE} from '../functions/api/app-lock/passkeys/_shared';
import {COOKIE,TRUST_MS,getWebsiteSession,hashToken,authSafe,unlockWebsiteSession,authJson,sessionView} from '../functions/api/auth/_session';
let db:SqliteD1,env:any,now:number,googleCalls:number;
const originalFetch=globalThis.fetch,originalNow=Date.now;
beforeEach(()=>{
 db=new SqliteD1();env={DB:db,APP_AUTH_ENFORCE:'1',HOUSEHOLD_LEDGER_MEMBERS:'alice@example.test,bob@example.test',APP_LOCK_KEY:'fixture-password',APP_READ_API_KEY:'fixture-read-key',HOUSEHOLD_LEDGER_ID:'family'};
 now=originalNow();Date.now=()=>now;googleCalls=0;
 globalThis.fetch=(async(url:any,init:any)=>{
  assert.equal(String(url),'https://www.googleapis.com/oauth2/v3/userinfo');googleCalls++;
  const token=new Headers(init.headers).get('Authorization');
  if(token==='Bearer expired')return Response.json({}, {status:401});
  return Response.json({email:token==='Bearer alice'?'alice@example.test':token==='Bearer bob'?'bob@example.test':'outsider@example.test',email_verified:token!=='Bearer unverified',name:'Fixture member'});
 }) as typeof fetch;
});
afterEach(()=>{db.db.close();globalThis.fetch=originalFetch;Date.now=originalNow;});
function req(path='auth/session',method='GET',body?:any,cookie='',extra:Record<string,string>={}){
 return new Request('https://website.example.test/api/'+path,{method,headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{}),...extra},body:body===undefined?undefined:JSON.stringify(body)});
}
async function call(handler:any,path='auth/session',method='GET',body?:any,cookie='',extra:Record<string,string>={}){
 const response:Response=await handler({request:req(path,method,body,cookie,extra),env});
 return {status:response.status,data:await response.json() as any,cookie:response.headers.get('Set-Cookie')?.split(';')[0]||'',setCookie:response.headers.get('Set-Cookie')||''};
}
async function login(token='alice',remember=true){
 const pending=await call(sessionPost,'auth/session','POST',{accessToken:token});assert.equal(pending.status,200);
 const active=await call(unlock,'verify-app-lock-key','POST',{password:'fixture-password',remember},pending.cookie);assert.equal(active.status,200);return {pending,active};
}
async function guard(path:string,method='GET',cookie='',extra:Record<string,string>={}){
 let passed=false,actor='';const response:Response=await middleware({request:req(path,method,undefined,cookie,extra),env,data:{},next:async(request?:Request)=>{passed=true;actor=request?.headers.get('x-kidsledger-user-email')||'';return Response.json({ok:true});}} as any);
 return {status:response.status,passed,actor};
}
test('Google identity and pending website sessions cannot be forged into trusted access',async()=>{
 assert.equal((await call(sessionGet)).status,401);
 for(const token of ['outsider','unverified'])assert.equal((await call(sessionPost,'auth/session','POST',{accessToken:token,email:'alice@example.test',trusted:true})).status,403);
 const pending=await call(sessionPost,'auth/session','POST',{accessToken:'alice',trusted:true,remember:true});
 assert.equal(pending.data.locked,true);assert.equal(pending.data.trusted,false);
 assert.equal((await call(unlock,'verify-app-lock-key','POST',{password:'fixture-password'})).status,401);
 assert.equal((await call(unlock,'verify-app-lock-key','POST',{password:'wrong'},pending.cookie)).status,401);
 assert.equal((await guard('household-ledger/entries','GET',pending.cookie)).status,423);
 assert.equal((await call(unlock,'verify-app-lock-key','POST',{password:'fixture-password'},'fake=1')).status,401);
});
test('verified cookies last30days; Google expiry and browser restarts do not require another Google token',async()=>{
 const {pending,active}=await login();assert.notEqual(pending.cookie,active.cookie);
 assert.match(active.setCookie,/Secure; HttpOnly; SameSite=Lax; Max-Age=2592000/);assert.ok(!active.setCookie.includes('Domain='));
 assert.equal(active.data.expiresAt-now,TRUST_MS);assert.equal(active.data.user.accessToken,'');
 assert.equal((await call(sessionGet,'auth/session','GET',undefined,pending.cookie)).status,401);
 const googleBefore=googleCalls;now+=2*3600000;
 assert.equal((await call(sessionGet,'auth/session','GET',undefined,active.cookie)).data.trusted,true);
 assert.equal((await call(entries,'household-ledger/entries','GET',undefined,active.cookie)).status,200);
 now+=28*86400000;
 assert.equal((await call(sessionGet,'auth/session','GET',undefined,active.cookie)).status,200);
 assert.equal(googleCalls,googleBefore);
 now=active.data.expiresAt;
 assert.equal((await call(sessionGet,'auth/session','GET',undefined,active.cookie)).status,401);
 assert.equal((await guard('investments','GET',active.cookie)).status,401);
});
test('only token hashes are stored; cookie tampering, duplicates and removed members fail closed',async()=>{
 const {active}=await login();const row=db.db.prepare('SELECT * FROM website_sessions WHERE trusted=1').get()!;
 assert.equal(String(row.token_hash).length,64);assert.ok(!JSON.stringify(row).includes(active.cookie.split('=')[1]));
 assert.equal((await call(sessionGet,'auth/session','GET',undefined,COOKIE+'='+'a'.repeat(43))).status,401);
 assert.equal((await call(sessionGet,'auth/session','GET',undefined,active.cookie+'; '+active.cookie)).status,401);
 env.HOUSEHOLD_LEDGER_MEMBERS='bob@example.test';assert.equal((await guard('investments','GET',active.cookie)).status,403);
});
test('manual lock, untrusted idle expiry and 30day trust toggles are server-side',async()=>{
 const {active}=await login();now+=3600000;
 assert.equal((await call(changeDevice,'auth/device','POST',{requireAppUnlock:false},active.cookie)).status,423);
 assert.equal((await call(lock,'auth/lock','POST',{},active.cookie)).status,200);
 assert.equal((await guard('investments','GET',active.cookie)).status,423);
 const untrusted=await call(unlock,'verify-app-lock-key','POST',{password:'fixture-password',remember:false},active.cookie);
 assert.equal(untrusted.status,200);assert.equal(untrusted.data.trusted,false);
 now+=600001;assert.equal((await guard('investments','GET',untrusted.cookie)).status,423);
 const fresh=await call(unlock,'verify-app-lock-key','POST',{password:'fixture-password'},untrusted.cookie);
 const off=await call(changeDevice,'auth/device','POST',{requireAppUnlock:true},fresh.cookie);assert.equal(off.data.trusted,false);
 const on=await call(changeDevice,'auth/device','POST',{requireAppUnlock:false},fresh.cookie);assert.equal(on.data.trusted,true);assert.equal(on.data.expiresAt,now+TRUST_MS);
});
test('devices can revoke own login or another device; other members cannot revoke or list it',async()=>{
 const a=await login(),a2=await login();const bob=await login('bob');
 const list=await call(devices,'auth/devices','GET',undefined,a.active.cookie);assert.equal(list.data.devices.length,2);
 const other=list.data.devices.find((r:any)=>!r.current);
 assert.equal((await call(revokeDevice,'auth/devices','DELETE',{id:other.id},bob.active.cookie)).status,200);
 assert.equal((await call(sessionGet,'auth/session','GET',undefined,a2.active.cookie)).status,200);
 await call(revokeDevice,'auth/devices','DELETE',{id:other.id},a.active.cookie);
 assert.equal((await call(sessionGet,'auth/session','GET',undefined,a2.active.cookie)).status,401);
 const out=await call(logout,'auth/logout','POST',{},a.active.cookie);assert.match(out.setCookie,/Max-Age=0/);
 assert.equal((await guard('investments','GET',a.active.cookie)).status,401);
});
test('unlock rotation is atomic and disabling trust after days does not expire the session immediately',async()=>{
 const pending=await call(sessionPost,'auth/session','POST',{accessToken:'alice'});
 db.db.exec("CREATE TRIGGER fixture_fail_rotation BEFORE INSERT ON website_sessions WHEN NEW.trusted=1 BEGIN SELECT RAISE(ABORT,'fixture failure'); END;");
 assert.equal((await call(unlock,'verify-app-lock-key','POST',{password:'fixture-password'},pending.cookie)).status,503);
 assert.equal((await call(sessionGet,'auth/session','GET',undefined,pending.cookie)).status,200);
 assert.equal(db.db.prepare('SELECT COUNT(*) AS n FROM website_sessions').get()!.n,1);
 db.db.exec('DROP TRIGGER fixture_fail_rotation');
 const active=await call(unlock,'verify-app-lock-key','POST',{password:'fixture-password'},pending.cookie);
 now+=10*86400000;
 const changed=await call(changeDevice,'auth/device','POST',{requireAppUnlock:true},active.cookie);
 assert.equal(changed.status,200);assert.equal(changed.data.expiresAt,now+12*3600000);
 assert.equal((await call(sessionGet,'auth/session','GET',undefined,active.cookie)).status,200);
 now+=600001;assert.equal((await guard('investments','GET',active.cookie)).status,423);
});
test('all business APIs require server sessions and Calendar receives verified actor instead of spoofed email',async()=>{
 for(const path of ['investments','settings','prices','children','transactions','family-cash-records','calendar/status','household-ledger/entries','app-lock/passkeys/register/options'])assert.equal((await guard(path)).status,401);
 const {active}=await login();const checked=await guard('calendar/status','GET',active.cookie,{'x-kidsledger-user-email':'bob@example.test'});
 assert.equal(checked.status,200);assert.equal(checked.actor,'alice@example.test');
 now+=300001;assert.equal((await guard('app-lock/passkeys/register/options','POST',active.cookie)).status,423);
 const secret=await guard('investments','GET','',{'x-kidsledger-read-key':'fixture-read-key'});assert.equal(secret.status,200);
 for(const path of ['children','calendar/status','household-ledger/entries'])assert.equal((await guard(path,'GET','',{'x-kidsledger-read-key':'fixture-read-key'})).status,401);
 assert.equal((await guard('investments','POST','',{'x-kidsledger-read-key':'fixture-read-key'})).status,401);
});
test('CSRF cannot sign in, unlock, logout or change sessions and cross-origin requests fail before service writes',async()=>{
 const {active}=await login();const x={Origin:'https://attacker.example'};
 assert.equal((await call(sessionPost,'auth/session','POST',{accessToken:'bob'},'',x)).status,403);
 assert.equal((await call(unlock,'verify-app-lock-key','POST',{password:'fixture-password'},active.cookie,x)).status,403);
 assert.equal((await call(logout,'auth/logout','POST',{},active.cookie,x)).status,403);
 assert.equal((await call(changeDevice,'auth/device','POST',{requireAppUnlock:true},active.cookie,x)).status,403);
 assert.equal((await guard('investments','GET',active.cookie,{'Sec-Fetch-Site':'cross-site'})).status,403);
 assert.equal((await call(sessionGet,'auth/session','GET',undefined,active.cookie)).status,200);
});
test('price-sync service credential permits only the exact prices GET and preserves session/read-client access',async()=>{
 env.PRICE_SYNC_KEY='fixture-price-sync-key';const headers={'x-price-sync-key':env.PRICE_SYNC_KEY};
 assert.equal((await guard('prices','GET','',headers)).status,200);
 assert.equal((await guard('prices/','GET','',headers)).status,200);
 for(const h of [{},{'x-price-sync-key':'wrong'},{'x-price-sync-key':''},{'x-kidsledger-user-email':'alice@example.test'}])assert.equal((await guard('prices','GET','',h)).status,401);
 for(const path of ['investments','settings','children','transactions','family-cash-records','calendar/status','household-ledger/entries','prices/ensure','prices/sync'])assert.notEqual((await guard(path,'GET','',headers)).status,200);
 for(const method of ['POST','PUT','PATCH','DELETE','HEAD'])assert.equal((await guard('prices',method,'',headers)).status,401);
 for(const h of [{Origin:'https://attacker.example'},{'Sec-Fetch-Site':'cross-site'}])assert.equal((await guard('prices','GET','',{...headers,...h})).status,403);
 delete env.PRICE_SYNC_KEY;assert.equal((await guard('prices','GET','',headers)).status,401);
 env.PRICE_SYNC_KEY='fixture-price-sync-key';env.HOUSEHOLD_STAGING_ONLY='1';assert.equal((await guard('prices','GET','',headers)).status,403);delete env.HOUSEHOLD_STAGING_ONLY;
 assert.equal((await guard('prices','GET','',{'x-kidsledger-read-key':'fixture-read-key'})).status,200);
 const {active}=await login();assert.equal((await guard('prices','GET',active.cookie)).status,200);
});
test('password guessing and Google token attempts have bounded server-side windows',async()=>{
 const pending=await call(sessionPost,'auth/session','POST',{accessToken:'alice'});
 for(let i=0;i<10;i++)assert.equal((await call(unlock,'verify-app-lock-key','POST',{password:'wrong'},pending.cookie)).status,401);
 assert.equal((await call(unlock,'verify-app-lock-key','POST',{password:'fixture-password'},pending.cookie)).status,429);
 now+=900001; // The pending session has expired; re-authentication cannot be skipped.
 assert.equal((await call(unlock,'verify-app-lock-key','POST',{password:'fixture-password'},pending.cookie)).status,401);
 for(let i=0;i<20;i++)assert.equal((await call(sessionPost,'auth/session','POST',{accessToken:'expired'})).status,401);
 assert.equal((await call(sessionPost,'auth/session','POST',{accessToken:'expired'})).status,429);
});
test('Calendar OAuth state binds to session, survives Google cross-site return, and rejects replay/foreign session/open redirects',async()=>{
 const a=await login(),b=await login();
 const request=req('calendar/connect/start','POST',{},a.active.cookie);
 await assert.rejects(newCalendarState(request,env,'https://attacker.example'),/返回位置/);
 const state=await newCalendarState(request,env,'/?tab=calendar');
 const callback=(cookie:string)=>new Request('https://website.example.test/api/calendar/connect/callback?state='+state,{headers:{Cookie:cookie,'Sec-Fetch-Site':'cross-site'}});
 await assert.rejects(consumeCalendarState(callback(b.active.cookie),env,state),/裝置不符/);
 const result=await consumeCalendarState(callback(a.active.cookie),env,state);assert.equal(result.appUserEmail,'alice@example.test');
 await assert.rejects(consumeCalendarState(callback(a.active.cookie),env,state),/裝置不符/);
});
test('preview remains isolated even with a valid session or machine key; compatibility mode stays explicit',async()=>{
 const {active}=await login();env.HOUSEHOLD_STAGING_ONLY='1';
 assert.equal((await guard('calendar/status','GET',active.cookie)).status,403);
 assert.equal((await guard('investments','GET','',{'x-kidsledger-read-key':'fixture-read-key'})).status,403);
 assert.equal((await guard('household-ledger/entries','GET',active.cookie)).status,200);
 env.APP_AUTH_ENFORCE=undefined;env.HOUSEHOLD_STAGING_ONLY=undefined;
 assert.equal((await call(sessionGet)).data.enabled,false);assert.equal((await guard('investments')).status,200);
});
test('Calendar start uses verified identity and existing encrypted refresh credentials survive website logout',async()=>{
 db.db.exec(readFileSync('migrations/0008_create_calendar_connections.sql','utf8'));
 db.db.exec(readFileSync('migrations/0011_add_app_user_email_to_calendar_connections.sql','utf8'));
 Object.assign(env,{GOOGLE_CALENDAR_CLIENT_ID:'fixture-client',GOOGLE_CALENDAR_CLIENT_SECRET:'fixture-secret',GOOGLE_CALENDAR_REDIRECT_URI:'https://website.example.test/api/calendar/connect/callback',GOOGLE_CALENDAR_TOKEN_SECRET:'fixture-encryption-secret'});
 const {active}=await login();
 const started=await call(calendarStart,'calendar/connect/start','POST',{appUserEmail:'bob@example.test',returnTo:'/?tab=calendar'},active.cookie);
 assert.equal(started.status,200);const authUrl=new URL(started.data.authUrl);assert.equal(authUrl.searchParams.get('login_hint'),'alice@example.test');
 const encrypted=await encryptSecret('fixture-refresh-token',env.GOOGLE_CALENDAR_TOKEN_SECRET);
 db.db.prepare('INSERT INTO calendar_connections(id,app_user_email,refresh_token_encrypted) VALUES(?,?,?)').run('fixture-calendar','alice@example.test',encrypted);
 globalThis.fetch=(async(url:any,options:any)=>{assert.equal(String(url),'https://oauth2.googleapis.com/token');assert.equal(new URLSearchParams(options.body).get('refresh_token'),'fixture-refresh-token');return Response.json({access_token:'fixture-refreshed',expires_in:3600});}) as typeof fetch;
 const refreshed=await getAuthorizedGoogleAccessToken(env,'alice@example.test');assert.equal(refreshed.accessToken,'fixture-refreshed');
 await call(logout,'auth/logout','POST',{},active.cookie);
 const row=db.db.prepare('SELECT * FROM calendar_connections').get()!;
 assert.equal(await decryptSecret(String(row.refresh_token_encrypted),env.GOOGLE_CALENDAR_TOKEN_SECRET),'fixture-refresh-token');
 assert.equal(await decryptSecret(String(row.access_token_encrypted),env.GOOGLE_CALENDAR_TOKEN_SECRET),'fixture-refreshed');
});
test('real WebAuthn signature unlocks a pending website session without needing the legacy short token secret',async()=>{
 db.db.exec(readFileSync('migrations/0006_create_app_lock_passkeys.sql','utf8'));
 const pending=await call(sessionPost,'auth/session','POST',{accessToken:'alice'});
 const key=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
 const pub=await crypto.subtle.exportKey('jwk',key.publicKey);
 const b64=(v:Uint8Array)=>Buffer.from(v).toString('base64url');const credentialId=b64(new Uint8Array([1,2,3,4]));
 db.db.prepare('INSERT INTO app_lock_passkeys(id,account_scope,credential_id,public_key,rp_id) VALUES(?,?,?,?,?)').run('fixture-passkey',ACCOUNT_SCOPE,credentialId,JSON.stringify(pub),'website.example.test');
 const options=await call(passkeyOptions,'app-lock/passkeys/auth/options','POST',{},pending.cookie);
 const data=options.data.authentication;
 const client=new TextEncoder().encode(JSON.stringify({type:'webauthn.get',challenge:data.publicKey.challenge,origin:'https://website.example.test'}));
 const authData=new Uint8Array(37);authData.set(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('website.example.test'))));authData[32]=5;authData[36]=1;
 const signed=new Uint8Array(69);signed.set(authData);signed.set(new Uint8Array(await crypto.subtle.digest('SHA-256',client)),37);
 const signature=new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key.privateKey,signed));
 const body={challengeId:data.challengeId,remember:true,credential:{id:credentialId,rawId:credentialId,response:{clientDataJSON:b64(client),authenticatorData:b64(authData),signature:b64(signature)}}};
 const verified=await call(passkeyVerify,'app-lock/passkeys/auth/verify','POST',body,pending.cookie);
 assert.equal(verified.status,200);assert.equal(verified.data.session.method,'passkey');assert.equal(verified.data.session.expiresAt-now,TRUST_MS);
 assert.equal((await guard('investments','GET',verified.cookie)).status,200);
 assert.equal((await call(passkeyVerify,'app-lock/passkeys/auth/verify','POST',body,verified.cookie)).status,400);
});
