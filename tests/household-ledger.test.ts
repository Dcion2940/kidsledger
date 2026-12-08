import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
import {
  convertToTwd,
  parseOriginal,
  treemap,
} from "../features/household-ledger/domain";
import { createLedgerApi } from "../features/household-ledger/api";

import { SqliteD1 } from "./helpers/sqlite-d1";

let database: SqliteD1,
  env: any,
  fxCalls: number,
  source: any,
  identityVerified: boolean;
const originalFetch = globalThis.fetch;
beforeEach(() => {
  database = new SqliteD1();
  env = {
    DB: database,
    HOUSEHOLD_LEDGER_MEMBERS: "alice@example.test,bob@example.test",
  };
  fxCalls = 0;
  identityVerified = true;
  source = { date: "2026-12-07", base: "JPY", quote: "TWD", rate: 0.20529 };
  globalThis.fetch = (async (url: any, options: any) => {
    if (String(url).includes("www.googleapis.com/oauth2/v3/userinfo")) {
      const token = new Headers(options?.headers).get("Authorization");
      if (token === "Bearer expired") return Response.json({}, { status: 401 });
      return Response.json({
        email:
          token === "Bearer alice"
            ? "alice@example.test"
            : token === "Bearer bob"
              ? "bob@example.test"
              : "outsider@example.test",
        email_verified: identityVerified,
      });
    }
    assert.match(
      String(url),
      /^https:\/\/api\.frankfurter\.dev\/v2\/rate\/[A-Z]{3}\/TWD\?/,
    );
    fxCalls++;
    if (source instanceof Error) throw source;
    if (source?.status) return Response.json({}, { status: source.status });
    return Response.json(source);
  }) as typeof fetch;
});
afterEach(() => {
  database.db.close();
  globalThis.fetch = originalFetch;
});
async function call(
  handler: any,
  method: string,
  payload?: unknown,
  { token = "alice", id = "", query = "", environment = env, origin }: any = {},
) {
  const url = "https://ledger.example.test/api/household-ledger/" + query;
  const headers: any = { Authorization: "Bearer " + token };
  if (payload !== undefined) headers["Content-Type"] = "application/json";
  if (origin) headers.Origin = origin;
  const response: Response = await handler({
    request: new Request(url, {
      method,
      headers,
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
    }),
    env: environment,
    params: { id },
  });
  return { status: response.status, data: (await response.json()) as any };
}
const entry = (patch: any = {}) => ({
  date: "2026-12-07",
  type: "EXPENSE",
  category: "food",
  subcategory: "三餐",
  memo: "fixture",
  originalCurrency: "TWD",
  originalAmount: "100",
  ...patch,
});
const save = (
  entries: any[] = [entry()],
  operationKey = crypto.randomUUID(),
  options = {},
) => call(create, "POST", { entries, operationKey }, options);
const getQuote = () =>
  call(quote, "GET", undefined, { query: "fx?currency=JPY&date=2026-12-07" });

test("server authorization rejects missing setup, expired, outsider, spoofed email, unverified identity and cross-origin", async () => {
  assert.equal(
    (await call(list, "GET", undefined, { environment: { DB: database } }))
      .status,
    503,
  );
  for (const token of ["expired", "outsider"])
    assert.equal(
      (await call(list, "GET", undefined, { token })).status,
      token === "expired" ? 401 : 403,
    );
  assert.equal(
    (
      await call(
        create,
        "POST",
        {
          email: "alice@example.test",
          entries: [entry()],
          operationKey: "spoofed_123",
        },
        { token: "outsider" },
      )
    ).status,
    403,
  );
  identityVerified = false;
  assert.equal((await call(list, "GET")).status, 403);
  identityVerified = true;
  assert.equal(
    (
      await call(list, "GET", undefined, {
        origin: "https://evil.example.test",
      })
    ).status,
    403,
  );
});
test("both members share records; household scope is server controlled; operator cannot be spoofed", async () => {
  const saved = await save([
    entry({ createdBy: "intruder", household: "other" }),
  ]);
  assert.equal(saved.status, 201);
  const records = (await call(list, "GET", undefined, { token: "bob" })).data
    .entries;
  assert.equal(records.length, 1);
  assert.equal(records[0].createdBy, "alice@example.test");
  assert.equal(records[0].twdCents, 10000);
  const other = (
    await call(list, "GET", undefined, {
      environment: { ...env, HOUSEHOLD_LEDGER_ID: "other" },
    })
  ).data.entries;
  assert.equal(other.length, 0);
});
test("a fresh DB connection and another member read the saved record (disk persistence)", async () => {
  const dir = mkdtempSync(join(tmpdir(), "household-db-")),
    path = join(dir, "fixture.sqlite");
  database.db.close();
  database = new SqliteD1(path);
  env.DB = database;
  await save();
  await categoryChange(0, { action: "addSub", id: "food", name: "持久分類" });
  database.db.close();
  database = new SqliteD1(path, false);
  env.DB = database;
  assert.equal(
    (await call(list, "GET", undefined, { token: "bob" })).data.entries[0]
      .originalAmount,
    "100.00",
  );
  assert.ok(
    (await catalog({ token: "bob" })).categories
      .find((c: any) => c.id === "food")
      .subs.includes("持久分類"),
  );
  database.db.close();
  database = new SqliteD1();
  env.DB = database;
  rmSync(dir, { recursive: true });
});
test("currency minor units and deterministic TWD rounding", () => {
  assert.equal(parseOriginal("1000", "JPY"), 1000);
  assert.throws(() => parseOriginal("1.01", "JPY"));
  assert.equal(convertToTwd(1000, "JPY", "0.20529"), 20529);
  assert.equal(convertToTwd(1234, "USD", "32.4"), 39982);
  assert.equal(
    convertToTwd(parseOriginal("1.234", "BHD"), "BHD", "100"),
    12340,
  );
  assert.equal(convertToTwd(parseOriginal("0.001", "KWD"), "KWD", "100"), 10);
  assert.equal(convertToTwd(30, "TWD", "1"), 30);
  for (const value of ["0", "-1", "1.001", "NaN", "1e3", "Infinity"])
    assert.throws(() => parseOriginal(value, "TWD"));
});
test("FX quote caches independently and preserves actual prior-business-day rate date", async () => {
  source.date = "2026-12-04";
  const q = (await getQuote()).data.quote;
  assert.equal(q.rateDate, "2026-12-04");
  assert.equal(q.requestedDate, "2026-12-07");
  assert.equal(q.rate, "0.20529");
  assert.equal(q.source, "Frankfurter");
  await getQuote();
  assert.equal(fxCalls, 1);
  const saved = await save([
    entry({
      originalCurrency: "JPY",
      originalAmount: "1000",
      quoteId: q.id,
      fx: { rate: "999" },
    }),
  ]);
  assert.equal(saved.data.entries[0].twdCents, 20529);
  assert.equal(saved.data.entries[0].fx.rate, "0.20529");
  assert.equal(saved.data.entries[0].fx.retrievedAt, q.retrievedAt);
});
test("FX failure, bad response, future rate, nonexistent quote or currency/date mismatch cannot write", async () => {
  for (const bad of [
    new Error("offline"),
    { status: 422 },
    { date: "2026-12-08", base: "JPY", quote: "TWD", rate: 1 },
    { date: "2026-12-07", base: "USD", quote: "TWD", rate: 1 },
    { date: "2026-12-07", base: "JPY", quote: "TWD", rate: -1 },
  ]) {
    source = bad;
    assert.equal((await getQuote()).status, 502);
  }
  source = { date: "2026-12-07", base: "JPY", quote: "TWD", rate: 0.20529 };
  const q = (await getQuote()).data.quote;
  for (const patch of [
    { originalCurrency: "JPY", originalAmount: "1000" },
    { originalCurrency: "USD", quoteId: q.id },
    { originalCurrency: "JPY", date: "2026-12-06", quoteId: q.id },
  ])
    assert.equal((await save([entry(patch)])).status, 400);
  assert.equal((await call(list, "GET")).data.entries.length, 0);
});
test("same operation retried concurrently is committed once, changed payload conflicts", async () => {
  const key = crypto.randomUUID();
  const results = await Promise.all([
    save([entry()], key),
    save([entry()], key),
  ]);
  assert.ok(results.every((r) => r.status === 200 || r.status === 201));
  assert.equal((await call(list, "GET")).data.entries.length, 1);
  assert.equal((await save([entry({ memo: "changed" })], key)).status, 409);
});
test("invalid batch and SQLite failure roll back entries, operation and revision together", async () => {
  assert.equal(
    (await save([entry(), entry({ originalAmount: "0" })])).status,
    400,
  );
  database.db.exec(
    "CREATE TRIGGER fail_fixture BEFORE INSERT ON household_ledger_entries WHEN NEW.memo='trigger-fail' BEGIN SELECT RAISE(ABORT,'fixture failure'); END",
  );
  assert.equal(
    (await save([entry(), entry({ memo: "trigger-fail" })])).status,
    503,
  );
  assert.equal(
    database.db
      .prepare("SELECT count(*) AS n FROM household_ledger_entries")
      .get()!.n,
    0,
  );
  assert.equal(
    database.db
      .prepare("SELECT count(*) AS n FROM household_ledger_operations")
      .get()!.n,
    0,
  );
  assert.equal((await call(list, "GET")).data.revision, 0);
});
test("optimistic edit/delete rejects stale versions, records editor, preserves original FX snapshot", async () => {
  const q = (await getQuote()).data.quote;
  const input = entry({
    originalCurrency: "JPY",
    originalAmount: "1000",
    quoteId: q.id,
  });
  const original = (await save([input])).data.entries[0];
  database.db
    .prepare("UPDATE household_ledger_fx_quotes SET rate='999' WHERE id=?")
    .run(q.id);
  const edited = await call(
    update,
    "PUT",
    { version: 1, entry: { ...input, memo: "Bob edited" } },
    { token: "bob", id: original.id },
  );
  assert.equal(edited.status, 200);
  assert.equal(edited.data.entry.version, 2);
  assert.equal(edited.data.entry.twdCents, 20529);
  assert.equal(edited.data.entry.createdBy, "alice@example.test");
  assert.equal(edited.data.entry.updatedBy, "bob@example.test");
  assert.equal(
    (
      await call(
        update,
        "PUT",
        { version: 1, entry: input },
        { id: original.id },
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await call(remove, "DELETE", undefined, {
        id: original.id,
        query: "?version=1",
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await call(remove, "DELETE", undefined, {
        id: original.id,
        query: "?version=2",
        token: "bob",
      })
    ).status,
    200,
  );
});
test("listing paginates complete history and tags a consistent revision", async () => {
  for (let i = 0; i < 6; i++)
    await save(
      Array.from({ length: 100 }, (_, j) => entry({ memo: `${i}-${j}` })),
    );
  const page1 = (await call(list, "GET")).data,
    page2 = (await call(list, "GET", undefined, { query: "?offset=500" })).data;
  assert.equal(page1.entries.length, 500);
  assert.equal(page2.entries.length, 100);
  assert.equal(page1.nextOffset, 500);
  assert.equal(page2.nextOffset, null);
  assert.equal(page1.revision, page2.revision);
  await save();
  assert.notEqual((await call(list, "GET")).data.revision, page1.revision);
});
test("no legacy data or settings are modified by new CRUD or FX requests", async () => {
  for (const table of [
    "transactions",
    "investments",
    "family_cash_records",
    "calendar_events",
    "app_settings",
  ])
    database.db.exec(
      `CREATE TABLE ${table}(sentinel TEXT); INSERT INTO ${table} VALUES ('unchanged')`,
    );
  const q = (await getQuote()).data.quote;
  await save([
    entry({ originalCurrency: "JPY", originalAmount: "1000", quoteId: q.id }),
  ]);
  for (const table of [
    "transactions",
    "investments",
    "family_cash_records",
    "calendar_events",
    "app_settings",
  ])
    assert.deepEqual(
      database.db
        .prepare(`SELECT * FROM ${table}`)
        .all()
        .map((r) => ({ ...r })),
      [{ sentinel: "unchanged" }],
    );
});
test("client rejects mixed revisions instead of showing incomplete reports", async () => {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return Response.json({
      ok: true,
      revision: calls,
      entries: [],
      nextOffset: calls % 2 === 1 ? 500 : null,
    });
  }) as typeof fetch;
  const api = createLedgerApi(
    async () => "fixture",
    () => new AbortController().signal,
  );
  await assert.rejects(api.load(), /正在更新/);
  assert.equal(calls, 4);
});
test("rectangle treemap retains exact areas, fits bounds and does not overlap", () => {
  const cells = treemap([
    { key: "a", value: 100 },
    { key: "b", value: 20 },
    { key: "c", value: 1 },
  ]);
  for (const cell of cells) {
    assert.ok(
      Math.abs((cell.width * cell.height) / 57600 - cell.value / 121) < 1e-10,
    );
    assert.ok(
      cell.x >= 0 &&
        cell.y >= 0 &&
        cell.x + cell.width <= 320.00001 &&
        cell.y + cell.height <= 180.00001,
    );
  }
  for (let i = 0; i < cells.length; i++)
    for (let j = i + 1; j < cells.length; j++) {
      const a = cells[i],
        b = cells[j];
      assert.ok(
        Math.max(
          0,
          Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x),
        ) *
          Math.max(
            0,
            Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y),
          ) <
          1e-6,
      );
    }
});

const catalog = async (options = {}) =>
  (await call(getCategories, "GET", undefined, options)).data.catalog;
const categoryChange = (version: number, operation: any, options = {}) =>
  call(changeCategories, "PUT", { version, operation }, options);

test("reference defaults have 13 expense categories, 72 subcategories and no meal-time split", async () => {
  const data = await catalog(),
    expense = data.categories.filter(
      (c: any) => !["salary", "bonus", "other-income"].includes(c.id),
    );
  assert.equal(expense.length, 13);
  assert.equal(
    expense.reduce((s: number, c: any) => s + c.subs.length, 0),
    72,
  );
  assert.deepEqual(expense.find((c: any) => c.id === "food").subs, [
    "三餐",
    "柴米油鹽",
    "食材",
    "零食",
    "飲料",
    "咖啡",
    "小吃",
    "水果",
  ]);
  assert.equal(
    (await call(getCategories, "GET", undefined, { token: "outsider" })).status,
    403,
  );
  assert.equal(
    (
      await categoryChange(
        0,
        { action: "add", name: "unauthorized", kind: "EXPENSE" },
        { token: "outsider" },
      )
    ).status,
    403,
  );
});
test("custom major and subcategories are household-shared; income kind and duplicate rules work", async () => {
  let result = await categoryChange(0, {
    action: "add",
    name: "家庭工具",
    kind: "EXPENSE",
  });
  assert.equal(result.status, 200);
  const id = result.data.catalog.categories.at(-1).id;
  result = await categoryChange(
    1,
    { action: "addSub", id, name: "耗材" },
    { token: "bob" },
  );
  assert.equal(result.status, 200);
  assert.equal(
    (await catalog()).categories.find((c: any) => c.id === id).subs[0],
    "耗材",
  );
  assert.equal(
    (await save([entry({ category: id, subcategory: "耗材" })])).status,
    201,
  );
  assert.equal(
    (await categoryChange(2, { action: "addSub", id, name: "耗材" })).status,
    409,
  );
  assert.equal(
    (await categoryChange(2, { action: "addSub", id: "food", name: "耗材" }))
      .status,
    200,
  );
  result = await categoryChange(3, {
    action: "add",
    name: "租金收入",
    kind: "INCOME",
  });
  const incomeId = result.data.catalog.categories.at(-1).id;
  assert.equal(
    (
      await save([
        entry({ type: "INCOME", category: incomeId, subcategory: "" }),
      ])
    ).status,
    201,
  );
  assert.equal(
    (await save([entry({ category: incomeId, subcategory: "" })])).status,
    400,
  );
  assert.equal(
    (await catalog({ environment: { ...env, HOUSEHOLD_LEDGER_ID: "other" } }))
      .version,
    0,
  );
});
test("subcategory rename updates existing classification atomically without changing FX/money/creator", async () => {
  const q = (await getQuote()).data.quote,
    original = (
      await save([
        entry({
          originalCurrency: "JPY",
          originalAmount: "1000",
          quoteId: q.id,
        }),
      ])
    ).data.entries[0];
  assert.equal(
    (
      await categoryChange(
        0,
        { action: "renameSub", id: "food", sub: "三餐", name: "外食" },
        { token: "bob" },
      )
    ).status,
    200,
  );
  const row = (await call(list, "GET")).data.entries[0];
  assert.equal(row.subcategory, "外食");
  assert.equal(row.version, 2);
  assert.equal(row.twdCents, original.twdCents);
  assert.deepEqual(row.fx, original.fx);
  assert.equal(row.createdBy, original.createdBy);
  assert.equal(row.updatedBy, "bob@example.test");
  assert.equal(
    (await call(update, "PUT", { version: 1, entry: entry() }, { id: row.id }))
      .status,
    409,
  );
});
test("archive prevents new selection, preserves history/editing, and can be restored", async () => {
  const row = (await save()).data.entries[0];
  await categoryChange(0, { action: "archiveSub", id: "food", sub: "三餐" });
  assert.equal((await save()).status, 400);
  assert.equal((await call(list, "GET")).data.entries.length, 1);
  assert.equal(
    (
      await call(
        update,
        "PUT",
        { version: 1, entry: entry({ memo: "history" }) },
        { id: row.id },
      )
    ).status,
    200,
  );
  await categoryChange(1, { action: "restoreSub", id: "food", sub: "三餐" });
  assert.equal((await save()).status, 201);
  await categoryChange(2, { action: "archive", id: "food" });
  assert.equal((await save()).status, 400);
  await categoryChange(3, { action: "restore", id: "food" });
  assert.equal((await save()).status, 201);
});
test("concurrent category changes reject the stale writer without changing entries twice", async () => {
  await save();
  const results = await Promise.all(
    ["外食甲", "外食乙"].map((name) =>
      categoryChange(0, { action: "renameSub", id: "food", sub: "三餐", name }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const data = await catalog(),
    row = (await call(list, "GET")).data.entries[0];
  assert.equal(data.version, 1);
  assert.equal(row.version, 2);
  assert.ok(["外食甲", "外食乙"].includes(row.subcategory));
});
test("failed rename rolls back catalog and entries together", async () => {
  await save();
  database.db.exec(
    "CREATE TRIGGER fail_category_rename BEFORE UPDATE ON household_ledger_entries BEGIN SELECT RAISE(ABORT,'fixture'); END",
  );
  assert.equal(
    (
      await categoryChange(0, {
        action: "renameSub",
        id: "food",
        sub: "三餐",
        name: "外食",
      })
    ).status,
    503,
  );
  assert.equal((await catalog()).version, 0);
  assert.equal((await call(list, "GET")).data.entries[0].subcategory, "三餐");
});
test("a category archived during entry save cannot slip through validation", async () => {
  const originalBatch = database.batch.bind(database);
  let intercept = true;
  database.batch = async (statements: any[]) => {
    if (
      intercept &&
      statements[0].sql.includes("INSERT INTO household_ledger_operations")
    ) {
      intercept = false;
      await categoryChange(0, { action: "archive", id: "food" });
    }
    return originalBatch(statements);
  };
  assert.equal((await save()).status, 409);
  assert.equal((await call(list, "GET")).data.entries.length, 0);
});
test("legacy meal names remain on old records but are not offered for new entries", async () => {
  const row = (await save()).data.entries[0];
  database.db
    .prepare(
      "UPDATE household_ledger_entries SET subcategory='早餐' WHERE id=?",
    )
    .run(row.id);
  assert.ok(
    (await catalog()).categories
      .find((c: any) => c.id === "food")
      .archivedSubs.includes("早餐"),
  );
  assert.equal(
    (
      await call(
        update,
        "PUT",
        {
          version: 1,
          entry: entry({ subcategory: "早餐", memo: "old record" }),
        },
        { id: row.id },
      )
    ).status,
    200,
  );
  assert.equal((await save([entry({ subcategory: "早餐" })])).status, 400);
});

test("all 72 default subcategories have semantic icons; legacy catalogs hydrate without writes", async () => {
  const { categories } = await import("../features/household-ledger/types");
  const { subcategoryIcons, subcategoryIconKey } =
    await import("../features/household-ledger/subcategoryIcons");
  assert.equal(
    categories.reduce((n, c) => n + c.subs.length, 0),
    72,
  );
  for (const c of categories) {
    const shapes = c.subs.map((s) => {
      const key = subcategoryIconKey(c, s);
      assert.notEqual(key, "其他", c.name + ": " + s);
      return subcategoryIcons[key][0];
    });
    assert.equal(
      new Set(shapes).size,
      c.subs.length,
      "Distinct shapes within " + c.name,
    );
  }
  database.db
    .prepare(
      "INSERT INTO household_ledger_categories (household_id,catalog_json,version,write_token,updated_by,updated_at) VALUES (?,?,4,'','fixture','fixture')",
    )
    .run("family", JSON.stringify(categories));
  const loaded = await catalog();
  assert.equal(
    loaded.categories.find((c: any) => c.id === "food").subIcons["咖啡"],
    "咖啡",
  );
  assert.equal(
    database.db
      .prepare(
        "SELECT catalog_json FROM household_ledger_categories WHERE household_id='family'",
      )
      .get()!.catalog_json,
    JSON.stringify(categories),
  );
});

test("subcategory icons survive rename, archive, reload and a second member", async () => {
  let result = await categoryChange(0, {
    action: "renameSub",
    id: "food",
    sub: "咖啡",
    name: "每日一杯",
  });
  assert.equal(result.status, 200);
  let food = result.data.catalog.categories.find((c: any) => c.id === "food");
  assert.equal(food.subIcons["每日一杯"], "咖啡");
  assert.equal(food.subIcons["咖啡"], undefined);
  await categoryChange(1, {
    action: "archiveSub",
    id: "food",
    sub: "每日一杯",
  });
  await categoryChange(2, {
    action: "restoreSub",
    id: "food",
    sub: "每日一杯",
  });
  result = await call(getCategories, "GET", undefined, { token: "bob" });
  food = result.data.catalog.categories.find((c: any) => c.id === "food");
  assert.equal(food.subIcons["每日一杯"], "咖啡");
  await categoryChange(3, { action: "addSub", id: "food", name: "手沖咖啡" });
  assert.equal(
    (await catalog()).categories.find((c: any) => c.id === "food").subIcons[
      "手沖咖啡"
    ],
    "咖啡",
  );
});
