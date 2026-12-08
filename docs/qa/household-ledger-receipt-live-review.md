---
title: 家庭帳本真實 AI 單據接入驗證
date: 2026-12-08
status: staging-live-smoke-verified-with-findings
---

# 測試範圍

固定 [staging](https://staging.kidsledger.pages.dev)，deployment `b78a39dd-d86b-40b1-a610-df1add35d643`、runtime commit `10f10532332675d57e049b33b70c481a9b0695a4`。PM直接透過真實Google成員操作，非模擬provider，亦非新增獨立代理驗收。素材是 repo 的合成單據，不含實際購物或私人照片；前次自動選圖卡住由使用者手動選圖解除，未放寬瀏覽器權限。

本輪未改程式、模型設定、部署或Production資料；只在已隔離的測試DB新增合成紀錄。

## 可重現步驟與結果

1. 記一筆 → 拍照／截圖記帳 → 選 `tests/fixtures/receipts/synthetic-jpy.png`，確認預覽為Family QA Store、2026-12-07的日圓單據；按「送出圖片並辨識」。
2. 真實模型讀出Apple數量2、行總額100，Coffee數量1、行總額200，整單折扣−30、實付270。數量未再乘一次；畫面分配90／180日圓，金額正確。
3. 初始建議Apple為餐飲／零食、Coffee為餐飲／飲料。透過大類與底部小類面板，人工改為水果／咖啡；模型建議可修改，未冒充自動正確。
4. 「取得／更新台幣匯率」取得Frankfurter實際報價：1 JPY = 0.20532 TWD，requestedDate及rateDate均2026-12-07，retrievedAt為2026-12-08T15:11:21.058Z。不是本機固定模擬率。
5. 90×0.20532=18.4788 → NT$18.48；180×0.20532=36.9576 → NT$36.96；合計NT$55.44，與整單取分相同，尾差0。勾已核對後新增2筆。
6. 首頁顯示已保存2筆，支出NT$55.44；12/7兩筆，今天及前天空白且不補其他日。重新整理頁面後資料仍在，完整帳單2筆、報表合計均相同。
7. 小類報表咖啡66.7%／水果33.3%；切換矩形面積圖，兩個矩形按2:1比例顯示。捲動報表時底部分頁仍在。
8. 控制面唯讀核對測試DB：entries2、receipts1、AI attempts1；同批次兩筆及收據核對快照／分配90和180／匯率quote均保存。舊交易0、Calendar connections0、通知啟用0；Production deployment仍1e29571b、DB binding未變。

## 條件判定

| 條件 | 結果 | 證據／限制 |
| --- | --- | --- |
| 圖片選取與預覽 | PASS | 使用者手動選圖，瀏覽器自動選圖未修復；不是應用選圖失敗證據 |
| 真實模型擷取金額／日期／幣別／數量 | PASS | 僅此合成樣本；不推估整體準確率 |
| 自動選最具體小類 | FAIL | Apple→零食、Coffee→飲料；人工改為水果／咖啡後保存正確 |
| 模型提醒與已擷取金額一致 | FAIL | 顯示「items 與 adjustments 加總不符 total，請檢查。」但100+200−30=270；提醒來自模型，應用整數計算／驗證結果正確 |
| 折扣比例分配／真實匯率／快照／保存 | PASS | 90／180日圓；NT$18.48／36.96；DB快照相同 |
| 重新整理、帳單與報表 | PASS | 2筆、NT$55.44，分類比例相符 |
| 隔離與正式部署不變 | PASS | 測試DB舊資料仍0，正式canonical及binding相同 |
| 真實私人發票／模糊圖片／只有總額截圖 | NOT TESTED | 本次沒有送出私人單據 |
| 第二位成員與實體iPhone | NOT TESTED | 需家人各自登入及手機相機／相簿／鍵盤／安全區驗收 |
| 大量實際單據準確率及費用 | NOT TESTED | 一次provider嘗試不構成準確率或費用量測 |

## 品質發現與下一步

QA-LIVE-01：分類有效但不夠精準，保留人工核對。後續改善分類指示與代表性樣本，不能用硬編碼這張英文單據的結果宣稱模型已改善。

QA-LIVE-02：模型自行計算產生錯誤提醒；金額一致性應以應用的確定性整數驗證為準。後續可將辨識疑慮與計算錯誤分開呈現，避免讓使用者把模型提醒當作確定的計算結果。本輪先留證，未為抹除發現而過濾提醒。

本次只確認真實接入與核對後保存可用，必要品質條件仍有FAIL及NOT TESTED，不宣稱完整驗收或正式發布。先做iPhone與第二帳號檢查，再以取得授權的實際單據檢查分類與提醒品質；正式上線及獨立匯出／還原另行安排。

[機器可讀DB證據](household-ledger-receipt-live.json) · [隔離與備份紀錄](household-ledger-staging-review.md) · [素材預期](../../tests/fixtures/receipts/synthetic-jpy.expected.json)。證據不含Google token、成員email、key或正式私人帳目。測試DB的兩筆合成紀錄保留供重讀核對，沒有刪除。
