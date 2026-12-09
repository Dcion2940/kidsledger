import { normalizeCurrency } from "../../../features/household-ledger/domain";
import {
  validDate,
  todayTaipei,
} from "../../../features/household-ledger/domain";
import {
  ApiError,
  LedgerEnv,
  authenticate,
  json,
  quoteFromRow,
  safe,
} from "./_shared";

export const onRequestGet: PagesFunction<LedgerEnv> = ({ request, env }) =>
  safe(async () => {
    await authenticate(request, env);
    const url = new URL(request.url),
      currency = normalizeCurrency(url.searchParams.get("currency")),
      date = url.searchParams.get("date") || "";
    if (
      !/^[A-Z]{3}$/.test(currency) ||
      currency === "TWD" ||
      !validDate(date) ||
      date > todayTaipei()
    )
      throw new ApiError(400, "請提供有效外幣及非未來的消費日期");
    const cached = await env.DB.prepare(
      "SELECT * FROM household_ledger_fx_quotes WHERE currency = ? AND requested_date = ? AND retrieved_at > ? ORDER BY retrieved_at DESC LIMIT 1",
    )
      .bind(currency, date, new Date(Date.now() - 3600000).toISOString())
      .first();
    if (cached) return json(200, { ok: true, quote: quoteFromRow(cached) });
    const sourceUrl =
      "https://api.frankfurter.dev/v2/rate/" +
      currency +
      "/TWD?date=" +
      date +
      "&expand=providers";
    let response: Response;
    try {
      response = await fetch(sourceUrl, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(12000),
      });
    } catch {
      throw new ApiError(502, "匯率來源無法連線，尚未入帳，請稍後重試");
    }
    if (!response.ok)
      throw new ApiError(502, "匯率來源沒有提供此幣別／日期，尚未入帳");
    const data = (await response.json()) as {
      date?: string;
      base?: string;
      quote?: string;
      rate?: number;
      providers?: unknown;
    };
    if (
      data.base !== currency ||
      data.quote !== "TWD" ||
      !validDate(data.date) ||
      data.date > date ||
      typeof data.rate !== "number" ||
      !Number.isFinite(data.rate) ||
      data.rate <= 0 ||
      data.rate >= 1e10
    )
      throw new ApiError(502, "匯率回傳資料無效，尚未入帳");
    const rate = data.rate.toFixed(12).replace(/\.?0+$/, "");
    if (!rate || Number(rate) <= 0)
      throw new ApiError(502, "匯率精度不足，尚未入帳");
    const quote = {
      id: crypto.randomUUID(),
      currency,
      requestedDate: date,
      rate,
      rateDate: data.date,
      retrievedAt: new Date().toISOString(),
      source: "Frankfurter",
    };
    await env.DB.prepare(
      "INSERT INTO household_ledger_fx_quotes (id,currency,requested_date,rate,rate_date,retrieved_at,source,evidence_json) VALUES (?,?,?,?,?,?,?,?)",
    )
      .bind(
        quote.id,
        currency,
        date,
        rate,
        data.date,
        quote.retrievedAt,
        quote.source,
        JSON.stringify({ url: sourceUrl, payload: data }),
      )
      .run();
    return json(200, { ok: true, quote });
  });
