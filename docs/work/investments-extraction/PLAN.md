# 股票投資模組拆分 Plan

日期：2026-12-21（台北）
狀態：Plan；未撰寫 Implementation、未實作、未部署
工程基準：OneDrive 正本 `codex/family-hub-structure` @ `f7f442c`（開工時乾淨）

## 目的與使用情境

帳務總覽已完成首拆和本機驗收。第二拆選「股票投資」：讓維護成交、持倉與行情的人可以從 `features/investments/` 找到網頁入口、資料操作與股票介面，減少修改股票時必須穿越 `App.tsx` 的範圍。家人仍從原分頁切換人物，查持倉及成交、記錄台美股買賣、編輯或刪除舊紀錄、手動同步股價。總覽從開站就能顯示相同的可用餘額和資產分布，匯出也不依賴是否曾打開股票頁。

## 現況與拆分方向

| 責任 | 基準現況 | Plan 建議 |
| --- | --- | --- |
| 股票介面 | `components/InvestmentRecord.tsx` 有買賣表單、持倉及歷史；編輯視窗、同步提示與操作在 `App.tsx` | 搬股票頁及專屬編輯視窗；核對原掛載、切頁、切人、鎖定、手機滾動的行為 |
| 成交與行情資料 | `App.tsx` 持有兩份集合（investments、prices），管理讀取、本機備援、空成交庫 bootstrap、成交 CRUD、買入補行情及手動同步 | 同一資料來源由股票模組管理，生命週期仍與既有網站載入一致。App 負責共用 session、人物、初始化協調與同步指示，總覽／Excel 取得同一份資料；保留提示及更新時間點 |
| 跨功能依賴 | 總覽讀成交、行情及匯率；股票頁反向讀總覽算好的可用餘額；設定視窗也能刷新匯率；Excel 讀全體股票資料 | 由 App 組合資料和餘額，避免兩功能互匯 UI 或互呼 API；匯率參考值仍歸全站設定，成交匯率及行情匯率維持原用途 |
| 可共用純計算 | `portfolio.ts` 已供股票 UI 及 Hermes Functions 共用；`utils/investments.ts` 亦被總覽和 Functions 使用，總覽另有其既有計算口徑 | 維持純計算 API 和路徑；股票獨有的序列檢核可搬，總覽口徑不合併；Functions 不得從瀏覽器入口間接匯入 React 或 localStorage |

## 已決定的範圍

- 同一網站、repo、Pages、路由與分頁識別。僅移轉網站股票功能責任；保留使用者看見的操作、金額和錯誤提示、現行請求與寫入語意。
- 保留 `/api/investments`（含單筆與 bulk-upsert）、`/api/prices`（含補行情與手動同步）及 `/api/settings` 既有契約。QuantDinger 的 URL、唯讀授權、狀態碼和回應契約不變；Hermes 的三查詢與兩記錄工具、授權、prepare/record、併發保護及記憶配置不改。
- 不變更 D1、migration、資料、前後端授權、Worker、行情來源、排程、匯率政策或前端交易算式。不新增功能，不拆其他頁，不要求部署帳務總覽才開始。
- 現行寫入失敗、本機資料備援、初始化及同步狀態的行為先留存證據。若要調整樂觀更新失敗處理、取消請求、按股票分頁延遲載入或改為局部錯誤指示，另列行為變更。既有 cache bootstrap 可能寫入，禁止用正式資料跑驗收。

## 建議順序與 Implementation 待確認

1. **先固定比較基準。** 用同一份合成資料在 `f7f442c` 記錄頁面、數字、網路請求和關鍵副作用。先遷移股票頁、編輯視窗及股票獨有的驗證，保留資料接點。確認 UI 行為及視窗狀態未因重掛載改變。
2. **再遷移資料操作。** 把股票讀寫、cache 和手動同步放到功能邊界內，保留網站載入時機與單一資料來源。API、狀態與 UI 不必集中於同一檔；每步可獨立對照及回復。
3. **Implementation 須釘清接線。** 明確列出共用初始化、安全登入／鎖定邊界、同步狀態映射、手動同步既有 headers 如何傳遞、以及 Excel／總覽的唯讀介面。釐清新增首筆買入時補行情與成交寫入順序、空清單 bootstrap、失敗後的 cache 與 UI 結果。建議沿用目前載入順序，不新增全站載入請求。若證明搬移必須改時序、權限、計算或契約，先回到設計縮小範圍。

## 驗收標準

| 項目 | 通過條件 |
| --- | --- |
| 成交與計算 | 同一合成資料的前後結果一致：多人物、台股零股、美股費用／成交與行情匯率、FIFO／最低成本／指定批次、部分賣出、拒絕超賣、缺行情／匯率、空資料。逐項比對股數、剩餘批次、成本、現值與已／未實現損益（含缺值呈現） |
| 寫入與同步 | 隔離完整站實測新增、編輯、刪除；比對本機快取、API 請求與 D1 結果。新買入的缺價佔位不重複，賣出副作用不變；驗證手動更新成功、略過、失敗、重載，及空 D1／cache／API 失敗備援；隔離行情同步用 stub 或測試 Worker |
| 跨頁回歸 | 沒進股票頁時總覽及 Excel 也可用；成交／行情更新後同步反映，總覽各人物餘額／資產分布、Excel 工作表及資料欄位等價。桌面、窄手機、編輯視窗、切換人物與分頁、鎖定／解鎖和登出照舊 |
| 外部契約 | 以測試身分核對 QuantDinger 三條 GET 的欄位和授權；跑 Hermes 讀取／記錄／重試與價格同步測試，保留 Functions 對純計算的相容性；價格及登入回歸不變 |
| 工程與隔離 | `npm run check`、`test:dashboard`、`test:stocks`、`test:prices`、`test:auth`、`test:household`；Functions 獨立檢查，若碰共用 Worker 依賴則另外檢查 Worker 並重審範圍。合成寫入只在本機或確認 D1 及外部副作用隔離的完整站，不能只憑 staging URL。驗收分列通過、失敗、阻塞及未測，未測的實機 Safari／遠端不可標通過 |

來源：[既有遷移計畫](../../modularization-plan.md)、[功能地圖](../../feature-map.md)、[總覽首拆驗收](../dashboard-extraction/VERIFICATION.md)、[Hermes 查詢](../../features/hermes-stocks.md)、[Hermes 記錄](../../features/hermes-stock-recording.md)、[股價同步發布核對](../../qa/stock-price-sync-auth-release-review.md)。

下一步：依本 Plan 起草同目錄 `IMPLEMENTATION.md`，產出檔案、依賴和各步驗收的明確規格。Implementation 就緒後，另開 Coding session。
