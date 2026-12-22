# 閒置解鎖驗收

依[修正規格](IDLE-UNLOCK-IMPLEMENTATION.md)驗證。使用同一份[離線合成腳本](idle-unlock.cjs)，保留原交易、網站解鎖與鎖定請求語意。Chrome 桌面 1440×900、窄版 390×550，固定 `trusted:false`、閒置門檻 60 秒。App 的真實閒置計時器觸發首鎖；合成後端與瀏覽器時鐘同步前進。

| 範圍 | 結果 |
| --- | --- |
| [基準 918e17d](evidence/idle-unlock/baseline.jsonl) | **FAIL，成功重現。** 閒置 60 秒鎖定，錯誤密碼 401；在 84 秒收到正確解鎖 200，85 秒兩個尺寸都再送額外鎖定，尚未寫成交。 |
| [候選](evidence/idle-unlock/candidate.jsonl) | **PASS。** 錯誤與等待中仍鎖定、無寫入；84 秒解鎖後原使用者、人物、成交頁和全欄位草稿維持，直到新的 60 秒門檻（144 秒）才再鎖一次。149 秒解鎖、150 秒一次合法 PUT，資料一致。 |
| 既有檢查 | `npm run check`、`npm run test:auth`（14）、`npm run test:stocks`（25）、腳本語法及 Git 差異檢查通過。 |
| 實體裝置 | 使用者已在 iPhone Safari 確認原版重鎖。修正版的實體 Safari、實體 Passkey 尚未驗。 |

Coding session 的內層沙箱無法啟動 Chrome；整合時使用同一份離線測試，以本機 Chrome 重跑前後版。沒有埠或真實外部流量。

依 [REPLAY.md](REPLAY.md) 準備 Node 24、`deps` 及 Chrome。從 repo 根目錄執行（`candidate_ref` 預設當前提交，若之後要重現可指定最初的修正提交）：

```sh
set -e
work=$(mktemp -d "${TMPDIR:-/tmp}/kidsledger-idle-unlock.XXXXXX")
candidate_ref=${candidate_ref:-HEAD}
for version in baseline candidate; do
  if [ "$version" = baseline ]; then ref=918e17d; else ref=$candidate_ref; fi
  mkdir "$work/$version"
  git archive "$ref" | tar -x -C "$work/$version"
  (cd "$work/$version" && npm ci --no-audit --no-fund && npm run check)
done
qa=docs/work/investments-extraction
node "$qa/idle-unlock.cjs" "$work/baseline/dist" "$deps/qa/node_modules/playwright-core" "$deps/tailwind.js" \
  > "$work/baseline.jsonl" 2>&1 || [ "$?" -eq 1 ]
node "$qa/idle-unlock.cjs" "$work/candidate/dist" "$deps/qa/node_modules/playwright-core" "$deps/tailwind.js" \
  > "$work/candidate.jsonl" 2>&1
```

基準必須在兩種尺寸都因「解鎖 200 後額外送 lock POST」失敗；Chrome 啟動失敗或其他斷言不算重現。候選必須兩種尺寸皆 PASS。
