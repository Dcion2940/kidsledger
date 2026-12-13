# Hermes股票唯讀驗證

2026-12-14，PM直接實作／驗證，未新增獨立代理。

- 計算抽取commit `dc98068`：48組原／新等價（TW／US、FIFO／LOWEST_COST／SPECIFIC、不同賣出數量及缺行情），原前端typecheck通過。
- `npm run test:stocks`：8組通過，涵蓋持有人分開、完整持倉歷史、費用／匯率／批次、日期／分頁、缺行情／匯率、超賣與指定批次異常、MCP工具限制、過期／錯誤key、零DB寫入、REST拒絕變更及跨API拒絕。
- 13登入群與63家庭帳本回歸通過；前端typecheck／正常與staging build、Functions strict check通過。
- 新endpoint無migration，無資料搬移或交易／帳目寫入；QuantDinger原三個GET及其key未修改。
- Hermes獨立profile已保存`kidsledger-stocks`，無bundled skills，通用default profile未改／未切換；配置僅股票MCP工具，實際runtime清單與呼叫尚待填。
- 本機Docker daemon未啟動，沒有宣稱OS sandbox已建立。專用profile的工具限制與通用Hermes既有本機能力須區分。

## 部署與實際接入

Preview已部署377d2f4／ab7e174e，原隔離規則仍在；新股票route匿名401、獨立key讀取200、REST變更405、舊API403。Hermes原生mcp test實際連線並發現三個工具。

建立profile時Hermes自動複製了optional plugins，實查意外帶入Mobile Device；已僅在此profile停用複製的plugins。使用Hermes本身的工具解析與schema產生程式（非自行列檔）證實：enabledToolsets僅kidsledger-stocks，真正送給模型的schema只有mcp__kidsledger_stocks__stocks_portfolio／stocks_prices／stocks_trades。再透過Hermes handle_function_call真正呼叫三者，回傳可解析KidsLedger payload。這是實際工具接入證據，尚非模型自然語言回答。

正式已部署`16bae62be518893f9ae82064bba57090bc4a1e76`／`c657dceb-67d9-4c13-be18-19d5f412a462`，入口`/assets/index-COMcXrYa.js`。正式／Preview DB綁定未變、無migration、無業務寫入或資料搬移，兩個cron Worker未修改／部署。

正式匿名／Preview key均401；正式股票key讀新portfolio200，但讀原investments／settings／家庭帳本仍401，變更方法405。QuantDinger原三個GET仍200。Hermes本身的runtime及handle_function_call在正式再次驗證，三者均回傳有效KidsLedger資料；實際有4位持有人、6個持倉項目，無資料品質warnings。完整內容只存私有忽略目錄。

專用profile使用現有本機`qwen3.5:9b-hermes64k`設定，沒有另設付費服務；main profile及其通用能力未改。自然語言端到端PASS：Hermes CLI從專用profile執行問題，經工具描述輔助與實際stocks_portfolio呼叫，正確回答4位持有人／6個持倉項目，註明行情快照及資料生成時間；約68秒，正常退出。本輪只要求統計筆數，沒有用此測試宣稱所有投資分析品質都通過。

實際可執行的業務工具catalog只有三個股票工具；Hermes本身可能呈現tool_describe等工具描述輔助，不能把它們誤寫為額外業務／本機操作權限。正式key本輪至2027-01-13台北時間，到期須輪替；不取代網站人的登入cookie。

私有驗證檔在git忽略的`tmp/hermes-stocks/`；不提交股票資料、token、provider key或Hermes私人config。
