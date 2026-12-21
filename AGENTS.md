# KidsLedger Repo Notes

This file defines the repo-local rules for KidsLedger.

## Purpose

- `README.md` is the project blueprint
- `docs/` is the engineering-source documentation layer
- Obsidian project management belongs in the user's Secondbrain vault, not inside this repo

Vault path:

- `/Users/milo/Library/CloudStorage/OneDrive-Personal/Secondbrain`
- project cockpit: `/Users/milo/Library/CloudStorage/OneDrive-Personal/Secondbrain/KidsLedger/專案工作流程.md`

## Repo Rules

- Keep architecture, workflow, checklist, and technical plan documents in `docs/`
- Do not recreate `知識庫/` or `Templates/` inside this repo unless the user explicitly asks
- If project management notes need updating, update the Secondbrain vault instead of adding repo-local Obsidian notes

## Family Website and Feature Boundaries

- On `開工`, follow [KidsLedger 開工 routing](docs/development-workflow.md#kidsledger-開工). Use the Secondbrain feature map for the menu, and select today's scope before loading feature details. A recent handoff alone does not select the feature.
- KidsLedger is one shared family website with multiple feature modules; keep the current repo, Pages project, and existing URLs unless a separate migration is requested
- Read `docs/feature-map.md` and the affected feature specification before adding a module or moving existing feature code
- Use `docs/modularization-plan.md` for staged extraction; the target structure is not a claim that legacy code is already separated
- New feature UI, state, API client, types, and calculations belong under `features/<feature-id>/`; keep `App.tsx` integration limited to the entry point and required session context
- Server endpoints remain under `functions/api/<feature-id>/`; database changes remain append-only migrations
- Add new source directories to TypeScript coverage when implementing them; validate Functions and Workers separately from the frontend check
- Share login, app lock, navigation, and reusable UI deliberately; do not share another feature's records, balances, members, settings, or side effects by convenience
- Household ledger (`household-ledger`) is independent of existing transactions, investments, family cash, and calendar; do not add automatic financial transfers or calendar actions
- Keep structural refactors separate from new product behavior; extract and verify one existing module at a time
- Preserve the existing investment, price, and settings API contracts used by QuantDinger

## Feature Records in Secondbrain

- Keep one project cockpit at `KidsLedger/專案工作流程.md`
- Keep the feature index and startup menu at `KidsLedger/功能地圖.md`; create `KidsLedger/功能/<功能名>.md` when a feature or topic needs active requirements, decisions, or follow-up
- Record purpose, confirmed scope, current status, open decisions, engineering links, verification, and next action; avoid copying source code or whole engineering specs into notes
- Update the affected feature note and project summary when scope, implementation status, or deployment changes; preserve history by appending dated entries
- Distinguish planned, implemented, verified, and deployed status; never mark a plan as shipped
- Muse holds only short cross-session pointers; reusable lessons enter `知識庫/` only when they warrant a separate knowledge note

## Authorized Team Work

- When the human requests a production/review team, follow `docs/team-workflow.md`; project-scoped reusable roles are stored in `.codex/agents/`
- PM owns requirements, acceptance criteria, integration and project records; the producer owns assigned artifact fixes; the independent reviewer does not edit the artifact or lower requirements
- Freeze the artifact version during independent acceptance, assign one writer at a time, and record PASS/FAIL/BLOCKED/NOT TESTED with reproduction evidence; limit the pilot to three review rounds
- Saved role files do not prove runtime loading; record actual spawned task names and distinguish explicit role instructions from native custom-role invocation

## Writing Rules

- Do not store secrets, tokens, or passwords in notes
- Keep feature logic changes separate from documentation-structure changes when possible
- Prefer concise, durable summaries over verbose transcripts

## Safety

- Avoid destructive repo cleanup unless the user explicitly asks
- Do not overwrite existing vault notes without checking first

## Session Wrap-up

- Treat `收工` as both a product wrap-up and a git hygiene checkpoint
- Before ending a meaningful feature session, always check `git status`
- Do not leave deployed or user-validated changes uncommitted without explicitly recording that decision
- Prefer ending each completed feature or safe baseline with:
  - verification complete
  - deployment state confirmed
  - one intentional commit or an explicit note about why commit is deferred
- If the worktree is intentionally left dirty, summarize exactly what remains and why before ending the session
