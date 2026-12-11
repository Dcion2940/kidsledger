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

待填：正式部署ID、runtime、線上權限與QuantDinger讀取結果；部署未完成前不得標示正式已發布。

私人備份／雜湊在 `tmp/auth-production-20261211/`，不提交金融資料、登入cookie或憑證。回復點為原正式deployment；追加登入表保留，不回滾真實帳目。
