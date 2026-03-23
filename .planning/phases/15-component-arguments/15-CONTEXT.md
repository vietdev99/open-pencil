---
phase: 15
slug: component-arguments
status: decided
created: 2026-03-23
requirements: [ARG-01, ARG-02, ARG-03]
---

# Phase 15 — Component Arguments: Implementation Decisions

> Port v1.1 Component Arguments system exactly, adapted for Vue 3 + @penboard/core architecture.

---

## Overarching Decision: Port v1.1

**All UX, behavior, and interaction patterns follow v1.1 PenBoard (Phase 3 Section A).** V1.1 component arguments are already working and tested. The task is a framework translation, NOT a redesign.

---

## Prior Decisions (from Phase 10)

These are locked — do NOT re-ask:

- **Storage**: `arguments?: ComponentArgument[]` and `argumentBindings?: Record<string, ArgumentBinding[]>` on component FrameNode, `argumentValues?: Record<string, any>` on RefNode instances — via pluginData (Kiwi field 204)
- **Types**: `ComponentArgument`, `ArgumentBinding` already defined in `packages/penboard/src/types/`
- **Framework**: Vue 3 + Reka UI + Tailwind design tokens

---

## A. Argument Type System (ARG-01)

**Port from v1.1 Phase 3.** Key behaviors:

- **5 argument types**: text, number, boolean, select, color
- **text**: change content of bound text nodes
- **number**: change numeric values (width, height, padding, etc.)
- **boolean**: show/hide elements (visibility toggle)
- **select**: switch between presets/variants via dropdown options
- **color**: change fill/stroke colors via color picker
- **Default values**: Each argument has a default value matching its type
- **Options array**: For select type — array of string options

### Argument definition:

```typescript
interface ComponentArgument {
  id: string
  name: string
  type: 'text' | 'number' | 'boolean' | 'select' | 'color'
  defaultValue: string | number | boolean
  options?: string[]  // For select type
}
```

### v1.1 Reference Files

- `src/types/pen.ts` §23-36 — ComponentArgument, ArgumentBinding types
- `src/components/panels/property-panel.tsx` — "Component Arguments" section on reusable frames

---

## B. Argument Binding UX (ARG-02)

**Port from v1.1 Phase 3.** Key behaviors:

- **Define arguments**: Property panel section on reusable frame → "Component Arguments" section → add/edit/remove args
- **Set argument values**: Property panel section on RefNode instance → "Arguments" section → type-specific inputs
- **Drag-connect binding**: Creator drags wire from argument definition to element property on canvas (visual node editor style)
- **Binding target**: `{ targetNodeId: string, targetProperty: string }` — which child node and which property (content, fill, visible, etc.)
- **Input types per argument type**:
  - text → text input field
  - number → number input with step
  - boolean → toggle switch
  - select → dropdown from options
  - color → color picker

### v1.1 Reference Files

- `src/components/panels/argument-section.tsx` — Argument editing UI
- `src/canvas/skia/skia-canvas.tsx` — Drag-connect wire rendering on canvas
- `src/stores/document-store-components.ts` — Argument CRUD actions

---

## C. Argument Resolution Pipeline (ARG-03)

**Port from v1.1 Phase 3.** Key behaviors:

- **Resolution order**: resolveRefs → **resolveArguments** → resolveDataBindings → resolveVariables → canvas render
- **Instance values override defaults**: If instance has `argumentValues[argId]`, use it; otherwise use argument's defaultValue
- **applyPropertyValue()**: Walk argument bindings, apply each value to target node's target property
- **Cross-page consistency**: Changing component argument definition propagates to all instances
- **Virtual IDs**: Instances use `${refId}__${child.id}` remapped IDs — bindings target original child IDs, resolution maps to virtual IDs

### v1.1 Reference Files

- `src/canvas/skia/argument-apply.ts` — `applyPropertyValue()`, `applyArgumentValues()` resolution functions
- `src/canvas/skia/skia-engine.ts` §155-190 — Resolution pipeline, resolveRefs flow
- `src/stores/document-store-components.ts` — updateNodeAcrossPages helper

---

## Code Context

### Files to Create (Phase 15)

| Purpose | Expected path |
|---------|---------------|
| Argument definition section | `src/components/properties/ArgumentDefinitionSection.vue` |
| Argument values section | `src/components/properties/ArgumentValuesSection.vue` |
| Argument composable | `src/composables/use-component-arguments.ts` |
| Argument resolver | `packages/penboard/src/arguments/argument-apply.ts` |
| Drag-connect overlay | `packages/core/src/renderer/argument-wire-overlay.ts` |

### v1.1 Reference Code (in PenBoard-v1-backup)

| Feature | v1.1 File |
|---------|-----------|
| Argument types | `src/types/pen.ts` (ComponentArgument, ArgumentBinding) |
| Argument apply | `src/canvas/skia/argument-apply.ts` |
| Argument UI | `src/components/panels/argument-section.tsx` |
| Component CRUD | `src/stores/document-store-components.ts` |
| Resolution pipeline | `src/canvas/skia/skia-engine.ts` |
| Drag-connect wire | `src/canvas/skia/skia-canvas.tsx` |

### Upstream Patterns

| Pattern | File |
|---------|------|
| Property section | `src/components/properties/AppearanceSection.vue` |
| EditorStore | `src/stores/editor.ts` |
| SkiaRenderer overlays | `packages/core/src/renderer/overlays.ts` |

---

## Deferred Ideas

1. **Component variants/states** (hover, active, disabled) — separate feature, v2+
2. **Pre-built input controls** (text inputs, dropdowns, buttons) — separate phase
3. **Nested component argument forwarding** — complex, defer

---

*Created: 2026-03-23 — Port v1.1 Phase 3 Section A decisions*
