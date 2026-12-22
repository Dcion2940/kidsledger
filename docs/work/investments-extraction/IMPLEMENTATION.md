# 股票投資模組拆分 Implementation

版本：v1，2026-12-21（台北）。設計就緒，待新 Coding session；未實作、未驗收、未部署。
基準：OneDrive 正本 `codex/family-hub-structure`，產品樹 `f7f442c`。本案 [Plan](PLAN.md) 與本文件是預期的文件差異；若當時已有文件提交，仍比對產品樹。先讀 [repo 規則](../../../AGENTS.md)。

## 交付與依賴

| 位置 | 責任與允許變更 |
| --- | --- |
| `features/investments/InvestmentsPage.tsx` | 從 `components/InvestmentRecord.tsx` 搬入並改名，保留表單、查找、自動帶值、買賣與持倉／成交列表。沿用原 props（包含全體股票資料、人物、可用餘額、參考匯率及時間、CRUD／同步 callbacks、同步忙碌狀態）。只更新匯入路徑和搬移必要的型別；舊入口沒有使用者後刪除。 |
| `features/investments/InvestmentEditDialog.tsx` | 受控視窗，接 `draft: Investment`、`onChange(next)`、`onSave()`、`onCancel()`；由 form handler preventDefault 再呼叫保存。保留市場／買賣切換及費用、成交總額、成交匯率、台幣金額原重算與可編輯欄位。保留原 DOM 位置、層級、內容滾動、固定按鈕列和 safe-area padding。 |
| `features/investments/validateInvestmentSequence.ts` | 原函式原樣抽出：單人物、日期→ID 升冪、以大寫 symbol 計數，拒絕非正股數或歷史超賣，原訊息不改。別改用市場 lookup key 或 Hermes 的批次驗證代替。 |
| `features/investments/browser/api.ts` | 原 fetch 與成交／行情快取函式。依賴 `types.ts`、`utils/investments.ts`，或瀏覽器標準 API；不依賴 React、App、Calendar 或總覽。 |
| `features/investments/browser/useInvestments.ts` | 在 App 層呼叫一次；擁有全體成交／行情、編輯草稿、同步中狀態，提供初始化階段命令、CRUD 與手動同步。操作由呼叫方觸發，hook 不新增 effect、請求或 session 管理。 |
| `App.tsx` | 保留分頁、共用人物、設定匯率、網站登入／鎖定、外部初始化順序、全站同步指示和 Excel。依原位置組合股票頁與編輯視窗；唯一快照送入總覽／Excel。搬走股票專用 JSX、資料狀態、流程、驗證和 fetch，清理無使用匯入。 |
| `tsconfig.household-functions.json` | 將投資廣泛 glob 改成明確的 `features/investments/portfolio.ts`，讓 WebWorker 型別檢查只含共用計算入口（傳遞匯入仍會檢查）。純驗證及 browser 檔由現有 `tsconfig.json` 的 features glob 檢查。不新增 DOM lib 到 Functions 設定。 |

依賴方向：App → 股票頁、編輯視窗與 hook；hook → browser API 和純驗證；股票頁及 Hermes Functions → 原 `portfolio.ts`，其依賴維持原樣。總覽用既有 `buildDashboardSummary`，無需匯入股票 UI／hook；股票頁只接算好的 `summary.balance`，不匯入總覽。沿用根 `types.ts` 的 `Investment`、`Price`；不複製 DTO、不建立會混匯 server 與 browser 的 barrel。

不改 `functions/`、`workers/`、`migrations/`、`wrangler*`、共用算式／型別、設定及其他功能。「更新行情」仍使用原 Pages route 轉送原 Worker；網站不持有服務憑證。

## Hook 接線與生命週期

資料/介面如下，名稱可依原程式微調，呼叫順序與責任不可改。

- `useInvestments({ actorEmail, reportSync })` 回傳 `investments`、`prices`（各一份快照），以及 `loadInvestmentsForInit(): Promise<Investment[]>`（只讀取，可能回填快取或 D1）、`applyInitialInvestments(rows)`、`reloadPrices(): Promise<void>`（讀行情、套用有效列及寫 cache）、`restoreCachedSnapshots()`。App 不取得通用 setter；只在既有全站 effect 呼叫這些命令。
- 回傳 `editingInvestment`、`openEdit(row)`、`changeEdit(draft)`、`cancelEdit()`、`saveEdit()`、`addInvestment(row)`、`deleteInvestment(id)`、`refreshPrices()`、`isUpdatingPrices`。編輯草稿持續掛在 App 層的 hook，獨立於股票頁掛載；原股票頁仍隨分頁掛載，保留未保存表單跟著頁面重置的行為。App 外層用原登入 return 與鎖定 overlay；不加 key、不在切人／解鎖／切頁建立新快照或改變現有草稿規則。
- `reportSync(status, error)` 由 App 接回原 `setSyncStatus`、`setSyncError`；狀態 union 由現有四態構成。將 `actorEmail` 傳入 sync：只有 `POST /api/prices/sync` 保留 `x-kidsledger-user-email` 和 JSON header（無 request body），值與原 `user?.email` 相同；不要傳 Calendar helper、Google token 或新增其它 route header。網站 cookie 仍依原同源 fetch 行為送出。
- 全站 init effect 仍只依賴 `[user]`，不加入 hook 回傳物件或方法的身份作為觸發條件。原順序：household-only preview 先 return → 設定及 FX 更新 → 設全站 syncing → 讀人物／選預設人物 → 同一組 `Promise.all` 讀交易、股票、家庭現金 → 才提交成交快照 → `await reloadPrices()` → 全站 success。原外層 catch 呼叫 `restoreCachedSnapshots()`，與其他功能一起進入 fallback。保持原首掛與 user 變更時機（包括登出時的既有 effect），鎖定前後保留既有 UI／服務行為；停止請求、清快取或重新設計 session 是另案。
- 編輯視窗留在 App 原本獨立於分頁的視窗層，鎖定 overlay 照舊在上層；鎖定時不得因搬移讓編輯或交易可操作。全站匯出和總覽由同快照讀全體資料；總覽的過濾、負餘額、取整、幣別換算和 Excel 工作表名稱／欄位／順序照舊。

## I/O 與錯誤語意

| 情境 | 需保留的基準結果 |
| --- | --- |
| cache 與 D1 讀取 | `investments`、`prices` 保留原 localStorage key、正規化、有效 ID／symbol 過濾、解析失敗空陣列。成交 GET 為空（含現行缺陣列視為空）且 cache 有列才 POST `/api/investments/bulk-upsert`，body 為 `{items}`；成功按日期→ID 降冪存 cache，失敗退回原 cache。成交 GET 非空用 D1 原列序。價格 GET 非陣列／失敗回 cache；不做行情 bulk bootstrap。維持成功讀價與初始化／手動 reload 的原 cache 寫入位置和失敗邊界。 |
| 新增 | 驗證失敗 throw 原文字、沒有請求／快取改寫。成功驗證後先寫樂觀成交快照和 cache；BUY 若該市場所屬代號尚無行情，先加零價佔位（原市別、幣別、匯率與空時間），await `POST /api/prices/ensure` 再 `POST /api/investments`。ensure 失敗原本只警告、繼續送成交；已有同 market+symbol 與 SELL 不送 ensure。成交 API 失敗保留本機列、全站 error，仍依原 Promise 語意，不新增 rollback 或重送。 |
| 編輯／刪除 | 編輯用替換後序列驗證；錯誤 alert 後保留草稿。合法後先更新快取及陣列，再以 URL encode ID 做原 PUT；無論 API 成敗原視窗都關。刪除確認仍由頁面負責，錯誤保留原 alert 前綴、無請求；合法才寫快取、送原 DELETE。原錯誤解析（JSON error／status fallback）及全站成功／錯誤指示保留。 |
| 手動同步 | 沒有 email：全站 error，無請求、busy 不變。開始：busy=true、清提示／error、全站 syncing。POST 非 OK：保留原 error／fallback，全站 error、不 GET。POST OK（含 skipped）：先 reload 行情，維持 `zh-TW` 時間及原更新／略過訊息與 success；GET fallback 仍依原語意。最後 busy=false。原本 notice/error 狀態沒有畫面消費者，不新增提示 UI；保留既有全站提示及按鈕狀態。 |

## 工作順序與驗收

1. **先記錄基準，暫不搬程式。** 在可寫的暫存副本，比較同一套可重跑的合成資料與完整站操作。沿用 [總覽的本機驗收方式](../dashboard-extraction/VERIFICATION.md)：產品基準 `f7f442c` 與候選都使用普通 Vite 建置、全新瀏覽器 profile、同一套假登入／請求攔截與隔離資料。以鎖檔安裝依賴，Node 選有 `node:sqlite` 的版本；不帶入 Downloads 的私有 env 或 cache。先用可控 stub 比較瀏覽器請求、畫面與失敗結果；若要聲明 D1 寫入通過，另用本機 SQLite/D1 加原路由驗證（可沿用 `tests/helpers/sqlite-d1.ts`），不能把 stub 狀態當成 D1 結果。household-only 測試站不作為完整網站；阻斷非本機服務與未列入的寫入。
2. **搬頁、視窗及純驗證，保留 App I/O。** 只動步驟相關的 App／features／原頁檔。先跑 `npm run check`，比對桌面 1440 與窄版 390（短高度另查儲存列）、人物和分頁切換、編輯取消及送出、鎖定覆蓋。比對持倉數字、買入批次、成交歷史步驟及一次合法／非法操作的請求。通過後才搬資料。
3. **搬 browser API 和 hook。** 依上表接入 init、cache、視窗與全站提示；單一快照讀入總覽及匯出，更新 Functions coverage 設定。跑下列規格的比對與自動檢查，留下可回復的兩個階段紀錄。將 Plan／Implementation 文件和產品搬移差異各自可檢閱。
4. **記錄結果。** 用同目錄 `VERIFICATION.md` 寫基準、候選版本、fixture 指令與位置、PASS／FAIL／BLOCKED／NOT TESTED、結果證據及未測範圍。無部署要求；實體 Safari、真實外部整合與遠端若沒有執行就列未測。

| 比較資料與操作 | 必要證據 |
| --- | --- |
| 甲乙共持同一台股；兩筆不同價日期的買入、部分賣出；另有美股不同成交／行情匯率、有費用；各自固定日期，同日用 ID 排序；缺價／缺匯與空帳組 | 對照數值、批次和顯示包含股數、成本、市值及已／未實現損益。各跑 FIFO、最低成本、指定批次；買賣頁與總覽各按自己的原口徑比較。新增／編輯／刪除歷史導致超賣時拒絕，請求零寫入。 |
| 兩市場新增／編輯、刪除取消／確認、首次 BUY 缺價、已有行情、SELL，及寫入失敗／ensure 失敗 | 按順序比對每個路徑、方法、payload、次數、cache、全站同步提示與重整後結果；用 fixture 匯總 D1 中的新增／變更列與無副作用。新 ID 可正規化；不忽略幣別、費用、日期、金額與 request 順序。 |
| 首頁未開股票即驗總覽與 Excel；切換人物、跨頁、更新行情、重整。分別測 D1 非空、空＋有 cache、空＋無 cache、失敗／無效價格回應、bootstrap 失敗；價格同步成功／略過／失敗 | 比對載入請求與起始時機、同一編輯後兩頁更新、全體 Excel 交易／投資／行情列、頁面／快取結果。讀同步的 stub/本機 Worker 結果，不打正式服務；household-only 負例不發股票請求及 bootstrap。 |
| 登入／頁面與外部契約 | 保留導覽與 lock/login；驗無身分時無法使用股票頁。用測試 read key 經既有 middleware＋實際 handler 檢查 QuantDinger 三個 GET 的狀態及 JSON shape，記錄拒絕的無授權操作。驗 Hermes 只讀／記錄及價格 Worker 的既有測試；不呼叫真實 Hermes、Telegram、Yahoo 或正式站。 |

自動檢查：`npm run check`、`npm run test:dashboard`、`npm run test:stocks`、`npm run test:prices`、`npm run test:auth`、`npm run test:household`、`npm run check:household-functions`、`git diff --check`。另從 repo 根目錄，用以下指令獨立檢查股票／價格的舊 Functions entry points；WebWorker 型別環境可捕捉純計算誤拉 browser 依賴。

```sh
./node_modules/.bin/tsc --noEmit --strict --skipLibCheck \
  --target ES2022 --module ESNext --moduleResolution bundler \
  --lib ES2022,WebWorker --types @cloudflare/workers-types \
  functions/api/investments/*.ts functions/api/prices/*.ts
```

設定 GET 在既有 handler 的契約測試中驗證。若把未改的 settings 入口加入上面的獨立 strict 指令，基準會在它匯入的 `_lib/telegram.ts:222–223` 因 JSON 回應型別報 TS2339；本案不調整 Telegram 來消除既有診斷。

暫停條件：正本產品基準或既有工作差異不符合本規格、相同 fixture 出現數字／請求／寫入語意差異、必須更改後端契約或 session/lock 時序才能完成、隔離不可證明。先指出重現方式及影響，回到 Implementation 處理；不要透過放寬驗收、改計算或觸碰正式資料解決。前置本機環境缺失可繼續已能完成的唯讀檢查，但不可聲明整案已驗收。

來源：[股票投資 Plan](PLAN.md)、[開發流程](../../development-workflow.md)、[功能地圖](../../feature-map.md)、[Hermes 讀取](../../features/hermes-stocks.md)、[Hermes 記錄](../../features/hermes-stock-recording.md)、[股價同步驗證](../../qa/stock-price-sync-auth-release-review.md)。
