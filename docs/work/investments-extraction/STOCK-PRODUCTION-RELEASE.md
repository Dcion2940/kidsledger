# 股票模組拆分與 iPhone 修正：正式發布

來源：956b91b80736eb4d40a880aa4148d51245ff4598。正式網址 https://kidsledger.pages.dev/ 。Cloudflare Pages deployment：f1d8e50c-41c6-48f6-9803-7128d748115c。前版 f7f442c／ad1d41a7-312d-49c6-b076-06deefa1caf5 保留為回復點。

使用者已在隔離 Preview 用 iPhone Safari 確認：取消 Passkey 仍鎖定，Face ID 與後續密碼成功解鎖不秒鎖，成交草稿保留，清空股數／單價輸入 10 無前置零。依明確指示推送功能分支並正式發布；未合併 GitHub main、未發布 Worker 或套用 migration。

發布前，從指定提交建立一般正式建置；npm run check、check:household-functions、test:dashboard（5）、test:auth（14）、test:stocks（25）通過。上線後正式首頁與主 JS 比對建置檔一致，部署來源與 ID 正確，八個未登入業務／session GET 回 401，Cloudflare Pages 共用設定前後一致。

以既有正式 Chrome session 確認雲端同步正常、股票頁與帳務總覽同一人物的可用餘額相符，歷史成交及編輯可開啟。正式成交編輯的股數清空保持空白，逐鍵輸入 10 顯示 10；隨後按取消，沒有儲存或寫入正式成交。Face ID 及完整閒置流程的實體驗收是在發布前的隔離 Preview，不冒稱已在正式環境重驗。

此文件與原三份 iPhone 診斷交接文件單獨提交，不因文件提交而重新部署。
