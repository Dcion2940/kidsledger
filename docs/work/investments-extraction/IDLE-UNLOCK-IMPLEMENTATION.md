# 閒置鎖定後立即重鎖：修正規格

狀態：設計就緒，待新 Coding session；本文件不改程式。基準為 OneDrive 正本 `codex/family-hub-structure` @ `918e17d`。延續[股票模組拆分 v2](IMPLEMENTATION-v2.md)與[本機驗收](VERIFICATION.md)。

## Plan：恢復正確的閒置時間

在隔離 Preview 用未受信任的測試裝置開啟股票成交編輯，輸入草稿並等待一分鐘閒置鎖定。用正確密碼解鎖時，手機尺寸 Chrome 觀察到 `POST /api/verify-app-lock-key` 200 後立刻出現第二次 `POST /api/auth/lock` 200。編輯草稿仍存在，但被新鎖定擋住。使用者在實體 iPhone Safari 確認同樣的立即重鎖現象。Chrome 確認成交儲存及重整，測試後回復原合成成交。這和股票表單資料結構無關，修正位置屬共用 App Lock。

目標：同一人成功解鎖後立即恢復編輯，草稿保留，且從解鎖成功重新計算完整的閒置間隔。避免把驗證或等待本身當成活動：密碼／Passkey 錯誤、取消、仍處於鎖定的 session 不能改動活動起點或解除鎖定。保留原密碼／Passkey、信任設定、伺服器 session、時間長度、登出、交易 API、焦點與背景 inert 規則。

## Implementation：一個成功時點，同步重設活動起點

證據對應 `918e17d:App.tsx`：

- `verifyAppLockPassword`（約 1531 行）和網站 Passkey 成功分支（約 1603 行）呼叫 `applyWebsiteSession`。它儲存「已解鎖／現在」，但未更新 `lastActivityAtRef`。舊相容路徑 `unlockApp` 已更新該 ref。
- 閒置 effect（約 1807–1848 行）在 `user`／`isAppLocked` 等變動後重新建立，並立即執行 `checkIdle`。它仍讀到上次觸發鎖定的舊活動時間，時差至少等於門檻，於是再次呼叫 `lockApp`。這由先解鎖 200、再鎖定 200 佐證。鎖定層內操作不更新活動時間是預期的隔離規則；不應放寬。
- 在 App 的 `applyWebsiteSession`：只對成功回傳且 `session.locked === false` 的 session 取一次 `Date.now()`，在更新 React 狀態前同步把它寫到 `lastActivityAtRef.current`，同一時間用於既有 `unlockedAt` 紀錄。尚未驗證／鎖定的回傳不寫 ref。不要把鎖定層互動加到活動偵測，不改 idle effect 門檻、不加延時或 timer、不調整裝置信任，也不改 server。既有相容路徑保持原行為。可採局部格式調整，禁止順手搬程式或資料。

## Coding 驗收及範圍

1. 先用 `918e17d` 的離線合成完整站、實際 App 閒置計時器和受控時鐘重現第一次閒置鎖、解鎖 200 後的第二次鎖請求。新測試可擴充同目錄的離線 fixture，或獨立腳本；所有請求攔截與合成。自訂假 session 要回 `trusted:false`，不可用直接派送 lock 事件取代第一個閒置計時器，也不可用 `trusted:true` 規避缺陷。測試不得存取真實資料或網路。
2. 修改僅限 App 成功套用 session 的時間、必要的測試與驗收紀錄。以相同離線 fixture 比對：一分鐘不動後觸發第一次鎖；錯誤密碼及驗證中仍鎖定、不寫成交；同使用者解鎖後不立即重鎖，原人／分頁／成交表單恢復，草稿全欄位沒變。解鎖後在門檻前（留 1–2 秒餘裕）仍可操作；不碰頁面再到下一個門檻，觸發且僅觸發一次新的鎖定。記錄每個 `/api/auth/lock`、解鎖與成交 PUT 數量；最後解鎖後儲存一次，僅一筆既有 PUT。驗窄版 390 寬及桌面；Passkey 成功若有替身可同樣查時間，不宣稱實體 Passkey 已驗。
3. 跑 `npm run check`、`npm run test:auth`、`npm run test:stocks` 與新測試；記錄基準 FAIL、候選 PASS 或任何未測。若規格要改信任或 server 才能通過，回 Implementation，不做架構變更。驗收通過後在正本另做單一修正提交（文件可以另提交）；不推送、不部署。
4. 完成後由本次整合對話從修正提交建置，沿用 [stock-918e17d Preview](https://stock-918e17d.kidsledger.pages.dev/stock-preview.html) 的專用合成表、主機名及隔離標記。僅重發 Preview，維持登入測試碼、`trusted:false` 與一分鐘門檻，驗遠端 D1／原 API 的首次閒置鎖、解鎖、再次閒置鎖及草稿／一次 PUT；確認 Calendar、Telegram、股價同步、Hermes 仍阻擋，正式部署與 Pages 設定不變。實體 Safari 由使用者重驗，未回報前只標自動化 Preview PASS。
