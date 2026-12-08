---
title: 家庭帳本 AI 接入本機驗證
date: 2026-12-08
status: local-verified
---

# 範圍與結論

影像解析端點、React 核對、比例分配、台幣快照與原子批次已接入程式並完成模擬本機檢查。PM 直接驗證，不是新增的獨立代理驗收；真實模型準確率及 production 未驗收。

## 驗收證據

| 條件 | 結果 |
| --- | --- |
| 家庭授權先於模型；缺配置、錯格式及過大請求拒絕 | PASS，實際路由／串流限制 |
| 模型只接有效支出分類、strict schema、解析不入帳 | PASS，檢查 mock provider request 與空帳目表 |
| 不確定欄位留空、只有總額一筆、退款拒絕 | PASS，API 與 UI |
| 每日 20 次原子限制、provider 429／失敗／未完成／逾時 | PASS，mock 錯誤不造草稿或支出 |
| 數量不再乘、整單調整比例分配與精確尾差 | PASS，BigInt、原幣精度、運費動態核對及 JPY 台幣 +0.01 尾差 |
| 日期／幣別變更撤銷 quote；無匯率／未核對／合計不符拒絕 | PASS |
| 各品項分類、底部面板、焦點／Escape／背景 inert | PASS |
| 原子批次、同 key 重送、同圖新 key、audit 失敗回滾 | PASS，SQLite transaction adapter 與 UI，非遠端 D1 驗收 |
| 家人停用分類，整批拒絕後保留草稿重選 | PASS，3 項最終重現 |
| 首頁／帳單／報表加總、刷新與另一成員共用 | PASS |
| 取消保留手動草稿、晚到辨識不復活、連點不重複 | PASS |
| 手機淺深色、底部分頁、舊模組入口／鎖定／登出 | PASS，舊 API stub，非正式線上回歸 |

- npm run test:household：32 項 PASS（原 23＋本輪 9）。
- 瀏覽器：22 主流程＋12 邊界＋3 分類衝突＋23 原流程回歸，全部 PASS、無 Runtime exception。
- npm run check、npm run check:household-functions、整包 Functions build 成功；既有主 bundle 大小提示仍在。
- 真正本機 D1：使用 wrangler.household-local.toml、--local、獨立 persist-to，0023 兩條建表成功；未用 --remote。
- 8789 更新前備份，更新後原 2 筆完整帳目 SHA-256 不變：bdaa4837f7aa875a0e0baacc050bca24bdd76c437e1bd1638bdef6b86a57eb21。所有清理測試指向 8790 隔離 DB。

曾修正錯誤預期值：JPY 90／180 逐項換算應加總 NT$55.43，換算程式正確未改。圖片讀取由可能卡住的離 DOM decode 改用 onload／onerror 並加 10 秒逾時。最終複驗另修正請求數基準，不把先前測試呼叫算成自動上傳。

## 重現入口

1. 執行上述三個 npm 檢查；Functions 與前端分別檢查。
2. 啟動隔離 fixture：環境變數 HOUSEHOLD_PREVIEW_PORT=8790、HOUSEHOLD_PREVIEW_DATABASE=tmp/receipt-ai/acceptance.sqlite，執行 node scripts/preview-household-ledger.mjs。
3. /__fixture/alice → 記一筆 → 拍照／截圖。選圖只預覽，按辨識才上傳。固定 mock 為 JPY 100／200、折扣 -30、總額270，分配90／180、模擬rate0.20529、合計NT$55.43，並非真實辨識。
4. 改分類／金額造成合計不符，再恢復、取匯率、核對並連按新增。刷新及換 /__fixture/bob，重傳同圖應不多一筆；另試總額、錯誤、延遲取消與分類衝突。
5. 本機腳本及截圖在忽略目錄 tmp/receipt-ai/：browser.mjs、edges.mjs、conflict.mjs、regression.mjs、review-390.png、summary-320.png。清理腳本禁止改指使用中的 8789。

[原始結果及來源雜湊](household-ledger-receipt-ai-results.json)。先前原型／分類／保存報告保留為各階段歷史證據。

## 尚未驗證

本機無真實 key，未發付費請求；provider、Google、匯率均模擬。真實照片準確率、模型帳戶權限與費用、圖片讀取 10 秒超時實際分支、實體 iPhone 相機／HEIC／方向、跨裝置、遠端 D1 交易及正式舊功能 smoke test 均未驗收。未部署、推送、遠端 migration 或正式資料異動。不同拍攝／編碼只做精確 hash 去重；匯出／還原未完成，發布前先核對隔離及恢復路徑。
