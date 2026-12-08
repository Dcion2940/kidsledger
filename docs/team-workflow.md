---
title: 專案三角色協作流程
date: 2026-12-08
type: engineering-workflow
tags: [codex, collaboration, acceptance]
status: pilot
---

# 三角色協作流程

## 可重用角色與實際權限

| 角色 | 原生設定 | 責任 |
| --- | --- | --- |
| PM | `.codex/agents/project_pm.toml` | 需求、驗收條件、分派、版本凍結、紀錄與整合 |
| 製作 | `.codex/agents/prototype_maker.toml` | 依明確缺失最小修正，回傳變更與檢查，不自簽獨立驗收 |
| 獨立驗收 | `.codex/agents/acceptance_reviewer.toml` | 直接檢查原始需求與產物，提供可重現證據，不修改受驗物 |

設定格式依 [Codex 官方子代理文件](https://learn.chatgpt.com/docs/agent-configuration/subagents)：專案角色用獨立 TOML，定義 name、description、developer_instructions。未設定模型、推理程度、權限或 MCP 覆寫；沿用目前設定。驗收者的「不修改」是行為要求，不宣稱有額外的唯讀 sandbox。

試點前半段的 spawn 工具未提供顯式自訂角色欄位，因此先以明確角色指示啟動子代理。使用量暫停後恢復時，工具已列出這三個自訂角色並提供 agent_type；PM 已用 acceptance_reviewer 原生角色啟動第二輪恢復驗收代理。

TOML 的存在、語法有效、工具列出角色、帶 agent_type 呼叫與實際驗收結果是不同證據，分別記錄於試點報告。不能將驗收角色的一次成功呼叫，延伸宣稱 PM／製作角色也已按原生名稱實際呼叫。若未來 session 沒有自訂角色欄位，可讀取角色檔後以明確指示執行，但需標明這個差異。

## 執行順序

1. PM 核對人類授權與最新指示，讀原檔、記錄基準版本及工作樹。
2. PM 提供產物路徑、原始需求、專案規格、共用驗收清單、限制與證據目錄。
3. 製作者先完成可檢查產物或只讀盤點；PM 凍結版本，驗收者獨立檢查。
4. 驗收者回傳每項狀態與缺失。PM 決定是否確為本範圍問題，維持必要條件，不自行把失敗改成通過。
5. PM 給製作者單一寫入時段與具體缺失；修正完成後換回驗收者檢查新版本，最多三輪。
6. PM 整理結果、未驗項目、實際代理證據、版本及 commit；更新專案與 Secondbrain 紀錄。

同一檔案與同一瀏覽器時段只交給一位代理。不得因節省協調而搬移對話、checkout 或並行修改受驗檔案。若測試環境只能由 PM 操作，驗收者必須提供測試腳本並判讀原始輸出，且清楚標記代跑；不能把 PM 自評冒稱為獨立驗收。

## 必要條件與品質判斷

必要條件用 PASS／FAIL／BLOCKED／NOT TESTED；全部必要條件 PASS 才能報該階段通過。視覺、易用性等補充評價與人類滿意度另列。「八十分」僅為待人類校準的品質目標，不是自評保證。

三輪仍未通過時，交付問題、影響、證據與最小決策；不要無限迴圈或擅自擴大功能。部署、正式資料、後端與權限變更仍需原本任務範圍的授權。

## 專案套用

本次家庭帳本的規格與日期／矩形面積圖規則在 [功能規格](features/household-ledger.md)，共用必要條件在 [原型驗收清單](features/household-ledger-acceptance.md)。本文件和角色檔保持通用，不複製專案需求。

結果與代理證據將記錄於 `docs/features/household-ledger-team-pilot.md`。Secondbrain 保留專案狀態與入口；只有實際驗證後的長期合作經驗才建議寫回 Muse。
