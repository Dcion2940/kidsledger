# B2 帳單畫面正式發布 — 2026-12-27

使用者於隔離Preview後回覆「測試沒問題，請繼續」，據此記錄本人Preview複驗通過並授權正式發布。B2現在為已實作、已驗收、已部署。

- 正式：https://kidsledger.pages.dev/ ，固定版 https://1b6ad282.kidsledger.pages.dev/ 。
- deployment：`1b6ad282-2a5a-4fe6-a6fc-37306069ae0b`；environment production / branch main（Pages direct upload，不是另行合併GitHub main）。
- 部署產品：`5bc697cdbc52e6057763d81e196f5d004ae7fdeb`，GitHub分支 `codex/household-ledger-bills-b2`。工作區 `/Users/milo/Documents/Codex/2026-12-27/kidsledger-bills-b2-integration/worktree`。
- 已驗收Preview：95f327a8-e87c-478f-b094-d080e44fd842，https://staging.kidsledger.pages.dev/ 。Preview設定保持。
- 前版回復點：`2cc26bda-b8a8-4f29-b3f9-002fe9590d11`，https://2cc26bda.kidsledger.pages.dev/ ，產品f456b77；本次無migration，沒有資料搬移或回復需求，未執行回復。

## 範圍與通過證據

完整站正式build，VITE_HOUSEHOLD_STAGING=false、沿用既有公開Google Client ID。相對上一正式產品f456b77，產品只改Page/presentationTypes/新增LedgerBillsView；其餘為工程文件。App/app/Functions/Workers/migrations/Wrangler配置無差異；不部署獨立Workers或改API/schema。

- 本輪npm run check（型別+正式build）exit0；原三檔SHA與66記帳/390、1440六組合成驗收沿用同候選，沒有重做B1。
- Codex子代理 `/root/b2_preview_readonly_review` 唯讀發布閘門PASS_STATIC_PRODUCTION_BUILD_GATE：正式五功能入口/false常數、非staging文案、公開Google設定、三檔SHA、禁止範圍無diff及dist完整11檔SHA均核對。其未連網或部署；主Codex負責發布與遠端驗證。
- 正式alias/固定版22項公開檔案SHA符合建置，含11檔×2網址；10項匿名保護（auth/session、entries、Passkeys、settings、investments×2）均401，session不回user。
- 遠端實際production DB仍d6398891-6dc1-454d-b7d5-6e049fcd5aba、family、登入強制；非staging-only。正式/Preview功能設定前後相同，僅允許Wrangler config hash metadata差異。沒有正式帳目新增/修改/刪除或DB migration。
- 已登入Chrome reload後：完整五功能入口、帳單/趨勢、無結果篩選、報表共享條件/展開、清除後恢復原列表、新增表單取消、既有帳目詳情/返回通過，最後回帳單、篩選收合、無草稿。未點儲存或操作外部AI/FX/FaceID/麥克風。

詳細證據：本包BUILD.json、ASSET-SHA256.json、STATIC-PRODUCTION-REVIEW.md、PRODUCTION-VERIFICATION.json、BROWSER-SMOKE.json；持久包 `/Users/milo/Documents/Codex/2026-12-27/kidsledger-bills-b2-production`。

## 限制與過程

正式端未新建帳目、重做新OAuth、實體Safari/FaceID/麥克風或真AI/FX。本人對同產品Preview的驗收與既有本機證據保留，不把正式唯讀smoke冒稱完整新遠端寫入或裝置測試。

發布前舊Cloudflare OAuth直接GET回Authentication error，官方Wrangler刷新既有授權後同一步通過，未擴權或改服務設定。首次資產檢查使用/index.html遇正常308；改查canonical /後SHA全通過，原驗收腳本/事件保留，未改產品或重部署。

Downloads舊入口、OneDrive正本842da60的HEAD/分支/index/所有原dirty與行事曆腳本、發布來源82959c3完全保持；B2產品分支保留。此文件為發布後純文件提交，不改部署產品commit；詳細doc commit另記RELEASE.json。未合併GitHub main或套回正本，行事曆拆分仍停止。
