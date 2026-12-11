import {authEnabled,authJson,authSafe,authBody,AuthError,members,createWebsiteSession,getWebsiteSession,throttleAuth,sessionView,cookieValue,hashToken,type WebsiteAuthEnv} from "./_session";
export const onRequestGet:PagesFunction<WebsiteAuthEnv>=({request,env})=>authSafe(async()=>{
 if(!authEnabled(env))return authJson(200,{ok:true,enabled:false});
 return authJson(200,sessionView(await getWebsiteSession(request,env,true)));
});
export const onRequestPost:PagesFunction<WebsiteAuthEnv>=({request,env})=>authSafe(async()=>{
 if(!authEnabled(env))throw new AuthError(503,"網站持續登入尚未啟用");
 const input=await authBody(request),allowed=members(env);
 if(typeof input.accessToken!=="string"||!/^\S{1,4096}$/.test(input.accessToken))throw new AuthError(400,"Google登入資料無效");
 await throttleAuth(request,env,"google",20);
 let response:Response;
 try{response=await fetch("https://www.googleapis.com/oauth2/v3/userinfo",{headers:{Authorization:"Bearer "+input.accessToken},signal:AbortSignal.timeout(10000)});}catch{throw new AuthError(503,"Google身分驗證暫時無法連線");}
 if(!response.ok)throw new AuthError(401,"Google登入未完成，請重試");
 const profile=await response.json() as any;const email=String(profile.email||"").toLowerCase();
 if(profile.email_verified!==true||!allowed.includes(email))throw new AuthError(403,"此Google帳號未獲家庭網站授權");
 const picture=typeof profile.picture==="string"&&/^https:\/\//.test(profile.picture)?profile.picture.slice(0,1000):"";
 // An untrusted/pending session never inherits trust from localStorage or submitted fields.
 const next=await createWebsiteSession(request,env,{email,name:String(profile.name||email).slice(0,100),picture});
 const prior=cookieValue(request);if(prior)await env.DB.prepare("UPDATE website_sessions SET revoked_at=? WHERE token_hash=?").bind(Date.now(),await hashToken(prior)).run();
 return authJson(200,sessionView(next.row),next.cookie);
});
