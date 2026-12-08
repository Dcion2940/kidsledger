import { buildSync } from "esbuild";
import { mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
if (Number(process.versions.node.split(".")[0]) < 22)
  throw new Error("本機驗收工具需要 Node 22 以上；網站建置仍支援 Node 20。");
mkdirSync("tmp/household-preview", { recursive: true });
const outfile = "tmp/household-preview/server.mjs";
buildSync({
  entryPoints: ["tests/household-preview-server.ts"],
  outfile,
  bundle: true,
  platform: "node",
  format: "esm",
  packages: "external",
});
const result = spawnSync(process.execPath, [outfile], { stdio: "inherit" });
process.exitCode = result.status || 0;
