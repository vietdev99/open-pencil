# Feature Landscape: PenBoard v2.0 Upstream Alignment

**Domain:** Porting 9 extension categories from React/Electron/Nitro (v1.1) to Vue 3/Tauri 2/@open-pencil/core (v2.0)
**Researched:** 2026-03-23
**Overall Confidence:** MEDIUM (Vue 3/Tauri 2 patterns well-documented; upstream @open-pencil/core API specifics need runtime verification)

---

## Context: What We Are Porting

PenBoard v1.1 has 9 extension categories built on top of OpenPencil v0.4.1 (React). The target is OpenPencil v1.0 (Vue 3 + Tauri 2 + @open-pencil/core). This is NOT a feature-discovery exercise -- all features are already implemented and working. The research focus is: **how does each feature category map to Vue 3 + Tauri 2 patterns, what is the porting complexity, and what order minimizes rework?**

### Source Codebase Metrics (v1.1)

| Category | Files | LOC (approx) | Pure Logic vs UI |
|----------|-------|---------------|------------------|
| 1. Screen Connections | 5 | ~470 | 60% logic, 40% UI |
| 2. Data Entities + ERD | 7 | ~1,490 | 50% logic, 30% canvas, 20% UI |
| 3. Data Binding | 6 | ~820 | 70% logic, 30% UI |
| 4. Context Annotations | 4 | ~780 | 30% logic, 40% AI, 30% UI |
| 5. Interactive Preview | 8 | ~1,850 | 80% logic, 20% hooks |
| 6. Workflow Visualization | 5 | ~530 | 50% logic, 50% UI |
| 7. MCP Extensions | 12 | ~2,100 | 95% logic, 5% transport |
| 8. Component Arguments | 5 | ~800 | 50% logic, 50% UI |
| 9. Storyboard UI | 6 | ~1,520 | 10% logic, 90% UI |

---

## Table Stakes

Features that MUST be ported for PenBoard v2.0 to be a viable product. Without these, v2.0 is a downgrade from v1.1.

| Feature | Why Expected | Complexity | Porting Notes |
|---------|------------|------------|---------------|
| Screen Connections | Core storyboard value proposition. Users connect screens to define flows. Without this PenBoard = just another design tool. | Low | Document-level `connections[]` array. Store actions are pure CRUD -- translate Zustand to Pinia/composable. UI component (connection-section) translates 1:1 from React to Vue SFC. |
| Data Entities + ERD | Second pillar of storyboard intelligence. Notion-like entity tables + ERD visualization. | High | Three sub-systems: (a) entity CRUD store (~480 LOC), (b) ERD page type + SkiaErdRenderer (~660 LOC canvas code), (c) data-entity-table UI. The ERD renderer talks directly to CanvasKit -- must adapt to @open-pencil/core's SceneGraph/SkiaRenderer API. |
| Component Arguments | Rich components with typed props (text/number/boolean/select/color) and drag-connect binding. | Medium | Pure logic layer (argument-apply.ts ~107 LOC) is framework-agnostic. UI sections (argument-section ~385 LOC, argument-values-section ~153 LOC) need React-to-Vue rewrite. Rendering pipeline integration (resolveArguments step) depends on @open-pencil/core's node resolution hook. |
| MCP Server Core | AI-native editor requires MCP server for external LLM integration. Upstream already has @open-pencil/mcp with 26 tools -- we add PenBoard-specific tools on top. | Medium | Upstream @open-pencil/mcp already handles base tools (batch_design, node CRUD, layout, variables). PenBoard-specific additions (~2,100 LOC across 12 tools) are mostly pure functions operating on document model. Transport layer (stdio + HTTP) can reuse upstream. Tauri changes: no Nitro server, MCP runs as sidecar or Tauri command. |
| Data Binding | Entity-to-component field mapping for sample data rendering. | Medium | Core resolver (resolve-data-binding.ts ~277 LOC) is a pure function. binding-utils.ts (~113 LOC) also pure. UI section (~239 LOC) needs React-to-Vue. Key risk: must integrate into @open-pencil/core's render pipeline (called between argument-apply and variable-resolution). |

## Differentiators

Features that set PenBoard apart from upstream OpenPencil. Not expected in a generic design tool, but define PenBoard's identity.

| Feature | Value Proposition | Complexity | Porting Notes |
|---------|------------------|------------|---------------|
| Interactive HTML Preview | Live, navigable HTML preview of designs with resolved data bindings, semantic HTML, CSS variables, and screen navigation. Opens in browser/Tauri window. | High | The largest single feature: preview-html-generator.ts (~998 LOC) is a complete HTML/CSS rendering engine. preview-navigation.ts (~301 LOC) handles screen-to-screen navigation via connections. preview-data-resolver.ts (~215 LOC) injects entity sample data. In Tauri 2: no Nitro server to POST HTML to -- must use Tauri's `WebviewWindow` API or `data:` URI in system browser. The HTML generation itself is framework-agnostic (pure string building). |
| Workflow Visualization | Auto-generated Mermaid flowcharts from screen connections + entity relationships. Focus mode filters to current page context. | Low | graph-builder.ts and mermaid-generator.ts are pure functions -- no framework dependency. UI panel (~277 LOC) uses mermaid.js directly. Vue 3 has `vue-mermaid-render` and `vue-mermaid-string` packages. Minimal porting effort on logic; UI rewrite is straightforward SFC conversion. |
| Context Annotations | Per-element AI-generated or user-written context descriptions. Used by AI agents to understand design intent. | Low | Node property `aiContext?: string` on PenNodeBase. context-panel.tsx (~576 LOC) is mostly UI + one AI suggest call. Store action is a single `updateNode({aiContext})`. MCP tool (context.ts ~101 LOC) reads/writes the property. The AI call uses Vercel AI SDK in v2.0 (replaces custom fetch to Nitro). |
| MCP Storyboard Tools | PenBoard-specific MCP tools: connections, entities, data-binding, context, preview, workflow, workspace, format-flow, project-context. | Medium | All tool implementations are pure functions on PenDocument. No framework dependency. Transport adapts from Nitro SSE to Tauri sidecar stdio. The ~2,100 LOC of tool logic ports with minimal changes -- just update document model imports. |

## Anti-Features

Features to explicitly NOT build in v2.0 porting phase.

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Custom preview server (Nitro-based) | Tauri 2 has no Nitro server. Building a custom HTTP server defeats the purpose of migrating to Tauri. | Use Tauri `WebviewWindow` API to open preview in a new native window with `data:text/html` or local temp file. |
| Electron-specific IPC patterns | v2.0 targets Tauri 2, not Electron. Don't carry over `electronAPI.*` bridge patterns. | Use Tauri `invoke()` commands and `@tauri-apps/api` event system. |
| React-style hooks (useState, useEffect, useCallback) | v2.0 is Vue 3. Don't transliterate React hooks 1:1. | Use Vue Composition API: `ref()`, `computed()`, `watch()`, `watchEffect()`, `onMounted()`. Extract logic into composables (`use*.ts`). |
| Zustand store architecture | Vue 3 ecosystem uses different state patterns. | Use Pinia stores (official Vue state management) or upstream's `shallowReactive`/`shallowRef` composable pattern -- follow whatever @open-pencil/core v1.0 uses. |
| Nitro API routes for AI | v2.0 uses Vercel AI SDK which has Vue 3 feature parity (SSE streaming, typed tool invocations). | Use `@ai-sdk/vue` composables (`useChat`, `useCompletion`) with Tauri backend proxy or direct API calls. |
| P2P sync for PenBoard extensions | Upstream v1.0 has Trystero/Yjs collaboration. Don't try to make PenBoard extensions work with CRDT sync in initial port. | Ship local-only first. Add CRDT integration as future enhancement once base features work. |

---

## Feature Dependencies

```
1. Screen Connections  (foundation -- no deps)
        |
        v
2. Data Entities + ERD  (no dep on connections, but shares page system)
        |
        v
3. Data Binding  (REQUIRES: Data Entities for entity references)
        |
        v
4. Context Annotations  (no hard dep, but richer with entity context)
        |
        v
5. Interactive Preview  (REQUIRES: Connections for navigation, Data Binding for data resolution)
        |
        v
6. Workflow Visualization  (REQUIRES: Connections for flow graph, Entities for data flow edges)

8. Component Arguments  (foundation -- no deps, but enriches Data Binding)
        |
        v
3. Data Binding  (uses Component Arguments for slot discovery)

7. MCP Extensions  (REQUIRES: all above features to expose their tools)

9. Storyboard UI  (REQUIRES: Connections, Data Binding, Arguments -- these are the panel sections)
```

### Critical Path

```
Component Arguments --> Data Entities --> Data Binding --> Interactive Preview
                              |                                     |
Screen Connections ──────────────────────────────────> Workflow Viz
                              |
                     Context Annotations (parallel)
                              |
                     MCP Extensions (last -- wraps all features)
                              |
                     Storyboard UI (last -- composes all panel sections)
```

---

## Detailed Porting Analysis Per Category

### 1. Screen Connections

**Current implementation:**
- Type: `ScreenConnection` in pen.ts (7 fields: id, sourceElementId, sourcePageId, targetPageId, targetFrameId, triggerEvent, transitionType)
- Store: `document-store-connections.ts` (78 LOC) -- CRUD actions on `document.connections[]`
- UI: `connection-section.tsx` (195 LOC) -- dropdown to pick target page, trigger event selector
- Canvas: Badge overlay on connected elements (in skia-renderer)
- MCP: `connections.ts` (99 LOC) -- add/remove/list connection tools

**Vue 3 porting approach:**
- Types: Copy as-is (TypeScript interfaces are framework-agnostic)
- Store: Convert to Pinia store action or composable function. Pattern: `useConnectionStore` with `addConnection()`, `removeConnection()`, `getConnectionsForElement()`. Straightforward -- Zustand `set()` becomes Pinia `$patch()` or direct reactive mutation.
- UI: Rewrite as `ConnectionSection.vue` SFC. `useState` -> `ref()`. `Select` component -> Reka UI `Select`. Template syntax replaces JSX.
- Canvas: Badge rendering integrates with @open-pencil/core's overlay system (need to verify how upstream handles custom overlays)
- MCP: Pure functions, copy with minimal changes to document model imports

**Complexity: LOW** -- ~470 LOC total, mostly CRUD + simple UI. Estimated effort: 1-2 days.

---

### 2. Data Entities + ERD

**Current implementation:**
- Types: `DataEntity`, `DataField`, `DataRow`, `DataFilter`, `DataSort`, `DataView` in data-entity.ts (85 LOC)
- Store: `document-store-data.ts` (479 LOC) -- entity CRUD, field CRUD, row CRUD, view management, relation edges
- ERD: `skia-erd-renderer.ts` (658 LOC) -- custom CanvasKit renderer for table nodes with relation arrows
- UI: `data-entity-table.tsx` (275 LOC) -- Notion-like inline editing table
- Page type: `PenPage.type = 'erd'` routes to ERD renderer instead of normal canvas
- MCP: `entities.ts` (279 LOC) -- full entity CRUD tools

**Vue 3 porting approach:**
- Types: Copy as-is
- Store: Convert to Pinia. The entity store has complex operations (field reorder, row filter/sort, relation cascade delete). Use Pinia composition store (`defineStore` with setup function) for cleaner complex logic.
- ERD Renderer: **This is the hardest part.** The SkiaErdRenderer talks directly to CanvasKit surface, paint objects, and font metrics. In @open-pencil/core, rendering goes through SceneGraph + SkiaRenderer. Options:
  - (a) Register ERD as custom node types in @open-pencil/core's scene graph (cleanest, hardest)
  - (b) Render ERD as an overlay layer on top of core's canvas (pragmatic, may have z-order issues)
  - (c) Keep a separate CanvasKit surface for ERD pages (isolated, but duplicates WASM init)
  - **Recommendation: option (b)** -- overlay rendering. The ERD page is read-only (entities are edited in the table panel, not dragged on canvas). An overlay that draws table boxes + relation arrows on the core canvas surface is sufficient.
- UI: `data-entity-table.tsx` rewrites as Vue SFC. Consider using a Vue 3 table library (TanStack Table has Vue adapter) for inline editing, or keep custom implementation.
- MCP: Pure functions, minimal changes

**Complexity: HIGH** -- ~1,490 LOC, the ERD renderer is tightly coupled to CanvasKit APIs and requires integration with @open-pencil/core's rendering pipeline. Estimated effort: 5-8 days.

---

### 3. Data Binding

**Current implementation:**
- Types: `DataBinding`, `FieldMapping` in data-entity.ts (16 LOC)
- Node property: `PenNodeBase.dataBinding?: DataBinding`
- Resolver: `resolve-data-binding.ts` (277 LOC) -- pure function, walks tree, injects sample data into text nodes based on field mappings
- Utils: `binding-utils.ts` (113 LOC) -- auto-field-mapping builder
- UI: `data-binding-section.tsx` (239 LOC) -- entity selector dialog, field mapping display, unbind action
- Store: Actions in `document-store-data.ts` -- `setDataBinding()`, `clearDataBinding()`
- Pipeline position: After argument-apply, before variable-resolution in syncFromDocument
- MCP: `data-binding.ts` (96 LOC)

**Vue 3 porting approach:**
- Types: Copy as-is
- Resolver: **100% portable** -- pure function with no framework imports
- Utils: **100% portable**
- UI: Vue SFC rewrite. Dialog component -> Reka UI Dialog.
- Pipeline integration: This is the key challenge. The resolver must be called during @open-pencil/core's node resolution pipeline. Need to find the hook point in SceneGraph's `flattenNodes()` or equivalent step. If upstream supports custom resolution middleware, this is clean. If not, may need to patch the core or use a monkey-patched node transform.
- MCP: Pure functions, minimal changes

**Complexity: MEDIUM** -- Logic is clean and portable. Risk is in pipeline integration with @open-pencil/core. Estimated effort: 2-3 days.

---

### 4. Context Annotations

**Current implementation:**
- Node property: `PenNodeBase.aiContext?: string` (single string field)
- UI: `context-panel.tsx` (576 LOC) -- text editor with AI suggest button, markdown preview, page-level context aggregation with collapsible tree view
- AI: Calls `/api/ai/generate` for context suggestion (simple one-shot, no streaming)
- MCP: `context.ts` (101 LOC) -- get/set context tools, `project-context.ts` (369 LOC) -- aggregate project context

**Vue 3 porting approach:**
- Node property: Copy as-is
- UI: Vue SFC rewrite. The panel has moderate complexity (collapsible sections, markdown rendering, abort controller for AI calls). Use `vue-markdown` or `markdown-it` for rendering. AbortController pattern is identical in Vue 3.
- AI: Replace Nitro `/api/ai/generate` call with Vercel AI SDK's `useCompletion` composable or direct Tauri command that proxies to AI provider. The AI call is simple (non-streaming, single prompt+response).
- MCP: Pure functions

**Complexity: LOW** -- Simple property + UI panel. The AI call is the only framework-dependent part. Estimated effort: 1-2 days.

---

### 5. Interactive HTML Preview

**Current implementation:**
- Generator: `preview-html-generator.ts` (998 LOC) -- complete PenNode-to-HTML/CSS engine with icon resolution, variable CSS generation, semantic tags, CSP headers
- Navigation: `preview-navigation.ts` (301 LOC) -- generates JS for screen-to-screen navigation via connections
- Data resolver: `preview-data-resolver.ts` (215 LOC) -- resolves data bindings into preview HTML
- Toolbar: `preview-toolbar.ts` (151 LOC) -- preview toolbar overlay HTML/CSS/JS
- Semantic tags: `preview-semantic-tags.ts` (83 LOC) -- maps roles to HTML5 semantic elements
- Hook: `use-preview.ts` -- POSTs HTML to Nitro server, opens in new tab, debounced hot reload
- MCP: `preview.ts` (127 LOC) -- generate_preview tool

**Vue 3 + Tauri porting approach:**
- Generator: **100% portable** -- pure string concatenation, no framework imports. This is the bulk of the code (~1,748 LOC across 5 service files).
- Navigation: **100% portable** -- generates inline JS strings
- Data resolver: **100% portable**
- Transport (the hard part): In v1.1, preview HTML is POSTed to a Nitro API route, then served from that URL. In Tauri 2, there is no Nitro server. Options:
  - (a) Write HTML to temp file via Tauri fs API, open in system browser or `WebviewWindow`
  - (b) Use `data:text/html;base64,{encoded}` URI (size limit ~2MB in some browsers)
  - (c) Spawn a minimal HTTP server as Tauri sidecar for serving preview
  - **Recommendation: option (a)** -- temp file approach. `@tauri-apps/plugin-fs` writes to app cache dir, `@tauri-apps/plugin-shell` opens in default browser, or `WebviewWindow` opens a native preview window. Hot reload via file watcher + `WebviewWindow.eval()`.
- Hook: Rewrite as `usePreview()` composable. Replace `fetch()` POST with Tauri fs write. Replace `window.open()` with Tauri shell/window API.
- Security: Tauri's CSP is stricter than browser. Preview in a separate `WebviewWindow` with relaxed CSP for inline styles/scripts. Use Tauri's isolation pattern to prevent preview window from accessing main app IPC.

**Complexity: HIGH** -- While the HTML generation engine is portable, the transport mechanism (server vs file-based) requires redesign. Hot reload in a Tauri native window needs careful engineering. Estimated effort: 4-6 days.

---

### 6. Workflow Visualization

**Current implementation:**
- Graph builder: `graph-builder.ts` + `mermaid-generator.ts` (~200 LOC combined) -- pure functions that transform connections + entities into Mermaid syntax
- Export: `workflow-export.ts` (60 LOC) -- clipboard, SVG, PNG export
- Hook: `use-workflow.ts` (98 LOC) -- reactive diagram generation with debounce
- UI: `workflow-panel.tsx` (277 LOC) -- mermaid rendering, zoom/pan, focus mode toggle, export buttons
- MCP: `workflow.ts` (148 LOC) -- export_workflow tool

**Vue 3 porting approach:**
- Graph builder + mermaid generator: **100% portable** -- zero framework imports
- Export utils: **100% portable** -- browser APIs only (clipboard, canvas, blob)
- Hook: Convert to composable `useWorkflow()`. Zustand subscription -> `watch()` on Pinia store. Debounce via VueUse `useDebounceFn()`. Very clean mapping.
- UI: Vue SFC rewrite. Use `vue-mermaid-render` (actively maintained Vue 3 component) or raw `mermaid.render()` in an `onMounted` + `watch`. Zoom/pan via CSS transform (same pattern).
- MCP: Pure functions

**Complexity: LOW** -- Most code is framework-agnostic. UI is a contained panel with standard patterns. Estimated effort: 1-2 days.

---

### 7. MCP Extensions

**Current implementation (PenBoard-specific tools only):**
- `connections.ts` (99 LOC) -- connection CRUD tools
- `entities.ts` (279 LOC) -- entity CRUD tools
- `data-binding.ts` (96 LOC) -- binding tools
- `context.ts` (101 LOC) -- context annotation tools
- `preview.ts` (127 LOC) -- preview generation tool
- `workflow.ts` (148 LOC) -- workflow export tool
- `workspace.ts` (399 LOC) -- workspace-level operations
- `format-flow.ts` (480 LOC) -- format-flow design approach
- `project-context.ts` (369 LOC) -- aggregate project context

**Vue 3 + Tauri porting approach:**
- All tool implementations are **pure functions** operating on PenDocument model objects. They read document state, perform operations, return results. Zero framework dependency.
- Transport: Upstream @open-pencil/mcp already supports stdio + HTTP. PenBoard tools register alongside upstream tools. In Tauri 2, MCP server runs as:
  - (a) Tauri sidecar process with stdio transport (recommended for CLI agent integration)
  - (b) Tauri command that spawns MCP server on demand
  - (c) HTTP mode via `@tauri-apps/plugin-shell` spawning Node.js process
- Document sync: In v1.1, MCP tools access document via Nitro API (`/api/mcp/state`). In v2.0, Tauri commands can read/write the document store directly from Rust side, or tools use the same in-process document model when MCP server runs in the same Node.js context as the app.
- **Key risk**: If @open-pencil/mcp has a different tool registration API than PenBoard v1.1's `@modelcontextprotocol/sdk`, tool definitions may need reformatting. Verify upstream's tool schema before porting.

**Complexity: MEDIUM** -- Logic is portable, but transport and document access patterns change significantly. Estimated effort: 3-5 days.

---

### 8. Component Arguments

**Current implementation:**
- Types: `ComponentArgument`, `ArgumentBinding` in pen.ts
- Apply logic: `argument-apply.ts` (107 LOC) -- pure function, applies argument values to node properties
- Store: `document-store-components.ts` (156 LOC) -- argument CRUD, binding CRUD
- UI: `argument-section.tsx` (385 LOC) -- argument definition editor with type picker, default values, binding target selector
- UI: `argument-values-section.tsx` (153 LOC) -- argument value overrides on RefNode instances
- Pipeline: Arguments resolved in rendering pipeline between ref-resolution and variable-resolution

**Vue 3 porting approach:**
- Types: Copy as-is
- Apply logic: **100% portable** -- pure function
- Store: Convert to Pinia. Argument CRUD is simple -- add/remove/update on `FrameNode.arguments[]` and `FrameNode.argumentBindings{}`.
- UI: Vue SFC rewrite. The argument section has moderate complexity (drag-connect for binding target selection, type-dependent input rendering). Drag-connect pattern: use HTML5 drag API or VueDraggable for drag-to-target binding.
- Pipeline: Same risk as Data Binding -- must hook into @open-pencil/core's node resolution pipeline. Arguments are resolved by walking RefNode instances and applying bindings to cloned definition trees. If upstream has a `resolveRef()` hook, this integrates cleanly.

**Complexity: MEDIUM** -- Pure logic is portable. UI has moderate interaction complexity (drag-connect). Pipeline integration depends on @open-pencil/core's ref resolution API. Estimated effort: 2-4 days.

---

### 9. Storyboard-Specific UI

**Current implementation:**
- `connection-section.tsx` (195 LOC) -- connection editor in property panel
- `data-binding-section.tsx` (239 LOC) -- data binding editor in property panel
- `argument-section.tsx` (385 LOC) -- argument definition editor
- `argument-values-section.tsx` (153 LOC) -- argument overrides
- `data-entity-table.tsx` (275 LOC) -- inline entity table editor
- `workflow-panel.tsx` (277 LOC) -- workflow diagram panel
- `context-panel.tsx` (576 LOC) -- context annotation editor

**Vue 3 porting approach:**
This is NOT an independent feature -- it is the UI layer for all other categories. Each panel section listed above is the "UI" part of its parent category. Porting happens naturally as each category is ported.

**Key patterns for Vue 3 UI porting:**
1. **React `useState` + `useCallback`** -> Vue `ref()` + plain functions (or `computed()` for derived state)
2. **React `useEffect` with deps** -> Vue `watch()` or `watchEffect()`
3. **React conditional rendering `{condition && <Component />}`** -> Vue `v-if="condition"`
4. **React `map()` in JSX** -> Vue `v-for`
5. **shadcn/ui components** -> Reka UI equivalents (upstream's choice). Both are Radix-based, APIs are similar.
6. **Lucide React icons** -> Lucide Vue Next (`lucide-vue-next`)
7. **React i18n (`useTranslation`)** -> Vue i18n (`useI18n()`)
8. **Tailwind CSS** -> Same (v4 in both)

**Complexity: LOW-MEDIUM per section** -- Mechanical translation with known patterns. No architectural risk. Estimated effort: Included in each category above (not additive).

---

## MVP Recommendation: Porting Order

Based on dependency analysis, complexity, and value delivery:

### Phase A: Foundation Layer (no external deps)
1. **Component Arguments** (types + pure logic + store)
2. **Screen Connections** (types + store + simple UI)
3. **Data Entities** (types + store, defer ERD renderer)

**Rationale:** These three establish the document model extensions. All other features depend on at least one of these. Component Arguments first because it affects the rendering pipeline -- get that integration right early.

### Phase B: Binding Layer (depends on Phase A)
4. **Data Binding** (resolver + utils + store + UI)
5. **Context Annotations** (simple property + AI panel)

**Rationale:** Data Binding depends on Data Entities. Context Annotations are independent but quick -- bundle here to batch test the property panel extension pattern.

### Phase C: Visualization Layer (depends on Phase A+B)
6. **ERD Renderer** (canvas integration -- split from #2 because it's the hardest canvas piece)
7. **Workflow Visualization** (Mermaid panel)
8. **Interactive HTML Preview** (HTML generation + Tauri window)

**Rationale:** ERD renderer needs @open-pencil/core canvas integration figured out. Preview needs connections + data binding working. Workflow needs connections. All three produce visual output that validates the entire chain.

### Phase D: Integration Layer (depends on all above)
9. **MCP Extensions** (register all PenBoard tools)
10. **Storyboard UI polish** (final panel integration, cross-section interactions)

**Rationale:** MCP wraps everything else. UI polish is best done last when all data flows work.

### Estimated Total Effort

| Phase | Days | Risk |
|-------|------|------|
| A: Foundation | 5-8 | Low -- mostly CRUD + types |
| B: Binding | 3-5 | Medium -- pipeline integration |
| C: Visualization | 6-10 | High -- canvas API + Tauri window |
| D: Integration | 4-6 | Medium -- transport layer changes |
| **Total** | **18-29** | |

---

## React-to-Vue 3 Porting Patterns Reference

These are the mechanical translations that apply across ALL categories:

### State Management

| React (Zustand) | Vue 3 (Pinia/Composable) |
|-----------------|-------------------------|
| `const store = create((set, get) => ({...}))` | `defineStore('id', () => { const x = ref(); return { x } })` |
| `const val = useStore(s => s.val)` | `const store = useStore(); store.val` (or `storeToRefs(store)`) |
| `set({ field: newVal })` | `store.field = newVal` (reactive mutation) |
| `get().document` | `store.document` (direct access) |
| External subscription: `store.subscribe(cb)` | `watch(() => store.field, cb)` or `store.$subscribe(cb)` |

### Hooks to Composables

| React Hook | Vue 3 Composable |
|------------|-----------------|
| `useState(initial)` | `ref(initial)` |
| `useRef(initial)` | `ref(initial)` (no `.current` needed) |
| `useMemo(fn, deps)` | `computed(fn)` (auto-tracks deps) |
| `useCallback(fn, deps)` | Plain function (no memoization needed in Vue) |
| `useEffect(fn, deps)` | `watch(deps, fn)` or `watchEffect(fn)` |
| `useEffect(fn, [])` (mount) | `onMounted(fn)` |
| Custom `useFoo()` | `useFoo()` composable (same naming, different internals) |

### Component Patterns

| React | Vue 3 SFC |
|-------|-----------|
| `{items.map(i => <Item key={i.id} />)}` | `<Item v-for="i in items" :key="i.id" />` |
| `{show && <Panel />}` | `<Panel v-if="show" />` |
| `<Component {...props} />` | `<Component v-bind="props" />` |
| `children` prop | `<slot />` |
| `className={cn(...)}` | `:class="cn(...)"` |
| Event: `onClick={handler}` | Event: `@click="handler"` |

### UI Library Mapping

| shadcn/ui (React) | Reka UI (Vue 3) |
|-------------------|-----------------|
| `<Button>` | `<Button>` (similar API) |
| `<Select>` | `<Select>` (Radix-based, similar) |
| `<Dialog>` | `<Dialog>` |
| `<Switch>` | `<Switch>` |
| `<Tooltip>` | `<Tooltip>` |
| `lucide-react` | `lucide-vue-next` |

---

## Tauri 2 Adaptation Points

Features that require specific Tauri 2 adaptations (not just Vue 3 rewrites):

| Feature | Tauri 2 Adaptation | Approach |
|---------|-------------------|----------|
| Interactive Preview | No Nitro server to serve HTML | Write to temp file via `@tauri-apps/plugin-fs`, open in `WebviewWindow` or system browser |
| MCP Server | No Nitro for HTTP mode | Run as Tauri sidecar with stdio, or spawn with `@tauri-apps/plugin-shell` |
| AI Context Suggest | No Nitro API route | Use Tauri `invoke()` command that calls AI provider from Rust side, or use Vercel AI SDK client-side directly |
| Preview Hot Reload | No server-push mechanism | File watcher on temp file + `WebviewWindow.eval()` to reload, or Tauri event system |
| File I/O | No browser File API for .pb files | `@tauri-apps/plugin-dialog` for file picker + `@tauri-apps/plugin-fs` for read/write |

---

## Sources

### Vue 3 Patterns
- [Vue.js State Management](https://vuejs.org/guide/scaling-up/state-management.html) -- HIGH confidence
- [Pinia Official Docs](https://pinia.vuejs.org/) -- HIGH confidence
- [Vue 3 Composables](https://vuejs.org/guide/reusability/composables.html) -- HIGH confidence
- [Pinia Undo/Redo Plugin](https://github.com/wobsoriano/pinia-undo) -- MEDIUM confidence

### Tauri 2
- [Tauri 2 IPC / Calling Rust](https://v2.tauri.app/develop/calling-rust/) -- HIGH confidence
- [Tauri 2 Security / CSP](https://v2.tauri.app/security/csp/) -- HIGH confidence
- [Tauri 2 Isolation Pattern](https://v2.tauri.app/concept/inter-process-communication/isolation/) -- HIGH confidence

### Vue 3 Libraries
- [vue-mermaid-render](https://github.com/hojas/vue-mermaid-render) -- MEDIUM confidence (active, Vue 3)
- [Vue Flow](https://vueflow.dev/) -- MEDIUM confidence (for flow diagram patterns)
- [Vercel AI SDK Vue integration](https://ai-sdk.dev/) -- HIGH confidence (official Vue 3 parity since AI SDK 5)

### React-to-Vue Migration
- [Moving from React to Vue](https://dev.to/nikhilverma/switching-from-react-to-vue-heres-what-to-expect-5i8) -- MEDIUM confidence
- [Vue 3 vs React 2026](https://www.jamesrossjr.com/blog/vue-3-vs-react-2026) -- LOW confidence (opinion piece)

### OpenPencil Upstream
- [OpenPencil GitHub](https://github.com/open-pencil/open-pencil) -- HIGH confidence
- [OpenPencil PLAN.md](https://github.com/open-pencil/open-pencil/blob/master/PLAN.md) -- HIGH confidence
- [OpenPencil Comparison](https://openpencil.dev/guide/comparison) -- MEDIUM confidence
