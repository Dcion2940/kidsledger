# 網站持續登入與裝置信任

2026-12-11：使用者同意常用裝置記住30天，避免一天多次 Google 登入。本輪先在隔離測試站實作；正式啟用另經發布檢查。

## 行為與邊界

- 第一次以已授權家庭 Google 帳號確認身分，再驗證網站密碼；已註冊 Passkey 可用於解鎖。新裝置不繼承 localStorage 的信任。
- 成功驗證後預設記住30天，使用本站自己的伺服器 session。Google 短效 access token 到期不影響網站登入；不把 Google token 保存成30天憑證。
- 期限採絕對30天，不因重整或 API 請求無限延長。到期、主動登出、撤銷裝置、移除成員或清除瀏覽器 cookie 需要重登。無痕、瀏覽器清理亦可能提早失去登入。
- 常用裝置不做閒置鎖定；關閉記住裝置後，保留最長12小時網站 session、按伺服器設定閒置鎖定。再次解鎖尊重這項偏好。
- 「登入裝置」可查看自己的裝置與到期日，撤銷其他裝置或登出目前裝置。家人不能管理另一人的裝置。
- 登出網站不撤銷 Google 授權；Calendar 連線及 refresh token 與網站 session 分開。尚未核實 OAuth Console Testing 狀態，不能宣稱已解決所有 Calendar 重新授權原因。

## 工程契約

- `APP_AUTH_ENFORCE=1` 啟用保護；使用者確認測試站後，已備妥正式設定，實際發布狀態見[正式發布紀錄](../qa/website-auth-production-review.md)。未啟用時維持既有契約，不能稱為已受新授權保護。
- `features/auth/` 為瀏覽器 client／裝置管理；`functions/api/auth/` 為登入、鎖定、登出、裝置信任及管理端點。App 只整合共用 session 與 UI。
- `0025_create_website_sessions.sql` 只追加 session、嘗試次數及 Calendar OAuth state 三張表，不更動帳目。
- 256-bit 隨機 cookie 採 `__Host-`、Secure、HttpOnly、SameSite=Lax、根路徑、無 Domain。D1 只保存 SHA-256 雜湊；驗證成功旋轉 cookie，舊 session 同批撤銷。
- 每次 API 檢查成員名單、到期、鎖定及撤銷；跨站請求拒絕，登入／解鎖有伺服器嘗試限制。API 不信任前端傳入的 Calendar email。
- Calendar OAuth state 綁定 session／成員、10分鐘有效、限同站返回路徑、只能消費一次；Google 的頂層 GET 回傳仍可帶 SameSite=Lax cookie。
- 新增 Passkey 需要最近5分鐘密碼驗證；現有 WebAuthn 簽章流程保留。實體硬體尚須實測。
- Preview 的家庭帳本隔離規則優先於登入、服務 key：舊模組及背景副作用仍禁止。

## 外部整合與正式啟用條件

- QuantDinger 的投資、價格、設定 GET 路徑及 JSON 不變；受保護模式需要伺服器私存的 `APP_READ_API_KEY`，client 送 `x-kidsledger-read-key`。只允許這三個 GET，不可寫入或讀家庭帳本／Calendar。
- 備份、價格寫入、午夜順延、Telegram、捷徑的明確 service 路徑維持各自原有必要 secret；不得以一般前端 email 代替。
- 正式發布前：完整備份正式 DB → 只追加0025 → 協調 QuantDinger 私有 key 與 client → 完成 Calendar／Passkey／原模組驗證 → 本人及另一家人測試登入／重開 → 明確發布。2026-12-11本人已確認，第二位家人與實體Passkey尚未實測，保留人工驗證限制，不以模擬取代。
- 回復：優先切回先前 deployment；保留追加表，不自動刪除或回滾真實帳目。不能以關閉新保護作為已修復安全問題的證據。

驗證與部署狀態見 [本輪紀錄](../qa/website-auth-review.md)。
