---
title: KidsLedger 家庭網站功能地圖
type: engineering-reference
date: 2026-12-07
updated: 2026-12-23
tags: [kidsledger, architecture, modules]
status: active
---

# 家庭網站功能地圖

KidsLedger 是一個家庭共用網站專案，可持續加入家庭工具。新增獨立功能時，預設新增模組；只有需要不同使用者群、獨立發佈或維運責任時，才評估另開專案。這份表記錄程式與資料的實際落點；Secondbrain 功能地圖記錄使用目的、進度與決策。

## 現有模組與依賴

下表依 2026-12-23 本輪輸入文件基準 `eb29d7c` 更新；帳務總覽與股票拆分已包含在正式產品 `956b91b`／Pages `f1d8e50c`。行事曆第一階段 Implementation v1 已就緒，未實作。

| 模組 | 現有畫面／程式入口 | API 與資料 | 已存在的依賴 |
| --- | --- | --- | --- |
| 收支與帳務總覽 | `App.tsx` 的 `DASHBOARD` 接到 `features/dashboard/DashboardPage.tsx`；見[首拆驗收](work/dashboard-extraction/VERIFICATION.md)，已正式發布 | `/api/transactions`、`/api/children`；`transactions`、`children` | 依人物篩選；餘額與資產分布會讀投資資料 |
| 股票投資 | `features/investments/InvestmentsPage.tsx`、`InvestmentEditDialog.tsx`、`browser/`；`App.tsx` 接線；計算保留 `utils/investments.ts` 與 `portfolio.ts` | 原API保留；`/api/agent/stocks/*`專用查詢與MCP，0026–0027成交稽核／併發版本 | 使用既有人物；[價格同步 Worker（服務授權已修復）](qa/stock-price-sync-auth-release-review.md)；帳務總覽會讀投資結果；Hermes獨立唯讀／記錄憑證，只新增已成交BUY／SELL，並有[受確認的本機記憶](features/hermes-stock-memory.md)；不開舊筆修改、刪除或程式操作，[記錄規格](features/hermes-stock-recording.md)／[驗證狀態](qa/hermes-stock-recording-review.md)／[參數更正](qa/hermes-stock-parameter-teaching-review.md) |
| 家庭現金 | `App.tsx` 的 `FAMILY_CASH` | `/api/family-cash-records`；`family_cash_records` | 存入／取出、操作人紀錄；不是生活開支帳本 |
| 家庭行事曆 | 仍在 `App.tsx` 的 `CALENDAR` 及全域事件視窗；[畫面拆分 Implementation v1](work/calendar-extraction/IMPLEMENTATION.md)，尚未搬移 | `/api/calendar/*`、`/api/telegram/process-due`；`calendar_*`、`shortcut_ai_drafts` | Google Calendar、Telegram、AI、捷徑、午夜順延 Worker |
| 家庭共同記帳 | `features/household-ledger/`，正式網站選單獨立入口 | `/api/household-ledger/*`、0021–0024獨立表；正式6516478／5147e865，17筆帳目及既有收據／記憶保留；[最新發布驗證](qa/website-auth-production-review.md) | 獨立資料、家庭授權、報表與分類；Frankfurter快照；共用30天網站session，正式本人登入／第二帳號及新版實照／語音分類品質待驗 |
| 共用網站基礎 | `App.tsx`、`components/AppLockOverlay.tsx`、`utils/storage.ts`；新增 `features/auth/` | 登入、app-lock、settings、verify-hidden-key；新增 `/api/auth/*` 及0025登入表 | 導覽、登入、鎖定、裝置偏好與人物管理；30天伺服器登入已正式6516478／5147e865，見[發布驗證](qa/website-auth-production-review.md)，不是獨立記帳帳本 |

注意：既有收支與投資本來就有計算關聯，不能因新模組獨立而假設舊模組互不相干。新記帳不加入這組關聯。

2026-12-08：家庭共同記帳另納入拍發票／花費截圖、逐品項分類及核對入帳；目前有選圖與範例核對原型，影像 AI 端點、核對與整批保存已接入程式，完成模擬本機檢查及一張合成單據的真實staging端到端驗證；分類建議與錯誤提醒留有改善項目，實際單據與手機仍待驗收。詳見[拍照記帳規格](features/household-ledger-receipts.md)。

## 共用整合與外部使用者

- Excel 匯出在 `App.tsx`，目前輸出 Children、Transactions、Investments、FamilyCash、Prices。
- `/api/backup/export` 是另一條備份入口，目前未涵蓋家庭現金、行事曆與完整美股／匯率欄位，不能當成全站完整備份；動資料庫前需核對實際備份範圍與還原方式。
- QuantDinger 已使用 `/api/investments`、`/api/prices`、`/api/settings` 的只讀整合；重構時保留契約。
- Pages 前端與 Functions 共用發佈；兩個 cron Workers 各自發佈。同一網站內的資料邊界不能代替部署回歸檢查。

## 第二大腦的紀錄方式

| 層級 | 落點 | 維護內容 |
| --- | --- | --- |
| 網站專案 | `KidsLedger/專案工作流程.md` | 全站方向、跨模組決策、目前主線、發佈摘要 |
| 模組索引 | `KidsLedger/功能地圖.md` | 模組用途、狀態、關聯與功能筆記入口 |
| 活躍功能 | `KidsLedger/功能/<功能名>.md` | 已確認需求、待決事項、驗收結果、下一步；連回工程文件 |
| 工程來源 | 本 repo `docs/` | 程式落點、API／資料契約、重構與驗收計畫 |
| Agent 接棒 | Muse `SESSION-HANDOFF` | 下次先讀哪裡、必須記住的少量限制 |

既有功能先收在功能地圖，輪到開發或維護時再建立個別筆記，避免一次產生大量空文件。功能筆記不等於新 Codex 專案或新 repository。

新增功能或改變資料關聯時，同步修正本表；每次驗證與上線則更新受影響功能筆記及 cockpit 摘要。

2026-12-09接續：家庭商品分類記憶（不記店家）、報表兩層圖形點擊及精簡手機標題已完成實作與本機驗證，已部署staging da85029／ea38811b；最新驗證狀態見[驗收紀錄](qa/household-ledger-classification-report-review.md)。


2026-12-09新增輸入方式：家庭帳本staging `dcf56f6`／`06fdf306`已加入RMB→CNY、照片補充說明及語音→校訂文字→AI草稿→核對保存。仍使用原家庭帳本API／表、OpenAI及Frankfurter，無新migration、無音訊保存；正式仍6c90c73／8c382bbc。58資料/API／adapter及模擬UI、9線上隔離通過，真實iPhone／模型待測。詳見[本輪驗證](qa/household-ledger-voice-context-review.md)。


2026-12-10：語音自動分類補正staging `ccaad7d`／`42af0054`，只從目前啟用大小類選擇，無自動新增分類或migration；未適合者由人確認。63資料/API、分類記憶UI與9線上隔離通過；正式版本不變，[複驗紀錄](qa/household-ledger-voice-classification-review.md)。

2026-12-11：使用者確認測試站30天登入後，正式發布`6516478`／`5147e865`；也包含前述RMB、照片補充與語音分類。原22表／17帳目內容一致，QuantDinger只讀client已相容並真實讀取通過；本人正式登入／第二人及實體Passkey仍待確認，[發布紀錄](qa/website-auth-production-review.md)。
