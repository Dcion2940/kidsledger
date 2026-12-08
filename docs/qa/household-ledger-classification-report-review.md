---
title: 家庭商品分類記憶、報表下鑽與精簡手機標題
date: 2026-12-09
status: staging-deployed-awaiting-iphone
---

# 已確認範圍與錄影

使用者回報上一版實照操作好很多、已儲存帳目，但部分小類仍需手選；要求記住確認結果，圖形點擊後展開明細，以及縮小上方標題。後續明確表示不需要店家，因此記憶以商品品名為主，移除核對頁店家欄位，未清除舊帳目中的歷史備註。

已直接查看使用者26.28秒錄影：00:04–00:06點大類後由底部展開小類環形統計；00:14、00:16小類進入帳目明細；00:22顯示多筆帳目依日期分組。沒有把錄影私人帳目或影格提交到repo。本輪補齊這兩層下鑽，不宣稱已復刻錄影未實測的日曆模式。

## 實作契約

- 0024新增household_ledger_item_choices，只存家庭／來源entry id／正規化商品名／大小類／確認時間。成功receipt批次中與帳目、收據、操作鍵同交易保存；解析草稿、取消、失敗及重送不另外學習。
- 辨識結果在伺服器以家庭範圍查詢已確認分類並優先套用，畫面標「沿用家人確認過的分類」。不把過往帳目或選擇記錄提供給影像模型，未改模型、金鑰或辨識次數限制。
- 品名NFKC、大小寫及多餘空白正規化，保留品牌／數字／容量／標點，不做模糊匹配。「消費總額」這類佔位名稱不學習。同名商品以最新成功確認為準；同一確認時間若有互相衝突選擇，不任意套用。
- 成功編輯已關聯帳目的分類會更新記憶，過期／失敗編輯不會學到被拒絕的分類。分類更名同步更新記憶；停用／不存在／收入類別不套回支出。刪除帳目不自動抹除已確認的分類偏好。
- 新辨識不要求店家，merchant保留空字串以相容舊契約；新帳目不再自動前綴店家。舊快照保留，不批次改寫歷史備註或金額。
- 大類環形圖、矩形面積圖及分類列表皆進入底部小類統計面板；小類圖形／列表進入日期分組帳目。原本已切小類時直接開明細；可再點單筆進入原有詳情，返回保留小類上下文。關閉保留主報表篩選／圖形／位置；鍵盤Enter／Space、Escape與焦點恢復均檢查。
- 手機全站標題改為一行「家庭共用」，測試提示縮短；只調整家庭帳本的外層標題及手機摘要，不改其他模組標題。

## 驗證結果

| 條件 | 結果 | 證據與限制 |
| --- | --- | --- |
| 43項資料/API檢查 | PASS | 新增確認後記憶／家人共享／失敗回滾／拒絕舊版本／分類更名停用／模糊與衝突不套用／100品項批次；保留既有金額、授權、FX、去重與回滾 |
| 22項畫面檢查 | PASS | 實際滑鼠點SVG弧段命中、兩層下鑽、單筆返回、環形／矩形／大小類／收入範圍、鍵盤與面板尺寸；合成Google／AI／匯率，非新真機驗收 |
| 手機標題高度 | PASS | Chromium390與320寬時外層header49px，ledgerTop80；390×664可用帳本576px。另檢查1280×800；底部導覽仍在 |
| 一般建置原流程23項 | PASS | 原四模組入口、記帳／外幣、報表、設定、鎖定、登出及模擬第二成員 |
| 型別／一般build／staging build／整包Functions | PASS | 既有大chunk提示保留，不新增服務或依賴 |
| 測試DB備份與還原 | PASS | 私有完整SQL22119bytes，本機還原10筆、integrity_check=ok；本機忽略目錄，非離機備份 |
| staging 0024與既有確認分類建立 | PASS | 新表建立後從已儲存收據與目前帳目精確對應，10筆分類記憶；既有10筆帳目完整SHA-256前後一致，沒有改金額／分類／備註 |
| 新版實體iPhone Safari／新照片辨識回填 | NOT TESTED | 使用者待重新開啟staging驗證；合成provider證據不代表新版實照已通過 |

面板初次邊界測試在180ms進場動畫未結束時讀取，三尺寸暫時超界；改為等待實際動畫結束後複驗全數PASS，沒有放寬邊界條件。首次故障注入預期HTTP500而端點契約實為503，修正測試預期後確認全批回滾。上述是PM直接檢查，不是新增獨立代理驗收。

[22項UI證據](household-classification-report/ui-results.json) · [一般回歸](household-classification-report/regression-results.json) · [精簡首頁](household-classification-report/home-390.png) · [小類分析](household-classification-report/subcategories.png) · [日期明細](household-classification-report/entries.png)。全部畫面為合成資料。

實際發布版本與線上查核在發布後追加；目前staging DB已備妥，正式站及正式DB未發布／migration。

## 實際發布與線上查核

- 功能commit82061c0；補品名變更來源標示修正da85029。最新staging deployment `ea38811b-5bef-4735-a0da-d45fe53a4af9`，固定入口 https://staging.kidsledger.pages.dev。中間版本c3631c5d已由此版取代。
- 最後9項HTTP隔離PASS，部署入口資產index-P9q2vOqT.js與已檢查的staging build一致；未登入帳本／parse仍401，舊API與副作用端點403。
- 真實D1唯讀呼叫實際recalledChoices函式：9種商品名稱找回9個有效分類，不呼叫OpenAI；這是資料層真實驗證，不能取代新版實照品名擷取的完整流程。
- 10筆確認記憶保留，既有10筆帳目完整雜湊仍不變。Production仍1e29571b／原DB binding；只在Preview套用0024，正式未migration或發布。未推送／合併。
- [線上隔離](household-classification-report/online.json) · [最終帳目不變](household-classification-report/final-data-proof.json) · [真實分類回填](household-classification-report/recall-proof.json)。只保存匿名查核摘要，不包含商品明細、原照、會員號、token或完整SQL。

待使用者重開iPhone測試站確認精簡標題及兩層圖形明細；下一次辨識同名商品時應看見「沿用家人確認過的分類」。同張已入帳圖片的防重規則仍有效，測試回填不需要再次入帳。獨立匯出／還原及正式發布仍待後續階段。
