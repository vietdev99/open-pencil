---
phase: 11
slug: context-annotations
status: decided
created: 2026-03-23
requirements: [CTX-01, CTX-02, CTX-03]
---

# Phase 11 — Context Annotations: Implementation Decisions

> Port v1.1 Context & AI (Phase 6) behavior, adapted for Vue 3 + @penboard/core architecture.
> v1.1 source: `.planning/phases/06-context-ai/06-CONTEXT.md`

---

## Prior Decisions (from Phase 10)

These are locked — do NOT re-ask:

- **Storage mechanism**: pluginData (Kiwi field 204) via `getNodeData`/`setNodeData` helpers in `packages/penboard/src/plugin-data.ts`
- **Type system**: `PenBoardNodeExtensions` in `packages/penboard/src/types/index.ts` — extend with `context?: string`
- **Document-level metadata**: `PenBoardMetadataStore` in `packages/penboard/src/metadata-store.ts` — page context stored via sidecarJson
- **Framework**: Vue 3 property panel (upstream OpenPencil)
- **v1.1 reference**: `context?: string` on PenNode (line 96) and PenPage (line 45) in `src/types/pen.ts`

---

## A. Context Textarea UX

### Placement

- **Dedicated "AI Context" section at bottom of property panel**, collapsible
- When nothing selected (click empty canvas), property panel shows **page properties** including page-level context textarea
- Hidden when multiple nodes selected (multi-select)

### Behavior

| Property | Choice |
|----------|--------|
| Section name | "AI Context" |
| Position | Bottom of property panel, after all other sections |
| Collapsible | Yes, default collapsed |
| Multi-select | Hidden — context is per-element, no batch editing |
| Page-level context | Shown when no nodes selected (deselect all / click empty area) |
| Format | Plain text, no character limit |
| Auto-resize | Yes, textarea grows with content |
| Placeholder | "Describe this element's purpose for AI..." (node) / "Describe this page's purpose for AI..." (page) |

### Node scope

- **All node types** support context: frame, rectangle, text, image, group, ref, path, ellipse, line, polygon
- pluginData supports any node — no type filtering needed

---

## B. AI Prompt Injection

### Context collection strategy: Walk up hierarchy

When AI needs context (chat or design generation):
1. Collect context from **selected node** (if any)
2. Walk up to **parent frame**, collect its context (if any)
3. Continue walking up through nested frames
4. Collect **page context** from sidecarJson

Skip nodes without context. Concatenate all found contexts.

### Format in prompt

Labeled block format with clear source attribution:

```
[Page: Login Screen] This is the login page for the admin dashboard
[Frame: Form Area] Contains the main login form with email and password fields
[Selected: Submit Button] Primary action button, should be prominent with brand color
```

### Injection scope

- Inject into **both** AI chat panel and design generation (batch_design, layered design, MCP tools)
- When no element selected: inject **page context only**
- When element selected: inject **full hierarchy** (node → parents → page)

### Integration points (v2.0)

- Chat: inject context block into system/user prompt before user message
- Design generation: include in design prompt context section
- MCP tools: include in tool context when relevant (design_content, design_refine)

---

## C. Component & Instance Context

### Copy/paste

- Context **copies with the node** — pluginData is part of the node, naturally comes along
- Core's copy mechanism should already handle this (pluginData is on the node)

### Component instances (RefNode)

- Each instance has its **own independent context** (or empty)
- Does NOT inherit from component definition
- Rationale: each instance is used in a different screen/context, so its AI context is different

### Duplicate page

- **Deep clone everything**: page context + all node contexts
- pluginData on nodes should be automatically copied by core's clone mechanism
- Page context in sidecarJson needs explicit copy logic in duplicate handler

---

## Code Context

### Files to modify (v2.0 repo: PenBoard-v2)

| Purpose | File path |
|---------|-----------|
| Node extension types | `packages/penboard/src/types/index.ts` — add `context?: string` to PenBoardNodeExtensions |
| Plugin data helpers | `packages/penboard/src/plugin-data.ts` — already has get/set/clear, context is just a field |
| Metadata store | `packages/penboard/src/metadata-store.ts` — page context via sidecarJson |
| Property panel | `src/components/` (Vue) — new AI Context section component |
| AI prompt builder | TBD — context collection utility that walks hierarchy |
| Chat integration | TBD — inject context into chat prompt |
| Design generation | TBD — inject context into design prompts |

### v1.1 Reference Code (PenBoard v1.1)

| Feature | v1.1 File | Key Pattern |
|---------|-----------|-------------|
| Context field on node | `src/types/pen.ts:96` | `context?: string` on PenNode |
| Context field on page | `src/types/pen.ts:45` | `context?: string` on PenPage |
| Property panel sections | `src/components/panels/property-panel.tsx` | Section pattern with SectionHeader |
| AI prompt building | `src/services/ai/ai-prompts.ts` | `buildContextString` helper |
| Chat handlers | `src/components/panels/ai-chat-handlers.ts` | `useChatHandlers` hook |

### Upstream Reference (OpenPencil v2.0)

| Feature | Expected location | Notes |
|---------|-------------------|-------|
| Property panel | `src/components/` | Vue 3 composition API |
| Node selection state | Vue reactive store | Watch for selection changes |
| pluginData access | `packages/core/src/scene-graph.ts:331` | `pluginData: Record<string, string>` |

---

## Deferred Ideas

1. **Rich text / markdown context** — Could support formatting in context textarea. Deferred: plain text is sufficient for v2.0.
2. **Context templates** — Pre-built context snippets for common patterns (button, form, nav). Deferred: not in scope.
3. **Context inheritance from component definition** — Instance could optionally inherit. Deferred: keep independent for simplicity.
4. **Context search/filter** — Find all elements with context annotations. Deferred: nice-to-have for later.

---

*Created: 2026-03-23 — Port v1.1 Phase 6 decisions, adapted for Vue 3 property panel*
*v1.1 UX change: dedicated Context tab → collapsible section (v2.0 panel architecture differs)*
