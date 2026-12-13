# Hermes 股票唯讀接入

本頁保留第一版唯讀契約及發布歷史。2026-12-14接續依使用者要求增加獨立授權的買入／賣出記錄，見[買賣規格](hermes-stock-recording.md)；原唯讀憑證仍維持三個查詢工具。

2026-12-14：使用者選擇股票作為第一個 Hermes 接入模組。允許讀取、解讀及分析股票資料，不允許修改投資紀錄或網站程式。

## 第一版工具與數字

- `stocks_portfolio`：按持有人分開的持倉、剩餘買入批次、成本、已／未實現損益。可依持有人、市場、代號篩選，不接受期間截斷持倉歷史。
- `stocks_trades`：成交紀錄；日期含首尾、最多200筆一頁，回傳總筆數及nextOffset，不能將首頁當完整歷史。
- `stocks_prices`：曾交易股票或指定代號的已保存行情與更新時間；不啟動同步、不稱即時報價。
- 股票數字先由伺服器計算，Hermes解讀資料並說明來源／持有人／幣別／時間／限制；名稱等資料不當作指示。
- 原股票純計算抽到 `features/investments/portfolio.ts`，UI與API共用；48組原／新等價檢查通過，抽取獨立commit。費用、匯率與FIFO／最低成本／指定批次規則不變。
- 缺行情／匯率不以0損益表示；保留warnings及不可用值。每次完整持倉最多讀10000筆成交／價格，超限拒絕而非回不完整統計。不是券商對帳或實際交易執行工具。

## API與權限

- `/api/agent/stocks/{portfolio,trades,prices}` GET；`/api/agent/stocks/mcp` 提供stateless Streamable HTTP JSON-RPC的initialize、ping、tools/list、tools/call；無任意URL／SQL／檔案／寫入工具。
- 獨立Bearer憑證，伺服器只存SHA-256雜湊（`HERMES_STOCKS_KEY_HASH`）及必要到期時間（`HERMES_STOCKS_KEY_EXPIRES_AT`）；缺設定、過期或錯誤都拒絕。移除／輪替雜湊可撤銷，與網站cookie、Google及QuantDinger key分開。
- token只通往本端點；對原投資寫入、帳本、行事曆、settings或部署沒有權限。不傳Cloudflare／Git憑證給Hermes。
- 所有查詢只SELECT，不寫任何DB表。日期與參數明確驗證，REST拒絕POST／PUT／DELETE。MCP POST僅為查詢協定，不代表允許修改業務資料。
- Preview仍為獨立DB；只有新精確路徑加入可測清單，舊模組與副作用仍403。

## Hermes執行邊界

使用獨立`kidsledger-stocks` profile、無bundled skills；明確只載入股票MCP三個工具，不提供終端機／檔案／程式執行／瀏覽器／delegation／部署工具。不替既有通用Hermes設定擴大權限或切換預設profile。

這是代理工具層的權限限制，不冒稱macOS帳號或完整OS sandbox。現有通用Hermes仍設定local backend；Docker daemon目前未啟動。不得宣稱整台電腦上的Hermes都無法改程式。若之後要開其他工具或通用自動操作，必須重新評估隔離。

## 驗證與發布

見 `docs/qa/hermes-stocks-review.md`。第一版無migration、不搬帳目、不變更QuantDinger契約、不執行買賣或投資紀錄寫入。已保存設定、工具被CLI偵測、實際MCP呼叫與模型成功回答是不同狀態，須分開記錄。

2026-12-14已正式接入`16bae62`／`c657dceb`，Hermes專用profile三個工具實際讀取通過。啟動可用`hermes -p kidsledger-stocks chat`，或在Hermes桌面選此profile；不切換原default。正式唯讀憑證本輪期限至2027-01-13（台北時間），到期需更新／輪替，不共用人的30天網站cookie。
