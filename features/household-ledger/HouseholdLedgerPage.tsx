import ReportDrilldown from "./ReportDrilldown";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Home,
  ReceiptText,
  ChartPie,
  Plus,
  ChevronLeft,
  Camera,
  RefreshCw,
  Settings,
} from "lucide-react";
import { createLedgerApi, LedgerApiError } from "./api";
import {
  EntryInput,
  FxQuote,
  LedgerEntry,
  categories as defaultCategories,
  categoryName as getCategoryName,
  isIncomeCategory as getIsIncomeCategory,
  CategoryCatalog,
  CategoryOperation,
} from "./types";
import {
  convertToTwd,
  originalText,
  parseOriginal,
  shiftDate,
  todayTaipei,
  total,
  treemap,
  twd,
  validDate,
} from "./domain";
import "./household-ledger.css";
import ReceiptCapture from "./ReceiptCapture";
import SubcategorySheet from "./SubcategorySheet";
import CategoryManager from "./CategoryManager";
import { CategoryGlyph } from "./categoryIcons";

type Tab = "home" | "bills" | "reports";
type Draft = EntryInput & {
  id?: string;
  version?: number;
  operationKey: string;
  expression: string;
};
const emptyDraft = (): Draft => ({
  date: todayTaipei(),
  type: "EXPENSE",
  category: "food",
  subcategory: "",
  memo: "",
  originalCurrency: "TWD",
  originalAmount: "",
  expression: "0",
  operationKey: crypto.randomUUID(),
});
export default function HouseholdLedgerPage({
  getAccessToken,
  onReconnect,
  sessionExpiresAt,
}: {
  getAccessToken: () => Promise<string>;
  onReconnect?: () => Promise<void>;
  sessionExpiresAt?: number;
}) {
  const seenSession = useRef(sessionExpiresAt);
  const [reconnecting, setReconnecting] = useState(false);
  const reconnectingRef = useRef(false);
  const tokenRef = useRef(getAccessToken);
  tokenRef.current = getAccessToken;
  const lifetime = useRef(new AbortController());
  const api = useMemo(
    () =>
      createLedgerApi(
        () => tokenRef.current(),
        () => lifetime.current.signal,
      ),
    [],
  );
  const [rows, setRows] = useState<LedgerEntry[]>([]),
    [loaded, setLoaded] = useState(false),
    [loading, setLoading] = useState(false);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [tab, setTab] = useState<Tab>("home");
  const [draft, setDraft] = useState<Draft | null>(null),
    [detail, setDetail] = useState<LedgerEntry | null>(null),
    [confirmDelete, setConfirmDelete] = useState(false);
  const [quote, setQuote] = useState<FxQuote | null>(null),
    [busy, setBusy] = useState(false),
    [quoteBusy, setQuoteBusy] = useState(false);
  const [entryError, setEntryError] = useState(""),
    [period, setPeriod] = useState<"month" | "year" | "week" | "custom">(
      "month",
    );
  const [month, setMonth] = useState(todayTaipei().slice(0, 7)),
    [year, setYear] = useState(todayTaipei().slice(0, 4)),
    [week, setWeek] = useState(todayTaipei());
  const [start, setStart] = useState(todayTaipei().slice(0, 7) + "-01"),
    [end, setEnd] = useState(todayTaipei());
  const [type, setType] = useState("ALL"),
    [category, setCategory] = useState("ALL"),
    [query, setQuery] = useState(""),
    [min, setMin] = useState(""),
    [max, setMax] = useState("");
  const [level, setLevel] = useState<"major" | "minor">("major"),
    [chart, setChart] = useState<"ring" | "area">("ring"),
    [reportType, setReportType] = useState("EXPENSE"),
    [selected, setSelected] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<CategoryCatalog>({
    version: 0,
    categories: defaultCategories,
  });
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptModal, setReceiptModal] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false),
    [sheetCategory, setSheetCategory] = useState<string | null>(null);
  const categories = catalog.categories;
  const categoryName = (id: string) => getCategoryName(id, categories);
  const isIncomeCategory = (id: string) => getIsIncomeCategory(id, categories);
  const contentRef = useRef<HTMLDivElement>(null),
    mutationRef = useRef(false),
    quoteRequest = useRef(0),
    loadRef = useRef(false),
    generation = useRef(0);
  const mounted = useRef(true),
    loadSequence = useRef(0);
  const reloadPending = useRef(false);
  const report = (e: unknown) =>
    e instanceof Error ? e.message : "服務暫時不可用";
  async function load() {
    if (loadRef.current) {
      reloadPending.current = true;
      return;
    }
    loadRef.current = true;
    setLoading(true);
    const version = generation.current,
      sequence = ++loadSequence.current;
    try {
      const [entries, nextCatalog] = await Promise.all([
        api.load(),
        api.categories(),
      ]);
      if (mounted.current && version === generation.current) {
        setRows(entries);
        setCatalog(nextCatalog);
        setLoaded(true);
        setError("");
      }
    } catch (e) {
      if (
        mounted.current &&
        sequence === loadSequence.current &&
        (e as Error)?.name !== "AbortError"
      )
        setError(report(e));
    } finally {
      if (sequence === loadSequence.current) {
        loadRef.current = false;
        if (mounted.current) setLoading(false);
        if (reloadPending.current && mounted.current) {
          reloadPending.current = false;
          queueMicrotask(load);
        }
      }
    }
  }
  useEffect(() => {
    if (lifetime.current.signal.aborted)
      lifetime.current = new AbortController();
    mounted.current = true;
    load();
    const focus = () => {
      if (!document.hidden) load();
    };
    window.addEventListener("focus", focus);
    const interval = window.setInterval(focus, 60000);
    return () => {
      mounted.current = false;
      lifetime.current.abort();
      generation.current++;
      loadSequence.current++;
      loadRef.current = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", focus);
    };
  }, [api]);
  useEffect(() => {
    if (seenSession.current !== sessionExpiresAt) {
      seenSession.current = sessionExpiresAt;
      void load();
    }
  }, [sessionExpiresAt]);
  async function reconnect() {
    if (!onReconnect || reconnectingRef.current) return;
    reconnectingRef.current = true;
    setReconnecting(true);
    try {
      await onReconnect();
    } catch (e) {
      if (mounted.current) setError(report(e));
    } finally {
      reconnectingRef.current = false;
      if (mounted.current) setReconnecting(false);
    }
  }
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
  }, [tab, !!draft, detail?.id, managerOpen, receiptOpen]);
  const today = todayTaipei();
  let range: [string, string];
  if (period === "year") range = [year + "-01-01", year + "-12-31"];
  else if (period === "week" && validDate(week)) {
    const first = shiftDate(
      week,
      -((new Date(week + "T00:00:00Z").getUTCDay() + 6) % 7),
    );
    range = [first, shiftDate(first, 6)];
  } else if (period === "custom") range = [start, end];
  else range = [month + "-01", month + "-31"];
  const validFilterAmount = (v: string) =>
    v === "" ||
    (/^\d+(?:\.\d{1,2})?$/.test(v) &&
      Number.isSafeInteger(Math.round(Number(v) * 100)));
  const filterError =
    !validDate(range[0]) ||
    (period === "custom" && (!validDate(end) || start > end)) ||
    (period === "month" && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) ||
    (period === "year" && !/^(19|20)\d{2}$/.test(year)) ||
    (period === "week" && !validDate(week))
      ? "請填寫有效且順序正確的日期範圍"
      : !validFilterAmount(min) ||
          !validFilterAmount(max) ||
          (min !== "" && max !== "" && Number(min) > Number(max))
        ? "金額範圍須為非負數、最多兩位小數，且最低不大於最高"
        : "";
  const list = filterError
    ? []
    : rows.filter(
        (r) =>
          r.date >= range[0] &&
          r.date <= range[1] &&
          (type === "ALL" || r.type === type) &&
          (category === "ALL" || r.category === category) &&
          (!query ||
            (r.memo + " " + categoryName(r.category) + " " + r.subcategory)
              .toLowerCase()
              .includes(query.toLowerCase())) &&
          (min === "" || r.twdCents >= Math.round(Number(min) * 100)) &&
          (max === "" || r.twdCents <= Math.round(Number(max) * 100)),
      );
  const monthRows = rows.filter(
    (r) => r.date.slice(0, 7) === today.slice(0, 7),
  );
  const reportRows = list.filter((r) => r.type === reportType);
  const groups = Object.values(
    reportRows.reduce<
      Record<
        string,
        { key: string; value: number; count: number; label: string }
      >
    >((acc, r) => {
      const key =
        level === "major" ? r.category : r.category + "|" + r.subcategory;
      const g = acc[key] || {
        key,
        value: 0,
        count: 0,
        label:
          categoryName(r.category) +
          (level === "minor" ? " · " + (r.subcategory || "未分小類") : ""),
      };
      g.value += r.twdCents;
      g.count++;
      acc[key] = g;
      return acc;
    }, {}),
  ).sort((a, b) => b.value - a.value);
  const reportTotal = total(reportRows);
  const reportScroll = useRef(0);
  const openReport = (key: string) => { reportScroll.current = contentRef.current?.scrollTop || 0; setSelected(key); };
  const closeReport = () => { setSelected(null); requestAnimationFrame(() => contentRef.current?.scrollTo({top:reportScroll.current})); };
  const selectTab = (next: Tab) => {
    if (mutationRef.current) return;
    quoteRequest.current++;
    setTab(next);
    setDraft(null);
    setManagerOpen(false);
    setSheetCategory(null);
    setQuote(null);
    setDetail(null);
    setConfirmDelete(false);
    setSelected(null);
    setNotice("");
  };
  function begin(existing?: LedgerEntry) {
    setNotice("");
    quoteRequest.current++;
    setQuote(existing?.fx || null);
    setDetail(null);
    setSheetCategory(null);
    setEntryError("");
    setConfirmDelete(false);
    setDraft(
      existing
        ? {
            id: existing.id,
            version: existing.version,
            date: existing.date,
            type: existing.type,
            category: existing.category,
            subcategory: existing.subcategory,
            memo: existing.memo,
            originalCurrency: existing.originalCurrency,
            originalAmount: existing.originalAmount,
            expression: existing.originalAmount,
            quoteId: existing.fx.id,
            operationKey: crypto.randomUUID(),
          }
        : {
            ...emptyDraft(),
            category:
              categories.find((c) => !c.archived && !isIncomeCategory(c.id))
                ?.id || "",
          },
    );
  }
  async function changeCategory(operation: CategoryOperation) {
    const next = await api.changeCategory(catalog.version, operation);
    generation.current++;
    setCatalog(next);
    if (operation.action === "renameSub")
      setDraft((old) =>
        old &&
        old.category === operation.id &&
        old.subcategory === operation.sub
          ? { ...old, subcategory: operation.name!.trim() }
          : old,
      );
    if (
      draft?.id &&
      operation.action === "renameSub" &&
      draft.category === operation.id &&
      draft.subcategory === operation.sub
    )
      setEntryError("小類已更新，請重新開啟這筆帳目核對後再修改");
    await load();
  }
  function change(patch: Partial<Draft>) {
    if (mutationRef.current) return;
    if (patch.date !== undefined || patch.originalCurrency !== undefined) {
      quoteRequest.current++;
      setQuote(null);
      patch.quoteId = undefined;
    }
    setDraft((d) => (d ? { ...d, ...patch } : null));
    setEntryError("");
  }
  async function getQuote() {
    if (!draft) return;
    const snapshot = { ...draft },
      requestId = ++quoteRequest.current;
    setQuoteBusy(true);
    setEntryError("");
    try {
      const q = await api.quote(snapshot.originalCurrency, snapshot.date);
      if (mounted.current && quoteRequest.current === requestId) {
        setQuote(q);
        setDraft((d) => (d ? { ...d, quoteId: q.id } : null));
      }
    } catch (e) {
      if (mounted.current && quoteRequest.current === requestId)
        setEntryError(report(e));
    } finally {
      if (mounted.current) setQuoteBusy(false);
    }
  }
  function expressionAmount(expression: string) {
    if (!/^\d+(?:\.\d{0,2})?(?:[+-]\d+(?:\.\d{0,2})?)*$/.test(expression))
      throw new Error("請完成金額算式");
    const terms: string[] = expression.match(/[+-]?\d+(?:\.\d{0,2})?/g) || [];
    const cents = terms.reduce<number>(
      (sum, t) => sum + Math.round(Number(t) * 100),
      0,
    );
    return originalText(cents, "TWD");
  }
  async function save(again = false) {
    if (!draft || mutationRef.current) return;
    setEntryError("");
    let input: EntryInput;
    try {
      input = {
        date: draft.date,
        type: draft.type,
        category: draft.category,
        subcategory: draft.subcategory,
        memo: draft.memo,
        originalCurrency: draft.originalCurrency,
        originalAmount:
          draft.originalCurrency === "TWD"
            ? expressionAmount(draft.expression)
            : draft.originalAmount,
        quoteId: quote?.id,
      };
      parseOriginal(input.originalAmount, input.originalCurrency);
      if (!validDate(input.date)) throw new Error("請填寫有效日期");
      if (input.originalCurrency !== "TWD" && !quote)
        throw new Error("請先取得換算匯率");
    } catch (e) {
      setEntryError(report(e));
      return;
    }
    mutationRef.current = true;
    setBusy(true);
    generation.current++;
    try {
      const stored = draft.id
        ? [await api.update(draft.id, draft.version!, input)]
        : await api.create([input], draft.operationKey);
      if (!mounted.current) return;
      setRows((old) =>
        [
          ...old.filter((r) => !stored.some((s) => s.id === r.id)),
          ...stored,
        ].sort(
          (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
        ),
      );
      setLoaded(true);
      setNotice("帳目已保存");
      if (again) {
        setDraft({
          ...emptyDraft(),
          date: draft.date,
          type: draft.type,
          category: draft.category,
          subcategory: draft.subcategory,
          originalCurrency: draft.originalCurrency,
          quoteId: quote?.id,
        });
      } else {
        setDraft(null);
        setQuote(null);
      }
    } catch (e) {
      if (mounted.current) {
        setEntryError(report(e));
        if (e instanceof LedgerApiError && e.status === 409) load();
      }
    } finally {
      mutationRef.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function remove() {
    if (!detail || mutationRef.current) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    mutationRef.current = true;
    setBusy(true);
    generation.current++;
    try {
      await api.remove(detail);
      if (mounted.current) {
        setRows((old) => old.filter((r) => r.id !== detail.id));
        setDetail(null);
        setNotice("帳目已刪除");
      }
    } catch (e) {
      if (mounted.current) {
        setError(report(e));
        setConfirmDelete(false);
        load();
      }
    } finally {
      mutationRef.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  const head = (title: string, back?: () => void) => (
    <header className="hl-form-head">
      {back && (
        <button
          className="hl-back"
          aria-label="返回"
          onClick={back}
          disabled={busy}
        >
          <ChevronLeft />
        </button>
      )}
      <h3>{title}</h3>
      {!back && (
        <button
          className="hl-ghost hl-push"
          onClick={() => load()}
          disabled={loading}
          aria-label="重新讀取帳本"
        >
          <RefreshCw size={18} />
        </button>
      )}
      {!back && (
        <button
          className="hl-back"
          aria-label="類別管理"
          onClick={() => setManagerOpen(true)}
          disabled={busy}
        >
          <Settings size={20} />
        </button>
      )}
    </header>
  );
  const summary = (items: LedgerEntry[]) => (
    <div className="hl-three">
      <div>
        <p className="hl-label">支出</p>
        <p className="hl-stat hl-expense">{twd(total(items, "EXPENSE"))}</p>
      </div>
      <div>
        <p className="hl-label">收入</p>
        <p className="hl-stat hl-income">{twd(total(items, "INCOME"))}</p>
      </div>
      <div>
        <p className="hl-label">結餘</p>
        <p className="hl-stat">
          {twd(total(items, "INCOME") - total(items, "EXPENSE"))}
        </p>
      </div>
    </div>
  );
  const renderRows = (items: LedgerEntry[]) =>
    items.length ? (
      items.map((r) => (
        <button
          className="hl-row"
          key={r.id}
          onClick={() => {
            setDetail(r);
            setConfirmDelete(false);
          }}
        >
          <span className="hl-row-main">
            <span className="hl-row-name">
              {categoryName(r.category)}
              {r.subcategory ? " · " + r.subcategory : ""}
            </span>
            <span className="hl-row-note" style={{ display: "block" }}>
              {r.date} · {r.memo || "無備註"}
            </span>
            {r.originalCurrency !== "TWD" && (
              <span className="hl-row-note" style={{ display: "block" }}>
                {r.originalCurrency} {r.originalAmount} × {r.fx.rate}
              </span>
            )}
          </span>
          <span
            className={
              "hl-money " + (r.type === "EXPENSE" ? "hl-expense" : "hl-income")
            }
          >
            {r.type === "EXPENSE" ? "−" : "+"}
            {twd(r.twdCents)}
          </span>
        </button>
      ))
    ) : (
      <p className="hl-empty">這個範圍沒有帳目</p>
    );
  const filters = (
    <details className="hl-panel">
      <summary>期間與篩選</summary>
      <div className="hl-form-page hl-filter-fields">
        <label>
          期間
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as typeof period)}
          >
            <option value="month">月</option>
            <option value="year">年</option>
            <option value="week">週（週一起）</option>
            <option value="custom">自訂</option>
          </select>
        </label>
        {period === "month" ? (
          <label>
            月份
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </label>
        ) : period === "year" ? (
          <label>
            年份
            <input
              value={year}
              inputMode="numeric"
              onChange={(e) => setYear(e.target.value)}
            />
          </label>
        ) : period === "week" ? (
          <label>
            該週日期
            <input
              type="date"
              value={week}
              onChange={(e) => setWeek(e.target.value)}
            />
          </label>
        ) : (
          <div className="hl-two">
            <label>
              開始
              <input
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label>
              結束
              <input
                type="date"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
          </div>
        )}
        <div className="hl-two">
          <label>
            收支
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="ALL">全部</option>
              <option value="EXPENSE">支出</option>
              <option value="INCOME">收入</option>
            </select>
          </label>
          <label>
            分類
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="ALL">全部分類</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          關鍵字
          <input
            value={query}
            maxLength={150}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="hl-two">
          <label>
            最低台幣
            <input
              inputMode="decimal"
              value={min}
              onChange={(e) => setMin(e.target.value)}
            />
          </label>
          <label>
            最高台幣
            <input
              inputMode="decimal"
              value={max}
              onChange={(e) => setMax(e.target.value)}
            />
          </label>
        </div>
        <button
          className="hl-ghost"
          onClick={() => {
            setType("ALL");
            setCategory("ALL");
            setQuery("");
            setMin("");
            setMax("");
          }}
        >
          清除篩選
        </button>
      </div>
    </details>
  );
  const keypad = (k: string) => {
    if (k === "儲存" || k === "再記") {
      void save(k === "再記");
      return;
    }
    let v = draft!.expression;
    if (k === "⌫") v = v.slice(0, -1) || "0";
    else if (k === "+" || k === "−")
      v = v.replace(/[+-]$/, "") + (k === "−" ? "-" : "+");
    else if (k === ".") {
      if (v.split(/[+-]/).pop()!.includes(".")) return;
      v += /[+-]$/.test(v) ? "0." : ".";
    } else {
      const term = v.split(/[+-]/).pop()!;
      if (
        (term.includes(".") && term.split(".")[1].length >= 2) ||
        term.replace(".", "").length >= 10
      )
        return;
      v = v === "0" ? k : v + k;
    }
    change({ expression: v });
  };
  let converted = "";
  if (draft) {
    try {
      converted = twd(
        convertToTwd(
          parseOriginal(
            draft.originalCurrency === "TWD"
              ? expressionAmount(draft.expression)
              : draft.originalAmount,
            draft.originalCurrency,
          ),
          draft.originalCurrency,
          quote?.rate || "1",
        ),
      );
    } catch {
      converted = "—";
    }
  }
  const subCategory = categories.find((c) => c.id === sheetCategory);
  return (
    <div id="household-ledger-runtime">
      <section className="hl-product" aria-label="家庭共同帳本">
        <div
          className={"hl-runtime-scroll" + (managerOpen ? " hl-managing" : "")}
          ref={contentRef}
          inert={!!sheetCategory || (!!selected && !detail && !draft && !managerOpen)}
        >
          {error && (
            <div className="hl-runtime-error" role="alert">
              {error}{" "}
              <button onClick={() => load()} disabled={loading}>
                重新讀取
              </button>
              {onReconnect && (
                <button
                  onClick={() => void reconnect()}
                  disabled={reconnecting}
                >
                  {reconnecting ? "等待 Google 登入…" : "重新登入 Google"}
                </button>
              )}
            </div>
          )}
          {!loaded && !error && <p className="hl-empty">正在讀取家庭帳本…</p>}
          {receiptOpen ? (
            <ReceiptCapture
              api={api}
              catalog={categories}
              onSavingChange={setBusy}
              onModalChange={setReceiptModal}
              onReloadCategories={async () => {
                generation.current++;
                setCatalog(await api.categories());
              }}
              onClose={() => setReceiptOpen(false)}
              onSaved={(stored) => {
                generation.current++;
                setRows((old) =>
                  [
                    ...old.filter((r) => !stored.some((s) => s.id === r.id)),
                    ...stored,
                  ].sort(
                    (a, b) =>
                      b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
                  ),
                );
                setReceiptOpen(false);
                setDraft(null);
                setQuote(null);
                setNotice(`已保存 ${stored.length} 筆支出`);
              }}
            />
          ) : managerOpen ? (
            <CategoryManager
              catalog={catalog}
              onClose={() => setManagerOpen(false)}
              onSave={changeCategory}
              onReload={async () => {
                setCatalog(await api.categories());
                await load();
              }}
            />
          ) : !loaded ? null : draft ? (
            <>
              {head(draft.id ? "修改帳目" : "記一筆", () => {
                quoteRequest.current++;
                setDraft(null);
                setQuote(null);
              })}
              <fieldset disabled={busy} className="hl-fieldset">
                <div className="hl-entry-fields">
                  {!draft.id && (
                    <button
                      className="hl-ghost"
                      onClick={() => setReceiptOpen(true)}
                    >
                      <Camera size={16} /> 拍照／截圖記帳
                    </button>
                  )}
                  <div className="hl-chip-row">
                    {(["EXPENSE", "INCOME"] as const).map((v) => (
                      <button
                        key={v}
                        className="hl-chip"
                        aria-pressed={draft.type === v}
                        onClick={() =>
                          change({
                            type: v,
                            category:
                              categories.find(
                                (c) =>
                                  !c.archived &&
                                  isIncomeCategory(c.id) === (v === "INCOME"),
                              )?.id || "",
                            subcategory: "",
                          })
                        }
                      >
                        {v === "EXPENSE" ? "支出" : "收入"}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="hl-category-grid">
                  {categories
                    .filter(
                      (c) =>
                        !c.archived &&
                        isIncomeCategory(c.id) === (draft.type === "INCOME"),
                    )
                    .map((c) => {
                      return (
                        <button
                          key={c.id}
                          className="hl-category hl-runtime-category"
                          aria-pressed={draft.category === c.id}
                          onClick={() => {
                            if (c.id !== draft.category)
                              change({ category: c.id, subcategory: "" });
                            setSheetCategory(c.id);
                          }}
                        >
                          <CategoryGlyph id={c.id} />
                          {c.name}
                        </button>
                      );
                    })}
                  <button
                    className="hl-category hl-runtime-category"
                    onClick={() => setManagerOpen(true)}
                  >
                    <span className="hl-icon">
                      <Settings />
                    </span>
                    設定
                  </button>
                </div>
                <button
                  className="hl-selected-category hl-selection-button"
                  onClick={() => setSheetCategory(draft.category)}
                  aria-label="選擇小類"
                >
                  目前分類：{categoryName(draft.category)}
                  {draft.subcategory ? " · " + draft.subcategory : ""}
                </button>
                <div className="hl-entry-fields">
                  <label>
                    日期
                    <input
                      type="date"
                      value={draft.date}
                      onChange={(e) => change({ date: e.target.value })}
                    />
                  </label>
                  <label>
                    備註
                    <input
                      value={draft.memo}
                      maxLength={200}
                      onChange={(e) => change({ memo: e.target.value })}
                    />
                  </label>
                  <label>
                    原幣幣別
                    <input
                      value={draft.originalCurrency}
                      maxLength={3}
                      placeholder="TWD / USD / JPY"
                      onChange={(e) =>
                        change({
                          originalCurrency: e.target.value.toUpperCase(),
                          originalAmount: "",
                          expression: "0",
                        })
                      }
                    />
                  </label>
                  {draft.originalCurrency !== "TWD" && (
                    <>
                      <label>
                        原幣金額
                        <input
                          value={draft.originalAmount}
                          inputMode="decimal"
                          onChange={(e) =>
                            change({ originalAmount: e.target.value })
                          }
                        />
                      </label>
                      <button
                        className="hl-ghost"
                        disabled={quoteBusy}
                        onClick={getQuote}
                      >
                        {quoteBusy
                          ? "取得匯率中…"
                          : quote
                            ? "重新取得匯率"
                            : "取得消費日期匯率"}
                      </button>
                      {quote && (
                        <p className="hl-receipt-info">
                          1 {quote.currency} = {quote.rate} TWD
                          <br />
                          匯率日期：{quote.rateDate} · {quote.source}
                          <br />
                          取得：{quote.retrievedAt}
                          <br />
                          保存後不隨匯率更新變動
                        </p>
                      )}
                    </>
                  )}
                  <p className="hl-amount-display">
                    <span className="hl-expression">
                      {draft.originalCurrency === "TWD"
                        ? draft.expression
                        : "換算台幣"}
                    </span>
                    <strong>
                      {draft.originalCurrency !== "TWD" && !quote
                        ? "尚未取得匯率"
                        : converted}
                    </strong>
                  </p>
                </div>
                <p className="hl-error" role="alert">
                  {entryError}
                </p>
                {draft.originalCurrency === "TWD" ? (
                  <div className="hl-keypad">
                    {[
                      "1",
                      "2",
                      "3",
                      "⌫",
                      "4",
                      "5",
                      "6",
                      "−",
                      "7",
                      "8",
                      "9",
                      "+",
                      "再記",
                      "0",
                      ".",
                      "儲存",
                    ].map((k) => (
                      <button
                        key={k}
                        className={
                          k === "儲存"
                            ? "hl-save"
                            : k === "再記"
                              ? "hl-key-action"
                              : ""
                        }
                        onClick={() => keypad(k)}
                      >
                        {busy && k === "儲存" ? "保存中…" : k}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="hl-entry-fields">
                    <button
                      className="hl-primary"
                      disabled={!quote || quoteBusy}
                      onClick={() => save()}
                    >
                      儲存
                    </button>
                  </div>
                )}
              </fieldset>
            </>
          ) : detail ? (
            <>
              {head("帳目明細", () => setDetail(null))}
              <div className="hl-detail">
                <p className="hl-large">{twd(detail.twdCents)}</p>
                {[
                  ["日期", detail.date],
                  [
                    "分類",
                    categoryName(detail.category) + " " + detail.subcategory,
                  ],
                  ["備註", detail.memo],
                  [
                    "原幣",
                    detail.originalCurrency + " " + detail.originalAmount,
                  ],
                  [
                    "換算匯率",
                    "1 " +
                      detail.originalCurrency +
                      " = " +
                      detail.fx.rate +
                      " TWD",
                  ],
                  [
                    "匯率日期／來源",
                    detail.fx.rateDate + " / " + detail.fx.source,
                  ],
                  ["取得時間", detail.fx.retrievedAt],
                  ["新增者", detail.createdBy],
                  ["最後修改", detail.updatedBy + " · " + detail.updatedAt],
                ].map(([label, value]) => (
                  <div className="hl-detail-line" key={label}>
                    <span>{label}</span>
                    <span>{value || "—"}</span>
                  </div>
                ))}
                <div className="hl-two">
                  <button
                    className="hl-ghost hl-expense"
                    disabled={busy}
                    onClick={remove}
                  >
                    {confirmDelete ? "確認刪除" : "刪除"}
                  </button>
                  <button
                    className="hl-primary"
                    disabled={busy}
                    onClick={() => begin(detail)}
                  >
                    修改
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              {head(
                tab === "home" ? "家庭帳本" : tab === "bills" ? "帳單" : "報表",
              )}
              <div className="hl-content">
                {tab === "home" ? (
                  <>
                    <section className="hl-panel">
                      <p className="hl-label">
                        {today.slice(0, 7)} 本月 · 統一台幣
                      </p>
                      {summary(monthRows)}
                      <button
                        className="hl-primary hl-wide"
                        onClick={() => begin()}
                      >
                        <Plus size={16} /> 記一筆
                      </button>
                    </section>
                    {[0, -1, -2].map((offset) => {
                      const date = shiftDate(today, offset),
                        items = rows.filter((r) => r.date === date);
                      return (
                        <section className="hl-date-group" key={date}>
                          <div className="hl-date-head">
                            <span>
                              {date}（
                              {offset === 0
                                ? "今天"
                                : offset === -1
                                  ? "昨天"
                                  : "前天"}
                              ）
                            </span>
                            <span>支 {twd(total(items, "EXPENSE"))}</span>
                          </div>
                          {items.length ? (
                            renderRows(items)
                          ) : (
                            <p className="hl-empty">這天沒有帳目</p>
                          )}
                        </section>
                      );
                    })}
                  </>
                ) : (
                  <>
                    {filters}
                    {filterError ? (
                      <p className="hl-error" role="alert">
                        {filterError}
                      </p>
                    ) : (
                      <>
                        <div className="hl-panel">{summary(list)}</div>
                        {tab === "bills" ? (
                          <>
                            <div className="hl-between">
                              <h3 className="hl-section-title">
                                完整帳單 · {list.length} 筆
                              </h3>
                              <button
                                className="hl-ghost"
                                onClick={() => begin()}
                              >
                                ＋ 記一筆
                              </button>
                            </div>
                            {renderRows(list)}
                          </>
                        ) : (
                          <>
                            <div className="hl-chip-row">
                              <button
                                className="hl-chip"
                                aria-pressed={reportType === "EXPENSE"}
                                onClick={() => {
                                  setReportType("EXPENSE");
                                  setSelected(null);
                                }}
                              >
                                支出
                              </button>
                              <button
                                className="hl-chip"
                                aria-pressed={reportType === "INCOME"}
                                onClick={() => {
                                  setReportType("INCOME");
                                  setSelected(null);
                                }}
                              >
                                收入
                              </button>
                              <button
                                className="hl-chip"
                                onClick={() => {
                                  setLevel(
                                    level === "major" ? "minor" : "major",
                                  );
                                  setSelected(null);
                                }}
                              >
                                {level === "major" ? "大類" : "小類"} ⇄
                              </button>
                              <button
                                className="hl-chip"
                                aria-pressed={chart === "ring"}
                                onClick={() => setChart("ring")}
                              >
                                環形
                              </button>
                              <button
                                className="hl-chip"
                                aria-pressed={chart === "area"}
                                onClick={() => setChart("area")}
                              >
                                面積
                              </button>
                            </div>
                            <>
                                {!groups.length ? (
                                  <p className="hl-empty">
                                    這個範圍沒有可統計的帳目
                                  </p>
                                ) : chart === "area" ? (
                                  <div
                                    className="hl-area-wrap"
                                    aria-label="分類矩形面積圖"
                                  >
                                    {treemap(groups).map((cell, i) => (
                                      <button
                                        key={cell.key}
                                        className="hl-area-cell"
                                        style={{
                                          left: cell.x / 3.2 + "%",
                                          top: cell.y / 1.8 + "%",
                                          width: cell.width / 3.2 + "%",
                                          height: cell.height / 1.8 + "%",
                                          border: "2px solid var(--hl-paper)",
                                          background: `color-mix(in srgb,var(--hl-mint) ${95 - (i % 5) * 13}%,var(--hl-panel))`,
                                        }}
                                        aria-label={
                                          groups.find((g) => g.key === cell.key)
                                            ?.label +
                                          " " +
                                          twd(cell.value)
                                        }
                                        onClick={() => openReport(cell.key)}
                                      >
                                        {cell.width > 45 &&
                                          cell.height > 25 && (
                                            <span className="hl-area-copy">
                                              <span className="hl-area-label">
                                                {
                                                  groups.find(
                                                    (g) => g.key === cell.key,
                                                  )?.label
                                                }
                                              </span>
                                              <span className="hl-area-percent">
                                                {(
                                                  (cell.value / reportTotal) *
                                                  100
                                                ).toFixed(1)}
                                                %
                                              </span>
                                            </span>
                                          )}
                                      </button>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="hl-ring-wrap">
                                    <svg
                                      className="hl-chart"
                                      viewBox="0 0 240 240"
                                      role="group"
                                      aria-label={
                                        "分類環形圖，總額 " + twd(reportTotal)
                                      }
                                    >
                                      {groups.map((g, i) => {
                                        const offset =
                                          (groups
                                            .slice(0, i)
                                            .reduce((s, v) => s + v.value, 0) /
                                            reportTotal) *
                                          515.22;
                                        return (
                                          <circle
                                            key={g.key}
                                            role="button"
                                            tabIndex={0}
                                            aria-label={`${g.label} ${twd(g.value)}，查看分類明細`}
                                            onClick={() => openReport(g.key)}
                                            onKeyDown={e => { if (e.key === "Enter" || e.key === " ") {e.preventDefault();openReport(g.key);} }}
                                            cx="120"
                                            cy="120"
                                            r="82"
                                            fill="none"
                                            stroke={`color-mix(in srgb,var(--hl-mint) ${95 - (i % 5) * 13}%,var(--hl-panel))`}
                                            strokeWidth="36"
                                            strokeDasharray={`${Math.max(0, (g.value / reportTotal) * 515.22 - 2)} 515.22`}
                                            strokeDashoffset={-offset}
                                            transform="rotate(-90 120 120)"
                                          >
                                            <title>
                                              {g.label} {twd(g.value)}
                                            </title>
                                          </circle>
                                        );
                                      })}
                                    </svg>
                                    <div className="hl-ring-center">
                                      {twd(reportTotal)}
                                    </div>
                                  </div>
                                )}
                                {groups.map((g) => (
                                  <button
                                    className="hl-row"
                                    key={g.key}
                                    onClick={() => openReport(g.key)}
                                  >
                                    <span className="hl-row-main">
                                      <span className="hl-row-name">
                                        {g.label}
                                      </span>
                                      <span
                                        className="hl-row-note"
                                        style={{ display: "block" }}
                                      >
                                        {(
                                          (g.value / reportTotal) *
                                          100
                                        ).toFixed(1)}
                                        % · {g.count} 筆
                                      </span>
                                    </span>
                                    <span className="hl-money">
                                      {twd(g.value)}
                                    </span>
                                  </button>
                                ))}
                              </>
                          </>
                        )}
                      </>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>
        {selected && <ReportDrilldown key={selected} selection={selected} level={level} chart={chart} catalog={categories} rows={reportRows.filter(r => (level === "major" ? r.category : r.category+"|"+r.subcategory) === selected)} hidden={!!detail || !!draft || managerOpen} onClose={closeReport} onEntry={r => setDetail(r)} />}
        {notice && (
          <p className="hl-notice" role="status">
            {notice}
          </p>
        )}
        <nav
          hidden={managerOpen}
          className="hl-nav"
          aria-label="家庭帳本分頁"
          inert={!!sheetCategory || receiptModal || (!!selected && !detail && !draft)}
        >
          {(
            [
              ["home", "首頁", Home],
              ["bills", "帳單", ReceiptText],
              ["reports", "報表", ChartPie],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              aria-current={
                !draft && !detail && !receiptOpen && tab === id
                  ? "page"
                  : undefined
              }
              disabled={busy}
              onClick={() => {
                setReceiptOpen(false);
                selectTab(id);
              }}
            >
              <Icon />
              {label}
            </button>
          ))}
        </nav>
        {!!subCategory && !!draft && (
          <SubcategorySheet
            category={subCategory}
            selected={
              draft.category === subCategory.id ? draft.subcategory : ""
            }
            onClose={() => setSheetCategory(null)}
            onSelect={(name) => {
              change({ category: subCategory.id, subcategory: name });
              setSheetCategory(null);
            }}
            onManage={() => {
              setSheetCategory(null);
              setManagerOpen(true);
            }}
          />
        )}
      </section>
    </div>
  );
}
