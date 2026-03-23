# Architecture: PenBoard v2.0 Upstream Alignment

**Domain:** Porting 9 PenBoard extensions into upstream OpenPencil v1.0 (@open-pencil/core + Vue 3 + Tauri 2)
**Researched:** 2026-03-23
**Confidence:** MEDIUM (upstream source not directly inspectable; architecture derived from AGENTS.md, PLAN.md, release notes, and comparison docs)

## Architectural Gap Analysis

### Current PenBoard v1.1 vs Upstream OpenPencil v1.0

```
                     PenBoard v1.1                 OpenPencil v1.0
                     ─────────────                 ───────────────
Data model:          PenDocument (JSON tree)       SceneGraph (flat Map<id, SceneNode>)
Node storage:        Nested children[] arrays      Flat Map + parentId references
Mutations:           Zustand set() immutable        Mutable Map + nanoevents emission
Rendering:           Custom SkiaEngine class        SkiaRenderer (10 split files, ~3200 LOC)
Layout:              canvas-layout-engine.ts        Yoga WASM (flexbox + CSS Grid fork)
File format:         .pb/.op JSON                   Kiwi binary (.fig compatible) + Zstd
State:               Zustand v5 stores              Vue 3 shallowReactive/shallowRef
UI framework:        React 19 + TanStack Start      Vue 3 + Reka UI
Desktop:             Electron 35                     Tauri 2
Server:              Nitro (h3) API routes           Tauri commands (Rust IPC)
AI:                  Custom routes + Claude SDK      Vercel AI SDK + ToolDef registry
MCP:                 25+ custom tools                90+ ToolDef-based tools
Collab:              None                            P2P WebRTC + Yjs CRDT
Undo:                historyStore (300 snapshots)    Inverse-command pattern
```

**Key insight:** The deepest architectural difference is the **data model**. PenBoard uses a nested JSON tree with immutable Zustand updates. OpenPencil uses a flat mutable Map with event-driven rendering. Every PenBoard extension must be reimagined against the flat SceneGraph model.

## The 9 Extensions and Their Integration Points

### Extension Map to Upstream Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                  @open-pencil/core (packages/core/)                      │
│                                                                          │
│  SceneGraph (Map<id, SceneNode>)                                        │
│    │                                                                     │
│    ├── EXTEND: SceneNode types for page typing, context field           │
│    ├── EXTEND: Document-level metadata (connections, entities)          │
│    └── EVENT: node:created, node:updated, node:deleted, node:reparented │
│                                                                          │
│  ToolDef Registry (packages/core/src/tools/)                            │
│    │                                                                     │
│    ├── NEW: connections.ts (manage_connections tool)                     │
│    ├── NEW: entities.ts (manage_entities tool)                          │
│    ├── NEW: data-binding.ts (get/set binding tool)                      │
│    ├── NEW: context.ts (set/get_context tool)                           │
│    ├── NEW: preview.ts (generate_preview tool)                          │
│    ├── NEW: workflow.ts (export_workflow tool)                           │
│    ├── NEW: workspace.ts (flow read/write tools)                        │
│    └── NEW: format-flow.ts (auto-arrange tool)                          │
│                                                                          │
│  SkiaRenderer (packages/core/src/renderer/)                             │
│    │                                                                     │
│    ├── EXTEND: ERD page rendering mode                                  │
│    └── EXTEND: Connection badge overlays                                │
│                                                                          │
│  Layout (Yoga WASM)                                                      │
│    │                                                                     │
│    └── NO CHANGE: Yoga handles layout; PenBoard extensions don't modify │
├─────────────────────────────────────────────────────────────────────────┤
│                  Vue 3 Application Layer (src/)                           │
│                                                                          │
│  Composables (src/composables/)                                          │
│    ├── NEW: useConnections.ts                                           │
│    ├── NEW: useDataEntities.ts                                          │
│    ├── NEW: useDataBinding.ts                                           │
│    ├── NEW: usePreview.ts                                               │
│    └── NEW: useWorkflow.ts                                              │
│                                                                          │
│  Components (src/components/)                                            │
│    ├── NEW: ConnectionSection.vue                                       │
│    ├── NEW: DataPanel.vue + DataEntityTable.vue + DataFieldRow.vue      │
│    ├── NEW: DataBindingSection.vue                                      │
│    ├── NEW: ContextSection.vue                                          │
│    ├── NEW: ErdPage.vue                                                 │
│    ├── NEW: NavigatePanel.vue + NavigateModal.vue                       │
│    ├── NEW: FlowToolbar.vue                                             │
│    └── NEW: WorkflowPanel.vue                                           │
│                                                                          │
│  Services (src/services/)                                                │
│    ├── NEW: preview/ (HTML generator, navigation, data resolver)        │
│    └── NEW: workflow/ (graph builder, mermaid generator)                 │
├─────────────────────────────────────────────────────────────────────────┤
│                  Tauri Desktop Layer (desktop/)                           │
│                                                                          │
│    ├── EXTEND: .pb/.op file association handler                         │
│    └── EXTEND: Workspace directory access commands                       │
└─────────────────────────────────────────────────────────────────────────┘
```

## Extension-by-Extension Integration Analysis

### 1. Screen Connections

**Current PenBoard implementation:**
- `PenDocument.connections: ScreenConnection[]` (document-level array)
- `document-store-connections.ts` (Zustand CRUD actions)
- `connection-section.tsx` (property panel UI)
- `skia-overlays.ts` (connection badge rendering)
- `skia-engine.ts` + `skia-canvas.tsx` (highlight mode, dimming)
- `navigate-panel.tsx` + `navigate-modal.tsx` (navigation UI)
- `flow-toolbar.tsx` (toolbar for flow mode)

**Integration with @open-pencil/core:**

The SceneGraph is a flat Map<id, SceneNode> with no built-in concept of document-level metadata. Connections must be stored as **document metadata** outside the node map. Two approaches:

**Approach A (Recommended): Extend the Kiwi schema** to include a `connections` field at the document root. The Kiwi binary codec has a schema in `packages/core/src/kiwi/codec.ts`. Add a new message type `ScreenConnection` and a repeated field `connections` to the document root. This preserves .fig compatibility (unknown fields are skipped by Figma) and ensures connections survive save/load cycles natively.

**Approach B: Side-car metadata.** Store connections in a separate JSON blob alongside the Kiwi data in the ZIP container. Simpler to implement but disconnected from the main document model, making undo/redo and CRDT sync harder.

**Decision:** Approach A. Extend the Kiwi schema. The codec already handles ~194 definitions; adding 1 more is low risk.

**New components needed:**
| Component | Location | Type |
|-----------|----------|------|
| `ScreenConnection` type definition | `packages/core/src/types.ts` | NEW type |
| Connection CRUD on SceneGraph | `packages/core/src/scene-graph.ts` | EXTEND |
| `manage_connections` ToolDef | `packages/core/src/tools/connections.ts` | NEW file |
| `ConnectionSection.vue` | `src/components/panels/` | NEW (port from React) |
| `NavigatePanel.vue` | `src/components/panels/` | NEW (port from React) |
| `NavigateModal.vue` | `src/components/panels/` | NEW (port from React) |
| `FlowToolbar.vue` | `src/components/editor/` | NEW (port from React) |
| Connection overlay in renderer | `packages/core/src/renderer/overlays.ts` | EXTEND |
| `useConnections` composable | `src/composables/` | NEW |

**Data flow change:**
```
SceneGraph.addConnection(conn)
    │
    ├── emit('connection:created', conn)     ← new event type
    │
    └── SkiaRenderer observes → redraws badges on affected nodes
```

### 2. Data Entities + ERD

**Current PenBoard implementation:**
- `PenDocument.dataEntities: DataEntity[]` (document-level)
- `document-store-data.ts` (400 LOC, full entity/field/row/view CRUD)
- `data-entity.ts` types (DataEntity, DataField, DataRow, DataView, DataFilter, DataSort)
- `data-panel.tsx` + `data-entity-table.tsx` + `data-field-row.tsx` + `data-view-controls.tsx`
- `skia-erd-renderer.ts` (dedicated ERD canvas renderer, text caching, relation lines)
- `PenPage.type: 'erd'` page type

**Integration with @open-pencil/core:**

Like connections, data entities are **document-level metadata**, not individual scene nodes. They belong in the Kiwi schema as a new top-level repeated field.

The ERD renderer is more complex. OpenPencil's SkiaRenderer is split into 10 files in `packages/core/src/renderer/`. The ERD rendering mode needs to be a **separate rendering path** that activates when the current page type is `erd`. This mirrors PenBoard's `SkiaErdRenderer` pattern.

**Critical consideration:** OpenPencil has no concept of page types. Pages are just collections of nodes. Adding `type: 'screen' | 'erd' | 'component'` to the page model is a schema extension. The Kiwi schema's page definition needs a new `type` enum field.

**New components needed:**
| Component | Location | Type |
|-----------|----------|------|
| `DataEntity` / `DataField` / `DataRow` types | `packages/core/src/types.ts` | NEW types |
| Entity CRUD on SceneGraph | `packages/core/src/scene-graph.ts` | EXTEND |
| `manage_entities` ToolDef | `packages/core/src/tools/entities.ts` | NEW file |
| `ErdRenderer` class | `packages/core/src/renderer/erd-renderer.ts` | NEW file |
| `DataPanel.vue` | `src/components/panels/` | NEW (port + rewrite) |
| `DataEntityTable.vue` | `src/components/panels/` | NEW |
| `DataFieldRow.vue` | `src/components/panels/` | NEW |
| `DataViewControls.vue` | `src/components/panels/` | NEW |
| ERD page component | `src/components/editor/ErdPage.vue` | NEW |
| `useDataEntities` composable | `src/composables/` | NEW |
| Page type extension | Kiwi schema + `packages/core/src/scene-graph.ts` | EXTEND |

**Data flow change:**
```
SceneGraph.addEntity(entity)
    │
    ├── emit('entity:created', entity)       ← new event
    │
    └── When activePageType === 'erd':
        └── ErdRenderer.draw() replaces standard SkiaRenderer.draw()
```

### 3. Data Binding (Entity to Component)

**Current PenBoard implementation:**
- `PenNodeBase.dataBinding?: DataBinding` (per-node field)
- `document-store-data.ts` setDataBinding/clearDataBinding actions
- `data-binding-section.tsx` (UI for selecting entity + field mappings)
- Resolution in SkiaEngine pipeline: `resolveDataBindingsInTree()`

**Integration with @open-pencil/core:**

Data binding is a **per-node property**. In the flat SceneGraph model, this means adding a `dataBinding` field to the `SceneNode` type. The resolution pipeline changes significantly:

In PenBoard, resolution happens in `syncFromDocument()` which walks the tree. In OpenPencil, rendering uses Yoga layout computation followed by flat-node iteration. Data binding resolution must hook into the **render pipeline** in `packages/core/src/renderer/`, applying binding values before the node is drawn.

**Key difference:** PenBoard resolves bindings into a cloned tree (immutable). OpenPencil renders from the mutable SceneGraph directly. Data binding must either:
- (A) Mutate temporary render properties on nodes (like computed styles), OR
- (B) Produce a `resolvedValue` map consulted during rendering

**Decision:** Approach B. Create a `DataBindingResolver` that produces a `Map<nodeId, ResolvedProperties>` consumed by the renderer. This avoids mutating the SceneGraph (which would trigger spurious events and CRDT conflicts).

**New components needed:**
| Component | Location | Type |
|-----------|----------|------|
| `dataBinding` field on SceneNode | `packages/core/src/types.ts` | EXTEND |
| `DataBindingResolver` | `packages/core/src/data-binding.ts` | NEW file |
| `data_binding` ToolDef | `packages/core/src/tools/data-binding.ts` | NEW file |
| Renderer integration | `packages/core/src/renderer/` | EXTEND (consume resolved map) |
| `DataBindingSection.vue` | `src/components/panels/` | NEW |
| `useDataBinding` composable | `src/composables/` | NEW |

### 4. Context Annotations

**Current PenBoard implementation:**
- `PenNodeBase.context?: string` and `PenPage.context?: string`
- `src/mcp/tools/context.ts` (set/get_context MCP tool)
- Used by AI chat `buildContextString()` for richer prompts

**Integration with @open-pencil/core:**

This is the simplest extension. Add an optional `context: string` field to `SceneNode` and to the page metadata in the Kiwi schema. OpenPencil's ToolDef system already has `modify.ts` for property mutations - a `set_context` tool fits naturally.

**New components needed:**
| Component | Location | Type |
|-----------|----------|------|
| `context` field on SceneNode | `packages/core/src/types.ts` | EXTEND (1 field) |
| `set_context` / `get_context` ToolDef | `packages/core/src/tools/context.ts` | NEW file |
| `ContextSection.vue` | `src/components/panels/` | NEW |
| AI chat context builder integration | `src/composables/useAIChat.ts` | EXTEND |

### 5. Interactive HTML Preview

**Current PenBoard implementation:**
- `src/services/preview/` (5 files: HTML generator, navigation, data resolver, toolbar, semantic tags)
- `src/mcp/tools/preview.ts` (generate_preview MCP tool)
- Nitro API endpoint serves preview HTML

**Integration with @open-pencil/core:**

The preview system is largely **framework-agnostic** - it generates HTML strings from node data. Most logic can port directly. The key differences:

1. **Node traversal:** PenBoard walks nested `children[]`. OpenPencil needs to reconstruct the tree from flat SceneGraph using `parentId` references. This is a standard operation already available in the SceneGraph API.

2. **Server:** PenBoard uses Nitro to serve preview HTML. In Tauri, there is no traditional web server. Options:
   - (A) Use Tauri's custom protocol (`tauri://`) to serve HTML
   - (B) Spawn a temporary local HTTP server from Rust
   - (C) Generate a Blob URL in the webview

   **Decision:** Approach C for browser mode (matching current behavior). For Tauri desktop, use Tauri's `asset:` protocol to serve the generated HTML file from a temp directory.

3. **Navigation:** Screen connections drive preview navigation. The preview generator must read connections from the SceneGraph document metadata.

**New components needed:**
| Component | Location | Type |
|-----------|----------|------|
| `PreviewHtmlGenerator` | `packages/core/src/preview/` | NEW directory |
| `PreviewNavigationInjector` | `packages/core/src/preview/` | NEW |
| `PreviewDataResolver` | `packages/core/src/preview/` | NEW |
| `generate_preview` ToolDef | `packages/core/src/tools/preview.ts` | NEW file |
| `PreviewPanel.vue` or toolbar button | `src/components/` | NEW |
| Tauri temp-file command | `desktop/src-tauri/src/` | NEW Rust command |
| `usePreview` composable | `src/composables/` | NEW |

### 6. Workflow Visualization (Mermaid)

**Current PenBoard implementation:**
- `src/services/workflow/` (3 files: graph-builder, mermaid-generator, workflow-export)
- `src/mcp/tools/workflow.ts` (export_workflow MCP tool)
- Derives Mermaid flowchart from connections + data entities

**Integration with @open-pencil/core:**

The workflow system is purely derived - it reads connections and entities, generates Mermaid text. This is almost entirely **portable as-is** since it depends only on data types, not on React/Zustand.

**New components needed:**
| Component | Location | Type |
|-----------|----------|------|
| `WorkflowGraphBuilder` | `packages/core/src/workflow/` | NEW (port directly) |
| `MermaidGenerator` | `packages/core/src/workflow/` | NEW (port directly) |
| `export_workflow` ToolDef | `packages/core/src/tools/workflow.ts` | NEW file |
| `WorkflowPanel.vue` | `src/components/panels/` | NEW |
| `useWorkflow` composable | `src/composables/` | NEW |

### 7. MCP Extensions (Workspace, Layered Design, Format-Flow)

**Current PenBoard implementation:**
- `workspace.ts` (flow/doc file CRUD in `.penboard/` directory)
- `format-flow.ts` (auto-arrange frames by connection topology)
- `project-context.ts` (one-call full project context for AI agents)
- Layered design tools already exist in upstream

**Integration with @open-pencil/core:**

OpenPencil's MCP server (`packages/mcp/`) wraps the same `ToolDef` registry from core. Adding new tools means adding them to `packages/core/src/tools/` and they automatically appear in MCP, CLI, and AI chat.

**Workspace tools** need filesystem access. In the browser, this uses File System Access API. In Tauri, Rust commands handle file I/O. The workspace tools should use an abstract `FileSystem` interface that core provides, with platform-specific implementations.

**Format-flow** depends on connections data. It reads connections, computes a tree layout, and updates node positions. This is a pure algorithm that ports directly into a ToolDef.

**New components needed:**
| Component | Location | Type |
|-----------|----------|------|
| `workspace` ToolDef | `packages/core/src/tools/workspace.ts` | NEW file |
| `format_flow` ToolDef | `packages/core/src/tools/format-flow.ts` | NEW file |
| `get_project_context` ToolDef | `packages/core/src/tools/project-context.ts` | NEW file |
| `FileSystem` interface | `packages/core/src/fs.ts` | NEW (abstract I/O) |
| Tauri FS implementation | `desktop/src-tauri/src/` | EXTEND |

### 8. Component Arguments (5 types, drag-connect binding)

**Current PenBoard implementation:**
- `FrameNode.arguments: ComponentArgument[]` + `argumentBindings: Record<string, ArgumentBinding[]>`
- `RefNode.argumentValues: Record<string, string | number | boolean>`
- `document-store-components.ts` (argument CRUD + binding management)
- Drag-connect overlay in canvas for binding wires

**Integration with @open-pencil/core:**

OpenPencil already has a **component/instance system** (Figma-compatible) with instance overrides. The key question: does upstream's component system already support typed arguments, or only Figma-style property overrides?

Based on the PLAN.md, OpenPencil supports "component sets with instance overrides and live synchronization" which maps to Figma's component properties. PenBoard's `ComponentArgument` system (text/number/boolean/select/color types with explicit binding) is a **superset** of Figma's component properties.

**Strategy:** Implement PenBoard arguments as an **extension layer** on top of upstream's component properties. Store `arguments` and `argumentBindings` as custom metadata on the component SceneNode. This avoids conflicting with Figma-compatible overrides while adding the richer binding model.

**New components needed:**
| Component | Location | Type |
|-----------|----------|------|
| `ComponentArgument` type | `packages/core/src/types.ts` | NEW type |
| `ArgumentBinding` type | `packages/core/src/types.ts` | NEW type |
| Argument resolution in render pipeline | `packages/core/src/renderer/` | EXTEND |
| Argument CRUD ToolDefs | `packages/core/src/tools/arguments.ts` | NEW file |
| `ArgumentPanel.vue` | `src/components/panels/` | NEW |
| Drag-connect overlay (canvas) | `src/components/editor/` | NEW |
| `useComponentArguments` composable | `src/composables/` | NEW |

### 9. Storyboard-Specific UI

**Current PenBoard implementation:**
- `connection-section.tsx` in property panel
- `data-binding-section.tsx` in property panel
- Canvas context menu extensions
- Component sidebar with argument display
- Page tabs with type-aware icons

**Integration with @open-pencil/core:**

These are purely UI components that port from React to Vue. They consume the composables built in extensions 1-8.

**New components needed:**
| Component | Location | Type |
|-----------|----------|------|
| Storyboard property sections | `src/components/panels/` | NEW Vue components |
| Page tab type icons | `src/components/editor/` | EXTEND |
| Canvas context menu items | `src/components/editor/` | EXTEND |

## Core Data Model Migration

### PenDocument to SceneGraph + Metadata

```
PenBoard v1.1 (PenDocument JSON):              OpenPencil v1.0 (SceneGraph + Metadata):
─────────────────────────────                   ────────────────────────────────────────
{                                               SceneGraph {
  version: "1.0",                                 nodes: Map<string, SceneNode>
  name: "My App",                                 // Each node has:
  pages: [                                        //   id, type, parentId, name,
    {                                             //   x, y, width, height,
      id: "p1",                                   //   fills, strokes, effects,
      name: "Home",                               //   layout (computed by Yoga),
      type: "screen",     ← NEW FIELD             //   context?: string,        ← NEW
      context: "...",     ← NEW FIELD             //   dataBinding?: DataBinding ← NEW
      children: [...]     → flattened into Map
    }                                             metadata: DocumentMetadata {
  ],                                                connections: ScreenConnection[]  ← NEW
  connections: [...],     → metadata                dataEntities: DataEntity[]       ← NEW
  dataEntities: [...],    → metadata                workspace?: string               ← NEW
  variables: {...},       → existing system       }
  themes: {...},          → existing system
  children: [...]         → Map nodes             // Pages retain:
}                                                 //   id, name, type?, context?
                                                }
```

### Migration Strategy for .pb Files

PenBoard .pb files are JSON. OpenPencil uses Kiwi binary. A migration tool is needed:

```
.pb file (JSON) → parse → extract nodes, connections, entities
    │
    ├── Nodes → flatten to Map<id, SceneNode> (add parentId refs)
    ├── Connections → DocumentMetadata.connections
    ├── Entities → DocumentMetadata.dataEntities
    ├── Variables → existing variable system mapping
    └── Pages → page list with type metadata
    │
    ▼
Kiwi binary encode → .fig (or .openpencil) file
```

This migration should be a one-time CLI tool in `@open-pencil/cli`.

## Rendering Pipeline Integration

### Existing OpenPencil Rendering Pipeline

```
SceneGraph mutation
    │
    ├── emit('node:updated')  (nanoevents)
    │
    ▼
requestRender() (batched via microtask)
    │
    ▼
computeAllLayouts() (Yoga WASM)
    │
    ▼
SkiaRenderer.draw()
    ├── Viewport culling
    ├── For each visible node:
    │   ├── Apply fills, strokes, effects
    │   ├── Render shape (rect, ellipse, text, path, image, etc.)
    │   └── Render children (respecting clip)
    ├── Selection overlays
    └── Guide overlays
```

### Extended Pipeline for PenBoard Extensions

```
SceneGraph mutation
    │
    ├── emit('node:updated' | 'connection:created' | 'entity:updated')
    │
    ▼
requestRender()
    │
    ▼
computeAllLayouts() (Yoga WASM)
    │
    ▼
resolveDataBindings()  ← NEW STEP
    │   Produces: Map<nodeId, ResolvedProperties>
    │   (Only runs if any node has dataBinding set)
    │
    ▼
resolveArguments()     ← NEW STEP (if PenBoard arguments active)
    │   Produces: Map<instanceId, ResolvedArgumentValues>
    │
    ▼
SkiaRenderer.draw()
    ├── Viewport culling
    ├── For each visible node:
    │   ├── Check resolvedProperties map → override display values
    │   ├── Apply fills, strokes, effects
    │   ├── Render shape
    │   └── Render children
    ├── Connection badge overlays  ← NEW
    ├── Selection overlays
    └── Guide overlays
    │
    ▼
IF page.type === 'erd':
    ErdRenderer.draw() REPLACES standard draw
    ├── Entity table nodes with headers + field rows
    ├── Relation edges with cardinality labels
    └── Selection + hover overlays
```

## Component Boundaries

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| `@open-pencil/core` SceneGraph | Node CRUD + event emission, document metadata (connections, entities) | SkiaRenderer, ToolDefs, Composables |
| `@open-pencil/core` SkiaRenderer | GPU draw calls, shape rendering, overlay rendering | SceneGraph (reads), Layout (Yoga results) |
| `@open-pencil/core` ErdRenderer | ERD-specific drawing (table nodes, relation lines) | SceneGraph (reads entities), SkiaRenderer (extends) |
| `@open-pencil/core` DataBindingResolver | Resolve entity data to node properties | SceneGraph (reads), SkiaRenderer (provides resolved map) |
| `@open-pencil/core` ToolDefs | 15+ new PenBoard-specific tools | SceneGraph (mutates), FileSystem (workspace tools) |
| `@open-pencil/core` Preview | HTML generation from nodes + connections | SceneGraph (reads), DataBindingResolver (reads) |
| `@open-pencil/core` Workflow | Mermaid generation from connections + entities | SceneGraph (reads metadata only) |
| Vue 3 Composables | Reactive state derived from SceneGraph events | SceneGraph (subscribes to events), Vue UI components |
| Vue 3 Panels/Sections | User interaction, property editing | Composables (reads/writes via SceneGraph) |
| Tauri Commands | File I/O, .pb import, workspace directory access | Rust filesystem, Vue frontend (via IPC invoke) |

## Data Flow Patterns

### Pattern 1: SceneGraph Event to Vue Reactive State

OpenPencil uses `shallowReactive`/`shallowRef` for state. PenBoard extensions follow this pattern:

```typescript
// src/composables/useConnections.ts
import { shallowRef, onMounted, onUnmounted } from 'vue'
import { useSceneGraph } from './useSceneGraph'

export function useConnections() {
  const sg = useSceneGraph()
  const connections = shallowRef<ScreenConnection[]>([])

  function refresh() {
    connections.value = sg.getConnections() // reads from document metadata
  }

  onMounted(() => {
    refresh()
    sg.on('connection:created', refresh)
    sg.on('connection:updated', refresh)
    sg.on('connection:deleted', refresh)
  })

  onUnmounted(() => {
    sg.off('connection:created', refresh)
    sg.off('connection:updated', refresh)
    sg.off('connection:deleted', refresh)
  })

  return { connections, addConnection, removeConnection, ... }
}
```

### Pattern 2: ToolDef for MCP + AI + CLI Unification

OpenPencil's ToolDef pattern ensures all operations are available in MCP, AI chat, and CLI simultaneously:

```typescript
// packages/core/src/tools/connections.ts
import { defineTool } from './schema'

export const manageConnections = defineTool({
  name: 'manage_connections',
  description: 'CRUD for screen connections (navigation flows between pages)',
  parameters: {
    action: { type: 'string', enum: ['add', 'update', 'remove', 'list'] },
    // ...
  },
  execute: async (params, ctx) => {
    const sg = ctx.sceneGraph
    switch (params.action) {
      case 'add': return sg.addConnection({ ... })
      // ...
    }
  }
})
```

This tool automatically appears in:
- `@open-pencil/mcp` (90+ tools → 105+ tools)
- AI chat (Vercel AI SDK tool calling)
- `@open-pencil/cli` eval command
- Browser extension API

### Pattern 3: ERD Page Type Delegation

When the active page has `type: 'erd'`, the rendering pipeline delegates to a specialized renderer:

```typescript
// In renderer orchestration
function renderActivePage(canvas, sceneGraph, activePage) {
  if (activePage.type === 'erd') {
    erdRenderer.draw(canvas, sceneGraph.getEntities(), viewport, selection)
  } else {
    skiaRenderer.draw(canvas, visibleNodes, viewport, selection)
  }
}
```

### Pattern 4: Resolved Properties Map (Data Binding)

Data binding resolution produces an overlay map, not mutations:

```typescript
// packages/core/src/data-binding.ts
export function resolveDataBindings(
  sceneGraph: SceneGraph,
): Map<string, Record<string, unknown>> {
  const resolved = new Map()
  for (const [id, node] of sceneGraph.nodes) {
    if (!node.dataBinding) continue
    const entity = sceneGraph.getEntity(node.dataBinding.entityId)
    if (!entity) continue
    const row = entity.rows[0] // first sample row
    if (!row) continue
    const props: Record<string, unknown> = {}
    for (const mapping of node.dataBinding.fieldMappings) {
      props[mapping.slotKey] = row.values[mapping.fieldId]
    }
    resolved.set(id, props)
  }
  return resolved
}
```

The renderer checks this map before drawing each node:
```typescript
// In SkiaRenderer.drawNode()
const overrides = resolvedBindings.get(node.id)
const displayContent = overrides?.content ?? node.content
```

## Anti-Patterns to Avoid

### Anti-Pattern 1: Mutating SceneGraph for Temporary Resolved Values

**What:** Calling `sceneGraph.updateNode(id, { content: resolvedValue })` for data binding.

**Why bad:** Triggers `node:updated` events, which trigger re-render, which re-resolves, creating an infinite loop. Also corrupts the source data (replacing `$variable` refs with concrete values). In CRDT mode, these mutations would propagate to collaborators.

**Instead:** Use a separate resolved-properties Map consulted by the renderer (Pattern 4 above).

### Anti-Pattern 2: Storing Extension Data in SceneNode Custom Properties

**What:** Stuffing connections and entities into SceneNode's existing property slots (like using `name` or custom fields that get serialized per-node).

**Why bad:** Connections are document-level, not per-node. Entities are document-level. Encoding them in nodes creates O(n) lookups, makes undo/redo per-node instead of per-connection, and breaks when nodes are deleted.

**Instead:** Extend the document metadata model (Kiwi schema) with proper top-level fields.

### Anti-Pattern 3: Creating a Separate Vue Store for Each Extension

**What:** Using Pinia or Vue reactive stores disconnected from SceneGraph for connections, entities, etc.

**Why bad:** Creates dual source of truth. SceneGraph is THE source. Undo/redo, CRDT sync, and file save/load all operate on SceneGraph. A separate store diverges on undo.

**Instead:** All extension data lives in SceneGraph (node fields or document metadata). Vue composables are thin reactive wrappers around SceneGraph event subscriptions.

### Anti-Pattern 4: Building Preview with SSR/Server Routes

**What:** Setting up a Vite SSR pipeline or Nitro routes to serve preview HTML (like PenBoard v1.1 does).

**Why bad:** OpenPencil doesn't have Nitro. Tauri has no web server. The preview must work in both browser and desktop modes.

**Instead:** Generate HTML as a string in the browser, open as Blob URL (browser) or write to temp file + open with `shell.open` (Tauri).

### Anti-Pattern 5: Porting React Components Line-by-Line

**What:** Mechanically translating JSX to Vue templates, useState to ref, useEffect to watchEffect.

**Why bad:** Vue 3 composition API has different idioms. React's re-render model (everything re-runs) differs fundamentally from Vue's fine-grained reactivity. Line-by-line ports produce unidiomatic Vue code with unnecessary watchers and stale closure bugs.

**Instead:** Port the **logic and data flow**, not the code. Rewrite each component using Vue 3 idioms: `<script setup>`, `defineProps`/`defineEmits`, `computed`, `shallowRef`, template refs instead of callback refs.

## Scalability Considerations

| Concern | At 100 nodes | At 10K nodes | At 1M nodes |
|---------|--------------|--------------|-------------|
| Connection badge rendering | Trivial | Filter by viewport | Virtual overlay layer |
| Data binding resolution | Map lookup per node | Cache resolved map between renders | Incremental resolution (only re-resolve changed bindings) |
| ERD rendering | All entities visible | Viewport culling for entity nodes | Group entities into clusters |
| Preview HTML generation | Full page render | Lazy screen generation | Paginated preview |
| Workflow Mermaid | Instant | Mermaid layout may slow at 200+ nodes | Pre-computed layout, SVG caching |
| CRDT sync of extensions | Yjs handles small metadata arrays | Test with 50+ concurrent connections | Connection list may need CRDT-friendly structure (not array) |

## Suggested Build Order (Dependencies Considered)

```
Phase 0: Foundation
├── Extend SceneGraph with document metadata (connections[], dataEntities[])
├── Extend SceneNode with context?, dataBinding? fields
├── Extend Kiwi schema for new fields
├── Add page type field to page model
└── Create .pb → SceneGraph migration tool in CLI
    │
    ▼
Phase 1: Context Annotations (simplest, validates extension pattern)
├── context field on SceneNode (already added in Phase 0)
├── set_context / get_context ToolDefs
├── ContextSection.vue
└── AI chat integration (buildContextString reads node.context)
    │
    ▼
Phase 2: Screen Connections (core storyboard feature)
├── ScreenConnection type + SceneGraph CRUD + events
├── manage_connections ToolDef
├── ConnectionSection.vue
├── Connection badge overlay in renderer
├── NavigatePanel.vue + NavigateModal.vue
└── FlowToolbar.vue (highlight mode)
    │
    ▼
Phase 3: Data Entities + ERD (depends on Phase 0 metadata)
├── DataEntity types + SceneGraph CRUD + events
├── manage_entities ToolDef
├── ErdRenderer (new rendering path for erd pages)
├── DataPanel.vue + DataEntityTable.vue + DataFieldRow.vue
└── DataViewControls.vue
    │
    ▼
Phase 4: Data Binding (depends on Phase 3 entities)
├── DataBinding type + resolver
├── data_binding ToolDef
├── Renderer integration (resolved properties map)
├── DataBindingSection.vue
└── useDataBinding composable
    │
    ▼
Phase 5: Component Arguments (depends on Phase 0 + upstream components)
├── ComponentArgument + ArgumentBinding types
├── Argument resolution in render pipeline
├── argument ToolDefs
├── ArgumentPanel.vue
└── Drag-connect overlay
    │
    ▼
Phase 6: Interactive Preview (depends on Phase 2 connections + Phase 4 binding)
├── PreviewHtmlGenerator in packages/core/src/preview/
├── Navigation injector (uses connections)
├── Data resolver (uses data binding)
├── generate_preview ToolDef
└── Preview UI (button + Blob URL / Tauri temp file)
    │
    ▼
Phase 7: Workflow Visualization (depends on Phase 2 + Phase 3)
├── WorkflowGraphBuilder (port from PenBoard)
├── MermaidGenerator (port from PenBoard)
├── export_workflow ToolDef
└── WorkflowPanel.vue (lazy-load mermaid-js)
    │
    ▼
Phase 8: MCP Workspace Tools (depends on Phase 2 connections for format_flow)
├── FileSystem abstraction in packages/core
├── workspace ToolDefs (flow/doc CRUD)
├── format_flow ToolDef
├── get_project_context ToolDef
└── Tauri FS implementation
    │
    ▼
Phase 9: Storyboard UI Polish
├── Page tab type icons
├── Canvas context menu extensions
├── Connection highlight mode fine-tuning
└── E2E tests for all extensions
```

**Phase ordering rationale:**
1. **Phase 0 first** because every extension depends on SceneGraph metadata and type extensions
2. **Phase 1 (Context)** validates the extension pattern with minimal risk
3. **Phase 2 (Connections)** is the core differentiator and needed by preview + workflow + format-flow
4. **Phase 3 (Entities)** before Phase 4 (Binding) because binding depends on entities existing
5. **Phase 5 (Arguments)** is independent of 2-4 but benefits from the renderer extension patterns established earlier
6. **Phase 6 (Preview)** needs connections (navigation) and binding (sample data) to be meaningful
7. **Phase 7 (Workflow)** needs connections and entities to generate diagrams
8. **Phase 8 (Workspace)** needs connections for format_flow; filesystem abstraction is cross-cutting
9. **Phase 9 (Polish)** ties everything together with consistent UI

## New File Count Estimate

| Package | New Files | Modified Files |
|---------|-----------|----------------|
| `packages/core/src/types.ts` | 0 | 1 (extend with 5+ new types) |
| `packages/core/src/scene-graph.ts` | 0 | 1 (add metadata CRUD + events) |
| `packages/core/src/tools/` | 8 new ToolDef files | 1 (registry) |
| `packages/core/src/renderer/` | 2 (ErdRenderer, overlays extend) | 2 (draw pipeline) |
| `packages/core/src/data-binding.ts` | 1 | 0 |
| `packages/core/src/preview/` | 3-4 files | 0 |
| `packages/core/src/workflow/` | 2-3 files | 0 |
| `packages/core/src/kiwi/codec.ts` | 0 | 1 (schema extension) |
| `src/composables/` | 6-7 new composables | 1-2 existing |
| `src/components/panels/` | 12-15 new Vue components | 2-3 existing |
| `src/components/editor/` | 3-4 new Vue components | 2-3 existing |
| `desktop/src-tauri/` | 1-2 Rust commands | 1 (permissions) |
| **Total** | **~40-45 new files** | **~15 modified files** |

## Sources

- [open-pencil/open-pencil GitHub](https://github.com/open-pencil/open-pencil) - Repository structure and README (verified 2026-03-23)
- [open-pencil PLAN.md](https://github.com/open-pencil/open-pencil/blob/master/PLAN.md) - Architecture, phases, tools, file format (verified 2026-03-23)
- [open-pencil AGENTS.md](https://github.com/open-pencil/open-pencil/blob/master/AGENTS.md) - Code standards, SceneGraph details, ToolDef registry (verified 2026-03-23)
- [OpenPencil v0.9.0 Release](https://github.com/open-pencil/open-pencil/releases/tag/v0.9.0) - SceneGraph event system, nanoevents (verified 2026-03-23)
- [OpenPencil v0.10.0 Release](https://github.com/open-pencil/open-pencil/releases/tag/v0.10.0) - Worker offloading, ACP agents (verified 2026-03-23)
- [OpenPencil vs Penpot Comparison](https://openpencil.dev/guide/comparison) - Flat Map architecture, Yoga layout (verified 2026-03-23)
- [OpenPencil Features](https://openpencil.dev/guide/features) - 90+ tools, Kiwi codec, component system (verified 2026-03-23)
- [ZSeven-W/openpencil CLAUDE.md](https://github.com/ZSeven-W/openpencil/blob/main/CLAUDE.md) - Original fork monorepo structure (verified 2026-03-23)
- [Tauri 2 IPC](https://v2.tauri.app/develop/calling-rust/) - Command system and invoke() protocol (verified 2026-03-23)
- PenBoard source code: `src/types/pen.ts`, `src/types/data-entity.ts`, `src/stores/document-store-*.ts`, `src/canvas/skia/skia-erd-renderer.ts`, `src/mcp/tools/*.ts`, `src/services/preview/*`, `src/services/workflow/*` (verified 2026-03-23)

---
*Architecture research for: PenBoard v2.0 Upstream Alignment — 9 extension integration with @open-pencil/core*
*Researched: 2026-03-23*
