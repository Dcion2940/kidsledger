# Hermes股票買賣記錄

2026-12-14使用者要求從唯讀擴為自然語言自動記錄，並補充買入、賣出皆需支援。這是已成交的記帳，不連券商下單。

## 已確認行為

- 使用者明確要求記錄且資訊完整，Hermes自行prepare→record並回報，不必填表或再次批准。
- 姓名、股票、股／張、單價／總額不明確時才追問；來源只說「成本」不能猜。賣出不能把買入成本當成交價。
- 只新增BUY／SELL，不能修改／刪除舊筆、人物、設定或程式。網站與QuantDinger原操作契約保留。
- 日期省略用台北今天；不能預記未來成交。台股1張=1000股，美股需明確成交匯率。
- 金額分單價、費用前總額、費用後實付／實收。已含／扣費不再重複調整；省略費用沿用網站預估，收據須明示不是券商實際對帳。
- 賣出預設FIFO；明確要求時可最低成本或指定買入批次。指定批次必須屬正確持有人／股票、在成交日已有股數，合計相符。歷史全序列驗證，不能用未來買入支應過去賣出，也不能使之後的指定批次失效。

## API權限與保存

- 原讀key仍只提供三個查詢工具。獨立`HERMES_STOCKS_RECORD_KEY_HASH`及必要的`HERMES_STOCKS_RECORD_KEY_EXPIRES_AT`授權三查詢＋`stocks_prepare_trade`／`stocks_record_trade`。
- 原key、錯誤／到期key不能記錄；新key仍不能呼叫原投資CRUD、settings、家庭帳本或Calendar。沒有任意SQL、URL、程式、部署工具。
- prepare只存15分鐘不可變草稿與使用者原文；record只接draftId，客戶端不能改價格／股數或指定原紀錄ID。成功必須真的回recorded，才可回覆已記錄。
- 同一operationKey與內容重試沿用；不同內容衝突。commit與重試／併發只存一次。24小時內同內容由本介面重送會提示；使用者明確說是另筆才separateTrade。不是對所有歷史／手動成交做自動去重。
- 已刪除的舊記錄不因重試復活。保存來源、憑證雜湊識別、原文、費用來源、確切成交ID及賣出配對成本／損益，不保存raw key。
- 0026原已在Preview追加，不修改歷史檔；0027延伸為通用成交稽核表、execution快照及投資revision。投資INSERT／UPDATE／DELETE觸發revision，因此網站原本操作也能讓舊快照失效。
- record重新檢查整份相關歷史，在同批次以revision條件INSERT→買入必要時補缺行情佔位→標記已記錄；任何失敗全批回滾。賣出不改行情。任何並行交易改動都不能讓兩筆賣出超賣。
- 原股票計算新增issues及逐筆已實現配對輸出；原持倉／損益數值不變，由同一函式核對及產生賣出成本。

## Hermes與驗證

2026-12-14接續：使用者同意加入受確認的本機記憶，專用profile現在為五股票工具＋內建memory；MCP server及股票API仍維持原五工具。見[受限記憶](hermes-stock-memory.md)，下方五schema敘述保留首次接入歷史。

仍使用kidsledger-stocks專用profile，不開檔案、終端機、browser、delegation或部署工具；不是OS sandbox，原default Hermes能力保持。

- Profile規則來源：[SOUL範本](hermes-stock-profile-soul.md)，正式使用者不必提供內部ownerId；明確「股」包含合法台股零股，不改成「張」。
- 參數更正：含費總額與明確單價使用net_total，gross_total不得另帶unitPrice；stock不接受報表key，歧義先問、錯誤依第一個實際原因處理。2026-12-14已套用專用SOUL，見[參數教學與測試限制](../qa/hermes-stock-parameter-teaching-review.md)。
- MCP include僅三個查詢及prepare／record；platform toolsets只啟用kidsledger-stocks，停用optional plugins及其他工具集，sampling關閉。
- 本機Hermes預設會把MCP藏在工具搜尋橋接後；本次模型曾在零工具呼叫時編造成功。因此此小型profile設定`tools.tool_search.enabled: off`，直接提供五份schema。這不擴大工具權限，且不改default profile。
- 只看聊天回覆不算驗收：須核對實際工具呼叫、recorded結果與DB成交。修正後Preview自然語言BUY／SELL保存成功；歧義只詢問金額意思，未新增草稿或成交。有限案例不保證模型之後完全不出錯。

正式啟用前先完整備份並還原，各環境只追加必要migration；所有試寫只在隔離Preview的Hermes QA持有人，不拿真實帳目做canary。見[驗證紀錄](../qa/hermes-stock-recording-review.md)。
