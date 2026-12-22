# 從 Git 重跑股票拆分本機驗收

[驗收報告](VERIFICATION.md)記錄的是本機合成測試。此流程不讀正式帳目或登入資料、不啟動網路監聽、不部署。測試用暫存 Git 快照、受攔截的瀏覽器請求、合成帳號及記憶體 SQLite。只有取得依賴的步驟需要套件來源；可用已準備好的本機檔案與 npm 快取重跑。

## 準備

- 使用能讀到 `f7f442c`（原版）、`4ccf664`（只修鎖定）、`7a06fc7`（最終拆分）的 Git checkout。執行下列指令時位在 repo 根目錄。
- 安裝 Node.js 24（含 `node:sqlite`）與 Chrome。腳本預設 macOS 的一般 Chrome 安裝路徑；不同位置請先 `export CHROME_BIN=/absolute/path/to/chrome`。
- Playwright Core 用 1.66.1，Tailwind CDN 瀏覽器版用 3.4.17。下列版本與 SHA-256 是驗收用資產；只從套件來源取回一次並留在本機，不提交第三方檔案。若 SHA 不符，停止並取得相同內容，不以未驗證的最新版替代。

```sh
deps=$(mktemp -d "${TMPDIR:-/tmp}/kidsledger-stock-deps.XXXXXX")
npm install --prefix "$deps/qa" --no-audit --no-fund --save-exact playwright-core@1.66.1
curl --fail --location --silent --show-error \
  https://cdn.tailwindcss.com/3.4.17 -o "$deps/tailwind.js"
printf '%s  %s\n' \
  176e894661aa9cdc9a5cba6c720044cbbf7b8bd80d1c9a142a7c24b1b6c50d15 "$deps/tailwind.js" |
  shasum -a 256 -c -
```

若已有資產，令 `deps` 指向包含 `tailwind.js` 與 `qa/node_modules/playwright-core` 的目錄即可。若專案鎖檔的 npm 依賴都已快取，可在重跑指令前加 `npm_config_offline=true`。腳本用 Git archive 建置，不會帶入 checkout 的私有環境變數檔或快取。

## 重跑最終驗收

```sh
run=$(mktemp -d "${TMPDIR:-/tmp}/kidsledger-stock-replay.XXXXXX")
bash docs/work/investments-extraction/replay-from-git.sh "$run/result" "$deps"
```

輸出目錄必須不存在，避免覆寫證據。腳本從三筆提交建置完整站，另為原版與最終版建置 household-only 版本；接著跑桌面與窄版的 24 組比較，再以兩版的原 Functions 及記憶體 SQLite 重播契約。非零退出碼表示未通過，請保留產生的輸出一起診斷。結果在 `result/browser.log`、`result/contracts.log` 和 `result/evidence/`。

需要重跑既有回歸套件時，使用上一步產生的 `result/candidate`（包括依鎖檔安裝的套件）：

```sh
(
  set -e
  cd "$run/result/candidate"
  for task in test:dashboard test:stocks test:prices test:auth test:household check:household-functions; do
    npm run "$task"
  done
  ./node_modules/.bin/tsc --noEmit --strict --skipLibCheck \
    --target ES2022 --module ESNext --moduleResolution bundler \
    --lib ES2022,WebWorker --types @cloudflare/workers-types \
    functions/api/investments/*.ts functions/api/prices/*.ts
)
```

## 查閱歷史證據

[最終瀏覽器輸出](evidence/v2/final-acceptance/browser.txt)、[本機契約輸出](evidence/v2/final-acceptance/contracts.txt)及[早期未通過的比較](evidence/v2/equivalence.txt)為原始輸出副本。原版焦點缺陷、未控制初始化順序的 FAIL、固定順序重跑及最終雙尺寸資料都保留，以便重現報告中的各階段；用 [VERIFICATION.md](VERIFICATION.md) 的歷史指令重跑時，早期故障預期回傳非零。舊的 patch 和未通過資料僅供歷史對照，重跑最終版不需套 patch。
