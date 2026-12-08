import {
  inferSubcategoryIcon,
  subcategoryIconKey,
} from "../../../features/household-ledger/subcategoryIcons";
import {
  categories,
  isIncomeCategory,
  CategoryOperation,
} from "../../../features/household-ledger/types";
import { LedgerEnv, ApiError, authenticate, body, json, safe } from "./_shared";
import { readCatalog } from "./_catalog";
export const onRequestGet: PagesFunction<LedgerEnv> = ({ request, env }) =>
  safe(async () => {
    const actor = await authenticate(request, env);
    return json(200, {
      ok: true,
      catalog: await readCatalog(env.DB, actor.household),
    });
  });
export const onRequestPut: PagesFunction<LedgerEnv> = ({ request, env }) =>
  safe(async () => {
    const actor = await authenticate(request, env),
      payload = await body(request),
      base = await readCatalog(env.DB, actor.household);
    if (
      !Number.isSafeInteger(payload.version) ||
      payload.version !== base.version
    )
      throw new ApiError(409, "家人已更新類別，請重新讀取後再試");
    const op = payload.operation as CategoryOperation;
    if (!op || typeof op !== "object") throw new ApiError(400, "缺少類別操作");
    const catalog = base.categories,
      category = catalog.find((c) => c.id === op.id);
    const name = typeof op.name === "string" ? op.name.trim() : "";
    if (
      ["add", "rename", "addSub", "renameSub"].includes(op.action) &&
      (!name || name.length > 30)
    )
      throw new ApiError(400, "名稱須為 1–30 個字");
    if (op.action !== "add" && !category) throw new ApiError(404, "找不到類別");
    const duplicateMajor = (kind: string) =>
      catalog.some(
        (c) =>
          c.id !== op.id &&
          c.name === name &&
          (isIncomeCategory(c.id, catalog) ? "INCOME" : "EXPENSE") === kind,
      );
    switch (op.action) {
      case "add":
        if (!["INCOME", "EXPENSE"].includes(op.kind || ""))
          throw new ApiError(400, "收支類型無效");
        if (duplicateMajor(op.kind!)) throw new ApiError(409, "已有同名類別");
        if (catalog.length >= 100) throw new ApiError(400, "類別上限為 100 個");
        catalog.push({
          id: "custom_" + crypto.randomUUID(),
          name,
          kind: op.kind,
          subs: [],
        });
        break;
      case "rename":
        if (
          duplicateMajor(
            isIncomeCategory(category!.id, catalog) ? "INCOME" : "EXPENSE",
          )
        )
          throw new ApiError(409, "已有同名類別");
        category!.name = name;
        break;
      case "archive":
        category!.archived = true;
        break;
      case "restore":
        category!.archived = false;
        break;
      case "addSub":
        if (category!.subs.includes(name))
          throw new ApiError(409, "已有同名小類（可能已停用）");
        if (category!.subs.length >= 100)
          throw new ApiError(400, "每個大類的小類上限為 100 個");
        category!.subs.push(name);
        (category!.subIcons ??= {})[name] = inferSubcategoryIcon(name);
        break;
      case "renameSub":
      case "archiveSub":
      case "restoreSub": {
        if (typeof op.sub !== "string" || !category!.subs.includes(op.sub))
          throw new ApiError(404, "找不到小類");
        if (op.action === "renameSub") {
          if (name !== op.sub && category!.subs.includes(name))
            throw new ApiError(409, "已有同名小類");
          const icon = subcategoryIconKey(category!, op.sub);
          category!.subIcons ??= {};
          delete category!.subIcons[op.sub];
          category!.subIcons[name] = icon;
          category!.subs = category!.subs.map((s) => (s === op.sub ? name : s));
          category!.archivedSubs = category!.archivedSubs?.map((s) =>
            s === op.sub ? name : s,
          );
        } else {
          const archived = new Set(category!.archivedSubs || []);
          op.action === "archiveSub"
            ? archived.add(op.sub)
            : archived.delete(op.sub);
          category!.archivedSubs = [...archived];
        }
        break;
      }
      default:
        throw new ApiError(400, "類別操作無效");
    }
    const token = crypto.randomUUID(),
      now = new Date().toISOString();
    const statements = [
      env.DB.prepare(
        "INSERT OR IGNORE INTO household_ledger_categories (household_id,catalog_json,version,write_token,updated_by,updated_at) VALUES (?,?,0,'',?,?)",
      ).bind(actor.household, JSON.stringify(categories), actor.email, now),
      env.DB.prepare(
        "UPDATE household_ledger_categories SET catalog_json=?,version=version+1,write_token=?,updated_by=?,updated_at=? WHERE household_id=? AND version=?",
      ).bind(
        JSON.stringify(catalog),
        token,
        actor.email,
        now,
        actor.household,
        base.version,
      ),
    ];
    if (op.action === "renameSub" && op.sub !== name)
      statements.push(
        env.DB.prepare(
          "UPDATE household_ledger_entries SET subcategory=?,version=version+1,updated_by=?,updated_at=? WHERE household_id=? AND category=? AND subcategory=? AND EXISTS (SELECT 1 FROM household_ledger_categories WHERE household_id=? AND write_token=?)",
        ).bind(
          name,
          actor.email,
          now,
          actor.household,
          op.id!,
          op.sub!,
          actor.household,
          token,
        ),
      );
    if (op.action === "renameSub" && op.sub !== name)
      statements.push(env.DB.prepare("UPDATE household_ledger_item_choices SET subcategory=? WHERE household_id=? AND category=? AND subcategory=? AND EXISTS (SELECT 1 FROM household_ledger_categories WHERE household_id=? AND write_token=?)").bind(name,actor.household,op.id!,op.sub!,actor.household,token));
    statements.push(
      env.DB.prepare(
        "INSERT INTO household_ledger_state (household_id,revision) SELECT ?,1 WHERE EXISTS (SELECT 1 FROM household_ledger_categories WHERE household_id=? AND write_token=?) ON CONFLICT(household_id) DO UPDATE SET revision=revision+1",
      ).bind(actor.household, actor.household, token),
    );
    const results = await env.DB.batch(statements);
    if (results[1].meta.changes !== 1)
      throw new ApiError(409, "家人已更新類別，請重新讀取後再試");
    return json(200, {
      ok: true,
      catalog: { version: base.version + 1, categories: catalog },
    });
  });
