> PM 歸檔：以下為獨立驗收代理的原始結論；文中暫存證據檔名與雜湊保留供追溯。永久 JSON 內容已彙整至 [第二輪證據](household-ledger-round2.json)。

# 家庭帳本獨立驗收：第二輪恢復結論

結論：**原型範圍 P01–P12 全部 PASS**；第一輪 QA-01 已關閉。這是第二輪的恢復交接，未新增第三輪，也不是正式版驗收或人類滿意度保證。

- 受驗檔：`/Users/milo/Downloads/kidsledger/docs/prototypes/household-ledger.html`
- SHA-256（本次開始／結束一致）：`311145029aef71815440b2b6e8c65057771c4453aa823feb5dee668bf04b2a31`
- reviewer：`/root/acceptance_reviewer_resume`。收到原生 acceptance_reviewer developer instructions，內容包含獨立檢查、不修改產物、四態報告、證據與修復邊界；與 `.codex/agents/acceptance_reviewer.toml` 一致。可確認此次原生角色指令已注入；不把此事推論為整套協作流程皆驗收成功。
- 已讀 repo AGENTS.md、角色檔、功能規格、共用清單、team-workflow、team-pilot、第一輪報告及第二輪原始結果／測試腳本。
- `git diff -- docs/prototypes/household-ledger.html` 僅顯示 submitForm 中篩選金額驗證修正；矩形 treemap 保留。
- 本次直接複測使用既有獨立 headless Chrome/CDP：`node /private/tmp/kidsledger-qa-resume/cdp.mjs regression`；8/8 PASS。`integrity` 模式確認執行中的 iframe script、style 與固定檔案逐字相同，皆 true。
- 其他條件採用前一獨立 reviewer 第二輪完整原始證據，不採用製作者自檢。已逐一讀取腳本與輸出並查看兩張原始截圖。原始證據無修改複製為 `adopted-round2-*`；各證據 SHA-256 見 `evidence-manifest.json`。不聲稱本次恢復代理重新執行所有測試。

## 必要條件矩陣

以下「步驟」均為原型 DOM/UI 操作；所有新增帳目均經現有表單與金額鍵盤完成，未直接改封閉 state 或資料陣列。F=adopted-round2-functional-results.json（30/30）；E=adopted-round2-edge-results.json（3/3）；V=adopted-round2-visual-results.json；R=本次 regression-results.json（8/8）。可執行細節在同名前綴腳本。

| ID | 狀態 | 重現／預期與實際／證據 |
| --- | --- | --- |
| P01 | PASS | 載入、查看三分頁與底部限制文字；實際有範例／未接 DB，僅首頁、帳單、報表。F、R、integrity 的 Network 無正式 API；直接檢視 source 無 fetch/XHR/DB 寫入入口。此結論限原型。 |
| P02 | PASS | 新增餐飲／飲料、2026-12-08、備註 QA正金額、12.34+0.66；預期 13 並同步三畫面，實際首頁／帳單／報表支出由 7,034 變為 7,047，12 筆。F。 |
| P03 | PASS | 儲存 0、0−1、1+、空日期應拒絕；實際有金額／日期錯誤且保留輸入。0.1+0.2 預期及實際 0.3。F；第一輪無效 2026-02-30 原生日期拒絕證據亦已讀取，這段未重新執行。 |
| P04 | PASS | 新增 12/4、刪除 12/7 兩筆；預期首頁維持 12/8、12/7、12/6 空日不補，月合計及帳單仍納入 12/4。實際一致。F。 |
| P05 | PASS | 選 11 月／全年／2027-01-01 所在週／11-28 單日；實際歷史可查、跨年週為 12/28–01/03 且含年末與年初。空月年週自訂及反向自訂皆顯示錯誤，無崩潰。F。 |
| P06 | PASS | 在餐飲與交通各新增 QA同名小類並存帳；預期分開分組，實際 food|QA同名=2、transport|QA同名=3，各一筆；修改指定筆不影響另一筆。F。 |
| P07 | PASS | 篩選收支＋分類＋關鍵字＋金額、清除、無結果；實際交集與空狀態正確。QA-01 兩無效值直接複測保留表單並提示，舊餐飲條件仍 3 筆／1,025。合法空白、0、0.29、12.34 及反向區間均符合預期。F、R。 |
| P08 | PASS | 指定筆修改、第一次刪除轉確認、第二次才刪、再記；實際另一筆保留，再記清金額備註並保留日期分類，返回分頁總額筆數一致。F，R 清除後帳單／報表回歸。 |
| P09 | PASS | 用帳單明細獨立加總再對報表；預期支出 7,034／收入 60,000，實際相等，顯示百分比合計 100%；動態資料筆數、收入及大／小類分組正確。F、E；R 合法分界與清除後 7,046.63／60,000 同步。 |
| P10 | PASS | 切面積圖，核算 x/y/w/h/share；實際為矩形 treemap，w*h/(320*180)=share，無重疊越界。單類 320×180、無資料、0.01 極小分類及大額有限值均安全；小區塊名稱由提示／排名保留。F、E、R；直接檢視 source 與兩張截圖。 |
| P11 | PASS | 環形↔面積、點餐飲下鑽再返回；實際總額不變、餐飲 6 筆，返回報表一致。F；R 再切兩種圖無例外。 |
| P12 | PASS | 390/light、320/dark 各檢查首頁、帳單、報表、面積圖、記帳、小類、篩選、期間；實際 16 個畫面組合控制項／金額皆未越出產品寬度。320 iframe 實測 darkMedia=true、背景 rgb(23,29,26)、文字 rgb(236,242,237)，截圖可辨識。F/E/V/R exception 清單皆空。 |

## QA-01 結案與修復邊界

原嚴重程度 P2、對應 P07；原版本 SHA-256 `4326f4e1786d711b1dc9a655c41675578bdddb01b64fd0aae1b3c329e13534d7`，修正版為本報告固定 SHA-256。

1. 載入 → 帳單 → 篩選餐飲並查詢 → 再開篩選 → 最高金額 -1 → 查詢。
2. 關閉無效表單 → 再開篩選 → 最低金額 0.001 → 查詢。

預期：拒絕無效金額，保留原輸入與表單，顯示錯誤，先前已套用條件不變。

本次實際：兩次都保持 formVisible=true，分別保留 -1、0.001，顯示「請輸入大於或等於 0、最多兩位小數的有效金額」。前者 rangeUnderflow=true，後者 stepMismatch=true；關閉後仍為餐飲 3 筆／支出 1,025。與預期一致，原先靜默套用錯誤條件的影響已消除。證據：`regression-results.json` 前兩項。

相關回歸：空白恢復 11 筆；0–0 合法且 0 筆；新建 0.29 和 12.34 各以同額 min=max 查到 1 筆，報表金額及單分類矩形一致；100–10 被拒絕並保留先前有效查詢；清除後 13 筆、支出 7,046.63、收入 60,000。修復僅限篩選金額驗證；無新增產品範圍。本次未發現須製作代理再修的缺失。

## 工具限制、排除與殘餘風險

- 預設 shell sandbox 阻擋 localhost connect；循原權限流程獲准執行限定本機 CDP Node harness 後完成直接複測，無修改權限設定或原型安全設定。ps 被 sandbox 拒絕，不據此推論程序狀態。未出現 auto-review 拒絕。
- Chrome DevTools MCP 共用 profile 鎖定為前 reviewer 的工具限制，本次沿用其獨立 localhost 8770/9770。全部測試由 reviewer 執行，無 PM 代跑。
- 本次未建立新 server／Chrome；Node 測試結束已關閉 WebSocket。PM 追加允許清理本試點舊環境後，循原權限流程讀取已知 PID 41082／41105 的完整指令，確認前者為 render.py 指向受驗原型並使用 8770、後者為 headless Chrome 使用 9770 及 /private/tmp/kidsledger-independent-qa-profile；隨後僅對這兩 PID 發送 TERM。lsof 複查兩 port 均無 LISTEN，未碰使用者 Chrome。
- 截圖的 OOPIF 下緣存在 raster 空白，不能作完整全頁／滾動可達性證據；P12 寬度判斷來自各畫面 DOM 邊界，色彩來自真實 iframe media/computed 值及可見頂部畫面。未驗實體 iPhone、觸控手感或所有瀏覽器相容性。
- 正式保存、多人同步／權限、API／DB、staging 隔離、匯出還原、舊 App 回歸、部署：**NOT TESTED／本輪排除**。不能由 P01 無正式 API 推論後端隔離已驗證。
- TODAY=2026-12-08、範例資料、刷新重置為已標示原型限制。未修改 repo、規格、清單、角色、PM 文件或 Secondbrain；未 commit／deploy。
- 人類校準：與參考 App 的視覺貼近度、分類圖示偏好、手機操作熟悉度仍待使用者試用。此報告不以八十分或 AI 自評保證滿意。
