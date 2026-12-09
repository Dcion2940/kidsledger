---
title: 家庭帳本正式發布與真實帳目搬移
date: 2026-12-09
status: production-deployed-authenticated-ui-pending
---

# 正式發布結果

使用者明確指示「可以，請正式發布」。依新指示完成正式設定、0021–0024新表、真實帳目搬移及完整Pages發布；第二帳號仍未實測，如實列未解，不將mock或發布成功當作整體實機驗收通過。

- 正式網址 https://kidsledger.pages.dev；production deployment `8c382bbc-a80d-47fd-a131-dfb9398cf70b`，runtime commit `6c90c73`、branch metadata main，前端入口 `/assets/index-ZvNtFdAY.js`與正常build逐位元相同。
- 原四功能與家庭帳本共用原網站；Production DB `d6398891-6dc1-454d-b7d5-6e049fcd5aba`、家庭ID family，Preview DB仍`b709d7ef-45d0-4564-91b4-cf36a7030b8d`及staging-family，不交換binding。
- 僅新增家庭ID與原已確認兩位家人的名單secret；原OPENAI、App Lock、Calendar等secret均保留。Cloudflare在設定修改後清除衍生wrangler_config_hash，已確認只有此metadata及兩個預期變數差異，不是其他設定遺失；正式deploy重新管理其hash。
- 保留15筆真實帳目、2收據、15分類記憶、1類別、1版本、3operation及2用量；排除已知2筆合成QA及其關聯，重複商品不合併。所有選取欄位除household_id外與核對快照相同，Preview8表仍完全一致。
- 新資料以外的既有收支／投資／家庭現金及其他業務資料保持一致。開啟原網站觸發既有自動USD/TWD更新時間與Calendar access-token refresh；參考匯率數值、Calendar身分與scope集合未變。這些認證／快取metadata不宣稱逐位元未變，沒有為了讓hash相同而覆寫正常更新。

## 驗證與備份

| 範圍 | 結果 |
| --- | --- |
| 發布前兩環境完整備份、本機還原 | PASS：Production14表／Preview22表、integrity=ok；最新資料與核對候選相同；Time Travel查詢重試後成功私有保存 |
| 正式schema與匯入 | PASS：8個新表全部空表後才匯入，逐表比對每一欄；原始SQL hash符合審閱manifest，不執行舊migration或OR REPLACE／IGNORE |
| 舊資料比對 | PASS：REST對REAL欄位的整數／小數JSON編碼按SQLite型別正規化，無金額四捨五入或容差；業務欄位一致，既有認證／匯率metadata正常更新另列，不掩蓋差異 |
| 正式HTTP與資產7項 | PASS：入口200、原children/settings200、新帳目／分類／parse未登入401、空解鎖請求400，前端JS內容與正常build完全相同；未觸發排程或真正影像辨識 |
| 實際正式版導覽 | PASS：Chrome確認原四入口與新增「家庭帳本」，原Calendar顯示雲端同步正常；沒有繞過App Lock |
| 第一帳號解鎖後家庭帳本讀寫 | BLOCKED：已有Google登入，但目前瀏覽器停在既有鎖定畫面，Passkey尚未完成；需本人解鎖後續驗證，不將15筆D1核對當作已通過實際UI讀寫 |
| 第二真實帳號與新版實照 | NOT TESTED：沿用上輪未解；原staging實照經驗與本機mock不等於正式新照片通過 |
| 發布後完整SQL備份及還原 | PASS：22表、含15家庭帳目、integrity=ok。完整SQL與SQLite均私有0600、目錄0700，不入git |

本機正常build／typecheck及Functions型別本輪重新通過；51資料/API、7搬移與23正常UI的準備期結果見[上線準備](household-ledger-production-readiness.md)，未因正式發布重複宣稱為真實兩帳號驗收。未push／merge，未發布價格或Calendar專用Worker；本輪PM直接檢查，未啟新代理。

[安全證據](household-production-release/release-proof.json)。私有備份、完整列、設定payload及日誌位於`tmp/production-release-20261209/`；其中下載資訊或secret不得複製進公開紀錄。

## 後續與回復

正式版已生效；下一步由本人用既有密碼／Passkey解鎖保留的正式分頁，驗當月及全期間帳目、報表、開啟修改並取消及重新整理。第二帳號另驗同帳本。若需正式新增／刪除測試帳，要明確區分測試紀錄，不能動既有真實帳。

前版正式deployment `1e29571b-e7d5-4acf-a3e5-1f52131bfb02`為Pages回復點；新家庭資料保留。未執行Pages rollback或D1 Time Travel restore；DB整體還原需另核對資料損失範圍，不能因UI問題覆蓋其他模組後續帳目。
