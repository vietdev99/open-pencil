---
phase: 11
slug: context-annotations
status: decided
created: 2026-03-23
requirements: [CTX-01, CTX-02, CTX-03]
---

# Phase 11 — Context Annotations: Implementation Decisions

> Port v1.1 Context & AI (Phase 6) behavior exactly, adapted for Vue 3 + @penboard/core architecture.
> v1.1 source: `.planning/phases/06-context-ai/06-CONTEXT.md`

---

## Overarching Decision: Port v1.1

**All UX, behavior, and interaction patterns follow v1.1 PenBoard (Phase 6) exactly.** V1.1 context annotations are already working and tested. The task is a framework translation (React → Vue, Zustand → EditorStore, right-panel.tsx → Vue right panel), NOT a redesign.

---

## Prior Decisions (from Phase 10)

These are locked — do NOT re-ask:

- **Storage mechanism**: pluginData (Kiwi field 204) via `getNodeData`/`setNodeData` helpers in `packages/penboard/src/plugin-data.ts`
- **Type system**: `PenBoardNodeExtensions` — extend with `context?: string`
- **Page context**: pluginData on CANVAS SceneNode (simpler, gets undo/redo free)
- **Framework**: Vue 3 + Reka UI + Tailwind design tokens

---

## A. Context UX (CTX-01)

**Port from v1.1 Phase 6 Area A.** Key behaviors:

- **Dedicated "Context" tab** in right panel: Design | Navigate | **Context** | Code
- **Always-visible textarea** (NOT collapsible) with markdown support
- **Sub-tabs**: Edit | Preview — Edit shows textarea, Preview shows rendered markdown
- **No character limit** — user has full freedom
- **AI Suggest button** — sparkle/wand icon, calls AI with node properties (type, name, role, children, fill, size) to auto-suggest context. Uses lightweight model (haiku) for speed
- **Multi-select behavior** — shows collapsed list, each element has its own expandable section with name + context textarea
- **Empty state (no selection)** — shows **page context** (page-level context textarea)
- **Plain text fallback** — markdown optional; plain text works fine for simple annotations

### Node scope

- **All node types** support context: frame, rectangle, text, image, group, ref, path, ellipse, line, polygon
- pluginData supports any node — no type filtering needed

### v1.1 Reference Files

- `src/components/panels/right-panel.tsx` — Tab system (Design | Navigate | Context | Code)
- `src/stores/canvas-store.ts` — `RightPanelTab` type with 'context'
- `src/components/panels/property-panel.tsx` — Section pattern

---

## B. AI Injection Strategy (CTX-02)

**Port from v1.1 Phase 6 Area B.** Key behaviors:

- **Inject scope**: selected elements + parent frames (walk up tree to collect ancestor context)
- **Format in prompt**: inline with node info:
  ```
  Parent: Card "Product" — Context: Product display card
  Selected: Button "Buy" — Context: Purchase action
  ```
- **Generation mode**: do NOT inject existing element contexts when generating new designs from scratch
- **Modification mode**: inject selected element context + parent context when modifying existing designs
- **AI Suggest**: call AI with node properties as prompt, return suggested context text. Use lightweight model (haiku)

### Injection points (v2.0)

- Chat: inject context block into system/user prompt before user message
- Design generation: include in design prompt context section
- MCP tools: include in tool context when relevant (design_content, design_refine)

### v1.1 Reference Files

- `src/components/panels/ai-chat-handlers.ts` — `buildContextString()` function
- `src/services/ai/ai-prompts.ts` — System prompts with context awareness
- `src/services/ai/ai-service.ts` — AI chat API wrapper

---

## C. Context Scope & Persistence (CTX-03)

**Port from v1.1 Phase 6 Area C.** Key behaviors:

- **Pages have context** — stored via pluginData on CANVAS SceneNode. Shown in Context tab when no element selected
- **Components (reusable) have context** — stored on the reusable node
- **Instance context resolution**: if instance has own context → use it. If not → use component's context. Display both in Context tab (component context as read-only dimmed reference above)
- **Frame inheritance**: implicit via AI prompt hierarchy. No code-level inheritance — AI receives parent contexts and infers naturally
- **Copy/paste**: context copies with the node (pluginData is part of the node)
- **Undo/redo**: pluginData writes go through `graph.updateNode` → automatic undo/redo
- **Save/reload**: pluginData stored in Kiwi field 204 → automatic persistence
- **Duplicate page**: deep clone everything (page context + all node contexts)

### v1.1 Reference Files

- `src/types/pen.ts:96` — `context?: string` on PenNode
- `src/types/pen.ts:45` — `context?: string` on PenPage

---

## Code Context

### Infrastructure Already Built (Phase 10)

| Component | File | Status |
|-----------|------|--------|
| PenBoardNodeExtensions type | `packages/penboard/src/types/metadata.ts` | Complete |
| pluginData helpers | `packages/penboard/src/plugin-data.ts` | Complete |
| getNodeData/setNodeData | `packages/penboard/src/plugin-data.ts` | Complete |

### Files to Create (Phase 11)

| Purpose | Expected path |
|---------|---------------|
| Context tab component | `src/components/ContextTab.vue` |
| Context collection utility | `packages/penboard/src/context/collect-context.ts` |
| Context composable | `src/composables/use-node-context.ts` |
| AI Suggest handler | `src/composables/use-context-suggest.ts` |
| Markdown preview | Use existing markdown renderer or add one |

### v1.1 Reference Code (in PenBoard-v1-backup)

**CRITICAL: Researcher MUST read these files:**

| Feature | v1.1 File |
|---------|-----------|
| Context field on node | `src/types/pen.ts:96` |
| Context field on page | `src/types/pen.ts:45` |
| Right panel tabs | `src/components/panels/right-panel.tsx` |
| AI prompt building | `src/components/panels/ai-chat-handlers.ts` |
| Chat handlers | `src/services/ai/ai-prompts.ts` |
| AI service | `src/services/ai/ai-service.ts` |

### Upstream Patterns (current PenBoard v2)

| Pattern | File |
|---------|------|
| Right panel / tab system | Check `src/components/` for panel structure |
| Property section convention | `src/components/properties/AppearanceSection.vue` |
| EditorStore | `src/stores/editor.ts` |
| AI chat integration | Check `src/components/` for AI chat panel |

---

## Deferred Ideas

None — port v1.1 Phase 6 exactly.

---

*Created: 2026-03-23 — Port v1.1 Phase 6 decisions exactly*
