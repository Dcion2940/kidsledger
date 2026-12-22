# 股票投資模組拆分 Implementation

版本：v2，2026-12-22（台北）。設計定稿，待新 Coding session；v2 未實作、未驗收、未部署。
基準：OneDrive 正本 `codex/family-hub-structure`，產品樹 `f7f442c`。預期有 [Plan](PLAN.md)、[Implementation v1](IMPLEMENTATION.md)、本文件及 [基準驗收與 fixture](VERIFICATION.md) 的文件差異；若已有文件提交，仍比對產品樹。先讀 [repo 規則](../../../AGENTS.md)。

v2 取代 v1 作為施工規格。基準在兩個尺寸都觀察到鎖定層擋住指標，但鍵盤焦點仍能到達成交編輯視窗。v2 唯一允許改變的產品行為是鎖定期間的背景互動隔離與鎖定、解鎖時的焦點交接。原 v1、[1440×900](evidence/baseline-1440x900.json)、[390×550](evidence/baseline-390x550.json) 的失敗證據保留；比較時單列此一允許差異。

## 鎖定隔離（先於股票搬移，獨立檢視）

- **App 背景邊界。** 已登入的原根節點保留原 class、style、子樹位置與生命週期，設 `inert={isAppLocked}`。回傳用 fragment 讓 `AppLockOverlay` 成為該節點的兄弟，保有原 fixed 疊層；背景節點必須涵蓋側欄、主內容、手機導覽及 App 的編輯、設定等視窗層。維持 household 頁原本的鎖定條件。鎖定開關只使用既有 `isAppLocked`，不改登入、閒置、裝置驗證、Passkey 或 session 流程。若發現背景有渲染到此邊界之外的入口或另有全域快捷鍵，先證明仍受隔離；需要擴大改動時先停。
- **Lock overlay 焦點。** `components/AppLockOverlay.tsx` 的容器標為由既有標題命名的模態對話框（`role="dialog"`、`aria-modal="true"`、`aria-labelledby`）。掛載時，桌面焦點進既有密碼欄；手機數字鍵盤焦點進可程式聚焦的標題（`tabIndex={-1}`），避免呼叫系統鍵盤。依實際版型決定初始焦點；若媒體條件切換時焦點落到已卸載的控制項，移回對話框。鎖定期間 `Tab`／`Shift+Tab` 在當前可見且啟用的解鎖控制項首尾循環；沒有可用控制項時留在標題或對話框。每次巡覽重新判斷可用控制項，以涵蓋驗證中、失敗、Passkey 可用性變化。使用原本數字、Backspace、Escape、Enter、密碼與 Passkey 行為；Tab 處理只攔 Tab，清理事件監聽。
- **草稿與解鎖焦點。** 股票頁及成交編輯視窗維持原掛載規則：鎖定不卸載、不加 key；App（第二階段後為 App 呼叫的 hook）保留原成交草稿，以及同一個股票頁掛載中的新增／賣出表單狀態。解鎖失敗仍在 overlay，草稿不動。原流程成功把 `isAppLocked` 由 true 轉為 false 後，等背景解除 inert，再用可程式聚焦的標題接回焦點：有成交編輯草稿，焦點回該對話框標題；沒有草稿，回原頁主內容 `main`（兩者皆 `tabIndex={-1}`，不增加平常 Tab 停靠點）；聚焦不捲動畫面。此處只處理同網站登入中的鎖定切換；不在登出、換帳號或重整後補存、挪用或復原草稿。
- **I/O 邊界。** 鎖定期間不能從背景 UI 編輯、新增、賣出、刪除或手動更新行情。用 DOM 邊界隔離互動；它不取代伺服器授權，也不改 API 或原本先發出的請求完成／失敗語意。這步不搬 fetch、不加 init 或解鎖請求、不改既有 `[user]` effect。若原解鎖流程收到新的 user 物件而照常重新初始化，保留原順序，並確認它不替換編輯草稿。
- **變更邊界。** 先只改 `App.tsx` 與 `components/AppLockOverlay.tsx`，腳本另外放在本規格目錄。後續抽出成交對話框時把標題焦點目標一併搬過去；不在股票模組另建一套鎖定。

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
- 編輯視窗留在 App 原本獨立於分頁的視窗層，鎖定 overlay 依 v2 在背景節點之外，保持原疊層；背景頁和草稿仍掛載於 inert 邊界內。全站匯出和總覽由同快照讀全體資料；總覽的過濾、負餘額、取整、幣別換算和 Excel 工作表名稱／欄位／順序照舊。

## I/O 與錯誤語意

| 情境 | 需保留的基準結果 |
| --- | --- |
| cache 與 D1 讀取 | `investments`、`prices` 保留原 localStorage key、正規化、有效 ID／symbol 過濾、解析失敗空陣列。成交 GET 為空（含現行缺陣列視為空）且 cache 有列才 POST `/api/investments/bulk-upsert`，body 為 `{items}`；成功按日期→ID 降冪存 cache，失敗退回原 cache。成交 GET 非空用 D1 原列序。價格 GET 非陣列／失敗回 cache；不做行情 bulk bootstrap。維持成功讀價與初始化／手動 reload 的原 cache 寫入位置和失敗邊界。 |
| 新增 | 驗證失敗 throw 原文字、沒有請求／快取改寫。成功驗證後先寫樂觀成交快照和 cache；BUY 若該市場所屬代號尚無行情，先加零價佔位（原市別、幣別、匯率與空時間），await `POST /api/prices/ensure` 再 `POST /api/investments`。ensure 失敗原本只警告、繼續送成交；已有同 market+symbol 與 SELL 不送 ensure。成交 API 失敗保留本機列、全站 error，仍依原 Promise 語意，不新增 rollback 或重送。 |
| 編輯／刪除 | 編輯用替換後序列驗證；錯誤 alert 後保留草稿。合法後先更新快取及陣列，再以 URL encode ID 做原 PUT；無論 API 成敗原視窗都關。刪除確認仍由頁面負責，錯誤保留原 alert 前綴、無請求；合法才寫快取、送原 DELETE。原錯誤解析（JSON error／status fallback）及全站成功／錯誤指示保留。 |
| 手動同步 | 沒有 email：全站 error，無請求、busy 不變。開始：busy=true、清提示／error、全站 syncing。POST 非 OK：保留原 error／fallback，全站 error、不 GET。POST OK（含 skipped）：先 reload 行情，維持 `zh-TW` 時間及原更新／略過訊息與 success；GET fallback 仍依原語意。最後 busy=false。原本 notice/error 狀態沒有畫面消費者，不新增提示 UI；保留既有全站提示及按鈕狀態。 |

## 工作順序與驗收

1. **先記錄基準，暫不搬程式。** 在可寫的暫存副本，比較同一套可重跑的合成資料與完整站操作。沿用 [總覽的本機驗收方式](../dashboard-extraction/VERIFICATION.md)：產品基準 `f7f442c` 與候選都使用普通 Vite 建置、全新瀏覽器 profile、同一套假登入／請求攔截與隔離資料。以鎖檔安裝依賴，Node 選有 `node:sqlite` 的版本；不帶入 Downloads 的私有 env 或 cache。先用可控 stub 比較瀏覽器請求、畫面與失敗結果；若要聲明 D1 寫入通過，另用本機 SQLite/D1 加原路由驗證（可沿用 `tests/helpers/sqlite-d1.ts`），不能把 stub 狀態當成 D1 結果。household-only 測試站不作為完整網站；阻斷非本機服務與未列入的寫入。
2. **先隔離鎖定，再搬頁、視窗及純驗證，保留 App I/O。** 先按上方「鎖定隔離」實作並通過下方鎖定驗收，留下可獨立檢視／回復的差異，再開始股票搬移。 搬移時只動步驟相關的 App／features／原頁檔，重跑鎖定驗收。先跑 `npm run check`，比對桌面 1440 與窄版 390（短高度另查儲存列）、人物和分頁切換、編輯取消及送出、鎖定覆蓋。比對持倉數字、買入批次、成交歷史步驟及一次合法／非法操作的請求。通過後才搬資料。
3. **搬 browser API 和 hook。** 依上表接入 init、cache、視窗與全站提示；單一快照讀入總覽及匯出，更新 Functions coverage 設定。跑下列規格的比對與自動檢查，留下可回復的鎖定差異及兩個搬移階段紀錄。將 Plan／Implementation 文件和產品搬移差異各自可檢閱。
4. **記錄結果。** 保留 f7f442c 的 FAIL 行、原 JSON 與 `baseline.cjs`；另加 v2 候選紀錄及衍生 fixture，不將基準的失敗改標成通過。 用同目錄 `VERIFICATION.md` 寫基準、候選版本、fixture 指令與位置、PASS／FAIL／BLOCKED／NOT TESTED、結果證據及未測範圍。無部署要求；實體 Safari、真實外部整合與遠端若沒有執行就列未測。

| 比較資料與操作 | 必要證據 |
| --- | --- |
| 甲乙共持同一台股；兩筆不同價日期的買入、部分賣出；另有美股不同成交／行情匯率、有費用；各自固定日期，同日用 ID 排序；缺價／缺匯與空帳組 | 對照數值、批次和顯示包含股數、成本、市值及已／未實現損益。各跑 FIFO、最低成本、指定批次；買賣頁與總覽各按自己的原口徑比較。新增／編輯／刪除歷史導致超賣時拒絕，請求零寫入。 |
| 兩市場新增／編輯、刪除取消／確認、首次 BUY 缺價、已有行情、SELL，及寫入失敗／ensure 失敗 | 按順序比對每個路徑、方法、payload、次數、cache、全站同步提示與重整後結果；用 fixture 匯總 D1 中的新增／變更列與無副作用。新 ID 可正規化；不忽略幣別、費用、日期、金額與 request 順序。 |
| 首頁未開股票即驗總覽與 Excel；切換人物、跨頁、更新行情、重整。分別測 D1 非空、空＋有 cache、空＋無 cache、失敗／無效價格回應、bootstrap 失敗；價格同步成功／略過／失敗 | 比對載入請求與起始時機、同一編輯後兩頁更新、全體 Excel 交易／投資／行情列、頁面／快取結果。讀同步的 stub/本機 Worker 結果，不打正式服務；household-only 負例不發股票請求及 bootstrap。 |
| 登入／頁面與外部契約 | 保留導覽與 lock/login；驗無身分時無法使用股票頁。用測試 read key 經既有 middleware＋實際 handler 檢查 QuantDinger 三個 GET 的狀態及 JSON shape，記錄拒絕的無授權操作。驗 Hermes 只讀／記錄及價格 Worker 的既有測試；不呼叫真實 Hermes、Telegram、Yahoo 或正式站。 |

鎖定專項驗收：從原 fixture 衍生版本，使用相同合成資料、離線完整站與兩種尺寸。在 1440×900 和 390×550 各記錄下列結果；不得只憑 z-index、截圖或單次焦點檢查判定通過。

| 情境 | 通過條件與證據 |
| --- | --- |
| 開啟有未存改動的成交視窗，再走原鎖定動作 | 記錄鎖定前的草稿欄位、身份、人物、分頁、快取與請求。覆蓋股票頁與背景視窗，初始焦點在鎖定層；雙向 Tab 各走完整循環，焦點從未進入背景。記錄指標遮擋、背景 inert 和雙向巡覽結果。 |
| 背景操作、驗證中和錯誤密碼 | 真實鍵盤／指標操作只作用在鎖定層；檢查等待驗證與錯誤後仍隔離，不產生投資新增、修改、刪除、補價或手動同步請求，也不因背景操作改股票快取或 stub 資料。驗證密碼請求另列；維持原鎖定、錯誤及忙碌顯示。 |
| 同一使用者用原密碼流程成功解鎖 | 桌面用密碼欄、手機用數字鍵盤；用 stub 回傳失敗及成功。原成交視窗回到可操作狀態，焦點在其標題且不捲動，所有草稿欄位（日期、價格、股數、費用、成交金額及匯率）與鎖定前一致。成功解鎖本身不送股票寫入；其後一次合法儲存只送一次原 PUT，另跑取消零寫入。短視窗照舊保有內容捲動及可達儲存按鈕。 |
| 無編輯視窗、共用頁面與 Passkey | 另在股票頁保留未送出的表單，及在總覽鎖定／解鎖：背景都不能被鍵盤操作；解鎖後原頁及人物不因隔離改變，股票表單仍依原跨頁規則。驗 Passkey 控制項存在時可聚焦、忙碌時跳過、取消後仍保持隔離；用受控本機替身測適用的結果，實體驗證器未測時明列。 |

鎖定修正單獨通過 `npm run check` 與以上專項後，才搬股票頁、視窗及純驗證；搬移後重跑並以修正版本對照鎖定行為。其他產品行為仍以 `f7f442c` 的合成觀察為基準。第一階段的鎖定、持倉、編輯及驗證全部通過才搬資料讀寫與同步。

自動檢查：`npm run check`、`npm run test:dashboard`、`npm run test:stocks`、`npm run test:prices`、`npm run test:auth`、`npm run test:household`、`npm run check:household-functions`、`git diff --check`。另從 repo 根目錄，用以下指令獨立檢查股票／價格的舊 Functions entry points；WebWorker 型別環境可捕捉純計算誤拉 browser 依賴。

```sh
./node_modules/.bin/tsc --noEmit --strict --skipLibCheck \
  --target ES2022 --module ESNext --moduleResolution bundler \
  --lib ES2022,WebWorker --types @cloudflare/workers-types \
  functions/api/investments/*.ts functions/api/prices/*.ts
```

設定 GET 在既有 handler 的契約測試中驗證。若把未改的 settings 入口加入上面的獨立 strict 指令，基準會在它匯入的 `_lib/telegram.ts:222–223` 因 JSON 回應型別報 TS2339；本案不調整 Telegram 來消除既有診斷。

暫停條件：正本產品基準或既有工作差異不符合本規格、相同 fixture 出現未允許的畫面／數字／請求／寫入語意差異、背景無法完整隔離、同一使用者解鎖未保留草稿、必須更改後端契約或 session/lock 時序才能完成、測試環境隔離不可證明。先指出重現方式及影響，回到 Implementation 處理；不要透過放寬驗收、改計算或觸碰正式資料解決。前置本機環境缺失可繼續已能完成的唯讀檢查，但不可聲明整案已驗收。

來源：[股票投資 Plan](PLAN.md)、[開發流程](../../development-workflow.md)、[功能地圖](../../feature-map.md)、[Hermes 讀取](../../features/hermes-stocks.md)、[Hermes 記錄](../../features/hermes-stock-recording.md)、[股價同步驗證](../../qa/stock-price-sync-auth-release-review.md)。

## 下一個 Coding session 開場指令

> 這是 KidsLedger 股票投資模組拆分的全新 Coding session。只在 OneDrive 正本 `/Users/milo/Library/CloudStorage/OneDrive-Personal/Vibe Coding/kidsledger` 開工，不使用 Downloads 副本。先核對工作目錄、工作樹、分支 `codex/family-hub-structure`、產品基準 `f7f442c`，讀 `AGENTS.md`、`docs/work/investments-extraction/IMPLEMENTATION-v2.md` 及其連結的 `VERIFICATION.md`。保留 Plan、v1 與原本的基準 FAIL 證據。用離線完整站與合成 fixture 重現基準、補齊需比較的項目；先單獨實作鎖定層焦點與背景 inert，驗證同一使用者解鎖保留成交草稿。鎖定專項通過後才搬股票頁、編輯視窗與純成交驗證；第一階段全部通過才搬資料讀寫與同步。依 v2 留下各階段的驗收證據，遇未允許差異先記錄並停下。不部署、不推送、不碰正式資料或真實外部服務、不用子代理。
