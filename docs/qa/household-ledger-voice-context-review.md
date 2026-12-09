---
title: RMB 別名、照片補充說明與語音記帳驗證
date: 2026-12-09
status: staging-deployed-real-voice-photo-pending
---

# 本輪範圍

使用者要求人民幣接受RMB、拍照後可補充單據資訊，及語音描述花費後由AI產生記帳。沿用家庭帳本獨立模組、既有OpenAI secret與Frankfurter來源，正式版仍6c90c73／8c382bbc，這一輪先發測試站。

- RMB（含小寫及首尾空白）正規化為ISO CNY。手動輸入、影像／語音解析、匯率查詢、前後端保存均一致；CNY與RMB查詢共用原CNY快取。歷史帳目不重算，不改投資匯率。
- 選照片後、送出AI前增加最多2000字補充說明。圖片與說明同次送出，可補日期／幣別／折扣／品項；明確更正優先，不清楚矛盾留待核對。返回修改說明可重辨識，尚未儲存即不學習分類或新增帳目。
- 語音入口在記一筆，與照片及手動輸入並列。獨立SpeechRecognition adapter，以zh-TW單次最長一分鐘辨識；顯示可校訂文字，按「交給AI整理」才發模型請求。停止、取消、離開會停止／abort，舊回呼不復活草稿；無支援、拒絕麥克風及網路錯誤可直接輸入文字。
- 語音使用瀏覽器辨識服務，可能由其提供者處理聲音；本站不保存錄音。文字送既有Responses模型產生同一種可核對草稿，無額外音訊模型／key／新服務。原始逐字稿與照片補充文字不另行持久化；只保存使用者確認後的明細、來源與既有稽核。
- 日期提示以台北當日解析今天／昨天／前天，未提日期時請模型用今日；不明日期留空。提示要求不同日期／不同幣別分開記；這是模型指示，非宣稱語意總能正確判斷。漏金額保持空白；只有每項完整且未給總額時程式用整數加總，不以總額推測漏項，不改明確但不相符的總額。
- 核對頁沿用逐項分類、家庭商品記憶、折讓符號、金額差異、外幣匯率與原子整批保存。圖片／文字共用每家庭成員每日20次AI嘗試；不自動重試。
- 無migration。ReceiptReview新增可選source=voice，舊圖片快照相容；既有image_hash欄位對voice保存每次草稿隨機nonce的SHA256指紋（不是圖片hash，也不是逐字稿hash），同一草稿重送去重，重新說相同花費可作另一筆。snapshot.review.source保留來源，既有operationKey及batch交易不變。

## 驗證

| 範圍 | 結果與證據 |
| --- | --- |
| 資料／API／計算／語音adapter | PASS：58項，含原51項回歸；新增RMB→CNY快取及實際保存、照片context傳遞／限制、文字草稿不入帳、整數加總／TWD預設、核對保存及重送、同文新草稿不誤去重、權限／共用quota、缺金額與不符總額拒存、非支出／unknown拒絕、語音錯誤與卸載晚回呼 |
| 前端與Functions | PASS：正常typecheck／build、Functions strict check；測試站建置通過，完整Functions於本次部署編譯通過 |
| 390px 本機UI | PASS：三入口、模擬語音顯示文字、可修改再送AI、返回文字後可重辨識、未勾核對不能存、確認後保存2筆共$180、回首頁摘要一致；手動RMB立刻顯示CNY，模擬匯率4.5換$45、無橫向溢出。Google／語音／AI／FX皆為明示固定fixture，不是實機語音或真實推論 |
| 照片選取後補充欄位UI | BLOCKED：Chrome擴充未開file URL權限，自動setFiles失敗；原生Chrome視窗與受控測試分頁不一致，停止使用原生輸入，未改瀏覽器權限。伺服器context傳遞已以合成圖片驗證，實際選圖後的欄位與辨識待手機複驗 |
| 真實AI／iPhone麥克風與相機 | NOT TESTED：本輪未送私人圖片／真實語音或產生新模型費用；真實Google／跨裝置與第二帳號不冒稱通過 |

PM直接檢查，未啟新代理。使用獨立本機8793與新fixture.sqlite，不清空原8789／8791或遠端真實帳目；未變更原四功能或正式設定。

## 測試站手機複驗

1. 記一筆→原幣RMB，確認顯示CNY並能取得消費日匯率；確認原幣與匯率後再存。
2. 拍照／截圖→選圖後在補充說明輸入實際缺漏，再送辨識；確認日期、幣別、折扣與總額是否依補充整理，返回可修改後重辨識。
3. 語音記帳→開始語音，允許本站麥克風，說「今天午餐120元、咖啡60元」。先校訂文字，再送AI；應有兩項與$180待核對，儲存前不產生帳目。不同日期分次記。
4. 拒絕麥克風、不支援語音或無網路時，確認仍可輸入文字；離開畫面停止聆聽。實際模型分類與日期需人工核對，不將fixture固定結果當辨識準確率。

依[MDN SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)及[OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)查核現有API能力；瀏覽器支援不一致，保留文字替代。


## 測試站部署（2026-12-09）

- 功能提交`dcf56f6`，Preview deployment `06fdf306-d63d-4e36-9cdb-73fe0f41230f`，入口 https://staging.kidsledger.pages.dev；前端資產與本機staging build逐位元一致。
- 發布前讀取Cloudflare時既有OAuth過期；以Wrangler正常刷新登入後重試成功，沒有新增金鑰或變更權限。僅部署staging，完整Functions編譯成功。
- 9項線上隔離／驗證狀態通過，新語音文字請求未登入401；舊Calendar、Telegram及價格副作用端點403。正式canonical仍`8c382bbc`、Production／Preview D1 binding及staging-family隔離設定一致，未套migration或執行遠端帳目寫入。
- 正常前端build在最終程式版本重新通過；本輪未push／merge、未發布正式版本或其他Worker。
- [線上安全證據](household-voice-context/online-proof.json)；UI使用的語音、AI及匯率為模擬，真實Google／AI／iPhone仍照上表未測，不以部署成功取代。
