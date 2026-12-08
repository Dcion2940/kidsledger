---
title: 家庭帳本 staging 隔離驗收
date: 2026-12-08
status: pre-deploy-verified
---

# 發布前檢查

- PASS：完整正式 D1 SQL export、本機還原及 integrity_check；Time Travel bookmark 已保存私有檔。
- PASS：新建獨立 staging DB、匯入空 schema 與0021–0023，未複製正式資料；Preview 綁定已切新 DB，API 查核 Production 設定完全相同。
- PASS：33 項資料／API／middleware 測試。11 類禁用路由不呼叫 downstream，6 類允許路由正常傳遞；正常環境不攔截。
- PASS：6 項 staging 前端檢查，桌面1280／手機390及320；舊快取與舊記憶分頁不會回灌或切回舊功能，只發家庭帳本 API。
- PASS：一般建置23項原流程回歸；前端型別／兩種build、Functions型別及整包編譯成功。既有大chunk提示未新增處理。
- 查核限制：本機前端使用合成帳號／provider，不能取代真實Google、OpenAI及iPhone。線上發布與驗收須在實際發布後追加。

證據與備份留在 tmp/staging-audit/；私人完整SQL及設定不入git。工程契約見 [staging隔離與恢復](../features/household-ledger-staging.md)。
