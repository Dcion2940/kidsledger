---
title: 家庭帳本 staging 隔離驗收
date: 2026-12-08
status: staging-partially-verified
---

# 發布前檢查

- PASS：完整正式 D1 SQL export、本機還原及 integrity_check；Time Travel bookmark 已保存私有檔。
- PASS：新建獨立 staging DB、匯入空 schema 與0021–0023，未複製正式資料；Preview 綁定已切新 DB，API 查核 Production 設定完全相同。
- PASS：33 項資料／API／middleware 測試。11 類禁用路由不呼叫 downstream，6 類允許路由正常傳遞；正常環境不攔截。
- PASS：6 項 staging 前端檢查，桌面1280／手機390及320；舊快取與舊記憶分頁不會回灌或切回舊功能，只發家庭帳本 API。
- PASS：一般建置23項原流程回歸；前端型別／兩種build、Functions型別及整包編譯成功。既有大chunk提示未新增處理。
- 查核限制：本機前端使用合成帳號／provider，不能取代真實Google、OpenAI及iPhone。線上發布與驗收須在實際發布後追加。

證據與備份留在 tmp/staging-audit/；私人完整SQL及設定不入git。工程契約見 [staging隔離與恢復](../features/household-ledger-staging.md)。

## 首次線上隔離檢查

Preview d60cf60a（commit 6c83383）已發布至 staging，9 項 HTTP 檢查通過：靜態頁200、舊API403、未登入帳本／影像API401、解鎖端點仍可用。新DB帳目／Calendar connection／舊交易均為0，通知關閉；正式 deployment 1e29571b 不變。使用者已在Preview補上既有OpenAI key。

真實瀏覽器發現舊Google登入已過期，載入時自動開授權popup遭阻擋，讓帳本停在讀取。修正為帳本不自動彈登入、過期快速失敗並顯示「重新登入 Google」，使用者點按才授權；補Google error_callback處理popup失敗／關閉，session更新時重讀而不丟草稿。本機過期登入專項檢查PASS，真實重登及辨識仍待複驗。

## 2026-12-08 最新測試部署與受阻項目

- 版本：`10f10532332675d57e049b33b70c481a9b0695a4`（Google 過期登入修正），deployment `b78a39dd-d86b-40b1-a610-df1add35d643`，固定入口 https://staging.kidsledger.pages.dev。
- PASS：真實授權 Google 成員完成登入，家庭帳本讀取成功，首頁顯示今天／昨天／前天且各日無帳目；不是本機假帳號。第二位成員與跨裝置仍 NOT TESTED。
- PASS：對此最新 deployment 重做 9 項 HTTP 檢查；未登入帳本／parse 為401，舊讀寫／排程／同步端點403，解鎖入口缺密碼400。Preview key 已配置，但配置存在不代表模型已成功呼叫。
- PASS：控制面唯讀確認 Preview DB 仍為獨立 `b709d7ef-45d0-4564-91b4-cf36a7030b8d`，帳目0、Calendar connection0、舊交易0、通知啟用0；正式 canonical deployment 仍為 `1e29571b-e7d5-4acf-a3e5-1f52131bfb02`，正式DB binding未變。
- BLOCKED（瀏覽器操作）：進入「記一筆 → 拍照／截圖記帳 → 選截圖／照片」，自動選圖沒有帶入檔案；filechooser等待中斷，原生選圖備援未出現Open視窗。尚未按「送出圖片並辨識」，沒有新增帳目；不能據此判斷應用程式選圖或模型有錯。下一步由使用者在保留頁面手動選取合成圖後繼續。
- NOT TESTED：真實模型的兩品項辨識、JPY→TWD quote、整批保存／重讀／報表一致性，以及實體 iPhone 相機、方向、鍵盤、安全區；必要條件尚未全部通過，不可宣稱整體驗收完成。
- 合成素材：`tests/fixtures/receipts/synthetic-jpy.png`，日期2026-12-07，Apple兩件行總額100日圓、Coffee行總額200、整單折扣−30、總額270，預期分配90／180日圓；不是實際購物或私人單據。匯率須依真實API回應核對，不套用本機模擬率。
- 機器可讀線上證據：[最新隔離結果](household-ledger-staging-online.json)。上述瀏覽器結果為PM直接檢查，並非新增獨立代理驗收。

## 同日接續：選圖阻礙解除及真實接入結果

使用者手動選取合成圖後，真實Google＋OpenAI＋Frankfurter＋遠端D1完整接入已驗證一次：兩品項分配90／180日圓、匯率0.20532（12/7）、台幣18.48／36.96，合計55.44。重整仍在，帳單及小類環形／矩形報表一致；控制面確認entries2、receipts1、AI attempts1，舊交易／Calendar connection／通知啟用仍0，正式deployment及binding未變。

上節「0筆、尚未呼叫模型」為中斷前歷史，已由本節取代目前狀態。模型分類不精準及錯誤合計提醒各記FAIL；不是全部驗收通過。實單、第二帳號與實體iPhone仍NOT TESTED，詳見 [本次真實接入及品質發現](household-ledger-receipt-live-review.md)。自動選圖能力尚未確認恢復，但使用者已證明網站可手動選圖。
