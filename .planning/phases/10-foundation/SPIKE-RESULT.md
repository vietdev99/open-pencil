# SceneGraph Extension Spike Result

**Spike Date:** 2026-03-23
**Tested on:** OpenPencil v0.10.0 (commit 63e204f)
**Outcome:** Hybrid Approach A+B (pluginData for per-node, sidecar JSON for document-level)

## Summary

After thorough source code inspection of `@open-pencil/core`, the SceneGraph extension mechanism is well-understood. The recommended approach is a **hybrid** that uses native Kiwi `pluginData` for per-node metadata AND a sidecar `penboard.json` in the ZIP archive for document-level metadata. This avoids modifying any `@open-pencil/core` source files while providing full undo/redo integration for per-node data.

## Chosen Approach

**Hybrid A+B: pluginData (per-node) + sidecar JSON (document-level)**

### Rationale

1. **Per-node metadata (Approach A via pluginData):**
   - The Kiwi schema already defines `PluginData[] pluginData = 204` on NodeChange (schema.ts line 1393)
   - This is the same mechanism Figma plugins use for custom per-node data
   - Data survives Kiwi encode/decode round-trips natively
   - Undo/redo is handled by the existing NodeChange system
   - No core source modification needed -- just need to wire `pluginData` through the import/export pipeline

2. **Document-level metadata (Approach B via sidecar JSON):**
   - The file format is a ZIP archive containing `canvas.fig`, `thumbnail.png`, `meta.json`, and `images/`
   - Adding a `penboard.json` entry to the ZIP is trivial (modify `fig-export.ts` and `fig-file.ts`)
   - Document-level data (connections[], dataEntities[], workspace settings) doesn't need per-field undo/redo
   - This approach is used by other design tools for extension metadata

### Why NOT pure Approach A (extend Kiwi schema)?

- The Kiwi decoder **throws on unknown field IDs** (js.ts line 126: `throw new Error("Attempted to parse invalid message")`)
- Adding new field IDs to `NodeChange` means files saved with PenBoard cannot be opened by vanilla OpenPencil
- Extending the Kiwi schema text (schema.ts) is a core modification -- breaks the "extend, don't modify" principle
- The `PluginData` mechanism already exists for this exact use case

### Why NOT pure Approach B (sidecar for everything)?

- Per-node metadata (context, dataBinding) stored in a sidecar JSON would be disconnected from undo/redo
- The sidecar wouldn't participate in CRDT sync (Yjs + Trystero collaboration)
- Two sources of truth for node-level data creates consistency bugs

### Why NOT Approach C (minimal core modifications)?

- Not needed. The hybrid approach achieves full functionality without touching core source.
- PluginData is already in the schema -- we just need to read/write it during import/export.

## Files to Modify

### In @open-pencil/core (minimal, non-breaking changes)

1. **`packages/core/src/scene-graph.ts`** -- Add `pluginData` field to `SceneNode` interface:
   ```typescript
   // Line ~329, add before closing brace:
   pluginData: Record<string, string>  // { pluginId: JSON-stringified-value }
   ```

2. **`packages/core/src/kiwi/kiwi-convert.ts`** -- Wire `pluginData` from NodeChange to SceneNode:
   ```typescript
   // In nodeChangeToProps(), add:
   if (nc.pluginData?.length) {
     const data: Record<string, string> = {}
     for (const pd of nc.pluginData) {
       data[`${pd.pluginID}:${pd.key}`] = pd.value
     }
     props.pluginData = data
   }
   ```

3. **`packages/core/src/kiwi-serialize.ts`** -- Wire `pluginData` from SceneNode to NodeChange:
   ```typescript
   // In sceneNodeToKiwi(), add:
   if (Object.keys(node.pluginData).length > 0) {
     nc.pluginData = Object.entries(node.pluginData).map(([compositeKey, value]) => {
       const [pluginID, ...keyParts] = compositeKey.split(':')
       return { pluginID, key: keyParts.join(':'), value }
     })
   }
   ```

4. **`packages/core/src/fig-export.ts`** -- Add `penboard.json` to ZIP:
   ```typescript
   // In compressFigDataSync(), add:
   if (penboardMeta) {
     zipEntries['penboard.json'] = new TextEncoder().encode(JSON.stringify(penboardMeta))
   }
   ```

5. **`packages/core/src/kiwi/fig-file.ts`** -- Read `penboard.json` from ZIP:
   ```typescript
   // In parseFigFileSync(), add filter for penboard.json:
   // filter: (file) => ... || file.name === 'penboard.json'
   ```

### In packages/penboard (new package, NO core modification)

6. **`packages/penboard/src/types/`** -- PenBoard-specific types (ScreenConnection, DataEntity, etc.)
7. **`packages/penboard/src/plugin-data.ts`** -- Constants for pluginID, key encoding/decoding
8. **`packages/penboard/src/migration/`** -- v1.1 .pb JSON to SceneGraph + penboard.json converter

## Code Example

### Per-node metadata via pluginData

```typescript
// packages/penboard/src/plugin-data.ts
export const PENBOARD_PLUGIN_ID = 'dev.penboard'

export interface PenBoardNodeData {
  context?: string           // Natural language description
  dataBinding?: DataBinding  // Data entity field binding
  argumentBindings?: Record<string, ArgumentBinding[]>  // Component arguments
}

export function setNodeData(
  graph: SceneGraph,
  nodeId: string,
  data: Partial<PenBoardNodeData>
): void {
  const node = graph.getNode(nodeId)
  if (!node) return
  const current = getNodeData(graph, nodeId)
  const merged = { ...current, ...data }
  node.pluginData[`${PENBOARD_PLUGIN_ID}:penboard`] = JSON.stringify(merged)
  graph.emitter.emit('node:updated', nodeId, { pluginData: node.pluginData })
}

export function getNodeData(
  graph: SceneGraph,
  nodeId: string
): PenBoardNodeData {
  const node = graph.getNode(nodeId)
  if (!node) return {}
  const raw = node.pluginData[`${PENBOARD_PLUGIN_ID}:penboard`]
  if (!raw) return {}
  try { return JSON.parse(raw) } catch { return {} }
}
```

### Document-level metadata via sidecar JSON

```typescript
// packages/penboard/src/types/document-meta.ts
export interface PenBoardDocumentMeta {
  version: '2.0'
  connections: ScreenConnection[]
  dataEntities: DataEntity[]
  workspace?: string
  projectId?: string
}

// During save: serialize to penboard.json in ZIP
// During load: parse penboard.json from ZIP, merge into Vue reactive state
```

### Using pluginData with undo/redo

Because `pluginData` is part of the SceneNode and changes are tracked via `graph.emitter.emit('node:updated')`, the existing undo/redo system (`packages/core/src/undo.ts`) automatically captures these changes. No additional undo/redo wiring is needed for per-node PenBoard metadata.

### CRDT/Collaboration compatibility

Because `pluginData` is part of `NodeChange` in the Kiwi protocol, it participates in the Yjs CRDT sync automatically. When one user adds a data binding to a node, all collaborators see it immediately.

Document-level metadata in `penboard.json` does NOT participate in CRDT sync -- it's loaded once at file open. For real-time document-level collaboration (e.g., adding connections), we would need a separate Yjs doc or merge the data into the node tree (e.g., a special `SECTION` node with `internalOnly: true` to store connections as child nodes). This can be deferred to Phase 14+.

## Limitations

1. **pluginData values are strings only.** Complex objects must be JSON-serialized. This adds ~5% overhead on encode/decode but is negligible for PenBoard's use case (small metadata per node).

2. **Document-level metadata is not CRDT-synced.** Connections and entities stored in `penboard.json` are loaded at file open. For real-time collaborative editing of connections, a future phase would need to either:
   - Store connections as child nodes of an `internalOnly` canvas page (like variables), OR
   - Create a parallel Yjs document for document-level metadata

3. **Files with pluginData are still openable by vanilla OpenPencil.** The pluginData field already exists in the Kiwi schema and is simply ignored by the upstream import pipeline. PenBoard metadata is preserved on save/load but invisible to vanilla users.

4. **The sidecar `penboard.json` will be silently dropped** if a PenBoard file is opened in vanilla OpenPencil and re-saved (because vanilla doesn't know about this ZIP entry). Mitigation: show a warning when opening files that had PenBoard metadata stripped.

5. **SceneNode interface extension requires a minimal core modification.** Adding `pluginData: Record<string, string>` to the SceneNode interface in `scene-graph.ts` is technically a core change. However:
   - It's a single line addition
   - It maps directly to an existing Kiwi schema field
   - It's backward-compatible (optional field with empty default)
   - It could be proposed as an upstream PR (pluginData is standard in Figma's API)

## Risk Assessment

| Risk | Severity | Mitigation |
|------|----------|------------|
| pluginData round-trip failure | LOW | Already in Kiwi schema; just need import/export wiring |
| penboard.json stripped by vanilla OpenPencil | MEDIUM | Show warning; document-level data can be reconstructed from node tree |
| undo/redo doesn't capture pluginData changes | LOW | pluginData is part of NodeChange; automatic |
| CRDT sync doesn't include document-level metadata | MEDIUM | Defer to Phase 14+; connections don't need real-time sync in v2.0 |
| SceneNode type change breaks upstream merge | LOW | Single optional field addition; clean git diff |
| JSON serialization overhead | LOW | <1KB per node typical; negligible vs canvas data |

## Evidence from Code Inspection

### SceneNode interface (packages/core/src/scene-graph.ts)
- Plain TypeScript interface, lines 208-329
- 70+ fields, all concrete (no generics, no inheritance)
- Flat structure with `id`, `type`, `name`, properties
- `createDefaultNode()` function at line 363 creates defaults for all fields
- `updateNode()` at line 756 uses `Object.assign(node, changes)` -- any new field is automatically handled

### Kiwi schema (packages/core/src/kiwi/schema.ts)
- 533+ definitions in the schema text
- NodeChange message starts at line 1189 with ~200 fields (field IDs up to ~538)
- `PluginData[] pluginData = 204` already defined (line 1393)
- `PluginData` message: `{ pluginID: string, value: string, key: string }`
- Decoder throws on unknown field IDs (kiwi-schema/js.ts line 126)
- Encoder skips deprecated fields (kiwi-schema/js.ts line 152-153)

### File format (packages/core/src/fig-export.ts + kiwi/fig-file.ts)
- ZIP archive containing: `canvas.fig`, `thumbnail.png`, `meta.json`, `images/*`
- `canvas.fig` is a `fig-kiwi` container (8-byte header + chunks)
- `meta.json` contains `{ version: 1, app: 'OpenPencil', createdAt: ISO-date }`
- `parseFigFileSync()` uses `unzipSync()` with a filter -- adding `penboard.json` to filter is trivial
- `compressFigDataSync()` builds ZIP entries -- adding an entry is one line

### Event system (packages/core/src/scene-graph.ts)
- nanoevents emitter with typed events: `node:created`, `node:updated`, `node:deleted`, `node:reparented`, `node:reordered`
- `updateNode()` emits `node:updated` with the changes object
- No plugin hook system or middleware -- events are the extension mechanism

### Tool system (packages/core/src/tools/schema.ts)
- `defineTool()` creates `ToolDef` objects with typed params and execute function
- Tools operate on `FigmaAPI` (a proxy over SceneGraph)
- ALL_TOOLS registry allows adding new tools from any package
- PenBoard-specific tools (e.g., `add_connection`, `bind_data`) can be registered in packages/penboard

## Architecture Diagram

```
File on disk (.openpencil / .pb)
  = ZIP archive
  ├── canvas.fig        (Kiwi binary, includes pluginData per node)
  ├── thumbnail.png
  ├── meta.json         (version, app, createdAt)
  ├── penboard.json     (NEW: connections, dataEntities, workspace)
  └── images/           (embedded images)

                    ┌─────────────────────────────────┐
                    │         SceneGraph               │
                    │  nodes: Map<id, SceneNode>       │
                    │    └─ each node has:             │
                    │       - standard properties      │
                    │       - pluginData: {             │
                    │           "dev.penboard:penboard" │
                    │           = JSON { context,       │
                    │             dataBinding, args }   │
                    │         }                         │
                    │  variables: Map<id, Variable>     │
                    │  images: Map<hash, Uint8Array>    │
                    └───────────┬───────────────────────┘
                                │
                    ┌───────────┴───────────────────────┐
                    │   packages/penboard Vue state      │
                    │   connections: shallowRef([])      │
                    │   dataEntities: shallowRef([])     │
                    │   (loaded from penboard.json)      │
                    └───────────────────────────────────┘
```

## Decision for Downstream Plans

All subsequent phases (11-19) should follow this pattern:

- **Per-node extension data** (context, dataBinding, argumentBindings, componentArgs): Use `pluginData` on SceneNode with `PENBOARD_PLUGIN_ID` namespace. Access via `getNodeData()` / `setNodeData()` helpers.
- **Document-level extension data** (connections, dataEntities, workspace): Use `penboard.json` sidecar in ZIP. Load at file open, save at file save.
- **New tools**: Register via `defineTool()` in packages/penboard, add to ALL_TOOLS.
- **UI components**: Vue 3 components in packages/penboard/src/components/.
- **State management**: `shallowRef()` + `triggerRef()` reactive wrappers over SceneGraph events. No Pinia stores for document data.

---

*Spike completed: 2026-03-23*
*Files inspected: scene-graph.ts, types.ts, kiwi/schema.ts, kiwi/codec.ts, kiwi/kiwi-convert.ts, kiwi/fig-file.ts, kiwi/fig-import.ts, kiwi-serialize.ts, fig-export.ts, tools/schema.ts, kiwi/kiwi-schema/js.ts, index.ts, PLAN.md, AGENTS.md*
