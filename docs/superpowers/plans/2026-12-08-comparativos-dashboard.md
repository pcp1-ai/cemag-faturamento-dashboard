# Comparativos de vendas e navegação interativa Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make it immediately clear where to find sales information through a responsive CEMAG dashboard with executive, calendar, and exploration modes and reliable six-month comparisons.

**Architecture:** Extract comparison-period and non-period filtering logic into focused utilities, then expose the resulting view state to small comparison components integrated into the existing `Home.tsx` navigation. Reuse the normalized Google Sheets data, existing metric aggregations, company calendar settings, and CSV/XLSX exporters. Apply the approved CEMAG dark palette through shared visual tokens and responsive component styling.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS 4, Recharts, existing date-fns utilities, localStorage for per-browser saved analyses and alert preferences.

**Spec:** `docs/superpowers/specs/2026-12-08-comparativos-dashboard-design.md`

## Global Constraints

- Keep the six latest calendar months (including current month) independent of global date and year filters.
- Preserve all global commercial filters while comparison date/year controls stay local to the comparison.
- Reuse the current normalized data model, metric definitions, and shared company calendar.
- Mark missing rows, zero movement, no comparison base, partial month, and dates outside base coverage distinctly.
- Keep the dark graphite CEMAG-orange visual system and avoid horizontal scrolling for essential mobile content.
- Keep saved analyses and alert preferences browser-local in this first version; alerts are in-panel only.
- Preserve all unrelated working tree changes; do not include secrets or credentials.

## Review Focus

1. Date and year filters must not truncate the six-month comparison; other global commercial filters must still apply.
2. Months with no matching rows and dates outside loaded base coverage must not be displayed as equivalent zeroes.
3. Partial month and same-day cutoffs must use the dataset's latest current-month `data_emissao`, not the spreadsheet refresh timestamp.
4. A daily detail selection must retain the active comparison context and use existing normalized transaction fields.
5. Browser-local saved views/alerts must clearly communicate their local scope and avoid implying company-wide sharing.

## File Map

- Create `client/src/lib/comparisonPeriods.ts`: month keys/labels, rolling six-month defaults, calendar grid, partial cutoffs, and annual month-window helpers.
- Create `client/src/lib/comparisonFilters.ts`: applies the existing global commercial filter state to rows while omitting global date/year bounds for comparison views.
- Create `client/src/components/comparison/ComparisonShell.tsx`: mode navigation, active context, period and metric control placement.
- Create `client/src/components/comparison/ComparisonExecutiveView.tsx`: KPI summary, six-month series, top changes, saved view and alert controls.
- Create `client/src/components/comparison/ComparisonCalendarView.tsx`: month/day trend or heatmap, business-day rhythm, and selected-day detail.
- Create `client/src/components/comparison/ComparisonExploreView.tsx`: dimension drill-down, sortable results, and export actions.
- Modify `client/src/pages/Home.tsx`: derive comparison data from full base plus non-period filters; wire month/year state, current data cutoff, selected day, mode, and existing site navigation.
- Modify shared style/token source (identify exact source during implementation): apply palette A consistently to common dashboard shell, cards, focus states, chart series, and responsive comparison controls.
- Reuse `client/src/lib/businessCalendar.ts`, `shared/companySettings.ts`, `client/src/components/CompanyCalendarSettings.tsx`, existing `DataTable` and CSV/XLSX helpers; avoid creating parallel equivalents.

## Implementation Tasks

### Task 1: Comparison-period and filter model

**Files:** Create `client/src/lib/comparisonPeriods.ts`; create `client/src/lib/comparisonFilters.ts`; modify `client/src/pages/Home.tsx` to consume the helpers.

**Interfaces:**

- `getRecentMonthKeys(now: Date, count = 6): string[]` returns ascending `YYYY-MM` keys, including the month containing `now`.
- `buildMonthOptions(keys: string[], locale = "pt-BR")` returns month key and localized label even when no transaction rows exist.
- `getComparableDayCutoff(monthKey: string, latestLoadedEmission: Date | null): number | null` returns the current month day cutoff, or null when no loaded emission exists in that month; other months use their last calendar day.
- `filterComparisonRows(rows, filters)` applies all commercial filters while omitting global date and year conditions.
- Keep calculation date as normalized `data_emissao`; keep snapshot refresh time separately for freshness display.

- [ ] Derive month options from six current calendar months, not aggregated rows.
- [ ] Derive selected comparison rows from the base data with commercial filters retained and date/year filters omitted.
- [ ] Keep zero-amount/zero-count results distinct from no rows; compute missing values as unavailable.
- [ ] Maintain user-selected month keys when filters change, dropping keys only when user explicitly changes the month set.

**Completion check:** The comparison can represent a month with no matching rows and continues to show six calendar labels under arbitrary global date/year filters.

### Task 2: Executive six-month and annual comparison

**Files:** Create `client/src/components/comparison/ComparisonShell.tsx`; create `client/src/components/comparison/ComparisonExecutiveView.tsx`; modify `client/src/pages/Home.tsx` and existing annual/monthly comparison sections.

**Interfaces:**

- `ComparisonShell` accepts `mode`, `onModeChange`, `selectedMonths`, `monthOptions`, `onMonthToggle`, and comparison metadata.
- `ComparisonExecutiveView` accepts filtered rows, selected month keys, metric selection, selected years, company settings, and callbacks for saved views, alerts, and drill-down.

- [ ] Default to six latest months and provide add/remove plus restore-default month actions.
- [ ] Show active metric, total, absolute and percentage change, revenue per company working day, and dataset cutoff/freshness separately.
- [ ] Render an accessible monthly chart and summary table in the approved charcoal/orange palette, using a separate series color for the comparison year.
- [ ] Make year comparison use selected month numbers and its own year selection, independent of global date/year filters.
- [ ] Compare partial months through the same calendar day and mark partial values.
- [ ] Add `O que mudou?` rankings by family/product/carretas, customer, city/region, and representative, using only available normalized fields.
- [ ] Add browser-local saved-analysis actions and configurable in-panel comparison alerts with explicit local-scope copy.

**Completion check:** A user can see six months, change the selection and metric, compare years for the same months, and understand what accounts for leading increases/decreases.

### Task 3: Interactive calendar and day detail

**Files:** Create `client/src/components/comparison/ComparisonCalendarView.tsx`; modify `client/src/pages/Home.tsx`; reuse `client/src/lib/businessCalendar.ts` and existing transaction detail/export utilities.

**Interfaces:**

- `ComparisonCalendarView` accepts month keys, filtered rows, `CompanyCalendarSettings`, current cutoff, and `onOpenDay(dateKey)`.
- Day detail rows use existing `data_emissao`, `pedido`, `cliente`, `produto`, `cidade`, `uf`, `representante`, `quantidade`, and `faturamento` fields; show unit price only when quantity is positive.

- [ ] Render daily trend and a month heatmap, with an accessible text/table summary.
- [ ] Use business weekdays, built-in holidays, configured closures, and working overrides for daily averages and calendar marks.
- [ ] Click or keyboard-activate a day to reveal its matching transactions while preserving month selection and filters.
- [ ] Treat unrecorded days within the loaded base emission min/max as no movement; label dates outside coverage as unavailable and explain that daily feed coverage is not separately reported by Sheets.
- [ ] Show latest current-month emission date as the comparison cutoff and base refresh timestamp separately.

**Completion check:** A day selection opens understandable sales details and its business-day context on desktop and mobile.

### Task 4: Explore, export, and responsive design consistency

**Files:** Create `client/src/components/comparison/ComparisonExploreView.tsx`; modify `client/src/pages/Home.tsx` and the existing shared token/style source; reuse existing `DataTable`, CSV, and XLSX helpers.

- [ ] Add dimension exploration with family, product/carretas, customer, municipality/region, representative, and sale type where present in normalized rows.
- [ ] Preserve comparison context while switching among `Visão executiva`, `Calendário`, and `Explorar`.
- [ ] Export all underlying selected result rows, not only displayed or paginated rows; include metric, selected months/years, filters, and refresh time in an export header/summary sheet.
- [ ] Apply graphite/orange styling consistently to shared shell, selection/focus states, cards, tables, and charts; retain textual/icon labels for gains and drops.
- [ ] Ensure mobile mode stacks cards, uses a usable month selector and filter panel, provides reachable actions, and avoids essential horizontal overflow.
- [ ] Show separate loading, no-data, no-base, partial, and unavailable states with plain-language guidance.

**Completion check:** The user can move between summary, calendar, and detailed exploration without losing context and can export the exact comparison.

## Verification Notes

- No tests or build commands are authorized in this task plan unless the user explicitly requests verification. Before reporting implementation results, inspect the final diffs and preserve all unrelated pre-existing changes.
- After implementation, prepare a preview for user review before any deployment; deployment is a separate explicitly authorized action.

## Plan Self-Review

- Spec coverage: period windows, annual/monthly comparison, day exploration, business-day calculations, local saved analyses/alerts, export metadata, palette, responsive behavior, and explicit empty/freshness states have assigned tasks.
- Review risks are recorded above and placed in the tasks responsible for the behavior.
- Task order follows data model → executive comparison → daily detail → exploration and styling.
- Deployment is excluded; a preview is the delivery checkpoint.
