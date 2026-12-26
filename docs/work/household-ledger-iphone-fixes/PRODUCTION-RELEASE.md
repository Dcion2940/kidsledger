# 家庭共同記帳第一批正式發布 — 2026-12-27

使用者已明確授權正式發布，且前一則已確認iPhone修正完成。

- 正式站：https://kidsledger.pages.dev/
- 部署：`2cc26bda-b8a8-4f29-b3f9-002fe9590d11`，固定版 https://2cc26bda.kidsledger.pages.dev/
- 產品提交：`f456b7732a35784675553860c83c4964c8dbec05`，包含`8abbe4a`表單拆分與`f456b77` iPhone修正。
- 前版：`956b91b`／`f1d8e50c-41c6-48f6-9803-7128d748115c`，保留供回復。
- 功能分支：`codex/household-ledger-iphone-fixes`。Cloudflare direct upload，branch main為部署目標，並非本輪另行合併GitHub main；遠端功能分支保留產品提交。

## 範圍與環境

以完整網站production build發布，`VITE_HOUSEHOLD_STAGING=false`，沿用既有公開Google Client ID；沒有上傳staging-only build或搬入測試帳目。記帳受控表單/型別拆分，Passkey載入與管理入口、語音interim/晚到事件與窄螢幕寬度修正。對上一正式產品提交，沒有Functions/API/Workers或migrations變更；行事曆只有既有文件，未發布拆分程式。正式D1、household family、登入保護與所有功能環境設定保持原狀，Preview亦未變更。未新增模型請求或付費。

## PASS

- 凍結來源正式build：TypeScript、Vite build、dashboard5/5；同一產品版本既有記帳66/66、登入14/14、股票25/25驗收沿用。
- 完整站合成Chrome6項：390新增/修改、再記一筆、Passkey入口與取消仍鎖、語音partial替換/final不重複/錯誤保留；390及1440主要分頁與原設定Passkey區。所有外部服務/實體裝置為合成，未改正式帳目。
- 正式alias及固定部署公開檔案SHA256逐一符合建置，環境為production且commit符合；entries、Passkeys、settings、investments及session匿名請求均401，沒有放寬登入。
- 實際Chrome既有登入工作階段：帳本資料與摘要正常、表單打10顯示10、語音入口來回保留草稿、返回未儲存、Passkey清單與管理入口正常。總覽/股票雲端同步正常且同人可用餘額一致。返回帳本重新載入成功。

## 限制與操作紀錄

正式站未再次建立實體Passkey或啟動麥克風，也未重跑全新Google OAuth；沿用本人先前同產品提交在Preview的iPhone驗收，正式Chrome驗收使用既有授權session。正式資料零新增/修改，真實儲存/修改/再記一筆沿用隔離Preview已通過的遠端CRUD驗收與相同未改API。

首次複製依賴未保留.bin symlink，造成tsc找不到路徑；修正副本symlink後check及build通過，未改套件。首次線上腳本誤期待匿名session200，既有API合約實際401；修正腳本預期後全部通過，未改產品或降低保護。原始錯誤與修正證據保留。

此發布不包含帳單第二批拆分，後續依Plan另行確認。OneDrive正本既有dirty文件/行事曆腳本完全保留，新發布worktree產品已提交。詳細證據：`/Users/milo/Documents/Codex/2026-12-27/kidsledger-iphone-fixes/outputs/production-f456b77/`。
