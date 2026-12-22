# 股票投資拆分驗收｜2026-12-22

最終本機驗收：PASS，產品版 `7a06fc7`。下方依原始順序保留早期失敗、受控重跑與最終結果；先看本文末尾的最終驗收，以及[從乾淨副本重跑](REPLAY.md)。

這輪只確認並測試產品基準，沒有候選版本。OneDrive 正本與 Git 根目錄一致，分支 `codex/family-hub-structure`，HEAD `f7f442c`。開始時沒有 tracked 檔案差異，未追蹤目錄只有原有的 Plan／Implementation v1，兩份文件均保留。未使用 Downloads 副本。

| 驗收 | 結果 | 證據 |
| --- | --- | --- |
| 基準安裝及建置 | PASS | 以 `git archive f7f442c` 建立暫存副本，Node v24.13.1 執行 `npm ci --offline --no-audit --no-fund` 安裝 251 個套件；`npm run check` 通過，Vite 提示既有的 bundle 大小警告。 |
| 基準自動測試 | PASS | dashboard 5/5、stocks 25/25、prices 5/5、auth 14/14、household 63/63。包含 Hermes 與價格 Worker 的既有本機測試。 |
| 基準型別與差異 | PASS | `npm run check:household-functions`、Implementation v1 的 stocks/prices Functions WebWorker 指令、正本 `git diff --check` 均通過。 |
| 完整站合成畫面及編輯 | PASS | 普通 Vite 完整站建置，Chrome 1440×900、390×550。兩個尺寸均記錄總覽、甲乙與空帳組、台美股、缺價／缺匯、FIFO 部分賣出、剩餘批次及成交列表。取消編輯與零股數拒絕無寫入；合法編輯各送一個 PUT（ID 正確編碼、11 股，費用 2，總額及台幣金額 1,102），更新快取與 stub 資料。 |
| 短視窗與鎖定 | FAIL | 390×550 的編輯內容可以滾動，儲存鈕底緣在 534px；鎖定層在兩個尺寸都擋住指標，但鍵盤焦點仍可進入下層編輯表單（`tabEntersEdit: true`）。測試在焦點檢查停止，沒有在鎖定時送出表單或觸發寫入。 |
| 第一階段／第二階段 | BLOCKED | 基準鎖定行為與 Implementation v1 有衝突，依暫停條件尚未搬移任何產品碼。 |
| 其餘比較與驗收 | NOT TESTED | 尚未完成 Excel、最低成本與指定批次、兩市場的增刪與例外寫入、初始化及同步錯誤矩陣、QuantDinger 三條 GET 的獨立契約比對。瀏覽器 stub 不代表實際 D1 寫入。 |
| 實機與遠端 | NOT TESTED | 實體 Safari、正式登入、外部整合與遠端皆未執行；未部署、未推送、未改正式資料。 |

[Implementation v1](IMPLEMENTATION.md) 要求保留原視窗層級與鎖定行為，也要求鎖定時編輯與交易不可操作。基準的 `f7f442c:App.tsx:5398` 保持編輯表單掛載，另渲染 位於 `f7f442c:App.tsx:5610` 的 AppLockOverlay；`f7f442c:components/AppLockOverlay.tsx:106` 的視覺覆蓋未隔離背景鍵盤焦點。回到 Implementation 確認如何隔離鎖定期間的背景互動、保留草稿，再恢復搬移。

可重跑證據：[1440×900](evidence/baseline-1440x900.json)、[390×550](evidence/baseline-390x550.json)。離線 Chrome profile 只透過 route 攔截從磁碟供應 Vite 資產，並從記憶體回傳假登入及合成 API；沒有監聽埠、真實 API 或外部請求。之前 loopback 因沙箱限制無法啟動，改用此方式完成基準觀察。

以下是歷史基準重跑方式，從 repo 根目錄執行。先按 [REPLAY.md](REPLAY.md) 準備 `deps`；此腳本預期產生兩組 JSON、鎖定畫面與非零退出碼。

```sh
baseline=$(mktemp -d /private/tmp/kidsledger-investments.XXXXXX)
git archive f7f442c | tar -x -C "$baseline"
(cd "$baseline" && npm ci --offline --no-audit --no-fund && npm run check)
node docs/work/investments-extraction/baseline.cjs \
  "$baseline" \
  "$deps/qa/node_modules/playwright-core" \
  "$deps/tailwind.js" \
  "$baseline/evidence"
```

## v2 Coding｜2026-12-22

正本是 OneDrive，分支 `codex/family-hub-structure`，HEAD `f7f442cc02a86d0f9f22cc199812b81b40258c06`。施工前產品檔沒有差異；未追蹤僅原有七份規格、腳本及證據。原 Plan、v1、v2、`baseline.cjs` 及原兩份 FAIL JSON 保留。所有建置及瀏覽器試跑都在由正本 Git archive 產生的暫存目錄，沒有取用 Downloads 或真實資料、帳號、API。

| 階段 | 結果 | 可重跑證據 |
| --- | --- | --- |
| 原基準 | FAIL（原鎖定缺陷重現） | [桌面](evidence/v2/baseline-replay/baseline-1440x900.json)、[窄版](evidence/v2/baseline-replay/baseline-390x550.json) 都擋住指標，但 Tab 仍能進成交表單；沒在鎖定時寫入。另錄三種賣出策略、同日 ID 順序、桌面全帳 Excel、持倉及合法／非法編輯。最低成本及指定批次用合成歷史成交列觀察。 |
| 鎖定隔離 | PASS | [獨立差異](evidence/v2/checkpoints/01-lock.patch)，[桌面](evidence/v2/lock-only/lock-FIFO-1440x900.json)、[窄版](evidence/v2/lock-only/lock-FIFO-390x550.json)。兩個尺寸都驗背景 inert、指標遮擋、雙向 Tab、驗證中停靠、錯誤密碼、Passkey 忙碌及靜默取消。成功解鎖後回標題且主頁不捲動，美股草稿全部欄位不變；一次儲存僅一筆 PUT，取消零寫入。也驗股票新增表單及總覽的無編輯解鎖。背景沒有 portal；既有全域活動監聽在鎖定時先 return。 |
| 第一階段：頁、視窗、成交驗證 | PASS | [第二份差異](evidence/v2/checkpoints/02-page.patch)。`npm run check` 通過。兩個尺寸重跑鎖定、人物與分頁、原校驗、取消、合法 PUT、持倉及批次；短高度可捲動且可點儲存。比對見 [log](evidence/v2/equivalence.txt)。 |
| 第二階段：瀏覽器 API 與 hook | FAIL，停在暫存候選 | [未套用差異](evidence/v2/checkpoints/03-io-unaccepted.patch)。候選獨立通過其各場景斷言，但等價比對出現以下請求差異，未放寬次數驗收。 |
| 既有檢查與本機契約 | PASS | 第二階段候選的 `npm run check`、dashboard 5/5、stocks 25/25、prices 5/5、auth 14/14、household 63/63、`check:household-functions` 與 v2 股票／行情 Functions strict 指令均通過。原版、候選各用記憶體 SQLite、原遷移、原路由重播六個成功寫入及 QuantDinger 三個讀取，GET 200、無憑證／錯 key／讀 key 寫入均拒絕；見 [原版](evidence/v2/baseline-io/local-contracts.json) 與 [候選](evidence/v2/io-candidate/local-contracts.json)。瀏覽器故障注入是 stub，未把 stub 宣稱為 D1 寫入。 |
| 隔離與未測 | PASS／NOT TESTED | household-only 候選在雙尺寸無股票請求或 bootstrap；匿名 UI 未開放股票頁。實體 Safari、實體 Passkey 驗證器、真實外部整合及遠端未測。 |

停止點：`bootstrap`、390×550、空伺服器表及兩筆本機快取。[原版](evidence/v2/baseline-io/bootstrap-FIFO-390x550.json) 觀察到 GET → GET → POST → POST；[候選](evidence/v2/io-candidate/bootstrap-FIFO-390x550.json) 為 GET → POST → GET。兩邊最終候選列與快取順序一致，重送包體相同。1440×900 的原版與候選皆只有一次 POST。證據顯示兩個啟動讀取有交錯，這輪未判定窄版次數差異是既有競態或候選時序影響。另有 [匿名原版](evidence/v2/baseline-io/anonymous-FIFO-390x550.json) 與 [匿名候選](evidence/v2/io-candidate/anonymous-FIFO-390x550.json) 採樣當下相差一次價格 GET；兩邊都顯示登入畫面，尚未用穩定的初始化結束條件釐清。未發送正式請求或調整 session／後端來消除差異。

重跑：沿用上方已列的 Node、Playwright、Tailwind 與 baseline Vite 建置方式。對不同候選建立各自的 Git archive 暫存目錄，依序用 `git apply` 套上 01、02；僅重現未通過候選時再套 03。各目錄分別執行 `npm ci --offline --no-audit --no-fund` 與 `npm run check`。先按 [REPLAY.md](REPLAY.md) 準備 `deps`。下列指令從正本執行（`build` 為絕對路徑，依要比較的版本切換；輸出請用新目錄，避免覆蓋原始 trace）：

```sh
node docs/work/investments-extraction/comparison-v2.cjs \
  "$build" "$deps/qa/node_modules/playwright-core" "$deps/tailwind.js" "$new_evidence" bootstrap
```

其餘模式：`baseline FIFO`、`baseline LOWEST_COST`、`baseline SPECIFIC`、`lock`、`io`、`empty`、`bootstrap-failure`、`read-failure`、`anonymous`；`household` 使用另以 `VITE_HOUSEHOLD_STAGING=true npm run build` 建置的隔離版。所有模式內建兩種尺寸、離線 profile、明列 API 可寫路徑與外部攔截。第二階段的整組歷史證據可直接比對，預期至少重現上列 FAIL：

```sh
ev=docs/work/investments-extraction/evidence/v2
node docs/work/investments-extraction/assert-equivalence.cjs \
  "$ev/baseline-io" "$ev/baseline-comparison" "$ev/lock-only" "$ev/page-only" "$ev/io-candidate"
```

實路由重播：將 `local-contracts.ts` 放入由指定版本建立的暫存 repo 同路徑，從該根目錄執行 `./node_modules/.bin/esbuild docs/work/investments-extraction/local-contracts.ts --bundle --platform=node --format=esm --outfile=local-contracts.mjs`，再執行 `node local-contracts.mjs "$io_desktop_json"`。只使用本機記憶體資料庫，明確拒絕所有 fetch。

第一階段為可獨立檢視的本機工作樹變更，尚未提交。第二階段候選只留 patch 與證據；下一步是回 Implementation 定出逐個請求的隔離／排程控制，先區分採樣與產品時序，再決定是否接受候選。未部署、未推送。

## v2 重跑：固定初始化順序｜2026-12-22

OneDrive 正本的產品變更已拆成兩個本機提交：`4ccf664`（鎖定隔離）及 `00d805d`（股票頁、成交視窗及驗證搬移）。此輪未再更改產品碼。原版取自 `f7f442c`；第二階段重跑候選從 `00d805d` 的暫存 Git archive 套原 03 patch。兩版各以鎖檔離線安裝並通過 `npm run check`，重跑只用 390×550 的完整站及相同合成資料。

| 固定情境 | 結果 | 原始 trace |
| --- | --- | --- |
| `bootstrap-serial` | PASS。第二個初始化在人物讀取處等待第一個行情回應。兩版皆為成交 GET → bootstrap POST → 行情 GET → 成交 GET → 行情 GET，只送一次 bootstrap；第二個成交 GET 取得已回填的兩列。 | [原版](evidence/v2/controlled-init/base/bootstrap-serial-FIFO-390x550.json) ／ [候選](evidence/v2/controlled-init/candidate/bootstrap-serial-FIFO-390x550.json) |
| `bootstrap-overlap` | PASS。兩個成交 GET 都到達才各回空表；兩個 POST 也都到達才回應。兩版皆為兩個成交 GET → 兩個 bootstrap POST → 兩個行情 GET。POST 內容、最終兩筆記憶體資料及快取一致。 | [原版](evidence/v2/controlled-init/base/bootstrap-overlap-FIFO-390x550.json) ／ [候選](evidence/v2/controlled-init/candidate/bootstrap-overlap-FIFO-390x550.json) |
| `anonymous-settled` | PASS。等登入畫面出現、行情 loader 與套用快照均寫入價格快取後才取樣。兩版皆發出一次既有行情 GET，無股票寫入，登入前無股票頁。 | [原版](evidence/v2/controlled-init/base/anonymous-settled-FIFO-390x550.json) ／ [候選](evidence/v2/controlled-init/candidate/anonymous-settled-FIFO-390x550.json) |

比對保留股票／行情請求完整順序及內容；其餘並行 GET 比對路徑、內容及次數。兩種 bootstrap 排程都在原版與候選重現同樣的次數，匿名在初始化結束後也一致。原始未固定排程的差異與 FAIL 紀錄保留；本輪受控情境未重現原版與候選的差異。第二階段仍僅有暫存候選，未套用正本。未推送、未部署、未連正式資料或外部服務。

從正本執行（`base_build`、`candidate_build` 是上述兩個已有 `dist` 的暫存副本絕對路徑；使用新的輸出目錄）。歷史重跑只收錄 390×550；下列迴圈在第一個失敗時停止：

```sh
set -e
qa=docs/work/investments-extraction
for mode in bootstrap-serial bootstrap-overlap anonymous-settled; do
  node "$qa/comparison-v2.cjs" "$base_build" \
    "$deps/qa/node_modules/playwright-core" "$deps/tailwind.js" "$new_evidence/base" "$mode"
  node "$qa/comparison-v2.cjs" "$candidate_build" \
    "$deps/qa/node_modules/playwright-core" "$deps/tailwind.js" "$new_evidence/candidate" "$mode"
  node "$qa/assert-controlled-init.cjs" \
    "$new_evidence/base/$mode-FIFO-390x550.json" "$new_evidence/candidate/$mode-FIFO-390x550.json"
done
```

## v2 第二階段本機驗收｜2026-12-22

結論：**PASS，已獨立提交至 OneDrive 正本 `codex/family-hub-structure`：`7a06fc7`。** 只套用原 03 候選的四個產品檔。以 `f7f442c` 做完整站基準、`4ccf664` 做鎖定基準、`00d805d` 加原 03 候選做最終完整站。加進正本的四個檔案逐一核對與已驗證副本相同。原基準 FAIL、無排程控制的觀察與前輪固定時序重跑證據均保留。

| 驗收 | 結果與證據 |
| --- | --- |
| 離線完整站 | PASS，1440×900 與 390×550 共 24 組對照。含原版及候選的持倉與成交歷史、三種 lot 策略、人物與跨頁、首頁總覽及全帳 Excel、台美股增編、取消／確認／非法操作、寫入與補價錯誤、樂觀快取、重整、行情更新／略過／失敗。逐筆比對寫入順序、路徑、內容及次數；只正規化新成交 ID。 |
| 初始化 | PASS，兩個尺寸均重驗固定序列下一次 bootstrap、兩個 GET 都先回空表時兩次 bootstrap，及匿名完成初始化後一次行情 GET、零寫入。另外驗空表無快取、bootstrap 失敗及讀取失敗。保留並行讀取的原始順序，對照其路徑、內容與次數。 |
| 鎖定與家庭帳本 | PASS，雙尺寸重驗背景 inert、指標及雙向 Tab、驗證中與失敗、Passkey 本機替身、同使用者解鎖焦點和草稿。增加版型切換時的焦點檢查：等待舊控制項卸載後才取樣。初版 fixture 在標題原本就可見時過早取樣，其紀錄另存；未改產品碼。兩邊的 household-only 隔離建置均無股票請求或 bootstrap。 |
| 本機實際路由 | PASS，原版與候選各以記憶體 SQLite、原遷移及原路由重播六次成功寫入；三條 QuantDinger GET 均回 200，無憑證、錯 key、讀 key 寫入均被拒絕，資料結果一致。瀏覽器 I/O 錯誤注入使用 stub。 |
| 自動檢查 | PASS，`npm run check`、dashboard 5/5、stocks 25/25、prices 5/5、auth 14/14、household 63/63、`npm run check:household-functions`、v2 股票／行情 Functions WebWorker 型別檢查及 `git diff --check`。 |
| 未測／發布 | NOT TESTED：實體 Safari、實體 Passkey 驗證器、正式帳號、外部整合與遠端。未推送、未部署；所有瀏覽器資料均隔離，未接觸正式資料或外部服務。 |

[瀏覽器比較](evidence/v2/final-acceptance/browser.txt) · [本機路由比較](evidence/v2/final-acceptance/contracts.txt) · [原始證據](evidence/v2/final-acceptance/)。

見 [REPLAY.md](REPLAY.md)，包括從 Git 提交建立三份隔離建置、重跑雙尺寸瀏覽器比較和本機 SQLite 路由。報告引用的三份 `.txt` 是原始比較日誌的逐字副本；生成的其他 `.log` 不納入 Git。
