---
phase: 12
slug: screen-connections
status: decided
created: 2026-03-23
requirements: [CONN-01, CONN-02, CONN-03, CONN-04]
---

# Phase 12 — Screen Connections: Implementation Decisions

> Port v1.1 Screen Connections behavior exactly, adapted for Vue 3 + @open-pencil/core architecture.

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

**Port from v1.1.** Key behaviors:

- **Property panel section**: "Connections" section, placed after Layout section, before Fill section
- **Target picker**: Dropdown list of all pages in document (excluding current page)
- **Source scope**: Any element can be connection source (sourceElementId = any node in frame). Connection section shows on ALL node types when selected
- **Connection list**: Each row shows target page name + trigger event + context menu (edit/delete)
- **Add button**: "+ Add Connection" button at bottom of section
- **Edit flow**: Inline editing of trigger (click/hover/submit) and transition (push/modal/replace) via dropdowns
- **Delete**: Context menu or delete button per connection row, with cascade cleanup

### v1.1 Reference Files (in PenBoard-v1-backup)

- `src/components/panels/property-panel.tsx` — connection section integration
- `src/types/pen.ts` — PenConnection type (lines ~110-130)

---

## B. Canvas Badge Overlay (CONN-02)

**Port from v1.1.** Key behaviors:

- **Position**: Top-right corner of connected frames
- **Content**: Arrow icon + connection count (e.g. "→ 3")
- **Click action**: Opens navigate modal (CONN-04)
- **Zoom behavior**: Fixed screen-space size, always readable regardless of zoom level
- **Rendering**: Canvas overlay layer (not DOM elements), drawn after main render pass

### v1.1 Reference Files

- `src/canvas/skia/skia-renderer.ts` — badge overlay rendering
- `src/canvas/skia/skia-overlays.ts` — overlay drawing utilities

---

## C. Highlight Mode (CONN-03)

**Port from v1.1.** Key behaviors:

- **Activation**: Toolbar toggle button or keyboard shortcut
- **Dim effect**: Non-connected elements rendered at reduced opacity
- **Navigation arrows**: Directional arrows drawn between connected frames on canvas
- **Focus**: Only connections from/to currently selected frame are highlighted
- **Exit**: Toggle button again, or press Escape, or click empty canvas

### v1.1 Reference Files

- `src/canvas/skia/skia-renderer.ts` — highlight mode rendering
- `src/canvas/skia/skia-canvas.tsx` — highlight mode toggle handling

---

## D. Navigate Modal (CONN-04)

**Port from v1.1.** Key behaviors:

- **Trigger**: Click connection badge on canvas, or button in connection section
- **Content**: Lists all connections from/to current page, grouped by direction (outgoing/incoming)
- **Each row**: Source element name → Target page name, with trigger type
- **Click-to-jump**: Clicking a connection navigates to the target page
- **Modal style**: Reka UI DialogRoot/DialogPortal pattern (upstream convention)

### v1.1 Reference Files

- `src/components/shared/` — navigate modal component (if exists)
- `src/components/panels/` — connection-related panel components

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
| Navigate modal | `src/components/ConnectionNavigateModal.vue` |
| Canvas badge overlay | `packages/core/src/renderer/connection-overlays.ts` |
| Highlight mode logic | `packages/core/src/renderer/connection-overlays.ts` or extend `renderer.ts` |
| Connection composable | `src/composables/use-connections.ts` |

### v1.1 Reference Code (in PenBoard-v1-backup)

**CRITICAL: Researcher MUST read these files to understand exact v1.1 behavior before planning:**

| Feature | v1.1 File (PenBoard-v1-backup/) |
|---------|-------------------------------|
| Connection types | `src/types/pen.ts` (PenConnection) |
| Property panel connection section | `src/components/panels/property-panel.tsx` |
| Canvas badge overlay | `src/canvas/skia/skia-renderer.ts` |
| Canvas overlays | `src/canvas/skia/skia-overlays.ts` |
| Highlight mode rendering | `src/canvas/skia/skia-renderer.ts` |
| Canvas event handling | `src/canvas/skia/skia-canvas.tsx` |
| Document store connections | `src/stores/document-store.ts` |
| Canvas store (highlight state) | `src/stores/canvas-store.ts` |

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

*Created: 2026-03-23 — Port v1.1 Phase 2 Section B + Phase 3 Section C decisions*
*v1.1 source: `.planning/milestones/v1.0-phases/02-storyboard-data/02-CONTEXT.md` Section B*
