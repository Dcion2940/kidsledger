---
title: 家庭帳本大類柔色雙色檢查
date: 2026-12-08
status: local-verified
---

# 大類與小類風格統一

使用者要求把已選定 A 柔色雙色延伸至大類。記一筆、底部小類面板的父類列、類別管理共用 `CategoryGlyph`；13 個支出及 3 個收入大類均有對應色系，自訂類別使用柔色標籤。選中以外框標示而保留原色。

PM 直接檢查，非獨立代理驗收：

- PASS：前端 TypeScript 與 Vite build。既有主 bundle 大小提示仍在。
- PASS：9 項瀏覽器檢查，含支出／收入全量、大類選取外框、面板父類配色一致、管理頁 13 大類與 72 小類，以及自訂類別備用圖示；無 Runtime exception。
- PASS：390×844 淺色及 320×568 深色沒有水平溢出；直接查看記一筆與管理頁截圖，圖示及文字可辨識。
- PASS：使用中的 8789 預覽原兩筆帳目完整 hash 保持 `bdaa4837f7aa875a0e0baacc050bca24bdd76c437e1bd1638bdef6b86a57eb21`。

原始檢查及來源雜湊：[major-icons-results.json](household-ledger-major-icons-results.json)。本機重現腳本／截圖在忽略目錄 `tmp/icon-style-a/major-browser.mjs`、`major-grid-390.png`、`major-manager-320.png` 等；腳本只清理 8790 的隔離 fixture，不對 8789 執行。網站端以 `npm run check` 驗證。

本輪只變更前端圖示／CSS，不改 API、分類設定、資料表或金額計算，因此未重跑資料／Functions 測試。8789 沿用持久化合成帳目，刷新即可載入新建置；Google／FX 是模擬，真實手機／成員驗收仍待後續。未推送、部署或執行遠端 migration。
