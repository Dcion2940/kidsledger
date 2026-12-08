import { hydrateSubcategoryIcons } from "../../../features/household-ledger/subcategoryIcons";
import {
  CategoryCatalog,
  categories,
} from "../../../features/household-ledger/types";
export async function readCatalog(
  db: D1Database,
  household: string,
): Promise<CategoryCatalog> {
  const stored = await db
    .prepare(
      "SELECT catalog_json,version FROM household_ledger_categories WHERE household_id=?",
    )
    .bind(household)
    .first<{ catalog_json: string; version: number }>();
  if (stored)
    return {
      version: stored.version,
      categories: JSON.parse(stored.catalog_json).map(hydrateSubcategoryIcons),
    };
  const initial = structuredClone(categories);
  // Earlier builds stored custom names only on entries. Retain them as inactive
  // history instead of reintroducing meal-time defaults to new entry choices.
  const legacy = await db
    .prepare(
      "SELECT DISTINCT category,subcategory FROM household_ledger_entries WHERE household_id=? AND subcategory<>''",
    )
    .bind(household)
    .all<{ category: string; subcategory: string }>();
  for (const row of legacy.results) {
    const parent = initial.find((c) => c.id === row.category);
    if (parent && !parent.subs.includes(row.subcategory)) {
      parent.subs.push(row.subcategory);
      (parent.archivedSubs ??= []).push(row.subcategory);
    }
  }
  return { version: 0, categories: initial.map(hydrateSubcategoryIcons) };
}
