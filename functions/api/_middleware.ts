import {authEnabled,authSafe,AuthError,getWebsiteSession,hashToken,sameOrigin,type WebsiteAuthEnv} from "./auth/_session";
export const onRequest:PagesFunction<WebsiteAuthEnv & {HOUSEHOLD_STAGING_ONLY?:string;PRICE_SYNC_KEY?:string}>=context=>authSafe(async()=>{
 const {request,env}=context;const path=new URL(request.url).pathname.replace(/\/$/,""),method=request.method;
 const household=/^\/api\/household-ledger\/(?:entries(?:\/[-\w]+)?|fx|categories|receipts\/parse)$/.test(path);
 const authRoute=/^\/api\/auth\/(?:session|logout|lock|device|devices)$/.test(path);
 const passkey=/^\/api\/app-lock\/passkeys(?:\/[-\w]+|\/(?:auth|register)\/(?:options|verify))?$/.test(path);
 const stockAgent=/^\/api\/agent\/stocks\/(?:portfolio|trades|prices|mcp)$/.test(path);
 if(env.HOUSEHOLD_STAGING_ONLY==="1" && !household && !authRoute && !passkey && !stockAgent && path!=="/api/verify-app-lock-key")
  throw new AuthError(403,"這是家庭帳本隔離測試站，其他功能 API 已停用");
 if(stockAgent)return context.next(); // Dedicated handler requires its own scoped, expiring credential.
 if(!authEnabled(env))return context.next();
 if(path==="/api/calendar/connect/callback"&&method==="GET")return context.next(); // Validated by one-use cookie-bound state, including cross-site Google return.
 sameOrigin(request);
 if(authRoute || path==="/api/verify-app-lock-key")return context.next(); // Each handler validates its session/state.
 // These narrowly named service endpoints retain their own mandatory secrets, not browser identity.
 const services:Record<string,string>={
  "/api/backup/export":"GET","/api/prices/bulk-upsert":"POST",
  "/api/calendar/rollover/process-due":"POST","/api/telegram/process-due":"POST",
  "/api/calendar/shortcut-create":"POST","/api/calendar/shortcut-ai/prepare":"POST","/api/calendar/shortcut-ai/commit":"POST",
 };
 if(services[path]===method)return context.next();
 // The price worker may read only its own symbol list with its existing write-back credential.
 if(path==="/api/prices"&&method==="GET"&&env.PRICE_SYNC_KEY){
  const supplied=request.headers.get("x-price-sync-key")||"";
  if(supplied && await hashToken(supplied)===await hashToken(env.PRICE_SYNC_KEY))return context.next();
 }
 const readRoutes=["/api/investments","/api/prices","/api/settings"];
 if(method==="GET"&&readRoutes.includes(path)&&env.APP_READ_API_KEY){
  const supplied=request.headers.get("x-kidsledger-read-key")||"";
  if(supplied && await hashToken(supplied)===await hashToken(env.APP_READ_API_KEY))return context.next();
 }
 const pending=(path==="/api/app-lock/passkeys"&&method==="GET")||/^\/api\/app-lock\/passkeys\/auth\/(options|verify)$/.test(path);
 const actor=await getWebsiteSession(request,env,pending,true);
 if(path.startsWith("/api/app-lock/passkeys/register/")&&(actor.verified_method!=="password"||Date.now()-actor.unlocked_at>300000))
  throw new AuthError(423,"新增Passkey前請重新用密碼解鎖一次");
 context.data.websiteSession=actor;
 // A browser cannot choose another Calendar user by changing its header or client profile.
 const headers=new Headers(request.headers);headers.set("x-kidsledger-user-email",actor.member_email);
 return context.next(new Request(request,{headers}));
});
