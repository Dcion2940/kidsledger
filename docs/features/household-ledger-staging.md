---
title: 家庭帳本 staging 隔離與恢復
date: 2026-12-08
status: staging-deployed-partial-verification
---

# 家庭帳本隔離驗收環境

2026-12-08 查核發現：原 staging alias 屬於 Cloudflare Pages Preview，但 Preview 與 Production 原先綁同一個 kidsledger-db。不可在原狀態做測試寫入。

## 已建立的邊界

- Production DB 維持 kidsledger-db，ID d6398891-6dc1-454d-b7d5-6e049fcd5aba。
- 新 Preview DB 為 kidsledger-staging-db，ID b709d7ef-45d0-4564-91b4-cf36a7030b8d。只有空 legacy schema、家庭帳本 0021–0023 及停用通知／導師的初始 settings；沒有複製正式帳目、Calendar OAuth token、Telegram 設定或人名資料。
- wrangler.toml 的 env.preview 設 DB、HOUSEHOLD_STAGING_ONLY=1、獨立 household ID、空 PRICE_SYNC_TRIGGER_URL。家人成員名單以 Preview secret 設定；OpenAI key 另由使用者在 Preview 設定，不從不可讀回的 Production secret 複製。
- functions/api/_middleware.ts 在隔離旗標為1時，只允許家庭帳本明確路由及既有密碼解鎖，其他 legacy API 一律403。正常環境旗標未設時直接 next，沒有改原 API。
- staging 專用前端只顯示家庭帳本及測試站標示，略過 legacy 初始化／快取回灌／Calendar／Passkey 查詢，隱藏舊匯出與設定；解鎖仍用 Preview 原有密碼。正常建置保留五個功能。
- 既有 cron Workers 未發布、未改 URL，仍指正式站；Preview 就算收到舊排程／同步請求也會403。
- Preview 為公開可載入的登入頁，但帳目 API 仍以 Google 驗證及家庭名單保護；沒有新增測試身分或驗證繞過。不同 preview branches 共用這份測試 DB，不是每分支一份。

## 備份與恢復

正式 D1 已用完整 SQL export 備份（不是不完整的 backup/export API），126370 bytes、SHA-256 記在私有 restore-proof.json；本機 SQLite 全量還原、14 個資料表、PRAGMA integrity_check=ok。另記錄 Time Travel bookmark，未執行正式還原。

私有 git 忽略目錄：tmp/staging-audit/backup-20261208/，含 kidsledger-prod-before.sql、restore-rehearsal.sqlite、restore-proof.json、time-travel.json，SQL／還原檔權限0600。檔案含私人資料，不納入 git／公開文件；這是本機備份，不宣稱已另存離機備援。

恢復策略：以完整 SQL先匯入另一個新 DB並驗證，再規劃切換；正式 Time Travel restore 會覆蓋後續變更，必須在實際事故範圍確認後另行執行。本輪只驗證本機恢復，未在正式 DB 執行 restore。不可把 staging 再指回 production 當作方便的回復方式。

## 建置與發布

- npm run build:staging：VITE_HOUSEHOLD_STAGING=true，輸出 tmp/staging-site，不覆蓋正常 dist。
- npm run deploy:staging：專用建置後只上傳 branch staging，網址 https://staging.kidsledger.pages.dev。
- 正常 build/deploy 仍走原流程。發布正式站前須另完成 schema、名單、備份、真實兩帳號／iPhone與舊功能驗收，本輪未授權正式發布。
- Preview secrets 的 UI 環境選單位於 Settings 右側目錄上方。可直接開 https://dash.cloudflare.com/807b6727235699f6990c495eddbc274a/pages/view/kidsledger/settings/preview#variables；新增 Secret，名稱 OPENAI_API_KEY。不要把 key 放聊天、VITE 變數或 repo。

發布與線上驗證結果另記於 [staging 檢查](../qa/household-ledger-staging-review.md)，以實際 deployment ID／commit 為準。
