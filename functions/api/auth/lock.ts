import {authJson,authSafe,authBody,getWebsiteSession,type WebsiteAuthEnv} from "./_session";
export const onRequestPost:PagesFunction<WebsiteAuthEnv>=({request,env})=>authSafe(async()=>{
 await authBody(request);const row=await getWebsiteSession(request,env,true);
 await env.DB.prepare("UPDATE website_sessions SET locked=1 WHERE token_hash=?").bind(row.token_hash).run();return authJson(200,{ok:true});
});
