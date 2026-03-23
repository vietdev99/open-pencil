---
gsd_state_version: 1.0
milestone: v2.0
milestone_name: Upstream Alignment
status: unknown
stopped_at: Completed 19-02-PLAN.md
last_updated: "2026-03-23T21:37:34.004Z"
progress:
  total_phases: 10
  completed_phases: 10
  total_plans: 28
  completed_plans: 28
---

# Project State: PenBoard

**Last Updated:** 2026-03-23
**Milestone:** v2.0 Upstream Alignment
**Overall Status:** EXECUTING

## Current Position

Phase: 19 (storyboard-ui-polish) — COMPLETE
Plan: 3 of 3

## Project Reference

See: .planning/PROJECT.md (updated 2026-03-23)

**Core value:** Visual design canvas + storyboard intelligence with data-driven design
**Current focus:** Phase 19 — storyboard-ui-polish

## Performance Metrics

**Velocity:**

- Total plans completed: 44 (v1.0: 16, v1.1: 28)
- Average duration: ~8 min (v1.1 baseline)
- Total execution time: ~8 hours (v1.0 + v1.1)

**By Phase (v1.1):**

| Phase | Plans | Total | Avg/Plan |
| ----- | ----- | ----- | -------- |
| Phase 05 | 3 | 22min | 7min |
| Phase 06 | 2 | 35min | 18min |
| Phase 07 | 4 | 23min | 6min |
| Phase 07.1 | 2 | 14min | 7min |
| Phase 09 | 2 | 14min | 7min |
| Phase 09.1 | 2 | 14min | 7min |

**By Phase (v2.0):**

| Phase | Plans | Total | Avg/Plan |
| ----- | ----- | ----- | -------- |
| Phase 10 | 4/4 | 42min | 11min |

*v2.0 metrics tracked from Phase 10 onward*
| Phase 11-context-annotations P01 | 8min | 2 tasks | 9 files |
| Phase 11-context-annotations P02 | 4min | 2 tasks | 4 files |
| Phase 12-screen-connections P01 | 7min | 2 tasks | 7 files |
| Phase 12-screen-connections P02 | 4min | 2 tasks | 5 files |
| Phase 12-screen-connections P03 | 6min | 2 tasks | 5 files |
| Phase 13-data-entities-erd P01 | 4min | 2 tasks | 4 files |
| Phase 13-data-entities-erd P02 | 6min | 2 tasks | 7 files |
| Phase 13-data-entities-erd P03 | 9min | 2 tasks | 9 files |
| Phase 14-data-binding P01 | 6min | 2 tasks | 5 files |
| Phase 14-data-binding P02 | 4min | 2 tasks | 3 files |
| Phase 14-data-binding P03 | 4min | 2 tasks | 3 files |
| Phase 15-component-arguments P01 | 6min | 2 tasks | 5 files |
| Phase 15-component-arguments P02 | 4min | 2 tasks | 3 files |
| Phase 15-component-arguments P03 | 8min | 2 tasks | 4 files |
| Phase 16-interactive-preview P01 | 10min | 2 tasks | 6 files |
| Phase 16-interactive-preview P02 | 9min | 2 tasks | 2 files |
| Phase 17-workflow-visualization P01 | 5min | 2 tasks | 6 files |
| Phase 17-workflow-visualization P02 | 6min | 2 tasks | 6 files |
| Phase 18-mcp-extensions P01 | 7min | 2 tasks | 4 files |
| Phase 18-mcp-extensions P02 | 10min | 2 tasks | 6 files |
| Phase 18-mcp-extensions P03 | 5min | 2 tasks | 7 files |
| Phase 19-storyboard-ui-polish P01 | 3min | 2 tasks | 2 files |
| Phase 19-storyboard-ui-polish P03 | 3min | 2 tasks | 6 files |
| Phase 19-storyboard-ui-polish P02 | 7min | 2 tasks | 6 files |

## Milestone History

- **v1.0 PenBoard MVP** -- Shipped 2026-03-17 (4 phases, 16 plans, 35 requirements)
- **v1.1 Data-Driven Design** -- Shipped 2026-03-21 (9+2 phases, 28 plans, 19 requirements)

## Accumulated Context

### Decisions

Decisions logged in PROJECT.md Key Decisions table.

- [v2.0] Tech stack transition: React 19 -> Vue 3, Electron -> Tauri 2, Zustand -> Vue reactive, Nitro -> Tauri commands
- [v2.0] SceneGraph extension: hybrid A+B confirmed -- pluginData for per-node (context, dataBinding), penboard.json sidecar for document-level (connections[], dataEntities[])
- [v2.0] File format: pluginData (Kiwi field 204) for per-node metadata + penboard.json sidecar in ZIP for document-level data (replaces "extend Kiwi binary codec" decision)
- [v2.0] MCP server: standalone sidecar binary via `bun build --compile` (not Nitro route)
- [v2.0] Preview: Tauri WebviewWindow + IPC (not Nitro server + window.open)
- [v2.0] Tauri app identifier: dev.penboard.app (not net.dannote.open-pencil)
- [v2.0] Tauri capabilities split: default.json (upstream) + penboard.json (extension permissions)
- [v2.0] Per-node metadata: pluginData composite key 'dev.penboard:penboard' stores JSON-serialized PenBoardNodeExtensions
- [v2.0] Document-level metadata: PenBoardMetadataStore class manages connections/entities with event system, backed by sidecarJson
- [v2.0] SceneGraph.sidecarJson: generic Map<string,unknown> for any package to store ZIP sidecar data
- [v2.0] .pb import: FlatNode uses loose property spread to preserve all v1.1 fields without explicit mapping
- [v2.0] MCP sidecar PoC: bun build --compile produces 110MB working binary (Phase 18 de-risked)
- [Phase 11-context-annotations]: Used generateText from ai SDK v6 for one-shot AI suggest instead of routing through chat flow
- [Phase 11-context-annotations]: Exported createModel from useAIChat for standalone AI model creation
- [Phase 11-context-annotations]: Added @penboard/penboard workspace dependency + tsconfig path alias for src/ imports
- [Phase 11-context-annotations]: Used ToolLoopAgent prepareCall instructions field to dynamically inject context into system prompt per chat call
- [Phase 11-context-annotations]: Context block appended to end of system prompt to preserve Anthropic cache hit for static prefix
- [Phase 12-screen-connections]: Aspect-ratio-normalized edge heuristic for findClosestEdge
- [Phase 12-screen-connections]: WeakMap<EditorStore, PenBoardMetadataStore> singleton for useConnections composable
- [Phase 12-screen-connections]: 60% edge spread zone + max(40, 40%) control point offset for bezier curvature
- [Phase 12-screen-connections]: ConnectionSection after LayoutSection before AppearanceSection, not shown in multi-select
- [Phase 12-screen-connections]: Inline select dropdowns for trigger/transition editing instead of context menus
- [Phase 12-screen-connections]: Connection overlays rendered after drawFlashes, before drawSnapGuides in pipeline
- [Phase 12-screen-connections]: Pan/zoom detection via previous-frame comparison for badge skip
- [Phase 12-screen-connections]: BFS flow trace from clicked arrow through all reachable pages
- [Phase 13-data-entities-erd]: Field/row CRUD mutates entity in-place (push/splice), removeField cascades row value cleanup, removeEntity cascades relation field cleanup
- [Phase 13-data-entities-erd]: DataPanel follows VariablesDialog pattern: DialogRoot+TabsRoot, click-to-edit inline cells, PopoverRoot field editor, showDataPanel in editor store
- [Phase 13-data-entities-erd]: ERD rendering uses Canvas2D text cache with premultiplied alpha for CanvasKit image blitting
- [Phase 13-data-entities-erd]: Page type stored in sidecar metadata pageTypes map, ERD pipeline bypasses normal scene rendering entirely
- [Phase 14-data-binding]: Store override map on SkiaRenderer._dataBindingOverrides instead of changing renderText signature
- [Phase 14-data-binding]: Skip textPicture cache for overridden text nodes, disable scene picture caching when bindings active
- [Phase 15-component-arguments]: Stroke color binding uses strokes[0].color directly (v2.0 Stroke has no nested fills)
- [Phase 15-component-arguments]: Override maps split into textOverrides (reuses renderer text path) and propertyOverrides (general SceneNode overrides)
- [Phase 15-component-arguments]: Argument sections placed after component actions, before PositionSection in DesignPanel
- [Phase 15-component-arguments]: Fill overrides applied via effectiveFills pattern in renderShapeUncached to avoid per-frame node cloning
- [Phase 15-component-arguments]: Argument text overrides merged into dataBindingOverrides map (argument wins) reusing existing renderer text path
- [Phase 16-interactive-preview]: ResolvedNode as v1.1-compatible intermediate shape for near-1:1 HTML generator port from v1.1
- [Phase 16-interactive-preview]: Skip icon font resolution in v2.0 preview (no lookupIconByName upstream), render as placeholder divs
- [Phase 16-interactive-preview]: CSP tightened: removed connect-src self since v2.0 uses Tauri IPC not SSE
- [Phase 16-interactive-preview]: Temp file + convertFileSrc for WebviewWindow (no data URI cargo feature, no navigate/eval API)
- [Phase 16-interactive-preview]: Fixed 'preview' label for WebviewWindow matching Tauri capabilities exact-match
- [Phase 16-interactive-preview]: Close-reopen hot reload pattern (Tauri 2 WebviewWindow lacks navigate method)
- [Phase 17-workflow-visualization]: Separate escapeLabel/escapeEdgeLabel for Mermaid — angle brackets safe inside |"..."| edge delimiters
- [Phase 17-workflow-visualization]: Mermaid dark theme + securityLevel loose for click-to-navigate on SVG nodes
- [Phase 17-workflow-visualization]: WorkflowPanel uses SplitterGroup resize (not internal drag handle) for consistent splitter UX
- [Phase 17-workflow-visualization]: Conditional vertical SplitterGroup wrapping center panel based on showWorkflowPanel state
- [Phase 18-mcp-extensions]: SVG workflow export returns mermaid text with note instead of server-side DOM rendering
- [Phase 18-mcp-extensions]: PenBoard tools registered before workspace tools in MCP session creation order
- [Phase 18-mcp-extensions]: Workspace tools use node:fs/promises for server-side filesystem ops, workspace path resolved via browser RPC
- [Phase 18-mcp-extensions]: FlowTab uses Tauri fs plugin for reading .penboard/flows/, resolves workspace path via documentFilePath + metadata store
- [Phase 18-mcp-extensions]: sendToBrowser exposed from startServer return for stdio entry reuse, all logging to stderr in stdio mode
- [Phase 18-mcp-extensions]: Tauri externalBin at binaries/penboard-mcp matching existing capabilities sidecar entry
- [Phase 19-storyboard-ui-polish]: Context menu actions (Connect to, Bind data) switch activeTab to design since ConnectionSection/DataBindingSection use local modal refs
- [Phase 19-storyboard-ui-polish]: Browser-side MCP tests verify __PENBOARD_SET_TRANSPORT__ and __PENBOARD_STORE__ (no sidecar in Playwright)
- [Phase 19-storyboard-ui-polish]: penboard-extensions Playwright project with testMatch pattern for selective PenBoard E2E execution
- [Phase 19-storyboard-ui-polish]: Shared penboard-helpers.ts with initEditor, penboardStore, addPage, switchPropertiesTab, drawFrameAndSelect for PenBoard E2E tests

### Pending Todos

- Preview rendering fidelity for complex/nested layouts (deferred from Phase 7)

### Blockers/Concerns

- @open-pencil/core SceneGraph public API: RESOLVED -- spike confirmed hybrid pluginData + sidecar JSON approach
- Upstream component/instance model may conflict with PenBoard's 5-type argument system -- study before Phase 15
- `bun build --compile` for MCP sidecar: RESOLVED -- PoC confirms 110MB binary, responds to JSON-RPC correctly

## Session Continuity

Last session: 2026-03-23T21:31:25.546Z
Stopped at: Completed 19-02-PLAN.md
Resume: Phase 18 complete. All MCP extension plans done. PenBoard tools, workspace tools, and standalone sidecar binary with dual stdio+HTTP transport.
