# 家庭帳本正式發布方案

2026-12-09，使用者已確認新版目前可用、同意保留真實帳目，並明確指示「可以，請正式發布」。正式設定、schema、資料搬移及Pages production發布已完成，deployment8c382bbc／runtime6c90c73；第一帳號已由本人解鎖並驗讀取／報表、開啟修改後取消及重整；正式寫入、第二帳號及新版實照仍未測。實際結果見[正式發布驗收](../qa/household-ledger-production-release-review.md)。

## 固定邊界

- 專案仍為kidsledger，正式網址沿用https://kidsledger.pages.dev，完整正常版包含原四模組與新家庭帳本；不把staging專用前端或隔離旗標發到正式站。
- Production DB仍為`d6398891-6dc1-454d-b7d5-6e049fcd5aba`，Preview仍為`b709d7ef-45d0-4564-91b4-cf36a7030b8d`，不得互換binding。
- Production家庭ID明定`family`，Preview維持`staging-family`；只重映射新帳本資料列的household_id，不改帳目ID、批次ID、金額、分類、操作者、時間或JSON快照。
- 正式現有OPENAI_API_KEY已配置，沿用原secret，兩位已確認成員另設HOUSEHOLD_LEDGER_MEMBERS secret；不覆寫或回讀其他secret。`wrangler.toml`明列正式家庭ID，Preview覆寫仍獨立；名單不進repo。
- 僅處理0021–0024四個新增schema。不能直接對正式環境跑整個歷史migration目錄，避免重套含重複0008的舊流程。

## 本輪已完成的準備

1. 正式及Preview完整SQL備份、本機還原、integrity_check=ok；正式Time Travel bookmark另存私有檔。備份是本機私有副本，沒有宣稱離機備援或執行遠端還原。
2. 依既有QA驗收紀錄及確定的entry／batch ID辨認2筆Family QA Store合成帳，不以店名模糊比對批次刪除。其餘15筆列入保留；重複商品行照原樣保留。
3. 連同2份真實收據快照、15筆分類記憶、類別設定、版本、必要operation及AI用量搬移。已刪帳目的operation tombstone保留以維持重送保護，沒有復活已刪帳；合成帳的收據、記憶、operation及專用FX quote排除。AI用量包含已發生的測試辨識成本，避免無聲重設每日限制。
4. `scripts/prepare-household-release.py`只能在本機讀取還原SQLite、輸出私有SQL／候選SQLite／manifest與核對頁，沒有網路或正式寫入能力。逐表比較新帳本選取欄位及原14表雜湊；只有household_id不同，其餘選取資料保持原值。
5. 7個離線搬移測試、51個資料/API測試、正常前端typecheck/build、Functions型別及完整打包、23個正常網站回歸通過。實機第一帳號可用由使用者確認；使用者明確回覆第二真實帳號尚未測試，不能用兩個mock帳號取代。

私有工作目錄`tmp/release-readiness-20261209/`已git忽略，目錄0700、備份／SQLite／含名單檔案0600；`candidate-reviewed/review.html`供使用者核對，SQL及真實明細不入git。安全驗證摘要見[上線前驗收](../qa/household-ledger-production-readiness.md)。

## 正式執行流程

1. 取得正式發布及資料保留的最後確認，明確記錄未測項。本次使用者在第二帳號尚未測的情況下仍明確指示發布，故依新授權執行，未測狀態不改為PASS；重新核對canonical deployment、DB binding及新表建立前不存在。
2. 若兩邊自本次備份後有任何變更，重新匯出備份／還原／產生候選，不使用過期manifest；正式寫入前再取備份與Time Travel點，保留目前正式deployment ID。不得在來源繼續變動時直接沿用舊清單。
3. 僅設定私有payload中的家庭ID與兩成員secret；再讀回確認其他設定及secret存在狀態未變。已存在的OPENAI／app-lock／Calendar等設定保持原樣。
4. 只把`candidate-reviewed/schema.sql`及`data.sql`匯入正式DB，先驗schema、再驗目標新表為空、再匯資料。SQL內不放BEGIN／COMMIT，不假稱REST／CLI匯入等於本機交易；若任何一步失敗就停止，不用OR REPLACE／IGNORE掩蓋部分寫入，也不先公開新版UI。
5. 讀回正式新表，依manifest核對每列欄位／ID／快照、筆數、日期總計與排除清單；檢查舊14表及schema，區分背景價格等合法更新與本輪不應發生的異動。正式資料不相符時先查原因，不自動回復整個DB。
6. 以正常`npm run build`產物及已提交版本發布Production main；不push／merge本地git分支，除非另有要求。核對入口資產、production environment、家庭權限、原四功能／設定、登入／鎖定／登出，及新帳本讀取／保存／重整／報表。實際測試新增帳若需清除，明確區分測試資料與真實帳目。
7. 再做正式完整備份，記錄production deployment、資料manifest、驗證及回復點；向使用者提供正式網址與剩餘限制。

## 回復

優先將Pages回復到本輪前的正式deployment `1e29571b-e7d5-4acf-a3e5-1f52131bfb02`，保留新增家庭表及新帳目供查核；舊版不使用這些表。Pages回復不等於資料庫還原。不得把Preview指到Production，也不得在未確認損失範圍時Time Travel覆蓋其他模組的後續更動。若需資料恢復，先在另一本機／新DB驗證完整SQL及資料範圍，再取得對應授權。

## 官方行為依據

- [D1 SQL與交易控制](https://developers.cloudflare.com/d1/sql-api/sql-statements/)：遠端不使用BEGIN／COMMIT；Workers batch才具其說明的交易保證。
- [D1匯入／匯出](https://developers.cloudflare.com/d1/best-practices/import-export-data/)：本專案沿用Wrangler SQL檔案匯入與完整匯出方式。
- [Pages設定來源](https://developers.cloudflare.com/pages/functions/wrangler-configuration/)：Wrangler設定檔需與目標Production配置一致。
- [Pages回復](https://developers.cloudflare.com/pages/configuration/rollbacks/)：回復目標為保留的正式deployment，Preview不能當作正式回復目標。
