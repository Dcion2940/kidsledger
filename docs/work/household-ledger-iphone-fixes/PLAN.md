# iPhone Preview修正 Plan

來源8abbe4a，三檔表單拆分與Chrome寫入已驗；此次是另批缺陷修正，不改舊凍結候選。

1. Face ID入口：App.loadPasskeys在HOUSEHOLD_STAGING_ONLY直接清空清單，且設定入口隱藏。保留測試站資料與外部服務隔離，恢復Passkey清單讀取，在既有「登入裝置」面板提供相同Passkey管理；仍要求密碼重新驗證才准新增，測試站需單獨註冊本網域憑證。不複製正式憑證、不改RP／驗證邏輯。
2. 語音：目前SpeechRecognition只等final，無即時文字；真iPhone沒有文字的根因尚未重現，不冒稱已證實瀏覽器Bug。啟用interim並以整段目前結果替換，保留原prefix及最終文字，處理重複end/error、onresult晚到、stop與unmount。Safari不支援／權限拒絕／無結果需清楚提示及鍵盤聽寫／手動輸入備援；不新增付費語音服務、不存錄音、不自動送AI。
3. 左右滑動：收緊表單及語音grid的min/max-inline-size，runtime scroll僅垂直；手機欄位16px避免Safari輸入縮放。保留縮放、縱向捲動、fixed底部導覽與既有DOM／功能。不只裁切超出內容，確保欄位／按鈕仍能完整使用。

只由一個全新Antigravity原生Coding session寫candidate；既有免費額度，一次派工最多5分鐘；不允許command/checkpoint命令，Codex驗收。整輪含本輪定位與收尾不超過原40分鐘（05:30起），不自動加時／付費或重派。未能驗真iPhone則標待本人複驗，不部署正式。
