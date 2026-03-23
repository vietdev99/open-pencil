---
phase: 13
slug: data-entities-erd
status: decided
created: 2026-03-23
requirements: [ENT-01, ENT-02, ENT-03]
---

# Phase 13 — Data Entities & ERD: Implementation Decisions

> Port v1.1 Data Entity system exactly, adapted for Vue 3 + @penboard/core architecture.

---

## Overarching Decision: Port v1.1

**All UX, behavior, and interaction patterns follow v1.1 PenBoard (Phase 2 Section C).** V1.1 data entities are already working and tested. The task is a framework translation (React → Vue, Zustand → EditorStore, PenDocument → PenBoardMetadataStore sidecar), NOT a redesign.

---

## Prior Decisions (from Phase 10)

These are locked — do NOT re-ask:

- **Storage**: `PenBoardMetadataStore` with `dataEntities: DataEntity[]` — already implemented in `packages/penboard/src/metadata-store.ts`
- **Types**: `DataEntity`, `DataField`, `DataRow`, `DataView` already defined in `packages/penboard/src/types/data-entity.ts`
- **CRUD methods**: `addEntity`, `updateEntity`, `removeEntity`, `addField`, `removeField`, `addRow`, `updateRow`, `removeRow` — already in metadata-store
- **Events**: `entity:created/updated/deleted`, `field:created/updated/deleted`, `row:created/updated/deleted` — already in event system
- **Sidecar JSON**: entities stored in `penboard.json` within ZIP archive
- **Framework**: Vue 3 + Reka UI + Tailwind design tokens

---

## A. Data Entity Management (ENT-01)

**Port from v1.1 Phase 2.** Key behaviors:

- **Sidebar panel**: Dedicated "Data" panel in left sidebar, floating/resizable (like variables panel)
- **Entity list**: Tab-based navigation between entities (like Notion database tabs)
- **Notion-like table UI**: Each entity displays as a spreadsheet-like table with typed columns
- **Field types (9)**: text, number, date, select, multi-select, checkbox, url, email, relation
- **Relation fields**: Link to other entities with cardinality markers (1:1, 1:N, N:M)
- **Sample data rows**: Users enter sample data rows for design preview rendering
- **Context menu**: Right-click on entity/field/row for edit/delete/duplicate actions
- **Create flow**: "+ New Entity" button → dialog with name → creates empty entity with default "Name" field

### v1.1 Reference Files (in PenBoard-v1-backup)

- `src/types/data-entity.ts` — DataEntity, DataField, DataRow, DataView interfaces
- `src/components/panels/data-panel.tsx` — Data panel UI (floating, tabs, table)
- `src/stores/document-store-data.ts` — Entity CRUD actions, cascade cleanup

---

## B. ERD Page Visualization (ENT-02)

**Port from v1.1 Phase 2.** Key behaviors:

- **Dedicated page type**: `type: 'erd'` on PenPage — appears in page tabs with distinct icon
- **Entity table nodes**: Each entity renders as a table node on canvas (header + field rows)
- **Field display**: Each row shows field name, type icon, PK badge if primary key
- **Relation edges**: Lines between entity nodes showing relation fields with cardinality labels
- **Drag-to-arrange**: Entity nodes are freely draggable on ERD canvas
- **Auto-layout**: Initial positioning via simple grid layout, user arranges manually after
- **Rendering**: Custom SkiaRenderer drawing for ERD page (table nodes + relation edges)

### v1.1 Reference Files

- `src/canvas/skia/skia-engine.ts` — ERD rendering section
- `src/canvas/skia/skia-overlays.ts` — ERD edge drawing, cardinality markers
- `src/stores/document-store-pages.ts` — Page type management

---

## C. Entity Events for Cascade (ENT-03)

**Port from v1.1 Phase 2.** Key behaviors:

- **Event emission**: All CRUD operations emit events that dependent features subscribe to
- **Data binding cascade**: When entity deleted, all bindings referencing it are cleaned up (Phase 14 consumes these events)
- **Field rename cascade**: When field renamed, bindings with old field name get warning indicator
- **Field delete cascade**: When field deleted, bindings referencing it show "field not found" warning
- **Entity store events**: `entity:created`, `entity:updated`, `entity:deleted`, `field:created`, `field:updated`, `field:deleted`

### v1.1 Reference Files

- `src/stores/document-store-data.ts` — removeEntity cascade (lines 82-87)
- `src/stores/document-store.ts` — Event subscription patterns

---

## Code Context

### Infrastructure Already Built (Phase 10)

| Component | File | Status |
|-----------|------|--------|
| DataEntity types | `packages/penboard/src/types/data-entity.ts` | Complete |
| MetadataStore CRUD | `packages/penboard/src/metadata-store.ts` | Complete |
| Event system | `packages/penboard/src/metadata-store.ts` | Complete |
| Sidecar JSON save/load | `packages/core/src/kiwi/fig-file.ts` + `fig-export.ts` | Complete |

### Files to Create (Phase 13)

| Purpose | Expected path |
|---------|---------------|
| Data panel (entity management) | `src/components/DataPanel.vue` |
| Entity table component | `src/components/data/EntityTable.vue` |
| Field editor component | `src/components/data/FieldEditor.vue` |
| ERD renderer | `packages/core/src/renderer/erd-renderer.ts` |
| Data composable | `src/composables/use-data-entities.ts` |

### v1.1 Reference Code (in PenBoard-v1-backup)

**CRITICAL: Researcher MUST read these files:**

| Feature | v1.1 File |
|---------|-----------|
| Entity types | `src/types/data-entity.ts` |
| Data panel UI | `src/components/panels/data-panel.tsx` |
| Entity CRUD actions | `src/stores/document-store-data.ts` |
| ERD rendering | `src/canvas/skia/skia-engine.ts` (ERD section) |
| ERD overlays | `src/canvas/skia/skia-overlays.ts` |
| Page type management | `src/stores/document-store-pages.ts` |

### Upstream Patterns (current PenBoard v2)

| Pattern | File |
|---------|------|
| Floating panel | `src/components/VariablesDialog.vue` |
| Property section | `src/components/properties/AppearanceSection.vue` |
| EditorStore | `src/stores/editor.ts` |
| SkiaRenderer | `packages/core/src/renderer/renderer.ts` |

---

## Deferred Ideas

1. **Formula fields** — Computed field values (deferred from v1.0 Phase 2)
2. **Data views with filter/sort** — Notion-like filtered views (implement basic table first, views later if time permits)

---

*Created: 2026-03-23 — Port v1.1 Phase 2 Section C decisions*
