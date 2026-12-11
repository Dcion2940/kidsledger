import {authJson,authSafe,authBody,AuthError,getWebsiteSession,sessionView,sessionCookie,cookieValue,TRUST_MS,type WebsiteAuthEnv} from "./_session";
export const onRequestPost:PagesFunction<WebsiteAuthEnv>=({request,env})=>authSafe(async()=>{
 const input=await authBody(request),row=await getWebsiteSession(request,env);
 if(typeof input.requireAppUnlock!=="boolean")throw new AuthError(400,"裝置設定無效");
 if(!input.requireAppUnlock && Date.now()-row.unlocked_at>300000)throw new AuthError(423,"請先解鎖一次，再記住這台裝置");
 const now=Date.now();row.trusted=input.requireAppUnlock?0:1;row.last_seen_at=now;
 // Trust settings cannot silently extend an existing 30-day absolute lifetime.
 row.expires_at=row.trusted?row.created_at+TRUST_MS:Math.min(now+12*3600000,row.expires_at);
 await env.DB.prepare("UPDATE website_sessions SET trusted=?,expires_at=?,last_seen_at=? WHERE token_hash=? AND revoked_at=0").bind(row.trusted,row.expires_at,now,row.token_hash).run();
 return authJson(200,sessionView(row),sessionCookie(cookieValue(request),(row.expires_at-now)/1000));
});
