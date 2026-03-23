# Roadmap: PenBoard — Storyboard Design Tool

## Overview

PenBoard is a fork of OpenPencil (MIT, CanvasKit/Skia) extended with storyboard intelligence: screen connections, data entities, shared views, and design tokens. The app is local-only and file-based (.pb files).

## Milestones

- ✅ **v1.0 PenBoard MVP** — Phases 1-4 (shipped 2026-03-17)
- ✅ **v1.1 Data-Driven Design** — Phases 5-9 (shipped 2026-03-21)
- 🚧 **v2.0 Upstream Alignment** — Phases 10-19 (in progress)

## Phases

<details>
<summary>v1.0 PenBoard MVP (Phases 1-4) — SHIPPED 2026-03-17</summary>

- [x] Phase 1: Clone, Rebrand & Verify (5/5 plans) — completed 2026-03-16
- [x] Phase 2: Storyboard Connections & Data Entities (3/3 plans) — completed 2026-03-16
- [x] Phase 3: Shared Components & Design Tokens (5/5 plans) — completed 2026-03-16
- [x] Phase 4: E2E Tests & Polish (3/3 plans) — completed 2026-03-17

Full details: [milestones/v1.0-ROADMAP.md](milestones/v1.0-ROADMAP.md)

</details>

<details>
<summary>v1.1 Data-Driven Design (Phases 5-9) — SHIPPED 2026-03-21</summary>

- [x] Phase 5: Data Binding (3/3 plans)
- [x] Phase 6: Context & AI (2/2 plans)
- [x] Phase 7: Interactive Preview (4/4 plans)
- [x] Phase 7.1: Canvas Zoom Performance (2/2 plans)
- [x] Phase 7.2: Canvas Offthread Sync (3/3 plans)
- [x] Phase 7.3: Tile-Based Rendering (0 plans - deferred)
- [x] Phase 8: Workflow Visualization (2/2 plans)
- [x] Phase 9: MCP Integration (2/2 plans)
- [x] Phase 9.1: PenBoard Workspace (2/2 plans)

</details>

### 🚧 v2.0 Upstream Alignment (In Progress)

**Milestone Goal:** Re-align with upstream OpenPencil v1.0 by forking fresh (Vue 3 + Tauri 2 + @open-pencil/core) and porting all 9 PenBoard extension categories.

- [x] **Phase 10: Foundation** - Fork upstream, re-brand, extend SceneGraph schema, .pb migration tool, Tauri capabilities (completed 2026-03-23)
- [x] **Phase 11: Context Annotations** - Per-element AI context as cheapest SceneGraph extension pattern validator (completed 2026-03-23)
- [x] **Phase 12: Screen Connections** - Connection CRUD, canvas badges, highlight mode, navigate modal (completed 2026-03-23)
- [x] **Phase 13: Data Entities & ERD** - Entity management, ERD page rendering, entity events (completed 2026-03-23)
- [x] **Phase 14: Data Binding** - Entity-to-component binding, sample data rendering, field mapping, cascade cleanup (completed 2026-03-23)
- [x] **Phase 15: Component Arguments** - 5 argument types, drag-connect binding, resolution pipeline (completed 2026-03-23)
- [x] **Phase 16: Interactive Preview** - Tauri WebviewWindow preview with navigation and live data (completed 2026-03-23)
- [x] **Phase 17: Workflow Visualization** - Auto-generated Mermaid diagrams from connections and entities (completed 2026-03-23)
- [x] **Phase 18: MCP Extensions** - All MCP tools + standalone sidecar binary for external agents (completed 2026-03-23)
- [x] **Phase 19: Storyboard UI Polish** - Page tab icons, context menu extensions, cross-platform E2E tests (completed 2026-03-23)

## Phase Details

### Phase 10: Foundation

**Goal**: PenBoard v2.0 codebase exists as a working fork of upstream OpenPencil v1.0 with all extension metadata fields in place and existing .pb files importable
**Depends on**: Nothing (first phase of v2.0)
**Requirements**: FORK-01, FORK-02, FORK-03, FORK-04

**Success Criteria** (what must be TRUE):

  1. App launches as "PenBoard" with correct branding (window title, package name, about dialog) on all 3 platforms
  2. SceneGraph schema includes connections[], dataEntities[] at document level and context/dataBinding fields on SceneNode -- verified by creating a document with these fields and re-opening it
  3. A v1.1 .pb JSON file can be imported into v2.0 and opened without losing any connections, entities, or bindings
  4. Tauri capabilities allow file system access, dialog, opener, and webview operations -- verified by a test that exercises each permission in a production build (not just dev mode)

**Plans:** 4/4 plans complete

Plans:
- [x] 10-01-PLAN.md — Fork upstream v0.10.0, set up dev environment, spike SceneGraph extension mechanism
- [ ] 10-02-PLAN.md — Full rebrand (OpenPencil -> PenBoard) + Tauri capabilities configuration
- [ ] 10-03-PLAN.md — Create packages/penboard/ with PenBoard types + extend SceneGraph schema
- [ ] 10-04-PLAN.md — .pb JSON file importer (auto-detect + flatten + preserve metadata) + MCP sidecar PoC

### Phase 11: Context Annotations

**Goal**: Users can attach AI-readable context notes to any element, and those notes flow into AI prompts
**Depends on**: Phase 10 (SceneGraph extension pattern must be established)
**Requirements**: CTX-01, CTX-02, CTX-03

**Success Criteria** (what must be TRUE):

  1. User can select any element and see/edit a context textarea in the property panel
  2. Context notes are included in AI generation and chat prompts (observable in AI behavior)
  3. Context notes survive undo/redo, copy/paste, and file save/reload without loss

**Plans:** 2/2 plans complete

Plans:
- [ ] 11-01-PLAN.md — Context composables + ContextTab.vue property panel UI + collect-context utility
- [ ] 11-02-PLAN.md — AI system prompt context injection + collectContext unit tests (TDD)

### Phase 12: Screen Connections

**Goal**: Users can connect screens into navigable flows with visual feedback on canvas
**Depends on**: Phase 10 (SceneGraph connections[] field must exist)
**Requirements**: CONN-01, CONN-02, CONN-03, CONN-04

**Success Criteria** (what must be TRUE):

  1. User can create, edit, and delete connections between frames via the property panel
  2. Connected frames display badge overlays on canvas showing connection count and direction
  3. Activating highlight mode dims unconnected elements and shows navigation arrows between connected frames
  4. Navigate modal lists all incoming and outgoing connections for the current page with click-to-jump

**Plans:** 3/3 plans complete

Plans:
- [ ] 12-01-PLAN.md — Connection geometry math (TDD) + useConnections composable + CanvasKit drawing functions
- [ ] 12-02-PLAN.md — ConnectionSection.vue property panel + ConnectionNavigateModal.vue + EditorStore state
- [ ] 12-03-PLAN.md — SkiaRenderer pipeline integration + canvas hit testing + BFS flow highlight

### Phase 13: Data Entities & ERD

**Goal**: Users can define data models via Notion-like tables and visualize them as an ERD diagram
**Depends on**: Phase 10 (SceneGraph dataEntities[] field must exist)
**Requirements**: ENT-01, ENT-02, ENT-03

**Success Criteria** (what must be TRUE):

  1. User can create, edit, and delete data entities with typed fields (9 types) in a Notion-like table UI
  2. ERD page renders entity tables with relation edges and cardinality markers
  3. Entity CRUD operations emit events that dependent features (data binding) can subscribe to for cascade updates

**Plans:** 3/3 plans complete

Plans:
- [ ] 13-01-PLAN.md — Extend types + metadata store field/row CRUD + events + useDataEntities composable
- [ ] 13-02-PLAN.md — DataPanel.vue floating dialog + EntityTable + FieldEditor (Notion-like table UI)
- [ ] 13-03-PLAN.md — SkiaErdRenderer + ERD page rendering + canvas interaction + PagesPanel ERD creation

### Phase 14: Data Binding

**Goal**: Users can bind data entities to UI components so designs render with real sample data
**Depends on**: Phase 13 (entities must exist before they can be bound), Phase 10
**Requirements**: BIND-01, BIND-02, BIND-03, BIND-04

**Success Criteria** (what must be TRUE):

  1. User can select a component and bind an ERD entity to it via a data source selector
  2. Bound components on canvas render sample rows from the entity data instead of placeholder content
  3. User can map specific entity fields to component slots via a field mapping UI
  4. Deleting an entity cascades cleanup of all data bindings referencing it (no dangling bindings)

**Plans:** 3/3 plans complete

Plans:
- [ ] 14-01-PLAN.md — Pure resolve function + binding utilities + useDataBinding composable (TDD)
- [ ] 14-02-PLAN.md — DataBindingSection.vue + DataSourcePickerModal.vue + DesignPanel wiring
- [ ] 14-03-PLAN.md — Canvas rendering integration via RenderOverlays text overrides

### Phase 15: Component Arguments

**Goal**: Reusable components support typed arguments that instances can bind and override
**Depends on**: Phase 10 (SceneGraph must support argument fields on component nodes)
**Requirements**: ARG-01, ARG-02, ARG-03

**Success Criteria** (what must be TRUE):

  1. Component definitions can declare arguments of 5 types (text, number, boolean, select, color) with default values
  2. Component instances can bind argument values via drag-connect gesture or property panel input
  3. Bound argument values resolve correctly before canvas rendering (instance shows overridden values, not defaults)

**Plans:** 3/3 plans complete

Plans:
- [ ] 15-01-PLAN.md — Pure argument resolution + utilities + useComponentArguments composable (TDD)
- [ ] 15-02-PLAN.md — ArgumentDefinitionSection.vue + ArgumentValuesSection.vue + DesignPanel wiring
- [ ] 15-03-PLAN.md — Canvas rendering integration via RenderOverlays argument overrides + drag-connect state

### Phase 16: Interactive Preview

**Goal**: Users can preview their designs as interactive HTML prototypes in a separate Tauri window
**Depends on**: Phase 12 (connections for navigation), Phase 14 (data binding for sample data), Phase 15 (arguments for component rendering)
**Requirements**: PREV-01, PREV-02, PREV-03, PREV-04

**Success Criteria** (what must be TRUE):

  1. User clicks Preview and sees the current frame rendered as interactive HTML in a Tauri WebviewWindow
  2. Clicking connected elements in the preview navigates to the target screen
  3. Preview renders live sample data from bound entities (tables show entity rows, dropdowns show options)
  4. Preview window runs isolated -- no access to main app state or file system (Tauri security model)

**Plans:** 2/2 plans complete

Plans:
- [x] 16-01-PLAN.md — Pure preview HTML generator + data resolver + navigation + toolbar (packages/penboard)
- [x] 16-02-PLAN.md — usePreview composable + Tauri WebviewWindow + TabBar button + hot reload

### Phase 17: Workflow Visualization

**Goal**: Users can see an auto-generated diagram of their entire screen flow and data relationships
**Depends on**: Phase 12 (connections form the flow graph), Phase 13 (entities form the data layer)
**Requirements**: WF-01, WF-02, WF-03

**Success Criteria** (what must be TRUE):

  1. Workflow panel displays a Mermaid diagram showing screen-to-screen connections and entity relationships
  2. Focus mode filters the diagram to show only the current page's connections
  3. Diagram auto-updates when connections or data bindings change (no manual refresh needed)

**Plans:** 2/2 plans complete

Plans:
- [ ] 17-01-PLAN.md — Pure workflow graph-builder + mermaid-generator + workflow-export (TDD)
- [ ] 17-02-PLAN.md — use-workflow composable + WorkflowPanel.vue + EditorView layout wiring

### Phase 18: MCP Extensions

**Goal**: External AI agents can access all PenBoard capabilities via MCP tools running as a standalone sidecar binary
**Depends on**: Phase 12, Phase 13, Phase 14, Phase 15, Phase 16, Phase 17 (wraps all feature APIs)
**Requirements**: MCP-01, MCP-02, MCP-03, MCP-04, MCP-05, MCP-06

**Success Criteria** (what must be TRUE):

  1. MCP client can perform connection CRUD, entity management, and data binding operations via tools
  2. MCP client can trigger preview generation and receive confirmation
  3. MCP client can read/write context annotations on any node
  4. MCP client can export workflow diagram as Mermaid text or SVG
  5. MCP server runs as a standalone sidecar binary installable into Claude Code, Codex, and Gemini CLI configs

**Plans:** 3/3 plans complete

Plans:
- [ ] 18-01-PLAN.md — PenBoard MCP tools (entities, connections, bindings, context, preview, workflow) + browser handlers
- [ ] 18-02-PLAN.md — Workspace MCP tools (flows, docs, project-context) + FlowTab UI
- [ ] 18-03-PLAN.md — Standalone sidecar binary (stdio transport, build script, Tauri shell scope, CLI configs)

### Phase 19: Storyboard UI Polish

**Goal**: All storyboard features are polished with consistent UI, context menu integration, and cross-platform E2E test coverage
**Depends on**: Phase 18 (all features must be stable before polish and E2E)
**Requirements**: UI-01, UI-02, UI-03

**Success Criteria** (what must be TRUE):

  1. Page tabs display type-specific icons (screen, erd, component) for instant visual identification
  2. Canvas context menu includes PenBoard-specific actions (connect to, bind data, set context) that function correctly
  3. Playwright E2E tests cover all 9 extension categories and pass on macOS, Windows, and Linux

**Plans:** 3/3 plans complete

Plans:
- [ ] 19-01-PLAN.md — Page tab type icons + canvas context menu PenBoard actions
- [ ] 19-02-PLAN.md — E2E tests for categories 1-5 (context, connections, entities, binding, arguments)
- [ ] 19-03-PLAN.md — E2E tests for categories 6-9 (preview, workflow, MCP, UI polish) + cross-platform config

## Progress

**Execution Order:**
Phases execute in numeric order: 10 -> 11 -> 12 -> 13 -> 14 -> 15 -> 16 -> 17 -> 18 -> 19
Note: Phase 11 validates the SceneGraph extension pattern before heavier features. Phase 15 is independent of 12-14 but benefits from established patterns. Phase 16 requires 12+14+15. Phase 18 wraps all features. Phase 19 is final polish.

| Phase | Milestone | Plans Complete | Status | Completed |
| ----- | --------- | -------------- | ------ | --------- |
| 1. Clone, Rebrand & Verify | v1.0 | 5/5 | Complete | 2026-03-16 |
| 2. Storyboard Connections & Data Entities | v1.0 | 3/3 | Complete | 2026-03-16 |
| 3. Shared Components & Design Tokens | v1.0 | 5/5 | Complete | 2026-03-16 |
| 4. E2E Tests & Polish | v1.0 | 3/3 | Complete | 2026-03-17 |
| 5. Data Binding | v1.1 | 3/3 | Checkpoint | - |
| 6. Context & AI | v1.1 | 2/2 | Complete | 2026-03-18 |
| 7. Interactive Preview | v1.1 | 4/4 | Complete | 2026-03-19 |
| 7.1 Canvas Zoom Performance | v1.1 | 2/2 | Complete | 2026-03-23 |
| 7.2 Canvas Offthread Sync | v1.1 | 3/3 | Complete | 2026-03-20 |
| 7.3 Tile-Based Rendering | v1.1 | — | Complete | 2026-03-20 |
| 8. Workflow Visualization | v1.1 | 2/2 | Complete | 2026-03-20 |
| 9. MCP Integration | v1.1 | 2/2 | Complete | 2026-03-20 |
| 9.1 PenBoard Workspace | v1.1 | 2/2 | Complete | 2026-03-23 |
| 10. Foundation | 4/4 | Complete    | 2026-03-23 | - |
| 11. Context Annotations | 2/2 | Complete    | 2026-03-23 | - |
| 12. Screen Connections | 3/3 | Complete    | 2026-03-23 | - |
| 13. Data Entities & ERD | 3/3 | Complete    | 2026-03-23 | - |
| 14. Data Binding | 3/3 | Complete    | 2026-03-23 | - |
| 15. Component Arguments | 3/3 | Complete    | 2026-03-23 | - |
| 16. Interactive Preview | 2/2 | Complete    | 2026-03-23 | - |
| 17. Workflow Visualization | 2/2 | Complete    | 2026-03-23 | - |
| 18. MCP Extensions | 3/3 | Complete    | 2026-03-23 | - |
| 19. Storyboard UI Polish | 3/3 | Complete    | 2026-03-23 | - |
