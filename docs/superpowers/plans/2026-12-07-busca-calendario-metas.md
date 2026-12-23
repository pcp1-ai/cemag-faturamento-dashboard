# Busca de Carretas, Calendário e Metas Implementation Plan

> **For agentic workers:** Use this plan as the task checklist while implementing.

**Goal:** Add global vehicle lookup, company business-calendar management, shared monthly targets and business-day-normalized analytics.

**Architecture:** Add a Google Sheets-backed auxiliary configuration tab with server-side read/write procedures protected by the existing authenticated admin role. The client derives vehicle history and business-day metrics from the current shared sales rows and applies the general search through the existing global filter pipeline.

**Tech Stack:** React, TypeScript, tRPC, Google Sheets API, existing sales transforms and Recharts.

**Spec:** `docs/superpowers/specs/2026-12-07-busca-carretas-calendario-e-metas.md`

## Global Constraints

- Only `pcp1@cemag.com.br` can modify shared calendar and target data.
- Keep all credentials server-side; request only the Sheets scope needed to read and write this spreadsheet.
- Preserve actual totals; show daily rates and working-day-adjusted projections separately.
- Use `BAI_MOVIMENTAC` as the movement date, falling back to `BAI_EMISSAO`.
- Do not modify or stage unrelated workspace files.

## Review Focus

- An empty, missing or malformed settings tab must fall back safely to the default calendar and empty targets.
- Weekend/holiday dates must not count as working days unless the configured weekly schedule includes them and the date is not excluded.
- Month-to-date projection must use elapsed working days and avoid division by zero before the first working day.
- A normal authenticated user must not be able to write calendar or target settings through a direct API request.
- Searches containing accented text or mixed case should still match product/customer/location values.

## Files and responsibilities

- `server/googleSheets.ts`: create/read/write the auxiliary application configuration tab using the service account.
- `server/routers.ts`: expose protected read and admin-only save procedures with input validation.
- `shared/faturamentoData.ts`: retain the additional source identifiers needed by global search and item-level price display.
- `client/src/lib/businessCalendar.ts`: holiday generation and business-day/date-rate calculations.
- `client/src/components/SidebarFilters.tsx` and `client/src/pages/Home.tsx`: global search, vehicle history, admin configuration, targets, and normalized analytics.

## Tasks

### Task 1: Shared configuration storage and authorization

- [ ] Add typed calendar/target configuration defaults and schema validation.
- [ ] Add Sheets API read, create-tab and update-tab helpers; retain no secrets in client bundles.
- [ ] Add authenticated read and admin-only save tRPC procedures.
- [ ] Change the OAuth scope to read/write spreadsheet access.
- [ ] Add surfaced UI status for permission/configuration failures.

### Task 2: General search and vehicle history

- [ ] Preserve source resource class/code where available during row normalization.
- [ ] Add a controlled search field in the global header and connect it to global filters.
- [ ] Search product, description/class, customer/code, order, location, representative and sale type with accent/case-insensitive matching.
- [ ] Add a focused result summary and table with movement date, quantity, order, gross amount, unit amount, customer, city/UF and representative.
- [ ] Summarize most frequent dates, cities and customers for the filtered result set.

### Task 3: Calendar and monthly targets UI

- [ ] Load shared settings for all users and provide administrator-only controls.
- [ ] Configure work weekdays, official holidays, company closures and labels.
- [ ] Seed recurring Brazilian/Ceará/Fortaleza holidays without treating point-facultativo as a legal holiday.
- [ ] Replace local-only monthly target persistence with site forms backed by the shared settings API; keep legacy local data readable only for migration if appropriate.

### Task 4: Working-day-aware analytics

- [ ] Add working-day counts and daily averages alongside actual totals.
- [ ] Calculate target pace and current-month projection using elapsed/remaining working days.
- [ ] Add working-day-normalized comparisons and make day-count assumptions visible.
- [ ] Apply normalization only to rate/projection metrics, not to actual historical revenue amounts.

### Task 5: Review and delivery

- [ ] Review diff and run non-test syntax/build validation where available; do not publish secrets or unrelated files.
- [ ] Report required Google service-account editor permission and OAuth scope change.
- [ ] Commit/push only scoped feature files if the existing branch remains the intended delivery target.
