import { buildSync } from "esbuild";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
if (Number(process.versions.node.split(".")[0]) < 22)
  throw new Error("帳本資料庫測試需要 Node 22 以上；網站建置仍支援 Node 20。");
const dir = mkdtempSync(join(tmpdir(), "kidsledger-tests-"));
try {
  const output = join(dir, "tests.mjs");
  buildSync({
    entryPoints: ["tests/household-ledger.test.ts"],
    outfile: output,
    bundle: true,
    platform: "node",
    format: "esm",
    packages: "external",
  });
  const result = spawnSync(process.execPath, ["--test", output], {
    stdio: "inherit",
  });
  process.exitCode = result.status || 0;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
