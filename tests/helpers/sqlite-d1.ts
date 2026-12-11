import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
export class SqliteD1 {
  db: DatabaseSync;
  constructor(path = ":memory:", initialize = true) {
    this.db = new DatabaseSync(path);
    if (initialize) {
      this.db.exec(
        readFileSync("migrations/0021_create_household_ledger.sql", "utf8"),
      );
      this.db.exec(
        readFileSync("migrations/0022_create_household_categories.sql", "utf8"),
      );
      this.db.exec(
        readFileSync("migrations/0023_create_household_receipts.sql", "utf8"),
      );
      this.db.exec(
        readFileSync("migrations/0024_create_household_item_choices.sql", "utf8"),
      );
      this.db.exec(readFileSync("migrations/0025_create_website_sessions.sql","utf8"));
    }
  }
  prepare(sql: string) {
    const owner = this;
    return {
      sql,
      values: [] as any[],
      bind(...values: any[]) {
        this.values = values;
        return this;
      },
      async first() {
        return owner.db.prepare(sql).get(...this.values) || null;
      },
      async all() {
        return {
          results: owner.db.prepare(sql).all(...this.values),
          success: true,
          meta: { changes: 0 },
        };
      },
      async run() {
        const r = owner.db.prepare(sql).run(...this.values);
        return {
          results: [],
          success: true,
          meta: { changes: Number(r.changes) },
        };
      },
      execute() {
        const s = owner.db.prepare(sql);
        if (s.columns().length)
          return {
            results: s.all(...this.values),
            success: true,
            meta: { changes: 0 },
          };
        const r = s.run(...this.values);
        return {
          results: [],
          success: true,
          meta: { changes: Number(r.changes) },
        };
      },
    };
  }
  async batch(statements: any[]) {
    this.db.exec("BEGIN");
    try {
      const results = statements.map((s) => s.execute());
      this.db.exec("COMMIT");
      return results;
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
}
