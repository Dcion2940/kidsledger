import type { EntryInput, LedgerCategory } from "./types";
import { isIncomeCategory, activeSubs } from "./types";
import {
  currencyDigits,
  parseOriginal,
  originalText,
  validDate,
} from "./domain";
export interface ReceiptItem {
  name: string;
  quantity: string;
  amount: string;
  category: string;
  subcategory: string;
}
export interface ReceiptAdjustment {
  label: string;
  amount: string;
}
export interface ReceiptReview {
  merchant: string;
  date: string;
  currency: string;
  total: string;
  items: ReceiptItem[];
  adjustments: ReceiptAdjustment[];
  imageHash: string;
}
export interface ReceiptAnalysis {
  draft: ReceiptReview;
  warnings: string[];
  simulated?: boolean;
}
export function signedMinor(value: string, currency: string): number {
  if (
    typeof value !== "string" ||
    value.length > 24 ||
    !new RegExp(
      "^-?\\d+" +
        (currencyDigits(currency)
          ? "(?:\\.\\d{1," + currencyDigits(currency) + "})?"
          : "") +
        "$",
    ).test(value)
  )
    throw new Error("調整金額格式無效，折扣請填負數");
  const negative = value.startsWith("-");
  const abs = negative ? value.slice(1) : value;
  return /^0+(?:\.0+)?$/.test(abs)
    ? 0
    : parseOriginal(abs, currency) * (negative ? -1 : 1);
}
// Largest remainder, with stable original order for ties. No floating point money.
export function allocateReceipt(amounts: number[], total: number): number[] {
  if (
    !amounts.length ||
    !Number.isSafeInteger(total) ||
    total <= 0 ||
    amounts.some((n) => !Number.isSafeInteger(n) || n <= 0)
  )
    throw new Error("品項金額與總額須大於 0");
  const sum = amounts.reduce((s, n) => s + BigInt(n), 0n);
  const parts = amounts.map((n, index) => ({
    index,
    value: (BigInt(n) * BigInt(total)) / sum,
    remainder: (BigInt(n) * BigInt(total)) % sum,
  }));
  let left = BigInt(total) - parts.reduce((s, p) => s + p.value, 0n);
  for (const p of [...parts].sort((a, b) =>
    a.remainder === b.remainder
      ? a.index - b.index
      : a.remainder > b.remainder
        ? -1
        : 1,
  )) {
    if (!left) break;
    p.value++;
    left--;
  }
  const result = parts.map((p) => Number(p.value));
  if (result.some((n) => n <= 0))
    throw new Error("分配後有品項低於最小金額，請合併或移除零元品項再核對");
  return result;
}
export function receiptEntries(
  review: ReceiptReview,
  catalog: LedgerCategory[],
  quoteId?: string,
) {
  if (!review || typeof review !== "object" || !validDate(review.date))
    throw new Error("請核對消費日期");
  if (
    typeof review.merchant !== "string" ||
    review.merchant.length > 60 ||
    typeof review.imageHash !== "string" ||
    !/^[a-f0-9]{64}$/.test(review.imageHash)
  )
    throw new Error("單據來源資料無效，請重新選圖");
  if (
    !Array.isArray(review.items) ||
    !review.items.length ||
    review.items.length > 100 ||
    !Array.isArray(review.adjustments) ||
    review.adjustments.length > 20
  )
    throw new Error("每張單據需有 1–100 個品項，最多 20 筆調整");
  const total = parseOriginal(review.total, review.currency);
  const bases = review.items.map((item) => {
    if (
      !item ||
      typeof item.name !== "string" ||
      !item.name.trim() ||
      item.name.length > 80 ||
      typeof item.quantity !== "string" ||
      item.quantity.length > 30
    )
      throw new Error(
        "請核對品項名稱與數量（品項金額已包含數量，不會再乘一次）",
      );
    const parent = catalog.find((c) => c.id === item.category);
    if (
      !parent ||
      parent.archived ||
      isIncomeCategory(parent.id, catalog) ||
      typeof item.subcategory !== "string" ||
      (item.subcategory && !activeSubs(parent).includes(item.subcategory))
    )
      throw new Error("請為每個品項選擇有效的支出分類");
    return parseOriginal(item.amount, review.currency);
  });
  const adjustment = review.adjustments.reduce((sum, a) => {
    if (
      !a ||
      typeof a.label !== "string" ||
      !a.label.trim() ||
      a.label.length > 60
    )
      throw new Error("請核對折扣／稅費／運費名稱");
    return sum + signedMinor(a.amount, review.currency);
  }, 0);
  const subtotal = bases.reduce((s, n) => s + n, 0);
  if (subtotal + adjustment !== total)
    throw new Error(
      "品項原額加折扣／稅費／運費必須等於單據總額，請核對缺漏或重複項目",
    );
  const amounts = allocateReceipt(bases, total);
  const entries: EntryInput[] = review.items.map((item, i) => ({
    date: review.date,
    type: "EXPENSE",
    category: item.category,
    subcategory: item.subcategory,
    memo: [
      review.merchant.trim(),
      item.name.trim(),
      item.quantity.trim() ? "數量 " + item.quantity.trim() : "",
    ]
      .filter(Boolean)
      .join(" · "),
    originalCurrency: review.currency,
    originalAmount: originalText(amounts[i], review.currency),
    quoteId,
  }));
  return { entries, amounts, bases, total, subtotal, adjustment };
}
