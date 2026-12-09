---
title: 首頁本月收支摘要卡樣式
date: 2026-12-09
status: staging-deployed-awaiting-device-review
---

# 首頁摘要卡

依使用者 IMG_F9CC3B7D6E9D-1.jpeg 圈選區域重製：白色圓角卡片銜接綠色標題區，紅色本月支出標題、放大台幣金額、下方收入及月結餘、寬版綠色記一筆按鈕。保留精簡網站標題，不加入原App的資產、會員及裝飾橫幅。私人原圖不入git。

- 右上改用目前年月；金額以已保存的本月台幣分合計，摘要固定兩位小數，不改帳目或換匯計算。
- 標題雙箭頭可切換主要收入／支出，月結餘維持收入減支出；眼睛同時遮蔽三個摘要金額，再點復原。這是首頁摘要的暫時顯示狀態，不會隱藏下方帳目，也不儲存成家庭設定；離開首頁重新進入恢復預設。
- 首頁固定三天、既有記一筆／AI入口、類別管理、重新讀取及底部分頁保留。報表仍使用原本的三欄合計；新增樣式僅作用於首頁卡片。
- 實作位於 `features/household-ledger/HomeSummary.tsx`，整合與CSS維持同模組範圍；無後端、migration、遠端寫入或帳目重算。

## 驗證

PM直接檢查，未新增獨立代理。使用獨立SQLite與headless Chrome觸控事件；月支出10000、收入500、結餘−9500皆合成。既有8789預覽及遠端資料未作為測試寫入目標。

| 範圍 | 結果與可重現步驟 |
| --- | --- |
| 12項首頁UI | PASS：首頁核對本月合計及排除跨月資料，眼睛遮三金額／復原、箭頭切收入、三天日期不變；390／320暗色／1280無橫向溢出、按鈕與固定導覽可見；記一筆通往手動及拍照，帳單趨勢及報表標籤／矩形切換可用 |
| 1項大金額版面 | PASS：僅本機fixture暫改合成TWD分，320px主金額NT$1,234,575,856.12不截字、不蓋眼睛；結束復原fixture。未用此案例宣稱實際財務資料正確 |
| 23項原流程回歸 | PASS：含零資料、手動／JPY保存、重整、兩成員讀改、操作者及匯率快照、舊四模組、設定、鎖定／登出 |
| 前端型別、一般及staging build | PASS；既有大chunk提醒保留。未改伺服器；發布時仍打包Functions及查核線上隔離 |
| 最新實體iPhone | NOT TESTED；手機尺寸模擬不當作真機已驗收 |

測試時先等待React完成切換再檢查矩形圖；初次同步點擊立即讀DOM造成時序誤判，調整等待後通過，沒有放寬產品條件。[12項UI](household-home-summary/ui-results.json) · [大金額](household-home-summary/large-results.json) · [23項回歸](household-home-summary/normal-regression.json)。

[390首頁](household-home-summary/home-390.png) · [320暗色](household-home-summary/home-320.png) · [大金額320](household-home-summary/large-320.png)。畫面皆合成資料。

## 部署

功能提交 `184fa70` 已僅發布staging deployment `e236760a-d6f0-4d90-a960-7af14c2d1ea8`，固定網址 https://staging.kidsledger.pages.dev。Functions打包成功；9項HTTP隔離PASS，入口 `/assets/index-B08cjxXe.js` 與已測build一致。正式canonical仍 `1e29571b-e7d5-4acf-a3e5-1f52131bfb02`，Preview獨立DB `b709d7ef-45d0-4564-91b4-cf36a7030b8d` 綁定不變；遠端17筆為查核現況，本輪未寫入或重算。沒有migration、推送、合併或正式發布。

[線上證據](household-home-summary/online.json)。新版iPhone可重開測試站檢視摘要卡、切換金額與記一筆，原有實照／第二成員真機及獨立匯出還原待辦延續。
