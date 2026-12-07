---
title: KidsLedger Architecture
type: knowledge
date: 2026-05-12
updated: 2026-12-07
tags: [kidsledger, architecture]
status: active
---

# KidsLedger Architecture

This document describes the intended project shape for KidsLedger without rewriting the current app structure.

KidsLedger is now positioned as a shared family website. Product modules share a site entry point but own their data and behavior. See [feature inventory](feature-map.md), [staged modularization](modularization-plan.md), and the planned [household ledger](features/household-ledger.md).

Current reality: `App.tsx` still contains most feature state, effects, API calls, and rendering. Folder-level separation described in the modularization plan is a target, not completed isolation. Separate modules in one deployment still need regression checks for shared code and configuration.

## Runtime Layers

### Frontend app

- Entry: `index.tsx`
- Main shell: `App.tsx`
- Reusable UI: `components/`
- Local client helpers: `services/`, `utils/`

### Pages Functions

- API routes live under `functions/api/`
- These routes are the server boundary for:
  - D1 reads and writes
  - app lock verification
  - calendar integration
  - Telegram jobs
  - AI-backed server features
  - stock price sync proxying
  - FX reference rate fetching and caching

### Workers

- Dedicated cron and utility workers live under `workers/`
- Current workers:
  - `workers/calendar-rollover-cron.ts`
  - `workers/price-sync-cron.ts`

Important note:

- `workers/price-sync-cron.ts` is currently optimized for TW stocks
- US stock price timing should not be treated as equivalent to Taiwan market timing
- FX reference updates also have a different cadence from stock quotes
- long-term, think in three update lanes:
  - TW stock prices
  - US stock prices
  - USD/TWD reference rate

### Database

- D1 schema changes are tracked in `migrations/`
- Migrations are append-only and should not be rewritten after deploy

## Directory Responsibilities

- `App.tsx`: top-level app state and cross-feature orchestration
- `components/`: feature UI components
- `services/`: browser-side integration helpers
- `utils/`: local pure utilities and storage helpers
- `functions/api/`: Cloudflare Pages Functions routes
- `workers/`: dedicated Workers that should stay decoupled from Pages request flow
- `docs/`: architecture, workflow, and feature plans
- `migrations/`: D1 schema evolution only

Notable investment-related files:

- `components/InvestmentRecord.tsx`
  - investment UI for TW + US stock flows
- `utils/investments.ts`
  - investment normalization and fee / FX / TWD valuation helpers
- `functions/api/fx/usd-twd.ts`
  - cached USD/TWD reference rate endpoint backed by Frankfurter

## Project Boundaries

`Sales_SOP_Assistants/` is an unrelated project previously removed from this workspace. Existing exclusions prevent it from participating in builds if the directory reappears; do not recreate or manage it as a family feature.

Secondbrain is the project-management source of truth. `docs/` owns engineering contracts and implementation plans. Muse keeps concise continuity pointers rather than duplicating either layer.
