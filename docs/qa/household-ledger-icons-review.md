---
title: 家庭帳本 A 柔色雙色圖示檢查
date: 2026-12-08
status: local-verified
---

# 範圍與結果

使用者選定 A 柔色雙色後，將 72 個預設小類的標題對照圖示套入小類面板／類別管理。PM 直接執行本輪檢查，並非新一輪獨立代理驗收。沿用現有分類與權限；舊模組、AI、部署均不在本輪。

| 檢查 | 結果／證據 |
| --- | --- |
| 72 個預設小類均有有效語意圖示；同一大類不重複 | PASS；資料測試及實際 DOM 全量檢查 |
| 13 個大類的小類面板都使用對應圖示 | PASS；逐一打開面板，未出現通用 Tag |
| 改名、停用／恢復、重新讀取及另一成員 | PASS；23 項路由／資料測試含兩項新測試；瀏覽器另確認咖啡改名後仍為 Coffee |
| 原分類流程 | PASS；19 項瀏覽器檢查，包括草稿、焦點、增改停用、保存、收入及另一成員 |
| 圖示視覺 | PASS；實際 SVG 的 72 項淺／深色總覽逐張查看；修正填色遮住旅館／火車等線條問題 |
| 手機佈局 | PASS；390×844 淺色、320×568 深色的管理頁／面板，捲動、固定控制與水平界線檢查；本次只變更圖示，不動導航 |
| 前端／伺服器 | PASS；typecheck、Vite build、Functions strict check、整包 Functions build；既有大 chunk 提示仍在 |
| 使用中的 8789 預覽資料保護 | PASS；更新前備份，更新後原 2 筆完整帳目 SHA-256 相同：`bdaa4837f7aa875a0e0baacc050bca24bdd76c437e1bd1638bdef6b86a57eb21` |

16 項圖示瀏覽器檢查、19 項分類回歸均 PASS，無 Runtime exception。結構化原始結果與程式雜湊見 [icons-results.json](household-ledger-icons-results.json)。

## 重現與限制

1. `npm run check`、`npm run check:household-functions`、`npm run test:household`。
2. 建置後以 `HOUSEHOLD_PREVIEW_PORT=8790 HOUSEHOLD_PREVIEW_DATABASE=tmp/icon-style-a/acceptance.sqlite node scripts/preview-household-ledger.mjs` 啟動隔離本機 fixture；不可對使用中的 8789 執行清空腳本。
3. 進入 `/__fixture/alice` → 類別管理，逐一查看 13 類；返回記一筆，逐類打開底部面板；咖啡改名後刷新再查看圖示。
4. 本機腳本／截圖保存在忽略目錄 `tmp/icon-style-a/`：`browser-regression.mjs`、`icons-browser.mjs`、`all-icons-light.png`、`all-icons-dark.png` 等。總覽複用實際渲染的 SVG／CSS，另排成聯絡表供逐項查看，並非產品頁面佈局。

8789 使用合成 Google／FX 與持久化測試 SQLite；真實 Google、正式 D1、實體 iPhone 尚未驗收。無部署、推送、遠端 migration 或正式資料異動。新自訂名稱無法辨識時使用柔色標籤，尚無手動選圖功能。既有分類／保存驗收報告為歷史凍結證據，不覆寫。
