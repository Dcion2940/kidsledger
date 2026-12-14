# Hermes股票受限記憶：正式啟用驗證

2026-12-14，使用者對已驗證的「受限記憶＋寫入確認」提案回覆「同意」。Codex直接執行，未新增Agent或子代理；不變更股票或家庭帳目。

## 已完成

- 先讀正式config／SOUL／profile metadata及現有memory／pending；原記憶及待審皆空，私有備份後修改。正式工具從五股票擴為五股票＋一個memory，USER store關閉，寫入確認開啟，自動背景review關閉；model、MCP工具include及憑證未改。
- CLI與Telegram實際工具組裝都只有六項，memory target enum僅`memory`。一般檔案／終端機／程式／Skill／歷史搜尋／委派／部署未開；USER target及任意檔案target實際拒絕。
- 三項股票查詢皆經實際Hermes runtime成功讀取，不呼叫新增成交工具。金融API、D1 binding及Pages runtime不改。
- 以原生memory工具提交已確認的`KL-REPORT-SCOPE-01`，staged前後記憶檔案不變；檢查條目後透過實際CLI `/memory approve <id>`落地512 bytes，沒有直接預填MEMORY檔來假稱工具寫入。只保存通用規則，沒有真實帳目或當期金額。
- 只重新載入`kidsledger-stocks`；CLI確認`restarted by the host gateway`，default PID維持57417，原通用Telegram與股票Telegram狀態均connected。沒有停止原通用Agent。
- 重新載入後正式CLI開全新對話：system prompt確有規則及代號；新合成甲合計−2,384.50、乙合計987.60皆正確，不用單檔18,234.50或−50,000替代，並說明清倉範圍。39秒，零工具呼叫、記憶雜湊不變。不是延續教學對話或記住固定盈虧。
- 修正profile顯示說明，移除過期「唯讀」描述；原Agent名稱及Bot不改。桌面快取更新未另當成實機驗收。
- 正式模型待審UX通過：以標明合成流程測試的規則驗證，只呼叫一次memory、產生一個pending，28秒即回覆「待確認，尚未生效」、實際id、完整條目與正確單筆approve命令。沒有再次提交或誤稱已保存。
- 測試條目經實際CLI reject，確認前及拒絕後原記憶雜湊均一致，測試字串未進正式記憶、待審清單回到空。這只拒絕本輪明確命名的測試項目，不批次處理其他使用者條目。

## 待完成／範圍限制

- 手機Telegram的`/new`、pending／approve／reject端到端需本人實際操作；本輪沒有代替使用者發Telegram訊息。已核對Gateway handler和CLI共用原生審核機制、Telegram實際工具schema及adapter connected，這些不能冒充手機端到端。
- 多條更正、容量滿載、背景自主review及整台Mac／全Gateway重啟尚未測；本輪只重啟股票profile，不擴大為全機操作。
- 自動背景review未啟用、session_search及Skill仍關閉。這是受確認的本機記憶，不是自動重訓；模型數字能力及所有情境品質不因本次測試得到保證。

私有證據：`tmp/hermes-stock-memory-release-20261214/`，含設定備份、種子pending／approve、runtime-proof、scoped-restart、model-recall日誌與prompt、規則雜湊。憑證、原始金融回傳與完整對話不入git。前一輪QA的FAIL保留於[核實紀錄](hermes-stock-learning-audit.md)。

回復方式：先停用新增記憶工具或還原本輪前profile設定，保存MEMORY與pending備份，不因回復設定刪掉使用者後續已確認的經驗。網站、D1及股票憑證無需回滾。
