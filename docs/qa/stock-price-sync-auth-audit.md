# 股價同步失敗：服務授權核實

2026-12-14，使用者表示按同步後轉完仍紅色、右上顯示同步失敗。本輪完成唯讀診斷與已部署Worker的本機重現；未修改業務程式、憑證、正式價格或部署。

## 已確認原因

網站登入保護啟用後，`GET /api/prices`需要有效網站session或專用讀取憑證。正式`kidsledger-price-sync` Worker的`fetchSymbolsFromCloudflare`仍只送Accept，未帶任何服務憑證，因此在取得股票清單時就被401阻擋；還沒進到Yahoo取得行情或bulk-upsert寫回。這是登入保護與既有服務的整合漏項，不是Hermes交易參數問題。

手動路徑：`App.tsx` → `POST /api/prices/sync` → Worker `force=1` → `GET /api/prices` → 401 → Worker `500 {error:"Prices API 401"}` → Pages轉送錯誤 → 前端顯示失敗。正常交易時段cron也使用相同讀取函式，故同樣受阻；未查得逐次cron執行日誌，不將排程存在當作每次執行成功。

## 證據

- 正式Worker設定與下載程式均直接核對：PRICES_API_URL指向正式站，程式讀清單只帶Accept，沒有x-kidsledger-read-key或其他讀取授權。
- 正式兩條cron仍存在，對應台北週一至五09:00–14:00。手動force=1會略過時段／假日檢查，所以目前的401不能用「收盤不能更新」解釋。
- 正式未授權`GET /api/prices`實際401，回覆「網站登入已過期，請重新登入一次」；正確既有專用讀取憑證實際200、16檔。沒有將憑證印出或入版控。
- 正式DB唯讀SELECT顯示16檔價格的updated_at均為`2026-12-11T05:10:59.925Z`，即台北12月11日13:10:59；本輪未更新它們。
- 將剛下載的正式Worker模組在本機以force=1、dryRun=1執行，只允許GET正式prices、封鎖所有其他網路路徑／方法。實際唯一外呼為GET prices，得到Worker HTTP500與`Prices API 401`，productionWrites=0。這不是擅自在正式環境按同步。
- middleware的授權規則來自登入實作c1b8e80、後續正式6516478；本輪最新Pages仍9a458c7／612c7570。當時的外部只讀相容性驗證涵蓋QuantDinger，漏了舊股價Worker的清單讀取。

未取得使用者當次按鈕的瀏覽器網路trace；上述是正式已部署程式與實際端點可重現的確定阻斷點。Yahoo及交易日來源尚未在通過授權後測試，不能因此宣稱它們正常或故障。未對價格正確性或美股時段限制做額外結論。

## 建議修正（尚未實作／發布）

讓股價Worker使用既有PRICE_SYNC_KEY讀取清單；middleware只針對GET `/api/prices`接受該服務憑證並安全比對。既有POST bulk-upsert原本已使用同一key，不需讓Worker拿到範圍較大的通用讀取憑證，也不必取消網站登入。

須一併修改Worker讀取header與Pages精確路徑／方法授權，驗證錯誤key、無key、其他API／方法仍拒絕，既有登入及QuantDinger契約保持；先用隔離fixture／dry-run驗證，再依使用者後續指示安排正式Pages及獨立Worker發布。正式更新價格前保存原行情快照，與成交資料分開，不改動原成交。

原始正式設定摘要、行情SELECT、下載Worker與重現程式／結果留git忽略私有`tmp/price-sync-audit-20261214/`，不含明文憑證。此文件只代表原因已確認，不代表修復已上線。

2026-12-14接續：使用者已授權修復、測試與正式發布，Pages842aa34／e40e40d7及Worker38fa9ca／64ad8782已完成，正式桌面手動同步16檔成功；原診斷歷史保留。[最終發布、相容性補正與資料比對](stock-price-sync-auth-release-review.md)。
