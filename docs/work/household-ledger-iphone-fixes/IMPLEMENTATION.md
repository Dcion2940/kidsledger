# Implementation v1 — iPhone Preview缺陷修正

先讀同目錄PLAN.md及專案AGENTS.md。你是本批唯一產品writer，非唯一使用此機器的人；不得回復或覆蓋其他人的改動。來源已由管理者固定8abbe4a，不執行Git或shell。

允許寫入僅：App.tsx、components/AppLockOverlay.tsx、features/household-ledger/VoiceExpenseInput.tsx、features/household-ledger/speech.ts、features/household-ledger/household-ledger.css、tests/household-ledger.test.ts。不要改API、資料表、鎖定時序、Speech服務、套件或其他功能。

A. App只移除loadPasskeys的HOUSEHOLD_STAGING_ONLY早退，保留未登入檢查。將原設定視窗完整Passkey section抽為同App內可重用render helper（hooks/state/handlers不搬），在原設定位置與showLoginDevices既有modal內共用；不開整個系統設定頁給staging。加測試站憑證需單獨建立的說明。AppLockOverlay可將Passkey按鈕標為「使用 Face ID／Passkey 解鎖」並在沒有憑證時提示先密碼解鎖、由登入裝置新增；不得偽造憑證、無條件解鎖或啟動真實WebAuthn。

B. Speech engine interimResults=true；每個result完整重建目前串列，替換interim以免同段重複，不丟final。VoiceExpenseInput在聆聽期間顯示目前文字（受控textarea仍禁止人手編輯，避免prefix競態），停止後可校訂；onActiveChange維持ReceiptCapture現有語意與AI按鈕阻擋。處理無result結束及Safari服務未開啟的可操作訊息，建議鍵盤麥克風聽寫，不能要求變更權限作為唯一修正。對no-speech／network／not-allowed與dispose晚到保留原文。end/error回呼要不造成重新鎖或文本重設。調整原speech單元測試只在其斷言與明確新契約衝突時，新增涵蓋partial→替換→final、無結果、error/dispose不重複的必要案例，不能刪掉舊行為測試。

C. CSS限household root：min-width:0與max-width:100%約束有需要的grid/label/input/textarea及scroll容器；hl-entry-fields使用minmax(0,1fr)單欄，hl-runtime-scroll防橫向捲動但保留垂直；手機輸入16px。不要touch-action:none、user-scalable=no或把整個頁面position:fixed，不能藏掉按鈕／內容來湊不溢出。

只用原生read_file／write_file類編輯工具，不得用command、Bash、run_command、Checkpoint shell或模型子代理。不執行測試／建置，管理者會在writer退出後跑。按檔落盤；最後用500中文字內回報改檔、限制、未測，不能自稱runtime PASS。全新session，不resume舊candidate。一次最多5分鐘，不改全域設定或啟用付費。

管理者驗收：先check／63既有記帳測試及新增speech案例、auth/stock回歸；再本機合成API與fake Speech，驗partial文字可見、final不重複、禁AI直到停止、輸入保留、Passkey清單／管理入口／取消仍鎖及未註冊提示；375/390/430/1440視窗檢查document與runtime的scrollWidth，不啟動真相機／麥克風或外部服務。證據足夠才另行整合新分支並只發Preview；真FaceID／真Safari語音留本人複驗。


## v1.1 原生writer切換紀錄
Antigravity唯一派工已退出：原生headless read_file被拒，產品diff=0。停止原入口、不重派，不將舊控制或本次provider SUCCESS當產品PASS。改以現有Copilot Free、Auto選模的一個全新Coding session，依相同六檔邊界接續，最多5分鐘，max-ai-credits=2、無shell/MCP/子代理工具。唯一writer在任何時間只會有一個，Codex管理且不代修產品。若再受阻，保留候選，不再換第三個模型。

原生CLI前置驗證補充：session-id不能與新session trust-folder併用，且max-ai-credits最小值30；兩次都在模型前拒絕，未產生Copilot推論。實際採用30 AI credits原生最小上限（不是美元、不是購買額度），維持Free／Auto、額外付費0、單一模型session及300秒上限；不修改GitHub付費設定。
