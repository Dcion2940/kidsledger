import {
  LedgerEnv,
  ApiError,
  authenticate,
  body,
  entryFromRow,
  json,
  normalizeEntry,
  safe,
  advanceRevision,
} from "../_shared";
import { readCatalog } from "../_catalog";

export const onRequestPut: PagesFunction<LedgerEnv> = ({
  request,
  env,
  params,
}) =>
  safe(async () => {
    const actor = await authenticate(request, env),
      payload = await body(request),
      id = String(params.id);
    if (!Number.isSafeInteger(payload.version) || payload.version < 1)
      throw new ApiError(400, "缺少帳目版本");
    const existing = await env.DB.prepare(
      "SELECT * FROM household_ledger_entries WHERE household_id = ? AND id = ?",
    )
      .bind(actor.household, id)
      .first();
    if (!existing) throw new ApiError(404, "帳目已刪除或不存在");
    if (existing.version !== payload.version)
      throw new ApiError(409, "家人已修改這筆帳目，請重新讀取後核對");
    const catalog = await readCatalog(env.DB, actor.household);
    const e = await normalizeEntry(
        payload.entry,
        env,
        entryFromRow(existing),
        catalog,
      ),
      now = new Date().toISOString();
    const [result] = await env.DB.batch([
      env.DB.prepare(
        `UPDATE household_ledger_entries SET date=?,kind=?,category=?,subcategory=?,memo=?,original_currency=?,original_minor=?,twd_cents=?,fx_json=?,version=version+1,updated_by=?,updated_at=? WHERE household_id=? AND id=? AND version=? AND COALESCE((SELECT version FROM household_ledger_categories WHERE household_id=?),0)=?`,
      ).bind(
        e.date,
        e.type,
        e.category,
        e.subcategory,
        e.memo,
        e.originalCurrency,
        e.originalMinor,
        e.twdCents,
        JSON.stringify(e.fx),
        actor.email,
        now,
        actor.household,
        id,
        payload.version,
        actor.household,
        catalog.version,
      ),
      env.DB.prepare(`UPDATE household_ledger_item_choices SET
        category=(SELECT category FROM household_ledger_entries WHERE household_id=? AND id=?),
        subcategory=(SELECT subcategory FROM household_ledger_entries WHERE household_id=? AND id=?),
        confirmed_at=? WHERE household_id=? AND entry_id=? AND EXISTS (
          SELECT 1 FROM household_ledger_entries WHERE household_id=? AND id=? AND version=? AND updated_at=?
        )`).bind(actor.household,id,actor.household,id,now,actor.household,id,actor.household,id,payload.version+1,now),
      advanceRevision(env, actor.household),
    ]);
    if (result.meta.changes !== 1)
      throw new ApiError(409, "家人已修改或刪除這筆帳目，請重新讀取後核對");
    return json(200, {
      ok: true,
      entry: entryFromRow({
        ...existing,
        date: e.date,
        kind: e.type,
        category: e.category,
        subcategory: e.subcategory,
        memo: e.memo,
        original_currency: e.originalCurrency,
        original_minor: e.originalMinor,
        twd_cents: e.twdCents,
        fx_json: JSON.stringify(e.fx),
        version: payload.version + 1,
        updated_by: actor.email,
        updated_at: now,
      }),
    });
  });
export const onRequestDelete: PagesFunction<LedgerEnv> = ({
  request,
  env,
  params,
}) =>
  safe(async () => {
    const actor = await authenticate(request, env),
      version = Number(new URL(request.url).searchParams.get("version"));
    if (!Number.isSafeInteger(version) || version < 1)
      throw new ApiError(400, "缺少帳目版本");
    const [result] = await env.DB.batch([
      env.DB.prepare(
        "DELETE FROM household_ledger_entries WHERE household_id = ? AND id = ? AND version = ?",
      ).bind(actor.household, String(params.id), version),
      advanceRevision(env, actor.household),
    ]);
    if (result.meta.changes !== 1)
      throw new ApiError(409, "家人已修改或刪除這筆帳目，請重新讀取後核對");
    return json(200, { ok: true });
  });
