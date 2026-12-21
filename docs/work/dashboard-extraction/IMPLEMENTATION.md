---
title: 帳務總覽首拆 Implementation
date: 2026-12-21
status: ready-for-coding
baseline: df45c2db49f71d29c232bb072868371a82325c0b
---

# 帳務總覽首拆 Implementation

依[模組化 Plan](../../modularization-plan.md#首拆帳務總覽plan)與[工程功能地圖](../../feature-map.md)。工作正本在 OneDrive 的 `Vibe Coding/kidsledger`。設計基準為 `codex/family-hub-structure` 的產品程式 `df45c2d`；工作樹已有開工流程與搬遷文件改動，Coding 不覆寫、不回退，也不混進程式提交。若目前分支或產品檔案有更新，先針對下列接點核對；行為不符時回到規格決定。

## 交付與範圍

將 `DASHBOARD` 的畫面、帳務與市值計算、表單及互動狀態搬入 `features/dashboard/`，讓日常維護可從該目錄開始。`App.tsx` 延續全站資料來源、帳目寫入與同步、人物選擇、導覽和網站鎖定。這是既有功能的第一個結構步驟：同一資料來源、同一寫入時序、同一顯示結果。

家庭現金（含是否隱藏）、家庭共同記帳、行事曆、網站登入、交易 API、D1、Excel 欄位及股票／QuantDinger 功能都不變。不合併帳務總覽和股票助手的持倉演算法，也不改正負號、取整、驗證、排序、AI 行為或載入時機。

## 檔案與責任

| 檔案 | 責任、輸入與輸出 |
| --- | --- |
| `features/dashboard/summary.ts`（新） | 純函式 `buildDashboardSummary({ selectedChildId, transactions, investments, prices, usdTwdReferenceRate })`。輸入為現有型別的唯讀陣列；回傳 `{ transactions, income, expense, balance, investedInMarket, assetDistributionData, assetDistributionTotal }`。回傳的 `transactions` 只含所選人物且保留來源次序；`balance` 是未取整、可為負的數值。持倉與批次解析是此檔私有實作；不讀 React、瀏覽器、網路或全站設定。 |
| `features/dashboard/DashboardPage.tsx`（新） | 住進原 `DASHBOARD` render 分支，接收 `summary`、`selectedChildId`、`aiMentorEnabled`、`advice`、`loadingAdvice`，及 `onRequestAdvice()`、`onAdd(transaction)`、`onEdit(transaction)`、`onDelete(id)`。以原 JSX 顯示四卡、AI、輸入表單、流水與圖表。原手機／桌面版刪除確認留在此層；只有確認才呼叫刪除。 |
| `features/dashboard/TransactionForm.tsx`（搬移） | 從 `components/TransactionForm.tsx` 原樣搬移既有表單，只調整 import 路徑並將 `onAdd` 的輸入型別收斂為 `Transaction`。保留日期預設、ID、選項、驗證和重設行為；原檔沒有其他使用者，不留相容轉接。 |
| `features/dashboard/useDashboardInteractions.ts`（新） | 持有 AI 回覆／載入及 `editingTransaction`。回傳 `advice, loadingAdvice, requestAdvice(childName, transactions), editingTransaction, setEditingTransaction, saveEditing(onUpdate)`；`saveEditing` 鎖定當次 draft，沒有 draft 就返回，否則等待既有更新處理完成後關閉。AI 仍呼叫現有 `getFinancialAdvice`，保留原錯誤回覆。App 頂層固定呼叫 hook，確保篩選、換 tab、鎖定和重新渲染時的狀態生命週期與原本一致；不把 hook 放在卸載會重設的頁面內。 |
| `features/dashboard/TransactionEditDialog.tsx`（新） | 受控元件，輸入 `draft: Transaction`、`onChange(transaction)`、`onCancel()`、`onSave()`；表單負責 `preventDefault`，App 在原本的全站 modal 位置依 draft 渲染。保留原樣式、欄位和 z-index，取消不寫入、成功或既有同步失敗後關閉。 |
| `utils/investments.ts`（單一移動） | 將 `App.tsx` 既有 `getInvestmentLookupKey` 原樣移入並匯出，由 `App.tsx` 的股票新增行情判斷及 `summary.ts` 匯入。不得換成其他代碼正規化函式或改股票計算。 |
| `App.tsx`（接線） | 繼續擁有原始資料、人物選擇、全站 API/快取/同步狀態與匯出。改用純函式建立 summary，將 `summary.balance` 原值交給同一個 `InvestmentRecord.availableBalance`。在原本的位置渲染頁面與 modal；帳目更新 callback 改收 `Transaction`，移除對 DOM event／draft state 的依賴。 |
| `tests/dashboard-summary.test.ts`、`scripts/test-dashboard.mjs`、`package.json` | 新增金額與人物隔離的回歸測試。沿用既有 esbuild + `node:test` runner 模式，新增 `npm run test:dashboard`；不得引入新套件或改 lockfile。runner 須在未成功啟動或測試失敗時回傳非零。 |

資料方向：App 給 summary 原有正規化後的資料 → DashboardPage 與股票頁讀結果；頁面送出操作 → App 既有帳目 callbacks → 既有 API／本機快取。DashboardPage、edit dialog 與 hook 不匯入 `App.tsx`；股票元件不匯入 dashboard。原 `features/**/*.ts(x)` 已在 TypeScript 涵蓋範圍，無須新增設定。

## 行為契約

- **人物與數字**：使用 `selectedChildId` 嚴格篩選帳目和成交。原 `activeChild.name`（含既有 fallback）只用於原有 UI／AI 輸入；不能用 fallback id 代替篩選 id。可用餘額 = 收入 − 支出 − 舊帳目 `INVESTMENT` 類金額 − 買入 `netAmountTwd` + 賣出 `netAmountTwd`。保留原分開加總再相減的運算順序、缺值處理，以及卡片 `Math.round(...).toLocaleString()`。股市值以原持倉結果取整並壓至至少 0。圓餅的可用餘額另行取整並壓至至少 0；合計為兩段相加，0 合計顯示 `0.0%`。股票頁拿原始帶符號的餘額，不用圓餅或卡片值。
- **持倉**：照搬原 `priceBySymbol`、`portfolioSummary`、`DashboardLotState` 和配置解析；保留 `market:symbol` 鍵、日期後以 ID 排序、FIFO／LOWEST_COST／SPECIFIC 與原 fallback、原成交配置、剩餘股數／成本、同市場報價。台股以 1 換匯；美股優先用正值行情匯率，再用原網站參考匯率。缺報價維持現行 0 市值處理。原來沒有露出的成本與預估損益可留在私有計算，先不改演算法。不要為了共用而切到股票助手的 `features/investments/portfolio.ts`。
- **收支寫入與同步**：App 的全站初始化、GET、本機快取回退和空 D1 的 `bulk-upsert` 不搬；保留 `transactions` localStorage key、表格次序及 Excel 資料來源。新增／編輯／刪除仍先更新 state／快取，再執行既有 POST／PUT／DELETE；成功與失敗均維持原同步訊息和時序，失敗不另加回滾或重試。編輯保持 ID、人物、分類；取消不送 API。保留現有全站載入時序。
- **互動與呈現**：保留 `DASHBOARD` tab id、入口、原 layout 與表單、導覽、modal 位置及 App Lock 覆蓋層。表單跟原頁面一樣只在 `DASHBOARD` 掛載，不新增人物 key；AI state 和編輯 draft 保持 App 生命週期。AI 只有設定開啟且按下才送出，body 為當下 `activeChild.name` 和所選人物帳目；不改請求時機、換 tab 行為或忙碌顯示。無新網路呼叫。

## 實作順序與關卡

1. **固定基準與案例。** 核對 `App.tsx` 的 `childTransactions`／`portfolioSummary`／`balance`、`DASHBOARD`、`editingTransaction` 和 `InvestmentRecord.availableBalance`；確認 `TransactionForm` 只有一處呼叫。以以下合成資料在基準完整站記錄畫面數值／請求；確認 UI 比對環境隔離後才操作寫入。此步只產生測試資料或記錄，不改產品程式。
2. **抽純計算。** 只改 `summary.ts`、共用鍵、`App.tsx` 計算接線及測試。先保持原 JSX，讓兩頁使用同一份 summary 的值（可暫時取本地別名）。跑 `npm run test:dashboard`；固定案例、邊界及股票頁 raw balance 都一致才移畫面。
3. **抽畫面與互動。** 原樣移動 JSX 和表單；以 App 頂層 hook 接上 AI 和編輯狀態，保留 App 寫入 callbacks 與 modal 掛載位置。清掉只在舊區塊使用的 imports／本地別名；共用的 icon 或型別仍保留。核對 diff 不涉及其他分頁、導航或後端邏輯。跑下列檢查。
4. **驗收與紀錄。** 在同一測試環境用新建置重跑原場景；記錄前後數字、請求結果和實際測到的裝置範圍。只在驗收後更新工程功能地圖實際入口與專案紀錄，不把本機通過寫成 staging 或正式部署。這階段沒有發布指令。

## 驗收案例

固定合成資料：甲收入 10,000、支出 1,200、既有 `INVESTMENT` 帳目 300；台股先買 10 股（`netAmountTwd: 1000`）、後賣 4 股（520）、現價 130；美股買 2 股（6,400）、現價 120 美元、有效行情匯率 32；乙加入一筆不同金額的收入與成交，應完全不影響甲。預期甲的可用餘額 **1,620**，股票市值 **8,460**，圓餅合計 **10,080**，占比 **16.1%／83.9%**。回歸案例不接真實帳號或憑證。

| 類型 | 必驗項 |
| --- | --- |
| 純計算 | 上述案例、乙與空白人物、維持交易順序、輸入不被改寫、同名跨市場、部分賣出及清倉、缺行情、有效行情匯率優先／缺匯率回退、負數及小數餘額（raw 值不被取整或歸零）、全零圖例。以不同批次成本與日期／ID 作 FIFO／最低成本／指定批次案例。這些策略若對公開市值相同，由股票既有測試覆蓋其成本契約，dashboard 比對前後可見結果，勿為測試擴張正式 API。 |
| 完整站桌面／窄版 | 對比甲乙的四張卡、流水列與圓餅。驗新增、編輯儲存、編輯取消、取消刪除、確認刪除、重整後資料一致；模擬一次寫入失敗並核對原同步提示及本機狀態。各寫入核對 API 路徑、方法、payload 與呼叫次數。窄版至少 390px；若未跑實體 iPhone Safari，標記未測。 |
| 跨頁與共用 | 對比股票頁可用餘額、App Lock／解鎖及 tab 返回資料；驗 Excel `Transactions` 欄位與同一批資料，另抽查其他分頁可見。AI 設定關閉時沒有按鈕／呼叫，開啟後以本機 stub 驗所選人物的單次 payload、忙碌和完成，切換頁面後回覆保持。 |
| 自動檢查 | `npm run test:dashboard`、`npm run check`、`npm run test:auth`、`npm run test:stocks`、`git diff --check`。本次不改 Functions／Workers，無需重新部署它們。 |

完整站比對用一般 Vite 建置（`VITE_HOUSEHOLD_STAGING` 不設為 `true`），以乾淨瀏覽器 profile、合成帳號、請求 sandbox／stub 操作；對 API 寫操作、AI、Google Calendar、Telegram、匯率等外部服務保持隔離。專案現有 household-only staging 不含 `DASHBOARD`；既有 `tests/household-preview-server.ts` 不當作已具備交易 CRUD 測試環境。若新目錄缺依賴，以鎖檔安裝（`npm ci`，使用具 `node:sqlite` 的 Node 版本以跑現有測試），不複製舊工作區的私有環境變數或資料。

## 暫停條件

- 任何金額、排序、人物、寫入時序、App Lock、Excel 或股票頁結果與基準不一致時，先保留證據；若不能在原定介面內恢復，回到 Implementation，不能改驗收標準。
- 若範圍需要 DB migration、API／授權、獨立資料載入、其他功能或不同持倉演算法的修改，暫停並回到設計。若環境無法安全執行寫入或對比，記為未測，不往正式站試寫。
- 規格完成不代表實作或驗收完成。Coding 必須在新 session，確認 OneDrive 路徑、上述基準及現有文件差異後再改程式。
