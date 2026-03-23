---
phase: 10-foundation
plan: 03
subsystem: types
tags: [typescript, scenegraph, plugindata, sidecar-json, kiwi, penboard-types]

# Dependency graph
requires:
  - phase: 10-foundation/01
    provides: "SceneGraph spike result confirming hybrid A+B approach"
provides:
  - "@penboard/penboard workspace package with all PenBoard type definitions"
  - "SceneNode.pluginData field for per-node extension data (context, dataBinding, arguments)"
  - "SceneGraph.sidecarJson Map for document-level extension data (connections, dataEntities)"
  - "plugin-data.ts helpers: getNodeData/setNodeData/clearNodeData"
  - "PenBoardMetadataStore class with CRUD + event system for connections/entities"
  - "fig-file.ts penboard.json extraction from ZIP on import"
  - "fig-export.ts sidecarJson inclusion in ZIP on export"
affects: [phase-11-connections, phase-12-data-entities, phase-13-erd, phase-14-collaboration, phase-15-component-args]

# Tech tracking
tech-stack:
  added: ["@penboard/penboard workspace package"]
  patterns: ["pluginData for per-node metadata via Kiwi field 204", "sidecar JSON in ZIP for document-level metadata", "PenBoardMetadataStore event-driven CRUD pattern"]

key-files:
  created:
    - "packages/penboard/package.json"
    - "packages/penboard/tsconfig.json"
    - "packages/penboard/src/types/connection.ts"
    - "packages/penboard/src/types/data-entity.ts"
    - "packages/penboard/src/types/data-binding.ts"
    - "packages/penboard/src/types/component-args.ts"
    - "packages/penboard/src/types/page.ts"
    - "packages/penboard/src/types/metadata.ts"
    - "packages/penboard/src/types/index.ts"
    - "packages/penboard/src/index.ts"
    - "packages/penboard/src/plugin-data.ts"
    - "packages/penboard/src/metadata-store.ts"
    - "packages/penboard/src/__tests__/types.test.ts"
    - "packages/penboard/src/__tests__/schema-extension.test.ts"
  modified:
    - "packages/core/src/scene-graph.ts"
    - "packages/core/src/kiwi/kiwi-convert.ts"
    - "packages/core/src/kiwi-serialize.ts"
    - "packages/core/src/kiwi/fig-file.ts"
    - "packages/core/src/fig-export.ts"

key-decisions:
  - "Used bun:test instead of vitest (project standard, vitest not in workspace)"
  - "pluginData stored as Record<string,string> with composite key 'pluginID:key' format"
  - "sidecarJson on SceneGraph is generic Map<string,unknown> enabling any package to store sidecar data"
  - "PenBoardMetadataStore is a standalone class with event system, not integrated into SceneGraph"
  - "Per-node data uses shallow merge (setNodeData merges top-level keys only)"

patterns-established:
  - "Plugin data pattern: PENBOARD_PLUGIN_ID='dev.penboard', composite key format 'dev.penboard:penboard'"
  - "Metadata store pattern: load from sidecarJson after parse, save to sidecarJson before export"
  - "Type-only modules in packages/penboard/src/types/ for pure interface definitions"

requirements-completed: [FORK-02]

# Metrics
duration: 14min
completed: 2026-03-23
---

# Phase 10 Plan 03: PenBoard Types + SceneGraph Extension Summary

**@penboard/penboard workspace package with 11 type interfaces, pluginData per-node extension via Kiwi field 204, and penboard.json sidecar for document-level connections/entities**

## Performance

- **Duration:** 14 min
- **Started:** 2026-03-23T11:31:48Z
- **Completed:** 2026-03-23T11:45:52Z
- **Tasks:** 2 (Task 1 TDD, Task 2 auto)
- **Files created:** 14
- **Files modified:** 5

## Accomplishments
- Created @penboard/penboard workspace package with all 11 PenBoard type definitions ported from v1.1
- Extended SceneNode with pluginData field for per-node metadata (context, dataBinding, arguments)
- Added sidecarJson Map to SceneGraph for document-level metadata (connections, dataEntities)
- Wired pluginData through Kiwi import/export pipeline (kiwi-convert.ts + kiwi-serialize.ts)
- Added penboard.json extraction from ZIP on import and inclusion on export
- Created plugin-data.ts helpers with getNodeData/setNodeData/clearNodeData
- Created PenBoardMetadataStore with full CRUD + event system for connections and entities
- 27 unit tests passing (13 type tests + 14 schema extension tests)

## Task Commits

Each task was committed atomically:

1. **Task 1: Create packages/penboard/ workspace package with type definitions (TDD)**
   - `64ed39d` (test: add failing type definition tests)
   - `a000d1a` (feat: create @penboard/penboard workspace package with type definitions)
2. **Task 2: Extend SceneGraph with PenBoard metadata fields** - `61fcd03` (feat)

## Files Created/Modified

**Created:**
- `packages/penboard/package.json` - Package config for @penboard/penboard
- `packages/penboard/tsconfig.json` - TypeScript config matching core pattern
- `packages/penboard/src/types/connection.ts` - ScreenConnection interface
- `packages/penboard/src/types/data-entity.ts` - DataEntity, DataField, DataRow, DataFieldType
- `packages/penboard/src/types/data-binding.ts` - DataBinding, FieldMapping
- `packages/penboard/src/types/component-args.ts` - ComponentArgument, ArgumentBinding, ArgumentType
- `packages/penboard/src/types/page.ts` - PenBoardPageType
- `packages/penboard/src/types/metadata.ts` - PenBoardDocumentMetadata, PenBoardNodeExtensions
- `packages/penboard/src/types/index.ts` - Re-exports all types
- `packages/penboard/src/index.ts` - Package entry point
- `packages/penboard/src/plugin-data.ts` - Per-node pluginData helpers
- `packages/penboard/src/metadata-store.ts` - Document-level metadata CRUD + events
- `packages/penboard/src/__tests__/types.test.ts` - 13 type import/shape tests
- `packages/penboard/src/__tests__/schema-extension.test.ts` - 14 SceneGraph extension tests

**Modified:**
- `packages/core/src/scene-graph.ts` - Added pluginData on SceneNode, sidecarJson on SceneGraph
- `packages/core/src/kiwi/kiwi-convert.ts` - Extract pluginData from NodeChange during import
- `packages/core/src/kiwi-serialize.ts` - Serialize pluginData to NodeChange during export
- `packages/core/src/kiwi/fig-file.ts` - Extract penboard.json from ZIP, populate sidecarJson
- `packages/core/src/fig-export.ts` - Include sidecarJson entries in ZIP output

## Decisions Made
- Used `bun:test` instead of vitest since the project standardizes on Bun's native test runner
- pluginData stored as `Record<string, string>` with composite key `'pluginID:key'` matching Kiwi schema
- sidecarJson on SceneGraph is a generic `Map<string, unknown>` so any package can store sidecar data
- PenBoardMetadataStore is a standalone class (not on SceneGraph) for clean separation of concerns
- Per-node data uses shallow merge to allow incremental updates without full replacement

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed @penboard/core dependency reference**
- **Found during:** Task 1 (workspace package creation)
- **Issue:** Package.json referenced `@open-pencil/core` but the core package was already renamed to `@penboard/core` during rebrand (Plan 10-02)
- **Fix:** Changed dependency from `@open-pencil/core` to `@penboard/core`
- **Files modified:** `packages/penboard/package.json`
- **Verification:** `bun install` resolves successfully

**2. [Rule 3 - Blocking] Used bun:test instead of vitest**
- **Found during:** Task 1 (test infrastructure check)
- **Issue:** Plan specified vitest but project uses bun:test; vitest not available in workspace
- **Fix:** Wrote all tests using `bun:test` API (same describe/test/expect pattern)
- **Files modified:** All test files
- **Verification:** `bun test packages/penboard/` runs 27 tests successfully

**3. [Rule 3 - Blocking] Removed tsconfig project reference to core**
- **Found during:** Task 1 (TypeScript compilation check)
- **Issue:** Core tsconfig lacks `composite: true`, so project references fail. Not needed since types don't import from core.
- **Fix:** Removed `"references": [{ "path": "../core" }]` from tsconfig.json
- **Files modified:** `packages/penboard/tsconfig.json`
- **Verification:** `bunx tsc --noEmit` on type files succeeds

---

**Total deviations:** 3 auto-fixed (all Rule 3 - blocking)
**Impact on plan:** All auto-fixes necessary for workspace resolution and test infrastructure. No scope creep.

## Issues Encountered
- Rebrand commit (10-02) was already applied to HEAD when Task 2 started, which meant some kiwi-serialize.ts changes were already present. Verified no conflict by checking git diff.
- Pre-existing test failures (2 fail, 1 error in tests/engine/) confirmed unrelated to changes (renderer directory missing).

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- @penboard/penboard package is ready for use by all subsequent phases
- SceneGraph extension mechanism proven: per-node pluginData and document-level sidecarJson both work
- PenBoardMetadataStore provides a clean API for connection/entity CRUD that Phase 11+ can use
- Round-trip test confirms data survives save/load cycles
- Ready for Plan 10-04 (migration layer or further foundation work)

## Self-Check: PASSED

- All 14 created files exist in PenBoard-v2 repo
- All 3 task commits found (64ed39d, a000d1a, 61fcd03)
- SUMMARY.md created in PenBoard planning directory
- 27/27 tests passing

---
*Phase: 10-foundation*
*Completed: 2026-03-23*
