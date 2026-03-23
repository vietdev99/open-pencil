# Phase 12: Screen Connections - Research

**Researched:** 2026-03-23
**Domain:** Canvas overlay rendering, property panel UI, Vue 3 composables, CanvasKit/Skia overlays
**Confidence:** HIGH

## Summary

Phase 12 ports the v1.1 Screen Connections feature to the v2 architecture (Vue 3 + @penboard/core + Reka UI). The v1.1 implementation is fully working and well-structured across ~6 files. The v2 infrastructure (types, CRUD store, events, sidecar persistence) was already built in Phase 10. This phase adds the UI and canvas rendering layers.

The port involves four workstreams: (A) a property panel section for connection CRUD, (B) canvas badge overlays on connected frames, (C) highlight mode with dim/arrow rendering, and (D) a navigate modal dialog. All four map cleanly to v2 patterns that already exist (property sections, SkiaRenderer overlays, Reka UI dialogs, editor store state).

**Primary recommendation:** Port v1.1 code file-by-file, translating React/Zustand patterns to Vue 3/EditorStore equivalents. The rendering code (CanvasKit/Skia) ports nearly verbatim since @penboard/core uses the same CanvasKit WASM engine.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **Storage**: `PenBoardMetadataStore` with `connections: ScreenConnection[]` -- already implemented in `packages/penboard/src/metadata-store.ts`
- **Types**: `ScreenConnection` already defined in `packages/penboard/src/types/connection.ts` (sourceElementId, sourcePageId, targetPageId, targetFrameId?, label?, triggerEvent, transitionType)
- **CRUD methods**: `addConnection`, `updateConnection`, `removeConnection` -- already in metadata-store
- **Events**: `connection:created/updated/deleted` -- already in event system
- **Sidecar JSON**: connections stored in `penboard.json` within ZIP archive
- **Framework**: Vue 3 + Reka UI + Tailwind design tokens
- **Port v1.1 behavior exactly**: All UX, behavior, and interaction patterns follow v1.1 PenBoard. No redesign.

### Claude's Discretion
None specified -- all features are direct ports with known behavior.

### Deferred Ideas (OUT OF SCOPE)
None -- Phase 12 is a direct port from v1.1.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| CONN-01 | User can create/edit/delete connections between frames via property panel | v1.1 `connection-section.tsx` + `navigate-panel.tsx` port to Vue SFC; uses existing `PenBoardMetadataStore` CRUD |
| CONN-02 | Canvas displays connection badges on connected frames | v1.1 `skia-overlays.ts::drawConnectionBadge` port to `connection-overlays.ts` in @penboard/core |
| CONN-03 | Connection highlight mode dims non-connected elements and shows navigation indicators | v1.1 `skia-engine.ts` render loop connection section + `drawStoryboardArrow` + `drawDimOverlay` port; EditorStore state for `showConnections`/`highlightedFlow` |
| CONN-04 | Navigate modal displays all connections from/to current page | v1.1 `navigate-modal.tsx` port to Reka UI DialogRoot/DialogPortal pattern |
</phase_requirements>

## Standard Stack

### Core (Already in Project)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Vue 3 | 3.x | Component framework | Project standard (v2 upstream) |
| Reka UI | latest | Headless UI primitives (Dialog, Select, Tabs) | Project standard for modals/selects |
| @penboard/core | workspace | SkiaRenderer, SceneGraph, CanvasKit overlay drawing | Core rendering engine |
| @penboard/penboard | workspace | PenBoardMetadataStore, ScreenConnection types | Phase 10 infrastructure |
| canvaskit-wasm | latest | GPU-accelerated WASM canvas (Skia) | Project standard renderer |
| lucide-vue-next | latest | Icons (ArrowUpRight, Plus, Trash2, Link2Off, etc.) | Project standard iconography |
| nanoid | latest | Connection ID generation | Already used in metadata-store |
| Tailwind CSS v4 | latest | Styling with design tokens | Project standard |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| unplugin-icons | latest | Auto-import Lucide icons as Vue components | Already configured in project |

### Alternatives Considered
None -- this is a direct port, all libraries are already established.

## Architecture Patterns

### v1.1 to v2 Translation Map

| v1.1 (React) | v2 (Vue) | Notes |
|---------------|----------|-------|
| `useDocumentStore` (Zustand) | `PenBoardMetadataStore` class | Already built in Phase 10 |
| `useCanvasStore` (Zustand) | `EditorStore` reactive state | Add `showConnections`, `highlightedFlow`, `hoveredConnectionId` |
| React component + useState | Vue SFC `<script setup>` + ref/computed | Standard Vue pattern |
| shadcn/ui Select | Reka UI SelectRoot/SelectContent/SelectItem | Project standard |
| shadcn/ui Button | Tailwind-styled buttons | Match existing property section patterns |
| Property panel section embedding | `DesignPanel.vue` imports `ConnectionSection.vue` | Place after LayoutSection, before FillSection |
| `skia-overlays.ts` drawing functions | `packages/core/src/renderer/connection-overlays.ts` | New file, follows ai-overlays.ts pattern |
| `SkiaEngine` render loop | `SkiaRenderer.render()` + `drawFlashes()` extension point | Add `drawConnectionOverlays()` after `drawFlashes()` |

### Recommended File Structure
```
packages/
  core/src/renderer/
    connection-overlays.ts     # drawConnectionBadge, drawStoryboardArrow, drawConnectionArrow, drawDimOverlay
  penboard/src/
    metadata-store.ts          # Already exists - connection CRUD
    types/connection.ts         # Already exists - ScreenConnection type
src/
  components/
    properties/
      ConnectionSection.vue    # Connection list + inline editing (CONN-01)
    ConnectionNavigateModal.vue # Page/frame picker dialog (CONN-04)
  composables/
    use-connections.ts         # Composable bridging MetadataStore <-> EditorStore reactivity
```

### Pattern 1: Connection Overlay Rendering (CONN-02, CONN-03)

**What:** Add connection overlay drawing to the SkiaRenderer pipeline, following the existing ai-overlays.ts pattern.

**When to use:** Every render frame when connections exist and showConnections is true.

**Key insight from v1.1:** The connection rendering in v1.1's `skia-engine.ts` (lines 1286-1523) is the most complex part. It handles:
1. Same-page arrows: cubic bezier curves between source/target elements
2. Cross-page arrows: off-screen indicator pills with page names
3. Anchor offset spreading: multiple connections from same edge get offset to avoid overlap
4. Hit area computation: sampled bezier points for click/hover detection
5. Flow highlighting: BFS traversal to trace full flow paths with animated dashes
6. Dim overlay: non-highlighted elements get reduced opacity

**v2 approach:** Create `connection-overlays.ts` in @penboard/core with pure drawing functions. The render loop integration goes in `SkiaRenderer.render()` after the flashes phase. The overlay data (connections list, highlight state) passes through the `RenderOverlays` interface.

```typescript
// packages/core/src/renderer/connection-overlays.ts
import type { SkiaRenderer } from './renderer'
import type { SceneGraph } from '../scene-graph'
import type { Canvas } from 'canvaskit-wasm'

export interface ConnectionOverlayData {
  connections: Array<{
    id: string
    sourceElementId: string
    sourcePageId: string
    targetPageId: string
    targetFrameId?: string
    label?: string
  }>
  activePageId: string
  showConnections: boolean
  hoveredConnectionId?: string | null
  highlightedFlow?: { nodeIds: string[]; connectionIds: string[] } | null
  pages: Array<{ id: string; name: string; childIds: string[] }>
}

export function drawConnectionOverlays(
  r: SkiaRenderer,
  canvas: Canvas,
  graph: SceneGraph,
  data: ConnectionOverlayData
): ConnectionHitArea[] {
  // Port from v1.1 skia-engine.ts lines 1286-1523
  // Returns hit areas for click/hover detection
}
```

### Pattern 2: Property Panel Section (CONN-01)

**What:** Vue SFC connection section following existing property section conventions.

**Port from:** `PenBoard-v1-backup/src/components/panels/connection-section.tsx` and `navigate-panel.tsx`

**v2 conventions (from AppearanceSection.vue):**
- Uses `<script setup lang="ts">`
- Uses `useNodeProps()` or `useMultiProps()` composables for node access
- Uses `useEditorStore()` for store access
- Sections separated by `border-b border-border`
- Text uses `text-[11px]` for labels, `text-xs` for content

```vue
<!-- src/components/properties/ConnectionSection.vue -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useEditorStore } from '@/stores/editor'
import { usePenBoardMetadata } from '@/composables/use-connections'

const store = useEditorStore()
const { connections, addConnection, removeConnection, updateConnection } = usePenBoardMetadata()

const selectedNodeId = computed(() => {
  const nodes = store.selectedNodes.value
  return nodes.length === 1 ? nodes[0].id : null
})

const nodeConnections = computed(() => {
  const id = selectedNodeId.value
  if (!id) return []
  return connections.value.filter(c => c.sourceElementId === id)
})
</script>
```

### Pattern 3: Navigate Modal Dialog (CONN-04)

**What:** Reka UI dialog for selecting target page/frame when adding a connection.

**Port from:** `PenBoard-v1-backup/src/components/panels/navigate-modal.tsx`

**v2 conventions (from VariablesDialog.vue):**
- Uses `DialogRoot`, `DialogPortal`, `DialogOverlay`, `DialogContent`, `DialogTitle`, `DialogClose` from `reka-ui`
- Model binding: `defineModel<boolean>('open')`
- Width ~480px, max-height ~400px
- Two-column layout: page tabs (sidebar) + frame list (content)

```vue
<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-black/40" />
      <DialogContent class="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2
                            w-[480px] max-h-[400px] bg-card border border-border rounded-lg shadow-xl">
        <!-- Header, Search, Two-column page/frame picker -->
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
```

### Pattern 4: EditorStore State Extension

**What:** Add connection-related reactive state to EditorStore for UI reactivity.

**v1.1 state (from canvas-store.ts):**
```typescript
showConnections: boolean          // Toggle visibility of connection overlays
hoveredConnectionId: string | null // Currently hovered connection for highlight
highlightedFlow: {                 // BFS-traced flow path
  nodeIds: string[]
  connectionIds: string[]
} | null
```

**v2 approach:** Add these to `EditorStore.state` reactive object:
```typescript
const state = shallowReactive({
  // ... existing fields ...
  showConnections: true,
  hoveredConnectionId: null as string | null,
  highlightedFlow: null as { nodeIds: string[]; connectionIds: string[] } | null,
})
```

### Anti-Patterns to Avoid

- **Don't store connections in SceneGraph nodes:** Connections are document-level metadata in the PenBoardMetadataStore sidecar JSON, NOT per-node data. Never add a `connections` field to SceneNode.
- **Don't create CanvasKit objects per frame:** The v1.1 code extensively caches Paint/Path/PathEffect objects to avoid WASM heap fragmentation. The v2 port MUST replicate this caching pattern. Creating and deleting CanvasKit objects every render frame causes "table index out of bounds" WASM crashes.
- **Don't use DOM overlays for badges:** Connection badges and arrows are rendered on the CanvasKit surface, not as DOM elements. This ensures consistent coordinate transforms with the canvas viewport.
- **Don't render connections during pan/zoom:** v1.1 skips connection rendering when `isPanning` is true for performance. Port this optimization.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Connection CRUD | Custom state management | `PenBoardMetadataStore` | Already built in Phase 10 with events |
| Connection types | New type definitions | `ScreenConnection` from `@penboard/penboard` | Already defined |
| Dialog primitives | Custom modal/overlay | Reka UI DialogRoot/DialogPortal | Project standard, accessible |
| Select dropdowns | Custom dropdown | Reka UI SelectRoot | Project standard, keyboard support |
| Text rendering on canvas | Direct CanvasKit text | Canvas 2D rasterization from v1.1 `drawText2D` | CanvasKit null typeface can't render text reliably |
| Bezier hit testing | Ray casting | Sampled point proximity (v1.1 pattern) | Simple, proven, fast enough |

**Key insight:** The most complex part is the CanvasKit overlay rendering. The v1.1 implementation (~600 lines across skia-overlays.ts and skia-engine.ts) handles numerous edge cases (zoom scaling, anchor spreading, cross-page indicators, obstacle avoidance, flow animation). Port this code nearly verbatim rather than reimplementing.

## Common Pitfalls

### Pitfall 1: CanvasKit WASM Heap Fragmentation
**What goes wrong:** Creating CanvasKit Paint/Path/PathEffect objects per render frame exhausts WASM linear memory, causing "RuntimeError: table index is out of bounds" or "abort()" crashes.
**Why it happens:** Each `new ck.Paint()` allocates on the WASM heap. With 60fps rendering and multiple connections, this quickly fragments memory.
**How to avoid:** Cache all CanvasKit objects (Paint, Path, PathEffect) as module-level singletons, keyed by CanvasKit instance. Reset/reuse rather than create/delete. v1.1 does this with `_ensureArrowCache()`, `_getDashEffect()`, etc.
**Warning signs:** Canvas goes blank after ~30 seconds of use, browser console shows WASM errors.

### Pitfall 2: Coordinate Space Mismatch
**What goes wrong:** Connection arrows point to wrong locations or are offset from elements.
**Why it happens:** v2 SkiaRenderer uses `panX`/`panY`/`zoom` transforms. Overlays drawn after `canvas.restore()` are in screen space, but connection source/target positions come from scene space (SceneGraph absolute positions).
**How to avoid:** Use `graph.getAbsolutePosition(nodeId)` for element positions in scene space. Apply viewport transform (`* zoom + panX/panY`) to convert to screen space. The render method's overlay section (after line 749 in renderer.ts) is already in screen-space with `canvas.scale(dpr, dpr)`.
**Warning signs:** Arrows shift when panning or zooming.

### Pitfall 3: Reactivity Bridge Between MetadataStore and Vue
**What goes wrong:** Connection changes don't trigger UI updates because PenBoardMetadataStore is a plain class, not Vue reactive.
**Why it happens:** MetadataStore uses a custom event system (`on(listener)`), not Vue's reactivity system.
**How to avoid:** Create a `use-connections.ts` composable that wraps MetadataStore with Vue refs. Listen to `connection:created/updated/deleted` events and update a `shallowRef` to trigger Vue reactivity. Use `shallowRef` not `ref` to avoid deep watching connection arrays.
**Warning signs:** Adding a connection doesn't update the property panel until manual re-render.

### Pitfall 4: Connection Rendering Performance at Scale
**What goes wrong:** Canvas becomes sluggish with many connections (>20).
**Why it happens:** Each connection requires bezier computation, hit area sampling (~25 points per curve), and potentially label text rasterization.
**How to avoid:** (1) Skip connections during active pan/zoom (v1.1 `isPanning` guard). (2) Viewport cull: skip connections where both source and target are outside visible area. (3) Cache text images (v1.1 textImageCache with LRU eviction). (4) Quantize font sizes to prevent cache explosion during zoom.
**Warning signs:** FPS drops below 30 when connections are visible.

### Pitfall 5: ERD Page Exclusion
**What goes wrong:** Connection section appears on ERD pages where it shouldn't.
**Why it happens:** Forgetting the ERD page filter.
**How to avoid:** v1.1 explicitly checks `activePage?.type !== 'erd'` before rendering connections and shows "Connections are not available on ERD pages" in the navigate panel. Port this guard.
**Warning signs:** Users can create connections on ERD pages, causing confusing UX.

## Code Examples

### v1.1 Connection Badge Rendering (direct port target)
```typescript
// Source: PenBoard-v1-backup/src/canvas/skia/skia-overlays.ts:637-654
export function drawConnectionBadge(
  ck: CanvasKit, canvas: Canvas,
  x: number, y: number, w: number, _h: number,
  zoom: number,
  _connectionCount: number,
  _targetName?: string,
): void {
  // Small green dot at top-right corner as subtle indicator
  const invZ = Math.max(1 / zoom, 0.1)
  const dotR = 4 * invZ
  const paint = new ck.Paint() // NOTE: Must be cached in v2 port!
  paint.setStyle(ck.PaintStyle.Fill)
  paint.setAntiAlias(true)
  paint.setColor(parseColor(ck, CONNECTION_BADGE_COLOR)) // '#3b82f6'
  paint.setAlphaf(0.8)
  canvas.drawCircle(x + w - dotR, y - dotR, dotR, paint)
  paint.delete()
}
```

### v1.1 Storyboard Arrow Edge Selection Logic
```typescript
// Source: PenBoard-v1-backup/src/canvas/skia/skia-overlays.ts:730-803
// Picks exit/entry edges based on relative position (closest-edge heuristic)
const dxCenter = tCx - sCx
const dyCenter = tCy - sCy
const hWeight = Math.abs(dxCenter) / ((sw + tw) / 2 || 1)
const vWeight = Math.abs(dyCenter) / ((sh + th) / 2 || 1)
const preferHorizontal = hWeight >= vWeight

// This heuristic determines whether arrows exit from left/right or top/bottom
// It uses aspect-ratio-normalized distance to prevent tall frames from always picking vertical
```

### v1.1 Flow Highlight BFS Traversal
```typescript
// Source: PenBoard-v1-backup/src/canvas/skia/skia-canvas.tsx:831-880
// When user clicks a connection line, BFS traces the full flow path
const connections = useDocumentStore.getState().document.connections ?? []
const conn = connections.find((c) => c.id === clickedConnId)

// BFS forward: follow connections from target, stop at branch points
const visited = new Set<string>()
const queue = [conn.targetFrameId || conn.targetPageId]
while (queue.length > 0) {
  const nodeId = queue.shift()!
  if (visited.has(nodeId)) continue
  visited.add(nodeId)
  const outgoing = connections.filter((c) => c.sourceElementId === nodeId)
  if (outgoing.length === 1) {
    queue.push(outgoing[0].targetFrameId || outgoing[0].targetPageId)
    flowConnIds.add(outgoing[0].id)
  }
}
```

### v2 SkiaRenderer Overlay Integration Point
```typescript
// Source: PenBoard/packages/core/src/renderer/renderer.ts:749-768
// After scene render, overlays are drawn in screen space:
canvas.save()
canvas.scale(this.dpr, this.dpr)

this.drawHoverHighlight(canvas, graph, overlays.hoveredNodeId)
this.drawSelection(canvas, graph, selectedIds, overlays)
this.drawFlashes(canvas, graph)
// CONNECTION OVERLAYS GO HERE -- after flashes, before snap guides
// this.drawConnectionOverlays(canvas, graph, overlays.connectionData)
this.drawSnapGuides(canvas, overlays.snapGuides)
this.drawMarquee(canvas, overlays.marquee)
// ... rest of overlays
```

### v1.1 Quick Navigate (Page Jump)
```typescript
// Source: PenBoard-v1-backup/src/components/panels/connection-section.tsx:60-69
const handleQuickNavigate = (conn: ScreenConnection) => {
  // Clear current selection, exit any entered frames, switch page
  useCanvasStore.getState().clearSelection()
  useCanvasStore.getState().exitAllFrames()
  useCanvasStore.getState().setActivePageId(conn.targetPageId)
  // If specific frame targeted, select it after page switch
  if (conn.targetFrameId) {
    requestAnimationFrame(() => {
      useCanvasStore.getState().setSelection([conn.targetFrameId!], conn.targetFrameId!)
    })
  }
}
```

**v2 equivalent:**
```typescript
function navigateToConnection(conn: ScreenConnection) {
  store.state.selectedIds.clear()
  store.switchPage(conn.targetPageId)
  if (conn.targetFrameId) {
    requestAnimationFrame(() => {
      store.state.selectedIds = new Set([conn.targetFrameId!])
      store.requestRender()
    })
  }
}
```

## State of the Art

| Old Approach (v1.1) | Current Approach (v2) | Impact |
|----------------------|----------------------|--------|
| Zustand store for connections | PenBoardMetadataStore class | CRUD already ported, just need Vue reactivity bridge |
| document.connections[] array | sidecarJson penboard.json | Already saved/loaded by Phase 10 |
| React useState for UI state | Vue ref/reactive | Standard framework translation |
| shadcn/ui primitives | Reka UI primitives | Different API, same concept |
| SkiaEngine class render loop | SkiaRenderer.render() method | Same CanvasKit, different orchestration |

**Key difference:** v1.1 had connections embedded in PenDocument as `connections[]` array with Zustand actions. v2 stores them in the MetadataStore sidecar, which means the connection data access pattern is slightly different (class methods vs store selectors). The composable bridges this gap.

## Open Questions

1. **Connection overlay z-order in SkiaRenderer pipeline**
   - What we know: Overlays in v2 are drawn after scene render in screen space (renderer.ts:749-768). AI overlays are drawn inside `drawFlashes()`.
   - What's unclear: Exact insertion point for connection overlays -- before or after selection highlighting?
   - Recommendation: Draw connections BEFORE selection overlays, so selected nodes appear on top of connection lines. This matches v1.1 behavior where connections are drawn in the scene render loop before selection handles.

2. **RenderOverlays interface extension**
   - What we know: `RenderOverlays` in @penboard/core is the typed interface for overlay data passed to render().
   - What's unclear: Whether to extend RenderOverlays directly or add a parallel mechanism.
   - Recommendation: Extend RenderOverlays with optional `connectionData?: ConnectionOverlayData` field. This keeps the pattern consistent and allows @penboard/core to remain unaware of connection semantics.

3. **MetadataStore access in @penboard/core**
   - What we know: @penboard/core is the rendering engine; MetadataStore lives in @penboard/penboard.
   - What's unclear: How connection data flows from MetadataStore to SkiaRenderer without creating a dependency from core to penboard.
   - Recommendation: Pass connection data through the RenderOverlays interface (from EditorStore to renderer). The renderer receives pre-formatted data without importing MetadataStore directly.

## Validation Architecture

> nyquist_validation not explicitly set in config.json -- treating as enabled.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest (configured in vitest.config.ts) |
| Config file | vitest.config.ts |
| Quick run command | `bun --bun vitest run --reporter=verbose` |
| Full suite command | `bun --bun run test` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CONN-01 | Connection CRUD via composable | unit | `bun --bun vitest run src/composables/__tests__/use-connections.test.ts -x` | Wave 0 |
| CONN-02 | Badge overlay position math | unit | `bun --bun vitest run packages/core/src/renderer/__tests__/connection-overlays.test.ts -x` | Wave 0 |
| CONN-03 | Highlight mode state + arrow geometry | unit | `bun --bun vitest run packages/core/src/renderer/__tests__/connection-overlays.test.ts -x` | Wave 0 |
| CONN-04 | Navigate modal page/frame listing | unit | `bun --bun vitest run src/components/__tests__/connection-navigate-modal.test.ts -x` | Wave 0 |

### Sampling Rate
- **Per task commit:** `bun --bun vitest run --reporter=verbose`
- **Per wave merge:** `bun --bun run test`
- **Phase gate:** Full suite green before /gsd:verify-work

### Wave 0 Gaps
- [ ] `packages/core/src/renderer/__tests__/connection-overlays.test.ts` -- covers CONN-02, CONN-03 (overlay math functions)
- [ ] `src/composables/__tests__/use-connections.test.ts` -- covers CONN-01 (composable bridging MetadataStore to Vue reactivity)
- [ ] `src/components/__tests__/connection-navigate-modal.test.ts` -- covers CONN-04 (modal page listing logic)
- [ ] Framework install: none needed -- Vitest already configured

## Sources

### Primary (HIGH confidence)
- v1.1 source code (PenBoard-v1-backup) -- direct reference implementation, all features working
  - `src/types/pen.ts` -- ScreenConnection interface
  - `src/stores/document-store-connections.ts` -- connection CRUD actions
  - `src/stores/canvas-store.ts` -- showConnections, hoveredConnectionId, highlightedFlow state
  - `src/components/panels/connection-section.tsx` -- property panel section (196 lines)
  - `src/components/panels/navigate-panel.tsx` -- standalone navigate tab (226 lines)
  - `src/components/panels/navigate-modal.tsx` -- page/frame picker dialog (134 lines)
  - `src/canvas/skia/skia-overlays.ts` -- drawConnectionBadge (18 lines), drawStoryboardArrow (~150 lines), drawConnectionArrow (35 lines), drawOffScreenIndicator (33 lines), computeConnectionWaypoints (40 lines), CanvasKit object caching patterns
  - `src/canvas/skia/skia-engine.ts` -- connection render loop (lines 1286-1523), connectionHitAreas, crossPagePills, anchor offset spreading
  - `src/canvas/skia/skia-canvas.tsx` -- connection hit test, BFS flow traversal, hover handling
  - `src/canvas/canvas-constants.ts` -- CONNECTION_BADGE_COLOR (#3b82f6)

### Secondary (HIGH confidence -- same codebase)
- v2 upstream patterns (PenBoard current)
  - `packages/penboard/src/metadata-store.ts` -- PenBoardMetadataStore with connection CRUD + events
  - `packages/penboard/src/types/connection.ts` -- ScreenConnection type (matches v1.1 exactly)
  - `packages/core/src/renderer/renderer.ts` -- SkiaRenderer.render() overlay pipeline, RenderOverlays interface
  - `packages/core/src/renderer/ai-overlays.ts` -- reference for adding new overlay types
  - `packages/core/src/renderer/overlays.ts` -- existing overlay drawing patterns
  - `src/stores/editor.ts` -- EditorStore reactive state, switchPage(), requestRender()
  - `src/composables/use-canvas.ts` -- render loop that passes RenderOverlays to renderer
  - `src/components/DesignPanel.vue` -- property section ordering and integration
  - `src/components/properties/AppearanceSection.vue` -- property section conventions
  - `src/components/VariablesDialog.vue` -- Reka UI dialog pattern

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - all libraries already in project, no new dependencies
- Architecture: HIGH - both v1.1 source and v2 patterns thoroughly examined
- Pitfalls: HIGH - v1.1 code comments document WASM crash scenarios and solutions
- Rendering: HIGH - CanvasKit API is identical between v1.1 and v2 (same WASM module)
- UI port: HIGH - clear 1:1 mapping between React/Zustand and Vue/EditorStore patterns

**Research date:** 2026-03-23
**Valid until:** 2026-04-23 (stable -- v1.1 reference code is frozen, v2 architecture established)
