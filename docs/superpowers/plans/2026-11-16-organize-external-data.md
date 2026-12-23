# Organize External Data Panel — Implementation Plan

**Goal:** Make external market and agricultural indicators easier to scan and understand.

**Architecture:** Keep the existing query and values. In `Home.tsx`, add a compact query summary, group the existing indicators under plain-language topic headings, and place technical tables inside native disclosure elements.

**Tech Stack:** React, TypeScript, Tailwind CSS, existing `DataTable` component.

**Spec:** User-approved three-part structure: summary first, indicators grouped by subject, technical details available on demand.

## Global Constraints

- Do not change data collection, filters, or forecasting behavior.
- Keep source availability and scope visible.
- Do not include unrelated untracked files in Git changes.
- No tests/build requested in this task.

## Review Focus

- A source with no data must remain clearly marked as unavailable, never shown as zero.
- Details should remain keyboard accessible using native disclosure controls.
- The existing filters and refresh button must remain usable.

### Task 1: Organize external indicators

**Files:**
- Modify: `client/src/pages/Home.tsx`

- [ ] Show query date, geographic scope, and source status in a compact summary.
- [ ] Group indicators by climate/economy, agriculture, operating costs, and trade.
- [ ] Move technical tables into “Ver dados detalhados” disclosures.
- [ ] Review diff and whitespace; do not run tests/build.
