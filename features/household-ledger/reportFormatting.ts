// Reports use saved TWD cents; the currency label is intentionally omitted.
export const reportAmount = (cents: number) =>
  new Intl.NumberFormat("zh-TW", {maximumFractionDigits: 2}).format(cents / 100);
