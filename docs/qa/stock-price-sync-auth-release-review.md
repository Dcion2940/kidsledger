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

正式發布及線上同步已完成。發布前完整正式D1匯出已本機還原：27表、integrity=ok；原Pages回復點9a458c7／612c7570，原Worker原始碼與設定已有私有備份。無schema更動或migration。真實成交測試不在正式新增；既有25股票fixture已覆蓋TW／US買賣。

隔離fixture與下列正式桌面驗證分開記錄；未測本人手機。私有備份／還原、設定、部署與線上證據留git忽略的`tmp/price-sync-release-20261214/`。

### 首次正式點擊發現的相容性缺失

Pages來源842aa34已發布e40e40d7，Worker初版fb8b7fb3。本人手動完成Google登入／解鎖後，實際點擊「重新整理股價」仍失敗：compatibility_date=2026-04-10的Worker拒絕redirect:error，要求相容旗標；此為第一次發布前Node fixture未涵蓋的runtime差異，明確記FAIL。改用原環境支援的redirect:manual，3xx照既有非2xx分支拒絕，同樣不轉送憑證；補轉址案例並重新驗證、單獨補發Worker，不擴大相容旗標或更動Pages授權。

### 最終正式驗證 PASS

- Pages：來源`842aa344c73e80d35438e666ecf06954e6c84454`，deployment `e40e40d7-ef47-4492-b005-519c2f0e0b2d`，正式入口仍 https://kidsledger.pages.dev。
- Worker：來源`38fa9ca`，version `64ad8782-7085-41b5-a42c-bf7a9141f321`，deployment `80d71eb2-a7ed-4ec0-9094-d85dd952f911`，同一同步URL與原兩條cron。compatibility_date及PRICE_SYNC_KEY secret保留，未輪替。
- 本人手動登入後，在既有Chrome正式站點擊股票頁「重新整理股價」；畫面先同步中，之後恢復「雲端同步正常」，現價與依行情計算的未實現損益更新。此次使用真實Yahoo鏈路與正式寫回，不冒稱手機驗證。
- 正式16檔均更新，保存的同步執行時間為`2026-12-14T15:45:26.286Z`（台北23:45:26）。此updated_at是既有Worker的執行時間，不是每檔交易所報價時間；不保證所有市場即時行情。沒有在本輪更改台股時段為主的cron限制。
- 線上13項HTTP／隔離檢查PASS：QuantDinger三讀取契約及Hermes股票讀取200，無／錯憑證與未授權方法401，帳本仍需登入，Preview其他業務API仍403；正式APP_AUTH_ENFORCE=1及DB綁定保持。
- 同步後再次完整匯出並本機還原，27表integrity=ok。23表逐表雜湊一致，包括原成交、人物、家庭帳本全部資料、FX快照、分類與記憶；prices只有既有16筆行情更新。另三表變動為本人登入的website_sessions／website_auth_attempts及既有Calendar token refresh metadata。逐欄核實Calendar只變access token／到期／更新時間及scope字串順序，scope集合、refresh token、日曆對應及身分全不變；行事曆事件資料不變。

沒有正式新增買賣／測試成交、資料搬移或migration，未push／merge，未改Hermes profile或其工具權限。未執行遠端資料還原；舊部署與完整私有備份仍留作回復點。未來cron實際觸發需等排程，這次只確認設定保留與同一同步路徑手動實際通過。
