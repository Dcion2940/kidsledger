# 30天登入正式發布檢查

2026-12-11：使用者已回覆測試站登入確認可用，要求進入發布下一步。此紀錄區分實際證據與未驗項目；PM直接驗證，無新增獨立代理。

## 發布前證據

- 基準正式 runtime `6c90c73`／deployment `8c382bbc-a80d-47fd-a131-dfb9398cf70b`；已確認可用的測試站 `c1b8e80`／`1258673b`。
- 使用者已確認手機首次登入及關閉再開可用。另一位家人及實體 Passkey 的最新真機操作未測，保留此限制。
- 正式 DB 完整 SQL 備份，本機還原 `integrity_check=ok`，22張原表、17筆家庭帳目。以發布當下快照為準，不能套用先前15筆數量或重算帳目。
- 13個登入測試群通過；本輪增加真實 WebCrypto P-256 簽章驗證 → pending session解鎖、30天cookie、challenge重播拒絕；不是硬體 Passkey 實測。
- Calendar 使用合成但真實 AES-GCM 加解密／refresh流程驗證：網站登出保留refresh憑證，OAuth start使用cookie身分及單次state。未連私人Google或建立／修改活動；歷史Calendar重連原因尚未確認。
- 完整正常前端在本機實際登入、帳務總覽、股票投資、家庭現金、家庭行事曆、設定、家庭帳本及重整恢復通過。使用獨立合成資料、實際cookie與middleware，舊模組回應為fixture，不冒稱正式資料端到端。
- QuantDinger相容性：只變更既有兩個只讀client，新增共用讀取helper；只將專用key送到正式站 investments／prices／settings GET，禁止轉址轉送key；其他host／HTTP／port／userinfo／其他API不帶key。私有key存repo外0600檔案，Cloudflare設同名secret，未輸出key或寄送Telegram／執行交易。

QuantDinger程式位於既有獨立工作目錄，不搬checkout。其原本有大量未提交及未追蹤內容；本輪不把其他專案檔案混入KidsLedger commit，也不替該repo做整體commit。修改範圍：`docs/examples/kidsledger_holdings_adapter.py`、`kidsledger_telegram_sender.py`、新增`kidsledger_read_client.py`；私有修改前快照在本repo忽略目錄。後續該專案需自行收斂這三個檔案。

## 部署與資料核對

已正式發布至 https://kidsledger.pages.dev，runtime `6516478498ab962a6227ab165b496bd9c20b6bd1`、deployment `5147e865-a651-4b24-b8be-3f4376d02552`，入口 `/assets/index-m_wYGk4R.js`。Production 的 `APP_AUTH_ENFORCE=1`，正式／Preview DB綁定未變；Preview舊API仍403。

發布後9個無cookie業務／session GET均401；專用key對investments／prices／settings讀取200，對children／Calendar／家庭帳本仍401。使用已安裝的QuantDinger持倉adapter完成真實受保護讀取與payload重建，設定client亦成功，未發送Telegram或交易。初次實測發現系統Python缺憑證鏈，已沿用原有OS curl憑證驗證修正，未停用TLS；key只從stdin傳入，不在argv或日誌。

發布前、schema追加後及部署後均完整匯出並還原成功；原22張表逐表內容雜湊一致，17筆家庭帳目未變。無資料搬移、去重或重算；只追加三張登入表。兩個獨立cron Worker未變更或重新部署，未push／merge。

此正常build也包含先前在staging的RMB→CNY、照片補充說明、語音記帳及只選既有分類補正，不需要其他migration；語音新版分類／新實照實際品質仍留待日常確認。

正式站Google＋網站密碼登入及重開仍待本人實機確認；本輪沒有讀取真實登入token或替本人輸入網站密碼。第二帳號與實體Passkey、真實Calendar重新授權仍NOT TESTED，不以單元或合成UI宣稱完成。

私人備份／雜湊在 `tmp/auth-production-20261211/`，不提交金融資料、登入cookie或憑證。回復點為原正式deployment；追加登入表保留，不回滾真實帳目。
