---
title: 家庭帳本保存、授權與外幣契約
date: 2026-12-08
type: implementation-reference
tags: [kidsledger, household-ledger, fx]
status: production-deployed-primary-read-ui-verified
---

# 手動保存與匯率快照

獨立React、CRUD、家庭授權、匯率快照與AI核對已實作；2026-12-09正式發布6c90c73／8c382bbc，正式DB已套0021–0024，搬入15筆真實帳目及相關收據／分類記憶，與舊模組資料分開。原始欄位除家庭ID外均保留，完整SQL備份／還原通過。正式帳本UI已由本人解鎖後驗讀取／報表、修改表單開啟後取消及重整；正式寫入、第二帳號及新實照尚未實測；見[正式發布驗收](../qa/household-ledger-production-release-review.md)。下方接入前與staging階段的紀錄保留作歷史，以本段為目前發布狀態。

## 邊界及身分

- `features/household-ledger/` 擁有畫面、API client、型別、金額／日期／矩形圖及狀態；按需載入，有自己的錯誤邊界。資料不放 localStorage，不從舊帳本匯入。
- `app/navigation.ts` 給桌面／手機共用五個入口；原四個 id、預設行事曆及依使用者記憶分頁保留。
- App 只提供 Google token 取得方式。Google userinfo 由伺服器呼叫，須 `email_verified=true` 並符合 `HOUSEHOLD_LEDGER_MEMBERS`。忽略 client 自報 email／household／操作者。名單未設定 503，登入失效 401，未授權 403。
- `HOUSEHOLD_LEDGER_ID` 為伺服器設定的單一家庭範圍，預設 `family`；不得隨意更改，否則會切換資料範圍。兩名成員均可編輯／刪除所有共同帳目，保存新增與最後修改者。
- 鎖定、登出、切到別模組時卸載帳本，取消請求並清除畫面狀態。請求取消不保證已送出的伺服器寫入撤銷，重試由儲存編號去重。

## API 與資料

| 路由 | 行為 |
| --- | --- |
| GET `/api/household-ledger/entries?offset=0` | 每頁最多 500 筆，有 nextOffset 與 revision；前端讀完整歷史後才更新。跨頁版本改變就重讀，仍有變更時提示，避免不完整報表。 |
| POST `/api/household-ledger/entries` | entries 及 operationKey；伺服器驗證／換算後以 D1 batch 一次提交帳目、操作編號及 revision；同編號同內容重送回傳已存結果，不重複新增。 |
| PUT `/api/household-ledger/entries/:id` | entry 及 version；條件更新避免多人靜默覆寫，衝突回 409；新增者保持，最後修改者取驗證身分。 |
| DELETE `/api/household-ledger/entries/:id?version=N` | 版本不符或已刪除回 409；不誤刪別人的新版本。 |
| GET `/api/household-ledger/fx?currency=JPY&date=YYYY-MM-DD` | 取得非未來消費日到台幣的匯率草稿；同幣別／日期快取一小時。 |
| GET／PUT `/api/household-ledger/categories` | 全家共用類別設定、版本衝突處理、新增／改名／停用／恢復；見[分類契約](household-ledger-categories.md)。 |

migration `0021_create_household_ledger.sql` 只新增 `household_ledger_entries`、`household_ledger_fx_quotes`、`household_ledger_operations`、`household_ledger_state` 及索引。沒有舊表讀寫。原有投資／價格／設定 API（含 QuantDinger 契約）未改。

`0022_create_household_categories.sql` 追加 `household_ledger_categories`，保存家庭獨立分類設定；沒有修改已存在的 0021 migration。部署此版本前必須先套用 0022；目前在本機及獨立 staging 套用，正式 DB 未套用。

## 匯率評估與保存

現有投資匯率的來源在 `functions/api/fx/usd-twd.ts`，為 Frankfurter v2；舊端點只取最新 USD/TWD 並更新 `app_settings`，**新帳本不呼叫或改寫該端點**，而使用同供應商的多幣別／歷史查詢。

[Frankfurter 官方文件](https://frankfurter.dev/) 提供歷史日期與單一幣別對查詢；屬參考匯率，不保證等於信用卡／銀行實際結算匯率。2026-12-08 已只讀實查 JPY/TWD 的歷史回應格式；沒有用私人帳目查詢。

- 每筆保存原幣 ISO code、該幣最小單位整數金額、台幣整數分，以及匯率快照：1 原幣＝多少 TWD、請求消費日期、實際 rateDate、來源、retrievedAt。
- 按消費日期查詢，實際匯率日期可早於該日（例如假日）；保留實際日期，不冒稱當日市場價。來源回傳晚於消費日的資料會拒絕。
- 查不到／逾時／無效回應就提示尚未入帳；不退回 1:1 或其他日期的最新價。未來外幣日期先不入帳。
- 以 quoteId 指向伺服器查得的資料，不能由前端自報匯率。原始回應與來源 URL 存在本模組 quote evidence；採用匯率以最多 12 位小數字串固定保存。
- 換算使用 BigInt 十進位分數，台幣四捨五入到分；日圓等幣別按 0 小數位，BHD 等按 3 小數位驗證。金額不得為零／負數、科學記號或超出安全範圍。
- 修改備註／分類不重抓匯率；改金額也沿用已顯示快照。改消費日期／幣別必須重新取匯率；可主動重新取得。已入帳紀錄不隨來源更新自動重算。
- 首頁、帳單及報表全以保存的 twdCents 加總。AI 整單調整按原額比例分配，原幣合計需完全相符；台幣逐項取到分，與整單換算的尾差顯示供核對。帶 receipt 的 batch 在伺服器重新計算並原子保存，詳見拍照規格。

## 本機檢查與使用

網站 build 仍支援 Node 20；資料庫測試／本機整合預覽需 Node 22 以上，本次使用 Node 24.13.1。Node SQLite adapter 用於路由測試，另以 Wrangler 真正本機 D1 檢查 schema，不能把前者當作遠端 D1 已驗證。

```sh
npm run check
npm run check:household-functions
npm run test:household
node scripts/preview-household-ledger.mjs
```

預覽只綁 `127.0.0.1:8789`，入口 `/__fixture/alice`、`/__fixture/bob`；清楚標記合成 Google 帳號與模擬匯率，使用 `tmp/household-preview/fixture.sqlite`。測試 server 位於 tests、未被 App 或 Functions 引用，也不會打外部服務。它是畫面／儲存流程驗證，不是真實 Google 登入或報價驗收。

`wrangler.household-local.toml` 專供本機，DB ID 與正式 DB 不同且為無效遠端 ID；只可搭配 `--local`。正確本機驗證指令：

```sh
WRANGLER_LOG_PATH=/private/tmp/kidsledger-wrangler.log wrangler d1 execute household-acceptance-only --local --config wrangler.household-local.toml --persist-to /private/tmp/kidsledger-household-d1 --file migrations/0021_create_household_ledger.sql
```

## 上線前尚需完成

1. staging 已確認獨立 DB、停用 legacy API／外部副作用，正式 DB 完整 SQL 備份及本機還原通過；正式發布前仍須重新確認備份與環境。
2. 0021–0023 已在 staging 套用；正式 DB 未套用。正式 migration 與發布需另行授權，不把測試站通過當成正式上線。
3. Preview 已設定伺服器 `HOUSEHOLD_LEDGER_MEMBERS`、獨立固定家庭 ID 與 OpenAI key；正式環境的新功能設定仍待上線階段。公開文件不複製名單。
4. 用兩位真實成員及實體 iPhone 驗證登入、存取、跨裝置更新、鍵盤／安全區、儲存失敗與匯率來源；再做舊功能真實 smoke test。
5. AI 已完成模擬驗證及一張合成單據的真實影像／匯率／保存檢查；實際單據準確率與費用尚未量測，分類與模型提醒已有品質發現；獨立匯出／還原仍未完成。類別設定已另以 0022 保存，新建空類別也可跨裝置共享；須隨帳目一起納入後續匯出／還原。

技術參考：[D1 batch 交易語意](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)、[Google OAuth access token](https://developers.google.com/identity/protocols/oauth2/javascript-implicit-flow#callinganapi)。檢查結果見[本機驗證紀錄](../qa/household-ledger-storage-review.md)。

## 2026-12-08 影像記帳資料擴充

追加 migration 0023：`household_ledger_receipts` 保存批次、圖片雜湊、核對資料、分配結果與操作者；`household_ledger_ai_usage` 保存家庭／成員／台北日期及辨識嘗試次數。已在本機及獨立 staging 套用；正式 DB 未套用，舊表不變。帶 receipt 的 POST entries 由伺服器重新核對金額、分類、匯率並與操作鍵、帳目、收據快照同批保存；詳見 [實際接入契約](household-ledger-receipts.md)。原圖不入 DB，同圖不同批次被唯一約束拒絕。

## 2026-12-09 分類記憶資料擴充

0024追加household_ledger_item_choices，按家庭與receipt來源entry記錄商品分類。與receipt批次同交易，成功編輯及分類更名同步更新；支出、金額、匯率與其他模組沒有連動。分類回填在伺服器完成，不將歷史選擇交給OpenAI。採用新版Functions前必須先套用0024，正式環境尚未套用或部署。

staging migration前已完整SQL備份並本機還原校驗10筆；記憶建立只讀已確認快照與目前帳目，再插入新表，帳目雜湊前後一致。見[記憶與報表驗收](../qa/household-ledger-classification-report-review.md)。


## 2026-12-09 正式保存啟用

正式0021–0024新表及family範圍已啟用，15筆真實帳目、2收據、15分類記憶搬入後逐欄驗證，2筆已知QA排除。原AI用量及已刪帳operation tombstone保留，沒有復活已刪帳或重算匯率。公開UI隱藏的操作者／時間／完整FX快照仍在後台；最新部署與待驗以正式發布驗收為準。


2026-12-09補充：新輸入RMB正規化CNY後查詢／比對／保存，同來源同快取；不回填或重算歷史帳目。語音核對草稿沿用receipt批次保存，source=voice在快照區分，既有image_hash欄位裝每草稿隨機指紋以支援原子防重，無migration；詳見[語音與補充驗證](../qa/household-ledger-voice-context-review.md)。
