---
title: 日期面板、每日收支游標與環形圖常駐標籤
date: 2026-12-09
status: staging-deployed-awaiting-device-review
---

# 依據與範圍

依使用者08:56錄影確認底部日期選擇、按確定套用、支出圖點按／拖動查看當日金額且保留期間帳單；依附圖補常駐引線、分類名及占比。[行為與實作契約](../features/household-ledger-date-charts.md)。

本輪由PM直接檢查，未新啟獨立代理。隔離本機SQLite、模擬Google與匯率，7筆合成紀錄；不讀寫使用者本機8789或遠端帳目，未呼叫OpenAI。合成12月支出10000、收入500；分類74.82%／20.34%／2.7%／2.14%，不冒稱是原圖帳目。

## 可重現驗收

| 操作／條件 | 預期及實際結果 | 狀態 |
| --- | --- | --- |
| 帳單→日期→上一年→取消 | 原2026年12月、合計10000不變 | PASS |
| 日期→2025年12月→確定 | 只含該月50；年選2026為10123，週12/7–13為214，自訂12/1–5為9786 | PASS |
| 自訂開始晚於結束 | 確定停用，提示日期順序 | PASS |
| 圖表真實touch事件由12/1拖至12/3 | 游標顯示12/3支出7482；空白12/2顯示0，期間帳單仍5筆 | PASS |
| Home／End，切收入→12/8 | 可到月首末；收入500與支出分開 | PASS |
| 報表初次進入，尚未點圖 | 四分類與精確占比、引線均可見 | PASS |
| 實際圓弧touch→小類→點標籤 | 保留分類下鑽與日期分組明細；中央可切小類 | PASS |
| 390／320暗色／1280 | 無橫向溢出、常駐導覽、日期面板確定在畫面內 | PASS |
| 51項資料／API／日期與排版測試 | 閏年、有效月末、週界、空白日期、長期彙總守恆；100分類標籤不相疊且引線不穿環；既有資料/API測試仍通過 | PASS |
| 23項既有流程回歸 | 手動／JPY保存、兩成員讀改、快照／操作者、重整、矩形圖、四舊功能、設定、鎖定、登出 | PASS |
| 型別、一般及staging建置 | PASS；既有大chunk提醒保留 | PASS |
| 實體iPhone Safari新版操作 | 本輪使用獨立headless Chrome模擬觸控，尚未真機複驗 | NOT TESTED |

資料檢查：`npm run test:household`；前端：`npm run typecheck`、`npm run build`、`npm run build:staging`。本輪未改伺服器；發布時再以Cloudflare打包Functions及線上隔離檢查確認。

[23項新UI結果](household-date-chart/ui-results.json) · [23項一般回歸](household-date-chart/normal-regression.json) · [環形圖](household-date-chart/ring.png) · [320暗色](household-date-chart/ring-320.png) · [日期面板](household-date-chart/date-390.png) · [收支趨勢](household-date-chart/trend.png)。以上畫面皆合成資料。

## 部署與待驗事項

已提交功能版 `24282ac`，僅發布staging deployment `40e3c352-1869-4b98-9845-7709214c74ed`，固定網址 https://staging.kidsledger.pages.dev。Functions打包成功，9項HTTP隔離PASS；線上入口 `/assets/index-BwXw93Jn.js` 與已測build一致。正式canonical仍 `1e29571b-e7d5-4acf-a3e5-1f52131bfb02`，Preview獨立DB仍 `b709d7ef-45d0-4564-91b4-cf36a7030b8d`。本輪無migration、遠端帳目寫入或既有帳目重算；查核時測試帳本17筆，此數字是現況讀取，不能當成本輪新增或全資料雜湊不變的證據。沒有推送、合併或正式發布。

[線上證據](household-date-chart/online.json)。新版iPhone仍需確認日期面板、拖動與標籤可讀性；真實新照片、第二成員真機、獨立匯出還原等既有待辦不在本輪宣稱完成。
