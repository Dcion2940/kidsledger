# Hermes 新 Coding 對話開場指令

以下整段可直接貼入新的 Hermes 對話。本任務不指定模型；使用者會依 Colibri／Qwen3.6-35B-A3B INT4 GS64 的另案研究配置本地模型。無需另案聊天內容即可執行本規格，不自行更換模型或開啟其他 Agent。

```text
開工 家庭行事曆｜第一階段 Coding 與驗證

你是本次唯一產品程式寫入者。請完成 Implementation v1 的實作及驗證，最後交付證據給 Codex 獨立評定；不要把自己的測試結果稱為 Codex 驗收通過。

工作正本：
/Users/milo/Library/CloudStorage/OneDrive-Personal/Vibe Coding/kidsledger
不要在 /Users/milo/Downloads/kidsledger 舊副本工作。

先讀 Muse AGENTS.md、SOUL.md、USER.md、MEMORY.md、memory/SESSION-HANDOFF.md 及 DEVELOPMENT-WORKFLOW.md，再讀正本 AGENTS.md、Secondbrain KidsLedger 專案工作流程與家庭行事曆功能筆記。這是新的 Coding session，不是重新決定 Plan。

必讀工程文件：
- docs/feature-map.md
- docs/modularization-plan.md
- docs/work/calendar-extraction/PLAN.md
- docs/work/calendar-extraction/IMPLEMENTATION.md（version: 1；status: ready-for-coding）

先核對 git status、目前分支和提交。Implementation 檢視基準 eb29d7c、產品基準 956b91b；其後只應有本輪規格文件提交，請記錄實際 starting HEAD。若出現其他人的產品變更，不覆寫、不重置、不套舊檔，先列差異與影響。保留目前分支，依 repo 規則建立獨立 codex/calendar-presentation-extraction 功能分支；若同名存在先核對，不能強制覆蓋。

目標是只拆現有畫面責任，不改產品行為。所有 state、effects、refs、API、Google 授權、AI／語音生命週期及外部整合留 App。成員管理沒有可見 JSX，不新增面板，也不清理殘留邏輯。全域事件視窗保留原掛載位置與鎖定後草稿。AI「取消」和「新對話」保留不同清除範圍。

嚴格按 Implementation 第 4 節分批執行：
0. 先固定原版和合成驗收資料／trace。
1. 純格式工具、型別、月格與單日呈現。
2. 連線／AI 呈現及 CalendarPage 組裝。
3. 受控全域事件表單。
4. 必要 imports 收尾、完整回歸、更新實際工程入口及驗證紀錄。

遵守明列 props、callback 簽名和 App handler 對照；不新增 API client、store、router 或業務 hook。每批檢查及保留可回復提交，勿順便改提醒、數字輸入、日期邏輯或共用登入／鎖定。若必須變更資料或外部行為，停止該處並回報，不擅自擴張範圍。

驗證依第 5、6 節：同一合成資料／固定時鐘，原版與候選完整站在 1440／390／1024 比對，包含月曆、事件 CRUD／完成、AI、連線入口、語音替身、鎖定草稿及必要跨功能回歸；記錄畫面與完整 API payload／次數／因果次序。僅使用本機合成資料與攔截的外部整合，不碰正式帳目、不向真 Google Calendar／Telegram／AI 寫入。獨立 Chrome 啟動必須符合使用者 AGENTS.md 正式沙盒外核准規則與臨時 profile；工具或權限不足明列 BLOCKED／NOT TESTED，不假造 PASS，不停用保護。

執行 npm run check、npm run check:household-functions、npm run test:dashboard、npm run test:auth、npm run test:stocks、npm run test:household，以及新增可重跑的 baseline/candidate 驗收和 git diff --check。只回報實際跑過的結果；失敗要保留命令、重現步驟與輸出。

交付 docs/work/calendar-extraction/VERIFICATION.md，寫明 starting/baseline/final commit、每批提交、修改檔案、檢查命令與退出碼、PASS/FAIL/BLOCKED/NOT TESTED 矩陣、trace／畫面證據位置、可重跑方式、已知問題及未驗真實整合。證據不得含密碼、token 或真實私人資料。更新功能筆記及工程索引只標示實際階段，不能標成已部署。

結束前確認 git status，將本次改動收成明確本機提交，附完整 commit ID 與 diff stat；若無法提交，解釋原因及剩餘檔案。不 push、不 merge、不建立遠端 Preview、不部署 Pages／Functions／Worker、不執行 migration，也不修改 Hermes 模型或全域權限設定。

最後給我一段可貼回 Codex 的交接摘要：工作路徑、分支、起始與最終 commit、完成批次、驗證與未測項、VERIFICATION 路徑、證據路徑、剩餘風險、工作樹狀態。完成後等待 Codex 獨立評定。
```
