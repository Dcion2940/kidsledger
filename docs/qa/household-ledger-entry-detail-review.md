---
title: 帳目分類圖示與精簡明細
date: 2026-12-09
status: staging-deployed-awaiting-device-review
---

# 確認範圍

使用者依附圖要求帳目列前加logo；單筆明細只留日期、分類、備註，非TWD另顯示原幣及換算匯率。取得時間、新增者、最後修改繼續保存於後台，不在畫面顯示。本節更新先前需要在明細展示稽核資訊的UI條件，資料保存要求不變。

- 首頁、帳單與報表下鑽帳目列均加入圖示；有小類使用既有柔色雙色小類圖示，沒有小類回到大類，未知大類使用既有自訂圖示。單筆金額旁亦顯示相同圖示。
- TWD明細的欄位恰為日期／分類／備註；外幣恰加原幣／換算匯率。台幣總金額、返回、修改與刪除保留。
- 匯率日期／來源、取得時間、新增者及最後修改均不再渲染到明細DOM。原始帳目、操作者、時間及匯率快照仍由原API／DB保存；不做隱藏欄位的資料刪除或migration。
- 實作只改 `features/household-ledger/` 的 `EntryGlyph.tsx`、帳本頁、報表下鑽及CSS，不改API、Types或模型。

## 驗證

PM直接檢查，未新啟獨立代理；本機隔離SQLite、模擬Google／匯率與headless Chrome，未寫入使用者預覽或遠端資料，也未呼叫AI。

| 範圍 | 預期／實際與結果 |
| --- | --- |
| 11項UI | PASS：首頁及完整帳單均有圖示，藥品Pill、食材Carrot、書籍BookOpen、奶粉FormulaTin及薪資大類不再相同；TWD明細僅3欄、JPY僅5欄；隱藏的欄位及email不在明細DOM；報表帳目圖示／開啟明細／返回脈絡保留；320暗色與1280版面無圖示、文字、金額重疊或橫向溢出 |
| 23項一般回歸 | PASS：手動／JPY保存與重整、兩人讀改、報表與舊四模組、設定、鎖定、登出；依新UI條件改用本機API確認新增者alice／修改者bob、匯率與取得／修改時間仍保存，沒有放寬後台資料要求 |
| 前端型別及一般／staging build | PASS；既有大chunk提醒保留。未改後端；發布仍打包Functions並查核線上隔離 |
| 最新實體iPhone | NOT TESTED；尺寸模擬不宣稱為真機通過 |

[11項UI](household-entry-detail/ui-results.json) · [23項回歸](household-entry-detail/normal-regression.json) · [帳單390](household-entry-detail/bills-390.png) · [320暗色](household-entry-detail/bills-320.png) · [TWD明細](household-entry-detail/twd-390.png) · [JPY明細](household-entry-detail/jpy-390.png)。畫面皆合成資料，私人參考圖不入git。

## 部署

功能提交 `ff1bc3f` 已僅發布staging deployment `59e8c1fd-c3f3-4f05-b469-bf7f6c4ff761`，固定網址 https://staging.kidsledger.pages.dev。Functions打包成功，9項HTTP隔離PASS，入口 `/assets/index-BZWi63wa.js` 與已測build一致。正式canonical仍 `1e29571b-e7d5-4acf-a3e5-1f52131bfb02`，Preview獨立DB仍 `b709d7ef-45d0-4564-91b4-cf36a7030b8d`；查核時遠端17筆僅為現況讀取，本輪無migration、遠端寫入或既有資料重算，未推送／合併／正式發布。

[線上證據](household-entry-detail/online.json)。iPhone新版與既有實照／第二成員真機／獨立匯出還原待辦延續。

## 2026-12-09 報表分類列表漏加圖示補正

使用者指出報表明細仍缺logo。確認前輪僅在報表下鑽後的帳目列加圖示，主報表分類排名與下鑽小類統計列表確實漏加；前輪檢查範圍不完整。

補齊主報表大類／小類排名及下鑽小類統計：沿用同一柔色雙色圖示，未分小類回到大類。`EntryGlyph`僅需要分類／小類識別，不建立假帳目；金額、百分比、圖形和點擊行為不變。CSS只對報表列補間距與文字換行。無後端、資料寫入或migration。

12項本機針對性UI檢查PASS：主報表4大類與4小類映射、小類排名直接開帳目、大類→小類圖示→帳目→詳情→返回、環形與矩形兩種圖形的列表、收入未分小類回退、390／320暗色／1280無圖示文字金額重疊或橫向溢出。型別與staging build PASS，畫面已直接檢視；未改後端或舊四模組，不重跑前輪23項全流程。測試為隔離headless Chrome及合成資料，實體iPhone未測。

[12項報表檢查](household-entry-detail/report-rankings-ui.json) · [主分類](household-entry-detail/report-major-390.png) · [小類統計](household-entry-detail/report-child-390.png) · [320暗色](household-entry-detail/report-major-320.png)。補正功能提交 `ad2f585` 已僅部署staging `bc79594d-2dd9-4472-a54e-515529e98dc3`；9項線上隔離及入口資產 `/assets/index-47v8cTZc.js` 比對PASS。Functions打包成功，正式canonical仍1e29571b，Preview獨立DB binding不變，本輪無migration或遠端寫入；查核時帳目17筆。未推送／合併／正式發布，最新iPhone未測。[本次線上證據](household-entry-detail/report-rankings-online.json)。
