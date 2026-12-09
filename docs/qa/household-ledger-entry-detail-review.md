---
title: 帳目分類圖示與精簡明細
date: 2026-12-09
status: locally-verified-awaiting-staging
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

本機驗證完成，待本輪staging發布及線上核對；正式站不發布，無migration、遠端寫入或既有資料重算。iPhone新版與既有實照／第二成員真機／獨立匯出還原待辦延續。
