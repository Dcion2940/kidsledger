---
title: 家庭帳本正式上線準備與真實帳目搬移演練
date: 2026-12-09
status: preparation-complete-production-released
---

# 本輪授權與結果

使用者同意保留真實帳目；本輪完成可核對的發布準備，尚未執行正式設定變更、schema／資料寫入或Pages發布。[執行順序與回復](../features/household-ledger-production-release.md)。

後續狀態：使用者另明確指示正式發布，production8c382bbc／runtime6c90c73已生效並搬入核對的15筆；下表保留準備階段紀錄，不把後來發布混作先前已執行。最新結果及登入後UI／第二帳號待驗見[正式發布驗收](household-ledger-production-release-review.md)。

| 檢查 | 實際結果 |
| --- | --- |
| 正式／Preview邊界 | PASS：兩個DB獨立；正式canonical仍1e29571b，正式家庭表尚不存在、成員名單尚未設定；原OPENAI secret存在 |
| 兩份完整SQL備份及本機還原 | PASS：Production14表、Preview22表，兩邊integrity_check=ok，SHA-256留證；Time Travel bookmark私有保存，無遠端還原 |
| 真實帳目選取 | PASS：17筆中排除確定的2筆合成QA，保留15筆；依ID及批次欄位核對，不依類似店名刪除或合併重複商品 |
| 資料關聯搬移演練 | PASS：15帳目、2收據、15記憶、1類別、1版本、3operation、2用量，實際保留帳目皆TWD，無需帶合成帳專用FX quote；各列原欄位僅家庭ID重映射 |
| 舊資料保持 | PASS：候選SQLite原14個表逐表內容雜湊與正式備份還原一致，新表逐表與選取來源一致 |
| 離線工具7測試 | PASS：重複行／引號及HTML轉義、外幣quote及稽核、已刪帳operation、排除資料改動、混合批次、跨家庭、缺quote、非空正式schema及禁止覆寫輸出等情境 |
| 51資料/API、型別與建置 | PASS：前端check、Functions型別及完整bundle，正常build保留舊功能；既有大chunk提醒保留 |
| 正常版23UI回歸 | PASS：手動／JPY、兩mock成員讀改、重整及快照、4舊功能、設定／手機導覽／鎖定／登出 |
| 第二真實帳號 | NOT TESTED：使用者明確回覆尚未測試；來源只見一位實際操作者，仍需另一帳號登入／同帳本與修改畫面確認，不用mock結果當作真機通過 |
| 正式發布 | NOT RUN：等帳目清單核對、剩餘確認及最終正式發布同意 |

本輪PM直接檢查，未新啟獨立代理。私人原帳目及SQL不入repo；[安全摘要](household-production-readiness/readiness.json)與[23項UI](household-production-readiness/normal-regression.json)僅包含必要驗證及合成資料。私有核對頁：`tmp/release-readiness-20261209/candidate-reviewed/review.html`。

## 重現方式

`python3 -m unittest discover -s tests -p test_household_release.py -v`；新工具只接受本機還原檔與明確私有排除policy，詳見`python3 scripts/prepare-household-release.py --help`。真實SQL不可作為測試fixture進git。

正式發布前須重新核對來源／目標的新變動，若變動重做備份及候選，不直接用本輪快照覆蓋。第二帳號與最終批准未到前不變更正式環境。
