---
phase: 18
slug: mcp-extensions
status: decided
created: 2026-03-23
requirements: [MCP-01, MCP-02, MCP-03, MCP-04, MCP-05, MCP-06]
---

# Phase 18 — MCP Extensions: Implementation Decisions

> Port v1.1 MCP tools + PenBoard Workspace exactly, adapted for Vue 3 + Tauri 2 + standalone sidecar binary architecture.

---

## Overarching Decision: Port v1.1

**All tool behavior and API follow v1.1 PenBoard (Phase 9 + Phase 9.1).** V1.1 MCP integration is already working with 20+ tools. Key architecture change: v2.0 uses **standalone sidecar binary** via `bun build --compile` (decided in Phase 10, PoC confirmed 110MB binary).

---

## Prior Decisions (from Phase 10)

These are locked — do NOT re-ask:

- **MCP server**: standalone sidecar binary via `bun build --compile` (NOT Nitro route)
- **Binary name**: `penboard-mcp`
- **Communication**: stdio + HTTP dual mode (same as v1.1)
- **Document access**: HTTP API to running PenBoard app for live sync
- **Framework**: Bun runtime for server, Vue 3 for client UI

---

## A. Data Binding & Entity Tools (MCP-01, MCP-05)

**Port from v1.1 Phase 9.** Key behaviors:

- **`manage_entities`** tool — action param: add_entity, update_entity, remove_entity, add_field, update_field, remove_field, add_row, update_row, remove_row, list_entities, get_entity
- **`manage_connections`** tool — action param: add_connection, update_connection, remove_connection, list_connections
- **`manage_data_binding`** tool — actions: set_binding (nodeId + entityId + fieldMappings), remove_binding (nodeId), list_bindings (pageId)
- **Tool design**: Grouped by domain with `action` param (not separate tools per operation)
- **Page type awareness**: `add_page` extended with `type` param for ERD/component pages

### v1.1 Reference Files

- `src/mcp/tools/` — All tool handler files
- `src/mcp/server.ts` — TOOL_DEFINITIONS array, handleToolCall switch

---

## B. Preview Tool (MCP-02)

**Port from v1.1 Phase 9.** Key behaviors:

- **Output**: Generate preview HTML server-side, return **URL** for agent to open
- **Scope param**: `pageId` (required) + optional `frameId`
- **Mode**: Static HTML snapshot — no hot reload. Each call generates fresh preview
- **Page type guard**: Only `screen` pages previewable (ERD/component pages return error)
- **Tool**: `generate_preview` with pageId + frameId params

### v1.1 Reference Files

- `src/mcp/tools/preview.ts` — Preview tool handler (if exists)
- `src/services/preview/preview-html-generator.ts` — `generatePreviewHTML()` function

---

## C. Context Tools (MCP-03)

**Port from v1.1 Phase 9.** Key behaviors:

- **`set_context`** — nodeId + context (string). Also supports pageId for page-level context
- **`get_context`** — nodeId or pageId. Returns context string + node name
- **Read via batch_get**: Already returns `context` field on nodes
- **Write via update_node**: Already supports `{ context: "..." }` partial merge

### v1.1 Reference Files

- `src/mcp/tools/context.ts` — Context tool handlers (if exists)
- `src/components/panels/ai-chat-handlers.ts` — `buildContextString()` usage pattern

---

## D. Workflow Export (MCP-04)

**Port from v1.1 Phase 9.** Key behaviors:

- **`export_workflow`** tool with `format` param: mermaid | svg | png
- **Optional `focusPageId`**: When provided, filters graph via `filterGraphByFocus()`
- **SVG/PNG rendering**: Server-side mermaid rendering via `@mermaid-js/mermaid-cli` or equivalent
- **SVG/PNG output**: Base64-encoded string in tool response

### v1.1 Reference Files

- `src/services/workflow/graph-builder.ts` — `buildWorkflowGraph()`, `filterGraphByFocus()`
- `src/services/workflow/mermaid-generator.ts` — `generateMermaid()`

---

## E. PenBoard Workspace — Flows & Docs (MCP-05, MCP-06)

**Port from v1.1 Phase 9.1.** Key behaviors:

### Workspace Directory Structure
- `.penboard/` at project root, alongside `.pb` file
- `.penboard/flows/*.md` — mermaid flow files (each flow = 1 markdown with mermaid + description)
- `.penboard/docs/*.md` — AI-generated context documents
- `.penboard/manifest.json` — index of all docs
- `.pb` file stores `workspace` field (relative path to project root)

### MCP Tools
- **`write_flow(name, content)`** — Write/update mermaid flow to `.penboard/flows/{name}.md`
- **`read_flow(name)`** — Read a flow file
- **`list_flows()`** — List all flow files
- **`write_doc(category, name, content)`** — Write context doc to `.penboard/docs/`
- **`read_doc(category, name)`** — Read context doc
- **`get_project_context()`** — Return full project context (all flows + docs summary)

### UI: Flow Tab
- **Top-level tabs**: Canvas / Flow — placed above toolbar
- **Flow tab content**: Single scrollable page aggregating all `.penboard/flows/*.md`
- **TOC navigation**: Table of contents at top with jump links
- **Each section**: Header + rendered Mermaid SVG + description text
- **View-only**: AI edits flows via MCP tools, not in UI

### Standalone Sidecar Binary (MCP-06)
- **`bun build --compile`** produces standalone binary (~110MB, confirmed by Phase 10 PoC)
- **Binary name**: `penboard-mcp`
- **Installation**: Configurable in Claude Code, Codex, Gemini CLI via `mcp.json`
- **Communication**: stdio mode for CLI tools, HTTP mode for IDE integrations

### v1.1 Reference Files

- `src/mcp/server.ts` — MCP server entry, tool definitions
- `src/mcp/document-manager.ts` — Document read/write/cache, live canvas sync
- `src/mcp/utils/node-operations.ts` — Page-aware operations
- `server/utils/mcp-sync-state.ts` — In-memory state + SSE broadcast pattern

---

## Code Context

### Files to Create (Phase 18)

| Purpose | Expected path |
|---------|---------------|
| Entity management tools | `server/api/ai/mcp-entities.ts` or `src/mcp/tools/entities.ts` |
| Connection management tools | `server/api/ai/mcp-connections.ts` or `src/mcp/tools/connections.ts` |
| Data binding tools | `server/api/ai/mcp-data-binding.ts` or `src/mcp/tools/data-binding.ts` |
| Preview tool | `server/api/ai/mcp-preview.ts` or `src/mcp/tools/preview.ts` |
| Workflow export tool | `server/api/ai/mcp-workflow.ts` or `src/mcp/tools/workflow.ts` |
| Context tools | `server/api/ai/mcp-context.ts` or `src/mcp/tools/context.ts` |
| Flow/doc tools | `src/mcp/tools/workspace.ts` |
| Standalone binary build | `scripts/build-mcp.ts` or build config |
| Flow tab UI | `src/components/FlowTab.vue` |

### v1.1 Reference Code (in PenBoard-v1-backup)

| Feature | v1.1 File |
|---------|-----------|
| MCP server | `src/mcp/server.ts` |
| Document manager | `src/mcp/document-manager.ts` |
| Tool handlers | `src/mcp/tools/` (all files) |
| Node operations | `src/mcp/utils/node-operations.ts` |
| Preview integration | `server/api/preview/` |
| Sync state | `server/utils/mcp-sync-state.ts` |

---

## Deferred Ideas

1. **MCP resource subscriptions** (SSE notifications) — complexity not justified
2. **MCP authentication** — not needed for local-only app
3. **Design system token export via MCP** — separate concern

---

*Created: 2026-03-23 — Port v1.1 Phase 9 + 9.1 decisions*
