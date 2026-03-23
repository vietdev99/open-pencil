---
phase: 14
slug: data-binding
status: decided
created: 2026-03-23
requirements: [BIND-01, BIND-02, BIND-03, BIND-04]
---

# Phase 14 — Data Binding: Implementation Decisions

> Port v1.1 Data Binding exactly, adapted for Vue 3 + @penboard/core architecture.

---

## Overarching Decision: Port v1.1

**All UX, behavior, and interaction patterns follow v1.1 PenBoard (Phase 5).** V1.1 data binding is already working and tested. The task is a framework translation, NOT a redesign.

---

## Prior Decisions (from Phase 10 + Phase 13)

These are locked — do NOT re-ask:

- **Storage**: `dataBinding?: DataBinding` on PenBoardNodeExtensions via pluginData (Kiwi field 204)
- **Types**: `DataBinding`, `FieldMapping` already defined in `packages/penboard/src/types/`
- **Entity system**: DataEntity, DataField, DataRow from Phase 13's MetadataStore
- **Framework**: Vue 3 + Reka UI + Tailwind design tokens

---

## A. Data Source Selector (BIND-01)

**Port from v1.1 Phase 5.** Key behaviors:

- **Entry points**: Property panel button (primary) + canvas context menu (shortcut)
- **Entity selection**: Modal dialog — left: entity list, right: field mapping (Figma Import dialog style)
- **Bound state display**: Property panel shows entity name + field mappings, no canvas badge
- **Unbind**: X button in property panel (primary) + context menu (backup)
- **Any element type can be bound** — not restricted to specific component types

### v1.1 Reference Files

- `src/components/panels/property-panel.tsx` — DataBindingSection integration
- `src/components/shared/icon-picker-dialog.tsx` — Modal dialog pattern reference

---

## B. Canvas Sample Data Rendering (BIND-02)

**Port from v1.1 Phase 5.** Key behaviors:

- **Bound data replaces content directly on canvas** — looks real, not placeholder
- **Show all sample rows** from entity (no limit)
- **Empty entity (no sample rows)**: keep original design content unchanged
- **Resolution pipeline order**: resolveRefs → resolveArguments → **resolveDataBindings** → resolveVariables → canvas render
- **Table nodes**: render as multi-row table with entity data
- **Dropdown nodes**: fill options from entity rows (1 field as label, 1 as value)
- **Text nodes**: show value from first entity row

### v1.1 Reference Files

- `src/variables/resolve-data-binding.ts` — Pure `resolveDataBinding()` function
- `src/canvas/skia/skia-engine.ts` §155-190 — Resolution pipeline integration point
- `src/canvas/skia/argument-apply.ts` — `applyPropertyValue()` reusable for data binding

---

## C. Field Mapping UI (BIND-03)

**Port from v1.1 Phase 5.** Key behaviors:

- **Auto-map by field name/type** on initial bind — user can edit via dropdowns
- **Initial mapping**: in modal dialog during entity selection
- **Subsequent edits**: in property panel section (inline dropdowns)
- **When entity fields change** (rename/delete): show warning indicator "field not found" in property panel — user fixes manually
- **Mapping structure**: `{ sourceField: string, targetProperty: string }[]` — sourceField is entity field ID, targetProperty is node property path

### v1.1 Reference Files

- `src/components/panels/argument-section.tsx` §19-50 — BINDABLE_PROPERTIES concept
- `src/types/pen.ts` — FieldMapping type definition

---

## D. Cascade Cleanup on Entity Deletion (BIND-04)

**Port from v1.1 Phase 5.** Key behaviors:

- **Entity deleted** → all bindings referencing that entity are cleared across all pages
- **Field deleted** → bindings with that field show "field not found" warning (not auto-cleared)
- **Undo/redo**: All binding changes (add/remove/edit) go into full undo/redo history
- **Copy/paste**: Paste keeps binding if entityId still exists in target document, clears if entity doesn't exist
- **One entity per component only** — want multiple? Split into separate components

### v1.1 Reference Files

- `src/stores/document-store-data.ts` — removeEntity cascade (lines 82-87)
- `src/stores/document-store-components.ts` — updateNodeAcrossPages pattern

---

## Code Context

### Files to Create (Phase 14)

| Purpose | Expected path |
|---------|---------------|
| Data binding section | `src/components/properties/DataBindingSection.vue` |
| Data source picker modal | `src/components/DataSourcePickerModal.vue` |
| Data binding composable | `src/composables/use-data-binding.ts` |
| Data binding resolver | `packages/penboard/src/binding/resolve-data-binding.ts` |

### v1.1 Reference Code (in PenBoard-v1-backup)

| Feature | v1.1 File |
|---------|-----------|
| DataBinding type | `src/types/pen.ts` (DataBinding, FieldMapping) |
| Resolve function | `src/variables/resolve-data-binding.ts` |
| Property section | `src/components/panels/property-panel.tsx` (binding section) |
| Cascade cleanup | `src/stores/document-store-data.ts` |
| Resolution pipeline | `src/canvas/skia/skia-engine.ts` |
| Argument apply (reuse) | `src/canvas/skia/argument-apply.ts` |

### Upstream Patterns

| Pattern | File |
|---------|------|
| Property section | `src/components/properties/AppearanceSection.vue` |
| Dialog pattern | `src/components/VariablesDialog.vue` |
| Plugin data access | `packages/penboard/src/plugin-data.ts` |

---

## Deferred Ideas

1. **Multiple entity bindings per component** — v2+ candidate
2. **Canvas badge for bound components** — decided against in v1.1
3. **Two-way data binding** — out of scope
4. **Live database connection** — out of scope (local-first model)

---

*Created: 2026-03-23 — Port v1.1 Phase 5 decisions*
