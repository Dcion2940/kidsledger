import React,{useState,useEffect} from "react";
import {websiteAuthRequest} from "./session";
export default function TrustedDevices({onCurrentRevoked}:{onCurrentRevoked:()=>void}) {
 const [rows,setRows]=useState<any[]>([]),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const load=async()=>{try{setRows((await websiteAuthRequest("devices")).devices);setError("");}catch(e){setError(e instanceof Error?e.message:"裝置清單讀取失敗");}};
 useEffect(()=>{void load();},[]);
 const revoke=async(id:string)=>{setBusy(true);try{const result=await websiteAuthRequest("devices","DELETE",{id});if(result.current)onCurrentRevoked();else await load();}catch(e){setError(e instanceof Error?e.message:"撤銷失敗");}finally{setBusy(false);}};
 return <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3" aria-label="網站登入裝置">
  <h3 className="font-black">網站登入裝置</h3>
  <p className="text-sm text-slate-500">常用裝置可記住30天；撤銷後該裝置下次需重新登入。</p>
  {error&&<p role="alert" className="text-rose-600">{error}</p>}
  {rows.map(row=><div key={row.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2">
   <div>{row.name}{row.current?"（目前裝置）":""}<p className="text-xs text-slate-500">{row.trusted?"常用裝置":"需解鎖"} · 到期 {new Date(row.expiresAt).toLocaleDateString("zh-TW")}</p></div>
   <button disabled={busy} onClick={()=>void revoke(row.id)} className="rounded-xl border px-3 py-2 text-sm">{row.current?"登出此裝置":"撤銷"}</button>
  </div>)}
 </section>;
}
