---
title: KidsLedger 家庭網站模組化計畫
type: engineering-plan
date: 2026-12-07
updated: 2026-12-21
tags: [kidsledger, architecture, refactor]
status: planned
---

# 家庭網站模組化計畫

## 現況與方向

盤點基準：`1a1fe74`，`App.tsx` 5,918 行。多個模組的資料載入、狀態、計算、導覽和編輯視窗集中於同一檔案；桌面與手機導覽各自列出功能。新增功能容易碰到共同流程，文件也尚未依模組索引。

採同一 repo、同一 Pages 專案的模組化架構。保留既有名稱、網址、API、資料與操作習慣。先建立管理與工程邊界，新功能直接採獨立模組，再逐次搬移既有功能；每次搬移維持行為一致。

## 程式結構（家庭帳本與導覽已建立；舊模組遷移仍是目標）

```text
App.tsx                       # 最終保留網站組裝與共用 session
app/                          # 導覽定義、網站外框、模組載入邊界
features/
  household-ledger/           # 第一個採新結構的獨立功能
    HouseholdLedgerPage.tsx
    api.ts                    # 只呼叫自己的 server endpoints
    types.ts
    hooks/                    # 自己的載入、儲存與錯誤狀態
    components/
  child-ledger/               # 既有模組後續逐一搬入
  investments/
  family-cash/
  calendar/
shared/                       # 確實被多模組使用的 UI 與共用契約
functions/api/                # 保留 Cloudflare 路由慣例
migrations/                   # 保留 append-only 歷史
docs/features/                # 各功能的工程規格
```

`app/navigation.ts` 與 `features/household-ledger/` 已建立並加入 TypeScript coverage；`shared/` 和其他既有模組的搬移尚未開始。新增 Functions 以 `tsconfig.household-functions.json` 獨立檢查，舊 Functions 另完成整包編譯；未改 Workers。

## 分階段工作

| 階段 | 工作與完成條件 | 狀態 |
| --- | --- | --- |
| 0：管理基準 | 功能地圖、Secondbrain 層級、共同記帳邊界、後續工作順序可查；不動 runtime | 已完成文件／管理基準整理 |
| 參考與原型 | 依使用者錄影拆解首頁／新增支出／完整帳單／報表，建立可操作的獨立預覽，記錄需求及檢查結果 | 已建立[原型](prototypes/household-ledger.html)；實際模組另完成本機接入，原型不連正式資料 |
| 1：新模組接入 | 定義共同記帳的輸入／成員規則；建立獨立模組與端點；抽出供桌面及手機共用的導覽定義，保留舊 tab id、預設頁與記憶頁面行為 | 手動保存、家庭驗證、匯率快照與導覽接入已實作／本機檢查；未部署；AI 待接 |
| 2：新模組驗收 | 獨立測試 DB、測試外部服務／副作用、模組錯誤邊界、獨立載入狀態、功能驗收與原功能回歸 | 待實作 |
| 3：既有模組遷移 | 先拆帳務總覽；每次保留既有行為，只搬一個功能的責任並獨立驗收與提交 | 帳務總覽已實作並通過[本機驗收](work/dashboard-extraction/VERIFICATION.md)，未部署；下一個功能待選 |

2026-12-21 決定：[開工選單按功能、子題可直達，程式按責任拆分](development-workflow.md#kidsledger-開工)。家庭現金是曾討論的候選；投資與帳務總覽有既有計算關聯，行事曆牽涉外部整合。選定首拆功能及順序前，先以實際維護需求比較；本次先建立開工規則，未選定或開始結構遷移。

### 首拆：帳務總覽（Plan）

2026-12-21 後續決定：首拆帳務總覽（`DASHBOARD`）。家庭現金使用頻率最低，未來可能隱藏，先保留原樣；是否隱藏是另一次產品決策。其餘遷移順序未定。

- **目標**：讓維護帳務總覽可從自己的功能入口開始，保留目前人物選擇、收支、可用餘額、資產分布與帳目操作。
- **現有接點**：`App.tsx` 的 `DASHBOARD`、`components/TransactionForm.tsx`、`/api/transactions`。可用餘額包含投資淨流入／流出，圖表讀取持倉、行情與匯率。帳務總覽也有既有 AI 建議。
- **邊界**：本輪只做結構搬移。保留金額口徑、登入、全站載入、Excel 匯出、API、資料與導航行為；先保留帳務總覽的現有投資計算結果，不順手合併演算法或調整股票功能、QuantDinger 契約。
- **驗收**：以相同的合成資料比較搬移前後各人物的收支、可用餘額、股票市值與圖表，涵蓋無資料、台股、美股、部分賣出與缺報價等情境。回歸新增／編輯／刪除、人物切換、手機操作及股票頁讀取；需要寫資料時使用本機或確認隔離的完整站測試環境。
- **首拆結果**：已依[帳務總覽 Implementation](work/dashboard-extraction/IMPLEMENTATION.md)完成搬移與本機驗收。首拆提交後即可開始下一個功能的 Plan，先選功能、界定接點與回歸範圍；Plan 可在正式部署前進行。下一個功能尚未選定。

不要求先搬完舊功能才能做共同記帳。也不能把只新增目錄當成已隔離：資料、effects、錯誤處理與讀寫權限都要有邊界。

## 模組接入契約

- App 只傳入必要的 session／顯示脈絡；人物選擇不套用到家庭共同記帳。
- 模組有自己的 API client、型別、資料狀態、錯誤及重試；新模組失敗時不能把整站顯示為同步失敗。
- 模組有自己的錯誤邊界；鎖定與登出能停止或清除尚未完成的請求和敏感畫面狀態。
- 優先按需載入新模組資料；不可把新模組併進既有全站 `Promise.all`，造成單一錯誤牽連其他模組。
- 重用網站登入不等於 API 已有完整授權。實作新端點時須驗證伺服器端身分與可操作家庭範圍，不能只相信 client 傳入的 email 或畫面鎖定。
- 共用元件保持通用；只有實際共用的東西才抽出，避免先建立大型框架。

## 發佈與隔離

- staging 網址已有歷史紀錄；本輪未讀取 Cloudflare 線上設定。`wrangler.toml` 只列出一組 DB，尚無 staging DB 隔離證據。
- 在任何有寫入的驗收前，確認 preview 的 DB 與正式 DB 不同；Google Calendar、Telegram、cron 與 OAuth callback 也要使用測試對象或明確停用相關副作用。
- 既有初始化有 localStorage bootstrap 寫入，不能把「只打開測試畫面」視為純讀取。
- 每次只做一個可回復變更；記錄 commit、測試結果及部署網址。動 schema 前核對完整備份；新 migration 只新增所需結構。
- 回退程式不等於回退資料庫；採與舊程式相容的新增 schema，避免依賴刪表才能回退。

## 每次改動的驗證

只改工程文件時，核對連結、路徑、狀態與 `git diff --check`。有程式改動才執行 `npm run check` 及必要的 API／資料測試。

新增共同記帳時，測試金額／日期／權限驗證、儲存失敗不假成功、多人更新不靜默覆蓋，以及舊資料和統計不變。修改 App 外框時，回歸四個既有分頁、手機導覽、登入鎖定與設定；修改投資／共用 API 時另檢查 QuantDinger 契約。
