# Professional Filter Panel Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Make dashboard filters clearer and more usable on desktop and mobile while keeping the existing dark CEMAG visual direction and filtering behavior.

**Architecture:** Retain `FiltrosState` and the current filtering flow. Rework the existing `SidebarFilters` drawer into a wide desktop workspace with a category rail and content pane, and a full-screen mobile view with touch-friendly category navigation and a sticky results action.

**Tech Stack:** React, TypeScript, Tailwind CSS, lucide-react.

**Spec:** `docs/superpowers/specs/2026-12-07-redesign-filtros-profissional.md`

## Global Constraints

- Do not change filtering rules, aggregations, data, or calculations.
- Preserve filters and selections when changing category.
- Preserve the default period and the existing date shortcuts.
- Keep filtering immediate; “Ver resultados” closes the mobile filter view after checking the live count.
- Keep the general search in the page header.
- Keep the filter workspace dark in both dashboard themes.

## Review Focus

- Desktop drawer remains operable at narrow desktop widths without obscuring fields.
- Mobile full-screen view allows category navigation without hiding the fixed footer or date controls at short viewport heights.
- Closing and reopening preserves selected filters and restores focus.
- Optional `buscaGeral` remains safe when absent from older deployed state shapes.
- Clearing/removing a chip changes only the related filter value.
- Mobile dialog isolates the dashboard behind it and updates focus behavior when resizing across the responsive breakpoint.

---

### Task 1: Rebuild the responsive filter workspace

**Files:**

- Modify `client/src/components/SidebarFilters.tsx`

**Interfaces:**

- Consume the existing `FiltrosState`, `setFiltros`, line counts, and mobile open/close props.
- Keep `onResetFiltros` as the single reset action.

- [x] Make desktop drawer wide enough for a persistent category rail and a readable controls pane; use a responsive breakpoint so smaller widths switch to the mobile presentation.
- [x] Use graphite surfaces, restrained borders, orange selection/focus/action accents, and optional green positive-result accent, retaining readable contrast in both app themes.
- [x] Keep header, result count, reset, and close controls clear and consistently aligned.
- [x] Render a single category at a time and preserve all existing filter controls and selection callbacks.
- [x] Keep date shortcuts, custom start/end dates, existing option search, select-all, and per-group clear actions.

### Task 2: Make mobile filters a full-screen flow

**Files:**

- Modify `client/src/components/SidebarFilters.tsx`
- Consult `client/src/pages/Home.tsx` to preserve the existing mobile drawer state and close handling.

**Interfaces:**

- Keep `isOpenMobile`, `onCloseMobile`, and the existing global live filtering state.

- [x] On mobile, present filters over the full viewport with a fixed header, touch-friendly category navigation, and scrollable content.
- [x] Add a fixed bottom “Ver resultados” action with the current matching row count; it closes the filter view and does not stage or discard changes.
- [x] Preserve Escape handling, keyboard focus containment, background isolation, and focus restoration. A full-screen mobile panel has no exposed backdrop area to click.
- [x] Ensure category changes and the sticky footer remain usable at small viewport heights; active chips share the scroll area and the result strip collapses on very short screens.

## Verification

- Do not add or run automated tests/build unless explicitly requested.
- Run `git diff --check` and inspect the final diff for preserved fields/callbacks, responsive classes, accessible names, and accidental scope changes.
- If the UI is available, review the filter panel at desktop and mobile viewport sizes.

Static review: `git diff --check` passed. Prettier was run on `SidebarFilters.tsx`; automated tests/build and manual browser review were not run in this pass.
