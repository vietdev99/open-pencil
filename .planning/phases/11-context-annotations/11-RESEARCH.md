# Phase 11: Context Annotations - Research

**Researched:** 2026-03-23
**Domain:** Per-element AI context annotations (UI textarea, pluginData storage, AI prompt injection)
**Confidence:** HIGH (all infrastructure exists from Phase 10; v1.1 reference code fully inspected; upstream Vue patterns verified)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **Storage mechanism**: pluginData (Kiwi field 204) via `getNodeData`/`setNodeData` helpers in `packages/penboard/src/plugin-data.ts`
- **Type system**: `PenBoardNodeExtensions` in `packages/penboard/src/types/metadata.ts` -- already has `context?: string` field
- **Document-level metadata**: `PenBoardMetadataStore` in `packages/penboard/src/metadata-store.ts` -- page context stored via sidecarJson
- **Framework**: Vue 3 property panel (upstream OpenPencil)
- **v1.1 reference**: `context?: string` on PenNode (line 96) and PenPage (line 45) in `src/types/pen.ts`
- **Section placement**: Dedicated "AI Context" section at bottom of property panel, collapsible, default collapsed
- **Page-level context**: Shown when no nodes selected (deselect all / click empty area)
- **Multi-select**: Hidden -- context is per-element, no batch editing
- **All node types**: All node types support context (frame, rectangle, text, image, group, ref, path, ellipse, line, polygon)
- **Format**: Plain text, no character limit, auto-resize textarea
- **Context collection**: Walk up hierarchy (selected node -> parent frame -> grandparent -> page context)
- **Prompt format**: Labeled block format `[Page: Login Screen] This is the login page...`
- **Injection scope**: Both AI chat panel AND design generation (batch_design, layered design, MCP tools)
- **Copy/paste**: Context copies with the node -- pluginData is part of the node
- **Component instances (RefNode)**: Each instance has its own independent context, NOT inherited from component definition
- **Duplicate page**: Deep clone everything -- page context + all node contexts

### Claude's Discretion
- (None specified -- all decisions locked)

### Deferred Ideas (OUT OF SCOPE)
1. Rich text / markdown context -- plain text is sufficient for v2.0
2. Context templates -- pre-built snippets for common patterns
3. Context inheritance from component definition
4. Context search/filter -- find all elements with context annotations
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| CTX-01 | User can view/edit AI context textarea for any selected element in property panel | Infrastructure ready: `PenBoardNodeExtensions.context` field exists, `getNodeData`/`setNodeData` helpers work with pluginData, upstream DesignPanel.vue uses section pattern (AppearanceSection, EffectsSection, etc.). New `AiContextSection.vue` follows same pattern. Page context needs `PenBoardMetadataStore` extension for `pageContexts: Record<pageId, string>`. |
| CTX-02 | Context annotations injected into AI generation/chat prompts | Chat uses `@ai-sdk/vue` Chat + ToolLoopAgent with `SYSTEM_PROMPT` from `src/ai/system-prompt.md`. Context injection point: either prepend to user message (v1.1 pattern) or add to system prompt dynamically. AI tools in `packages/core/src/tools/` use FigmaAPI adapter -- context can be injected via tool descriptions or system message augmentation. |
| CTX-03 | Context persists through undo/redo, copy/paste, save/reload | pluginData participates in undo/redo automatically via `graph.updateNode()`. Clone operations copy all node properties including pluginData. Save/reload: pluginData survives Kiwi encode/decode (field 204). Page context in sidecarJson needs explicit handling in load/save lifecycle. |
</phase_requirements>

## Summary

Phase 11 implements context annotations -- the ability for users to attach AI-readable notes to any design element. These notes flow into AI chat prompts and design generation, giving the AI model richer understanding of the design's purpose. The phase has three clear deliverables: (1) a Vue property panel section for editing context, (2) a context collection + injection pipeline for AI prompts, and (3) persistence guarantees across all operations.

The infrastructure is almost entirely in place from Phase 10. The `PenBoardNodeExtensions` type already declares `context?: string`. The `getNodeData`/`setNodeData` helpers in `plugin-data.ts` already read/write arbitrary PenBoard metadata on any node via pluginData. The upstream property panel (`DesignPanel.vue`) uses a clean section-based pattern that a new `AiContextSection.vue` can follow. The main gaps are: (a) page-level context storage (needs `PenBoardMetadataStore` extension since pages are SceneNode CANVAS type without pluginData support for page-level semantics), (b) the Vue component itself, (c) context collection utility for walking the node hierarchy, and (d) integration with the AI chat system (`use-chat.ts` and `system-prompt.md`).

**Primary recommendation:** Build in three layers: (1) storage layer -- extend `PenBoardMetadataStore` with `pageContexts` map and create a `useNodeContext` composable; (2) UI layer -- new `AiContextSection.vue` component added to `DesignPanel.vue`; (3) AI injection layer -- context collection utility + integration into chat transport and system prompt.

## Standard Stack

### Core (already present -- DO NOT add)

| Library | Version | Purpose | Notes |
|---------|---------|---------|-------|
| Vue 3 | ^3.5.29 | UI framework | Composition API `<script setup>` |
| @penboard/core | monorepo | SceneGraph, pluginData, node operations | `getNode`, `updateNode`, `parentId` traversal |
| @penboard/penboard | monorepo | PenBoard extensions | `getNodeData`, `setNodeData`, `PenBoardMetadataStore` |
| @ai-sdk/vue | ^6.x | AI chat integration | `Chat` class, `ToolLoopAgent` |
| Reka UI | ^2.9.0 | Vue 3 headless components | Collapsible, textarea primitives |
| Tailwind CSS | ^4.2.1 | Styling | Utility classes, upstream patterns |

### Phase 11 Additions

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| (none) | -- | -- | Phase 11 adds NO new npm dependencies |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Plain textarea | Rich text editor (TipTap/ProseMirror) | User decided plain text only -- deferred to future |
| Walk-up hierarchy | Include ALL document context | Walk-up is more focused and avoids prompt bloat |
| Separate context composable | Inline logic in component | Composable is reusable for AI injection and future MCP tools |

## Architecture Patterns

### File Structure for Phase 11

```
packages/penboard/src/
  metadata-store.ts              # MODIFY: add pageContexts: Record<string, string>
  plugin-data.ts                 # EXISTING: getNodeData/setNodeData (no changes needed)
  types/metadata.ts              # EXISTING: PenBoardNodeExtensions.context (no changes needed)
  context/                       # NEW directory
    collect-context.ts           # NEW: hierarchy walker + prompt formatter
    __tests__/
      collect-context.test.ts    # NEW: unit tests for context collection

src/
  composables/
    use-node-context.ts          # NEW: Vue composable for read/write context on nodes + pages
  components/
    properties/
      AiContextSection.vue       # NEW: collapsible textarea section
```

### Pattern 1: Property Panel Section (upstream convention)

**What:** Each property section is a standalone `.vue` SFC with `<script setup>`, using `useEditorStore()` and `useNodeProps()` / `useMultiProps()`.

**When to use:** For the new AiContextSection.

**Example:**
```vue
<!-- Source: upstream AppearanceSection.vue pattern -->
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useEditorStore } from '@/stores/editor'
import { getNodeData, setNodeData } from '@penboard/penboard'

const store = useEditorStore()
const node = computed(() => store.selectedNode.value)
const isMulti = computed(() => store.selectedNodes.value.length > 1)

// Read context from pluginData
const contextValue = computed(() => {
  if (!node.value) return ''
  return getNodeData(node.value).context ?? ''
})

// Debounced write
const localValue = ref('')
watch(node, (n) => { localValue.value = n ? (getNodeData(n).context ?? '') : '' })

function saveContext(value: string) {
  if (!node.value) return
  setNodeData(store.graph, node.value.id, {
    context: value || undefined
  })
}
</script>
```

### Pattern 2: pluginData Read/Write (Phase 10 established)

**What:** Per-node PenBoard metadata stored in `SceneNode.pluginData` under the composite key `dev.penboard:penboard`. Uses `getNodeData()` to read (returns `PenBoardNodeExtensions`) and `setNodeData()` to write (shallow merges).

**When to use:** For node-level context storage. Already works, no changes needed.

**Example:**
```typescript
// Source: packages/penboard/src/plugin-data.ts (existing code)
import { getNodeData, setNodeData } from '@penboard/penboard'

// Read context from a node
const node = graph.getNode(nodeId)
const extensions = getNodeData(node!)  // { context?: string, dataBinding?: ... }
const context = extensions.context ?? ''

// Write context to a node (undo/redo aware via graph.updateNode)
setNodeData(graph, nodeId, { context: 'Navigation bar for the admin dashboard' })

// Clear context
setNodeData(graph, nodeId, { context: undefined })
```

### Pattern 3: Page-Level Context via PenBoardMetadataStore

**What:** Pages in v2 are SceneNode of type CANVAS. Page-level context cannot use pluginData directly because it semantically belongs to the document metadata layer, not the node layer. Store in `PenBoardMetadataStore` as `pageContexts: Record<string, string>`.

**When to use:** When user deselects all nodes and edits page context.

**Example:**
```typescript
// EXTEND PenBoardMetadataStore (metadata-store.ts)
export class PenBoardMetadataStore {
  private pageContexts: Record<string, string> = {}

  getPageContext(pageId: string): string {
    return this.pageContexts[pageId] ?? ''
  }

  setPageContext(pageId: string, context: string | undefined): void {
    if (context) {
      this.pageContexts[pageId] = context
    } else {
      delete this.pageContexts[pageId]
    }
  }

  // Update loadFromGraph/saveToGraph/toJSON to include pageContexts
}
```

**Alternative approach:** Use `pluginData` on the CANVAS SceneNode directly. This is simpler and leverages existing infrastructure. `setNodeData(graph, pageId, { context: 'Login page for admin' })` would work because CANVAS is still a SceneNode with pluginData support. This avoids extending the metadata store.

**Recommendation:** Use pluginData on the CANVAS node. It is simpler, gets undo/redo for free, and uses the same code path as node context. The metadata store should only hold truly document-level data (connections, entities) that span across pages.

### Pattern 4: Context Collection Hierarchy Walker

**What:** Utility function that walks up from a selected node through parents to the page, collecting context annotations. Produces formatted prompt blocks.

**When to use:** Before AI chat message send and before design generation.

**Example:**
```typescript
// Source: v1.1 ai-chat-handlers.ts pattern, adapted for v2
import { getNodeData } from '@penboard/penboard'
import type { SceneGraph, SceneNode } from '@penboard/core'

interface ContextEntry {
  label: string    // "Page: Login Screen" or "Frame: Form Area"
  context: string  // The actual context text
}

export function collectHierarchyContext(
  graph: SceneGraph,
  nodeId: string
): ContextEntry[] {
  const entries: ContextEntry[] = []
  let current: SceneNode | undefined = graph.getNode(nodeId)

  while (current) {
    const data = getNodeData(current)
    if (data.context) {
      const label = current.type === 'CANVAS'
        ? `Page: ${current.name}`
        : `${current.type}: ${current.name}`
      entries.unshift({ label, context: data.context })
    }
    current = current.parentId ? graph.getNode(current.parentId) : undefined
  }

  return entries
}

export function formatContextForPrompt(entries: ContextEntry[]): string {
  if (entries.length === 0) return ''
  return entries
    .map((e) => `[${e.label}] ${e.context}`)
    .join('\n')
}
```

### Pattern 5: AI Chat Context Injection

**What:** Inject context block into user messages before sending to AI. The v2 chat system uses `@ai-sdk/vue` Chat with `ToolLoopAgent`. The injection point is in `handleSubmit` within `ChatPanel.vue`.

**When to use:** Every AI chat message and design generation request.

**Example:**
```typescript
// In ChatPanel.vue handleSubmit, augment the user message:
async function handleSubmit(text: string) {
  const contextBlock = buildContextBlock(store)
  const augmentedText = contextBlock
    ? `${text}\n\n${contextBlock}`
    : text
  chat.value?.sendMessage({ text: augmentedText })
}

function buildContextBlock(store: EditorStore): string {
  const graph = store.graph
  const selectedIds = [...store.state.selectedIds]

  if (selectedIds.length === 1) {
    const entries = collectHierarchyContext(graph, selectedIds[0])
    if (entries.length > 0) {
      return `[Design context]\n${formatContextForPrompt(entries)}`
    }
  } else if (selectedIds.length === 0) {
    // Page-only context
    const pageNode = graph.getNode(store.state.currentPageId)
    if (pageNode) {
      const data = getNodeData(pageNode)
      if (data.context) {
        return `[Design context]\n[Page: ${pageNode.name}] ${data.context}`
      }
    }
  }
  return ''
}
```

### Anti-Patterns to Avoid

- **Storing context in a separate Vue store:** Context is per-node data. It belongs in pluginData (SceneGraph IS the store). Do not create a separate reactive store for context annotations.
- **Deep-watching the SceneGraph for context changes:** Use `sceneVersion` counter to trigger reactivity (upstream pattern). Deep watchers on graph data cause performance issues with 200+ nodes.
- **Debouncing pluginData writes incorrectly:** `setNodeData` calls `graph.updateNode` which creates an undo entry. Debounce the write (500ms) so rapid typing does not flood the undo stack. But flush pending writes on selection change or component unmount.
- **Injecting ALL document context into AI prompts:** Walk-up hierarchy is intentional. Do not collect context from unrelated nodes. Prompt bloat degrades AI output quality.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Per-node metadata storage | Custom node extension field | `getNodeData`/`setNodeData` (plugin-data.ts) | Already handles JSON serialization, merge, undo/redo |
| Undo/redo for context | Custom undo tracking | `graph.updateNode()` via `setNodeData` | pluginData changes are automatic undo entries |
| Collapsible section | Custom disclosure widget | Reka UI `CollapsibleRoot`/`CollapsibleContent` or upstream disclosure pattern | Upstream uses Reka UI for all accordion/disclosure UI |
| Node hierarchy traversal | Custom tree walker | SceneGraph `parentId` chain + `getNode()` | SceneGraph already supports upward traversal |
| Text area auto-resize | Custom JS resize logic | CSS `field-sizing: content` or `rows` + resize handler | Modern CSS handles textarea auto-grow |

**Key insight:** Phase 11 adds NO new dependencies. Everything needed exists in the codebase already. The feature is a composition of existing patterns: pluginData for storage, section component pattern for UI, and message augmentation for AI injection.

## Common Pitfalls

### Pitfall 1: Debounce Write Flush on Selection Change
**What goes wrong:** User types context for Node A, immediately clicks Node B. The debounced write for Node A fires 500ms later, but `nodeId` has changed. The context is written to the wrong node or lost.
**Why it happens:** Debounced callback captures stale closure over `nodeId`. In Vue, `watch` cleanup or `onBeforeUnmount` may not fire in time.
**How to avoid:** Flush pending writes immediately on selection change. Use a `watch` on `node.value` with `onCleanup` to flush. Store the target nodeId alongside the pending value.
**Warning signs:** Context appears on the wrong node after rapid selection changes. Context is lost after switching nodes quickly.

### Pitfall 2: pluginData Undo Stack Flooding
**What goes wrong:** Every keystroke in the textarea calls `setNodeData` which calls `graph.updateNode`, creating a separate undo entry. 50 keystrokes = 50 undo states for typing one sentence.
**Why it happens:** The upstream `updateNodeWithUndo` (used in position/fill/etc.) is designed for discrete changes (scrub input), not continuous text input.
**How to avoid:** Use a two-phase approach: (1) live-update via `graph.updateNode` without undo for responsive feel, (2) on debounce timeout, call `store.commitNodeUpdate` or `store.pushUndoEntry` with the before/after state. The v1.1 pattern uses `updateNode` (no history push) + `pushState` (history push) on debounce.
**Warning signs:** Ctrl+Z undoes one character at a time instead of the whole context edit.

### Pitfall 3: Page Context Storage Mismatch
**What goes wrong:** Developer stores page context in `PenBoardMetadataStore` sidecar, but the hierarchy walker only checks pluginData. Or vice versa: stores in CANVAS node pluginData but the migration doesn't populate it.
**Why it happens:** Two storage systems (pluginData vs sidecarJson) with different lifecycle (undo-aware vs load/save-only).
**How to avoid:** Use pluginData on the CANVAS node for page context. Same API, same storage, same undo behavior. The hierarchy walker naturally finds it when walking up to the CANVAS parent.
**Warning signs:** Page context disappears after undo, or context not found in hierarchy walk.

### Pitfall 4: Context Not Persisting Across Save/Reload
**What goes wrong:** Context is written to pluginData in memory but lost when the file is saved and reloaded.
**Why it happens:** pluginData participates in Kiwi encode/decode automatically (field 204), but if there is a bug in the codec round-trip, custom data can be silently dropped.
**How to avoid:** Write an explicit round-trip test: create node -> set context -> export to file bytes -> re-import -> verify context preserved. Phase 10 tests already verify pluginData round-trip, but add context-specific cases.
**Warning signs:** Context present in memory but empty after reopening the file.

### Pitfall 5: AI Prompt Context Injection Not Visible to User
**What goes wrong:** Context is injected into the prompt but the user cannot see it, leading to confusion about why AI behaves differently with/without context.
**Why it happens:** Injection happens in code before message send; the UI shows only the user's typed message.
**How to avoid:** Show a small visual indicator (icon or label) next to the message when context was injected. The v1.1 pattern appends context to the user message text directly so it appears in the chat log.
**Warning signs:** User sets context but AI seems to ignore it. User removes context and AI still references it (stale injection).

## Code Examples

### Example 1: AiContextSection.vue Component

```vue
<!-- Source: adapted from upstream AppearanceSection.vue + v1.1 context-panel.tsx -->
<script setup lang="ts">
import { CollapsibleContent, CollapsibleRoot, CollapsibleTrigger } from 'reka-ui'
import { computed, ref, watch, onBeforeUnmount } from 'vue'

import { useEditorStore } from '@/stores/editor'
import { getNodeData, setNodeData } from '@penboard/penboard'

const store = useEditorStore()
const node = computed(() => store.selectedNode.value)
const isMulti = computed(() => store.selectedNodes.value.length > 1)
const isOpen = ref(false)

// Determine if we're editing page context (no selection) or node context
const isPageMode = computed(() => !node.value && !isMulti.value)
const targetId = computed(() => {
  if (node.value) return node.value.id
  if (isPageMode.value) return store.state.currentPageId
  return null
})

// Read context
const currentContext = computed(() => {
  void store.state.sceneVersion  // trigger reactivity
  const id = targetId.value
  if (!id) return ''
  const n = store.graph.getNode(id)
  if (!n) return ''
  return getNodeData(n).context ?? ''
})

// Local value for debouncing
const localValue = ref('')
let saveTimer: ReturnType<typeof setTimeout> | undefined
let pendingNodeId: string | null = null

watch(targetId, (id) => {
  flushPendingWrite()
  localValue.value = currentContext.value
}, { immediate: true })

function flushPendingWrite() {
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = undefined
  }
  if (pendingNodeId && localValue.value !== currentContext.value) {
    setNodeData(store.graph, pendingNodeId, {
      context: localValue.value || undefined
    })
  }
  pendingNodeId = null
}

function handleInput(value: string) {
  localValue.value = value
  const id = targetId.value
  if (!id) return
  pendingNodeId = id
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    setNodeData(store.graph, id, { context: value || undefined })
    pendingNodeId = null
  }, 500)
}

onBeforeUnmount(flushPendingWrite)

const placeholder = computed(() =>
  isPageMode.value
    ? "Describe this page's purpose for AI..."
    : "Describe this element's purpose for AI..."
)
</script>

<template>
  <CollapsibleRoot v-if="!isMulti" v-model:open="isOpen" class="border-b border-border">
    <CollapsibleTrigger class="flex w-full items-center gap-1 px-3 py-2 text-[11px] text-muted hover:text-surface">
      <icon-lucide-sparkles class="size-3" />
      <span>AI Context</span>
      <icon-lucide-chevron-right class="ml-auto size-3 transition-transform" :class="{ 'rotate-90': isOpen }" />
    </CollapsibleTrigger>
    <CollapsibleContent class="px-3 pb-2">
      <textarea
        :value="localValue"
        :placeholder="placeholder"
        class="w-full min-h-[60px] resize-y rounded border border-border bg-input px-2 py-1.5 text-xs text-surface placeholder:text-muted/50 focus:border-accent focus:outline-none"
        style="field-sizing: content"
        @input="handleInput(($event.target as HTMLTextAreaElement).value)"
      />
    </CollapsibleContent>
  </CollapsibleRoot>
</template>
```

### Example 2: Context Collection Utility

```typescript
// Source: v1.1 ai-chat-handlers.ts collectAncestorContext, adapted for v2 SceneGraph
// packages/penboard/src/context/collect-context.ts

import { getNodeData } from '../plugin-data'
import type { SceneGraph, SceneNode } from '@penboard/core'

export interface ContextEntry {
  nodeId: string
  label: string
  context: string
}

/**
 * Walk up the node tree from nodeId, collecting context annotations.
 * Returns entries ordered root-to-leaf (page first, selected node last).
 */
export function collectHierarchyContext(
  graph: SceneGraph,
  nodeId: string
): ContextEntry[] {
  const entries: ContextEntry[] = []
  let current: SceneNode | undefined = graph.getNode(nodeId)

  while (current) {
    const data = getNodeData(current)
    if (data.context) {
      const typeLabel = current.type === 'CANVAS' ? 'Page' : current.type
      entries.unshift({
        nodeId: current.id,
        label: `${typeLabel}: ${current.name}`,
        context: data.context,
      })
    }
    // Stop at document root
    if (!current.parentId || current.parentId === graph.rootId) break
    current = graph.getNode(current.parentId)
  }

  return entries
}

/**
 * Format context entries into a prompt-ready block.
 * Format: [Label] Context text
 */
export function formatContextBlock(entries: ContextEntry[]): string {
  if (entries.length === 0) return ''
  return entries.map((e) => `[${e.label}] ${e.context}`).join('\n')
}

/**
 * Build a complete context block for AI injection given current editor state.
 */
export function buildContextForAI(
  graph: SceneGraph,
  selectedIds: Set<string>,
  currentPageId: string
): string {
  const parts: string[] = []

  if (selectedIds.size === 1) {
    const [nodeId] = selectedIds
    const entries = collectHierarchyContext(graph, nodeId)
    if (entries.length > 0) {
      parts.push(formatContextBlock(entries))
    }
  } else if (selectedIds.size === 0) {
    // Page context only
    const page = graph.getNode(currentPageId)
    if (page) {
      const data = getNodeData(page)
      if (data.context) {
        parts.push(`[Page: ${page.name}] ${data.context}`)
      }
    }
  }
  // Multi-select: skip context injection (too ambiguous)

  return parts.length > 0 ? `[Design context]\n${parts.join('\n')}` : ''
}
```

### Example 3: Integration into ChatPanel.vue

```typescript
// In ChatPanel.vue handleSubmit function
import { buildContextForAI } from '@penboard/penboard/context/collect-context'

async function handleSubmit(text: string) {
  if (status.value === 'streaming' || status.value === 'submitted') return
  // ... existing init logic ...

  // Inject context annotations
  const contextBlock = buildContextForAI(
    store.graph,
    store.state.selectedIds,
    store.state.currentPageId
  )
  const augmentedText = contextBlock
    ? `${text}\n\n${contextBlock}`
    : text

  chat.value?.sendMessage({ text: augmentedText }).catch((e: unknown) => {
    console.error('Chat error:', e)
  })
}
```

## State of the Art

| Old Approach (v1.1) | Current Approach (v2.0) | When Changed | Impact |
|---------------------|-------------------------|--------------|--------|
| `PenNode.context?: string` direct field | `pluginData` JSON via `getNodeData/setNodeData` | Phase 10 (v2.0 architecture) | Context stored in Kiwi-native field 204, not custom schema |
| `PenPage.context?: string` direct field | pluginData on CANVAS SceneNode | Phase 10 | Pages are SceneNode, same storage path |
| Zustand `updateNode` + `pushState` | SceneGraph `updateNode` + `pushUndoEntry` | v2.0 transition | Different undo API but same debounce pattern |
| React component `context-panel.tsx` | Vue `AiContextSection.vue` | v2.0 transition | Framework change, same UX |
| `buildContextString()` in ai-chat-handlers.ts | `buildContextForAI()` in context/collect-context.ts | v2.0 transition | Same hierarchy walk, cleaner separation |
| Nitro `/api/ai/generate` for AI suggest | Not ported (deferred) | -- | AI suggest was v1.1 bonus feature, not in CTX requirements |

**Deprecated/outdated:**
- `context-panel.tsx` (v1.1) -- was a full separate panel; v2.0 uses a collapsible section in the Design tab instead
- `ai-chat-handlers.ts buildContextString()` (v1.1) -- included variable summary, document overview; v2.0 focuses on hierarchy context only
- AI suggest feature (v1.1) -- deferred, not in CTX-01/02/03 requirements
- Multi-select context list (v1.1) -- user decided to HIDE context section on multi-select

## Open Questions

1. **CSS `field-sizing: content` browser support**
   - What we know: Modern CSS property for auto-sizing textarea. Works in Chrome 123+, Firefox 120+, Safari 17.4+.
   - What's unclear: Does it work inside Tauri WebView2 (Chromium-based)? Almost certainly yes.
   - Recommendation: Use it. Falls back gracefully to fixed height. Can add a JS resize fallback if needed.

2. **Undo granularity for text input**
   - What we know: v1.1 used debounced save (500ms) with `pushState` on timeout. v2.0's `UndoManager` has `pushUndoEntry` with forward/inverse functions.
   - What's unclear: Does `graph.updateNode()` automatically create undo entries, or only `updateNodeWithUndo`?
   - Recommendation: Research the editor store's `updateNode` vs `updateNodeWithUndo` vs `commitNodeUpdate` to determine the correct undo pattern. Use `updateNode` for live updates (no undo) and `commitNodeUpdate` for the debounced final state.

3. **MCP tool for context read/write (MCP-03)**
   - What we know: MCP-03 requirement exists but is assigned to Phase 18. v1.1 had `set_context` / `get_context` tools.
   - What's unclear: Should Phase 11 prepare the utility but defer the MCP tool registration?
   - Recommendation: Phase 11 creates the reusable `collectHierarchyContext` / `buildContextForAI` utilities in `packages/penboard/`. Phase 18 registers them as MCP tools. This is clean separation.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | bun:test (Phase 10 established) |
| Config file | Bun built-in test runner |
| Quick run command | `bun test packages/penboard/src/context/` |
| Full suite command | `bun test` |

### Phase Requirements -> Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CTX-01 | Context textarea appears for selected node; page context shows when nothing selected | unit + manual | `bun test packages/penboard/src/context/__tests__/` | Wave 0 |
| CTX-02 | Context collected from hierarchy and injected into AI prompt | unit | `bun test packages/penboard/src/context/__tests__/collect-context.test.ts` | Wave 0 |
| CTX-03 | Context survives: (a) pluginData round-trip, (b) clone, (c) page duplicate | unit | `bun test packages/penboard/src/__tests__/schema-extension.test.ts` (extend) | Partially exists (pluginData round-trip tested) |

### Sampling Rate
- **Per task commit:** `bun test packages/penboard/src/context/`
- **Per wave merge:** `bun test` (full penboard package suite)
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `packages/penboard/src/context/__tests__/collect-context.test.ts` -- covers CTX-02 (hierarchy walk + format)
- [ ] Extend `packages/penboard/src/__tests__/schema-extension.test.ts` -- covers CTX-03 (clone preserves context, page context round-trip)
- [ ] Manual test checklist for CTX-01 (UI visual verification)

## Sources

### Primary (HIGH confidence)
- PenBoard-v2 source code -- directly inspected `packages/penboard/src/plugin-data.ts`, `metadata-store.ts`, `types/metadata.ts`, `src/stores/editor.ts`, `src/composables/use-chat.ts`, `src/ai/tools.ts`, `src/components/DesignPanel.vue`, `src/components/properties/*.vue`
- PenBoard v1.1 source code -- directly inspected `src/components/panels/context-panel.tsx`, `src/components/panels/ai-chat-handlers.ts`, `src/mcp/tools/context.ts`, `src/__tests__/context/context-injection.test.ts`
- Phase 10 RESEARCH.md -- architecture patterns, SceneGraph extension mechanism, pluginData verified

### Secondary (MEDIUM confidence)
- Reka UI Collapsible component -- inferred from Reka UI being upstream standard; need to verify exact import path

### Tertiary (LOW confidence)
- CSS `field-sizing: content` Tauri WebView2 support -- highly likely (Chromium-based) but not tested directly

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- no new dependencies, everything exists
- Architecture: HIGH -- pluginData pattern proven in Phase 10 tests, section pattern proven in upstream, AI injection point clearly identified
- Pitfalls: HIGH -- debounce flush pattern well-understood from v1.1 implementation, undo granularity is a known concern with clear mitigation
- Context collection: HIGH -- v1.1 `collectAncestorContext` logic directly portable, SceneGraph `parentId` chain verified

**Research date:** 2026-03-23
**Valid until:** 2026-04-23 (30 days -- stable domain, infrastructure locked from Phase 10)
