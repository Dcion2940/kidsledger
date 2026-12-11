import {authEnabled,getWebsiteSession,AuthError,type WebsiteAuthEnv} from "../auth/_session";
import {
  EntryInput,
  FxQuote,
  LedgerEntry,
  CategoryCatalog,
  isIncomeCategory,
} from "../../../features/household-ledger/types";
import {
  convertToTwd,
  originalText,
  parseOriginal,
  normalizeCurrency,
  todayTaipei,
  validDate,
} from "../../../features/household-ledger/domain";
import { readCatalog } from "./_catalog";

export interface LedgerEnv extends WebsiteAuthEnv {
  DB: D1Database;
  HOUSEHOLD_LEDGER_MEMBERS?: string;
  HOUSEHOLD_LEDGER_ID?: string;
}
export const advanceRevision = (env: LedgerEnv, household: string) =>
  env.DB.prepare(
    "INSERT INTO household_ledger_state (household_id,revision) VALUES (?,1) ON CONFLICT(household_id) DO UPDATE SET revision=revision+1",
  ).bind(household);
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
export async function safe(action: () => Promise<Response>) {
  try {
    return await action();
  } catch (error) {
    return json(error instanceof ApiError ? error.status : 503, {
      ok: false,
      error:
        error instanceof ApiError
          ? error.message
          : "家庭帳本服務暫時不可用，請稍後重試",
    });
  }
}
export async function authenticate(request: Request, env: LedgerEnv) {
  if(authEnabled(env)) {
    try {const session=await getWebsiteSession(request,env);return {email:session.member_email,household:String(env.HOUSEHOLD_LEDGER_ID||"family")};}
    catch(e){if(e instanceof AuthError)throw new ApiError(e.status,e.message);throw e;}
  }
  const allowed = String(env.HOUSEHOLD_LEDGER_MEMBERS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (!allowed.length) throw new ApiError(503, "家庭帳本成員名單尚未設定");
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin)
    throw new ApiError(403, "不允許此來源");
  const auth = request.headers.get("Authorization") || "";
  if (!/^Bearer \S{1,4096}$/.test(auth))
    throw new ApiError(401, "請重新登入 Google");
  let response: Response;
  try {
    response = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: auth },
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new ApiError(503, "無法驗證登入，請稍後再試");
  }
  if (!response.ok)
    throw new ApiError(
      response.status === 401 || response.status === 403 ? 401 : 503,
      "Google 登入已失效或驗證暫時無法使用",
    );
  const profile = (await response.json()) as {
    email?: string;
    email_verified?: boolean;
  };
  const email = String(profile.email || "").toLowerCase();
  if (profile.email_verified !== true || !allowed.includes(email))
    throw new ApiError(403, "這個 Google 帳號未獲家庭帳本授權");
  return { email, household: String(env.HOUSEHOLD_LEDGER_ID || "family") };
}
export async function body(request: Request, limit = 100_000) {
  if (!request.headers.get("Content-Type")?.startsWith("application/json"))
    throw new ApiError(415, "請使用 JSON 格式");
  // Stream limit also covers requests with no Content-Length.
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, "缺少資料");
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new ApiError(413, "資料過大");
    }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(size);
  let cursor = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, cursor);
    cursor += chunk.length;
  }
  try {
    const value = JSON.parse(new TextDecoder().decode(bytes));
    if (!value || typeof value !== "object" || Array.isArray(value)) throw 0;
    return value;
  } catch {
    throw new ApiError(400, "JSON 格式錯誤");
  }
}
export const quoteFromRow = (r: any): FxQuote => ({
  id: r.id,
  currency: r.currency,
  requestedDate: r.requested_date,
  rate: r.rate,
  rateDate: r.rate_date,
  retrievedAt: r.retrieved_at,
  source: r.source,
});
export const entryFromRow = (r: any): LedgerEntry => ({
  id: r.id,
  date: r.date,
  type: r.kind,
  category: r.category,
  subcategory: r.subcategory,
  memo: r.memo,
  originalCurrency: r.original_currency,
  originalAmount: originalText(r.original_minor, r.original_currency),
  originalMinor: r.original_minor,
  twdCents: r.twd_cents,
  fx: JSON.parse(r.fx_json),
  version: r.version,
  createdBy: r.created_by,
  updatedBy: r.updated_by,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  batchId: r.batch_id,
});
export async function normalizeEntry(
  raw: EntryInput,
  env: LedgerEnv,
  existing?: LedgerEntry,
  catalogSnapshot?: CategoryCatalog,
) {
  if (!raw || typeof raw !== "object" || !validDate(raw.date))
    throw new ApiError(400, "日期無效");
  if (raw.type !== "EXPENSE" && raw.type !== "INCOME")
    throw new ApiError(400, "收支類型無效");
  const catalog =
    catalogSnapshot ||
    (await readCatalog(env.DB, String(env.HOUSEHOLD_LEDGER_ID || "family")));
  const category = catalog.categories.find((c) => c.id === raw.category);
  if (
    !category ||
    isIncomeCategory(raw.category, catalog.categories) !==
      (raw.type === "INCOME")
  )
    throw new ApiError(400, "分類無效");
  if (
    typeof raw.subcategory !== "string" ||
    raw.subcategory.length > 30 ||
    typeof raw.memo !== "string" ||
    raw.memo.length > 200
  )
    throw new ApiError(400, "分類／備註格式錯誤");
  const sameCategory =
    existing?.category === raw.category && existing.type === raw.type;
  if (category.archived && !sameCategory)
    throw new ApiError(400, "類別已停用，請重新選擇");
  if (
    raw.subcategory &&
    (!category.subs.includes(raw.subcategory) ||
      category.archivedSubs?.includes(raw.subcategory)) &&
    !(sameCategory && existing?.subcategory === raw.subcategory)
  )
    throw new ApiError(400, "小類不存在或已停用，請重新選擇");
  raw = { ...raw, originalCurrency: normalizeCurrency(raw.originalCurrency) };
  let originalMinor: number;
  try {
    originalMinor = parseOriginal(raw.originalAmount, raw.originalCurrency);
  } catch (error) {
    throw new ApiError(400, (error as Error).message);
  }
  let fx: FxQuote;
  const unchanged =
    existing &&
    existing.date === raw.date &&
    existing.originalCurrency === raw.originalCurrency &&
    (!raw.quoteId || raw.quoteId === existing.fx.id);
  if (unchanged) fx = existing.fx;
  else if (raw.originalCurrency === "TWD")
    fx = {
      id: "TWD",
      currency: "TWD",
      requestedDate: raw.date,
      rate: "1",
      rateDate: raw.date,
      retrievedAt: new Date().toISOString(),
      source: "TWD",
    };
  else {
    if (raw.date > todayTaipei())
      throw new ApiError(400, "未來日期尚無可用外幣匯率");
    const stored = await env.DB.prepare(
      "SELECT * FROM household_ledger_fx_quotes WHERE id = ?",
    )
      .bind(String(raw.quoteId || ""))
      .first();
    if (!stored) throw new ApiError(400, "請先取得換算匯率");
    fx = quoteFromRow(stored);
    if (fx.currency !== raw.originalCurrency || fx.requestedDate !== raw.date)
      throw new ApiError(400, "匯率與幣別／消費日期不符，請重新取得");
  }
  let twdCents: number;
  try {
    twdCents = convertToTwd(originalMinor, raw.originalCurrency, fx.rate);
  } catch (error) {
    throw new ApiError(400, (error as Error).message);
  }
  return {
    date: raw.date,
    type: raw.type,
    category: raw.category,
    subcategory: raw.subcategory.trim(),
    memo: raw.memo.trim(),
    originalCurrency: raw.originalCurrency,
    originalMinor,
    twdCents,
    fx,
  };
}
export async function digest(text: string) {
  return [
    ...new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
    ),
  ]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}
