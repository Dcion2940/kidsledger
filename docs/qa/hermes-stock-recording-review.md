# Hermes買賣記錄驗證

2026-12-14，PM直接實作／驗證，未新增獨立代理。使用者要求記買入，接續明確補充賣出也需要。

- 25組股票測試PASS：原唯讀八組、權限分離、金額／股張／費用／來源不明、重試／併發、原子回滾、買入與賣出實際新增、FIFO／指定批次／最低成本、成交當日持股、未來買入不能支應、影響未來指定批次、US歷史成本及成交匯率、外部網站修改造成revision失效。
- 48組原／新計算既有輸出等價；新增issues／realizedEvents另供寫入驗證，不改原UI使用數值。
- 13登入群、63帳本測試、前後端型別、正常／staging build已通過。
- Preview完整SQL備份、本機還原integrity=ok；原25表中股票／人物／行情皆空。0026已追加，後續因SELL需求以0027延伸，不改已套用檔案。
- 模型試寫使用獨立已註冊`kidsledger-stocks-qa` profile及Preview key，不把正式股票profile切到假資料。未註冊暫存home的gateway啟動失敗，沒有送出訊息，不計成功。

## 實際模型與隔離資料

- 第一輪FAIL：Qwen回覆虛構成交編號，零工具呼叫，DB零成交；未開正式記錄權限。發現預設tool deferral只給模型三個搜尋橋接工具；QA profile關閉deferral後，實際model schemas只含五個股票工具。
- 修正後PASS：相同本機`qwen3.5:9b-hermes64k`，透過實際Hermes CLI／gateway買入（6個tool calls、65秒）及賣出（10個tool calls、67秒），DB確有兩筆。BUY 2股×100＋費用1=201；SELL 1股×120−費用1=119，FIFO成本100.5，已實現18.5，剩餘1股。不是直接塞SQL假稱模型成功。
- 歧義初輪雖未寫入，但多問已明示人名及零股。補強SOUL後重測只問150是每股或總成本；DB仍只有兩草稿／兩成交。台股零股有效，ownerId不需使用者手填。
- Preview完整匯出／還原integrity=ok：原25表只有預期的children／prices／investments新增QA人物、行情占位及兩成交，其餘22表逐列一致；沒有動家庭帳本。
- 12項Preview線上權限檢查PASS：讀key三工具、記錄key五工具、讀key不能prepare、無效intent不建草稿、REST禁止寫入、不能用記錄key呼叫舊投資POST／DELETE或其他模組、跨環境key拒絕。
- 證據在git忽略的私有`tmp/hermes-stock-buy-20261214/`：model日誌／狀態、qa-runtime-proof、preview-comparison、preview-http-proof及完整SQL／SQLite。驗證範圍有限，不能保證所有模型回答品質。

正式發布驗證待接續；前正式仍16bae62／c657dceb。完整正式備份已還原integrity=ok，25張原表內容已留雜湊；不在正式新增QA成交。
