# 帳務總覽首拆驗收｜2026-12-21

基準：OneDrive 正本 `codex/family-hub-structure`，`df45c2d`。Codex 在乾淨的產品基準上分兩步抽出純計算及畫面／互動。使用一般 Vite 完整站建置、全新的本機 Chrome 設定檔、合成使用者與 in-memory 的 API stub。AI、交易、行事曆與外部服務均隔離。Tailwind 用事先取回的公開腳本在本機供應；瀏覽器攔截其他外部請求。

| 驗收 | 結果 | 證據 |
| --- | --- | --- |
| 純計算 | PASS | `npm run test:dashboard` 5/5：人物隔離及流水順序、輸入不修改、同名跨市場、缺價、匯率回退、餘額符號與小數、零分布、FIFO／最低成本／指定批次、日期及 ID 順序、清倉。 |
| 完整站數值 | PASS | 原版、只抽計算版（1440px）、完成版（1440px 和 390px）比對。甲：可用 1,620、收入 10,000、支出 1,200、市值 8,460；圓餅合計 10,080，占比 16.1%／83.9%。乙：可用顯示 −300、收入顯示 500、支出 0、市值 130；占比 0.0%／100.0%。流水內容與順序一致。股票元件實收甲 1,620、乙 −299.75（乙卡片顯示 −300）。 |
| 收支操作 | PASS | 兩種寬度均驗新增、編輯取消與儲存、取消與確認刪除、重整。逐筆比對 POST／PUT／DELETE 的路徑、payload 與數量（2 POST、2 PUT、1 DELETE，包括單次失敗 PUT）。取消未發送寫入；失敗保留本機帳目並顯示原同步提示，未改 stub 資料，解鎖重讀後回到伺服器資料。 |
| 共用互動及匯出 | PASS | 觸發網站鎖定事件後，驗桌面密碼輸入及窄版數字鍵盤解鎖。驗股票、家庭現金、行事曆與總覽返回。讀取下載的 Excel 檔核對 `Transactions` 的欄位、所有人物資料與列順序。 |
| AI | PASS | 設定關閉無按鈕或請求；啟用後對乙只送一次原 POST，body 是乙姓名及乙的交易。驗忙碌文字、回覆與切頁保留。 |
| 自動檢查 | PASS | `npm run check`、`npm run test:auth`（14/14）、`npm run test:stocks`（25/25）、`git diff --check`。Vite 仍提示大型 bundle。 |
| 實機／遠端 | NOT TESTED | 實體 iPhone Safari、真實網站登入與外部服務、staging 和正式環境。本輪未部署、未推送、未寫正式資料。 |

本機重跑：在上述兩個基準各用 Node 24 執行 `npm ci` 與 `npm run build`，使用隔離的 Chrome、合成 API 資料與同一個瀏覽器腳本。當次腳本 `/private/tmp/kidsledger-dashboard.v6dTAL/full-site.mjs`；同目錄的 `baseline-{1440,390}.json`、`calculation-1440.json` 和 `candidate-{1440,390}.json` 保留數值、匯出列與 API 請求序列。比較時只正規化當次自動產生的交易 ID；相同寬度的前後結果一致。

收斂提交前確認 OneDrive 產品檔與受驗副本內容一致，重跑 44 個自動測試、型別檢查、建置與 Git 差異檢查均通過。流程與規格文件和帳務總覽重構分開提交。
