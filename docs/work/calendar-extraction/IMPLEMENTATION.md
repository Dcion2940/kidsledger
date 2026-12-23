---
title: 家庭行事曆第一階段 Implementation
date: 2026-12-23
version: 1
status: ready-for-coding
baseline: eb29d7c
---

# 行事曆第一階段：呈現元件抽出

依 [Plan](PLAN.md)。OneDrive 正本為 `/Users/milo/Library/CloudStorage/OneDrive-Personal/Vibe Coding/kidsledger`，`codex/family-hub-structure` 文件基準 `eb29d7c`，產品基準 `956b91b`。行號只供定位，以唯一符號與 JSX 邊界比對。新 Coding session 先核對工作樹和這些接點，不把舊版實作或 Preview wrapper 套回產品。

## 1. 成果、限制與實際邊界

成果是把 CALENDAR render 分支與全域事件視窗，按呈現責任移至 `features/calendar/`。保留既有 HTML 層級、class、條件、事件順序、文字與 callbacks；不新增畫面或產品行為。

App 保留所有資料 state、選擇、草稿、AI／錄音 state、refs、effects、async handlers、API helpers、Google token／Calendar 授權、網址參數處理、登入及 App Lock。CalendarPage 只在原 CALENDAR 分支掛載；CalendarEventDialog 仍由 App 在原 `editingCalendarEvent` block 掛載，位於同一背景 inert 容器與鎖定層之下。不改全域導覽、手機 header 或 main 容器，不建 portal、lazy route、全站 store、calendar API client 或 feature hook。

**現況校正**：`calendarMembers`、成員 handlers、`showCalendarMemberManager` 與 scroll ref 仍在 App，但目前沒有對應的 JSX 面板或使用 ref 的 DOM。全部原樣保留；不新增 CalendarMemberPanel、不接活原先未顯示的功能。Plan 中「相關面板」只包含已存在的呈現分支。

## 2. 檔案責任與依賴

| 新檔 | 唯一責任 |
| --- | --- |
| `features/calendar/viewTypes.ts` | 下節的呈現 props／callback 契約與 CalendarAiMessage 等純型別。基礎 CalendarConnectionStatus、GoogleCalendarOption、CalendarEventSummary、CalendarEventDraft 仍從根 types.ts 匯入，不複製或移動後端型別。 |
| `features/calendar/formatting.ts` | 原樣搬 `CALENDAR_WEEKDAY_LABELS`、`CALENDAR_REMINDER_PRESET_OPTIONS`、`formatLocalDate`、`formatCalendarMonthLabel`、`formatCalendarEventTime`、`formatCalendarEventChipLabel`、`formatCalendarDayLabel`、`formatTimeFromDate`。不改時區／日期或加驗證；App 仍用到者改匯入此檔。 |
| `CalendarConnectionPanel.tsx` | 未連線提示、授權但未綁定的選擇、已連接卡片及展開的更換 calendar。接收連線資料及使用者顯示 email，沒有登入能力。 |
| `CalendarMonthGrid.tsx` | 月份標題與上月／今天／下月按鈕、六週日期格、today／selected 樣式、手機一事件與桌面三事件上限、載入及未連線提示。 |
| `CalendarDayEvents.tsx` | `variant: 'sidebar' | 'mobile'` 呈現既有桌面當日側欄或窄版獨立單日頁；保留各自 JSX 及 class，不強行統一排版。包含空事件、完成資訊、選取與批次完成及事件操作。 |
| `CalendarAssistantPanel.tsx` | AI 對話、文字輸入／語音按鈕、追問、確認卡、草稿欄位、候選選擇、取消／確認。只接資料與 callbacks，不呼叫 fetch、麥克風或產生 message ID。 |
| `CalendarPage.tsx` | 組裝上述元件，顯示原狀態 error／notice 和同條件下的「新增事件」浮動鈕。保留原月曆／sidebar grid 容器；mobile day 的顯示／隱藏位置與 AI 面板相對次序照舊。不能又收回所有 JSX。 |
| `CalendarEventDialog.tsx` | 受控新增／編輯表單，原表單、錯誤、全天、日期／時間、提醒、順延與操作列。App 控制掛載、草稿與送出。 |

依賴：App → CalendarPage／CalendarEventDialog → 子元件 → formatting／viewTypes／根 types。呈現檔不可 import App、auth、storageManager 或 Functions，也不建立業務 effects。App 的 `buildCalendarMonthGrid`、`ensureCalendarDraftEndAfterStart`、`createEmptyCalendarDraft`、`createCalendarAiMessage`、eventsByDate useMemo、selectedDayEvents 與 reminder 派生值留原處。

## 3. Props 與 callback 契約

以下名稱為固定實作契約。可匯出各組介面；不把整個 App state、React setters、session、token 或 user 物件傳入。Props 使用普通值，陣列與 Map 以 readonly 視圖接收；不改 App 原 state 型別。定義 `Action = () => void | Promise<void>`、`EventAction = (eventId: string) => void | Promise<void>`。除原日期格對 today 的 Date 讀取外，元件沒有產生新資料的副作用。

**CalendarPageProps**：`connection: CalendarConnectionView`、`month: CalendarMonthView`、`day: CalendarDayView`、`assistant: CalendarAssistantView`、`actions: CalendarPageActions`、`isEditingEvent: boolean`。組合不再複製這些 state；具名轉交給子元件，避免 props 擴散。

| 子元件／資料組 | Props |
| --- | --- |
| ConnectionPanel／CalendarConnectionView | `status: CalendarConnectionStatus`、`viewerEmail: string`（原 user?.email 的字串值）、`statusError: string|null`、`notice: string|null`、`options: readonly GoogleCalendarOption[]`、`selectedId: string`、`pickerOpen: boolean`、`isConnecting/isLoadingOptions/isSavingSelection: boolean`。error／notice 僅在 Page 原位置顯示一次；Panel 本身只呈現連線卡與 picker。 |
| MonthGrid／CalendarMonthView | `monthDate: Date`、`grid: readonly Date[]`、`eventsByDate: ReadonlyMap<string, CalendarEventSummary[]>`、`selectedDate: string`、`connected: boolean`、`isLoadingEvents: boolean`、`eventsError: string|null`。grid、grouping 不由子元件重算。 |
| DayEvents／CalendarDayView | `selectedDate: string`、`events: readonly CalendarEventSummary[]`、`selectedConfirmIds: readonly string[]`、`mobileOpen: boolean`。sidebar 與 mobile 各傳固定 variant，Page 依原條件及 class 決定是否出現。選取數、未完成數仍用原 expression，不自訂 dedupe／排序。 |
| AssistantPanel／CalendarAssistantView | `connected: boolean`、`input: string`、`messages: readonly CalendarAiMessage[]`、`pendingRequest: string|null`、`result: CalendarAiResultView|null`、`candidates: readonly CalendarAiCandidateView[]`、`selectedEventId: string`、`isRunning/isRecording: boolean`、`voiceError: string|null`。 |

`CalendarAiMessage` 原樣移 App 的型別（id、role、text、tone）。新增**純呈現**結構型別 `CalendarAiResultView`：userFacingSummary、clarificationQuestion、intent 為 optional string，needsClarification 為 optional boolean，eventDraft 為 optional `CalendarAiDraftView`。`CalendarAiDraftView` 有 optional title／startDate／endDate／startTime／endTime／location／description（string）、allDay／autoRolloverEnabled（boolean）、reminderMinutes（number|string）；`CalendarAiCandidateView` 是該草稿欄位加 required id:string。不重新定義或驗證 AI API 的真實 schema，App 現有 any state 先保持；呈現時所有原 fallback、Number 與布林判斷照搬。

**CalendarPageActions**（子元件只取所需欄位，名稱一致）：

| Callback | 精確簽名 | App 來源／保持行為 |
| --- | --- | --- |
| `onConnect` | Action | handleStartCalendarConnect |
| `onTogglePicker` | () => void | 原 setShowCalendarPicker(prev => !prev) |
| `onSelectCalendar` | (id:string) => void | 原 setSelectedCalendarId(id)，不自動存檔 |
| `onSaveCalendar` | Action | handleSaveSelectedCalendar |
| `onMoveMonth` | (offset:number) => void | moveCalendarMonth，按鈕傳 −1 或 1 |
| `onToday` | () => void | 原 today click 中兩個 setters 原序搬到 App 具名 callback：取一次 new Date、設該月一日、設本地日期；不順手開 mobile day |
| `onSelectDate` | (date:string) => void | handleSelectCalendarDate，保留 window.innerWidth < 1280 行為，不改用另一 breakpoint |
| `onBackToMonth` | () => void | 原 setShowMobileCalendarDayView(false)，不重設月份／選取日期 |
| `onNewEvent` | () => void | openNewCalendarEventModal，保留原 callback 選用當下時間而非選取日期 |
| `onEditEvent/onDeleteEvent/onConfirmEvent/onUnconfirmEvent` | EventAction | 原 openEditCalendarEventModal／handleDeleteCalendarEvent／handleConfirmCalendarEvent／handleUnconfirmCalendarEvent |
| `onToggleConfirm` | (id:string,checked:boolean) => void | toggleCalendarConfirmSelection，不改批次集合語意 |
| `onBulkConfirm` | Action | handleBulkConfirmCalendarEvents |
| `onAiInputChange` | (value:string) => void | 原 setCalendarAiInput |
| `onAiReset` | () => void | resetCalendarAiSession，完整清除對話的原動作 |
| `onAiParse/onAiToggleRecording/onAiConfirm` | Action | handleRunCalendarAi／handleToggleCalendarAiRecording／handleConfirmCalendarAi |
| `onAiDraftChange` | (patch:Partial<CalendarAiDraftView>) => void | updateCalendarAiDraft，保留原 merge；提醒與日期欄位原運算仍在 JSX 事件中執行 |
| `onAiSelectCandidate` | (id:string) => void | 原 setCalendarAiSelectedEventId |
| `onAiCancel` | () => void | 原確認卡取消的五個 setters 按原順序搬 App：清 input、result、candidates、selectedEventId、pendingRequest；**不**清 messages／voiceError，不可換成 onAiReset |

ConnectionPanel 拿 connect／togglePicker／selectCalendar／saveCalendar；MonthGrid 拿 moveMonth／today／selectDate；DayEvents 拿 backToMonth／edit／delete／confirm／unconfirm／toggleConfirm／bulkConfirm；AssistantPanel 拿 Ai 前綴 callbacks。所有 async handler 由 App 自己 catch；子元件不包新 catch、重試、節流或呼叫 wrapper，不改 disabled 條件。

**CalendarEventDialogProps**：`draft: CalendarEventDraft`（非 null）、`editingId: string|null`、`eventsError: string|null`、`isSaving: boolean`、`reminderMode: string`、`reminderMinutes: number`、`onChange(next:CalendarEventDraft):void`、`onStartDateChange(value:string):void`、`onStartTimeChange(value:string):void`、`onCancel():void`、`onSubmit: React.FormEventHandler<HTMLFormElement>`。

- onSubmit 直接接現有 handleSaveCalendarEvent，該 handler 繼續 preventDefault，不改成隱式兩次 submit。
- onChange 接 setEditingCalendarEvent；標題、結束日期／時間、全天 toggle、位置、提醒預設／custom、備註、順延等原 inline 更新式移到元件內，用 draft 代原變數、onChange 代 setter，其他運算不改。不要修空字串、0、最小時間或提醒預設值。
- onStartDateChange 與 onStartTimeChange 的 App 薄接線呼叫原 ensureCalendarDraftEndAfterStart(editingCalendarEvent, date, time)，保留原帶入值；避免搬動日期邏輯。
- onCancel 是原先清 draft 及 editingId 的兩個 setters；標題旁 X 和底部取消都接同一 callback。保留原錯誤區、標題依 editingId 切換、z-[60]／max-h／overflow，無 portal 或新增 focus trap。

## 4. 分批搬移與每批關卡

| 批次 | 可修改範圍 | 驗收關卡 |
| --- | --- | --- |
| 0 固定基準 | 只新增 `docs/work/calendar-extraction/fixtures.cjs`、`acceptance.cjs` 與合成證據。建立 eb29d7c 原版 Git archive 及固定建置／時鐘。 | 下節矩陣先在原版跑通，保存畫面摘要、訊息、完整 API trace 和 callback 次數。已知原有錯誤照實保留，不修改基準。 |
| 1 月曆與單日 | viewTypes／formatting／MonthGrid／DayEvents／App 相應 JSX 和 imports；外層 connected 分支、AI／對話框先留 App。 | 六週格、跨日與全天分組、今天／選日、桌面側欄、窄版返回／批次操作及請求與原版一致；型別與 build。 |
| 2 連線與 AI | ConnectionPanel／AssistantPanel／CalendarPage；App CALENDAR 分支改為單一入口與原狀態接線。 | 未連線／待綁定／連線／picker、AI 追問／候選／取消與確認、語音替身等矩陣比對；無新 mount fetch 或重設。每完成一個 panel 先做針對性比對，再整合 Page。 |
| 3 全域事件視窗 | CalendarEventDialog／App 原 dialog block 與三個薄 callbacks。 | date/time／全天／提醒／錯誤重試／取消、鎖定草稿、切 tab 的掛載位置與前後請求一致；不以順便改表單解決既有 UI 問題。 |
| 4 整合驗收與紀錄 | 移除只在搬出區使用的 App imports／CalendarAiMessage 型別，不能刪 dormant 成員 state／handlers 或其他 legacy；更新 feature-map 的**實際**入口和 VERIFICATION。 | 完整矩陣與跨模組檢查通過，每批差異單獨可檢閱、最終提交可回復；不部署、不推送。 |

除 App 和新 calendar 檔及本次測試／紀錄，產品範圍無其他變更。根 types.ts、utils、Functions、Workers、auth／AppLock、既有 API client 和 migrations 都不動。TypeScript 已包含 features/**/*.ts(x)，無需修改 coverage。不靠加全域 any／關閉檢查通過。

## 5. 固定資料、請求與驗收矩陣

使用合成帳號 qa@example.test、固定時區 Asia/Taipei、2026-12-15 10:00，一般 Vite 完整站（不設 VITE_HOUSEHOLD_STAGING）。測桌面 1440、窄版 390，另以 1024 驗 <1280 單日頁和 xl 邊界。每個尺寸先原版後候選，同一資料、登入／鎖定狀態和步驟。

合成事件：12/15 09:00–10:00 普通事件；12/15 14:00 已完成且 confirmedByName；12/15 加到四筆以驗手機 +3／桌面 +1；12/31 23:00–1/1 00:30 跨日；12/30 起、endDate=1/2 的全天事件（end exclusive，所以是 12/30、31、1/1）；無標題事件測 fallback，無事件日期測空白。首頁月格在 2026/12 從 11/29 起共 42 格；另驗跨年、2028/2 閏年。App 的 grouping 不搬移，但其 UI 輸出前後必須一致。

| 情境 | 必比對結果 |
| --- | --- |
| 初始載入 | 固定匿名、授權未連線、授權待選、已連線、各 GET 延遲／失敗。保留 CALENDAR 預設；先等原 effect 全部落定才取樣，不能按當下 GET 次數猜結束。 |
| 月曆／單日 | 上／下月／今天、42 格與標籤、選日、1024／390 單日開啟與返回、sidebar／mobile 事件資訊和按鈕。切月只走原 GET month，選日不自創請求。 |
| 事件與工作流 | 開啟新增（現在時間來源）／編輯詳情、改 start 自動推 end、全天、提醒0／預設／custom、取消、儲存成功與失敗保留視窗、刪除確認取消、完成／取消完成／批次。核對完整 payload、actor、次序與後續 month reload。取消表單不寫、刪除確認取消不 DELETE。 |
| Calendar 連線 | mock connect/start 回本機同 origin 的合成 redirect；核對 window.location 導航而非真 Google。測 OAuth success/error URL 處理及 URL 清理、原 picker 打開與 options、明確按儲存才寫綁定。 |
| AI／語音 | parse create／clarification／update／delete／query、零／一／多候選、選候選、欄位改動、取消保留對話、新對話完整重設、執行成功／失敗。用 App 原 speech adapter 的合成瀏覽器替身驗 start/stop/result/error/end，包含切 tab 後狀態；不啟動實體麥克風。 |
| 鎖定／掛載 | 原未受信任60秒閒置，含 hidden、取消 Passkey／延遲驗證及密碼成功，保留草稿、焦點、背景 inert；不向 API 寫事件。事件視窗開啟後切 tab 仍保留原掛載結果，回頁 AI input／候選／月份不因元件卸載被清空。 |
| 其他模組 | 總覽／股票 raw balance、家庭現金、家庭帳本、設定、匯出、手機導航及登出最低必要回歸，無新增請求或重設。 |

先從原 helpers 和 handlers 盤點當前 path/method/body 作 fixtures；不能用此表臆造端點。對非相依的並行 GET 比較多重集合，對 mutations、詳情→送出→reload 等因果鏈比序列。若有 baseline race，用同一個可重播 barrier 固定兩版排程，保留原 FAIL，不能任意丟棄或歸零差異。ID／時間只正規化明列的非業務欄位。

所有頁面與 /api 都由本機 route fixture 提供，拒絕未列出的 URL 及寫入；從 baseline/candidate 各自 dist 提供檔案，不把候選元件套到原版驗收。可以使用已有 Playwright Core／Chrome 做完整站自動驗收，但啟動獨立瀏覽器必須走正式沙盒外核准、使用臨時 profile，不用 --no-sandbox 或日常 profile。連線工具不可自動啟動既有 DevTools Chrome，遵守使用者 macOS Chrome 規則。記錄替身與實體測試差異，不將合成授權或 Passkey 當真人／實體通過。

## 6. 檢查、交付與暫停

實作後執行 npm run check、npm run check:household-functions、npm run test:dashboard、npm run test:auth、npm run test:stocks、npm run test:household，及上述 baseline/candidate acceptance script、git diff --check（既有封存 checkpoint patch 的原空白維持，不能為此重寫歷史證據）。沒有 Functions／Worker 產品改動，不重發服務。

交付 VERIFICATION.md：列 baseline／各批 commit、實際命令、每種情境 PASS/FAIL/BLOCKED/NOT TESTED、可重跑指令、trace 與限制；頁面搬移不聲稱資料層已拆。新 session 如缺 Playwright／Chrome 許可，先交可檢視程式與未驗項，不寫假 PASS、不往正式站試。

若需要改外部 API、授權、資料 shape、effects 依賴／載入順序、提醒或共用鎖定才能通過，停下報差異，回 Implementation。任何元件新增業務 state／fetch、副作用、臨時 auth bypass 或舊功能遺漏也不得以縮小驗收放行。

本文件 ready-for-coding 是設計交付，不代表已實作。下一步必須另開 Coding session，先讀本規格再依批次執行；本 session 不寫產品程式。
