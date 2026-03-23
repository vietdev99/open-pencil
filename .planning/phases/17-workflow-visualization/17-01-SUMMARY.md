---
phase: 17-workflow-visualization
plan: 01
subsystem: workflow
tags: [mermaid, graph-builder, workflow, data-binding, scene-graph]

requires:
  - phase: 12-screen-connections
    provides: "ScreenConnection type and MetadataStore connection CRUD"
  - phase: 13-data-entities-erd
    provides: "DataEntity type and MetadataStore entity CRUD"
  - phase: 14-data-binding
    provides: "DataBinding type and pluginData per-node binding"
provides:
  - "buildWorkflowGraph: converts SceneGraph + MetadataStore to WorkflowGraph (nodes + edges)"
  - "filterGraphByFocus: 1-hop neighbor subgraph filter for focus mode"
  - "generateMermaid: WorkflowGraph to Mermaid flowchart syntax"
  - "exportMermaid/exportSVG/exportPNG: clipboard and download export utilities"
  - "WorkflowGraph/WorkflowNode/WorkflowEdge types"
affects: [17-02-workflow-panel, 18-mcp-integration]

tech-stack:
  added: []
  patterns: [pure-function-graph-builder, mermaid-syntax-generation, recursive-plugindata-walk]

key-files:
  created:
    - packages/penboard/src/workflow/graph-builder.ts
    - packages/penboard/src/workflow/mermaid-generator.ts
    - packages/penboard/src/workflow/workflow-export.ts
    - packages/penboard/src/__tests__/graph-builder.test.ts
    - packages/penboard/src/__tests__/mermaid-generator.test.ts
  modified:
    - packages/penboard/src/index.ts

key-decisions:
  - "Separate escapeLabel (full HTML entity escaping) from escapeEdgeLabel (quote-only) for Mermaid syntax correctness"
  - "collectBoundEntities uses iterative stack instead of recursion for pluginData walk"

patterns-established:
  - "WorkflowGraph as pure data structure consumed by both UI (Plan 02) and MCP export"
  - "Three edge types: connection (-->), data-binding (-.->), entity-relation (---)"

requirements-completed: [WF-01, WF-02]

duration: 5min
completed: 2026-03-23
---

# Phase 17 Plan 01: Workflow Graph Builder + Mermaid Generator Summary

**Pure workflow logic layer: graph-builder extracts nodes/edges from SceneGraph+MetadataStore, mermaid-generator produces valid Mermaid flowchart syntax, export utilities handle clipboard/SVG/PNG**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-23T20:06:58Z
- **Completed:** 2026-03-23T20:12:54Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- buildWorkflowGraph converts SceneGraph pages + MetadataStore data into WorkflowGraph with screen/entity nodes and connection/binding/relation edges
- filterGraphByFocus provides 1-hop neighbor subgraph with connected entity inclusion for focus mode
- generateMermaid produces valid Mermaid flowchart LR syntax with screen/entity classDefs and three edge types
- Export utilities: clipboard (Mermaid text), SVG download, PNG rasterize at 2x scale
- 17 unit tests covering all graph-builder and mermaid-generator behaviors

## Task Commits

Each task was committed atomically:

1. **Task 1: graph-builder.ts + mermaid-generator.ts (TDD)** - `e682102` (test: RED) + `590a6d6` (feat: GREEN)
2. **Task 2: workflow-export.ts + index.ts re-exports** - `6ed806a` (feat)

## Files Created/Modified
- `packages/penboard/src/workflow/graph-builder.ts` - buildWorkflowGraph and filterGraphByFocus pure functions
- `packages/penboard/src/workflow/mermaid-generator.ts` - generateMermaid converting WorkflowGraph to Mermaid text
- `packages/penboard/src/workflow/workflow-export.ts` - exportMermaid, exportSVG, exportPNG browser utilities
- `packages/penboard/src/__tests__/graph-builder.test.ts` - 10 tests for graph builder and focus filter
- `packages/penboard/src/__tests__/mermaid-generator.test.ts` - 7 tests for mermaid syntax generation
- `packages/penboard/src/index.ts` - Added workflow re-exports

## Decisions Made
- Separate `escapeLabel` (full HTML entity escaping for node labels) from `escapeEdgeLabel` (quote-only escaping for edge labels) because `>` in `click -> push` is safe inside Mermaid's `|"..."|` edge label delimiters
- `collectBoundEntities` uses iterative stack-based walk instead of recursion for better performance on deep trees

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed edge label escaping for Mermaid arrow notation**
- **Found during:** Task 1 (GREEN phase)
- **Issue:** `escapeLabel` escaped `>` to `#gt;` in edge labels like `click -> push`, breaking expected Mermaid syntax
- **Fix:** Created separate `escapeEdgeLabel` that only escapes double quotes, since angle brackets are safe inside `|"..."|` delimiters
- **Files modified:** packages/penboard/src/workflow/mermaid-generator.ts
- **Verification:** All 17 tests pass
- **Committed in:** 590a6d6

**2. [Rule 1 - Bug] Adjusted empty metadata test for SceneGraph default page**
- **Found during:** Task 1 (GREEN phase)
- **Issue:** Test expected 0 nodes for empty metadata, but SceneGraph always creates a default "Page 1"
- **Fix:** Updated test to expect 1 screen node (the default page) with no edges
- **Files modified:** packages/penboard/src/__tests__/graph-builder.test.ts
- **Verification:** Test correctly validates graph-builder behavior with default SceneGraph state
- **Committed in:** 590a6d6

---

**Total deviations:** 2 auto-fixed (2 bugs)
**Impact on plan:** Both fixes necessary for correctness. No scope creep.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Workflow graph builder and mermaid generator are ready for Plan 02 (use-workflow composable + WorkflowPanel UI)
- WorkflowGraph type exported for MCP export tool in Phase 18

## Self-Check: PASSED

All 5 created files exist. All 3 commits (e682102, 590a6d6, 6ed806a) verified in git log.

---
*Phase: 17-workflow-visualization*
*Completed: 2026-03-23*
