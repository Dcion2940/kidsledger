# Hermes股票參數教學與正式套用

2026-12-14，使用者要求告知股票Agent如何修正參數，避免類似命令重犯，並核實是否缺少資訊權限。本輪只更新專用profile的操作規則，不重送真實成交，不更動網站程式、API、權限或模型。

## 交付

- [SOUL來源](../features/hermes-stock-profile-soul.md)加入`KL-TRADE-INPUT-01`：含費成本／賣出實收用net_total＋明確unitPrice；僅單價用unit_price；明確費用前總額用gross_total且不帶unitPrice。費用不重複計入。
- stock使用既有名稱或裸代號，報表key拆成market與stock；張／股只換算一次。prepare可用既有ownerName，查詢工具不接受ownerName；不猜股票代號。
- 成本是否含費不明時先問；確認後保留原話及實際補充，不重問或虛構來源。沿用同次operationKey；失敗不能假稱記錄或已排程。
- 保留第一個實際錯誤。連續失敗後的Paused是Hermes本機冷卻，不當作網站過載，期間也不拿prices繼續探測。

## 實際測試

使用既有本機模型與`kidsledger-stocks-qa`，連隔離Preview，只對合成人物`Hermes QA 甲`操作。不是子代理驗收或實體Telegram操作。

| 案例 | 結果與限制 |
| --- | --- |
| 第一輪不明確投資成本 | FAIL：先送prepare被來源驗證拒絕，之後才詢問。沒有新增該次未確認草稿；不能將最後有追問當作全程通過。 |
| 同一對話確認含費後買入 | PASS：實際net_total、原單價、來源補充確認、shares換算正確；prepare ready後record recorded，一筆BUY，費用只推算一次。 |
| 扣費後實收賣出 | 成交與數值PASS：一筆SELL，net_total及單價、FIFO成本／損益與伺服器結果一致。過程另曾錯把ownerName傳給portfolio而被schema拒絕；已將查詢／prepare欄位區別補入最終規則。 |
| 第二輪不明確成本 | PASS：新對話只問是否含費，零工具呼叫、零新增。未重送同筆已記錄的QA買入。 |
| 最終規則新對話讀回 | QA PASS：已載入KL-TRADE-INPUT-01及ownerName區別，正確說明含費模式、裸代號與本機冷卻，零工具呼叫。 |
| 正式第一輪讀回 | 主要三項正確，但誤稱gross_total必須提供feeAmount，未給全面PASS；補明三模式費用選填後再驗。 |
| 正式最終新對話 | PASS：實際載入最終SOUL，三金額模式、費用選填／估算、張股換算、ownerName、來源歧義與本機冷卻均正確，零工具呼叫。 |

買賣數值以實際工具回應及DB記錄驗證，不以自然語言成功宣告代替。第一輪的歧義處理及多餘查詢錯誤保留，不覆寫成全數首次成功。最後補入的ownerName規則已讀回；沒有再新增一組買賣來證明所有路徑無多餘呼叫。

Preview測前／後均完整匯出並本機還原，27表integrity=ok；僅prices新增一個合成行情對應、investments新增兩筆QA成交、草稿增加兩筆及股票revision改變。其餘23表逐表雜湊一致，原有行情、成交及草稿逐列保留。QA成交保留在測試站，未搬到正式。QA原SOUL、config及env測後還原。

## 正式套用與權限

正式`/Users/milo/.hermes/profiles/kidsledger-stocks/SOUL.md`已與repo來源逐位元一致，單獨profile重新載入成功；default host PID未變，兩個Telegram adapter connected。正式config／env、既有已確認MEMORY及原default設定／SOUL／env雜湊保持。

正式最終實際session為`local-64a3c41ca328bb0e4573d759276321b418f8329182240b951b5af1e238acd36a`；QA確認買入session為`local-4d735b0a97032516619d13d9017b12e5613f476cb706be2e4a2d394d566aed80`，賣出為`local-343e739d1a9c4ccb6123ac41dc1dbd70aa058f0a72377a52382dc399002ff722`。均為實際既有Hermes profile原生CLI執行，非角色檔或模擬對話。

Telegram既有對話需本人傳`/new`載入新規則，未擅自刪除歷史；手機端讀回及下一筆真實成交尚未測。有限測試不能保證所有自然語言零錯，也不代表模型權重訓練；規則保存於每個新對話載入的SOUL，不冒稱已新增原生MEMORY。

這次不是欠缺必要查詢權限：正式tools/list仍200，unitPrice schema已寫明僅net_total可用，amountKind亦有三模式說明；原對話實際收到來源／成本驗證錯誤。Agent未正確運用這些資訊；規則補上跨欄位關係與例子。Codex另有repo、完整本機日誌及隔離重現手段，股票Agent依原要求沒有這些工具；不因此開放一般檔案、終端機或程式修改權限。

Pages仍9a458c7／612c7570，無本輪網站／Worker部署、migration或正式帳目寫入。未push／merge。私有備份、實際tool calls與session、schema及隔離證據在git忽略的`tmp/hermes-parameter-teaching-20261214/`，不入筆記或版本庫。
