export type LedgerKind = "EXPENSE" | "INCOME";
export interface FxQuote {
  id: string;
  currency: string;
  requestedDate: string;
  rate: string;
  rateDate: string;
  retrievedAt: string;
  source: string;
}
export interface EntryInput {
  date: string;
  type: LedgerKind;
  category: string;
  subcategory: string;
  memo: string;
  originalCurrency: string;
  originalAmount: string;
  quoteId?: string;
}
export interface LedgerEntry extends EntryInput {
  id: string;
  originalMinor: number;
  twdCents: number;
  fx: FxQuote;
  version: number;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  batchId: string;
}
export interface LedgerCategory {
  id: string;
  name: string;
  subs: string[];
}
export const categories: LedgerCategory[] = [
  {
    id: "food",
    name: "餐飲",
    subs: ["早餐", "午餐", "晚餐", "飲料", "咖啡", "水果"],
  },
  {
    id: "shopping",
    name: "購物",
    subs: ["服飾", "廚房用品", "電器", "衛生用品", "家具"],
  },
  {
    id: "transport",
    name: "交通",
    subs: ["大眾運輸", "計程車", "停車", "油資", "機票"],
  },
  { id: "housing", name: "住家", subs: ["房租", "水電", "管理費", "維修"] },
  { id: "daily", name: "日常", subs: ["日用品", "清潔", "其他"] },
  { id: "learning", name: "學習", subs: ["學費", "書籍", "才藝"] },
  { id: "social", name: "人情", subs: ["禮物", "紅包", "請客"] },
  { id: "fun", name: "娛樂", subs: ["電影", "遊戲", "活動"] },
  { id: "beauty", name: "美妝", subs: ["保養", "美髮"] },
  { id: "travel", name: "旅遊", subs: ["住宿", "行程"] },
  { id: "health", name: "醫療", subs: ["就診", "藥品", "保健"] },
  { id: "subscription", name: "會員通訊", subs: ["手機", "網路", "訂閱"] },
  { id: "baby", name: "孩子", subs: ["用品", "玩具"] },
  { id: "salary", name: "薪資", subs: [] },
  { id: "bonus", name: "獎金", subs: [] },
  { id: "other-income", name: "其他收入", subs: [] },
];
export const categoryName = (id: string) =>
  categories.find((c) => c.id === id)?.name || id;
export const isIncomeCategory = (id: string) =>
  ["salary", "bonus", "other-income"].includes(id);
