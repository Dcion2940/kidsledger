---
title: KidsLedger Development Workflow
type: knowledge
date: 2026-05-12
updated: 2026-12-21
tags: [kidsledger, workflow, development]
status: active
---

# KidsLedger Development Workflow

This is the safe baseline workflow for future development.

## KidsLedger 開工

沿用 Muse 初始化與專案基線檢查：讀專案規則、[Secondbrain 專案工作流程](/Users/milo/Library/CloudStorage/OneDrive-Personal/Secondbrain/KidsLedger/專案工作流程.md)，並查 Git 分支與工作樹。接著讀 [Secondbrain 功能地圖的開工清單](/Users/milo/Library/CloudStorage/OneDrive-Personal/Secondbrain/KidsLedger/功能地圖.md)，依下列規則縮小當次範圍：

| 使用者說法 | 開工行為 |
| --- | --- |
| `開工` | 顯示功能清單，共用網站另列。有明確待辦時在對應功能旁簡短標註；等使用者選定，不因最近的交接而自選。已列選單時，接受編號或名稱。 |
| `開工 家庭現金`／`開工 股價同步` | 直接進已指明的功能或子題（股價同步歸股票投資）。自然語句能指明工作就沿用；有歧義時只問需要辨別的範圍。 |
| `開工 接上次` | 只有一條明確待接工作時直接接續；並行或交接不明時，列出相關候選讓使用者挑。這是捷徑。 |
| `開工 模組化` | 進入跨功能工程工作，讀[模組化計畫](modularization-plan.md)並回報當前階段和待決事項。未選定首拆功能時停在 Plan 討論。 |

選定後，從功能地圖讀該功能或子題的筆記、[工程功能地圖](feature-map.md)所指的規格和程式入口。缺少專屬筆記時用現有索引和工程文件；Secondbrain 無法讀取時，以工程功能地圖提供基本選項並說明缺少的交接資訊。只有具體關聯才擴讀其他功能或共用程式，先說清楚今天的目標、已知進度和下一步；需開發時沿用 Muse 的 Plan → Implementation → 新 Coding session。

開工選單按使用者能辨識的功能整理；子題可直接指定。程式按責任拆分：一個功能可以涉及多個模組，多個功能也可以經明確介面共用同一模組。新增子題或共用程式時，只有形成穩定且需要獨立開工的使用情境，才考慮新增主選單項目。

## Feature work and records

1. Read the [feature map](feature-map.md), affected feature spec, and Secondbrain cockpit before implementation
2. Identify the affected module, data/API contracts, shared code, and regression scope; distinguish a structural refactor from a behavior change
3. Develop on a feature branch from a known clean baseline; extract existing modules one at a time using the [modularization plan](modularization-plan.md)
4. Put new independent feature code under `features/<feature-id>/`, server routes under `functions/api/<feature-id>/`, and add new source directories to TypeScript coverage
5. Record product requirements/status/decisions in the affected Secondbrain feature note; keep technical contracts and plans under `docs/`
6. At verification and release checkpoints, update the feature note and cockpit with what was actually tested/deployed, the commit, and next action; update feature maps when boundaries change

Project notes live under `Secondbrain/KidsLedger/`: one `專案工作流程.md`, one `功能地圖.md`, and focused `功能/<功能名>.md` notes for active work. A new module does not automatically create another project. Preserve old note content and append dated decisions rather than replacing historical entries.

## Local work

1. Put local frontend env values in `.env.local`
2. Start the app with `npm run dev`
3. Before shipping changes, run:
   - `npm run typecheck`
   - `npm run build`

Current scope:

- `npm run typecheck` validates the frontend app and shared browser-side code
- Cloudflare Functions and Workers should still be validated with targeted checks when those areas are changed

## Cloudflare app flow

### Pages app

- Frontend and Pages Functions deploy together from the repo root
- Standard build command: `npm run build`
- Standard deploy command: `npm run deploy:pages`

### Dedicated workers

Deploy workers independently when they change:

- `wrangler.rollover.toml`
- `wrangler.price-sync.toml`

## D1 migration flow

1. Add a new migration file with the next numeric prefix
2. Never edit an already-deployed migration in place
3. Apply migrations intentionally, one environment at a time

Note:

- There are legacy migrations in this repo with duplicate `0008` prefixes
- Treat those as historical artifacts
- Future migrations should continue from the latest applied sequence and avoid reusing numbers

## Editing rules

- Keep new independent feature UI, state, types, and API clients together in `features/<feature-id>/`; existing `components/`, `services/`, and `utils/` remain valid legacy locations until intentionally migrated
- Avoid growing `App.tsx` further unless the state truly belongs at the app shell level
- Reuse existing API boundaries rather than introducing direct client-side secrets

## Staging validation

The existing staging URL is a validation entry point, not proof of data isolation. Before writes, confirm the preview D1 binding differs from production and external calendar/Telegram/cron side effects use test targets or are disabled. Existing app initialization can bootstrap local cache into D1; opening a page is not necessarily read-only.

Use a verified staging environment for feature acceptance, then deploy the reviewed commit and smoke-test production. Do not apply schema changes or change API contracts as part of a behavior-preserving file move.

## Cleanup rules

- Do not mix unrelated projects into this repo
- `Sales_SOP_Assistants/` is intentionally treated as external noise and excluded from KidsLedger tooling
- If removal is desired later, do it as an isolated cleanup change
