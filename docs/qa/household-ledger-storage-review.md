---
title: 家庭帳本保存與外幣本機檢查
date: 2026-12-08
type: qa-report
tags: [kidsledger, household-ledger, fx]
status: local-verified
---

# 本機檢查結論

獨立模組、手動保存與外幣快照的本機檢查通過，未部署。這是 PM 直接驗證，不是先前三角色試點的延伸獨立驗收。[原始結果與程式雜湊](household-ledger-storage-results.json)；需求與限制見[保存契約](../features/household-ledger-storage.md)。

| ID | 檢查及結果 | 證據／界線 |
| --- | --- | --- |
| S01 | 前端 typecheck/build PASS | 新模組有獨立載入 chunk；新目錄加入 coverage，補 React 19 型別。既有大型 bundle 體積警告仍存在。 |
| S02 | 新 Functions strict typecheck、完整 Pages Functions 編譯 PASS | 未部署；Workers 未改，未重測。 |
| S03 | SQLite 路由／金額／授權等 13 項測試 PASS | 測試呼叫實際新路由與 SQL；Google／FX mock，非真實登入。包含未授權、成員共享、磁碟重連、金額精度、快照、故障、重送去重、批次 rollback、版本衝突、600 筆分頁、舊表 sentinel、跨頁版本與矩形圖。 |
| S04 | 真正本機 D1 migration PASS | Wrangler `--local`、獨立 UUID 尾碼 0021，6 個建表／索引指令成功；沒有 `--remote`，未執行遠端 schema。不是完整正向 HTTP＋D1 端對端驗收。 |
| S05 | 實際前端與路由整合 23 項 PASS | 前端由 dist 建置；新路由用 SQLite adapter，舊 API stub，Google／FX mock。涵蓋保存、刷新、模擬第二成員讀寫、匯率／操作者、報表與導覽、故障隔離、舊分頁入口、設定、手機選單、記憶分頁、鎖定及登出。未處理瀏覽器例外 0。 |
| S06 | 公開匯率來源查核 PASS | 閱讀 Frankfurter v2 官方文件，並只讀取得 JPY/TWD、日期 2026-12-07 的 JSON。來源可用不代表所有幣別／日期或費用結算價皆有保證。 |

## 可重現案例

1. `npm run test:household`：兩個合成成員互讀資料，另一個家庭讀不到；客戶端假冒 email 無效。用磁碟 SQLite 保存後關閉連線再開啟，另一成員仍讀到紀錄。
2. JPY 1,000、採用匯率 0.20529，台幣 205.29；USD 12.34 × 32.4 → 399.82；BHD 三位小數與 JPY 零位小數驗證。原幣、採用匯率／實際日期／來源／取得時間均保留。
3. 以舊版編輯或刪除已被家人更新的帳目回 409。改備註不改原匯率快照；模擬來源 quote 後續變動也不重算已入帳金額。
4. 同 operationKey 同內容並行送兩次只寫一次；內容不同回 409。故意讓第二筆 SQL 中止，第一筆、操作紀錄、revision 一併 rollback。
5. 本機預覽 `node scripts/preview-household-ledger.mjs`，開 `/__fixture/alice`；以畫面記入台幣 100.5，再記 JPY 1,000 的模擬匯率支出，三頁合計 305.79。刷新仍在，`/__fixture/bob` 可讀到並修改，保留 Alice 新增者與 Bob 最後修改者。
6. 390×844 淺色、320×568 深色、1280×800 桌面：底部導覽均在 viewport 內且無水平溢出；矩形報表保留。直接查看手機截圖，長內容在自己的內容區捲動。
7. 模擬帳本 API 503，明確顯示錯誤；股票、帳務總覽、家庭現金與行事曆仍能進入。此處只驗證入口及畫面隔離，沒有對舊功能做真實資料讀寫或外部整合回歸。
8. 設定視窗、手機五個功能入口與記憶分頁可用；鎖定後帳本 component 卸載，登出回登入頁。Google 撤銷 token 回呼為測試模擬，沒有宣稱真正驗證 Google 端撤銷。

測試資料與截圖在 git 忽略的 `tmp/household-preview/`，不含真實家人帳目。瀏覽器腳本在測試過程修正了 React 多次點擊必須分開事件、等待畫面更新的問題；最終 23 項來自最後建置，失敗的測試驅動版本未當作通過。

## 未完成與下一步

- 真實 Google 登入與兩位成員的線上存取、實體 iPhone／鍵盤、安全區仍 NOT TESTED。
- Cloudflare preview／正式資料隔離尚未線上核對；沒有遠端 migration、會員設定、部署或 production smoke test。
- AI 影像辨識、折扣分配與多品項外幣換算尾差、獨立匯出／還原、獨立分類管理未完成；不能以本輪手動保存測試代表 AI 驗收。
- 原型維持獨立範例；此輪沒有修改其內容或覆蓋既有固定版本證據。下一步接影像解析草稿與核對流程，並準備確認隔離後的 staging 驗收。
