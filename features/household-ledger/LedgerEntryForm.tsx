import { Camera, Mic, Settings } from "lucide-react";
import { CategoryGlyph } from "./categoryIcons";
import type { LedgerEntryFormProps } from "./presentationTypes";

export default function LedgerEntryForm({
  header,
  draft,
  categories,
  categoryName,
  isIncomeCategory,
  quote,
  busy,
  quoteBusy,
  converted,
  entryError,
  onTypeChange,
  onCategorySelect,
  onOpenSubcategory,
  onManageCategories,
  onCapture,
  onDateChange,
  onMemoChange,
  onCurrencyChange,
  onOriginalAmountChange,
  onQuote,
  onKey,
  onSave,
}: LedgerEntryFormProps) {
  return (
    <>
      {header}
      <fieldset disabled={busy} className="hl-fieldset">
        <div className="hl-entry-fields">
          {!draft.id && (
            <div className="hl-two">
              <button className="hl-ghost" onClick={() => onCapture("image")}>
                <Camera size={16} /> 拍照／截圖記帳
              </button>
              <button className="hl-ghost" onClick={() => onCapture("voice")}>
                <Mic size={16} /> 語音記帳
              </button>
            </div>
          )}
          <div className="hl-chip-row">
            {(["EXPENSE", "INCOME"] as const).map((v) => (
              <button
                key={v}
                className="hl-chip"
                aria-pressed={draft.type === v}
                onClick={() => onTypeChange(v)}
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
                  onClick={() => onCategorySelect(c.id)}
                >
                  <CategoryGlyph id={c.id} />
                  {c.name}
                </button>
              );
            })}
          <button
            className="hl-category hl-runtime-category"
            onClick={onManageCategories}
          >
            <span className="hl-icon">
              <Settings />
            </span>
            設定
          </button>
        </div>
        <button
          className="hl-selected-category hl-selection-button"
          onClick={onOpenSubcategory}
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
              onChange={(e) => onDateChange(e.target.value)}
            />
          </label>
          <label>
            備註
            <input
              value={draft.memo}
              maxLength={200}
              onChange={(e) => onMemoChange(e.target.value)}
            />
          </label>
          <label>
            原幣幣別
            <input
              value={draft.originalCurrency}
              maxLength={3}
              placeholder="TWD / USD / JPY / RMB"
              onChange={(e) => onCurrencyChange(e.target.value)}
            />
          </label>
          {draft.originalCurrency !== "TWD" && (
            <>
              <label>
                原幣金額
                <input
                  value={draft.originalAmount}
                  inputMode="decimal"
                  onChange={(e) => onOriginalAmountChange(e.target.value)}
                />
              </label>
              <button
                className="hl-ghost"
                disabled={quoteBusy}
                onClick={() => void onQuote()}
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
                onClick={() => onKey(k)}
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
              onClick={() => void onSave()}
            >
              儲存
            </button>
          </div>
        )}
      </fieldset>
    </>
  );
}
