import type {UserProfile} from "../../types";
export interface WebsiteSessionView {enabled:boolean;ok:boolean;locked:boolean;trusted:boolean;expiresAt:number;method?:"password"|"passkey";user:UserProfile;}
export class WebsiteLoginError extends Error {constructor(public status:number,message:string){super(message);}}
export async function websiteAuthRequest(path:string,method="GET",payload?:unknown):Promise<any> {
 const response=await fetch("/api/auth/"+path,{method,credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(15000),headers:payload===undefined?undefined:{"Content-Type":"application/json"},body:payload===undefined?undefined:JSON.stringify(payload)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new WebsiteLoginError(response.status,data.error||"無法確認網站登入，請重試");
 return data;
}
