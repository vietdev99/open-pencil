# Technology Stack

**Project:** PenBoard v2.0 Upstream Alignment
**Researched:** 2026-03-23
**Scope:** Stack ADDITIONS needed beyond upstream OpenPencil v1.0 to support all 9 PenBoard extension categories

---

## Context: Upstream OpenPencil v1.0 Stack (DO NOT Re-add)

OpenPencil v0.10.0 (latest release March 15, 2026) already provides:

| Layer | Technology | Version/Details |
|-------|-----------|-----------------|
| Frontend | Vue 3 | UI framework |
| Components | Reka UI | Headless accessible primitives (Vue port of Radix UI) |
| Styling | Tailwind CSS v4 + Tailwind Variants | Utility-first + variant API |
| Utilities | VueUse | Vue 3 composition utilities |
| Canvas Engine | @open-pencil/core | SceneGraph, SkiaRenderer, Yoga WASM (flex + CSS Grid), kiwi/.fig codec |
| Layout | Yoga WASM (custom fork) | Flex + CSS Grid with gap, padding, alignment, track sizing |
| Desktop | Tauri v2 | ~7MB app, macOS/Windows/Linux |
| Collaboration | Yjs + Trystero | CRDT + WebRTC P2P |
| AI Chat | Multi-provider | Anthropic, OpenAI, Google AI, OpenRouter |
| AI SDK | Vercel AI SDK | @ai-sdk/vue for chat hooks |
| MCP | @open-pencil/mcp | Hono-based (stdio + HTTP), uses @modelcontextprotocol/sdk |
| Tool System | defineTool() | Framework-agnostic ToolDef objects, unified registry |
| CLI | @open-pencil/cli | Headless, uses core engine |
| File Format | Kiwi binary + Zstd + ZIP | .openpencil / .fig native |
| Build | Vite + Bun | Dev server on :1420 |
| Testing | Vitest + Playwright | 764 unit + 188 E2E tests |

**These are NOT recommendations -- they are already in upstream. Do not re-research or re-recommend them.**

---

## The 9 Extension Categories and What They Need

| # | Extension Category | New Dependencies? | Approach |
|---|-------------------|-------------------|----------|
| 1 | Screen connections | NO | Extend PenDocument model + SceneGraph events |
| 2 | Data entities + ERD | NO | Custom SkiaRenderer overlay + Vue panels |
| 3 | Data binding | NO | Extend node model, pure resolver function |
| 4 | Context annotations | NO | Extend node model, textarea in panel |
| 5 | Interactive HTML preview | YES (1 Tauri plugin) | Tauri webview window + generated HTML |
| 6 | Workflow visualization | YES (mermaid) | Mermaid.js diagram rendering |
| 7 | MCP extensions | NO | Extend existing @open-pencil/mcp tools |
| 8 | Component arguments | NO | Extend component/ref node model |
| 9 | Storyboard UI | NO | Vue panels using Reka UI primitives |

---

## Recommended Stack Additions

### New Production Dependencies

| Technology | Version | Purpose | Why Needed | Confidence |
|------------|---------|---------|------------|------------|
| `mermaid` | `^11.13.0` | Render workflow diagrams from screen connections + data flows | No equivalent in upstream. Mermaid generates flowchart SVG from text definitions in one API call. 2.9M weekly downloads, industry standard. Upstream has no diagram visualization feature. | HIGH |

**That is the only new npm dependency required for all 9 extensions.**

### New Tauri Plugins (Desktop-Specific)

| Plugin | Version | Purpose | Why Needed | Confidence |
|--------|---------|---------|------------|------------|
| `@tauri-apps/plugin-opener` | `^2.x` | Open preview HTML in system default browser | Replaces Electron's `shell.openExternal()`. The opener plugin is the recommended Tauri v2 approach for launching external URLs. Already part of Tauri plugin ecosystem. | HIGH |

**Verify:** Check if `@tauri-apps/plugin-opener` is already in upstream's `Cargo.toml` / `package.json`. If OpenPencil already uses it for any "open in browser" feature, skip adding it.

### Tauri Plugins That Are Likely Already in Upstream

These are commonly included in Tauri v2 apps. Verify before adding -- they may already be configured:

| Plugin | Purpose for PenBoard | Expected in Upstream? |
|--------|---------------------|-----------------------|
| `@tauri-apps/plugin-fs` (v2.4.5) | Read/write .pb files from disk | YES -- file operations are core |
| `@tauri-apps/plugin-dialog` | File open/save dialogs | YES -- standard for desktop file apps |
| `@tauri-apps/plugin-shell` | Spawn sidecar processes (MCP stdio server) | MAYBE -- check if @open-pencil/mcp uses shell plugin |
| `@tauri-apps/api` (WebviewWindow) | Create preview window within app | YES -- core Tauri API |

---

## Integration Patterns with @open-pencil/core

### Extension 1: Screen Connections

**What upstream provides:** SceneGraph with typed events (`node:created`, `node:updated`, `node:deleted`, `node:reparented`), node system.

**What to add:**
- `PenConnection[]` array at document level (not on nodes, because connections span two nodes)
- Connection badge rendering via SkiaRenderer overlay (same layer as selection handles)
- Subscribe to SceneGraph `node:deleted` event for cascade cleanup

**No new dependency.** Pure model extension + custom rendering in the existing pipeline.

### Extension 2: Data Entities + ERD

**What upstream provides:** SceneGraph, SkiaRenderer, Yoga Layout for positioning, page system.

**What to add:**
- `DataEntity[]` array at document level with typed fields and sample rows
- ERD page type with dedicated rendering (entity table nodes, relation edges)
- Custom SkiaRenderer overlay for ERD visualization (table boxes, relation arrows)

**No new dependency.** ERD rendering is custom Skia draw calls on a specialized page type. No Vue ERD component library needed because PenBoard renders ERDs on the Skia canvas, not in DOM. The existing `@open-pencil/core` SkiaRenderer extension points handle this.

**Why NOT use a Vue ERD library:** PenBoard's ERD is rendered on the CanvasKit/Skia canvas for consistency with the design tool experience (zoom, pan, selection, etc.). DOM-based ERD libraries (vue-erd, JointJS) would create a split rendering model. The existing approach of a dedicated SkiaErdRenderer overlay is correct.

### Extension 3: Data Binding

**What upstream provides:** SceneGraph node model, `defineTool()` for MCP/AI tools.

**What to add:**
- `dataBinding?: DataBinding` field on node model
- `resolveDataBinding()` pure function called before rendering (same layer as variable resolution)
- Cascade cleanup on entity deletion via SceneGraph events

**No new dependency.** Pure model + resolver pattern. Vue's `computed()` and `watch()` handle reactive updates.

### Extension 4: Context Annotations

**What upstream provides:** Node model, Vue panel system.

**What to add:**
- `aiContext?: string` field on node model
- `<textarea>` in property panel section

**No new dependency.** Trivial model extension.

### Extension 5: Interactive HTML Preview

**What upstream provides:** Tauri v2 desktop shell, Vite dev server.

**What to add:**
- Preview HTML generator (extends existing code generation capabilities)
- Preview window: Either Tauri WebviewWindow (in-app) or `@tauri-apps/plugin-opener` to open in system browser
- Hot reload via Tauri events (IPC between main webview and preview webview)

**Architecture decision: Tauri WebviewWindow vs External Browser**

| Approach | Pros | Cons |
|----------|------|------|
| Tauri `WebviewWindow.new()` | In-app experience, IPC via Tauri events, no server needed | Second webview uses system WebView (may differ from main), CSP enforcement differs |
| `@tauri-apps/plugin-opener` + dev server route | Full browser rendering, BroadcastChannel for hot reload, identical to web experience | Needs local dev server running, preview not available when server is down |

**Recommendation:** Use Tauri `WebviewWindow` for in-app preview (simpler IPC, no server dependency). The preview window loads generated HTML via `data:` URL or Tauri's `convertFileSrc()`. Use `@tauri-apps/plugin-opener` as fallback for "open in browser" action.

**Key difference from PenBoard v1.1:** PenBoard v1.1 used Nitro server routes + BroadcastChannel. In Tauri v2, the Nitro server is gone. Preview must use Tauri IPC (event system) instead of HTTP SSE for hot reload signaling between editor and preview windows.

### Extension 6: Workflow Visualization (Mermaid)

**What upstream provides:** Nothing for diagram visualization.

**What to add:**
- `mermaid` npm package (lazy-loaded, ~800KB gzipped)
- Vue composable `useWorkflowDiagram()` for reactive rendering
- Bottom panel component with zoom/pan on SVG output

**Integration with Vue 3:**
```typescript
// Vue 3 composable (replaces React hook from v1.1)
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { useDebounceFn } from '@vueuse/core'  // Already in upstream

export function useWorkflowDiagram(documentRef: ShallowRef<PenDocument>) {
  const svgContent = ref('')
  const mermaidLoaded = ref(false)

  const regenerate = useDebounceFn(async () => {
    if (!mermaidLoaded.value) {
      const { default: mermaid } = await import('mermaid')
      mermaid.initialize({ startOnLoad: false, theme: 'base' })
      mermaidLoaded.value = true
    }
    // ... graph building + render
  }, 500)

  watch(documentRef, regenerate, { deep: false })
  return { svgContent }
}
```

**VueUse provides `useDebounceFn()`** -- no need for custom debounce implementation. Already in upstream.

### Extension 7: MCP Extensions

**What upstream provides:** `@open-pencil/mcp` package with `defineTool()` pattern, Hono HTTP transport, stdio transport, `ALL_TOOLS` registry.

**What to add:**
- New tools using the existing `defineTool()` pattern:
  - `get_connections` / `set_connection` / `remove_connection`
  - `get_data_entities` / `set_data_entity` / `remove_data_entity`
  - `set_data_binding` / `get_data_binding`
  - `set_ai_context` / `get_ai_context`
  - `get_preview_html`
  - `get_workflow_diagram` (mermaid syntax output)
  - `design_skeleton` / `design_content` / `design_refine` (layered design)

**No new dependency.** All new tools are added to `ALL_TOOLS` array in `packages/mcp/`. They use the existing `FigmaAPI` interface to access SceneGraph.

**Key insight:** OpenPencil's tool system auto-registers tools across AI chat, MCP, and CLI. PenBoard extensions just add more `defineTool()` entries.

### Extension 8: Component Arguments

**What upstream provides:** Components and variables system, ref instances.

**What to add:**
- `ComponentArgument[]` type with 5 argument types (text, number, boolean, select, color)
- Argument resolution in rendering pipeline (before variable resolution)
- Drag-connect binding UI in Vue panels

**No new dependency.** Model extension + resolution pipeline step.

### Extension 9: Storyboard-Specific UI

**What upstream provides:** Reka UI primitives (Dialog, Select, Popover, Tabs, etc.), Tailwind Variants for styling, VueUse for utilities.

**What to add:**
- Connection section in property panel
- Data binding section in property panel
- Entity selector modal (Reka UI Dialog)
- Field mapping dropdowns (Reka UI Select)
- ERD page tab
- Workflow bottom panel

**No new dependency.** All UI built with existing Reka UI + Tailwind Variants + VueUse.

---

## Vue 3 Reactive Patterns for Data Binding (Replacing Zustand)

PenBoard v1.1 used Zustand for state management. In the Vue 3 upstream, use Vue's native reactivity:

| Zustand Pattern | Vue 3 Equivalent | Notes |
|----------------|-------------------|-------|
| `useDocumentStore()` | `shallowReactive(document)` or `shallowRef(document)` | OpenPencil likely uses SceneGraph as source of truth |
| `useDocumentStore.subscribe()` | `watch(documentRef, handler)` | VueUse's `watchDebounced` for 500ms debounce |
| `useCanvasStore()` | `reactive({})` or composable `useCanvasState()` | UI state (tool, selection, viewport) |
| `useHistoryStore.pushState()` | SceneGraph undo system (upstream already has undo/redo) | Use existing infrastructure |
| Zustand selectors | Vue `computed()` | Derived state |

**Key insight:** OpenPencil's SceneGraph emits typed events. Subscribe to `node:updated`, `node:deleted`, etc. instead of watching the entire document store. This is more efficient than Zustand's subscribe-to-everything pattern.

---

## What NOT to Add

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Any React library | Upstream is Vue 3 | Vue 3 equivalents or Reka UI |
| Zustand | Upstream uses Vue reactivity | `shallowReactive`, `ref`, `computed`, `watch` |
| shadcn/ui | React-only | Reka UI (same primitives, Vue port) |
| Nitro / h3 | No server in Tauri app | Tauri commands + IPC |
| Electron | Replaced by Tauri v2 | Tauri APIs |
| `@xyflow/react` / ReactFlow | React-only, overkill for read-only diagrams | Mermaid.js |
| JointJS / vue-erd | DOM-based ERD, inconsistent with canvas rendering | Custom Skia ERD renderer (proven in v1.1) |
| `html2canvas` | Not needed for Skia-based rendering | CanvasKit's native PNG export |
| Custom formula engine | Over-engineering for data binding | Simple array slice for sample data |
| WebSocket / Socket.io | No server architecture | Tauri IPC events for inter-window communication |
| Prisma / SQLite | Local file-based app, no DB | .pb/.openpencil file format |
| `react-textarea-autosize` | React-only | Native `<textarea>` in Vue |
| `BroadcastChannel` (for preview) | Requires same-origin server route | Tauri `emit`/`listen` IPC events between windows |

---

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| Workflow diagrams | `mermaid` (npm) | D3.js custom renderer | D3 requires building layout algorithm from scratch. Mermaid provides layout + rendering + export in one API call. |
| Workflow diagrams | `mermaid` (npm) | `@vue-flow/core` | Vue Flow is an interactive graph editor (~300KB). Overkill for read-only workflow visualization. |
| ERD rendering | Custom Skia overlay | vue-erd / JointJS | PenBoard renders ERDs on canvas (zoom, pan, selection). DOM-based ERD creates split rendering. |
| Preview hot reload | Tauri IPC events | BroadcastChannel | BroadcastChannel needs same-origin. Tauri windows communicate via IPC events natively. |
| External URL opening | `@tauri-apps/plugin-opener` | `@tauri-apps/plugin-shell` | Opener is the recommended modern replacement per Tauri v2 docs. |
| Data binding reactivity | Vue `computed` + `watch` | Pinia / Vuex | OpenPencil uses Vue native reactivity, not a state library. Stay consistent. |
| Preview window | Tauri `WebviewWindow` | Open in external browser only | In-app preview provides better UX with IPC hot reload. External browser as fallback. |

---

## Installation

```bash
# One new production dependency
bun add mermaid@^11.13.0

# Tauri plugin (if not already in upstream)
# In src-tauri/Cargo.toml, add:
# tauri-plugin-opener = "2"
# In JS:
bun add @tauri-apps/plugin-opener
```

### Tauri Capabilities Configuration

Add to `src-tauri/capabilities/default.json`:
```json
{
  "permissions": [
    "opener:default",
    "core:webview:allow-create-webview-window"
  ]
}
```

- `opener:default` -- allows opening URLs in system browser
- `core:webview:allow-create-webview-window` -- allows creating preview windows

---

## Version Compatibility Matrix

| Package | Compatible With | Notes |
|---------|-----------------|-------|
| `mermaid@^11.13.0` | Vue 3, Vite, TypeScript 5.x | Ships own types. Dynamic import for lazy loading. |
| `mermaid@^11.13.0` | Tauri v2 (system WebView) | Uses SVG rendering only (flowchart type). No WebGL dependency. |
| `@tauri-apps/plugin-opener@^2.x` | Tauri v2 | Official plugin, maintained by Tauri team. |
| `@ai-sdk/vue@^3.x` | Vue 3 (already in upstream) | Chat hooks for AI panel. |
| `@modelcontextprotocol/sdk@^1.27` | (already in upstream via @open-pencil/mcp) | v2 expected Q1 2026 -- stay on v1.x for stability. |

---

## Migration-Specific Notes: React to Vue Patterns

Since all 9 extensions were originally built in React, here are the critical translation patterns:

### State Management Translation

```
React (PenBoard v1.1)          →  Vue 3 (PenBoard v2.0)
───────────────────────           ──────────────────────
useState(x)                    →  ref(x)
useRef(x)                      →  ref(x) (no .current needed)
useMemo(() => ..., [deps])     →  computed(() => ...)
useCallback(fn, [deps])        →  fn (no memoization wrapper needed)
useEffect(() => ..., [])       →  onMounted(() => ...)
useEffect(() => ..., [dep])    →  watch(dep, () => ...)
Zustand create()               →  defineStore() or composable
Zustand useStore(selector)     →  computed(() => store.field)
```

### Component Translation

```
React (PenBoard v1.1)          →  Vue 3 (PenBoard v2.0)
───────────────────────           ──────────────────────
shadcn/ui Dialog               →  Reka UI Dialog
shadcn/ui Select               →  Reka UI Select
shadcn/ui Popover              →  Reka UI Popover
shadcn/ui Separator            →  Reka UI Separator
dangerouslySetInnerHTML         →  v-html directive
className={cn(...)}            →  :class="tv({...})" (Tailwind Variants)
```

### Canvas Integration Translation

```
React (PenBoard v1.1)              →  Vue 3 (PenBoard v2.0)
───────────────────────               ──────────────────────
use-canvas-sync.ts hook           →  @open-pencil/core SceneGraph subscriptions
SkiaEngine.syncFromDocument()      →  SceneGraph.on('node:updated', ...)
resolveNodeForCanvas()             →  Pipeline step before SkiaRenderer
canvas-sync-lock.ts               →  SceneGraph event system (already prevents loops)
RenderNode[] flattening            →  SceneGraph.flatten() or equivalent
```

---

## Stack Summary by Extension

| Extension | New Deps | Integration Point | Complexity |
|-----------|----------|-------------------|------------|
| 1. Connections | 0 | PenDocument model + SceneGraph events | Medium |
| 2. Entities + ERD | 0 | Custom Skia renderer + Vue panels | High |
| 3. Data binding | 0 | Node model + resolver function | Medium |
| 4. Context annotations | 0 | Node model + textarea | Low |
| 5. Preview | 0-1 plugin | Tauri WebviewWindow + HTML generator | High |
| 6. Workflow | 1 (mermaid) | Vue composable + bottom panel | Medium |
| 7. MCP extensions | 0 | defineTool() additions to registry | Medium |
| 8. Component args | 0 | Node model + resolution pipeline | Medium |
| 9. Storyboard UI | 0 | Reka UI panels | Medium |

**Total new production dependencies: 1 (mermaid)**
**Total new Tauri plugins: 0-1 (opener, if not already present)**

---

## Sources

### HIGH Confidence
- [OpenPencil GitHub Repository](https://github.com/open-pencil/open-pencil) -- README, monorepo structure, tech stack confirmed
- [OpenPencil PLAN.md](https://github.com/open-pencil/open-pencil/blob/master/PLAN.md) -- Architecture, @open-pencil/core details, feature roadmap
- [OpenPencil AGENTS.md](https://github.com/open-pencil/open-pencil/blob/master/AGENTS.md) -- Tool system architecture, defineTool() pattern, ALL_TOOLS registry
- [OpenPencil v0.10.0 Release](https://github.com/open-pencil/open-pencil/releases/tag/v0.10.0) -- Latest features, MCP architecture, agent support
- [Tauri v2 File System Plugin](https://v2.tauri.app/plugin/file-system/) -- @tauri-apps/plugin-fs v2.4.5
- [Tauri v2 Opener Plugin](https://v2.tauri.app/plugin/opener/) -- @tauri-apps/plugin-opener for external URLs
- [Tauri v2 WebviewWindow API](https://v2.tauri.app/reference/javascript/api/namespacewebviewwindow/) -- Multi-window creation
- [Tauri v2 Sidecar/Shell](https://v2.tauri.app/develop/sidecar/) -- Process spawning for MCP stdio
- [Mermaid npm](https://www.npmjs.com/package/mermaid) -- v11.13.0, latest stable
- [Reka UI](https://reka-ui.com) -- Vue 3 headless components, 6.1K stars, 590K+ weekly downloads
- [@ai-sdk/vue npm](https://www.npmjs.com/package/@ai-sdk/vue) -- v3.0.116+, Vercel AI SDK Vue integration
- [@modelcontextprotocol/sdk npm](https://www.npmjs.com/package/@modelcontextprotocol/sdk) -- v1.27.1, stable
- [Tailwind Variants npm](https://www.npmjs.com/package/tailwind-variants) -- v3.2.2
- [@vueuse/core npm](https://www.npmjs.com/package/@vueuse/core) -- v14.2.1
- [Hono npm](https://www.npmjs.com/package/hono) -- v4.12.8 (used by @open-pencil/mcp)
- PenBoard v1.1 codebase -- All 9 extension implementations verified via direct inspection

### MEDIUM Confidence
- [Vue 3 Reactivity API](https://vuejs.org/api/reactivity-core.html) -- shallowReactive, computed, watch patterns
- [Tauri MCP Plugin Ecosystem](https://github.com/P3GLEG/tauri-plugin-mcp) -- Community patterns for MCP in Tauri
- [@hono/mcp npm](https://www.npmjs.com/package/@hono/mcp) -- v0.2.4, Streamable HTTP transport

### LOW Confidence
- OpenPencil internal @open-pencil/core API surface -- could not inspect source directly; inferred from PLAN.md + AGENTS.md + release notes. Actual SceneGraph/SkiaRenderer extension API needs verification during implementation.

---

*Stack research for: PenBoard v2.0 Upstream Alignment -- Stack additions beyond OpenPencil v1.0*
*Researched: 2026-03-23*
