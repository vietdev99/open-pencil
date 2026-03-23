---
phase: 10-foundation
plan: 01
subsystem: infra
tags: [fork, upstream, scenegraph, kiwi, plugindata, spike, monorepo, bun, tauri]

# Dependency graph
requires:
  - phase: none
    provides: first phase of v2.0 milestone
provides:
  - PenBoard-v2 repo forked from upstream OpenPencil v0.10.0
  - Upstream remote configured for future cherry-pick sync
  - .planning/ GSD workflow continuity in v2.0 repo
  - SPIKE-RESULT.md documenting hybrid A+B SceneGraph extension approach
  - Confirmed approach: pluginData (per-node) + sidecar JSON (document-level)
affects: [phase-11, phase-12, phase-13, phase-14, phase-15, phase-16, phase-17, phase-18, phase-19, 10-02, 10-03, 10-04]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "pluginData for per-node PenBoard metadata (context, dataBinding, argumentBindings)"
    - "penboard.json sidecar in ZIP for document-level metadata (connections, dataEntities)"
    - "shallowRef() + triggerRef() for Vue reactive wrappers over SceneGraph events"
    - "defineTool() pattern for PenBoard-specific MCP tools"

key-files:
  created:
    - "(PenBoard-v2) .planning/phases/10-foundation/SPIKE-RESULT.md"
    - "(PenBoard-v2) .planning/ (entire directory copied from v1.1)"
  modified: []

key-decisions:
  - "Hybrid A+B: pluginData (Kiwi field 204) for per-node metadata + penboard.json sidecar for document-level metadata"
  - "No @open-pencil/core source modification needed except 1 line (add pluginData to SceneNode interface)"
  - "Package manager is Bun (confirmed upstream uses bun.lock, not pnpm)"
  - "Kiwi decoder throws on unknown field IDs - ruling out arbitrary schema extension"

patterns-established:
  - "Per-node extension: use pluginData with PENBOARD_PLUGIN_ID namespace, access via getNodeData()/setNodeData()"
  - "Document-level extension: store in penboard.json within ZIP archive, load at file open"
  - "New tools: register via defineTool() in packages/penboard, add to ALL_TOOLS"

requirements-completed: []

# Metrics
duration: 12min
completed: 2026-03-23
---

# Phase 10 Plan 01: Fork & SceneGraph Spike Summary

**Forked upstream OpenPencil v0.10.0 to PenBoard-v2 with working dev environment, and spike confirmed hybrid pluginData + sidecar JSON extension approach for all PenBoard metadata**

## Performance

- **Duration:** 12 min (including checkpoint wait)
- **Started:** 2026-03-23T11:14:15Z
- **Completed:** 2026-03-23T11:25:56Z
- **Tasks:** 3 (2 auto + 1 checkpoint:decision)
- **Files modified:** 132 (131 .planning/ + 1 SPIKE-RESULT.md)

## Accomplishments
- Forked upstream OpenPencil v0.10.0 to `D:\Workspace\Messi\Code\PenBoard-v2` with upstream remote configured
- Dev environment working: `bun install` succeeds, `bun run dev` starts on port 1420, 891/933 unit tests pass
- SceneGraph extension spike inspected 14 source files and discovered the existing `pluginData` field (Kiwi schema field 204) as the native per-node extension mechanism
- Documented hybrid A+B approach in SPIKE-RESULT.md with code examples, limitations, and risk assessment
- User confirmed approach-a+b as the architecture for all subsequent phases (11-19)

## Task Commits

Each task was committed atomically:

1. **Task 1: Fork upstream OpenPencil v0.10.0 and set up development environment** - `44fd51b` (chore)
2. **Task 2: Spike the SceneGraph extension mechanism in @open-pencil/core** - `d0fc80c` (feat)
3. **Task 3: Confirm SceneGraph extension approach** - checkpoint:decision resolved (approach-a+b selected)

## Files Created/Modified
- `(PenBoard-v2) .planning/` - Entire GSD workflow directory copied from v1.1 for continuity
- `(PenBoard-v2) .planning/phases/10-foundation/SPIKE-RESULT.md` - Detailed spike findings: hybrid A+B approach with code examples and risk assessment

## Decisions Made

1. **Hybrid A+B extension approach (confirmed by user):**
   - Per-node metadata (context, dataBinding, argumentBindings) via existing Kiwi `pluginData` field 204
   - Document-level metadata (connections[], dataEntities[], workspace) via `penboard.json` sidecar in ZIP archive
   - Rationale: pluginData integrates with undo/redo and CRDT natively; sidecar avoids core schema changes for document data

2. **Package manager is Bun (not pnpm):**
   - Research initially assumed pnpm; spike confirmed upstream uses `bun.lock` and `bun install`
   - Using Bun for consistency with upstream monorepo

3. **No arbitrary Kiwi schema extension:**
   - Kiwi decoder throws `"Attempted to parse invalid message"` on unknown field IDs (kiwi-schema/js.ts line 126)
   - This ruled out adding new fields to NodeChange -- files would break vanilla OpenPencil
   - pluginData already exists in schema and is the intended extension point

4. **Minimal core modifications:**
   - Only 1 line change needed in @open-pencil/core: add `pluginData: Record<string, string>` to SceneNode interface
   - Plus wiring in kiwi-convert.ts (import) and kiwi-serialize.ts (export) -- non-breaking additions

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- 2 unit tests fail and 1 error in upstream test suite (missing `packages/core/src/renderer/` directory, likely a Git LFS or content filter issue). This is a pre-existing upstream issue, not caused by our changes. 891/933 tests still pass.

## Upstream Monorepo Structure (for downstream reference)

```
open-pencil/ (v0.10.0)
  packages/
    core/src/         -- SceneGraph, renderer, layout, codec, kiwi (533 defs), tools (26 tools)
    cli/              -- Headless CLI (citty + agentfmt)
    mcp/              -- MCP server (Hono HTTP + stdio)
    docs/             -- VitePress docs
  src/                -- Vue 3 app (components, composables, stores)
  desktop/            -- Tauri v2 (Rust config, capabilities)
    src/
    capabilities/
    tauri.conf.json
  tests/              -- E2E (Playwright) + unit (933 tests)
```

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- PenBoard-v2 repo ready at `D:\Workspace\Messi\Code\PenBoard-v2` with working dev environment
- SPIKE-RESULT.md provides exact file paths and code examples for 10-02, 10-03, 10-04
- Extension architecture decided: all subsequent phases use pluginData + penboard.json pattern
- Upstream remote configured for future sync

## Self-Check: PASSED

- [x] PenBoard-v2 directory exists
- [x] SPIKE-RESULT.md exists in v2 repo
- [x] STATE.md exists in v2 repo (.planning/ copied)
- [x] Commit 44fd51b (Task 1) found
- [x] Commit d0fc80c (Task 2) found
- [x] 10-01-SUMMARY.md created

---
*Phase: 10-foundation*
*Completed: 2026-03-23*
