---
phase: 17
slug: workflow-visualization
status: decided
created: 2026-03-23
requirements: [WF-01, WF-02, WF-03]
---

# Phase 17 — Workflow Visualization: Implementation Decisions

> Port v1.1 Workflow Visualization exactly, adapted for Vue 3 + @penboard/core architecture.

---

## Overarching Decision: Port v1.1

**All UX, behavior, and interaction patterns follow v1.1 PenBoard (Phase 8).** V1.1 workflow visualization is already working and tested. The task is a framework translation, NOT a redesign.

---

## A. Diagram Content (WF-01)

**Port from v1.1 Phase 8.** Key behaviors:

- **Mermaid.js** for diagram generation — renders flowchart/graph syntax to SVG
- **Three edge types**:
  1. Screen connections — arrows between pages with `trigger -> transition` labels (e.g. "click -> push")
  2. Data binding edges — dashed lines from DataEntity nodes to pages with bound components
  3. Entity relation edges — lines between DataEntity nodes showing relation fields
- **Node types**:
  - Screen pages = nodes with page name label (text-only, no thumbnails)
  - Data entities = separate entity nodes (different style/color)
- **Edge labels**: Show `trigger -> transition` for screen connections only. No labels for data binding/relation edges

### v1.1 Reference Files

- `src/services/workflow/graph-builder.ts` — `buildWorkflowGraph()`, `filterGraphByFocus()`
- `src/services/workflow/mermaid-generator.ts` — `generateMermaid()`

---

## B. Focus Mode (WF-02)

**Port from v1.1 Phase 8.** Key behaviors:

- **Enabled by default** when panel opens
- **Shows active page + 1-hop neighbors** (directly connected pages in either direction)
- **Data entities** connected to visible pages also shown
- **Toggle button** in panel header — switch between focus and full view
- **Full view** shows entire project graph
- **Auto-updates** when user switches pages (activePageId changes)

### v1.1 Reference Files

- `src/services/workflow/graph-builder.ts` — `filterGraphByFocus()` function
- `src/hooks/use-workflow.ts` — Workflow hook with focus mode state

---

## C. Auto-Update (WF-03)

**Port from v1.1 Phase 8.** Key behaviors:

- **Re-generates** when connections, data bindings, or entities change
- **Debounced 500ms** to avoid excessive re-renders during editing
- **Subscribe** to MetadataStore events (connections, entities) + pluginData changes (bindings)

### v1.1 Reference Files

- `src/hooks/use-workflow.ts` — Document subscription + debounce pattern

---

## Panel & Interaction

**Port from v1.1 Phase 8.** Key behaviors:

- **Dedicated bottom panel** below canvas area
- **Resizable height** (drag handle on top edge)
- **Collapsible** (toggle button to show/hide)
- **Panel header**: title "Workflow", focus mode toggle, export buttons, zoom controls
- **Click-to-navigate**: Click page node → switch active page. Click entity node → navigate to ERD page
- **Zoom & pan**: Scroll to zoom, drag to pan, "Fit to view" button
- **Export**: Mermaid text (clipboard), SVG download, PNG download

### v1.1 Reference Files

- `src/components/panels/variables-panel.tsx` — Floating/resizable panel pattern
- `src/components/editor/editor-layout.tsx` — Editor layout for bottom panel

---

## Code Context

### Files to Create (Phase 17)

| Purpose | Expected path |
|---------|---------------|
| Workflow graph builder | `packages/penboard/src/workflow/graph-builder.ts` |
| Mermaid generator | `packages/penboard/src/workflow/mermaid-generator.ts` |
| Workflow panel | `src/components/WorkflowPanel.vue` |
| Workflow composable | `src/composables/use-workflow.ts` |

### v1.1 Reference Code (in PenBoard-v1-backup)

| Feature | v1.1 File |
|---------|-----------|
| Graph builder | `src/services/workflow/graph-builder.ts` |
| Mermaid generator | `src/services/workflow/mermaid-generator.ts` |
| Workflow hook | `src/hooks/use-workflow.ts` |
| Panel pattern | `src/components/panels/variables-panel.tsx` |
| Layout integration | `src/components/editor/editor-layout.tsx` |

---

## Deferred Ideas

1. **Page thumbnail screenshots** in diagram nodes — requires CanvasKit offscreen rendering (deferred from v1.1)
2. **Editable workflow canvas** — workflow is derived view, not design surface

---

*Created: 2026-03-23 — Port v1.1 Phase 8 decisions*
