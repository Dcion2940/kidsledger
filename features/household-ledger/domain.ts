import { LedgerEntry, LedgerKind } from "./types";

export const todayTaipei = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei" }).format(
    new Date(),
  );
export function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const d = new Date(value + "T00:00:00Z");
  return (
    Number.isFinite(d.getTime()) &&
    d.toISOString().slice(0, 10) === value &&
    value >= "1900-01-01" &&
    value <= "2100-12-31"
  );
}
export function shiftDate(value: string, days: number) {
  const d = new Date(value + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
/** Store ISO codes; RMB is the common name for CNY, not a separate rate. */
export function normalizeCurrency(value: unknown): string {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  return code === "RMB" ? "CNY" : code;
}
export function currencyDigits(currency: string) {
  currency = normalizeCurrency(currency);
  if (!/^[A-Z]{3}$/.test(currency))
    throw new Error("請輸入三碼幣別，例如 TWD、USD、JPY");
  return (
    new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).resolvedOptions().maximumFractionDigits ?? 2
  );
}
export function parseOriginal(value: string, currency: string): number {
  const digits = currencyDigits(currency);
  if (
    typeof value !== "string" ||
    value.length > 24 ||
    !new RegExp(
      "^\\d+" + (digits ? "(?:\\.\\d{1," + digits + "})?" : "") + "$",
    ).test(value)
  )
    throw new Error(currency + " 金額最多 " + digits + " 位小數，且須大於 0");
  const [whole, fraction = ""] = value.split(".");
  const result =
    BigInt(whole) * 10n ** BigInt(digits) +
    BigInt(fraction.padEnd(digits, "0") || "0");
  if (result <= 0n || result > 1_000_000_000_000n)
    throw new Error("金額超出範圍，請輸入大於 0 的金額");
  return Number(result);
}
export const originalText = (minor: number, currency: string) =>
  (minor / 10 ** currencyDigits(currency)).toFixed(currencyDigits(currency));
// One original-currency unit = rate TWD. BigInt prevents intermediate float errors.
export function convertToTwd(
  minor: number,
  currency: string,
  rate: string,
): number {
  if (
    !Number.isSafeInteger(minor) ||
    minor <= 0 ||
    !/^\d{1,10}(?:\.\d{1,12})?$/.test(rate)
  )
    throw new Error("匯率或原幣金額無效");
  const [whole, fraction = ""] = rate.split(".");
  const numerator =
    (BigInt(whole) * 10n ** BigInt(fraction.length) + BigInt(fraction || "0")) *
    BigInt(minor) *
    100n;
  if (numerator <= 0n) throw new Error("匯率必須大於 0");
  const denominator = 10n ** BigInt(currencyDigits(currency) + fraction.length);
  const rounded = (numerator + denominator / 2n) / denominator;
  if (rounded <= 0n || rounded > 1_000_000_000_000n)
    throw new Error("換算台幣金額超出範圍或低於 0.01 元");
  return Number(rounded);
}
export const twd = (cents: number, minimumFractionDigits = 0) =>
  "$ " +
  new Intl.NumberFormat("zh-TW", { minimumFractionDigits, maximumFractionDigits: 2 }).format(
    cents / 100,
  );
export const total = (rows: LedgerEntry[], type?: LedgerKind) =>
  rows
    .filter((r) => !type || r.type === type)
    .reduce((s, r) => s + r.twdCents, 0);

export interface TreeCell {
  key: string;
  value: number;
  x: number;
  y: number;
  width: number;
  height: number;
}
export function treemap(
  groups: { key: string; value: number }[],
  x = 0,
  y = 0,
  width = 320,
  height = 180,
): TreeCell[] {
  if (!groups.length) return [];
  if (groups.length === 1) return [{ ...groups[0], x, y, width, height }];
  const all = groups.reduce((s, g) => s + g.value, 0);
  if (all <= 0) return [];
  let split = 1,
    acc = groups[0].value;
  while (
    split < groups.length - 1 &&
    Math.abs(acc + groups[split].value - all / 2) < Math.abs(acc - all / 2)
  ) {
    acc += groups[split].value;
    split++;
  }
  const fraction = acc / all;
  return width >= height
    ? [
        ...treemap(groups.slice(0, split), x, y, width * fraction, height),
        ...treemap(
          groups.slice(split),
          x + width * fraction,
          y,
          width * (1 - fraction),
          height,
        ),
      ]
    : [
        ...treemap(groups.slice(0, split), x, y, width, height * fraction),
        ...treemap(
          groups.slice(split),
          x,
          y + height * fraction,
          width,
          height * (1 - fraction),
        ),
      ];
}
