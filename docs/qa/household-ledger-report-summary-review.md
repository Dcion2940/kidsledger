---
title: 報表收支兩欄與省略幣別
date: 2026-12-09
status: staging-deployed-awaiting-device-review
---

# 確認規則與實作

使用者要求報表只留支出與收入，拉開間距避免數字互擠，移除結餘；幣別省略，預設TWD。

- 主報表摘要改為支出／收入兩欄，欄間最少28px、寬螢幕最多56px。480px以下且任一格式化金額超過11字元時，改為上下排列、間距18px，避免長數字斷開或擠到另一欄。
- 主報表、環形圖、矩形圖的金額說明、排名與下鑽統計／帳目列表統一使用`reportAmount`，省略NT$／TWD；沿用已保存台幣分，不改計算／精度／匯率快照。
- 報表不再展示結餘。首頁卡片及帳單的結餘與幣別保留；點入單筆帳目時仍使用原明細介面，非TWD原幣與匯率資訊保留。
- 僅改家庭帳本前端，無API、migration、遠端寫入或歷史帳目重算。

## 檢查

PM直接檢查；隔離SQLite與headless Chrome、模擬Google／匯率。11項針對性UI PASS：兩欄正確10000／500、無結餘或幣別、分類圖示／金額、收入切換、下鑽圖形與排名／帳目無幣別、期間變更後50／0、首頁及帳單保持原行為；390／320暗色與1280的合成長收支金額不溢出或互擠。大金額僅暫改專用fixture，finally復原，未操作使用者本機或遠端帳目。

型別及staging build PASS；既有chunk提醒保留。範圍只涉及報表呈現，未重跑前輪23項全流程。最新實體iPhone NOT TESTED，不把模擬當真機通過。

[11項UI結果](household-report-summary/ui-results.json) · [正常390](household-report-summary/normal-390.png) · [長金額320暗色](household-report-summary/large-320.png) · [長金額390](household-report-summary/large-390.png)。畫面皆合成資料。

## 部署

功能提交 `15dda06` 已僅部署staging `7b51ed40-87d9-46a3-80ba-243453eccd8f`，網址 https://staging.kidsledger.pages.dev。Functions打包成功，9項HTTP隔離PASS，入口 `/assets/index-CNfPco1b.js` 與已測build一致。正式canonical仍 `1e29571b-e7d5-4acf-a3e5-1f52131bfb02`，Preview獨立DB binding不變；查核時17筆帳目為現況讀取，本輪無migration、遠端寫入、重算、推送、合併或正式發布。

[線上證據](household-report-summary/online.json)。iPhone新版、實照／第二成員真機及獨立匯出還原待辦延續。

## 2026-12-09 最新規則：所有台幣金額統一 $

使用者更新上節「報表省略前綴」：首頁／帳單／報表所有金額前面統一 `$`，不用NT。這是台幣展示規則，保存幣別、換算與精度不變，報表仍無結餘。

`domain.twd`統一輸出`$ `；首頁摘要沿用固定2位小數，其他位置沿用最多2位。`reportAmount`直接引用同一formatter，避免報表再次分歧。單筆明細、記一筆台幣換算、圖表aria說明與下鑽一起更新；拍照核對的TWD商品實付、折扣、分配、原額／總額、調整、差額及入帳預覽亦統一。外幣原額／匯率保留JPY等明確幣別；幣別輸入與API仍使用TWD，不把資料改成美元。來源單據的NT$辨識同義字保留，不是可見金額前綴。

15項隔離本機UI PASS：首頁含負結餘、正負帳目列、單筆、帳單合計／零日／日均、報表兩欄及0收入、環形／矩形圖說明、排名與下鑽，TWD單據351−7=344與差額0，JPY原幣／匯率仍明確而台幣結果用$；390／320暗色首頁金額不蓋眼睛。51資料/API及型別／staging build PASS，未新增鏡像單元測試、未重跑舊23項UI全流程。畫面與資料皆合成、未呼叫真實AI或遠端寫入；實體iPhone NOT TESTED。

[15項結果](household-report-summary/dollar-ui-results.json) · [首頁390](household-report-summary/dollar-home-390.png) · [首頁320暗色](household-report-summary/dollar-home-320.png) · [報表390](household-report-summary/dollar-reports-390.png)。功能提交 `74ecf2c` 已僅部署staging `8de67cb1-cd77-4d89-a5f7-aa0d8cf7d841`；Functions打包成功，9項線上隔離與入口 `/assets/index-B-qWcTyJ.js` 比對PASS。正式canonical仍1e29571b，Preview獨立DB binding不變，查核時17筆；本輪無migration、遠端帳目寫入、重算、推送／合併或正式發布，最新iPhone未測。[最新線上證據](household-report-summary/dollar-online.json)。

### 紀錄同步接續

功能筆記的最新狀態及「全分頁金額統一$」歷史已取得成功寫入回報；駕駛艙及功能地圖的更新在前輪遇使用量上限，未執行。使用者接續後，Obsidian讀取的自動權限審查兩次逾時，未成功重新讀取或補寫；這不是安全拒絕。本機發布證據可先提交，第二大腦剩餘兩頁待明確批准或審查恢復後，先重讀原檔再補最新版本74ecf2c／8de67cb1、$展示規則及驗證摘要，避免覆蓋後續更動。不為補紀錄重新部署或重寫帳目。

同日正式發布準備接續：Obsidian讀寫已恢復，重新讀取後已補齊功能筆記、駕駛艙及功能地圖的全分頁$格式與準備提交22f07e0狀態，前節同步待辦解除。測試站runtime仍74ecf2c／8de67cb1，正式未發布；下一步以[正式準備驗收](household-ledger-production-readiness.md)的第二帳號及最後批准為準。
