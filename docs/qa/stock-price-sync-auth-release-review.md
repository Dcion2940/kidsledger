# 股價同步服務授權修復

2026-12-14，使用者明確要求修正、測試後正式發布。[原始診斷](stock-price-sync-auth-audit.md)保留故障歷史。

## 修正與驗證

- Pages只在GET `/api/prices`接受既有PRICE_SYNC_KEY；仍經same-origin檢查。其他API與方法不開此讀取權限，既有專用讀取key、網站session、Hermes及隔離Preview契約保持。
- Worker讀股票清單帶同名同步header，缺設定即拒絕；讀取禁止跟隨轉址，避免轉址轉送憑證。不新增或輪替憑證，不取消30天登入。
- 補齊Worker既有JSON／回傳型別以完成獨立strict型別檢查，不改行情選價、台股／美股時段或費用計算。
- 5項股價流程測試、14登入／權限、25股票、63家庭帳本測試通過。股價測試實際串middleware、清單handler、手動Pages proxy、Worker與bulk-upsert，外部Yahoo為明示合成行情；涵蓋TW／US、保留US FX、dry-run零寫、實際寫入且原成交不變，以及錯誤／缺key、兩端key不一致與轉址拒絕。
- 無key／錯key、其他業務API、POST／PUT／PATCH／DELETE／HEAD、cross-site拒絕；正確服務GET、既有網站session及QuantDinger讀取key可用，Preview仍403。這些授權矩陣先在本機隔離fixture驗證。
- 前端typecheck／build、Functions獨立檢查、Worker獨立strict檢查及Wrangler dry-run編譯通過。既有前端chunk大小提示保持，不在本輪擴大重構。

## 發布狀態

正式發布與線上驗證接續記錄於此。發布前完整正式D1匯出已本機還原：27表、integrity=ok；原Pages回復點9a458c7／612c7570，原Worker原始碼與設定已有私有備份。無schema更動或migration。真實成交測試不在正式新增；既有25股票fixture已覆蓋TW／US買賣。

目前的隔離測試不代表正式Yahoo或手機點擊已通過；必須在發布後分別記錄實際結果。私有備份／還原、設定、部署與線上證據留git忽略的`tmp/price-sync-release-20261214/`。

### 首次正式點擊發現的相容性缺失

Pages來源842aa34已發布e40e40d7，Worker初版fb8b7fb3。本人手動完成Google登入／解鎖後，實際點擊「重新整理股價」仍失敗：compatibility_date=2026-04-10的Worker拒絕redirect:error，要求相容旗標；此為第一次發布前Node fixture未涵蓋的runtime差異，明確記FAIL。改用原環境支援的redirect:manual，3xx照既有非2xx分支拒絕，同樣不轉送憑證；補轉址案例並重新驗證、單獨補發Worker，不擴大相容旗標或更動Pages授權。
