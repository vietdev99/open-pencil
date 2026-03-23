---
phase: 12
slug: screen-connections
status: decided
created: 2026-03-23
requirements: [CONN-01, CONN-02, CONN-03, CONN-04]
---

# Phase 12 — Screen Connections: Implementation Decisions

> Port v1.1 Screen Connections behavior exactly, adapted for Vue 3 + @open-pencil/core architecture.
> v1.1 source: `.planning/milestones/v1.0-phases/02-storyboard-data/02-CONTEXT.md` Section B + `.planning/milestones/v1.0-phases/03-shared-components-design-tokens/03-CONTEXT.md` Section C

---

## Overarching Decision: Port v1.1

**All UX, behavior, and interaction patterns follow v1.1 PenBoard exactly.** V1.1 connections are already working and tested. The task is a framework translation (React → Vue, Zustand → EditorStore, SkiaEngine → SkiaRenderer), NOT a redesign.

Researcher and planner MUST read v1.1 reference files to understand exact behavior before planning.

---

## Prior Decisions (from Phase 10)

These are locked — do NOT re-ask:

- **Storage**: `PenBoardMetadataStore` with `connections: ScreenConnection[]` — already implemented in `packages/penboard/src/metadata-store.ts`
- **Types**: `ScreenConnection` already defined in `packages/penboard/src/types/connection.ts` (sourceElementId, sourcePageId, targetPageId, targetFrameId?, label?, triggerEvent, transitionType)
- **CRUD methods**: `addConnection`, `updateConnection`, `removeConnection` — already in metadata-store
- **Events**: `connection:created/updated/deleted` — already in event system
- **Sidecar JSON**: connections stored in `penboard.json` within ZIP archive
- **Framework**: Vue 3 + Reka UI + Tailwind design tokens

---

## A. Connection CRUD UX (CONN-01)

**Port from v1.1 Phase 2 Section B.** Key behaviors:

- **Property panel section**: "Connections" section in property panel, placed after Layout section
- **Target picker**: Dropdown list of all pages in document (excluding current page). v1.1 Phase 3 redesigned this to **tab-based picker** instead of dropdown for better scalability with many pages
- **Source scope**: Any element can be connection source (sourceElementId = any node). Connection section shows on ALL node types when selected
- **Connection list**: Each row shows target page name + trigger event + context menu (edit/delete)
- **Add button**: "+ Add Connection" button at bottom of section
- **Edit flow**: Inline editing of trigger (click/hover/submit) and transition (push/modal/replace) via dropdowns
- **Delete**: Context menu or delete button per connection row, with cascade cleanup
- **Quick navigate**: Click connection row → navigate to target page (clear selection, switch page, select target frame if specified)
- **Navigate button on instances**: Each bound component/element has a button to quickly open navigate modal

### v1.1 Reference Files (in PenBoard-v1-backup)

- `src/components/panels/property-panel.tsx` — Connection section integration
- `src/components/panels/connection-section.tsx` — Connection section UI (196 lines)
- `src/components/panels/navigate-panel.tsx` — Navigate tab (226 lines)
- `src/types/pen.ts` — PenConnection type (lines ~110-130)

---

## B. Canvas Badge Overlay (CONN-02)

**Port from v1.1 Phase 2.** Key behaviors:

- **Position**: Top-right corner of connected frames
- **Content**: Small blue dot indicator (connection badge color: #3b82f6)
- **Click action**: Opens navigate modal (CONN-04)
- **Zoom behavior**: Fixed screen-space size, always readable regardless of zoom level (inverse zoom scaling)
- **Rendering**: Canvas overlay layer (not DOM elements), drawn after main render pass
- **Skip during pan/zoom**: Don't render badges during active pan/zoom for performance

### v1.1 Reference Files

- `src/canvas/skia/skia-overlays.ts` — `drawConnectionBadge()` function
- `src/canvas/skia/skia-engine.ts` — Badge rendering in overlay phase

---

## C. Highlight Mode (CONN-03)

**Port from v1.1 Phase 3 Section C.** Key behaviors:

- **Activation**: Toolbar toggle button + keyboard shortcut
- **Focus + dim**: Select element → show flow arrows (incoming and outgoing connections). Unrelated frames/views **dim/fade out**
- **Navigation arrows**: Directional bezier arrows drawn between connected frames on canvas
- **Arrow edge selection**: Closest-edge heuristic using aspect-ratio-normalized distance
- **Anchor offset spreading**: Multiple connections from same edge get offset to avoid overlap
- **Cross-page arrows**: Off-screen indicator pills with page names for connections going to other pages
- **BFS flow tracing**: Click connection line → BFS traces full flow path with animated dashed lines
- **Hit area**: Sampled bezier points (25 per curve) for click/hover detection
- **Exit**: Toggle button again, or press Escape, or click empty canvas
- **ERD page exclusion**: Connection overlays not shown on ERD pages

### v1.1 Reference Files

- `src/canvas/skia/skia-engine.ts` — Connection render loop (lines 1286-1523), highlight mode
- `src/canvas/skia/skia-overlays.ts` — `drawStoryboardArrow()`, `drawConnectionArrow()`, `drawOffScreenIndicator()`, `computeConnectionWaypoints()`
- `src/canvas/skia/skia-canvas.tsx` — Highlight mode toggle, BFS flow traversal, hover handling
- `src/stores/canvas-store.ts` — `showConnections`, `hoveredConnectionId`, `highlightedFlow` state
- `src/canvas/canvas-constants.ts` — CONNECTION_BADGE_COLOR (#3b82f6)

---

## D. Navigate Modal (CONN-04)

**Port from v1.1 Phase 3 Section C.** Key behaviors:

- **Trigger**: Click connection badge on canvas, or button in connection section, or navigate button on instances
- **Redesigned as tab-based**: v1.1 Phase 3 redesigned from dropdown to **tab/list picker** for better scalability with many pages/frames
- **Content**: Lists all connections from/to current page, grouped by direction (outgoing/incoming)
- **Each row**: Source element name → Target page name, with trigger type
- **Click-to-jump**: Clicking a connection navigates to the target page (clear selection, exit frames, switch page, select target frame)
- **Modal style**: Reka UI DialogRoot/DialogPortal pattern (upstream convention)

### v1.1 Reference Files

- `src/components/panels/navigate-panel.tsx` — Navigate tab with connection listing (226 lines)
- `src/components/panels/navigate-modal.tsx` — Page/frame picker dialog (134 lines)
- `src/components/panels/connection-section.tsx` — Quick navigate logic

---

## Code Context

### Infrastructure Already Built (Phase 10)

| Component | File | Status |
|-----------|------|--------|
| ScreenConnection type | `packages/penboard/src/types/connection.ts` | Complete |
| MetadataStore CRUD | `packages/penboard/src/metadata-store.ts` | Complete |
| Event system | `packages/penboard/src/metadata-store.ts` | Complete |
| Sidecar JSON save/load | `packages/core/src/kiwi/fig-file.ts` + `fig-export.ts` | Complete |

### Files to Create (Phase 12)

| Purpose | Expected path |
|---------|---------------|
| Connection property section | `src/components/properties/ConnectionSection.vue` |
| Navigate modal (connection list) | `src/components/ConnectionNavigateModal.vue` |
| Target picker modal | `src/components/ConnectionTargetPicker.vue` |
| Canvas badge + arrow overlay | `packages/core/src/renderer/connection-overlays.ts` |
| Connection math utilities | `packages/core/src/renderer/connection-math.ts` |
| Connection composable | `src/composables/use-connections.ts` |

### v1.1 Reference Code (in PenBoard-v1-backup)

**CRITICAL: Researcher MUST read these files to understand exact v1.1 behavior before planning:**

| Feature | v1.1 File |
|---------|-----------|
| Connection types | `src/types/pen.ts` (PenConnection) |
| Connection section UI | `src/components/panels/connection-section.tsx` (196 lines) |
| Navigate panel | `src/components/panels/navigate-panel.tsx` (226 lines) |
| Navigate modal | `src/components/panels/navigate-modal.tsx` (134 lines) |
| Canvas badge overlay | `src/canvas/skia/skia-overlays.ts` |
| Connection render loop | `src/canvas/skia/skia-engine.ts` (lines 1286-1523) |
| Canvas event handling | `src/canvas/skia/skia-canvas.tsx` |
| Document store connections | `src/stores/document-store.ts` |
| Canvas store (highlight state) | `src/stores/canvas-store.ts` |
| Canvas constants | `src/canvas/canvas-constants.ts` |

### Upstream Patterns (current PenBoard v2)

| Pattern | File |
|---------|------|
| Property section convention | `src/components/properties/AppearanceSection.vue` |
| Canvas overlay rendering | `packages/core/src/renderer/overlays.ts` |
| AI overlay (badge reference) | `packages/core/src/renderer/ai-overlays.ts` |
| Dialog/modal pattern | `src/components/VariablesDialog.vue` |
| EditorStore | `src/stores/editor.ts` |
| SkiaRenderer | `packages/core/src/renderer/renderer.ts` |

---

## Deferred Ideas

None — Phase 12 is a direct port from v1.1. All features are well-defined.

---

*Created: 2026-03-23 — Port v1.1 Phase 2 Section B + Phase 3 Section C decisions exactly*
