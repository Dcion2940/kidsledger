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
const database = new SqliteD1(
  process.env.HOUSEHOLD_PREVIEW_DATABASE ||
    "tmp/household-preview/fixture.sqlite",
);
const env = {
  DB: database,
  HOUSEHOLD_LEDGER_MEMBERS: "alice@example.test,bob@example.test",
};
let unavailable = false;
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
  if (url.startsWith("https://api.frankfurter.dev/v2/rate/")) {
    const uri = new URL(url),
      currency = uri.pathname.split("/")[3],
      date = uri.searchParams.get("date");
    if (!["JPY", "USD", "EUR"].includes(currency))
      return Response.json({}, { status: 422 });
    return Response.json({
      date,
      base: currency,
      quote: "TWD",
      rate: currency === "JPY" ? 0.20529 : currency === "USD" ? 32.4 : 34.9,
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
        entries: database.db
          .prepare("SELECT count(*) AS count FROM household_ledger_entries")
          .get(),
      });
    else if (url.pathname === "/__fixture/failure") {
      unavailable = url.searchParams.get("on") === "1";
      response = Response.json({ ok: true, unavailable });
    } else if (url.pathname.startsWith("/api/household-ledger/")) {
      requests.push({ path: url.pathname, method: req.method || "GET" });
      if (unavailable)
        response = Response.json(
          { ok: false, error: "測試：帳本暫時不可用" },
          { status: 503 },
        );
      else {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const bytes = Buffer.concat(chunks);
        const request = new Request(url, {
          method: req.method,
          headers: req.headers as any,
          body: bytes.length ? bytes : undefined,
        });
        const id = url.pathname.split("/")[4] || "";
        const handler = url.pathname.endsWith("/categories")
          ? req.method === "GET"
            ? getCategories
            : changeCategories
          : url.pathname.endsWith("/fx")
            ? quote
            : req.method === "GET"
              ? list
              : req.method === "POST"
                ? create
                : req.method === "PUT"
                  ? update
                  : remove;
        response = await (handler as any)({ request, env, params: { id } });
      }
    } else if (url.pathname.startsWith("/api/")) {
      requests.push({ path: url.pathname, method: req.method || "GET" });
      response = Response.json({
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
    } else {
      const index =
          url.pathname.startsWith("/__fixture/") || url.pathname === "/",
        file = index
          ? resolve("dist/index.html")
          : resolve("dist", "." + url.pathname);
      if (!file.startsWith(resolve("dist") + "/") || !existsSync(file)) {
        response = new Response("Not found", { status: 404 });
      } else {
        let data: any = readFileSync(file);
        if (index && url.pathname.startsWith("/__fixture/")) {
          const who = url.pathname === "/__fixture/bob" ? "bob" : "alice";
          const bootstrap = `<script>localStorage.setItem('kidsledger_user',JSON.stringify({name:'測試 ${who}',email:'${who}@example.test',picture:'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E',accessToken:'${who}',expiresAt:Date.now()+86400000}));localStorage.setItem('kidsledger_last_active_tab_${who}@example.test','HOUSEHOLD_LEDGER');localStorage.setItem('kidsledger_device_app_lock_preferences_v1',JSON.stringify({'${who}@example.test':{requireAppUnlock:false}}));</script>`;
          data = data
            .toString()
            .replace("<head>", "<head>" + bootstrap)
            .replace(
              "</body>",
              '<div style="position:fixed;bottom:0;left:8px;z-index:100;font-size:10px;pointer-events:none;color:#46554b;background:#fff">本機測試帳號／模擬匯率 · 非正式帳本</div></body>',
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
    `Local fixture preview: http://127.0.0.1:${port}/__fixture/alice (mock Google + FX, persistent test SQLite)`,
  ),
);
