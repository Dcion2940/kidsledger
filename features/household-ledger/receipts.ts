import type { EntryInput, LedgerCategory } from "./types";
import { isIncomeCategory, activeSubs } from "./types";
import {
  currencyDigits,
  normalizeCurrency,
  parseOriginal,
  originalText,
  validDate,
} from "./domain";
export interface ReceiptItem {
  name: string;
  quantity: string;
  amount: string;
  /** Positive item-specific discount; omitted in older saved reviews. */
  discount?: string;
  classificationSource?: "memory" | "automatic";
  category: string;
  subcategory: string;
}
export interface ReceiptAdjustment {
  label: string;
  amount: string;
}
export interface ReceiptReview {
  /** Absent in legacy image snapshots. Voice uses a per-draft fingerprint, not an image digest. */
  source?: "image" | "voice";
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
  currencyDefaulted?: boolean;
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
  if (review && typeof review === "object") review = { ...review, currency: normalizeCurrency(review.currency) };
  if (!review || typeof review !== "object" || !validDate(review.date))
    throw new Error("請核對消費日期");
  if (
    (review.source !== undefined && review.source !== "image" && review.source !== "voice") ||
    typeof review.merchant !== "string" ||
    review.merchant.length > 60 ||
    typeof review.imageHash !== "string" ||
    !/^[a-f0-9]{64}$/.test(review.imageHash)
  )
    throw new Error("記帳來源資料無效，請重新辨識");
  if (
    !Array.isArray(review.items) ||
    !review.items.length ||
    review.items.length > 100 ||
    !Array.isArray(review.adjustments) ||
    review.adjustments.length > 20
  )
    throw new Error("每張單據需有 1–100 個品項，最多 20 筆調整");
  for (const item of review.items) {
    if (!item || typeof item.name !== "string" || !item.name.trim() || item.name.length > 80 || typeof item.quantity !== "string" || item.quantity.length > 30)
      throw new Error("請核對品項名稱與數量（品項金額已包含數量，不會再乘一次）");
    const parent = catalog.find((c) => c.id === item.category);
    if (!parent || parent.archived || isIncomeCategory(parent.id, catalog) || typeof item.subcategory !== "string" || (item.subcategory && !activeSubs(parent).includes(item.subcategory)))
      throw new Error("請為每個品項選擇有效的支出分類");
  }
  const { total, bases, subtotal, adjustment, delta } = receiptMoney(review);
  if (delta !== 0)
    throw new Error("品項實付加整單調整必須等於單據總額，請核對差額");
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

// Reconcile money independently of names/categories so an incomplete form still shows its gap.
export function receiptItemAmount(item: ReceiptItem, currency: string) {
  if (item.discount !== undefined && typeof item.discount !== "string") throw new Error("商品折扣格式無效");
  const gross = parseOriginal(item.amount, currency);
  const discount = item.discount?.trim() ? signedMinor(item.discount, currency) : 0;
  if (discount < 0) throw new Error("商品折扣請填 0 或正數，例如 40");
  const net = gross - discount;
  if (net <= 0) throw new Error("商品折扣後實付須大於 0，請合併或移除零元品項");
  return { gross, discount, net };
}
export function receiptMoney(review: ReceiptReview) {
  const total = parseOriginal(review.total, review.currency);
  const bases = review.items.map((item) => receiptItemAmount(item, review.currency).net);
  const subtotal = bases.reduce((a, b) => a + b, 0);
  const adjustment = review.adjustments.reduce((sum, a) => {
    if (!a || typeof a.label !== "string" || a.label.length > 60 || typeof a.amount !== "string") throw new Error("請核對整單調整金額");
    // An unused adjustment row never blocks the receipt.
    return sum + (a.amount.trim() ? signedMinor(normalizeAdjustmentAmount(a.label,a.amount), review.currency) : 0);
  }, 0);
  if (![subtotal, adjustment, subtotal + adjustment].every(Number.isSafeInteger)) throw new Error("單據合計金額過大");
  return { total, bases, subtotal, adjustment, combined: subtotal + adjustment, delta: subtotal + adjustment - total };
}

// Only high-confidence product words and currently active category names; never resurrect archived settings.
export function suggestReceiptCategory(name: string, catalog: LedgerCategory[]) {
  const rules: [RegExp, string, string][] = [
    [/咖啡|coffee|espresso|latte/i, "food", "咖啡"],
    [/肉乾|餅乾|洋芋片|巧克力|糖果|零食|cookie|chips|chocolate/i, "food", "零食"],
    [/蘋果|香蕉|柳橙|葡萄|奇異果|草莓|西瓜|apple|banana|orange|grape/i, "food", "水果"],
    [/鮮乳|牛奶|豆腐|花椰菜|西洋芹|蔬菜|雞蛋|蝦仁|豬肉|雞肉|牛肉|鮮魚|milk|broccoli|tofu|shrimp/i, "food", "食材"],
    [/衛生紙|紙巾|洗衣精|洗碗精|垃圾袋|tissue|toilet paper|detergent/i, "shopping", "日常"],
  ];
  for (const [pattern, id, subcategory] of rules) {
    const parent = catalog.find(c => c.id === id && !c.archived && !isIncomeCategory(c.id, catalog));
    if (pattern.test(name) && parent && activeSubs(parent).includes(subcategory)) return { category: id, subcategory };
  }
  return null;
}

/** User policy: absent currency (including an unqualified $) defaults to TWD. */
export function receiptCurrency(value: unknown) {
  const code = normalizeCurrency(value);
  if (!code || code === "$") return { currency: "TWD", currencyDefaulted: true };
  if (["NT$", "NTD", "台幣", "新台幣"].includes(code)) return { currency: "TWD", currencyDefaulted: false };
  return { currency: /^[A-Z]{3}$/.test(code) ? code : "", currencyDefaulted: false };
}
/** A named reduction is always deducted; never invent an amount from the reconciliation gap. */
export function normalizeAdjustmentAmount(label: string, value: string) {
  const text = value.trim();
  const reduction = /折讓|折让|折扣|折價|折价|優惠|优惠|減免|减免|滿減|满减|\b(discount|coupon|rebate|savings?)\b/i.test(label);
  const reversal = /取消|撤銷|撤销|沖回|冲回|補回|补回|\b(reversal|reversed|cancelled|canceled)\b/i.test(label);
  if (reduction && !reversal && /^-?\d+(?:\.\d+)?$/.test(text)) {
    const absolute = text.replace(/^-/, "");
    return /^0+(?:\.0+)?$/.test(absolute) ? "0" : "-" + absolute;
  }
  return value;
}
