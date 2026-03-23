---
phase: 16-interactive-preview
plan: 02
subsystem: preview
tags: [tauri-webview, vue-composable, hot-reload, tab-bar, preview-window]

requires:
  - phase: 16-interactive-preview
    plan: 01
    provides: generatePreviewHTML pure function and preview engine modules
  - phase: 12-screen-connections
    provides: PenBoardMetadataStore and WeakMap singleton pattern
provides:
  - usePreview composable for launching interactive HTML preview in Tauri WebviewWindow
  - Preview button in TabBar always visible regardless of tab count
  - Hot reload via debounced scene version watcher
  - Web fallback via window.open with Blob URL
affects: [mcp-preview-tool, future-preview-enhancements]

tech-stack:
  added: []
  patterns: [temp-file-webview-pattern, convertFileSrc-asset-url, fixed-label-capability-match]

key-files:
  created:
    - src/composables/use-preview.ts
  modified:
    - src/components/TabBar.vue

key-decisions:
  - "Temp file + convertFileSrc for WebviewWindow: Tauri 2 has no data URI cargo feature enabled and no navigate/eval methods, so HTML is written to temp file and loaded via asset protocol URL"
  - "Fixed preview label: Use exact 'preview' label matching Tauri capabilities config instead of dynamic labels, since capabilities use exact match not glob patterns"
  - "Close-reopen for hot reload: Tauri 2 WebviewWindow lacks navigate() method, so hot reload closes and reopens the window with updated temp file content"
  - "Always-visible preview button: TabBar restructured with outer flex wrapper so Play button shows even in single-tab mode"

patterns-established:
  - "Temp file preview pattern: write HTML to $TEMP/penboard-preview.html, convert to asset URL via convertFileSrc, open WebviewWindow"
  - "TabBar always-visible actions: outer div wrapper with conditional TabsRoot inside, action buttons outside the conditional"

requirements-completed: [PREV-01, PREV-02, PREV-03, PREV-04]

duration: 9min
completed: 2026-03-23
---

# Phase 16 Plan 02: Preview UI Integration Summary

**usePreview composable wiring generatePreviewHTML to Tauri WebviewWindow with temp-file asset URL pattern, hot reload via scene version watcher, and always-visible Preview button in TabBar**

## Performance

- **Duration:** 9 min
- **Started:** 2026-03-23T19:36:34Z
- **Completed:** 2026-03-23T19:45:30Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- Built usePreview Vue composable that generates preview HTML and opens it in a Tauri WebviewWindow via temp file + convertFileSrc asset URL pattern
- Added debounced hot reload (500ms) watching sceneVersion reactive state for automatic preview updates on document changes
- Added always-visible Preview button (Play icon) to TabBar that works in both single-tab and multi-tab modes
- Web fallback via window.open with Blob URL for non-Tauri development mode

## Task Commits

Each task was committed atomically:

1. **Task 1: Create usePreview composable with Tauri WebviewWindow** - `ed9d235` (feat)
2. **Task 2: Add Preview button to TabBar + wire composable** - `e9013f4` (feat)

## Files Created/Modified
- `src/composables/use-preview.ts` - Vue composable for preview launch, hot reload, and WebviewWindow lifecycle management
- `src/components/TabBar.vue` - Restructured with outer wrapper div, added Play button for preview, always visible

## Decisions Made
- **Temp file + convertFileSrc:** Tauri 2 does not have the `webview-data-url` Cargo feature enabled, and WebviewWindow has no `navigate()` or `eval()` methods. The reliable approach is writing HTML to a temp file and using `convertFileSrc()` to get an asset protocol URL.
- **Fixed label 'preview':** Tauri capabilities use exact label matching, not glob patterns. Using a fixed `preview` label ensures the window has proper permissions from the penboard.json capabilities config.
- **Close-reopen hot reload:** Since Tauri 2 lacks a navigate/reload API on WebviewWindow, hot reload overwrites the temp file and recreates the window. With 500ms debounce this provides acceptable UX.
- **TabBar restructure:** Wrapped existing TabsRoot in an outer flex div that always renders, placing the preview button outside the conditional tabs section so it's accessible even with a single tab.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 16 (interactive-preview) is now complete with both plans executed
- Preview engine (Plan 01) and UI integration (Plan 02) fully wired
- Ready for Phase 17+ or any future preview enhancements (e.g., argument override panel in preview, preview toolbar customization)

## Self-Check: PASSED

All 2 created/modified files verified present. Both task commits (ed9d235, e9013f4) verified in git log.
