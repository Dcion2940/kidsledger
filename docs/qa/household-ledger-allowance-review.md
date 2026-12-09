---
title: 未標幣別預設TWD與折讓負號修正
date: 2026-12-09
status: staging-deployed-awaiting-original-image
---

# 回報與確認規則

使用者指定「沒看到幣別預設TWD」，更新先前幣別缺漏必填的規則。另提供手機截圖：商品合計351、調整名稱折讓、金額+7、單據344，結果誤顯示358與多算14。正確為351−7=344。

原始IMG_4317.PNG在指定Downloads路徑不存在，已依檔名檢查，沒有假稱讀到原發票；本輪使用可讀的畫面數字與合成provider重現。私人截圖與原始發票沒有加入git，也沒有再次送給OpenAI。

## 實作

- 未辨識幣別（null／空白／無國別$）預設TWD，可修改；已知NT$／NTD同義標記轉TWD。明確USD／JPY等外幣保留；無法解釋的非ISO外幣標記仍留待確認，不強轉台幣。混合幣別、退款或無法確認支出仍拒絕。
- 回傳currencyDefaulted並經API client傳到核對頁，提示「未標示明確幣別，已預設為台幣（TWD），可修改」。手動改幣別清除預設提示並依外幣契約取得quote。
- 共用normalizeAdjustmentAmount依折讓／折扣／折價券／優惠／減免等減項名稱，將有效金額轉為−abs；已負值不再次翻轉，0保持0。取消／撤銷折扣等反向名稱不強制，未知名稱保留原正負。
- 模型提示、解析草稿、UI輸入、前後端核對、保存快照與idempotency hash使用相同規則。手動輸入「折讓7」也即時顯示−7；保存快照記−7，不留下金額算負、原始紀錄卻為正的矛盾。
- 一般稅／運費加收維持正數，品項自身discount欄位仍為正數減免；不能混淆兩者。只改減項方向，不依單據差額補造數字；真正金額不符仍阻擋。
- 不需migration，不重算／改寫已保存帳目，不改分類記憶、模型、金鑰或用量限制。

## 檢查

| 範圍 | 結果 | 證據 |
| --- | --- | --- |
| 47項資料/API | PASS | 缺幣別與外幣、折讓7／−7、運費+7、未知調整仍顯示14差額、真正差額不被抹平、品項折扣正數不變、快照−7、同批正負等價重送去重；含既有授權／金額／記憶測試 |
| 12項手機畫面流程 | PASS | 模擬缺幣別／正數折讓，畫面−7與差額0；手動輸入及改名稱，改幣別、390／320寬、344保存／重整／報表、明確JPY維持外幣 |
| 前端／Functions型別、staging build、整包Functions | PASS | 既有大chunk提示未新增處理 |
| 原始發票實照與iPhone新版 | NOT TESTED | 原始PNG缺檔；現有圖片是錯誤畫面的證據，不能當作新版實際OCR已成功 |

[12項UI結果](household-allowance-fix/ui-results.json) · [合成修正畫面](household-allowance-fix/review-390.png)。本輪PM直接檢查，不是新增獨立代理驗收。線上部署與版本核對完成後追加。

## 實際發布與線上查核

- 修正commit347f692，staging deployment `6b0a1447-b8d8-4c82-9a87-9244db9802e4`，固定網址 https://staging.kidsledger.pages.dev。
- 最後9項HTTP隔離PASS；入口資產index-C76LqTf1.js與已測build一致。未登入帳本／parse401，legacy與外部副作用路由403。
- 正式canonical仍1e29571b，Preview維持獨立DB b709d7ef；本輪無migration、遠端帳目寫入、既有帳目重算或正式發布。
- [線上證據](household-allowance-fix/online.json)。原始PNG缺檔，未驗真實新照片OCR；使用者可重開測試站重新辨識，核對TWD／折讓−7／合計344／差額0。
