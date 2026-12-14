# Hermes股票助手：更正、記憶與跨對話驗證

後續狀態：使用者已回覆「同意」，受限記憶已套用正式profile；本頁保留核實、試點與待決當時的歷史。最新設定與驗證見[正式啟用紀錄](hermes-stock-memory-release-review.md)。

2026-12-14，使用者反映Telegram查詢已實現損益時欄位與數量級錯誤，更正後要求保存經驗，助手卻無Skill工具。這輪先核實現況，再於既有QA profile驗證內建記憶；不把「在聊天承諾記住」當成已學習。

## 已確認問題

- 正式`kidsledger-stocks`只有五個股票工具；memory、session_search、skills及一般檔案／終端機均未開放。profile memories目錄沒有已保存的記憶。內建自動記憶／Skill review也需相應工具存在，不能因Hermes支援該功能就宣稱本profile會自動學習。
- 實際Telegram對話及工具回應證實：助手混用`groups[].realizedPnlTwd`（該人全部歷史成交的已實現）和`holdings[].realizedPnlTwd`（目前仍持有單檔的已實現），又在後續答覆改變了數量級。不是本輪查到的伺服器合計計算錯誤。
- `calculatePortfolio`合計包含已清倉股票，`holdings`只列正持股。不能把目前持股的已實現加總當作完整歷史合計，也不能把持倉剩餘成本當成全部買入成本。
- 更正後模型的手算表仍有虛構／方向混淆，且一律套FIFO；舊紀錄可有SPECIFIC／LOWEST_COST，使用者糾正合計不代表手算過程已驗證。不能把整段答覆原樣存成Skill，更不能保存某人的當期盈虧作固定答案。
- 大筆交易查詢在runtime曾被spill成檔案，read_file因權限拒絕；助手不能將未讀完整的內容補成「已驗算」。後續工程應考慮小頁回傳、伺服器逐筆配對解釋與明確格式化摘要，不用一般檔案權限解決。
- 所有原始金融內容、Telegram訊息編號與session ID只留git忽略的私有`tmp/hermes-growth-audit-20261214/`，正式工程筆記不抄真實帳目。

## 成長的可驗證定義

1. **保存**：使用者已確認的通用更正變成持久條目，記錄來源與規則版本；工具真的成功且未pending，才可回覆已保存。
2. **載入**：另開對話／重啟後，該profile實際把條目載入；保留session prompt證據。原本那段聊天仍在上下文不算跨對話記憶。
3. **使用**：用不同數字及範圍的案例測試合計／單檔、清倉、正負號、格式化、分頁與原賣出策略。不能只問「記不記得」或只核對有檔案。
4. **驗收**：保存、載入、行為各標PASS／FAIL／NOT TESTED；已修案例不能推出模型永不再錯。模型權重並未因此訓練更新。
5. **維持邊界**：只允許profile內建`memory`目標；不需要一般檔案／terminal／程式／部署權限。會過時的股數、行情、損益與憑證不入長期記憶。

## 隔離試點

使用既有`kidsledger-stocks-qa`，不新增Agent；原QA config／SOUL先私有備份，原記憶為空。沿用既有本機Qwen模型，沒有新增付費服務、外部記憶商或全域插件。

- 僅QA開放五個股票工具＋內建memory；實際model schema核對為六個，memory target枚舉只有`memory`，USER store關閉。一般檔案、終端機、程式執行、Skill與歷史搜尋仍不可用。
- 此次關閉QA背景review，單獨驗證使用者明確教導→memory寫入→新對話讀回；不把這次試點當成自動發現／自動驗證新知已完成。
- 教導`KL-REPORT-SCOPE-01`：區分全人與單檔已實現、納入清倉、核對數量級／小數／正負號，不編手算、不覆蓋原交易策略。真正透過Hermes memory工具保存，落地MEMORY.md共514 bytes；不是Codex直接預填答案。CLI教導回合36秒。
- 第一輪新對話FAIL：prompt確實包含已保存規則，但模型把查閱記憶誤做`memory remove`，實際刪掉該規則，之後才說「不存在」。合成金額雖答對，不能因此算跨對話學習通過。保存／載入PASS，記憶保留及可靠使用FAIL。
- 第二輪改為`memory.write_approval: true`，補明讀取來自系統快照、工具只用於使用者要求的寫入；不能把「不存本題數字」解讀成刪除原規則。教導後已見原生pending條目，正式profile的config／SOUL／env維持原樣，尚未啟用正式記憶或新增權限。後續結果接續記錄。

### 第二輪結果

- 原生確認流程PASS：模型真正呼叫memory產生pending，沒有直接落地。教導回合仍有多次重試及不精確的命令提示，因此不能宣稱全部教學UX已驗好；正確命令是`/memory pending`查看、`/memory approve <id>`確認。Codex檢查本次QA條目只含通用規則，再透過實際Hermes CLI確認一條，落地512 bytes；未直接改MEMORY檔案來假稱模型保存。
- 工具保護PASS：未確認remove只能staged，檔案雜湊不變；原生reject清除本輪測試pending。USER store及任意`/tmp/...` target均拒絕。沒有賦予一般檔案或程式權限。
- 新對話PASS：獨立session的system prompt確有規則，模型正確說出方法，合成甲的全人已實現為1,234.40、乙為−9,876.54，沒有混用甲單檔54,321.40。回合34秒、零工具呼叫、記憶雜湊不變、沒有額外pending。這是新題使用，不僅檢查檔案存在。
- 正式profile的config／SOUL／env前後雜湊一致，正式記憶未啟用；本輪未部署網站、未migration、未寫任何股票成交。QA測完後還原原config／SOUL與原本空記憶；已驗設定、規則與prompt證據私有保存，以免試點權限混入日常助手。
- 私有證據：round1教導／讀回日誌、第二輪教導／原生確認／讀回日誌、`qa-runtime-proof.json`、`memory-guard-proof.json`、`verified-recall-system-prompt.txt`、`final-proof.json`及設定前後快照。第一輪失敗保留，不以第二輪PASS覆蓋。
- 尚未驗證：正式Telegram的pending／approve及`/new`端到端、Gateway整體重啟後讀回、連續多條更正／容量滿載／自主背景review。有限案例不能保證模型零錯或所有情境改善。

## 正式改善建議（待決定）

- 先開本機profile專用記憶，保存使用者確認的報表習慣與更正，成功時展示「學到什麼」。較長程序再考慮受審的Skill，不用擴大到一般檔案工具。
- 建議正式方案為五股票工具＋僅一個memory工具，USER store關閉、`memory.write_approval: true`。先做明確教導／確認，不直接開自動背景寫入；日後背景review若啟用，也只提出待確認條目。開放正式持久寫入是新增能力，需使用者決定；本輪只交付已驗原型及建議，未暗自擴大正式權限。
- 使用者的數字更正要和工具來源／範圍核對；無法驗證時保存為待確認，不把自行推測或當期數字升為永久規則。記憶不是新的會計帳目來源。
- 計算與格式化由伺服器可測函式產生；API可補標明範圍的摘要、清倉股票明細與逐筆配對。模型用實際欄位解釋，矛盾未解時回覆待查，不能編造驗算。
- 正式驗收需包含CLI與Telegram的新對話及重啟後讀回、錯誤條目更新／刪除、記憶容量與拒絕未授權工具。這次QA有限案例通過不等於以上全部已驗。

官方機制：[持久記憶](https://hermesagent.com/docs/user-guide/features/memory)、[寫入控制](https://hermesagent.com/docs/user-guide/features/memory#controlling-memory-writes-write_approval)。實際執行狀態以本機runtime與保存證據為準。
