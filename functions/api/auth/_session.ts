export interface WebsiteAuthEnv {
 DB: D1Database; APP_AUTH_ENFORCE?: string; HOUSEHOLD_LEDGER_MEMBERS?: string;
 APP_READ_API_KEY?: string;
}
export interface WebsiteSession {
 token_hash:string; member_email:string; display_name:string; picture:string; device_name:string;
 created_at:number; expires_at:number; unlocked_at:number; last_seen_at:number;
 trusted:number; locked:number; idle_ms:number; revoked_at:number; verified_method:string;
}
export const COOKIE = "__Host-kidsledger_session";
export const TRUST_MS = 30 * 86400000;
export class AuthError extends Error {constructor(public status:number,message:string){super(message);}}
export const authEnabled = (env: WebsiteAuthEnv) => env.APP_AUTH_ENFORCE === "1";
export const authJson = (status:number,value:unknown,cookie?:string) => new Response(JSON.stringify(value),{
 status,headers:{"Content-Type":"application/json","Cache-Control":"no-store",...(cookie?{"Set-Cookie":cookie}:{})},
});
export async function authSafe(fn:()=>Promise<Response>) {
 try{return await fn();}catch(e){return authJson(e instanceof AuthError?e.status:503,{ok:false,error:e instanceof AuthError?e.message:"網站登入服務暫時無法使用，請稍後重試"});}
}
export const hashToken = async(value:string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)))].map(n=>n.toString(16).padStart(2,"0")).join("");
export const randomToken = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
export const cookieValue = (request:Request) => {
 const values=(request.headers.get("Cookie")||"").split(";").map(s=>s.trim()).filter(s=>s.startsWith(COOKIE+"="));
 if(values.length!==1)return "";
 const value=values[0].slice(COOKIE.length+1);return /^[A-Za-z0-9_-]{43}$/.test(value)?value:"";
};
export const sessionCookie = (token:string,seconds:number) => `${COOKIE}=${token}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${Math.max(0,Math.floor(seconds))}`;
export const clearCookie = () => sessionCookie("",0);
export function sameOrigin(request:Request) {
 const origin=request.headers.get("Origin");
 if((origin && origin!==new URL(request.url).origin)||request.headers.get("Sec-Fetch-Site")==="cross-site")throw new AuthError(403,"不允許跨網站存取");
}
export function members(env:WebsiteAuthEnv) {
 const allowed=String(env.HOUSEHOLD_LEDGER_MEMBERS||"").split(",").map(s=>s.trim().toLowerCase()).filter(Boolean);
 if(!allowed.length)throw new AuthError(503,"網站家庭成員名單尚未設定");return allowed;
}
export async function getWebsiteSession(request:Request,env:WebsiteAuthEnv,allowLocked=false,touch=false,oauthReturn=false) {
 if(oauthReturn){if(request.method!=="GET"||new URL(request.url).pathname!=="/api/calendar/connect/callback")throw new AuthError(403,"無效授權回傳");}else sameOrigin(request);
 const allowed=members(env),token=cookieValue(request);
 if(!token)throw new AuthError(401,"網站登入已過期，請重新登入一次");
 const row=await env.DB.prepare("SELECT * FROM website_sessions WHERE token_hash=?").bind(await hashToken(token)).first<WebsiteSession>();
 const now=Date.now();
 if(!row || row.revoked_at || row.expires_at<=now)throw new AuthError(401,"網站登入已過期或裝置已撤銷，請重新登入");
 if(!allowed.includes(row.member_email))throw new AuthError(403,"此帳號已不在家庭成員名單");
 const locked=!!row.locked || (!row.trusted && now-row.last_seen_at>=row.idle_ms);
 if(locked && !allowLocked)throw new AuthError(423,"網站已鎖定，請先用密碼或 Passkey 解鎖");
 if(touch && !locked && !row.trusted && now-row.last_seen_at>30000)
  await env.DB.prepare("UPDATE website_sessions SET last_seen_at=? WHERE token_hash=? AND revoked_at=0").bind(now,row.token_hash).run();
 return {...row,locked:locked?1:0};
}
export function sessionView(row:WebsiteSession) {
 return {enabled:true,ok:true,locked:!!row.locked,trusted:!!row.trusted,expiresAt:row.expires_at,method:row.verified_method,
  user:{email:row.member_email,name:row.display_name,picture:row.picture,accessToken:"",expiresAt:row.expires_at}};
}
export async function authBody(request:Request) {
 sameOrigin(request);
 if(!request.headers.get("Content-Type")?.startsWith("application/json"))throw new AuthError(415,"請使用JSON格式");
 const reader=request.body?.getReader();if(!reader)throw new AuthError(400,"缺少資料");
 const parts:Uint8Array[]=[];let count=0;
 while(true){const r=await reader.read();if(r.done)break;count+=r.value.length;if(count>10000){await reader.cancel();throw new AuthError(413,"登入資料過大");}parts.push(r.value);}
 const bytes=new Uint8Array(count);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
 try {const data=JSON.parse(new TextDecoder().decode(bytes));if(!data||typeof data!=="object"||Array.isArray(data))throw 0;return data;}catch{throw new AuthError(400,"JSON格式錯誤");}
}
export async function throttleAuth(request:Request,env:WebsiteAuthEnv,flow:string,limit:number) {
 const now=Date.now(),window=Math.floor(now/900000)*900000;
 // Hash the IP; no raw address or submitted password/token is retained.
 const key=await hashToken(flow+":"+(request.headers.get("CF-Connecting-IP")||"unknown"));
 const r=await env.DB.prepare("INSERT INTO website_auth_attempts(key_hash,window_start,attempts) VALUES(?,?,1) ON CONFLICT(key_hash) DO UPDATE SET attempts=CASE WHEN window_start<>excluded.window_start THEN 1 ELSE attempts+1 END,window_start=excluded.window_start WHERE window_start<>excluded.window_start OR attempts<?").bind(key,window,limit).run();
 if(r.meta.changes!==1)throw new AuthError(429,"嘗試次數過多，請15分鐘後再試");
}
async function sessionCandidate(request:Request,profile:{email:string;name:string;picture:string},trusted:boolean) {
 const token=randomToken(),now=Date.now(),expires=now+(trusted?TRUST_MS:600000);
 const agent=request.headers.get("User-Agent")||"";
 const device=/iPhone|iPad/.test(agent)?"iPhone／iPad":/Android/.test(agent)?"Android":/Windows/.test(agent)?"Windows":/Mac/.test(agent)?"Mac":"瀏覽器裝置";
 const row:WebsiteSession={token_hash:await hashToken(token),member_email:profile.email,display_name:profile.name,picture:profile.picture,device_name:device,created_at:now,expires_at:expires,unlocked_at:trusted?now:0,last_seen_at:now,trusted:trusted?1:0,locked:trusted?0:1,idle_ms:600000,revoked_at:0,verified_method:trusted?"password":""};
 return {row,token};
}
function insertSession(env:WebsiteAuthEnv,row:WebsiteSession,prior?:string) {
 const email = prior ? "CASE WHEN EXISTS(SELECT 1 FROM website_sessions WHERE token_hash=? AND revoked_at=0 AND expires_at>?) THEN ? ELSE NULL END" : "?";
 return env.DB.prepare(`INSERT INTO website_sessions(token_hash,member_email,display_name,picture,device_name,created_at,expires_at,unlocked_at,last_seen_at,trusted,locked,idle_ms,verified_method,revoked_at) VALUES(?,${email},?,?,?,?,?,?,?,?,?,?,?,0)`)
 .bind(row.token_hash,...(prior?[prior,Date.now(),row.member_email]:[row.member_email]),row.display_name,row.picture,row.device_name,row.created_at,row.expires_at,row.unlocked_at,row.last_seen_at,row.trusted,row.locked,row.idle_ms,row.verified_method);
}
export async function createWebsiteSession(request:Request,env:WebsiteAuthEnv,profile:{email:string;name:string;picture:string},trusted=false) {
 const next=await sessionCandidate(request,profile,trusted);await insertSession(env,next.row).run();
 return {row:next.row,cookie:sessionCookie(next.token,(next.row.expires_at-Date.now())/1000)};
}
export async function unlockWebsiteSession(request:Request,env:WebsiteAuthEnv,remember=true,method="password") {
 const old=await getWebsiteSession(request,env,true),now=Date.now();
 const next=await sessionCandidate(request,{email:old.member_email,name:old.display_name,picture:old.picture},true);
 let idleMs=600000;
 try{const setting=await env.DB.prepare("SELECT idle_lock_minutes FROM app_settings WHERE id=1").first<{idle_lock_minutes:number}>();if(setting && Number.isFinite(setting.idle_lock_minutes))idleMs=Math.min(120,Math.max(1,setting.idle_lock_minutes))*60000;}catch{/* Isolated fixture has no legacy settings. */}
 next.row.trusted=remember?1:0;next.row.expires_at=now+(remember?TRUST_MS:12*3600000);next.row.idle_ms=idleMs;next.row.verified_method=method;
 // The NOT NULL member column makes a concurrent revoked/expired predecessor abort the entire batch.
 await env.DB.batch([insertSession(env,next.row,old.token_hash),env.DB.prepare("UPDATE website_sessions SET revoked_at=? WHERE token_hash=? AND revoked_at=0").bind(now,old.token_hash)]);
 return {row:next.row,cookie:sessionCookie(next.token,(next.row.expires_at-now)/1000)};
}
