import {authJson,authSafe,authBody,AuthError,getWebsiteSession,clearCookie,type WebsiteAuthEnv} from "./_session";
export const onRequestGet:PagesFunction<WebsiteAuthEnv>=({request,env})=>authSafe(async()=>{
 const row=await getWebsiteSession(request,env);
 const records=await env.DB.prepare("SELECT token_hash,device_name,expires_at,created_at,trusted FROM website_sessions WHERE member_email=? AND revoked_at=0 AND expires_at>? AND unlocked_at>0 ORDER BY created_at DESC LIMIT 50").bind(row.member_email,Date.now()).all<any>();
 return authJson(200,{ok:true,devices:records.results.map(r=>({id:r.token_hash,name:r.device_name,expiresAt:r.expires_at,createdAt:r.created_at,trusted:!!r.trusted,current:r.token_hash===row.token_hash}))});
});
export const onRequestDelete:PagesFunction<WebsiteAuthEnv>=({request,env})=>authSafe(async()=>{
 const input=await authBody(request),row=await getWebsiteSession(request,env);
 if(typeof input.id!=="string"||!/^[a-f0-9]{64}$/.test(input.id))throw new AuthError(400,"裝置編號無效");
 await env.DB.prepare("UPDATE website_sessions SET revoked_at=? WHERE token_hash=? AND member_email=?").bind(Date.now(),input.id,row.member_email).run();
 return authJson(200,{ok:true,current:input.id===row.token_hash},input.id===row.token_hash?clearCookie():undefined);
});
