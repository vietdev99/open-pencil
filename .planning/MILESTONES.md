# Milestones

## v1.0 PenBoard MVP (Shipped: 2026-03-17)

**Phases completed:** 4 phases, 16 plans
**Timeline:** 2 days (2026-03-16 → 2026-03-17)
**Commits:** 58 | **Files changed:** 111 | **LOC:** 65,359 TypeScript

**Key accomplishments:**

1. Full rebrand OpenPencil → PenBoard (42 files, 15 locales, zero references remaining)
2. Screen connection system with property panel UI, canvas badge overlay, and undo/redo
3. Notion-like data entity management with 9 field types, inline-editable tables, filter/sort views
4. ERD page visualization with SkiaErdRenderer, relation edges, and cardinality markers
5. Reusable component system with 5 argument types, drag-connect binding, resolution pipeline
6. Connection highlight mode with focus+dim arrows, cross-page indicators, navigate modal

**Requirements:** 35/35 satisfied (7 Canvas, 5 Connections, 10 Data/ERD, 8 Shared Components, 5 Design Tokens)

---

## v1.1 Data-Driven Design (Shipped: 2026-03-21)

**Phases completed:** 11 phases (5-9 + inserted 07.1, 07.2, 07.3, 09.1), 28 plans
**Timeline:** 4 days (2026-03-17 → 2026-03-21)

**Key accomplishments:**

1. Data binding from ERD entities to UI components with field mapping and cascade cleanup
2. Per-element AI context annotations persisting in .pb files and feeding AI prompts
3. Interactive HTML preview with screen navigation, sample data, and sandbox isolation
4. Auto-generated workflow visualization (mermaid) from connections and data flows
5. MCP integration: 39 tools covering all v1.1 capabilities for external AI agents
6. Canvas zoom performance: bitmap snapshot during gesture, offthread sync, viewport filtering
7. PenBoard workspace: external mermaid docs in .penboard/ directory, Canvas/Flow tab UI
8. 9 code generators (React, HTML, Vue, Svelte, Flutter, SwiftUI, Compose, RN, CSS Variables)

**Requirements:** 19/19 satisfied (4 BIND, 3 CTX, 4 PREV, 3 WF, 5 MCP)

**Last phase number:** 09.1

---

