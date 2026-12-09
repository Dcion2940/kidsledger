#!/usr/bin/env python3
"""Prepare a private, offline household-ledger import; never accesses the network."""
import argparse
import hashlib
import html
import json
from pathlib import Path
import sqlite3

TABLES = [
    "household_ledger_state", "household_ledger_fx_quotes",
    "household_ledger_operations", "household_ledger_entries",
    "household_ledger_categories", "household_ledger_receipts",
    "household_ledger_ai_usage", "household_ledger_item_choices",
]
MIGRATIONS = [
    "0021_create_household_ledger.sql", "0022_create_household_categories.sql",
    "0023_create_household_receipts.sql", "0024_create_household_item_choices.sql",
]


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"),
                      default=lambda b: {"bytes": bytes(b).hex()})


def digest_rows(rows):
    return hashlib.sha256(canonical(sorted(rows, key=canonical)).encode()).hexdigest()


def identifier(name):
    return '"' + name.replace('"', '""') + '"'


def rows(db, table):
    return [dict(row) for row in db.execute("SELECT * FROM " + identifier(table))]


def table_names(db):
    return [r[0] for r in db.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")]


def select_records(source, policy):
    source_household, target_household = policy["source_household"], policy["target_household"]
    if not source_household or not target_household or source_household == target_household:
        raise ValueError("Explicit different source and target household IDs are required")
    original = {t: rows(source, t) for t in TABLES}
    for table, records in original.items():
        if table != "household_ledger_fx_quotes" and any(r["household_id"] != source_household for r in records):
            raise ValueError("Unexpected household in " + table)
    entries = original["household_ledger_entries"]
    by_id = {e["id"]: e for e in entries}
    exclusions = policy["excluded_entries"]
    excluded_ids = {e["id"] for e in exclusions}
    if len(excluded_ids) != len(exclusions):
        raise ValueError("Duplicate exclusion IDs")
    for expected in exclusions:
        actual = by_id.get(expected["id"])
        if actual is None or any(actual.get(k) != v for k, v in expected.items()):
            raise ValueError("Excluded test entry changed or is missing: " + expected["id"])
    excluded_batches = {by_id[e]["batch_id"] for e in excluded_ids}
    if any(e["batch_id"] in excluded_batches and e["id"] not in excluded_ids for e in entries):
        raise ValueError("Cannot split a receipt batch between retained and excluded entries")
    kept = [e for e in entries if e["id"] not in excluded_ids]
    kept_ids = {e["id"] for e in kept}
    selected = {t: list(records) for t, records in original.items()}
    selected["household_ledger_entries"] = kept
    selected["household_ledger_receipts"] = [r for r in original["household_ledger_receipts"] if r["batch_id"] not in excluded_batches]
    selected["household_ledger_operations"] = [r for r in original["household_ledger_operations"] if r["operation_key"] not in excluded_batches]
    for op in selected["household_ledger_operations"]:
        if excluded_ids.intersection(json.loads(op["entry_ids"])):
            raise ValueError("Retained operation refers to an excluded entry")
    # Keep deleted-entry operation tombstones: do not resurrect deleted records or reset replay protection.
    selected["household_ledger_item_choices"] = [r for r in original["household_ledger_item_choices"] if r["entry_id"] in kept_ids]
    quote_ids = {json.loads(e["fx_json"])["id"] for e in kept if e["original_currency"] != "TWD"}
    for receipt in selected["household_ledger_receipts"]:
        quote_id = json.loads(receipt["snapshot_json"]).get("quoteId")
        if quote_id:
            quote_ids.add(quote_id)
    selected["household_ledger_fx_quotes"] = [r for r in original["household_ledger_fx_quotes"] if r["id"] in quote_ids]
    if quote_ids != {r["id"] for r in selected["household_ledger_fx_quotes"]}:
        raise ValueError("Missing referenced FX quote")
    # Preserve actual AI attempts, including testing cost, rather than silently reset today's limit.
    for records in selected.values():
        for record in records:
            if "household_id" in record:
                record["household_id"] = target_household
    return selected, [by_id[e] for e in sorted(excluded_ids)]


def prepare(source_path, baseline_path, policy, output):
    source_path, baseline_path, output = Path(source_path), Path(baseline_path), Path(output)
    if source_path.resolve() == baseline_path.resolve():
        raise ValueError("Source and production baseline must differ")
    if output.exists():
        raise ValueError("Output already exists; refusing overwrite")
    source = sqlite3.connect(source_path.resolve().as_uri() + "?mode=ro", uri=True)
    baseline = sqlite3.connect(baseline_path.resolve().as_uri() + "?mode=ro", uri=True)
    source.row_factory = baseline.row_factory = sqlite3.Row
    try:
        legacy_tables = table_names(baseline)
        if any(t.startswith("household_ledger_") for t in legacy_tables):
            raise ValueError("Production baseline already has household tables")
        if baseline.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
            raise ValueError("Invalid production baseline")
        if source.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
            raise ValueError("Invalid source snapshot")
        original_legacy = {t: digest_rows(rows(baseline, t)) for t in legacy_tables}
        source_digests = {t: digest_rows(rows(source, t)) for t in TABLES}
        selected, excluded = select_records(source, policy)
        output.mkdir(mode=0o700, parents=True)
        repo = Path(__file__).resolve().parent.parent
        migration_files = [repo / "migrations" / name for name in MIGRATIONS]
        schema_sql = "\n".join(p.read_text() for p in migration_files)
        statements = []
        for table, records in selected.items():
            for record in records:
                columns = list(record)
                values = [source.execute("SELECT quote(?)", (record[c],)).fetchone()[0] for c in columns]
                statements.append("INSERT INTO " + identifier(table) + " (" + ",".join(map(identifier, columns)) + ") VALUES (" + ",".join(values) + ");")
        data_sql = "\n".join(statements) + "\n"
        for filename, content in [("schema.sql", schema_sql), ("data.sql", data_sql)]:
            path = output / filename
            path.write_text(content)
            path.chmod(0o600)
        candidate_path = output / "production-candidate.sqlite"
        candidate = sqlite3.connect(candidate_path)
        candidate_path.chmod(0o600)
        candidate.row_factory = sqlite3.Row
        try:
            baseline.backup(candidate)
            # This transaction is a local SQLite rehearsal, not a claim about remote REST import atomicity.
            candidate.executescript("BEGIN;\n" + schema_sql + "\n" + data_sql + "\nCOMMIT;")
            if candidate.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise ValueError("Invalid candidate database")
            after_legacy = {t: digest_rows(rows(candidate, t)) for t in legacy_tables}
            if original_legacy != after_legacy:
                raise ValueError("Legacy data changed")
            for table, records in selected.items():
                if digest_rows(records) != digest_rows(rows(candidate, table)):
                    raise ValueError("Imported data mismatch: " + table)
            kept = selected["household_ledger_entries"]
            if {e["id"] for e in excluded}.intersection(e["id"] for e in kept):
                raise ValueError("Excluded entry unexpectedly retained")
            manifest = {
                "source_household": policy["source_household"], "target_household": policy["target_household"],
                "source_tables_sha256": source_digests, "legacy_tables_sha256": original_legacy,
                "target_tables_sha256": {t: digest_rows(records) for t, records in selected.items()},
                "counts": {t: len(records) for t, records in selected.items()},
                "retained_entries": len(kept), "excluded_synthetic_entries": len(excluded),
                "retained_twd_cents": sum(e["twd_cents"] for e in kept),
                "excluded_twd_cents": sum(e["twd_cents"] for e in excluded),
                "retained_dates": sorted({e["date"] for e in kept}),
                "retained_ids": sorted(e["id"] for e in kept), "excluded_ids": sorted(e["id"] for e in excluded),
                "same_day_usage_preserved": True, "legacy_data_unchanged": True,
                "all_selected_fields_preserved_except_household_id": True, "local_integrity": "ok",
                "migrations": {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in migration_files},
                "sql_sha256": {name: hashlib.sha256((output / name).read_bytes()).hexdigest() for name in ["schema.sql", "data.sql"]},
                "remote_mutations": False,
            }
            review = {"retained": kept, "excluded_synthetic": excluded}
            for filename, value in [("manifest-private.json", manifest), ("review-private.json", review)]:
                path = output / filename
                path.write_text(json.dumps(value, ensure_ascii=False, indent=2))
                path.chmod(0o600)
            catalog_names = {}
            for catalog_row in selected["household_ledger_categories"]:
                catalog = json.loads(catalog_row["catalog_json"])
                categories = catalog if isinstance(catalog, list) else catalog.get("categories", [])
                catalog_names.update({c["id"]: c["name"] for c in categories})
            def review_table(records):
                return '<table><tr><th>日期</th><th>分類／小類</th><th>備註</th><th>台幣</th></tr>' + ''.join(
                    '<tr><td>' + html.escape(e["date"]) + '</td><td>' + html.escape(catalog_names.get(e["category"], e["category"]) + '／' + e["subcategory"]) + '</td><td>' + html.escape(e["memo"]) + '</td><td>$ ' + format(e["twd_cents"] / 100, ',.2f') + '</td></tr>'
                    for e in sorted(records, key=lambda r: (r["date"], r["id"]))) + '</table>'
            page = '<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>家庭帳本搬移核對</title><style>body{font:16px system-ui;margin:24px;color:#26342b}table{border-collapse:collapse;width:100%;margin:18px 0}td,th{padding:10px;border-bottom:1px solid #ddd;text-align:left}td:last-child{white-space:nowrap}h2{margin-top:32px}</style><h1>家庭帳本搬移核對</h1><p>僅為本機演練，尚未寫入正式站。完整備份與原始測試站保留。</p><h2>保留 ' + str(len(kept)) + ' 筆，$ ' + format(manifest["retained_twd_cents"] / 100, ',.2f') + '</h2>' + review_table(kept) + '<h2>不搬入：已知合成測試帳 ' + str(len(excluded)) + ' 筆，$ ' + format(manifest["excluded_twd_cents"] / 100, ',.2f') + '</h2>' + review_table(excluded) + '</html>'
            path = output / "review.html"
            path.write_text(page)
            path.chmod(0o600)
            return manifest
        finally:
            candidate.close()
    finally:
        source.close()
        baseline.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True)
    parser.add_argument("--baseline", required=True)
    parser.add_argument("--policy", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    result = prepare(args.source, args.baseline, json.loads(Path(args.policy).read_text()), args.output)
    print(json.dumps({"retained_entries": result["retained_entries"], "excluded_synthetic_entries": result["excluded_synthetic_entries"], "counts": result["counts"], "legacy_data_unchanged": result["legacy_data_unchanged"], "local_integrity": result["local_integrity"], "remote_mutations": False}))
