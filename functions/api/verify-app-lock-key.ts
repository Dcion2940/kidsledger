import {authEnabled,authSafe,authBody,authJson,AuthError,getWebsiteSession,throttleAuth,unlockWebsiteSession,sessionView,type WebsiteAuthEnv} from "./auth/_session";
interface Env extends WebsiteAuthEnv {
  APP_LOCK_KEY?: string;
}

interface VerifyRequestBody {
  password?: string;
}

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json'
    }
  });

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if(authEnabled(env))return authSafe(async()=>{
    const input=await authBody(request);await getWebsiteSession(request,env,true);
    if(!env.APP_LOCK_KEY)throw new AuthError(503,"網站解鎖尚未設定");
    if(typeof input.password!=="string"||!input.password)throw new AuthError(400,"請輸入解鎖密碼");
    await throttleAuth(request,env,"password",10);
    if(input.password!==env.APP_LOCK_KEY)throw new AuthError(401,"解鎖密碼錯誤");
    const next=await unlockWebsiteSession(request,env,input.remember!==false);
    return authJson(200,{...sessionView(next.row),session:sessionView(next.row)},next.cookie);
  });
  if (!env.APP_LOCK_KEY) {
    return json(500, { ok: false, error: 'APP_LOCK_KEY is not configured' });
  }

  let payload: VerifyRequestBody = {};
  try {
    payload = await request.json();
  } catch {
    return json(400, { ok: false, error: 'Invalid request body' });
  }

  if (!payload.password) {
    return json(400, { ok: false, error: 'Password is required' });
  }

  if (payload.password !== env.APP_LOCK_KEY) {
    return json(401, { ok: false, error: 'Invalid password' });
  }

  return json(200, { ok: true });
};
