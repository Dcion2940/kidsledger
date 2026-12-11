import {getWebsiteSession,randomToken,hashToken,AuthError,type WebsiteAuthEnv} from "./_session";
export async function newCalendarState(request:Request,env:WebsiteAuthEnv,returnTo:string) {
 const session=await getWebsiteSession(request,env),state=randomToken(),now=Date.now();
 const url=new URL(returnTo||"/",new URL(request.url).origin);
 if(url.origin!==new URL(request.url).origin)throw new AuthError(400,"返回位置無效");
 await env.DB.prepare("INSERT INTO website_oauth_states(state_hash,session_hash,member_email,return_to,expires_at,used_at) VALUES(?,?,?,?,?,0)").bind(await hashToken(state),session.token_hash,session.member_email,url.pathname+url.search,now+600000).run();
 return state;
}
export async function consumeCalendarState(request:Request,env:WebsiteAuthEnv,state:string|null) {
 const session=await getWebsiteSession(request,env,false,false,true);
 if(!state||!/^[A-Za-z0-9_-]{43}$/.test(state))throw new AuthError(403,"授權狀態無效，請重新連接行事曆");
 const hash=await hashToken(state),now=Date.now();
 const row=await env.DB.prepare("SELECT * FROM website_oauth_states WHERE state_hash=?").bind(hash).first<any>();
 if(!row||row.used_at||row.expires_at<=now||row.session_hash!==session.token_hash||row.member_email!==session.member_email)throw new AuthError(403,"授權狀態已過期或與目前裝置不符");
 const result=await env.DB.prepare("UPDATE website_oauth_states SET used_at=? WHERE state_hash=? AND used_at=0 AND expires_at>?").bind(now,hash,now).run();
 if(result.meta.changes!==1)throw new AuthError(403,"授權狀態已使用，請重新連接");
 return {appUserEmail:session.member_email,returnTo:row.return_to};
}
