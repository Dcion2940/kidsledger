import { normalizeCurrency } from "../../../../features/household-ledger/domain";
import { receiptEntries, normalizeAdjustmentAmount } from "../../../../features/household-ledger/receipts";
import {
  LedgerEnv,
  ApiError,
  authenticate,
  body,
  digest,
  entryFromRow,
  json,
  normalizeEntry,
  safe,
  advanceRevision,
} from "../_shared";
import { readCatalog } from "../_catalog";
import { rememberReceipt } from "../_classification";

export const onRequestGet: PagesFunction<LedgerEnv> = ({ request, env }) =>
  safe(async () => {
    const actor = await authenticate(request, env),
      offsetText = new URL(request.url).searchParams.get("offset") || "0";
    if (!/^\d{1,7}$/.test(offsetText)) throw new ApiError(400, "分頁參數錯誤");
    const [revision, result] = await env.DB.batch([
      env.DB.prepare(
        "SELECT revision FROM household_ledger_state WHERE household_id = ?",
      ).bind(actor.household),
      env.DB.prepare(
        "SELECT * FROM household_ledger_entries WHERE household_id = ? ORDER BY date DESC,id DESC LIMIT 500 OFFSET ?",
      ).bind(actor.household, Number(offsetText)),
    ]);
    return json(200, {
      ok: true,
      revision: (revision.results[0] as { revision?: number })?.revision || 0,
      entries: result.results.map(entryFromRow),
      nextOffset:
        result.results.length === 500 ? Number(offsetText) + 500 : null,
    });
  });

export const onRequestPost: PagesFunction<LedgerEnv> = ({ request, env }) =>
  safe(async () => {
    const actor = await authenticate(request, env),
      payload = await body(request);
    if (
      typeof payload.operationKey !== "string" ||
      !/^[-\w]{8,80}$/.test(payload.operationKey) ||
      (!payload.receipt &&
        (!Array.isArray(payload.entries) ||
          payload.entries.length < 1 ||
          payload.entries.length > 100))
    )
      throw new ApiError(400, "批次資料格式錯誤（每次 1–100 筆）");
    if (payload.receipt && typeof payload.receipt === "object" && typeof payload.receipt.currency === "string")
      payload.receipt.currency = normalizeCurrency(payload.receipt.currency);
    if (payload.receipt && Array.isArray(payload.receipt.adjustments))
      payload.receipt.adjustments = payload.receipt.adjustments.map((a: any) =>
        a && typeof a.label === "string" && typeof a.amount === "string" ? {...a,amount:normalizeAdjustmentAmount(a.label,a.amount)} : a,
      );
    const key = payload.operationKey,
      hash = await digest(
        JSON.stringify(
          payload.receipt
            ? { receipt: payload.receipt, quoteId: payload.quoteId }
            : payload.entries,
        ),
      );
    const replay = async () => {
      const prior = await env.DB.prepare(
        "SELECT * FROM household_ledger_operations WHERE household_id = ? AND operation_key = ?",
      )
        .bind(actor.household, key)
        .first<{ payload_hash: string; entry_ids: string }>();
      if (!prior) return null;
      if (prior.payload_hash !== hash)
        throw new ApiError(409, "同一儲存編號已使用於不同資料，請重新開啟記帳");
      const ids = JSON.parse(prior.entry_ids) as string[];
      const entries = await env.DB.prepare(
        "SELECT * FROM household_ledger_entries WHERE household_id = ? AND batch_id = ?",
      )
        .bind(actor.household, key)
        .all();
      return json(200, {
        ok: true,
        entries: entries.results.map(entryFromRow),
        replayed: true,
        savedCount: ids.length,
      });
    };
    const prior = await replay();
    if (prior) return prior;
    const catalog = await readCatalog(env.DB, actor.household);
    let inputs = payload.entries;
    if (payload.receipt) {
      try {
        inputs = receiptEntries(
          payload.receipt,
          catalog.categories,
          payload.quoteId,
        ).entries;
      } catch (error) {
        throw new ApiError(400, (error as Error).message);
      }
      const duplicate = await env.DB.prepare(
        "SELECT batch_id FROM household_ledger_receipts WHERE household_id=? AND image_hash=?",
      )
        .bind(actor.household, payload.receipt.imageHash)
        .first();
      if (duplicate)
        throw new ApiError(409, "這份記帳資料已入帳，請先在帳單確認，避免重複記帳");
    }
    const entries = [];
    for (const entry of inputs)
      entries.push(await normalizeEntry(entry, env, undefined, catalog));
    const now = new Date().toISOString(),
      ids = entries.map(() => crypto.randomUUID());
    const statements = [
      env.DB.prepare(
        "INSERT INTO household_ledger_operations (household_id,operation_key,payload_hash,entry_ids,created_at) VALUES (?,?,CASE WHEN COALESCE((SELECT version FROM household_ledger_categories WHERE household_id=?),0)=? THEN ? ELSE NULL END,?,?)",
      ).bind(
        actor.household,
        key,
        actor.household,
        catalog.version,
        hash,
        JSON.stringify(ids),
        now,
      ),
    ];
    entries.forEach((e, i) =>
      statements.push(
        env.DB.prepare(
          `INSERT INTO household_ledger_entries (id,household_id,date,kind,category,subcategory,memo,original_currency,original_minor,twd_cents,fx_json,batch_id,version,created_by,updated_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,?)`,
        ).bind(
          ids[i],
          actor.household,
          e.date,
          e.type,
          e.category,
          e.subcategory,
          e.memo,
          e.originalCurrency,
          e.originalMinor,
          e.twdCents,
          JSON.stringify(e.fx),
          key,
          actor.email,
          actor.email,
          now,
          now,
        ),
      ),
    );
    if (payload.receipt)
      statements.push(
        env.DB.prepare(
          "INSERT INTO household_ledger_receipts (household_id,batch_id,image_hash,snapshot_json,created_by,created_at) VALUES (?,?,?,?,?,?)",
        ).bind(
          actor.household,
          key,
          payload.receipt.imageHash,
          JSON.stringify({
            review: payload.receipt,
            allocated: inputs.map((e: any) => e.originalAmount),
            quoteId: payload.quoteId || null,
          }),
          actor.email,
          now,
        ),
      );
    if (payload.receipt) statements.push(...rememberReceipt(env.DB, actor.household, payload.receipt, ids, now));
    statements.push(advanceRevision(env, actor.household));
    try {
      await env.DB.batch(statements);
    } catch (error) {
      const committed = await replay();
      if (committed) return committed;
      if (
        payload.receipt &&
        (await env.DB.prepare(
          "SELECT batch_id FROM household_ledger_receipts WHERE household_id=? AND image_hash=?",
        )
          .bind(actor.household, payload.receipt.imageHash)
          .first())
      )
        throw new ApiError(409, "這張圖片已入帳，請先在帳單確認，避免重複記帳");
      if (
        (await readCatalog(env.DB, actor.household)).version !== catalog.version
      )
        throw new ApiError(409, "類別已更新，請重新讀取後選擇");
      throw error;
    }
    const stored = await env.DB.prepare(
      "SELECT * FROM household_ledger_entries WHERE household_id = ? AND batch_id = ?",
    )
      .bind(actor.household, key)
      .all();
    return json(201, {
      ok: true,
      entries: stored.results.map(entryFromRow),
      replayed: false,
      savedCount: ids.length,
    });
  });
