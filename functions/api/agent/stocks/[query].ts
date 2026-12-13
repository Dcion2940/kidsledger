import {authorize,queryStocks,authSafe,authJson,AuthError,type StockAgentEnv} from './_shared';
export const onRequest:PagesFunction<StockAgentEnv>=({request,env,params})=>authSafe(async()=>{
 if(request.method!=='GET')return new Response(null,{status:405,headers:{Allow:'GET','Cache-Control':'no-store'}});
 await authorize(request,env);
 const input:Record<string,unknown>={};
 new URL(request.url).searchParams.forEach((value,key)=>{if(key in input)throw new AuthError(400,'參數重複');input[key]=['offset','limit'].includes(key)?Number(value):value;});
 return authJson(200,await queryStocks(env,String(params.query),input));
});
