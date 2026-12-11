import {authJson,authSafe,authBody,cookieValue,hashToken,clearCookie,type WebsiteAuthEnv} from "./_session";
export const onRequestPost:PagesFunction<WebsiteAuthEnv>=({request,env})=>authSafe(async()=>{
 await authBody(request);const token=cookieValue(request);
 if(token)await env.DB.prepare("UPDATE website_sessions SET revoked_at=? WHERE token_hash=?").bind(Date.now(),await hashToken(token)).run();
 return authJson(200,{ok:true},clearCookie());
});
