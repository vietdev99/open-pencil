# Phase 10: Foundation - Context

**Gathered:** 2026-03-23
**Status:** Ready for planning

<domain>
## Phase Boundary

Fork upstream OpenPencil v1.0, re-brand to PenBoard, extend SceneGraph schema for all 9 extension categories, build .pb file migration, configure Tauri capabilities, set up development environment. This is the foundation that all subsequent phases (11-19) build upon.

Requirements: FORK-01, FORK-02, FORK-03, FORK-04

</domain>

<decisions>
## Implementation Decisions

### A. Fork Approach
- **GitHub fork** with full upstream history (not fresh git init)
- Add `upstream` remote, track for future updates via cherry-pick
- Fork from **latest stable release tag** (verify exact tag during execution)
- **New repo** alongside current PenBoard: `D:\Workspace\Messi\Code\PenBoard-v2` or similar
- v1.1 PenBoard repo stays intact for reference during porting

### B. Rebrand Depth
- **Full rebrand** immediately (like v1.0 Phase 1: app name, package.json, window titles, Tauri app ID, MCP server name, AI prompts, README, locales)
- **Create new logo**: AI generate + refine, modern flat style (like Figma/Notion/Linear)
- File extension: **`.pb` default**, read `.op` (legacy) AND `.pen` (upstream format)
- Tauri app ID: **`dev.penboard.app`**

### C. .pb File Migration
- **Auto-detect on open**: detect JSON (v1.1) vs Kiwi binary (v2.0), convert automatically in-memory
- **Full preservation**: connections, entities, data bindings, context, component args -- all mapped to v2.0 schema
- **Convert in-memory, save v2.0 when user saves**: original file untouched until explicit save
- No separate CLI migration tool (auto-detect handles it)

### D. Extension Placement
- **`packages/penboard/`** new package in monorepo: contains types, pure logic, Vue composables, AND Vue components (full self-contained package)
- Vue components live in packages/penboard (not scattered in app src/)
- **Extend @open-pencil/core, do not modify source**: use SceneGraph events + extension API
- Fallback if SceneGraph not extensible enough: **minimal core modifications** (track changes, PR upstream if appropriate)

### E. SceneGraph Spike
- **Spike as first task of Phase 10** (Plan 10-01): clone, read @open-pencil/core source, try adding document metadata + per-node field
- If API insufficient: minimal core modifications (not fork, not sidecar file)

### F. Tauri Capabilities
- **Configure all permissions upfront** in Phase 10: fs (read/write .pb/.pen), dialog (open/save), opener (preview in browser), webview (preview window)
- **Production build test** in Phase 10 to verify permissions work (not just dev mode)

### G. Dev Environment
- **Package manager**: follow upstream (likely pnpm for monorepo)
- **Rust toolchain**: document setup steps in README (rustup, tauri-cli, platform deps)
- **.planning directory**: copy entire .planning/ from v1.1 to v2.0 repo for GSD workflow continuity

### H. Testing Strategy
- **Full test suite**: Vitest unit tests + Playwright E2E from Phase 10
- **Co-located tests**: `packages/penboard/src/<module>/__tests__/`
- Vitest workspace config for monorepo

### I. CI/CD
- **Extend upstream CI/CD**: keep what upstream has, add Tauri build matrix (macOS/Windows/Linux), add PenBoard-specific tests

### J. Git Workflow
- **Main + feature branches**: conventional commits, feature branches per phase/task
- Same convention as v1.1

### K. V1.1 Code Reference
- V1.1 repo open side-by-side, **AI translate** React code to Vue equivalent with human review
- **Pure logic files copied directly** (resolvers, generators, types) with import path adaptation
- UI components: AI-assisted React-to-Vue translation

### L. Upstream Sync
- **Manual sync** by user when needed (no automated schedule)
- Upstream remote tracked for fetch + cherry-pick

### M. MCP Sidecar PoC
- **Quick PoC in Phase 10**: 5-10 min spike of `bun build --compile` for a hello-world MCP server
- Verify works on current OS, de-risk Phase 18 early

### N. Theme / Color
- **Upstream default theme + custom accent color** matching PenBoard brand
- Accent color derived from logo once designed

### Claude's Discretion
- Export pattern for packages/penboard (named exports vs sub-path) -- choose what fits upstream conventions
- Exact Tauri permission scope list -- derive from extension requirements
- Logo color palette -- pick modern flat colors that work for both dark/light themes

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Upstream Architecture
- `.planning/research/ARCHITECTURE.md` -- SceneGraph flat Map model, extension integration points, data flow
- `.planning/research/STACK.md` -- Vue 3/Tauri 2 stack, only 1 new dep (mermaid), translation tables
- `.planning/research/PITFALLS.md` -- 6 CRITICAL pitfalls to resolve in Phase 10
- `.planning/research/SUMMARY.md` -- Synthesized research with 10-phase ordering rationale

### Project Context
- `.planning/PROJECT.md` -- v2.0 milestone goals, tech stack transition table
- `.planning/REQUIREMENTS.md` -- FORK-01..04 requirements for this phase
- `.planning/ROADMAP.md` -- Phase 10 success criteria

### V1.1 Reference (in current PenBoard repo)
- `src/types/pen.ts` -- PenDocument/PenNode types to map to SceneGraph
- `src/stores/document-store.ts` -- Zustand store patterns to translate to Vue reactive
- `src/stores/document-store-pages.ts` -- Page CRUD to port
- `CLAUDE.md` -- Full v1.1 architecture reference

### Upstream (to be read during spike)
- `packages/core/src/scene-graph.ts` (upstream) -- SceneGraph API, extension points
- `packages/core/src/skia-renderer.ts` (upstream) -- Rendering pipeline hooks
- `PLAN.md` (upstream) -- Architecture overview
- `AGENTS.md` (upstream) -- ToolDef registry pattern

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets (from v1.1)
- `src/types/pen.ts` -- PenDocument, PenNode, PenConnection, DataEntity type definitions (~800 LOC) -- port to v2.0 types
- `src/mcp/tools/*.ts` -- 12 MCP tool implementations (~2,100 LOC pure logic) -- copy directly
- `src/services/codegen/*.ts` -- 9 code generators (~3,000 LOC) -- pure functions, copy directly
- `src/canvas/canvas-layout-engine.ts` -- Layout computation (~400 LOC) -- reference for Yoga migration
- `resolve-data-binding.ts`, `argument-apply.ts` -- Pure resolvers (~400 LOC) -- copy directly

### Established Patterns (v1.1)
- Rebrand pattern: find-replace across 42 files, 15 locales -- reuse approach for upstream
- GSD workflow: .planning/ directory structure, phase-based execution -- copy to v2.0
- Conventional commits with scope-based organization

### Integration Points (upstream)
- @open-pencil/core SceneGraph -- primary integration target for all extensions
- packages/mcp -- MCP tool registration via defineTool() + ALL_TOOLS array
- Tauri tauri.conf.json -- capabilities configuration
- Kiwi binary codec -- schema extension for PenBoard metadata

</code_context>

<specifics>
## Specific Ideas

- Logo: AI-generated modern flat icon, pen + board metaphor, works at 16x16 and 512x512
- Accent color: to be derived from logo, applied over upstream default theme
- V1.1 reference approach: keep old repo at D:\Workspace\Messi\Code\PenBoard, new at D:\Workspace\Messi\Code\PenBoard-v2
- User prefers manual upstream sync (no automation, no schedule)

</specifics>

<deferred>
## Deferred Ideas

None -- discussion stayed within phase scope.

</deferred>

---

*Phase: 10-foundation*
*Context gathered: 2026-03-23*
