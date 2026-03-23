---
phase: 10-foundation
plan: 04
subsystem: migration
tags: [pb-import, node-flattening, format-detection, mcp-sidecar, bun-compile, migration]

# Dependency graph
requires:
  - phase: 10-foundation/03
    provides: "@penboard/penboard types (SceneNode.pluginData, PenBoardDocumentMetadata, PenBoardNodeExtensions)"
provides:
  - "importPbJson(): v1.1 .pb JSON -> v2.0 SceneGraphData converter"
  - "detectFileFormat(): auto-detect JSON vs Kiwi binary files"
  - "flattenNodesToMap(): nested PenNode[] tree -> flat Map<id, FlatNode> with parentId"
  - "mapDocumentMetadata(): extract connections, entities, workspace from v1.1"
  - "MCP sidecar PoC: bun build --compile produces working 110MB binary"
affects: [phase-11-connections, phase-12-data-entities, phase-18-mcp-sidecar]

# Tech tracking
tech-stack:
  added: []
  patterns: ["v1.1 .pb JSON import pipeline", "nested-to-flat node tree transformation", "bun build --compile for MCP sidecar binary"]

key-files:
  created:
    - "packages/penboard/src/migration/detect-format.ts"
    - "packages/penboard/src/migration/node-mapper.ts"
    - "packages/penboard/src/migration/metadata-mapper.ts"
    - "packages/penboard/src/migration/pb-importer.ts"
    - "packages/penboard/src/migration/index.ts"
    - "packages/penboard/src/__tests__/migration/pb-import.test.ts"
    - "packages/penboard/src/__tests__/migration/fixtures/sample-v1.pb"
    - "packages/penboard/src/__tests__/migration/fixtures/sample-multi-page.pb"
    - "packages/penboard/src/__tests__/migration/fixtures/sample-with-connections.pb"
    - "poc/mcp-sidecar-poc.ts"
  modified:
    - "packages/penboard/src/index.ts"
    - ".gitignore"

key-decisions:
  - "FlatNode uses loose Record<string, unknown> spread to preserve ALL v1.1 properties without explicit mapping"
  - "MCP SDK imports require .js extension for bun resolution with this SDK version"
  - "MCP sidecar binary is 110MB (includes full Bun runtime) -- acceptable for desktop app sidecar"

requirements-completed: [FORK-03]

# Metrics
duration: 7min
completed: 2026-03-23
---

# Phase 10 Plan 04: .pb JSON Migration Importer + MCP Sidecar PoC Summary

**importPbJson() converts v1.1 .pb JSON to flat SceneGraphData preserving all extension data (connections, entities, bindings, context, arguments); bun build --compile produces 110MB working MCP binary in 316ms**

## Performance

- **Duration:** 7 min
- **Started:** 2026-03-23T11:50:12Z
- **Completed:** 2026-03-23T11:57:13Z
- **Tasks:** 2 (Task 1 TDD, Task 2 auto)
- **Files created:** 10
- **Files modified:** 2

## Accomplishments

- Built complete v1.1 .pb JSON import pipeline with 4 modules (detect-format, node-mapper, metadata-mapper, pb-importer)
- Auto-detects file format: JSON (v1.1) vs Kiwi binary (v2.0) by inspecting first bytes
- Flattens nested PenNode[] tree to flat Map<id, FlatNode> with correct parentId references at all depth levels
- Preserves ALL document-level metadata: connections[], dataEntities[], variables, themes, workspace
- Preserves ALL per-node extension data: context, dataBinding, arguments, argumentBindings, argumentValues, reusable, referenceId
- Handles multi-page documents (pages[] with type/context) and single-page fallback (root children[])
- 15 unit tests passing covering format detection, node flattening, and full import with 3 fixture files
- MCP sidecar PoC compiled with `bun build --compile` to 110MB standalone binary in 316ms
- Compiled MCP binary responds correctly to JSON-RPC initialize and tools/list requests

## Task Commits

Each task was committed atomically:

1. **Task 1: Build .pb JSON importer with format detection and node flattening (TDD)**
   - `bbd883d` (test: add failing tests for .pb JSON migration importer) -- RED
   - `8f7c031` (feat: implement .pb JSON migration importer) -- GREEN
2. **Task 2: MCP sidecar PoC with bun build --compile** - `06ee1f5` (feat)

## Files Created/Modified

**Created:**
- `packages/penboard/src/migration/detect-format.ts` - File format detection (JSON vs Kiwi binary)
- `packages/penboard/src/migration/node-mapper.ts` - Nested tree to flat Map flattening
- `packages/penboard/src/migration/metadata-mapper.ts` - Document-level metadata extraction
- `packages/penboard/src/migration/pb-importer.ts` - Main importPbJson() entry point
- `packages/penboard/src/migration/index.ts` - Module barrel export
- `packages/penboard/src/__tests__/migration/pb-import.test.ts` - 15 unit tests
- `packages/penboard/src/__tests__/migration/fixtures/sample-v1.pb` - Single-page v1.1 fixture
- `packages/penboard/src/__tests__/migration/fixtures/sample-multi-page.pb` - Multi-page with extensions fixture
- `packages/penboard/src/__tests__/migration/fixtures/sample-with-connections.pb` - Component arguments fixture
- `poc/mcp-sidecar-poc.ts` - MCP hello-world sidecar PoC

**Modified:**
- `packages/penboard/src/index.ts` - Re-export migration module
- `.gitignore` - Exclude compiled PoC binaries

## MCP Sidecar PoC Results

| Metric | Value |
|--------|-------|
| Compile time | 316ms (205 modules bundled in 29ms) |
| Binary size | 110MB (includes full Bun runtime) |
| Platform | Windows x64 |
| JSON-RPC initialize | Works correctly |
| JSON-RPC tools/list | Works correctly |
| Cross-platform | Not tested (current OS only, per plan) |

**Conclusion:** `bun build --compile` is viable for Phase 18 MCP sidecar. The 110MB binary size is acceptable for a desktop app sidecar (comparable to Electron's bundled Chromium). Cross-platform compilation should be handled via CI matrix (one build per target OS).

**Phase 18 concerns to address:**
- Cross-platform build matrix in CI (Windows, macOS, Linux)
- Tauri sidecar naming convention: `binaries/penboard-mcp-$TARGET_TRIPLE`
- Binary size optimization (tree-shaking, minification flags)

## Decisions Made

- FlatNode uses loose property spread (`{ ...rest, parentId }`) instead of explicit field mapping -- preserves all v1.1 properties without maintaining a whitelist
- MCP SDK requires `.js` extension on import paths for Bun resolution (SDK v1.27.1 uses `"./*"` wildcard export)
- 110MB binary size accepted for PoC -- real optimization deferred to Phase 18

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed MCP SDK import paths**
- **Found during:** Task 2
- **Issue:** `@modelcontextprotocol/sdk/server` and `@modelcontextprotocol/sdk/server/stdio` failed to resolve in Bun
- **Fix:** Added `.js` extension to all imports: `@modelcontextprotocol/sdk/server/index.js`, etc.
- **Files modified:** `poc/mcp-sidecar-poc.ts`
- **Verification:** `bun run poc/mcp-sidecar-poc.ts` responds to JSON-RPC

---

**Total deviations:** 1 auto-fixed (Rule 3 - blocking)
**Impact on plan:** Minimal -- import path fix only, no scope change.

## Issues Encountered

- None significant. All tests passed on first GREEN attempt.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Migration pipeline ready for integration into the editor's file open flow
- All 42 penboard package tests passing (27 existing + 15 new)
- MCP sidecar approach validated for Phase 18
- FORK-03 requirement (v1.1 .pb file import) satisfied

## Self-Check: PASSED
