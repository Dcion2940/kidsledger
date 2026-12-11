# 30天網站登入驗證

日期：2026-12-11。PM 直接實作及驗證，本輪未新增獨立驗收代理。

## 已驗證

| 條件 | 狀態與證據 |
| --- | --- |
| 初次登入不能直接取得可信 session | PASS：Google 家庭身分後仍需密碼；偽造 email／trusted、未驗證 email、非成員、錯誤密碼均拒絕 |
| Google token 過期不反覆登入 | PASS：測試時鐘推進2小時及28天，API 無再次 Google 呼叫；滿30天拒絕。是模擬時間，非真人已使用30天 |
| 期限、撤銷與鎖定由伺服器判斷 | PASS：絕對期限、竄改／重複 cookie、移除成員、跨裝置撤銷、非信任裝置閒置皆驗證 |
| 原 API 保護與外部讀取限制 | PASS（合成）：舊業務 API 需有效 session；專用 read key 只允許三個 GET，不能用於家庭帳本或寫入；Calendar email 由伺服器覆蓋 |
| CSRF、暴力嘗試與 OAuth state | PASS：跨站拒絕、嘗試次數上限、10分鐘 cookie-bound 單次 state、外部返回網址拒絕 |
| session 旋轉原子性及偏好 | PASS：強制 INSERT 失敗不撤銷原 pending session／不留下新 session；第10天關閉信任仍可用，之後閒置鎖定 |
| 本機瀏覽器 UI | PASS：mock Google expires_in=1秒 → 首次網站密碼 → 帳本 → 重整免重登 → 登入裝置顯示30天到期 → 登出此裝置 → 重整保持登出。實際使用 Secure／HttpOnly cookie，未注入登入資料 |
| Preview schema | PASS：完整 SQL 備份兩次，本機還原 integrity_check=ok；原22張表逐表內容雜湊相同，只新增三張登入表 |
| 建置與既有資料行為 | PASS：63 household tests；11 auth test groups；前端 typecheck／正常及 staging build、Functions strict check 與整包 Functions build |

可重現測試：`npm run test:auth`、`npm run test:household`、`npm run check:household-functions`、`npm run check`、`npm run build:staging`。fixture 使用 `HOUSEHOLD_PREVIEW_AUTH=1`，僅本機合成帳號、資料與固定模擬服務，不能代替真實手機／Google／Passkey 驗收。

私人備份及逐表核對在 git 忽略的 `tmp/auth-staging-20261211/`，不提交帳目、登入 cookie、token 或密碼。

## 部署與未驗項

已部署 [測試站](https://staging.kidsledger.pages.dev)：runtime `c1b8e8043c9f1162687fece7569bb943aa2aeb71`，deployment `1258673b-749c-4e59-a14d-f7041b35d084`，入口資產 `/assets/index-RhsafhYm.js`。Preview 的 `APP_AUTH_ENFORCE=1`、獨立 DB 綁定及原有 secret 名稱存在均核對；未讀取任何 secret 值。

線上未帶 cookie 的 session／帳本 entries／categories 均401，空白密碼驗證請求401；舊 investments／Calendar／children 在隔離站均403。線上 HTML 與本機資產相符。正式 canonical 仍 `8c382bbc-a80d-47fd-a131-dfb9398cf70b`、入口仍 `index-ZvNtFdAY.js`，正式 DB 綁定未變且新開關未開。本輪未發布正式版、改正式 DB、付費 AI 請求、推送或合併；兩個獨立 cron Worker 未修改或重新部署。

NOT TESTED：真實 Google → 網站密碼完整線上登入、iPhone 關閉再開、另一家人、實體 Passkey、Calendar 真實重新連線、QuantDinger 加上只讀 key、舊模組受保護模式端到端。正式環境尚未啟用此功能，不能宣稱正式登入頻率已改善。
