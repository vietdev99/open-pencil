# Project Research Summary

**Project:** PenBoard v2.0 Upstream Alignment
**Domain:** React+Electron design tool migration to Vue 3+Tauri 2+@open-pencil/core
**Researched:** 2026-03-23
**Confidence:** MEDIUM

## Executive Summary

PenBoard v2.0 is a platform migration: porting 9 storyboard extension categories (screen connections, data entities, data binding, context annotations, interactive HTML preview, workflow visualization, MCP tools, component arguments, storyboard UI) from a React/Electron/Nitro codebase into upstream OpenPencil v1.0 which runs on Vue 3, Tauri 2, and `@open-pencil/core`. This is not a feature-discovery exercise — all features exist and work in PenBoard v1.1. The research focus is how each feature maps to the new platform, what changes are required, and in what order to minimize rework. Total estimated effort is 18-29 developer-days across 10 phases with approximately 40-45 new files and 15 modified files.

The recommended approach treats this as a structured port with clear architectural boundaries. Most business logic (~70% of the codebase) consists of framework-agnostic pure functions that port with minimal changes. The hard parts are three architectural mismatches that must be resolved in Phase 1 before any extension porting begins: (1) PenBoard's nested JSON/Zustand model vs OpenPencil's flat `Map<id, SceneNode>` event-driven model, (2) PenBoard's custom `SkiaEngine.syncFromDocument()` pipeline vs upstream's Yoga-based rendering with no equivalent injection point, and (3) Electron's unrestricted process model vs Tauri's deny-by-default capability system. Getting any of these three wrong causes cascading rewrites across all 9 extensions.

The critical stack addition is minimal: only `mermaid@^11.13.0` and optionally `@tauri-apps/plugin-opener` are needed beyond the upstream stack. Everything else uses existing upstream infrastructure. Two features require complete architecture redesign (not just porting): Interactive HTML Preview (Nitro server routes → Tauri WebviewWindow + IPC) and MCP Server (Nitro HTTP mode → standalone sidecar binary via `bun build --compile`). These two must be designed from scratch, not ported line-by-line from v1.1.

## Key Findings

### Recommended Stack

OpenPencil v1.0 already provides the complete foundation: Vue 3, Tauri 2, `@open-pencil/core` (SkiaRenderer, Yoga WASM, Kiwi binary codec, SceneGraph with nanoevents), Reka UI, Tailwind CSS v4, VueUse, Vercel AI SDK, `@open-pencil/mcp` with 90+ tools via `defineTool()` pattern, Yjs+Trystero P2P collaboration, Vitest+Playwright test suite. PenBoard v2.0 needs almost nothing on top of this.

**Core technology additions:**

- `mermaid@^11.13.0`: workflow diagram rendering — no upstream equivalent, 2.9M weekly downloads, single npm install delivers layout + rendering + SVG export in one API call
- `@tauri-apps/plugin-opener@^2.x`: open preview HTML in system browser — Tauri v2's recommended replacement for Electron's `shell.openExternal()` (verify if already in upstream before adding)

**What NOT to add:** Any React library, Zustand, shadcn/ui, Nitro/h3, Electron, ReactFlow, JointJS/vue-erd, Prisma/SQLite, BroadcastChannel for cross-window preview, or custom formula engines. All of these either have upstream equivalents or are anti-patterns in the new stack.

The React-to-Vue migration has well-documented mechanical translations: `useState` → `ref()`, `useMemo` → `computed()`, `useEffect([])` → `onMounted()`, `useEffect([dep])` → `watch(dep, fn)`, Zustand → Pinia `defineStore()`, shadcn/ui → Reka UI, `lucide-react` → `lucide-vue-next`. For state management: use `shallowRef()` + `triggerRef()` for document data (never `reactive()` which proxies thousands of nested objects). See STACK.md for complete translation tables.

### Expected Features

All 9 extension categories are required for PenBoard v2.0 to be a viable product — none are deferrable because they all exist and work in v1.1.

**Must have (table stakes — core storyboard identity):**

- Screen connections — without this, PenBoard is just another design tool
- Data entities + ERD — second pillar of storyboard intelligence (Notion-like entity tables + ERD visualization)
- Component arguments — rich typed props (text/number/boolean/select/color) with drag-connect binding
- MCP server core — AI-native editor requires external LLM integration via 90+ tools

**Should have (differentiators beyond upstream OpenPencil):**

- Interactive HTML preview — live navigable prototype with screen navigation and data binding
- Workflow visualization — auto-generated Mermaid flowcharts from connections + entities
- Context annotations — per-element AI context descriptions for agent-guided design
- MCP storyboard tools — workspace, format-flow, project-context, layered design tools

**Architecture dependency order (critical path):**

```text
Component Arguments --> Data Entities --> Data Binding --> Interactive Preview
Screen Connections --+-------------------------------> Workflow Visualization
                     |
                     Context Annotations (parallel, no hard deps)
                     |
                     MCP Extensions (last — wraps all feature APIs)
                     Storyboard UI Polish (last — composes all panels)
```

**Defer to post-v2.0:**

- CRDT sync for PenBoard extensions — upstream Yjs/Trystero handles base canvas; extensions ship local-only first and add CRDT integration as a future enhancement

### Architecture Approach

The deepest architectural difference is the data model. PenBoard uses a nested JSON tree with immutable Zustand updates. OpenPencil uses a flat mutable `Map<id, SceneNode>` with event-driven rendering. Document-level metadata (connections, entities) extends the Kiwi binary schema at the document root level — stored in `DocumentMetadata`, not per-node. Per-node extensions (dataBinding, context) add optional fields to `SceneNode`. The rendering pipeline gains two new resolution steps inserted before the draw pass, producing immutable overlay maps rather than mutating the SceneGraph.

**Major components:**

1. `@open-pencil/core` SceneGraph — extend with `DocumentMetadata` (connections[], dataEntities[]) and new SceneNode fields (context?, dataBinding?). Add new typed events: connection:created, entity:updated, etc.
2. `@open-pencil/core` SkiaRenderer — add `resolveDataBindings()` and `resolveArguments()` steps before draw pass; add ERD page type delegation (ErdRenderer replaces standard draw for erd pages); add connection badge overlays.
3. `@open-pencil/core` ToolDef registry — add 8 new PenBoard-specific ToolDef files (connections, entities, data-binding, context, preview, workflow, workspace, format-flow). They automatically appear in MCP, AI chat, and CLI.
4. Vue 3 composables — thin reactive wrappers over SceneGraph event subscriptions using `shallowRef` + `triggerRef` pattern (never `reactive()` for document data). SceneGraph is THE source of truth — no dual-store patterns.
5. Tauri desktop layer — extend Kiwi schema, build .pb → .openpencil migration tool, add `capabilities/penboard.json` for all required permissions, implement MCP as standalone sidecar binary.

Data binding resolution produces an immutable `Map<nodeId, ResolvedProperties>` consulted by the renderer — it never mutates the SceneGraph, which would trigger infinite event loops and corrupt CRDT sync.

### Critical Pitfalls

1. **Vue Proxy breaks structuredClone for undo/redo** — Use `toRaw()` before every `structuredClone()` call. First Ctrl+Z crashes with `DataCloneError`. 30-minute fix once identified but catastrophic if shipped. Address in Phase 1 (Foundation).

2. **Deep Vue reactivity on PenDocument causes 10x performance regression** — Use `shallowRef()` + `triggerRef()` for all document stores, never `reactive()`. A 200-node document with deep reactivity creates thousands of Proxy wrappers and drops canvas rendering to under 10fps. Follow upstream's `shallowReactive`/`shallowRef` pattern throughout.

3. **Custom SkiaEngine has no API match in @open-pencil/core** — PenBoard's `syncFromDocument()` pipeline injection points (data binding, arguments) have no equivalent hooks in upstream. Must map to upstream's extension points before porting any canvas-touching extension. Affects 5 of 9 extensions.

4. **Tauri IPC permission model silently blocks features** — Tauri denies all permissions by default. Create `capabilities/penboard.json` listing all required permissions before feature porting begins. Features work in `tauri dev` but silently fail in production builds on all platforms. Missing permissions produce no helpful error message.

5. **HTML Preview requires complete architecture redesign** — v1.1's Nitro server routes + BroadcastChannel + `window.open()` cannot be ported to Tauri. Redesign: Tauri secondary WebviewWindow, HTML passed via IPC, Tauri event system for hot reload. Original `use-preview.ts` must be rewritten from scratch.

6. **MCP server cannot run as Nitro route in Tauri** — Tauri has no bundled Node.js. Build MCP server as standalone sidecar binary via `bun build --compile` targeting all 3 platforms. OpenPencil `packages/mcp` pattern needs a sidecar build target. Rust-native MCP servers have known compatibility issues with Claude Desktop.

7. **.pb JSON format incompatible with Kiwi binary** — Extend the Kiwi codec schema with PenBoard-specific fields, build a `pb-to-openpencil` migration tool, preserve `.pb` import as a read path. Without this, existing user files lose all connections, entities, and bindings on upgrade.

## Implications for Roadmap

Based on combined research from all 4 files, the suggested 10-phase build order is:

### Phase 1: Foundation — SceneGraph + Data Model Extension

**Rationale:** Every extension depends on SceneGraph metadata fields and type definitions. The three CRITICAL architectural mismatches must be resolved here before any feature work. Getting foundation wrong causes cascading rewrites across all 9 extensions.

**Delivers:** Extended Kiwi schema (connections[], dataEntities[], per-node fields), DocumentMetadata type, .pb migration tool, Tauri `capabilities/penboard.json`, Vue store patterns (shallowRef + triggerRef + toRaw wrapper for history), monorepo import boundaries + TypeScript project references.

**Avoids:** Pitfalls: deep reactivity (P2), Tauri permissions (P4), file format data loss (P7), monorepo import breakage (P8), structuredClone proxy crash (P12).

### Phase 2: Context Annotations — Pattern Validation

**Rationale:** Simplest extension (~780 LOC in v1.1, 30% logic / 40% AI / 30% UI). Validates the SceneGraph extension pattern and Vue composable pattern cheaply before investing in 5-8 day features. If the extension pattern is wrong, you discover it here rather than mid-ERD-renderer.

**Delivers:** `context` field on SceneNode, `set_context`/`get_context` ToolDefs, `ContextSection.vue`, AI chat `buildContextString()` integration.

**Avoids:** Pitfall 14 (SceneGraph event-driven vs imperative model — establishes subscription pattern).

### Phase 3: Screen Connections — Core Storyboard Feature

**Rationale:** The primary differentiator of PenBoard (~470 LOC, LOW complexity). Required by Interactive Preview (screen navigation) and Workflow Visualization (flow graph). First canvas-touching extension — establishes the connection badge overlay pattern.

**Delivers:** ScreenConnection CRUD on SceneGraph, `manage_connections` ToolDef, `ConnectionSection.vue`, `NavigatePanel.vue`, `FlowToolbar.vue`, connection badge overlays in renderer.

**Avoids:** Pitfall 3 (SkiaEngine API mismatch — first canvas rendering test with the overlay pattern).

### Phase 4: Data Entities + ERD — Second Core Pillar

**Rationale:** Required by Data Binding (Phase 5). ERD renderer is the highest-complexity canvas work (~1,490 LOC total, HIGH complexity). Introduces the page type delegation pattern. ERD implemented as overlay on regular page (not separate renderer), using SceneGraph entity nodes.

**Delivers:** DataEntity/DataField/DataRow types, entity CRUD + events on SceneGraph, `manage_entities` ToolDef, `ErdRenderer` overlay, `DataPanel.vue`, `DataEntityTable.vue`, ERD page routing.

**Avoids:** Pitfall 15 (ERD page type has no upstream equivalent — overlay approach avoids new page type requirement).

### Phase 5: Data Binding — Resolution Pipeline

**Rationale:** Depends on Data Entities (Phase 4). Establishes the resolver-overlay pattern that the renderer consumes. Required by Interactive Preview for sample data injection. The pure resolver (~390 LOC) ports with minimal changes.

**Delivers:** `DataBindingResolver` (Map<nodeId, ResolvedProperties>), renderer integration, `data_binding` ToolDef, `DataBindingSection.vue`, `useDataBinding` composable, cascade-delete logic on entity deletion.

**Avoids:** SceneGraph mutation anti-pattern for temporary display values (produces overlay map instead).

### Phase 6: Component Arguments — Typed Props System

**Rationale:** Independent of Phases 3-5 but benefits from established renderer extension patterns (~800 LOC, MEDIUM complexity). Pure logic layer (107 LOC, `argument-apply.ts`) ports with zero changes.

**Delivers:** ComponentArgument/ArgumentBinding types, argument resolution in render pipeline, argument ToolDefs, `ArgumentPanel.vue`, drag-connect overlay, Pinia store for argument CRUD.

**Avoids:** Pitfall 16 (upstream instance model conflict — study upstream component/instance API first).

### Phase 7: Interactive HTML Preview — Full Preview System

**Rationale:** Requires Connections (navigation), Data Binding (sample data), Arguments (rich component preview). HTML generation engine (~1,748 LOC across 5 files) is 100% portable pure string building. Only transport layer requires redesign.

**Delivers:** `PreviewHtmlGenerator` in packages/core/src/preview/, navigation injector, data resolver, `generate_preview` ToolDef, Tauri secondary WebviewWindow implementation, Tauri IPC hot reload.

**Avoids:** Pitfalls 5 (preview sandbox — WebviewWindow + IPC, no Nitro) and 13 (cross-window communication via Tauri events, not BroadcastChannel).

### Phase 8: Workflow Visualization — Mermaid Diagrams

**Rationale:** Requires Connections (Phase 3) and Entities (Phase 4). Graph builder and Mermaid generator (~200 LOC combined) are 100% portable pure functions. Low risk after canvas patterns are established.

**Delivers:** `WorkflowGraphBuilder`, `MermaidGenerator`, `export_workflow` ToolDef, `WorkflowPanel.vue` with lazy-loaded Mermaid, SVG/PNG export.

**Uses:** `mermaid@^11.13.0` (the only new npm dependency in the entire project).

**Avoids:** Pitfall 11 (Mermaid WebKitGTK — use `mermaid.render()` SVG string API, pre-resolve CSS custom properties to hex before generating SVG).

### Phase 9: MCP Workspace Tools — Full Agent Integration

**Rationale:** MCP wraps all other features. Workspace tools (format_flow, project-context, flow/doc CRUD) depend on Connections for topology-aware layout. Sidecar binary infrastructure needed before MCP can run.

**Delivers:** `FileSystem` abstraction in packages/core, workspace ToolDefs, `format_flow` ToolDef, `get_project_context` ToolDef, Tauri sidecar build pipeline via `bun build --compile`, MCP install/uninstall into Claude Code/Codex/Gemini CLI configs.

**Avoids:** Pitfall 6 (MCP server cannot run as Nitro route — sidecar binary approach).

### Phase 10: Storyboard UI Polish — Integration + E2E Tests

**Rationale:** UI polish and cross-feature integration is best done last when all data flows are stable. Page tab type icons, canvas context menu PenBoard items, and connection highlight mode fine-tuning are low-risk cleanup.

**Delivers:** Page tab type icons (screen/erd/component), canvas context menu PenBoard extensions, connection highlight mode, Playwright E2E tests for all 9 extensions on all 3 platforms.

**Avoids:** Pitfall 10 (cross-platform WebView rendering — CI screenshot matrix from Phase 3 onwards, WebKitGTK Linux testing).

### Phase Ordering Rationale

- **Foundation first** because 5 of the 6 CRITICAL pitfalls manifest in foundation-layer code. Wrong foundation → cascading rewrites.
- **Context Annotations second** as a cheap pattern validator (1-2 days) before investing in 5-8 day features.
- **Connections before Entities** because connections are the primary storyboard differentiator. Entities are independent but ERD uses connections for relation edges.
- **Data Binding after Entities** because binding references entity field IDs — entities must exist first.
- **Preview after Binding** because preview without data binding shows placeholder data, defeating its value proposition.
- **MCP last** because it wraps all feature APIs — incomplete features yield incomplete tool definitions.
- **Polish last** because cross-feature UI interactions require all data layers to be stable first.

### Research Flags

Phases likely needing deeper research during planning:

- **Phase 1 (Foundation):** @open-pencil/core internal Kiwi schema API and SceneGraph extension hooks are LOW confidence (source not directly inspectable). Run a spike to verify extension mechanism before committing to approach.
- **Phase 4 (ERD):** ERD page type implementation approach (overlay vs SceneGraph nodes) depends on upstream's actual rendering extension points. Validate against real @open-pencil/core source before detailed planning.
- **Phase 6 (Component Arguments):** Upstream's component/instance model may conflict with PenBoard's 5-type argument system. Study upstream API before committing to implementation.
- **Phase 9 (MCP Sidecar):** `bun build --compile` targeting Windows/macOS/Linux with MCP stdio transport needs a proof-of-concept spike. Verify Claude Desktop compatibility before Phase 9 planning.

Phases with standard patterns (skip research-phase):

- **Phase 2 (Context Annotations):** Trivial model extension + Vue composable. Well-documented patterns.
- **Phase 5 (Data Binding):** Pure resolver function + resolver-overlay pattern fully designed in ARCHITECTURE.md.
- **Phase 8 (Workflow Visualization):** Pure functions + Mermaid npm — straightforward, well-documented library.
- **Phase 10 (UI Polish):** Mechanical Vue SFC rewrites with Reka UI mapping documented in STACK.md.

## Confidence Assessment

| Area | Confidence | Notes |
| --- | --- | --- |
| Stack | HIGH | OpenPencil v1.0 stack confirmed from public repo, PLAN.md, AGENTS.md, release notes. Only 1 new npm dependency (mermaid). Tauri plugins verified against official Tauri 2 docs. Vue 3 reactivity patterns verified against official Vue docs. |
| Features | MEDIUM | All 9 features exist in v1.1 (verified by direct source inspection). Vue 3/Pinia porting patterns are HIGH confidence. Upstream @open-pencil/core feature parity for component/instance system is MEDIUM (inferred from public docs, not source). |
| Architecture | MEDIUM | SceneGraph event model and Kiwi codec structure confirmed from PLAN.md + AGENTS.md + release notes. SkiaRenderer extension API (hooks for custom resolution steps, ERD page delegation) is LOW confidence — cannot inspect source. Architecture recommendations are design proposals, not verified patterns. |
| Pitfalls | MEDIUM-HIGH | Vue 3 pitfalls (deep reactivity, proxy/structuredClone, composable mental model) verified against official Vue 3 docs. Tauri pitfalls (permissions, preview sandbox, MCP sidecar) verified against Tauri 2 docs and community GitHub issues. @open-pencil/core-specific pitfalls (SkiaEngine mismatch, page type model) are MEDIUM confidence. |

**Overall confidence:** MEDIUM

### Gaps to Address

- **@open-pencil/core SceneGraph public API:** Must be verified by cloning the repo and reading source before Phase 1 begins. Key unknowns: does SceneGraph expose pre-render hooks? Does SkiaRenderer support custom overlay layers? What is the Kiwi schema extension mechanism? This gap is the single highest-risk unknown.
- **Upstream component/instance model:** How does @open-pencil/core implement component properties and instance overrides? Does it follow Figma's model exactly? This determines how PenBoard's 5 ComponentArgument types map to upstream. Study before Phase 6 design.
- **Tauri sidecar + bun compile for MCP:** Build a proof-of-concept spike (suggest during Phase 1) to validate `bun build --compile` produces a functional MCP stdio server on all 3 target platforms before Phase 9 depends on it.
- **Yoga layout vs PenBoard layout engine differences:** Before Phase 3 (first canvas feature), run a visual regression test comparing key v1.1 documents in both layout engines. Document differences and decide which adjustments to make in migrated designs.
- **ERD page type implementation approach:** Confirm whether @open-pencil/core's SkiaRenderer supports a "replace draw" delegation point (Option A) or whether ERD must be implemented as standard SceneGraph nodes with custom rendering hints (Option B). Determines Phase 4 implementation significantly.

## Sources

### Primary (HIGH confidence)

- [OpenPencil GitHub Repository](https://github.com/open-pencil/open-pencil) — README, monorepo structure, tech stack
- [OpenPencil PLAN.md](https://github.com/open-pencil/open-pencil/blob/master/PLAN.md) — SceneGraph, Kiwi codec, Yoga WASM, tool system architecture
- [OpenPencil AGENTS.md](https://github.com/open-pencil/open-pencil/blob/master/AGENTS.md) — ToolDef registry, defineTool() pattern, ALL_TOOLS
- [OpenPencil v0.10.0 Release](https://github.com/open-pencil/open-pencil/releases/tag/v0.10.0) — SceneGraph events, worker offloading, ACP agents
- [Tauri v2 File System Plugin](https://v2.tauri.app/plugin/file-system/) — permission model, scope configuration
- [Tauri v2 Capabilities](https://v2.tauri.app/security/capabilities/) — deny-by-default security model
- [Tauri v2 Sidecar](https://v2.tauri.app/develop/sidecar/) — external binary embedding, target triple naming
- [Tauri v2 WebviewWindow API](https://v2.tauri.app/reference/javascript/api/namespacewebviewwindow/) — multi-window creation
- [Tauri v2 Opener Plugin](https://v2.tauri.app/plugin/opener/) — external URL opening
- [Vue 3 Reactivity Advanced](https://vuejs.org/api/reactivity-advanced) — shallowRef, triggerRef, toRaw
- [Vue 3 Composables](https://vuejs.org/guide/reusability/composables.html) — composable patterns
- [Vue 3 Performance Guide](https://vuejs.org/guide/best-practices/performance) — shallowRef for large data
- [Pinia Official Docs](https://pinia.vuejs.org/) — Vue state management
- [Reka UI](https://reka-ui.com) — Vue 3 headless components (Vue port of Radix UI)
- [mermaid npm](https://www.npmjs.com/package/mermaid) — v11.13.0, workflow diagrams
- PenBoard v1.1 source code — all 9 extension implementations verified by direct inspection

### Secondary (MEDIUM confidence)

- [OpenPencil vs Penpot Comparison](https://openpencil.dev/guide/comparison) — flat Map architecture, Yoga layout
- [Tauri v2 IPC / Calling Rust](https://v2.tauri.app/develop/calling-rust/) — command system and invoke() protocol
- [Tauri v2 Isolation Pattern](https://v2.tauri.app/concept/inter-process-communication/isolation/) — iframe sandbox limitations
- [WebKitGTK instability discussions](https://github.com/orgs/tauri-apps/discussions/8524) — Linux rendering concerns
- [Tauri Node.js Sidecar](https://v2.tauri.app/learn/sidecar-nodejs/) — Node.js as external binary
- [Vue 3 for React developers](https://blog.logrocket.com/vue-3-react-developers-side-by-side-comparison-demos/) — side-by-side comparison
- [Vercel AI SDK Vue integration](https://ai-sdk.dev/) — official Vue 3 parity since AI SDK v5
- [Electron to Tauri PoC](https://developer.mamezou-tech.com/en/blogs/2025/12/01/porting-an-electron-app-to-tauri2/) — real-world migration experience

### Tertiary (LOW confidence)

- [ZSeven-W/openpencil CLAUDE.md](https://github.com/ZSeven-W/openpencil/blob/main/CLAUDE.md) — fork monorepo structure (inferred, not primary @open-pencil/core source)
- [Yoga layout engine](https://github.com/facebook/yoga) — general performance claims (not verified against PenBoard's custom engine)
- [Mermaid SSR without browser](https://blogo.timok.deno.net/posts/mermaid-ssr-renderer) — alternative rendering (not needed unless WebKitGTK issues materialize)

---

*Research completed: 2026-03-23*
*Ready for roadmap: yes*
