# Requirements: PenBoard

**Defined:** 2026-03-17
**Core Value:** Visual design canvas + storyboard intelligence with data-driven design

## v1.1 Requirements (Completed)

All 19 v1.1 requirements shipped. See MILESTONES.md for details.

## v2.0 Requirements

Requirements for v2.0 Upstream Alignment milestone. Port all PenBoard extensions from React/Electron/Nitro into upstream OpenPencil v1.0 (Vue 3/Tauri 2/@open-pencil/core).

### Foundation & Rebrand

- [x] **FORK-01**: Fork upstream OpenPencil v1.0, re-brand to PenBoard (app name, package, window titles, icons)
- [x] **FORK-02**: Extend SceneGraph schema with PenBoard metadata (connections[], dataEntities[], per-node context/dataBinding)
- [x] **FORK-03**: .pb migration tool imports v1.1 JSON files into v2.0 Kiwi binary format preserving all extension data
- [x] **FORK-04**: Tauri capabilities configured for all PenBoard permissions (fs, dialog, opener, webview)

### Screen Connections

- [x] **CONN-01**: User can create/edit/delete connections between frames via property panel
- [x] **CONN-02**: Canvas displays connection badges on connected frames
- [x] **CONN-03**: Connection highlight mode dims non-connected elements and shows navigation indicators
- [x] **CONN-04**: Navigate modal displays all connections from/to current page

### Data Entities + ERD

- [x] **ENT-01**: User can create/edit/delete data entities with typed fields (9 types) via Notion-like table UI
- [x] **ENT-02**: ERD page type renders entity tables and relation edges with cardinality markers
- [x] **ENT-03**: Entity CRUD triggers events for dependent features (data binding cascade)

### Data Binding

- [x] **BIND-01**: User can bind ERD entities to UI components via data source selector
- [x] **BIND-02**: Canvas renders sample rows from bound entity data
- [x] **BIND-03**: Field mapping UI allows mapping entity fields to component slots
- [x] **BIND-04**: Deleting an entity cascades cleanup of all data bindings referencing it

### Context Annotations

- [x] **CTX-01**: User can view/edit AI context textarea for any selected element in property panel
- [x] **CTX-02**: Context annotations injected into AI generation/chat prompts
- [x] **CTX-03**: Context persists through undo/redo, copy/paste, save/reload

### Interactive HTML Preview

- [x] **PREV-01**: User can preview current frame as interactive HTML in Tauri WebviewWindow
- [x] **PREV-02**: Clicking connected elements navigates to target screen in preview
- [x] **PREV-03**: Preview renders live sample data from bound entities
- [x] **PREV-04**: Preview runs isolated in Tauri window with no access to main app state

### Workflow Visualization

- [x] **WF-01**: Workflow panel displays auto-generated Mermaid diagram from connections and entity relationships
- [x] **WF-02**: Focus mode filters diagram to current page context
- [x] **WF-03**: Diagram auto-updates when connections/bindings change

### MCP Extensions

- [x] **MCP-01**: MCP tools for connection CRUD, entity management, data binding operations
- [x] **MCP-02**: MCP tool for preview generation
- [x] **MCP-03**: MCP tool for context read/write on any node
- [x] **MCP-04**: MCP tool for workflow export (Mermaid text/SVG)
- [x] **MCP-05**: MCP workspace tools (flow/doc CRUD, format-flow, project-context)
- [x] **MCP-06**: MCP server runs as standalone sidecar binary compatible with Claude Code/Codex/Gemini CLI

### Component Arguments

- [x] **ARG-01**: Components support 5 argument types (text/number/boolean/select/color) with default values
- [x] **ARG-02**: Component instances bind argument values via drag-connect or property panel
- [x] **ARG-03**: Argument resolution pipeline resolves bound values before canvas rendering

### Storyboard UI Polish

- [x] **UI-01**: Page tabs show type icons (screen/erd/component)
- [x] **UI-02**: Canvas context menu includes PenBoard-specific actions (connect, bind data, set context)
- [x] **UI-03**: Cross-platform E2E tests for all 9 extension categories

## Future Requirements

Deferred beyond v2.0. Tracked but not in current roadmap.

### Collaboration

- **COLLAB-01**: Multiple users can edit simultaneously
- **COLLAB-02**: Real-time cursor presence indicators

### Component States

- **STATE-01**: Components support variant states (hover, active, disabled)
- **STATE-02**: State transitions can be previewed

### Responsive

- **RESP-01**: Responsive breakpoints for different screen sizes
- **RESP-02**: Components adapt layout per breakpoint

## Out of Scope

| Feature | Reason |
|---------|--------|
| CRDT sync for PenBoard extensions | Upstream Yjs handles base canvas; extensions ship local-only first |
| Live database connection | Breaks local-first model, high complexity |
| Two-way data binding | Over-engineering for design tool |
| Editable workflow canvas | Workflow is derived view, not a design surface |
| Animation transitions | Separate feature, deferred |
| Custom PenBoard logo | Cosmetic, not functional priority |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| FORK-01 | Phase 10 | Complete |
| FORK-02 | Phase 10 | Complete |
| FORK-03 | Phase 10 | Complete |
| FORK-04 | Phase 10 | Complete |
| CONN-01 | Phase 12 | Complete |
| CONN-02 | Phase 12 | Complete |
| CONN-03 | Phase 12 | Complete |
| CONN-04 | Phase 12 | Complete |
| ENT-01 | Phase 13 | Complete |
| ENT-02 | Phase 13 | Complete |
| ENT-03 | Phase 13 | Complete |
| BIND-01 | Phase 14 | Complete |
| BIND-02 | Phase 14 | Complete |
| BIND-03 | Phase 14 | Complete |
| BIND-04 | Phase 14 | Complete |
| CTX-01 | Phase 11 | Complete |
| CTX-02 | Phase 11 | Complete |
| CTX-03 | Phase 11 | Complete |
| PREV-01 | Phase 16 | Complete |
| PREV-02 | Phase 16 | Complete |
| PREV-03 | Phase 16 | Complete |
| PREV-04 | Phase 16 | Complete |
| WF-01 | Phase 17 | Complete |
| WF-02 | Phase 17 | Complete |
| WF-03 | Phase 17 | Complete |
| MCP-01 | Phase 18 | Complete |
| MCP-02 | Phase 18 | Complete |
| MCP-03 | Phase 18 | Complete |
| MCP-04 | Phase 18 | Complete |
| MCP-05 | Phase 18 | Complete |
| MCP-06 | Phase 18 | Complete |
| ARG-01 | Phase 15 | Complete |
| ARG-02 | Phase 15 | Complete |
| ARG-03 | Phase 15 | Complete |
| UI-01 | Phase 19 | Complete |
| UI-02 | Phase 19 | Complete |
| UI-03 | Phase 19 | Complete |

**Coverage:**

- v2.0 requirements: 37 total
- Mapped to phases: 37
- Unmapped: 0

---

*Requirements defined: 2026-03-17*
*Last updated: 2026-03-23 after v2.0 roadmap creation (37/37 requirements mapped)*
