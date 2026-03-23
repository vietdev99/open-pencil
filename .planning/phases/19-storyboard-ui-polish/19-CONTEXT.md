---
phase: 19
slug: storyboard-ui-polish
status: decided
created: 2026-03-23
requirements: [UI-01, UI-02, UI-03]
---

# Phase 19 — Storyboard UI Polish: Implementation Decisions

> Polish all storyboard features with consistent UI, context menu integration, and E2E test coverage. Port remaining v1.1 polish items.

---

## Overarching Decision: Port v1.1 + Cross-Platform E2E

Phase 19 combines remaining v1.1 UI polish items with comprehensive E2E testing for v2.0. All visual patterns follow v1.1 design language adapted for Vue 3 + Tailwind.

---

## A. Page Tab Icons (UI-01)

**Port from v1.1 Phase 3.** Key behaviors:

- **Type-specific icons** in page tabs:
  - `screen` pages → monitor/screen icon
  - `erd` pages → database/table icon
  - `component` pages → component/puzzle icon
- **Subtle, low-opacity** — icons are visual hints, not primary UI elements
- **Consistent with v1.1** page tab styling

### v1.1 Reference Files

- `src/components/editor/page-tabs.tsx` — Page tabs with type-specific icons

---

## B. Context Menu Extensions (UI-02)

**Port from v1.1.** Key behaviors:

- **Canvas right-click context menu** includes PenBoard-specific actions:
  - "Connect to..." → opens connection target picker for selected element
  - "Bind data..." → opens data source picker modal for selected element
  - "Set AI context..." → opens/focuses AI context section in property panel
- **Menu items**: Show only when relevant (e.g., "Bind data" only when entities exist)
- **Keyboard shortcuts**: Display shortcut hints in menu items where applicable

### v1.1 Reference Files

- `src/canvas/skia/skia-canvas.tsx` — Context menu handling
- `src/components/shared/` — Context menu component patterns

---

## C. Cross-Platform E2E Tests (UI-03)

**New for v2.0.** Key behaviors:

- **Playwright E2E tests** covering all 9 PenBoard extension categories:
  1. Context annotations (Phase 11)
  2. Screen connections (Phase 12)
  3. Data entities (Phase 13)
  4. Data binding (Phase 14)
  5. Component arguments (Phase 15)
  6. Interactive preview (Phase 16)
  7. Workflow visualization (Phase 17)
  8. MCP tools (Phase 18)
  9. UI polish (Phase 19 self-test)
- **Three platforms**: macOS, Windows, Linux
- **Tauri + Playwright**: Use `@playwright/test` with Tauri's WebDriver integration
- **Test structure**: Feature-per-file, parallel execution where possible

### v1.1 Reference Files

- `e2e/` directory (if exists in v1.1) — E2E test patterns
- v1.0 Phase 4 was E2E Tests & Polish — similar scope

---

## Code Context

### Files to Create (Phase 19)

| Purpose | Expected path |
|---------|---------------|
| Page tab icons | Modify `src/components/PageTabs.vue` (or equivalent) |
| Context menu extensions | Modify canvas context menu component |
| E2E test config | `e2e/playwright.config.ts` |
| E2E test files | `e2e/tests/` — one per extension category |

### Upstream Patterns

| Pattern | File |
|---------|------|
| Page tabs | `src/components/PageTabs.vue` or equivalent |
| Context menu | Check upstream canvas right-click handling |
| E2E config | Check if playwright already configured |

---

## Deferred Ideas

None — Phase 19 is the final polish phase for v2.0.

---

*Created: 2026-03-23 — Port v1.1 polish items + v2.0 E2E testing*
