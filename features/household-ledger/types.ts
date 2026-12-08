import type { SubcategoryIconKey } from "./subcategoryIcons";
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
  kind?: LedgerKind;
  archived?: boolean;
  archivedSubs?: string[];
  subIcons?: Record<string, SubcategoryIconKey>;
}
export interface CategoryCatalog {
  version: number;
  categories: LedgerCategory[];
}
export interface CategoryOperation {
  action:
    | "add"
    | "rename"
    | "archive"
    | "restore"
    | "addSub"
    | "renameSub"
    | "archiveSub"
    | "restoreSub";
  id?: string;
  sub?: string;
  name?: string;
  kind?: LedgerKind;
}
export const categories: LedgerCategory[] = [
  {
    id: "food",
    name: "餐飲",
    subs: ["三餐", "柴米油鹽", "食材", "零食", "飲料", "咖啡", "小吃", "水果"],
  },
  {
    id: "shopping",
    name: "購物",
    subs: [
      "日常",
      "鞋服",
      "數碼",
      "包包",
      "廚房用品",
      "電器",
      "衛生巾",
      "首飾",
      "床品",
      "衛浴",
    ],
  },
  {
    id: "transport",
    name: "交通",
    subs: [
      "公車地鐵",
      "叫車",
      "私家車",
      "共享單車",
      "飛機",
      "巴士",
      "火車",
      "加油",
    ],
  },
  { id: "housing", name: "住宿", subs: ["房租", "物業水電", "維修"] },
  { id: "daily", name: "日常", subs: ["快遞", "理髮"] },
  { id: "learning", name: "學習", subs: ["網課", "書籍", "培訓"] },
  {
    id: "social",
    name: "人情",
    subs: ["送禮", "發紅包", "孝心", "請客", "親密付"],
  },
  {
    id: "fun",
    name: "娛樂",
    subs: ["休閒", "電影", "健身", "約會", "遊戲", "演唱會"],
  },
  { id: "beauty", name: "美妝", subs: ["洗面乳", "化妝品", "面膜"] },
  { id: "travel", name: "旅遊", subs: ["景點門票", "酒店", "團費", "伴手禮"] },
  {
    id: "health",
    name: "醫療",
    subs: ["藥品", "治療", "就診", "住院", "保健"],
  },
  {
    id: "subscription",
    name: "會員／通訊",
    subs: ["影片會員", "書籍會員", "購物會員", "社交會員", "話費", "寬頻"],
  },
  {
    id: "baby",
    name: "寶寶",
    subs: [
      "尿不濕",
      "玩具",
      "奶瓶",
      "奶粉",
      "零食",
      "服裝",
      "醫療",
      "工具",
      "護膚霜",
    ],
  },
  { id: "salary", name: "薪資", subs: [] },
  { id: "bonus", name: "獎金", subs: [] },
  { id: "other-income", name: "其他收入", subs: [] },
];
export const categoryName = (id: string, catalog = categories) =>
  catalog.find((c) => c.id === id)?.name || id;
export const isIncomeCategory = (id: string, catalog = categories) =>
  catalog.find((c) => c.id === id)?.kind === "INCOME" ||
  ["salary", "bonus", "other-income"].includes(id);
export const activeSubs = (category: LedgerCategory) =>
  category.subs.filter((s) => !category.archivedSubs?.includes(s));
