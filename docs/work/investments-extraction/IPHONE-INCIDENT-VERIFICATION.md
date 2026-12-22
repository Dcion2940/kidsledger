# iPhone 鎖定與成交編輯離線驗收

2026-12-22，基準 `d77aa13`。用完整的 Vite 建置、離線 Chromium、合成成交與未受信任的網站 session；沒有連至 Preview、正式站或遠端資料庫。390×550 與 1440×900 兩組皆通過：

- 原建置：兩尺寸皆重現已鎖定後切 hidden 多出一筆 lock POST，以及清空股數變成 0（原 `IPHONE-INCIDENT-REPRO.cjs`）。
- 候選建置：三次完整 60 秒閒置各送一筆 lock POST，涵蓋前景和背景。暫緩 lock 回應時，Passkey options 與後續密碼驗證不會先送出。取消 Passkey 沒有 verify；延遲的合成 Passkey 成功與後續密碼成功都重設計時。鎖定時背景不可聚焦，解鎖保留人物、成交分頁和編輯草稿。
- 逐鍵清空並輸入 `10` 與小數；檢查股數、單價、匯率、金額的空白和不合法值、零手續費、台美買賣公式，以及手動金額和空白跨鎖定保留。無效表單零 PUT；有效儲存一次只送原路徑和原數字契約的一筆 PUT。
- `npm run check` 通過（既有 Vite chunk 大小提醒）；`npm run test:auth` 14 通過；`npm run test:stocks` 25 通過；`git diff --check` 通過。

候選重跑：

```sh
npm run check
node docs/work/investments-extraction/IPHONE-INCIDENT-ACCEPTANCE.cjs \
  dist /path/to/playwright-core /path/to/tailwind.js
```

實體 iPhone Safari／Face ID 尚未驗證。僅在既有股票隔離 Preview 仍有效且換上驗收候選後，沿用原 RP ID、裝置測試憑證與合成 D1 複驗：取消仍鎖、成功後不秒鎖、下一次密碼可解鎖、保留草稿並逐鍵輸入數字。正式發布閘門維持阻擋。
