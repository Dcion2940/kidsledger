import {onRequestGet as authGet,onRequestPost as authPost} from "../functions/api/auth/session";
import {onRequestPost as authUnlock} from "../functions/api/verify-app-lock-key";
import {onRequestPost as authLogout} from "../functions/api/auth/logout";
import {onRequestPost as authLock} from "../functions/api/auth/lock";
import {onRequestPost as authDevice} from "../functions/api/auth/device";
import {onRequestGet as authDevices,onRequestDelete as authRevoke} from "../functions/api/auth/devices";
import {onRequest as authMiddleware} from "../functions/api/_middleware";
import { onRequestPost as parseReceipt } from "../functions/api/household-ledger/receipts/parse";
// Explicit local fixture server. Never imported by the application or Functions.
import { createServer } from "node:http";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve, extname } from "node:path";
import { SqliteD1 } from "./helpers/sqlite-d1";
import {
  onRequestGet as list,
  onRequestPost as create,
} from "../functions/api/household-ledger/entries/index";
import {
  onRequestPut as update,
  onRequestDelete as remove,
} from "../functions/api/household-ledger/entries/[id]";
import { onRequestGet as quote } from "../functions/api/household-ledger/fx";
import {
  onRequestGet as getCategories,
  onRequestPut as changeCategories,
} from "../functions/api/household-ledger/categories";
mkdirSync("tmp/household-preview", { recursive: true });
const port = Number(process.env.HOUSEHOLD_PREVIEW_PORT || 8789);
const webroot = resolve(process.env.HOUSEHOLD_PREVIEW_WEBROOT || "dist");
const database = new SqliteD1(
  process.env.HOUSEHOLD_PREVIEW_DATABASE ||
    "tmp/household-preview/fixture.sqlite",
);
const env = {
  DB: database,
  APP_AUTH_ENFORCE:process.env.HOUSEHOLD_PREVIEW_AUTH === "1" ? "1" : undefined,
  APP_LOCK_KEY:"123456",
  OPENAI_API_KEY: "fixture-only-not-a-real-key",
  HOUSEHOLD_LEDGER_MEMBERS: "alice@example.test,bob@example.test",
};
let lastAiInput: unknown = null;
let unavailable = false;
let receiptScenario = "items";
const requests: { path: string; method: string }[] = [];
globalThis.fetch = (async (input: any, options: any) => {
  const url = String(input);
  if (url === "https://www.googleapis.com/oauth2/v3/userinfo") {
    const token = new Headers(options.headers).get("Authorization");
    if (!["Bearer alice", "Bearer bob"].includes(token || ""))
      return Response.json({}, { status: 401 });
    return Response.json({
      email:
        token === "Bearer alice" ? "alice@example.test" : "bob@example.test",
      email_verified: true,
    });
  }
  if (url === "https://api.openai.com/v1/responses") {
    if (receiptScenario === "failure")
      return Response.json({ error: { message: "fixture" } }, { status: 429 });
    if (receiptScenario === "delayed")
      await new Promise((r) => setTimeout(r, 800));
    const input = JSON.parse(options.body);
    const supplied = JSON.parse(input.input[1].content[0].text);
    lastAiInput = {expenseText: supplied.expenseText, additionalContext: supplied.additionalContext, imageCount: input.input[1].content.filter((c: any) => c.type === "input_image").length};
    const single = receiptScenario === "total";
    const result = {
      kind: receiptScenario === "refund" ? "refund" : "expense",
      merchant: "模擬商店",
      date: "2026-12-07",
      currency: single ? "TWD" : "JPY",
      total: single ? "120" : "270",
      items: single
        ? []
        : [
            {
              name: "蘋果",
              quantity: "2",
              amount: "100",
              category: "food",
              subcategory: "水果",
            },
            {
              name: "咖啡",
              quantity: "1",
              amount: "200",
              category: "food",
              subcategory: "咖啡",
            },
          ],
      adjustments: single ? [] : [{ label: "整單折扣", amount: "-30" }],
      warnings: ["固定模擬資料，不是上傳圖片的真實辨識結果。"],
    };
    if (receiptScenario === "coupons") Object.assign(result, {
      currency: "TWD", total: "418", adjustments: [],
      items: [
        {name:"合成咖啡",quantity:"1",amount:"179",discount:"40",category:"food",subcategory:"咖啡"},
        {name:"合成衛生紙",quantity:"1",amount:"349",discount:"70",category:"shopping",subcategory:"日常"},
      ],
    });
    if (receiptScenario === "allowance") Object.assign(result, {
      currency: null, total: "344", adjustments: [{label:"折讓",amount:"7"}],
      items: [{name:"合成品項",quantity:"1",amount:"351",category:"food",subcategory:"食材"}],
    });
    if (supplied.expenseText) Object.assign(result, {
      currency: "TWD", total: null, adjustments: [],
      // Deliberately missing model labels: UI must exercise server automatic classification.
      items: [{name:"午餐",quantity:"",amount:"120",category:null,subcategory:null},{name:"咖啡",quantity:"",amount:"60",category:null,subcategory:null}],
    });
    return Response.json({
      status: "completed",
      output: [
        { content: [{ type: "output_text", text: JSON.stringify(result) }] },
      ],
    });
  }
  if (url.startsWith("https://api.frankfurter.dev/v2/rate/")) {
    const uri = new URL(url),
      currency = uri.pathname.split("/")[3],
      date = uri.searchParams.get("date");
    if (!["JPY", "USD", "EUR", "CNY"].includes(currency))
      return Response.json({}, { status: 422 });
    return Response.json({
      date,
      base: currency,
      quote: "TWD",
      rate: currency === "CNY" ? 4.5 : currency === "JPY" ? 0.20529 : currency === "USD" ? 32.4 : 34.9,
    });
  }
  throw new Error("Fixture server blocks outbound requests");
}) as typeof fetch;

createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://127.0.0.1:" + port);
    let response: Response;
    if (url.pathname === "/__fixture/state")
      response = Response.json({
        requests,
        lastAiInput,
        entries: database.db
          .prepare("SELECT count(*) AS count FROM household_ledger_entries")
          .get(),
      });
    else if (url.pathname === "/__fixture/receipt-scenario") {
      receiptScenario = url.searchParams.get("value") || "items";
      response = Response.json({ ok: true, receiptScenario });
    } else if (url.pathname === "/__fixture/failure") {
      unavailable = url.searchParams.get("on") === "1";
      response = Response.json({ ok: true, unavailable });
    } else if (url.pathname.startsWith("/api/")) {
      requests.push({path:url.pathname,method:req.method||"GET"});
      const chunks=[];for await(const chunk of req)chunks.push(chunk);const bytes=Buffer.concat(chunks);
      const request=new Request(url,{method:req.method,headers:req.headers as any,body:bytes.length?bytes:undefined});
      const route = async (verifiedRequest=request) => {
        const handlers:Record<string,any>={
          "/api/auth/session":req.method==="GET"?authGet:authPost,
          "/api/auth/logout":authLogout,"/api/auth/lock":authLock,"/api/auth/device":authDevice,
          "/api/auth/devices":req.method==="GET"?authDevices:authRevoke,
          "/api/verify-app-lock-key":authUnlock,
        };
        let handler=handlers[url.pathname];
        if(url.pathname.startsWith("/api/household-ledger/")) {
          if(unavailable)return Response.json({ok:false,error:"測試：帳本暫時不可用"},{status:503});
          handler=url.pathname.endsWith("/receipts/parse")?parseReceipt:url.pathname.endsWith("/categories")?(req.method==="GET"?getCategories:changeCategories):url.pathname.endsWith("/fx")?quote:req.method==="GET"?list:req.method==="POST"?create:req.method==="PUT"?update:remove;
        }
        if(handler) {
          let r=await handler({request:verifiedRequest,env,params:{id:url.pathname.split("/")[4]||""}});
          if(url.pathname.endsWith("/receipts/parse")&&r.ok)r=Response.json({...await r.json(),simulated:true});
          return r;
        }
        return Response.json({
        ok: true,
        children: [
          {
            id: "fixture-child",
            name: "測試人物",
            role: "CHILD",
            avatar:
              "data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E",
          },
        ],
        transactions: [],
        investments: [],
        records: [],
        prices: [],
        members: [],
        events: [],
        passkeys: [],
        settings: { idleLockMinutes: 10 },
        connected: false,
        authorized: false,
      });
      };
      response=env.APP_AUTH_ENFORCE==="1"?await authMiddleware({request,env,data:{},next:route} as any):await route();
    } else {
      const index =
          url.pathname.startsWith("/__fixture/") || url.pathname === "/",
        file = index
          ? resolve(webroot, "index.html")
          : resolve(webroot, "." + url.pathname);
      if (!file.startsWith(webroot + "/") || !existsSync(file)) {
        response = new Response("Not found", { status: 404 });
      } else {
        let data: any = readFileSync(file);
        if (index && url.pathname.startsWith("/__fixture/")) {
          const who = url.pathname === "/__fixture/bob" ? "bob" : "alice";
          const mockSpeech = url.searchParams.get("speech") === "mock" ? `<script>window.SpeechRecognition=class { start(){this.timer=setTimeout(()=>{this.onresult?.({results:[Object.assign([{transcript:'今天午餐120元、咖啡60元'}],{isFinal:true})]});this.onend?.();},300)} stop(){clearTimeout(this.timer);this.onend?.()} abort(){clearTimeout(this.timer)} };</script>` : "";
          const mockGoogle = env.APP_AUTH_ENFORCE === "1" ? `<script>window.google={accounts:{oauth2:{initTokenClient(options){return {requestAccessToken(){options.callback({access_token:'${who}',expires_in:1})}}}}}};</script>` : "";
          const bootstrap = mockGoogle + mockSpeech + `<script>localStorage.setItem('kidsledger_user',JSON.stringify({name:'測試 ${who}',email:'${who}@example.test',picture:'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E',accessToken:'${who}',expiresAt:${url.pathname === "/__fixture/expired" ? "Date.now()-1000" : "Date.now()+86400000"}}));localStorage.setItem('kidsledger_last_active_tab_${who}@example.test','HOUSEHOLD_LEDGER');localStorage.setItem('kidsledger_device_app_lock_preferences_v1',JSON.stringify({'${who}@example.test':{requireAppUnlock:false}}));</script>`;
          data = data
            .toString()
            .replace(env.APP_AUTH_ENFORCE === "1" ? '<script src="https://accounts.google.com/gsi/client" async defer></script>' : '__no_replacement__', '')
            .replace("<head>", "<head>" + bootstrap)
            .replace(
              "</body>",
              '<div style="position:fixed;bottom:0;left:8px;z-index:100;font-size:10px;pointer-events:none;color:#46554b;background:#fff">本機測試帳號／模擬 AI／匯率 · 非正式帳本</div></body>',
            );
        }
        const types: any = {
          ".html": "text/html",
          ".js": "text/javascript",
          ".css": "text/css",
          ".svg": "image/svg+xml",
        };
        response = new Response(data, {
          headers: {
            "Content-Type": types[extname(file)] || "application/octet-stream",
            "Cache-Control": "no-store",
          },
        });
      }
    }
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    res.writeHead(500);
    res.end("Fixture error");
    console.error(error);
  }
}).listen(port, "127.0.0.1", () =>
  console.log(
    `Local fixture preview: http://127.0.0.1:${port}/__fixture/alice (mock Google + AI + FX, persistent test SQLite)`,
  ),
);
