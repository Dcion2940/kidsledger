# B3 報表畫面正式發布 — 2026-12-27

使用者先回覆「手機測試通過」，再明確授權「將 B3 正式發布，完成部署後驗證，保留原有資料與其他功能不變」。B3已實作／本人手機驗收／正式部署。

- 正式：https://kidsledger.pages.dev/ ，固定版 https://1e455ad1.kidsledger.pages.dev/ 。
- deployment：`1e455ad1-a47d-445b-8321-3fa01ec48e38`，production／Pages main direct-upload，沒有合併GitHub main。
- 部署產品commit：`b01d5ae022cb0728c96b566cae15fa8557947c7e`；功能分支codex/household-ledger-reports-b3。
- 已驗收Preview：`0897c4c1-b315-4a6c-8a26-1899c36c10e0`，https://staging.kidsledger.pages.dev/ ，本輪保持。
- 前版回復點：`1b6ad282-2a5a-4fe6-a6fc-37306069ae0b`，https://1b6ad282.kidsledger.pages.dev/ 。無migration，沒有執行回復或資料搬移。

## 範圍與驗證

產品相對已發布B2僅Page/presentationTypes/新增LedgerReportsView三檔及工程文件；App/API/Workers/schema/設定/依賴無diff。所有state/統計/handlers與ReportDrilldown原接線保持。完整production build，staging=false，沿用既有公開Google Client ID及完整五功能入口。

- npm run check型別/正式build exit0；原同SHA記帳66/A–F兩尺寸合成驗收與本人手機Preview驗收沿用，未重做B1/B2全矩陣。
- 原生acceptance_reviewer `/root/b3_reports_readonly_review`唯讀正式build閘門PASS_STATIC_PRODUCTION_BUILD_GATE：凍結三檔、五功能/原初始化/無測試站標示、Google ID及11檔manifest核對；未寫檔/部署/外部請求。PM負責正式發布及遠端/Chrome驗證。
- 正式alias/固定版22資產SHA符合建置；10匿名401保護通過（session不回user）。
- 正式D1、family、登入強制及價格同步trigger保持，production/preview功能設定前後相同（僅Wrangler config hash metadata可變），Preview版本及alias保持。
- 已登入Chrome重載新資產，部署前後帳單11筆精確呈現內容/期間/金額一致；報表環形/面積、Enter入口→大類小類→既有詳情hidden→返回同小類、共享篩選/錯誤clear及新增表單取消通過；最後報表大類/環形/支出、篩選收合、無草稿/面板。
- 其他功能最低唯讀比較：總覽摘要、持股表全文、家庭現金餘額同部署前，五功能入口完整；未按記帳/新增/修改/刪除/快速賣出或手動外部同步。

沒有migration、資料修改指令或正式帳目操作。資料保留證據為原DB/設定與源碼保持、畫面前後比較，不冒稱全資料庫匯出/完整network或serveraudit。正常應用讀取/既有背景服務維持；未重驗真OAuth/FaceID/麥克風、正式手機或新CRUD、行事曆外部同步/Telegram/AI/手動FX與股價更新。

完整證據：`/Users/milo/Documents/Codex/2026-12-27/kidsledger-reports-b3-production/REPORT.md`、RESUME.md及evidence/PRODUCTION-VERIFICATION.json、BROWSER-SMOKE.json、ASSET-SHA256.json、STATIC-PRODUCTION-REVIEW.md、SOURCE-PROTECTION.json。此檔屬發布後純文件提交，產品仍以上述b01d5ae為準，文件commit另記RELEASE.json。

四來源（OneDrive舊842da60/所有dirty與行事曆腳本、Downloads舊入口、B1來源82959c3、B2來源4eb3fb0）及原B3候選/證據保持。未套回正本、未合併GitHub main、未部署獨立Workers，行事曆拆分維持停止。
