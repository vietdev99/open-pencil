---
phase: 16-interactive-preview
plan: 01
subsystem: preview
tags: [html-generation, scene-graph, navigation, toolbar, data-binding, css-variables]

requires:
  - phase: 12-screen-connections
    provides: ScreenConnection type and connection CRUD
  - phase: 14-data-binding
    provides: resolveDataBinding pure function
  - phase: 15-component-arguments
    provides: resolveArgumentOverrides pure function
provides:
  - generatePreviewHTML producing complete self-contained HTML documents
  - resolvePageForPreview flattening SceneGraph to ResolvedNode trees
  - ResolvedNode intermediate type bridging SceneGraph to HTML generation
  - Hash-based navigation with push/modal/replace transitions
  - Preview toolbar with back/breadcrumb/hotspots/refresh/download
  - CSS variables generation from SceneGraph variable collections
affects: [16-02-interactive-preview, mcp-preview-tool]

tech-stack:
  added: []
  patterns: [resolved-node-flattening, per-frame-preview-splitting, inline-css-generation]

key-files:
  created:
    - packages/penboard/src/preview/preview-semantic-tags.ts
    - packages/penboard/src/preview/preview-data-resolver.ts
    - packages/penboard/src/preview/preview-navigation.ts
    - packages/penboard/src/preview/preview-toolbar.ts
    - packages/penboard/src/preview/preview-html-generator.ts
  modified:
    - packages/penboard/src/index.ts

key-decisions:
  - "ResolvedNode as v1.1-compatible intermediate shape: flatten SceneGraph nodes to lowercase-typed objects matching v1.1 PenNode structure, allowing near-1:1 HTML generator port"
  - "Skip icon font resolution in v2.0: render icon font text nodes as placeholder divs since lookupIconByName is not available upstream"
  - "CSP without connect-src: removed 'self' from connect-src since v2.0 uses Tauri IPC instead of SSE"
  - "Per-frame preview splitting: each root FRAME child of a page becomes its own navigable view, same behavior as v1.1"
  - "Tauri IPC placeholder: replaced SSE EventSource with comment block for Tauri IPC injection by Plan 02"

patterns-established:
  - "ResolvedNode flattening: SceneNode -> ResolvedNode via mapNodeType/mapFills/mapStroke/mapEffects/mapCornerRadius/mapLayoutMode pipeline"
  - "Per-frame preview: root FRAMEs get individual page-container divs with frame-suffixed IDs"
  - "Data binding integration: collectDataBindingOverrides walks page tree, resolves bindings, returns text override map"

requirements-completed: [PREV-01, PREV-02, PREV-03]

duration: 10min
completed: 2026-03-23
---

# Phase 16 Plan 01: Preview HTML Generation Engine Summary

**Pure TypeScript preview engine porting v1.1 HTML generation to v2.0 SceneGraph with ResolvedNode flattening, multi-page navigation, toolbar, and CSS variable support**

## Performance

- **Duration:** 10 min
- **Started:** 2026-03-23T19:22:56Z
- **Completed:** 2026-03-23T19:33:30Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- Ported 5 preview modules from v1.1 to v2.0 as pure functions in @penboard/penboard package
- Built ResolvedNode flattening pipeline that transforms SceneGraph nodes (uppercase NodeType, Fill[], Stroke[], Effect[]) to v1.1-compatible shape for near-1:1 HTML generation port
- Multi-page preview with hash-based routing, push/modal/replace transitions, per-frame splitting, and keyboard accessibility
- Data binding and argument override resolution integrated into preview pipeline
- CSS variables generation from SceneGraph variable collections with alias resolution

## Task Commits

Each task was committed atomically:

1. **Task 1: Port preview-semantic-tags, preview-navigation, preview-toolbar** - `b452e77` (feat)
2. **Task 2: Port preview-data-resolver, preview-html-generator, wire exports** - `b4b92ee` (feat)

## Files Created/Modified
- `packages/penboard/src/preview/preview-semantic-tags.ts` - Role-to-HTML-tag mapping with NodeType adaptation
- `packages/penboard/src/preview/preview-navigation.ts` - Hash routing + push/modal/replace transitions + event delegation
- `packages/penboard/src/preview/preview-toolbar.ts` - Fixed toolbar with back/breadcrumb/hotspots/refresh/download
- `packages/penboard/src/preview/preview-data-resolver.ts` - SceneNode -> ResolvedNode flattening with data binding + argument resolution
- `packages/penboard/src/preview/preview-html-generator.ts` - Complete self-contained HTML document generation with CSS variables and CSP
- `packages/penboard/src/index.ts` - Added preview exports (generatePreviewHTML, resolvePageForPreview, ResolvedNode, ResolvedPage)

## Decisions Made
- **ResolvedNode intermediate type:** Created a v1.1-compatible flattened shape (lowercase types, simplified fill/stroke/effect) so the HTML generator ports nearly 1:1 from v1.1. This avoids rewriting 500+ lines of CSS generation logic.
- **Icon resolution skipped:** v2.0 upstream doesn't have lookupIconByName. Icon font text nodes render as placeholder divs.
- **CSP tightened:** Removed connect-src 'self' since there's no SSE in v2.0 (Tauri IPC replaces it).
- **Download strip pattern:** Changed from EventSource to __TAURI__ script stripping for the download-clean-HTML feature.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed @open-pencil/core import to @penboard/core**
- **Found during:** Task 1 (semantic tags module)
- **Issue:** Plan interfaces referenced @open-pencil/core but the actual workspace package is @penboard/core
- **Fix:** Changed import to @penboard/core
- **Files modified:** packages/penboard/src/preview/preview-semantic-tags.ts
- **Verification:** TypeScript compiles clean
- **Committed in:** b452e77

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Trivial package name correction. No scope creep.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- All 5 preview modules compiled and exported from @penboard/penboard
- Ready for Plan 02 to wire into Tauri WebviewWindow with IPC hot reload
- generatePreviewHTML(graph, pageId, frameId, metadata) -> complete HTML string ready for webview injection

## Self-Check: PASSED

All 6 files verified present. Both task commits (b452e77, b4b92ee) verified in git log.

---
*Phase: 16-interactive-preview*
*Completed: 2026-03-23*
