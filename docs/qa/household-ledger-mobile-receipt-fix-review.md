---
title: 手機首次導覽、商品折價券與核對差額修正
date: 2026-12-09
status: staging-deployed-awaiting-iphone-and-live-receipt
---

# 使用者回報與修正

使用者提供iPhone Safari畫面及實際發票：首頁首次看不到底部分頁；商品40與70元折扣漏辨識，分類常缺小類，空白整單調整列又阻擋儲存，畫面沒有合計差額。這是舊staging runtime 10f1053的真機FAIL，先前Chromium模擬不涵蓋它。

修正為動態可視高度加完整flex容器；新增每品項正數商品折扣欄位；影像schema與提示要求對應COUPON／尾端負號；只將真正整單優惠按淨額比例分配。常見品名配合有效小類提供建議，不把無法辨識的項目硬塞到預設類別。

核對區獨立於名稱／分類驗證，顯示商品實付合計、整單調整、目前合計、單據總額、多算／少算金額；未勾選／分類缺漏等仍有明確原因。調整名稱選填，空白調整列不阻擋。

## 已執行檢查

| 範圍 | 結果 | 證據／限制 |
| --- | --- | --- |
| 真實路由與SQLite資料測試37項 | PASS | 含8列合成商品、兩張特定品項折價券、重複商品保留、資料庫快照、舊review無discount相容、分類有效性及失敗回滾 |
| 金額回歸 | PASS | 原額179−40=139、349−70=279；8列原額2352−110=2242；未把商品折扣分給其他列 |
| UI流程19項 | PASS | 合成Google／AI／匯率，本機獨立DB；首次載入與refresh、空白欄位仍顯示多算40、空調整列不阻擋、保存與報表一致 |
| 冷啟動導覽 | PASS | Chromium 390×664、390×844、320×568、1280×800；未先拍照即可看到nav，並測高度844→568→664。這不是iPhone Safari實測 |
| 一般建置原流程23項 | PASS | 手動／外幣／報表／重讀／多成員模擬、舊四模組入口、設定、鎖定、登出。未改其他分頁高度 |
| 前端與Functions型別、一般與staging build、整包Functions編譯 | PASS | 既有大chunk提示保留；沒有新增依賴或服務 |
| 新版真實OpenAI對私人發票的辨識 | NOT TESTED | 本輪未再上傳私人照片；提示變更與合成provider測試不能代表實照準確率 |
| 修正後實體iPhone Safari | NOT TESTED | 請重開測試站先看導覽，再重新辨識原發票，確認折扣／分類／總額 |

本輪PM直接檢查，未新增獨立代理。角色試點的歷史驗收不能代替本輪。

## 證據

- [19項UI結果](household-receipt-fixes/ui-results.json)、[23項一般回歸](household-receipt-fixes/regression-results.json)。
- [冷啟動首頁390×664](household-receipt-fixes/home-390-664.png)、[商品折扣後差額核對](household-receipt-fixes/balance.png)。畫面明示模擬，均不含使用者私人資料。
- 原始HEIC只在本機讀取；照片／會員號／私人截圖不入repo。工程契約見[拍照記帳規格](../features/household-ledger-receipts.md)。

發布後再追加實際commit、deployment與線上查核，不把待發布寫成已部署。正式站不在本輪範圍；無migration或正式帳目異動。

## 實際發布與線上查核

- 已發布修正commit `9b9dd73`，Preview deployment `f454238e-eb11-4b04-b2a5-ab3430549984`；固定入口 https://staging.kidsledger.pages.dev。
- 9項HTTP隔離查核PASS；部署入口資產 `/assets/index-C0rSchhE.js` 與已檢查的staging build一致。
- Preview DB仍為獨立b709d7ef，帳目仍2筆；舊交易／Calendar connections／啟用通知仍0。正式deployment仍1e29571b，正式DB binding未變。本輪未新增遠端帳目或migration，也未再次呼叫真實影像模型。
- [線上查核證據](household-receipt-fixes/online.json)。修正後的實照辨識與iPhone Safari仍NOT TESTED；請重開測試站先確認導覽，再重新選圖辨識，舊草稿不會自動重新分析。
