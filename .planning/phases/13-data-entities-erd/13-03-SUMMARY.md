---
phase: 13-data-entities-erd
plan: 03
subsystem: renderer
tags: [skia, erd, canvas, entity-table, relation-edge, manhattan-routing, cardinality]

requires:
  - phase: 13-data-entities-erd
    provides: DataEntity types with erdPosition, field/row CRUD, useDataEntities composable
  - phase: 12-screen-connections
    provides: Connection overlays pattern, getOrCreateMetadataStore WeakMap singleton
provides:
  - SkiaErdRenderer class with entity table node rendering, relation edges, cardinality markers
  - ERD rendering pipeline hook in SkiaRenderer (isErdPage bypass)
  - erdHitTest, computeAllNodeBounds, computeNodeBounds exported from @penboard/core
  - ERD canvas interaction (select, drag, hover, dblclick) in use-canvas composable
  - PagesPanel dropdown for creating Screen or ERD pages
  - Page type stored in sidecar metadata (pageTypes field)
affects: [14-data-binding, future-erd-enhancements]

tech-stack:
  added: []
  patterns: [Canvas2D text-to-CanvasKit image rendering with LRU cache, dedicated renderer pipeline branch for page types]

key-files:
  created:
    - packages/core/src/renderer/erd-renderer.ts
  modified:
    - packages/core/src/renderer/renderer.ts
    - packages/core/src/renderer/index.ts
    - packages/core/src/constants.ts
    - packages/core/src/index.ts
    - packages/penboard/src/types/metadata.ts
    - packages/penboard/src/metadata-store.ts
    - src/composables/use-canvas.ts
    - src/components/PagesPanel.vue

key-decisions:
  - "ERD rendering uses Canvas2D text cache (erdTextCache) with premultiplied alpha for CanvasKit image blitting"
  - "Page type stored in sidecar metadata pageTypes map, not in SceneGraph node data"
  - "ERD pipeline completely bypasses normal scene rendering (no node pictures, no selection overlays)"
  - "ERD hit test operates in scene-space coordinates converted from screen-space in use-canvas"

patterns-established:
  - "Dedicated renderer pipeline branch: isErdPage flag in RenderOverlays triggers alternate render path"
  - "Page type in sidecar metadata: pageTypes Record stored alongside connections/dataEntities"

requirements-completed: [ENT-02]

duration: 9min
completed: 2026-03-23
---

# Phase 13 Plan 03: ERD Renderer + Canvas Interaction + Page Type Summary

**SkiaErdRenderer with entity table nodes, Manhattan-routed relation edges, cardinality markers, and interactive ERD canvas with select/drag/hover**

## Performance

- **Duration:** 9 min
- **Started:** 2026-03-23T17:41:49Z
- **Completed:** 2026-03-23T17:51:17Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments
- Ported v1.1 SkiaErdRenderer to v2 module structure with entity table nodes (header + typed field rows + PK/FK badges)
- Relation edges with Manhattan routing and cardinality markers (1:1, 1:N, N:M) including crow's foot for "many" ends
- ERD rendering pipeline hook in SkiaRenderer that bypasses normal scene rendering entirely for ERD pages
- Canvas interaction: entity selection (blue highlight), drag-to-reposition (persisted to erdPosition), hover highlight, double-click for entity focus
- PagesPanel now has dropdown to create "Screen" or "ERD" pages with appropriate icons
- Page type system via sidecar metadata (pageTypes field in PenBoardDocumentMetadata)

## Task Commits

Each task was committed atomically:

1. **Task 1: Create SkiaErdRenderer + ERD constants + renderer pipeline hook** - `e16db0a` (feat)
2. **Task 2: ERD canvas interaction + PagesPanel ERD page creation** - `a2a4270` (feat)

## Files Created/Modified
- `packages/core/src/renderer/erd-renderer.ts` - SkiaErdRenderer class with renderErd, computeAllNodeBounds, erdHitTest, text cache
- `packages/core/src/renderer/renderer.ts` - ERD pipeline hook: renderErdPage method, ERD overlays in RenderOverlays interface
- `packages/core/src/renderer/index.ts` - Export ERD renderer types
- `packages/core/src/index.ts` - Export SkiaErdRenderer, erdHitTest, computeAllNodeBounds from @penboard/core
- `packages/core/src/constants.ts` - ERD color constants (header, body, border, text, relation line, badges, selection, hover)
- `packages/penboard/src/types/metadata.ts` - Added pageTypes field to PenBoardDocumentMetadata
- `packages/penboard/src/metadata-store.ts` - Added pageTypes field, getPageType/setPageType methods, load/save pageTypes
- `src/composables/use-canvas.ts` - ERD interaction state (select/drag/hover), ERD overlay building, event handlers
- `src/components/PagesPanel.vue` - Dropdown menu for Screen/ERD page creation, database icon for ERD pages

## Decisions Made
- ERD rendering uses Canvas2D text cache with premultiplied alpha to render text as CanvasKit images (same pattern as v1.1)
- Page type stored in sidecar metadata (pageTypes map) rather than SceneGraph node pluginData, for simplicity and consistency with connections/entities
- ERD pipeline completely bypasses normal scene rendering -- no node pictures, selection overlays, labels, or connection overlays
- Rulers still render on ERD pages for spatial reference

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Added erdHitTest export to packages/core/src/index.ts**
- **Found during:** Task 2
- **Issue:** erdHitTest was exported from renderer/index.ts but not from the core package's main index.ts, causing import error in use-canvas.ts
- **Fix:** Added SkiaErdRenderer, computeAllNodeBounds, computeNodeBounds, erdHitTest exports to packages/core/src/index.ts
- **Files modified:** packages/core/src/index.ts
- **Verification:** TypeScript compiles without errors
- **Committed in:** a2a4270 (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Necessary export fix for module resolution. No scope creep.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- ERD renderer and canvas interaction complete
- Phase 13 fully complete -- data entity types, DataPanel UI, and ERD visualization all delivered
- Ready for Phase 14 (data binding) which consumes entity events for cascade features

## Self-Check: PASSED

All files exist, all commits verified.

---
*Phase: 13-data-entities-erd*
*Completed: 2026-03-23*
