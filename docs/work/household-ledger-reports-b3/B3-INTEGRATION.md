# B3 報表畫面獨立本機整合

本次使用者授權：把已驗收B3三檔導入獨立本機分支、核對及測試後提交。未授權push/merge/套回正本/部署/migration。

- 分支：`codex/household-ledger-reports-b3`。
- 工作區：`/Users/milo/Documents/Codex/2026-12-27/kidsledger-reports-b3-integration/worktree`，獨立repo，無連回來源的可寫symlink；未設定遠端，避免推送回唯讀本機來源。
- 唯讀來源：B2發布HEAD `4eb3fb04cb7cd8ca72a2ac84739748a3a5cb55f6`／產品 `5bc697cdbc52e6057763d81e196f5d004ae7fdeb`，原來源乾淨保持。
- 已驗收候選：`/Users/milo/Documents/Codex/2026-12-27/kidsledger-reports-b3/candidate`；Implementation v1 SHA256 `9aae47562e3747e72ac35d8570811b219d54e0468c84ed2d7cb50e12f314c46a`。

三個產品檔逐位元符合已驗收候選：

| 檔案 | SHA256 |
| --- | --- |
| LedgerReportsView.tsx | `d847721d141a2326ea53ab86a5ec327eb599c7716bae7caa3cbc2b9d7343f10a` |
| presentationTypes.ts | `6865acf80f834a381453121ea58ca5c7a5d3ff4bb3789c91f7b843c713d54938` |
| HouseholdLedgerPage.tsx | `d487e7466bf0414e70ac3d9b27d30dc7a6d60f2a117000d476679fff8499886e` |

`git diff --check`、`npm run check`、`npm run test:household`(66/66)均exit0；完整dist 11個檔案SHA符合已驗收候選。B3六組390/1440離線驗收與獨立審查沿用同SHA證據，未重跑B1/B2或擴大矩陣；額外hidden補驗16px視覺等價判讀與原始失敗仍留原包。

本次PM負責三檔複製/驗證與提交準備；同一原生Codex唯讀審查者`/root/b3_reports_readonly_review`負責獨立整合閘門，不修改產品。原製作代理不再寫入；沒有外部CLI模型/付費fallback/Hermes/本地Coding。

完整整合命令、獨立閘門、來源/原候選保護及最終commit記錄：`/Users/milo/Documents/Codex/2026-12-27/kidsledger-reports-b3-integration/VERIFICATION.md`、RESUME.md與evidence。原產品驗收：`/Users/milo/Documents/Codex/2026-12-27/kidsledger-reports-b3/VERIFICATION.md`。

狀態：B3已實作、已本機合成驗收、本機整合提交；不是已推送或部署。實體iPhone/Safari與遠端B3未測。OneDrive舊842da60與全部dirty/行事曆腳本、Downloads舊入口、B1/B2發布來源及原B3候選/證據保持。下一步另行授權推送並安排隔離Preview；正式仍沿用B2既有1b6ad282，本輪未查雲端。行事曆拆分維持停止。
