# Hermes股票助手：受限記憶

2026-12-14使用者閱讀[隔離實測及提案](../qa/hermes-stock-learning-audit.md)後回覆「同意」，授權正式啟用。本輪更新Hermes本機profile，不發布Pages／Worker、不改D1、股票帳目或模型。

## 已啟用範圍

- `kidsledger-stocks`各平台僅五個原股票工具＋內建`memory`；股票MCP server仍只提供原五工具，股票key／寫入範圍不變。
- memory只有profile自身的`memory`目標（`memories/MEMORY.md`），USER store關閉；2200字元預算。沒有一般檔案、終端機、程式執行、Skill寫入、歷史搜尋、網頁、委派或部署工具。
- `memory.write_approval: true`：新增／改寫／刪除都先待審，須由本人確認；沒有開自動背景review。這是明確教導＋確認的跨對話記憶，不是模型訓練或自主研究。
- 只記通用方法與經確認偏好，不記當期持股／行情／盈虧、憑證、測試答案或對話全文。不把未核實的更正升成永久規則，也不讓記憶覆蓋當前來源數據或存取邊界。
- [SOUL來源](hermes-stock-profile-soul.md)明定讀取MEMORY不呼叫寫入；staged後停止重試，不說已生效、不自動remove。記憶確認不影響資訊完整時原本自動記成交的流程。

正式profile：`/Users/milo/.hermes/profiles/kidsledger-stocks`。原default與QA設定不動；原記錄憑證不變，既有2027-01-13到期時間不因記憶功能延長。本機profile本身的工具限制不等於全機OS sandbox。

## 使用方式

1. Telegram在原「家庭股票助手」傳`/new`，或桌面對此Agent開新對話；新對話自動讀入已確認的MEMORY。`/new`不會清掉長期記憶。
2. 教導時說明更正與適用情境，例如「所有股票合計要包含清倉損益，請記住這個方法」。Agent先核對並提出精簡條目。
3. Agent回覆實際pending id、提議內容與確認命令；此時尚未生效。`/memory pending`只查看待審清單；原生清單摘要可能截斷，需一併核對Agent提出的完整規則。
4. 同意單筆：`/memory approve <實際id>`；不同意：`/memory reject <實際id>`。不要把自然語言「確認」當成已執行原生核准命令；不要未看內容就approve all。
5. 保存後另開新對話驗證讀回及新例題。當前對話的系統記憶是凍結快照，不能保證中途更新即熱載入。

這次已同意的`KL-REPORT-SCOPE-01`經原生memory工具staged、確認前檔案保持原樣，再以原生CLI approve保存。條目只含全人／單檔已實現欄位、清倉、數量級、原策略與核對方法；不保存實際金融金額。這是本次人類授權後由Codex協助初始化，不宣稱模型在無人介入下自行發現並驗證經驗。

## 維運與驗證

只透過命名profile的`gateway restart`重新載入股票助手；不要重啟整個default gateway來處理單一profile設定。Gateway重啟後的CLI新對話、兩平台工具schema、股票三項讀取及記憶限制已驗；實際手機操作結果另行標示，不能拿CLI或相同handler當成Telegram端到端通過。

驗證與未解項見[正式啟用紀錄](../qa/hermes-stock-memory-release-review.md)。記憶條目可查、可拒絕、可更正；有限測試不保證模型永不再犯錯。大筆交易資料的spill／分頁和伺服器逐筆配對解釋仍是獨立工程改善，沒有用開放檔案權限取代。
