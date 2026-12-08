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

## 首次線上隔離檢查

Preview d60cf60a（commit 6c83383）已發布至 staging，9 項 HTTP 檢查通過：靜態頁200、舊API403、未登入帳本／影像API401、解鎖端點仍可用。新DB帳目／Calendar connection／舊交易均為0，通知關閉；正式 deployment 1e29571b 不變。使用者已在Preview補上既有OpenAI key。

真實瀏覽器發現舊Google登入已過期，載入時自動開授權popup遭阻擋，讓帳本停在讀取。修正為帳本不自動彈登入、過期快速失敗並顯示「重新登入 Google」，使用者點按才授權；補Google error_callback處理popup失敗／關閉，session更新時重讀而不丟草稿。本機過期登入專項檢查PASS，真實重登及辨識仍待複驗。
