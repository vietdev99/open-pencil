---
phase: 12-screen-connections
plan: 01
subsystem: ui
tags: [bezier, canvaskit, connection-math, vue-composable, tdd]

# Dependency graph
requires:
  - phase: 10-foundation
    provides: "SceneGraph sidecar JSON, PenBoardMetadataStore, ScreenConnection type"
provides:
  - "Pure connection geometry math (findClosestEdge, computeConnectionWaypoints, spreadAnchors, sampleBezierPoints, pointNearBezier)"
  - "CanvasKit drawing functions (drawConnectionBadge, drawConnectionArrow, drawOffScreenIndicator)"
  - "Vue useConnections composable wrapping PenBoardMetadataStore CRUD"
affects: [12-screen-connections]

# Tech tracking
tech-stack:
  added: []
  patterns: [TDD red-green for pure math, WeakMap singleton composable, cached Paint on SkiaRenderer]

key-files:
  created:
    - packages/penboard/src/connection-math.ts
    - packages/penboard/src/__tests__/connection-math.test.ts
    - packages/core/src/renderer/connection-overlays.ts
    - src/composables/use-connections.ts
  modified:
    - packages/penboard/src/index.ts
    - packages/core/src/renderer/index.ts
    - packages/core/src/renderer/renderer.ts

key-decisions:
  - "Aspect-ratio-normalized distance for edge heuristic ensures wide/tall rects prefer appropriate edges"
  - "60% edge spread zone avoids corner crowding for multi-connection anchors"
  - "Control point offset = max(40px, 40% distance) for consistent bezier curvature"
  - "WeakMap<EditorStore, PenBoardMetadataStore> for composable singleton pattern"
  - "Exported CONNECTION_DIM_ALPHA constant reserved for Plan 03 dim-on-hover feature"

patterns-established:
  - "Connection math as pure functions: no side effects, easy to test and reuse"
  - "Cached Paint objects on SkiaRenderer: _connectionBadgePaint, _connectionArrowPaint"
  - "Metadata composable with version-ref reactivity: connectionVersion.value triggers recomputation"

requirements-completed: [CONN-01, CONN-02, CONN-03]

# Metrics
duration: 7min
completed: 2026-03-23
---

# Phase 12 Plan 01: Connection Foundation Summary

**Pure bezier math with 20 TDD tests, CanvasKit badge/arrow/indicator drawing, and reactive useConnections composable wrapping PenBoardMetadataStore**

## Performance

- **Duration:** 7 min
- **Started:** 2026-03-23T16:50:48Z
- **Completed:** 2026-03-23T16:58:16Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments
- 5 pure math functions for connection geometry with 20 passing unit tests (TDD)
- 3 CanvasKit drawing functions for badges, bezier arrows, and off-screen indicators
- Vue composable with reactive CRUD wrapping PenBoardMetadataStore
- All exports wired through package index files

## Task Commits

Each task was committed atomically:

1. **Task 1: Connection math utilities (TDD red)** - `26c5753` (test)
2. **Task 1: Connection math utilities (TDD green)** - `6e7d827` (feat)
3. **Task 2: CanvasKit drawing + useConnections composable** - `19013ed` (feat)

_TDD task had separate red/green commits_

## Files Created/Modified
- `packages/penboard/src/connection-math.ts` - Pure functions: findClosestEdge, computeConnectionWaypoints, spreadAnchors, sampleBezierPoints, pointNearBezier
- `packages/penboard/src/__tests__/connection-math.test.ts` - 20 unit tests covering all functions and edge cases
- `packages/core/src/renderer/connection-overlays.ts` - CanvasKit drawing: badge, arrow, off-screen indicator
- `src/composables/use-connections.ts` - Vue composable for connection CRUD with reactivity
- `packages/penboard/src/index.ts` - Added connection-math exports
- `packages/core/src/renderer/index.ts` - Added connection overlay exports
- `packages/core/src/renderer/renderer.ts` - Added _connectionBadgePaint, _connectionArrowPaint properties and cleanup

## Decisions Made
- Aspect-ratio-normalized distance for findClosestEdge: `dx / max(sourceW + targetW, 1)` vs `dy / max(sourceH + targetH, 1)` ensures square, wide, and tall rects all produce sensible edge choices
- 60% edge spread zone: anchors spread within middle 60% of edge length to avoid corner crowding
- Control point offset `max(40, dist * 0.4)`: ensures minimum curvature even for close rects while scaling for distant ones
- WeakMap singleton pattern for metadata store: one PenBoardMetadataStore per EditorStore, lazily initialized

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Connection math, drawing functions, and composable ready for Plan 02 (property panel UI) and Plan 03 (renderer integration)
- All exports accessible from @penboard/penboard and @penboard/core

## Self-Check: PASSED

All 5 created files found on disk. All 3 task commits verified in git log.

---
*Phase: 12-screen-connections*
*Completed: 2026-03-23*
