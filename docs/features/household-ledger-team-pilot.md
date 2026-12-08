---
title: 家庭帳本三角色試點與獨立驗收紀錄
date: 2026-12-08
type: engineering-review
tags: [kidsledger, household-ledger, multi-agent]
status: complete
---

# 三角色試點

結果：原型範圍的必要條件 P01–P12 全部 PASS。第一輪發現 QA-01，經製作代理修正後，在第二輪及使用量中斷後的恢復確認中通過。這是原型驗收與團隊流程試跑完成，不是正式版交付或人類滿意度保證。

## 授權與安全檢查點

PM 已直接讀取來源聊天 `01a22837-e5fd-76e0-adcf-da44ff81df6b`：前一則助理列明 PM／製作／驗收安排與本次雙向傳訊範圍，使用者接著回覆「可以，請進行。接下來我需要如何做？」。不是僅依另一代理的轉述判定授權。

原工作目錄與 `codex/family-hub-structure` checkout 均保留。基準 commit `27f3659`、工作樹乾淨；本次僅導入團隊、驗收與修正獨立原型，不擴充後端、正式資料或部署。

## 實際代理執行

| 角色 | 實際執行識別 | 本輪行為 |
| --- | --- | --- |
| PM | 本聊天 `/root` | 核對授權、固定版本、清單、協調寫入、檢視證據、保存結果 |
| 製作 | `/root/prototype_maker` | spawn_agent 實際啟動；先只讀盤點，收到 QA-01 與寫入時段後重現及修正 |
| 驗收 | `/root/acceptance_reviewer` | 另一個 spawn_agent 實際啟動；直接讀原始要求與目前產物，獨立瀏覽器檢查，不改受驗物 |
| 恢復驗收 | `/root/acceptance_reviewer_resume` | 使用量暫停後，以原生 agent_type=acceptance_reviewer 啟動，補足第二輪檢查與交接 |

所有子代理均沿用父對話模型／推理設定，未傳模型覆寫。前兩位代理已明確讀取自己的角色 TOML，最初透過明確指示執行；恢復後的驗收則實際使用工具新提供的原生角色選項。PM 與製作角色未宣稱已由原生角色選項呼叫。

保存的通用角色為 `.codex/agents/project_pm.toml`、`prototype_maker.toml`、`acceptance_reviewer.toml`；TOML 必要欄位已解析，沒有模型、權限或 MCP 覆寫。[可重用流程](../team-workflow.md)與[專案驗收條件](household-ledger-acceptance.md)分開。

## 第一輪：不通過

固定原型 SHA-256：`4326f4e1786d711b1dc9a655c41675578bdddb01b64fd0aae1b3c329e13534d7`，驗收開始／結束一致。

P01–P06、P08–P12 PASS；P07 FAIL。主流程 30 項斷言為 28 PASS、2 FAIL，兩個失敗同屬 QA-01；必要條件失敗不以總分補過。

### QA-01／P2：無效金額篩選被套用

1. 新載入 → 帳單 → 篩選 → 最高金額 `-1` → 查詢。原生 rangeUnderflow=true、valid=false，畫面卻關閉並套用，顯示 0 筆且沒有錯誤。
2. 清除條件 → 最低金額 `0.001` → 查詢。原生 stepMismatch=true、valid=false，仍套用並由查詢靜默取整。

預期：保留篩選畫面與輸入，明確拒絕無效界線；合法空白、0、正常兩位小數與反向區間提示維持。修正範圍只限原型篩選金額驗證。

獨立證據已歸檔：[第一輪 JSON](../qa/household-ledger-round1.json)。其中帳目均為透過 UI 建立的範例測試資料。

## 測試環境與證據校正

Chrome MCP 的共用 profile 有鎖定，驗收者改用自己的暫存 profile／headless Chrome／標準 CDP，直接檢查原始 sandbox iframe；無 PM 代跑、無改動原型安全設定。

驗收腳本曾有累積筆數手算與保存圖型狀態的預期誤差，已核對後修正，不當成產品缺失。PM 發現初版深色標記的 computed 色彩仍是淺色，要求確認 OOPIF session；驗收者修正模擬環境後取得實際 matchMedia dark=true 與深色背景／文字，再判定 P12。保存檔為校正後的結果。

## 第二輪

製作者僅修正篩選金額驗證，交回固定 SHA-256：`311145029aef71815440b2b6e8c65057771c4453aa823feb5dee668bf04b2a31`。[製作自檢](../qa/household-ledger-maker.json) 12/12 通過，與獨立驗收分開。

原驗收代理已對修正版執行第二輪主流程、篩選回歸、邊界及畫面檢查，留下原始輸出，但在最終交接前碰到使用量限制。使用者要求繼續後，PM 核對修正版與輸出仍在，啟動恢復驗收代理補做直接確認；不將缺少交接的狀態默認為通過。這仍是同一修正版的第二輪恢復，不額外計為第三輪。

恢復驗收代理以原生 acceptance_reviewer 角色實際啟動，並確認收到與角色檔一致的 developer instructions。直接複測 QA-01 與合法邊界 8/8 PASS，核對執行中的 iframe script／style 與受驗檔逐字一致；另逐一檢閱前一獨立驗收代理已完成的 30 項主流程、3 項邊界與 16 個畫面組合證據，未冒稱全部重新執行。

P01–P12 最終全部 PASS，QA-01 關閉；無需第三輪，也沒有擴大功能。非法查詢保留輸入與錯誤提示，先前有效條件不被覆蓋。原有矩形 treemap、首頁三個日曆日與既有原型行為保留。

- [獨立完整驗收報告](../qa/household-ledger-round2-review.md)
- [第二輪原始證據彙整](../qa/household-ledger-round2.json)
- 原型開始／結束雜湊均為上列 `311145…b2a31`，PM 歸檔時再核對一致。

## 已完成的導入與剩餘邊界

- 已保存三個專案角色與可重用流程；實際完成 PM → 製作 → 獨立驗收 → 退回修正 → 複驗的循環。
- 驗收角色已實際經原生選項呼叫；不能由此宣稱 PM／製作角色也經原生選項呼叫。早期的明確指示與恢復後的原生角色執行分開留證。
- 沒有更改模型、使用 LangGraph、加入付費服務、搬移聊天或 checkout，亦未部署或寫正式資料。
- 本輪只把經驗留在專案與 Secondbrain；可供來源聊天評估是否將版本凍結、證據校正與獨立驗收原則沉澱回 Muse，不在本專案重複維護全域記憶。

## 不在本輪結論內

正式保存、多人權限與同步、API／DB、staging 隔離、匯出還原、既有 App 回歸、部署及實體 iPhone 仍未驗收。原型的固定範例日期、模擬帳目、刷新重置保留並標示。沒有以「八十分」自評保證使用者滿意；視覺與操作感仍待使用者試用校準。
