import { activeSubs, isIncomeCategory, type LedgerCategory } from "../../../features/household-ledger/types";
import type { ReceiptReview } from "../../../features/household-ledger/receipts";

// Preserve brand, size, digits and punctuation: similar products are not an exact match.
export const classificationKey = (text: string) => text.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
const learnable = (name: string) => !!classificationKey(name) && classificationKey(name) !== "消費總額";
export function rememberReceipt(db: D1Database, household: string, review: ReceiptReview, ids: string[], now: string) {
  const learned = review.items.flatMap((item, i) => learnable(item.name) ? [[household, ids[i], classificationKey(item.name), item.category, item.subcategory, now]] : []);
  const statements: D1PreparedStatement[] = [];
  for (let i=0; i<learned.length; i+=10) {
    const batch = learned.slice(i,i+10);
    statements.push(db.prepare("INSERT INTO household_ledger_item_choices (household_id,entry_id,item_key,category,subcategory,confirmed_at) VALUES " + batch.map(()=>"(?,?,?,?,?,?)").join(",")).bind(...batch.flat()));
  }
  return statements;
}
export async function recalledChoices(db: D1Database, household: string, names: string[], catalog: LedgerCategory[]) {
  const keys = [...new Set(names.filter(learnable).map(classificationKey))];
  const result = new Map<string, { category: string; subcategory: string }>();
  if (!keys.length) return result;
  const rows: {item_key:string;category:string;subcategory:string}[] = [];
  // Bound each statement below 100 parameters, including the household parameter.
  for (let i=0; i<keys.length; i+=80) {
    const chunk = keys.slice(i,i+80);
    const page = await db.prepare(`SELECT item_key,category,subcategory FROM (
      SELECT item_key,category,subcategory,
      DENSE_RANK() OVER (PARTITION BY item_key ORDER BY confirmed_at DESC) AS recent
      FROM household_ledger_item_choices WHERE household_id=? AND item_key IN (${chunk.map(() => "?").join(",")})
    ) WHERE recent=1`).bind(household,...chunk).all<{item_key:string;category:string;subcategory:string}>();
    rows.push(...page.results);
  }
  for (const key of keys) {
    // Conflicting choices in one confirmed batch require another human check.
    const matches = rows.filter(r => r.item_key === key);
    const unique = new Map(matches.map(r => [JSON.stringify([r.category,r.subcategory]),r]));
    if (unique.size !== 1) continue;
    const choice = [...unique.values()][0];
    const parent = catalog.find(c => c.id === choice.category && !c.archived && !isIncomeCategory(c.id,catalog));
    if (parent && (!choice.subcategory || activeSubs(parent).includes(choice.subcategory)))
      result.set(key,{category:choice.category,subcategory:choice.subcategory});
  }
  return result;
}
