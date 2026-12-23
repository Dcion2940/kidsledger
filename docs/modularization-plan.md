---
title: KidsLedger 家庭網站模組化計畫
type: engineering-plan
date: 2026-12-07
updated: 2026-12-23
tags: [kidsledger, architecture, refactor]
status: active
---

# 家庭網站模組化計畫

## 現況與方向

2026-12-23 現況：首拆帳務總覽及第二拆股票投資已正式上線，產品基準為 `956b91b`、部署 `f1d8e50c`；本輪輸入文件基準 `eb29d7c`，`App.tsx` 5,122 行。第三拆已選家庭行事曆，畫面責任的 Implementation v1 已就緒，未實作。下段是最初盤點的歷史背景。

盤點基準：`1a1fe74`，`App.tsx` 5,918 行。多個模組的資料載入、狀態、計算、導覽和編輯視窗集中於同一檔案；桌面與手機導覽各自列出功能。新增功能容易碰到共同流程，文件也尚未依模組索引。

採同一 repo、同一 Pages 專案的模組化架構。保留既有名稱、網址、API、資料與操作習慣。先建立管理與工程邊界，新功能直接採獨立模組，再逐次搬移既有功能；每次搬移維持行為一致。

## 程式結構（已存在與目標分開標示）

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
  dashboard/                 # 已拆畫面與計算；載入／寫入仍由 App 接線
  investments/               # 已拆股票畫面、編輯與 browser 資料操作
  auth/                      # 已有 session 與裝置元件；共用鎖定仍部分在 App
  family-cash/               # 目標，未搬移
  calendar/                  # 目標，第一階段 Implementation 就緒，未搬移
shared/                       # 確實被多模組使用的 UI 與共用契約
functions/api/                # 保留 Cloudflare 路由慣例
migrations/                   # 保留 append-only 歷史
docs/features/                # 各功能的工程規格
```

目前已有 `app/navigation.ts`、家庭帳本、帳務總覽、股票與部分 auth 模組；`shared/` 僅作確實共用責任的未來目標。前端 feature 目錄已納入 TypeScript。Functions 與 Workers 仍按各自範圍驗證，不能以畫面搬移聲稱後端也完成重構。

## 分階段工作

| 階段 | 工作與完成條件 | 狀態 |
| --- | --- | --- |
| 管理基準 | 功能地圖、按功能開工、工程與筆記邊界 | 已建立；本輪同步實際進度 |
| 家庭共同記帳 | 新功能採獨立畫面／資料／API 邊界 | 已上線；歷史功能驗收見對應規格，不宣稱所有實機情境皆驗 |
| 首拆：帳務總覽 | 頁面、純計算、表單與互動；App 保留資料接線 | 已上線 `f7f442c`，現仍包含在正式版 |
| 第二拆：股票投資 | 頁面／成交編輯／browser API、快取及同步；共用鎖定修正獨立提交 | 已上線 `956b91b`，見[發布紀錄](work/investments-extraction/STOCK-PRODUCTION-RELEASE.md) |
| 第三拆：家庭行事曆第一階段 | 畫面責任分離，保留 App 資料及操作接線，不動外部整合 | [Implementation v1 就緒](work/calendar-extraction/IMPLEMENTATION.md)，未實作／驗收；交 Hermes 新 Coding session |
| 後續 | 行事曆資料層、共用網站基礎與全站整合等再評估 | 尚未排定；家庭現金低優先，不自動隱藏 |

下列日期段落保留歷史決策；目前狀態以上表為準。

2026-12-21 決定：[開工選單按功能、子題可直達，程式按責任拆分](development-workflow.md#kidsledger-開工)。家庭現金是曾討論的候選；投資與帳務總覽有既有計算關聯，行事曆牽涉外部整合。選定首拆功能及順序前，先以實際維護需求比較；本次先建立開工規則，未選定或開始結構遷移。

### 首拆：帳務總覽（Plan）

2026-12-21 後續決定：首拆帳務總覽（`DASHBOARD`）。家庭現金使用頻率最低，未來可能隱藏，先保留原樣；是否隱藏是另一次產品決策。其餘遷移順序未定。

- **目標**：讓維護帳務總覽可從自己的功能入口開始，保留目前人物選擇、收支、可用餘額、資產分布與帳目操作。
- **現有接點**：`App.tsx` 的 `DASHBOARD`、`components/TransactionForm.tsx`、`/api/transactions`。可用餘額包含投資淨流入／流出，圖表讀取持倉、行情與匯率。帳務總覽也有既有 AI 建議。
- **邊界**：本輪只做結構搬移。保留金額口徑、登入、全站載入、Excel 匯出、API、資料與導航行為；先保留帳務總覽的現有投資計算結果，不順手合併演算法或調整股票功能、QuantDinger 契約。
- **驗收**：以相同的合成資料比較搬移前後各人物的收支、可用餘額、股票市值與圖表，涵蓋無資料、台股、美股、部分賣出與缺報價等情境。回歸新增／編輯／刪除、人物切換、手機操作及股票頁讀取；需要寫資料時使用本機或確認隔離的完整站測試環境。
- **首拆結果**：已依[帳務總覽 Implementation](work/dashboard-extraction/IMPLEMENTATION.md)完成搬移、實機驗收及正式發布；第二拆股票亦已發布，第三拆為[家庭行事曆畫面 Plan](work/calendar-extraction/PLAN.md)。

不要求先搬完舊功能才能做共同記帳。也不能把只新增目錄當成已隔離：資料、effects、錯誤處理與讀寫權限都要有邊界。

## 模組接入契約

- App 只傳入必要的 session／顯示脈絡；人物選擇不套用到家庭共同記帳。
- 模組有自己的 API client、型別、資料狀態、錯誤及重試；新模組失敗時不能把整站顯示為同步失敗。
- 模組有自己的錯誤邊界；鎖定與登出能停止或清除尚未完成的請求和敏感畫面狀態。
- 優先按需載入新模組資料；不可把新模組併進既有全站 `Promise.all`，造成單一錯誤牽連其他模組。
- 重用網站登入不等於 API 已有完整授權。實作新端點時須驗證伺服器端身分與可操作家庭範圍，不能只相信 client 傳入的 email 或畫面鎖定。
- 共用元件保持通用；只有實際共用的東西才抽出，避免先建立大型框架。

## 發佈與隔離

- repo 已配置 Production／Preview 不同 D1；帳務總覽與股票驗收有隔離部署紀錄。這不代表任何新的驗收環境都已隔離：每次仍須核對當前綁定、合成資料、期限與外部副作用。
- 在任何有寫入的驗收前，確認 preview 的 DB 與正式 DB 不同；Google Calendar、Telegram、cron 與 OAuth callback 也要使用測試對象或明確停用相關副作用。
- 既有初始化有 localStorage bootstrap 寫入，不能把「只打開測試畫面」視為純讀取。
- 每次只做一個可回復變更；記錄 commit、測試結果及部署網址。動 schema 前核對完整備份；新 migration 只新增所需結構。
- 回退程式不等於回退資料庫；採與舊程式相容的新增 schema，避免依賴刪表才能回退。

## 每次改動的驗證

只改工程文件時，核對連結、路徑、狀態與 `git diff --check`。有程式改動才執行 `npm run check` 及必要的 API／資料測試。

新增共同記帳時，測試金額／日期／權限驗證、儲存失敗不假成功、多人更新不靜默覆蓋，以及舊資料和統計不變。修改 App 外框時，回歸四個既有分頁、手機導覽、登入鎖定與設定；修改投資／共用 API 時另檢查 QuantDinger 契約。
