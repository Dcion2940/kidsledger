import React, { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, ChevronLeft, X, Plus, Trash2 } from "lucide-react";
import { LedgerApiError } from "./api";
import type { createLedgerApi } from "./api";
import type { LedgerCategory, LedgerEntry, FxQuote } from "./types";
import { isIncomeCategory } from "./types";
import type { ReceiptReview } from "./receipts";
import { receiptEntries, receiptMoney, receiptItemAmount, normalizeAdjustmentAmount } from "./receipts";
import { convertToTwd, originalText, twd } from "./domain";
import { prepareReceiptImage } from "./receiptImage";
import { CategoryGlyph } from "./categoryIcons";
import VoiceExpenseInput from "./VoiceExpenseInput";
import {normalizeCurrency} from "./domain";
import SubcategorySheet from "./SubcategorySheet";
const receiptAmount = (minor: number, currency: string) => currency === "TWD" ? twd(minor, 2) : `${currency} ${originalText(minor, currency)}`;
export default function ReceiptCapture({
  api,
  mode = "image",
  catalog,
  onClose,
  onSaved,
  onSavingChange,
  onModalChange,
  onReloadCategories,
}: {
  api: ReturnType<typeof createLedgerApi>;
  mode?: "image" | "voice";
  catalog: LedgerCategory[];
  onClose: () => void;
  onSaved: (rows: LedgerEntry[]) => void;
  onSavingChange: (busy: boolean) => void;
  onModalChange: (open: boolean) => void;
  onReloadCategories: () => Promise<void>;
}) {
  const [context, setContext] = useState(""), [voiceText, setVoiceText] = useState(""), [speechActive, setSpeechActive] = useState(false);
  const [image, setImage] = useState(""),
    [review, setReview] = useState<ReceiptReview | null>(null),
    [warnings, setWarnings] = useState<string[]>([]),
    [simulated, setSimulated] = useState(false),
    [currencyDefaulted, setCurrencyDefaulted] = useState(false);
  const [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [checked, setChecked] = useState(false),
    [quote, setQuote] = useState<FxQuote | null>(null);
  const [picker, setPicker] = useState<number | null>(null),
    [parent, setParent] = useState<string | null>(null);
  const camera = useRef<HTMLInputElement>(null),
    album = useRef<HTMLInputElement>(null),
    pickerRef = useRef<HTMLElement>(null);
  const alive = useRef(true),
    sequence = useRef(0),
    locked = useRef(false),
    controller = useRef(new AbortController()),
    key = useRef(crypto.randomUUID());
  useEffect(() => {
    alive.current = true;
    if (controller.current.signal.aborted)
      controller.current = new AbortController();
    return () => {
      alive.current = false;
      sequence.current++;
      controller.current.abort();
    };
  }, []);
  useEffect(() => {
    onModalChange(picker !== null);
    return () => onModalChange(false);
  }, [picker, onModalChange]);
  useEffect(() => {
    if (picker === null || parent) return;
    const previous = document.activeElement as HTMLElement;
    pickerRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, [picker, parent]);
  const failure = (e: unknown) =>
    e instanceof Error ? e.message : "請稍後再試";
  const update = (patch: Partial<ReceiptReview>) => {
    if (patch.adjustments) patch = {...patch, adjustments: patch.adjustments.map(a => ({...a, amount: normalizeAdjustmentAmount(a.label,a.amount)}))};
    if ("currency" in patch) setCurrencyDefaulted(false);
    setReview((r) => (r ? { ...r, ...patch } : r));
    setChecked(false);
    setError("");
    if ("currency" in patch || "date" in patch) {
      sequence.current++;
      setQuote(null);
    }
  };
  const item = (
    index: number,
    patch: Partial<ReceiptReview["items"][number]>,
  ) => {
    if (review)
      update({
        items: review.items.map((r, i) =>
          i === index ? { ...r, ...patch, ...("category" in patch || "subcategory" in patch || "name" in patch ? {classificationSource: undefined} : {}) } : r,
        ),
      });
  };
  async function selectFile(file?: File) {
    if (!file || locked.current) return;
    locked.current = true;
    setBusy("正在準備圖片…");
    setError("");
    setReview(null);
    setQuote(null);
    setChecked(false);
    setWarnings([]);
    setImage("");
    setContext("");
    setSimulated(false);
    setCurrencyDefaulted(false);
    const seq = ++sequence.current;
    try {
      const data = await prepareReceiptImage(file);
      if (alive.current && seq === sequence.current) {
        setImage(data);
        key.current = crypto.randomUUID();
      }
    } catch (e) {
      if (alive.current) setError(failure(e));
    } finally {
      locked.current = false;
      if (alive.current) setBusy("");
    }
  }
  async function analyze() {
    if ((mode === "image" ? !image : !voiceText.trim() || voiceText.length > 2000) || locked.current || speechActive) return;
    locked.current = true;
    setBusy("AI 正在辨識，尚未入帳…");
    setError("");
    const seq = ++sequence.current;
    try {
      const result = mode === "voice"
        ? await api.parseVoice(voiceText, controller.current.signal)
        : await api.parseReceipt(image, controller.current.signal, context);
      if (alive.current && seq === sequence.current) {
        setReview(result.draft);
        setWarnings(result.warnings);
        setSimulated(!!result.simulated);
        setCurrencyDefaulted(!!result.currencyDefaulted);
        setChecked(false);
        setQuote(null);
      }
    } catch (e) {
      if (alive.current) setError(failure(e));
    } finally {
      locked.current = false;
      if (alive.current) setBusy("");
    }
  }
  async function fetchQuote() {
    if (!review || locked.current) return;
    locked.current = true;
    setBusy("正在取得消費日匯率…");
    setError("");
    setChecked(false);
    const seq = ++sequence.current;
    try {
      const next = await api.quote(review.currency, review.date);
      if (alive.current && seq === sequence.current) setQuote(next);
    } catch (e) {
      if (alive.current) setError(failure(e));
    } finally {
      locked.current = false;
      if (alive.current) setBusy("");
    }
  }
  let balance: ReturnType<typeof receiptMoney> | null = null;
  if (review) { try { balance = receiptMoney(review); } catch { /* Partial amounts stay editable. */ } }
  let calculation: ReturnType<typeof receiptEntries> | null = null,
    validation = "";
  if (review)
    try {
      calculation = receiptEntries(review, catalog, quote?.id);
    } catch (e) {
      validation = failure(e);
    }
  let converted: number[] | null = null,
    roundingDelta = 0;
  if (calculation && review) {
    try {
      if (review.currency === "TWD" || quote) {
        converted = calculation.amounts.map((n) =>
          convertToTwd(n, review.currency, quote?.rate || "1"),
        );
        roundingDelta =
          converted.reduce((s, n) => s + n, 0) -
          convertToTwd(calculation.total, review.currency, quote?.rate || "1");
      }
    } catch (e) {
      validation = failure(e);
    }
  }
  const blockers = [...new Set([
    ...(validation ? [validation] : []),
    ...(review ? review.items.flatMap((r, i) => !r.category ? [`第 ${i + 1} 項尚未選分類`] : []) : []),
    ...(review && review.currency !== "TWD" && !quote ? ["尚未取得消費日台幣匯率"] : []),
    ...(!checked ? ["尚未勾選「我已核對」"] : []),
  ])];
  async function save() {
    if (
      !review ||
      !checked ||
      !calculation ||
      !converted ||
      validation ||
      locked.current
    )
      return;
    locked.current = true;
    onSavingChange(true);
    setBusy("整批儲存中…");
    setError("");
    try {
      const stored = await api.saveReceipt(review, key.current, quote?.id);
      if (alive.current) onSaved(stored);
    } catch (e) {
      if (
        e instanceof LedgerApiError &&
        [400, 409].includes(e.status) &&
        /類別|分類/.test(e.message)
      ) {
        try {
          await onReloadCategories();
        } catch {
          /* Preserve the original error and draft. */
        }
      }
      if (alive.current)
        setError(
          failure(e) +
            (e instanceof LedgerApiError && e.status < 500
              ? ""
              : "；請先查看帳單，或保留原資料重試同一批次。"),
        );
    } finally {
      locked.current = false;
      onSavingChange(false);
      if (alive.current) setBusy("");
    }
  }
  const closePicker = () => {
    setPicker(null);
    setParent(null);
  };
  const subParent = catalog.find((c) => c.id === parent);
  return (
    <>
      <header className="hl-form-head" inert={picker !== null}>
        <button
          className="hl-back"
          aria-label="返回手動記帳"
          disabled={busy === "整批儲存中…"}
          onClick={onClose}
        >
          <ChevronLeft />
        </button>
        <h3>{mode === "voice" ? "語音記帳" : "拍照／截圖記帳"}</h3>
      </header>
      <div className="hl-form-page hl-receipt-capture" inert={picker !== null}>
        <input
          ref={camera}
          aria-label="拍攝發票圖片"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          hidden
          onChange={(e) => {
            void selectFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          ref={album}
          aria-label="選擇花費截圖"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => {
            void selectFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {mode === "image" && <>
        <div className="hl-two">
          <button
            className="hl-ghost"
            disabled={!!busy}
            onClick={() => camera.current?.click()}
          >
            <Camera size={18} />
            拍發票
          </button>
          <button
            className="hl-ghost"
            disabled={!!busy}
            onClick={() => album.current?.click()}
          >
            <ImagePlus size={18} />
            選截圖／照片
          </button>
        </div>
        <p className="hl-receipt-info">
          JPG、PNG、WebP，原圖 10 MB 內。按「送出圖片並辨識」才會將壓縮圖片交給
          OpenAI 分析；本網站不保存原圖。辨識後先核對，再逐項入帳；成功儲存會記住商品分類，供家人下次沿用。
        </p>
        {image && (
          <img
            className="hl-receipt-image"
            src={image}
            alt="待核對的單據圖片"
          />
        )}
        </>}
        {!review && mode === "voice" && <VoiceExpenseInput text={voiceText} onText={setVoiceText} disabled={!!busy} onActiveChange={setSpeechActive}/>}
        {image && !review && mode === "image" && <label>補充說明（選填）
          <textarea rows={4} maxLength={2000} value={context} disabled={!!busy} onChange={e => setContext(e.target.value)} placeholder="例如：這張是人民幣，日期是昨天；第二項有折扣40元。"/>
          <span className="hl-receipt-info">圖片缺少的資訊可在這裡補充，會與圖片一起交給 AI；辨識後仍可修改。</span>
        </label>}
        {(mode === "voice" ? !!voiceText.trim() : !!image) && !review && (
          <button
            className="hl-primary"
            disabled={!!busy || speechActive || (mode === "voice" && voiceText.length > 2000)}
            onClick={() => void analyze()}
          >
            {mode === "voice" ? "交給 AI 整理" : "送出圖片並辨識"}
          </button>
        )}
        {busy && (
          <p role="status" className="hl-receipt-status">
            {busy}
          </p>
        )}
        {error && (
          <p className="hl-error" role="alert">
            {error}
          </p>
        )}
        {simulated && (
          <p className="hl-receipt-warning" role="status">
            本機示範：以下為固定模擬辨識結果，並非本次輸入的真實 AI 分析。
          </p>
        )}
        {review && (
          <fieldset className="hl-fieldset hl-receipt-fields" disabled={!!busy}>
            <button className="hl-ghost" onClick={() => {sequence.current++; setReview(null);setQuote(null);setChecked(false);setError("");key.current=crypto.randomUUID();}}>
              {mode === "voice" ? "返回修改文字／重新整理" : "返回修改說明／重新辨識"}
            </button>
            {warnings.length > 0 && (
              <div className="hl-receipt-warning">
                <strong>辨識提醒</strong>
                {warnings.map((w, i) => (
                  <p key={i}>{w}</p>
                ))}
              </div>
            )}
            <div className="hl-two">
              <label>
                消費日期
                <input
                  type="date"
                  value={review.date}
                  onChange={(e) => update({ date: e.target.value })}
                />
              </label>
              <label>
                原幣幣別
                <input
                  placeholder="TWD、JPY、USD、RMB"
                  maxLength={3}
                  value={review.currency}
                  onChange={(e) =>
                    update({ currency: normalizeCurrency(e.target.value) })
                  }
                />
              </label>
            </div>
            {currencyDefaulted && <p className="hl-receipt-info">未標示明確幣別，已預設為台幣（TWD），可修改。</p>}
            <label>
              {mode === "voice" ? "本次實付總額（原幣）" : "單據實付總額（原幣）"}
              <input
                inputMode="decimal"
                value={review.total}
                onChange={(e) => update({ total: e.target.value })}
              />
            </label>
            <p className="hl-receipt-info">
              各品項填整行原額（已含數量），商品折價券填在該品項的「商品折扣」，系統直接算實付。已是折後金額就不再填折扣；只有整單優惠才在下方分配。
            </p>
            {review.items.map((r, i) => {
              let line: ReturnType<typeof receiptItemAmount> | null = null;
              try { line = receiptItemAmount(r, review.currency); } catch { /* Show the form error below. */ }
              return (
              <section
                className="hl-receipt-item"
                key={i}
                aria-label={"品項 " + (i + 1)}
              >
                <div className="hl-between">
                  <h4>品項 {i + 1}</h4>
                  <button
                    type="button"
                    className="hl-back"
                    aria-label={"移除品項 " + (i + 1)}
                    onClick={() =>
                      update({ items: review.items.filter((_, n) => n !== i) })
                    }
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
                <label>
                  品名
                  <input
                    maxLength={80}
                    value={r.name}
                    onChange={(e) => item(i, { name: e.target.value })}
                  />
                </label>
                <div className="hl-two">
                  <label>
                    數量／單位（選填）
                    <input
                      maxLength={30}
                      value={r.quantity}
                      onChange={(e) => item(i, { quantity: e.target.value })}
                    />
                  </label>
                  <label>
                    品項原額
                    <input
                      inputMode="decimal"
                      value={r.amount}
                      onChange={(e) => item(i, { amount: e.target.value })}
                    />
                  </label>
                </div>
                <label>
                  商品折扣（填正數，無折扣留空）
                  <input inputMode="decimal" placeholder="例如 40" value={r.discount || ""} onChange={e => item(i, {discount: e.target.value})} />
                </label>
                {line && <p className="hl-receipt-allocation">商品實付 <strong>{receiptAmount(line.net, review.currency)}</strong>{line.discount > 0 && `（原額 ${receiptAmount(line.gross, review.currency)} − 商品折扣 ${receiptAmount(line.discount, review.currency)}）`}</p>}
                <button
                  className="hl-selected-category hl-selection-button"
                  onClick={() => setPicker(i)}
                >
                  {catalog.find((c) => c.id === r.category)?.name || "請選分類"}
                  {r.subcategory ? " · " + r.subcategory : ""} ▾
                </button>
                {r.classificationSource === "automatic" && <p className="hl-receipt-info">已自動分類；可點選修改</p>}
                {r.classificationSource === "memory" && <p className="hl-receipt-info">沿用家人確認過的分類；仍可修改</p>}
                {calculation && (
                  <p className="hl-receipt-allocation">
                    最終入帳 {receiptAmount(calculation.amounts[i], review.currency)}
                    （分配{" "}
                    {calculation.amounts[i] - calculation.bases[i] >= 0
                      ? "+"
                      : ""}
                    {receiptAmount(
                      calculation.amounts[i] - calculation.bases[i],
                      review.currency,
                    )}
                    ）{converted && <strong> → {twd(converted[i])}</strong>}
                  </p>
                )}
              </section>
            );})}
            <button
              className="hl-ghost"
              disabled={review.items.length >= 100}
              onClick={() =>
                update({
                  items: [
                    ...review.items,
                    {
                      name: "",
                      quantity: "",
                      amount: "",
                      category: "",
                      subcategory: "",
                    },
                  ],
                })
              }
            >
              <Plus size={17} />
              補一個品項
            </button>
            <h4>整單調整（僅限未歸屬商品的優惠／稅費／運費）</h4>
            <p className="hl-receipt-info">折讓、折扣、折價券等減免會自動轉為負數；稅費、運費等加收則保留正數。</p>
            {review.adjustments.map((a, i) => (
              <div className="hl-receipt-adjustment" key={i}>
                <label>
                  調整名稱（選填）
                  <input
                    value={a.label}
                    maxLength={60}
                    onChange={(e) =>
                      update({
                        adjustments: review.adjustments.map((r, n) =>
                          n === i ? { ...r, label: e.target.value } : r,
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  調整金額
                  <input
                    inputMode="text"
                    placeholder="減免自動轉負數，例如 -7"
                    value={a.amount}
                    onChange={(e) =>
                      update({
                        adjustments: review.adjustments.map((r, n) =>
                          n === i ? { ...r, amount: e.target.value } : r,
                        ),
                      })
                    }
                  />
                </label>
                <button
                  className="hl-back"
                  aria-label={"移除調整 " + (i + 1)}
                  onClick={() =>
                    update({
                      adjustments: review.adjustments.filter((_, n) => n !== i),
                    })
                  }
                >
                  <X size={16} />
                </button>
              </div>
            ))}
            <button
              className="hl-ghost"
              disabled={review.adjustments.length >= 20}
              onClick={() =>
                update({
                  adjustments: [
                    ...review.adjustments,
                    { label: "", amount: "" },
                  ],
                })
              }
            >
              ＋ 新增折扣／稅費／運費
            </button>
            <p className="hl-receipt-info">
              整單調整依商品折扣後金額比例分配。商品折扣不分給其他品項；未填金額的調整列不套用，也不會阻擋儲存。
            </p>

            {review.currency && review.currency !== "TWD" && (
              <section className="hl-panel">
                <button className="hl-ghost" onClick={() => void fetchQuote()}>
                  取得／更新台幣匯率
                </button>
                {quote && (
                  <p className="hl-receipt-info">
                    1 {quote.currency} = {quote.rate} TWD · {quote.source} ·
                    匯率日期 {quote.rateDate} · 取得 {quote.retrievedAt}
                  </p>
                )}
              </section>
            )}
            {calculation && converted && (
              <p className="hl-receipt-status">
                {review.items.length} 筆 · 原幣合計 {receiptAmount(calculation.total, review.currency)} ·
                台幣入帳合計 {twd(converted.reduce((s, n) => s + n, 0))}
                {roundingDelta !== 0 && (
                  <span className="hl-receipt-rounding">
                    逐項換算取到台幣分，與整單一次換算相差{" "}
                    {roundingDelta > 0 ? "+" : ""}
                    {(roundingDelta / 100).toFixed(2)}{" "}
                    元；入帳以各品項加總為準。
                  </span>
                )}
              </p>
            )}
            {review.currency !== "TWD" && !quote && (
              <p className="hl-receipt-warning">
                外幣需先取得消費日匯率，無法取得時不會入帳。
              </p>
            )}
            <section className="hl-reconciliation" aria-label="金額核對" aria-live="polite">
              <strong>金額核對</strong>
              {balance ? <>
                <div><span>商品實付合計</span><span>{receiptAmount(balance.subtotal, review.currency)}</span></div>
                <div><span>整單調整</span><span>{receiptAmount(balance.adjustment, review.currency)}</span></div>
                <div><span>目前合計</span><strong>{receiptAmount(balance.combined, review.currency)}</strong></div>
                <div><span>單據實付總額</span><span>{receiptAmount(balance.total, review.currency)}</span></div>
                <div className={balance.delta ? "hl-error" : "hl-receipt-status"}><strong>{balance.delta === 0 ? "金額已對上" : balance.delta > 0 ? "目前多算" : "目前少算"}</strong><strong>{receiptAmount(Math.abs(balance.delta), review.currency)}</strong></div>
                {balance.delta !== 0 && <p>請檢查漏掉的商品折扣、重複品項或單據總額；系統不會自動補造差額。</p>}
              </> : <p>請補齊有效的品項金額、商品折扣及單據總額後計算差額。</p>}
              {blockers.length > 0 && <><strong>儲存前還需要</strong><ul>{blockers.map(message => <li key={message}>{message}</li>)}</ul></>}
            </section>
            <label className="hl-receipt-confirm">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
              />
              我已核對內容、幣別、分類、實付分配及台幣金額
            </label>
            <button
              className="hl-primary"
              disabled={!checked || !!validation || !converted || !calculation}
              onClick={() => void save()}
            >
              核對完成，新增 {review.items.length} 筆支出
            </button>
          </fieldset>
        )}
      </div>
      {picker !== null &&
        (!subParent ? (
          <div className="hl-sheet-overlay">
            <button
              className="hl-sheet-backdrop"
              aria-label="關閉品項分類"
              onClick={closePicker}
            />
            <section
              ref={pickerRef}
              className="hl-bottom-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="選擇品項分類"
              onKeyDown={(e) => {
                if (e.key === "Escape") closePicker();
                if (e.key === "Tab") {
                  const all = Array.from(
                      pickerRef.current?.querySelectorAll<HTMLButtonElement>(
                        "button",
                      ) || [],
                    ),
                    first = all[0],
                    last = all.at(-1);
                  if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last?.focus();
                  } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first?.focus();
                  }
                }
              }}
            >
              <header className="hl-sheet-heading">
                <h3>選擇品項分類</h3>
                <button
                  className="hl-back"
                  aria-label="關閉品項分類選擇"
                  onClick={closePicker}
                >
                  <X />
                </button>
              </header>
              <div className="hl-sheet-list hl-category-grid">
                {catalog
                  .filter(
                    (c) => !c.archived && !isIncomeCategory(c.id, catalog),
                  )
                  .map((c) => (
                    <button
                      key={c.id}
                      className="hl-category"
                      aria-pressed={review?.items[picker]?.category === c.id}
                      onClick={() => setParent(c.id)}
                    >
                      <CategoryGlyph id={c.id} />
                      {c.name}
                    </button>
                  ))}
              </div>
            </section>
          </div>
        ) : (
          <SubcategorySheet
            category={subParent}
            selected={
              review?.items[picker]?.category === subParent.id
                ? review.items[picker].subcategory
                : ""
            }
            onClose={() => setParent(null)}
            onSelect={(name) => {
              item(picker, { category: subParent.id, subcategory: name });
              closePicker();
            }}
          />
        ))}
    </>
  );
}
