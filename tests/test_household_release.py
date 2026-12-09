import importlib.util
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("household_release", ROOT / "scripts/prepare-household-release.py")
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)


class ReleasePreparationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.source = self.root / "source.sqlite"
        self.baseline = self.root / "production.sqlite"
        db = sqlite3.connect(self.source)
        for migration in release.MIGRATIONS:
            db.executescript((ROOT / "migrations" / migration).read_text())
        db.execute("INSERT INTO household_ledger_state VALUES ('staging-family',4)")
        db.execute("INSERT INTO household_ledger_categories VALUES ('staging-family','{}',2,'token','alice@example.test','2026-12-09')")
        db.execute("INSERT INTO household_ledger_ai_usage VALUES ('staging-family','alice@example.test','2026-12-09',3)")
        for key in ["real-quote", "qa-quote"]:
            db.execute("INSERT INTO household_ledger_fx_quotes VALUES (?,?,?,?,?,?,?,?)", (key, "JPY", "2026-12-07", ".2", "2026-12-07", "2026-12-09", "fixture", "{}"))
        for key, batch, currency, quote in [
            ("r1", "real-batch", "TWD", "TWD"), ("r2", "real-batch", "TWD", "TWD"),
            ("f1", "foreign-batch", "JPY", "real-quote"), ("q1", "qa-batch", "JPY", "qa-quote"),
        ]:
            memo = "O'Reilly; <script>alert(1)</script>" if currency == "TWD" else key
            fx = json.dumps({"id": quote, "currency": currency, "rate": "1" if currency == "TWD" else ".2"})
            db.execute("INSERT INTO household_ledger_entries VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", (key, "staging-family", "2026-12-07", "EXPENSE", "food", "食材", memo, currency, 100, 100 if currency == "TWD" else 2000, fx, batch, 3, "alice@example.test", "bob@example.test", "created", "updated"))
            db.execute("INSERT INTO household_ledger_item_choices VALUES (?,?,?,?,?,?)", ("staging-family", key, key, "food", "食材", "2026-12-09"))
        for batch, ids in [("real-batch", ["r1", "r2"]), ("foreign-batch", ["f1"]), ("qa-batch", ["q1"]), ("deleted-batch", ["already-deleted"])]:
            db.execute("INSERT INTO household_ledger_operations VALUES (?,?,?,?,?)", ("staging-family", batch, "payload-hash", json.dumps(ids), "2026-12-09"))
        for batch, quote in [("real-batch", None), ("qa-batch", "qa-quote")]:
            db.execute("INSERT INTO household_ledger_receipts VALUES (?,?,?,?,?,?)", ("staging-family", batch, batch + "-image", json.dumps({"quoteId": quote}), "alice@example.test", "2026-12-09"))
        db.commit()
        db.close()
        db = sqlite3.connect(self.baseline)
        db.execute("CREATE TABLE transactions (id TEXT PRIMARY KEY, value TEXT)")
        db.execute("INSERT INTO transactions VALUES ('legacy','must remain exactly')")
        db.commit()
        db.close()
        self.policy = {"source_household": "staging-family", "target_household": "family", "excluded_entries": [{"id": "q1", "memo": "q1", "original_currency": "JPY", "twd_cents": 2000}]}

    def tearDown(self):
        self.temp.cleanup()

    def prepare(self):
        return release.prepare(self.source, self.baseline, self.policy, self.root / "output")

    def mutate_source(self, sql):
        with sqlite3.connect(self.source) as db:
            db.execute(sql)

    def test_preserves_duplicate_lines_fx_audit_tombstones_and_legacy(self):
        source_bytes, prod_bytes = self.source.read_bytes(), self.baseline.read_bytes()
        result = self.prepare()
        self.assertEqual(result["retained_entries"], 3)
        self.assertEqual(result["retained_twd_cents"], 2200)
        self.assertTrue(result["legacy_data_unchanged"])
        self.assertFalse(result["remote_mutations"])
        self.assertEqual(self.source.read_bytes(), source_bytes)
        self.assertEqual(self.baseline.read_bytes(), prod_bytes)
        with sqlite3.connect(self.root / "output/production-candidate.sqlite") as db:
            self.assertEqual(db.execute("SELECT count(*) FROM household_ledger_entries WHERE id IN ('r1','r2')").fetchone()[0], 2)
            self.assertEqual(db.execute("SELECT id FROM household_ledger_fx_quotes").fetchall(), [("real-quote",)])
            self.assertEqual(db.execute("SELECT household_id,created_by,updated_by,version FROM household_ledger_entries WHERE id='r1'").fetchone(), ("family", "alice@example.test", "bob@example.test", 3))
            self.assertEqual(db.execute("SELECT count(*) FROM household_ledger_operations WHERE operation_key='deleted-batch'").fetchone()[0], 1)
            self.assertEqual(db.execute("SELECT count(*) FROM household_ledger_entries WHERE id='already-deleted'").fetchone()[0], 0)
            self.assertEqual(db.execute("SELECT attempts FROM household_ledger_ai_usage").fetchone()[0], 3)
            self.assertEqual(db.execute("SELECT * FROM transactions").fetchall(), [("legacy", "must remain exactly")])
        page = (self.root / "output/review.html").read_text()
        self.assertIn("&lt;script&gt;", page)
        self.assertNotIn("<script>alert", page)

    def test_changed_exclusion_is_rejected(self):
        self.mutate_source("UPDATE household_ledger_entries SET twd_cents=123 WHERE id='q1'")
        with self.assertRaisesRegex(ValueError, "changed or is missing"):
            self.prepare()

    def test_mixed_real_and_excluded_receipt_is_rejected(self):
        self.mutate_source("UPDATE household_ledger_entries SET batch_id='real-batch' WHERE id='q1'")
        with self.assertRaisesRegex(ValueError, "split a receipt batch"):
            self.prepare()

    def test_missing_foreign_quote_is_rejected(self):
        self.mutate_source("DELETE FROM household_ledger_fx_quotes WHERE id='real-quote'")
        with self.assertRaisesRegex(ValueError, "Missing referenced FX quote"):
            self.prepare()

    def test_other_household_is_rejected(self):
        self.mutate_source("UPDATE household_ledger_entries SET household_id='other-family' WHERE id='r1'")
        with self.assertRaisesRegex(ValueError, "Unexpected household"):
            self.prepare()

    def test_nonempty_household_baseline_is_rejected(self):
        with sqlite3.connect(self.baseline) as db:
            db.execute("CREATE TABLE household_ledger_state (household_id TEXT)")
        with self.assertRaisesRegex(ValueError, "already has household tables"):
            self.prepare()

    def test_output_is_never_overwritten(self):
        self.prepare()
        with self.assertRaisesRegex(ValueError, "refusing overwrite"):
            self.prepare()


if __name__ == "__main__":
    unittest.main()
