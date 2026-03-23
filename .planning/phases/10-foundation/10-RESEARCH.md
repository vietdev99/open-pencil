# Phase 10: Foundation - Research

**Researched:** 2026-03-23
**Domain:** Fork upstream OpenPencil v1.0 (Vue 3/Tauri 2), rebrand to PenBoard, extend SceneGraph schema, build .pb migration, configure Tauri capabilities
**Confidence:** MEDIUM (upstream @open-pencil/core internals are LOW confidence -- cannot inspect source directly; Tauri 2 capabilities and Bun compile are HIGH; Vue 3/monorepo patterns are HIGH)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **Fork Approach:** GitHub fork with full upstream history, latest stable release tag (v0.10.0). Add `upstream` remote. New repo at `D:\Workspace\Messi\Code\PenBoard-v2`. V1.1 stays intact.
- **Rebrand Depth:** Full rebrand immediately (app name, package.json, window titles, Tauri app ID `dev.penboard.app`, MCP server name, AI prompts, README, locales). Create new logo (AI generate, modern flat style). File extension: `.pb` default, read `.op` (legacy) and `.pen` (upstream format).
- **.pb File Migration:** Auto-detect on open (JSON v1.1 vs Kiwi binary v2.0), convert automatically in-memory, save v2.0 when user saves. No CLI migration tool.
- **Extension Placement:** `packages/penboard/` new full package (types + logic + Vue components). Extend @open-pencil/core, do not modify source. Fallback: minimal core modifications if API insufficient.
- **SceneGraph Spike:** Spike as FIRST task of Phase 10 (Plan 10-01). Clone, read @open-pencil/core source, try adding document metadata + per-node field. If API insufficient: minimal core modifications.
- **Tauri Capabilities:** Configure all permissions upfront in Phase 10. Production build test to verify permissions.
- **Dev Environment:** Follow upstream package manager (pnpm for monorepo). Rust toolchain documented in README. Copy .planning/ from v1.1.
- **Testing Strategy:** Full test suite: Vitest unit + Playwright E2E from Phase 10. Co-located tests: `packages/penboard/src/<module>/__tests__/`. Vitest workspace config for monorepo.
- **CI/CD:** Extend upstream CI/CD, add Tauri build matrix, add PenBoard-specific tests.
- **Git Workflow:** Main + feature branches, conventional commits.
- **V1.1 Code Reference:** V1.1 repo open side-by-side. AI translate React to Vue. Pure logic files copied directly with import path adaptation.
- **Upstream Sync:** Manual sync by user, upstream remote tracked for fetch + cherry-pick.
- **MCP Sidecar PoC:** Quick PoC in Phase 10 (5-10 min spike of `bun build --compile` hello-world MCP server).
- **Theme / Color:** Upstream default theme + custom accent color matching PenBoard brand.

### Claude's Discretion
- Export pattern for packages/penboard (named exports vs sub-path) -- choose what fits upstream conventions
- Exact Tauri permission scope list -- derive from extension requirements
- Logo color palette -- pick modern flat colors that work for both dark/light themes

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| FORK-01 | Fork upstream OpenPencil v1.0, re-brand to PenBoard (app name, package, window titles, icons) | Upstream v0.10.0 is latest stable; monorepo structure documented; rebrand pattern established in v1.0 Phase 1 |
| FORK-02 | Extend SceneGraph schema with PenBoard metadata (connections[], dataEntities[], per-node context/dataBinding) | SceneGraph flat Map model documented; Kiwi schema extension approach identified; spike needed to verify API |
| FORK-03 | .pb migration tool imports v1.1 JSON files into v2.0 Kiwi binary format preserving all extension data | PenDocument JSON structure known from v1.1; Kiwi codec has 533-definition schema; auto-detect + in-memory conversion approach |
| FORK-04 | Tauri capabilities configured for all PenBoard permissions (fs, dialog, opener, webview) | Tauri 2 capability system fully documented; permission identifiers verified; scope configuration patterns known |
</phase_requirements>

## Summary

Phase 10 is the foundational setup for PenBoard v2.0: fork upstream OpenPencil v1.0 (Vue 3 + Tauri 2 + @open-pencil/core monorepo at v0.10.0), rebrand to PenBoard, extend the SceneGraph schema with PenBoard-specific metadata fields (connections[], dataEntities[], per-node context/dataBinding), build a .pb JSON importer so existing v1.1 files can be opened, configure Tauri capabilities for all required permissions, and set up the development environment. This phase has NO feature implementation -- it establishes the codebase, type system, and infrastructure that all subsequent phases (11-19) build upon.

The most critical risk is the SceneGraph extension mechanism in @open-pencil/core. The upstream uses a flat `Map<id, SceneNode>` with nanoevents and a Kiwi binary codec with 533 definitions. Whether this can be extended with PenBoard-specific document-level metadata (connections[], dataEntities[]) and per-node fields (context, dataBinding) without modifying core source is LOW confidence -- the spike task (10-01) must resolve this before any other work proceeds. The architecture research identified two viable approaches: (A) extend Kiwi schema with new definitions and add metadata fields to the document root, or (B) store PenBoard metadata in a separate JSON within the ZIP archive (sidecar approach). Approach A is preferred for undo/redo and CRDT consistency.

The secondary risk is Tauri's deny-by-default permission model. All capabilities must be declared upfront in `src-tauri/capabilities/penboard.json` and verified in a production build -- features that work in `tauri dev` can silently fail in production builds.

**Primary recommendation:** Start with the SceneGraph spike (read @open-pencil/core source, test extension mechanism), then proceed with rebrand, schema extension, .pb migration, Tauri capabilities, and MCP sidecar PoC -- in that order. The spike result determines the entire Phase 10-19 architecture.

## Standard Stack

### Core (Upstream -- DO NOT add, already present)

| Library | Version | Purpose | Notes |
|---------|---------|---------|-------|
| Vue 3 | ^3.5.29 | UI framework | Upstream standard |
| Tauri 2 | latest | Desktop app shell | ~7MB binary |
| @open-pencil/core | monorepo | Engine: SceneGraph, SkiaRenderer, Yoga WASM, Kiwi codec | Extension target |
| @open-pencil/mcp | monorepo | MCP server (Hono, stdio + HTTP) | Tool registry target |
| @open-pencil/cli | monorepo | Headless CLI | Uses core engine |
| Reka UI | ^2.9.0 | Vue 3 headless components (Radix UI port) | UI primitives |
| Tailwind CSS | ^4.2.1 | Utility-first CSS | With Tailwind Variants |
| Vercel AI SDK | ^6.0.105 | AI chat hooks | @ai-sdk/vue for Vue |
| canvaskit-wasm | upstream | GPU-accelerated canvas | Skia WASM |
| yoga-layout | upstream | Flexbox + CSS Grid layout | WASM fork |
| Yjs + Trystero | upstream | P2P collaboration CRDT | WebRTC |
| Bun | runtime | Package manager + runtime | Monorepo workspaces |

### Phase 10 Additions

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| (none for Phase 10) | — | — | Phase 10 adds NO new npm dependencies |

### Tauri Plugins (verify before adding -- may already be in upstream)

| Plugin | Rust Crate | JS Package | Purpose |
|--------|-----------|------------|---------|
| File System | `tauri-plugin-fs` | `@tauri-apps/plugin-fs` | Read/write .pb files |
| Dialog | `tauri-plugin-dialog` | `@tauri-apps/plugin-dialog` | Open/save file dialogs |
| Opener | `tauri-plugin-opener` | `@tauri-apps/plugin-opener` | Open URLs in system browser |
| Shell | `tauri-plugin-shell` | `@tauri-apps/plugin-shell` | Spawn MCP sidecar (future) |

**Installation (only for plugins NOT already in upstream):**
```bash
# In src-tauri/ directory
cargo add tauri-plugin-opener  # if not present
# In project root
bun add @tauri-apps/plugin-opener  # if not present
```

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Extend Kiwi schema (Approach A) | Sidecar JSON in ZIP (Approach B) | B is simpler but breaks undo/redo consistency and CRDT sync |
| packages/penboard/ new package | Extend @open-pencil/core directly | Modifying core makes upstream sync harder; separate package preserves boundary |
| Auto-detect .pb format on open | Separate CLI migration tool | User decided: no CLI tool, auto-detect is cleaner UX |

## Architecture Patterns

### Upstream Monorepo Structure

```
open-pencil/
├── packages/
│   ├── core/          # @open-pencil/core (engine, renderer, layout, codec, kiwi, tools)
│   │   └── src/
│   │       ├── scene-graph.ts    # SceneGraph (flat Map<id, SceneNode>), events
│   │       ├── types.ts          # Color, Vector, Matrix, Rect, SceneNode
│   │       ├── renderer/         # SkiaRenderer (10 files, ~3200 LOC)
│   │       ├── layout/           # computeLayout (Yoga WASM)
│   │       ├── kiwi/             # .fig codec (533 definitions)
│   │       ├── tools/            # defineTool() pattern, ALL_TOOLS registry
│   │       │   ├── schema.ts     # defineTool() function
│   │       │   ├── registry.ts   # ALL_TOOLS array
│   │       │   ├── read.ts       # 7 read tools
│   │       │   ├── create.ts     # 4 create tools
│   │       │   ├── modify.ts     # 10 modify tools
│   │       │   └── structure.ts  # 4 organize tools
│   │       ├── clipboard/
│   │       ├── vector/
│   │       ├── snap/
│   │       └── undo/
│   ├── cli/           # @open-pencil/cli (headless, citty + agentfmt)
│   ├── mcp/           # @open-pencil/mcp (Hono HTTP + stdio)
│   └── docs/          # VitePress site (openpencil.dev)
├── src/               # Vue app (components, composables, stores)
├── desktop/           # Tauri v2 (Rust + config)
│   └── src-tauri/
│       ├── src/
│       ├── capabilities/
│       │   └── default.json
│       └── tauri.conf.json
└── tests/             # E2E (188 tests) + unit (764 tests)
```

### PenBoard Extension Package (NEW)

```
packages/
├── penboard/                      # NEW: @penboard/core
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── types/                 # PenBoard-specific types
│       │   ├── connection.ts      # ScreenConnection
│       │   ├── data-entity.ts     # DataEntity, DataField, DataRow
│       │   ├── data-binding.ts    # DataBinding
│       │   ├── component-args.ts  # ComponentArgument, ArgumentBinding
│       │   └── index.ts           # Re-exports
│       ├── migration/             # .pb JSON -> SceneGraph converter
│       │   ├── pb-importer.ts     # Auto-detect + parse v1.1 JSON
│       │   ├── node-mapper.ts     # PenNode -> SceneNode mapping
│       │   └── metadata-mapper.ts # connections[], entities[] mapping
│       ├── tools/                 # PenBoard-specific ToolDefs (future phases)
│       ├── composables/           # Vue composables (future phases)
│       ├── components/            # Vue components (future phases)
│       └── __tests__/             # Co-located tests
│           ├── migration/
│           └── types/
```

### Pattern 1: SceneGraph Extension Approaches

**Approach A (Recommended): Extend Kiwi Schema**
```
@open-pencil/core Kiwi Schema
  ├── Existing 533 definitions (NodeChange, 538 fields per node)
  ├── NEW: PenBoardMetadata message
  │   ├── connections: ScreenConnection[]
  │   ├── dataEntities: DataEntity[]
  │   └── workspace: string
  └── NEW: SceneNode extensions
      ├── context?: string
      ├── dataBinding?: DataBinding
      └── argumentBindings?: Record<string, ArgumentBinding[]>
```

**Approach B (Fallback): Sidecar Metadata in ZIP**
```
.openpencil file (ZIP archive)
  ├── canvas.fig          (standard Kiwi binary)
  └── penboard.json       (PenBoard metadata)
      ├── connections[]
      ├── dataEntities[]
      └── nodeExtensions: Map<nodeId, { context?, dataBinding? }>
```

**Decision tree for spike (10-01):**
1. Can we add fields to SceneNode type? -> If YES, use Approach A for per-node fields
2. Can we add document-level metadata to Kiwi schema? -> If YES, use Approach A for connections/entities
3. If NEITHER works without core modifications -> Use Approach B (sidecar JSON)
4. If Approach B has undo/redo issues -> Minimal core modifications (track changes, PR upstream)

### Pattern 2: Tauri Capabilities Configuration

```json
// src-tauri/capabilities/penboard.json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "penboard-capabilities",
  "description": "PenBoard extension permissions",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "core:window:allow-create-webview-window",
    "fs:default",
    {
      "identifier": "fs:scope",
      "allow": [
        { "path": "$HOME/**/*.pb" },
        { "path": "$HOME/**/*.op" },
        { "path": "$HOME/**/*.pen" },
        { "path": "$HOME/**/*.openpencil" },
        { "path": "$DOCUMENT/**/*" },
        { "path": "$DOWNLOAD/**/*" },
        { "path": "$TEMP/**/*" }
      ]
    },
    "dialog:default",
    "opener:default",
    {
      "identifier": "shell:allow-spawn",
      "allow": [
        { "name": "binaries/penboard-mcp", "sidecar": true }
      ]
    }
  ]
}
```

### Pattern 3: .pb Auto-Detection and Import

```typescript
// packages/penboard/src/migration/pb-importer.ts
export function detectFileFormat(buffer: ArrayBuffer): 'pb-json' | 'kiwi-binary' {
  const view = new Uint8Array(buffer)
  // Kiwi/fig files start with specific magic bytes
  // JSON files start with '{' (0x7B) or whitespace + '{'
  const firstByte = view[0]
  if (firstByte === 0x7B || (firstByte <= 0x20 && view.find(b => b > 0x20) === 0x7B)) {
    return 'pb-json'
  }
  return 'kiwi-binary'
}

export function importPbJson(json: string): SceneGraphData {
  const doc: PenDocument = JSON.parse(json)
  return {
    nodes: flattenNodesToMap(doc.children, doc.pages),
    metadata: {
      connections: doc.connections ?? [],
      dataEntities: doc.dataEntities ?? [],
      workspace: doc.workspace,
    },
    variables: doc.variables ?? {},
    themes: doc.themes ?? {},
  }
}
```

### Pattern 4: Rebrand Search-Replace Pattern

Based on v1.0 Phase 1 experience (42 files, 15 locales), rebrand targets:
```
OpenPencil    -> PenBoard           (app name)
open-pencil   -> penboard           (package names, kebab-case)
openpencil    -> penboard           (URLs, identifiers)
open_pencil   -> penboard           (Rust snake_case)
dev.openpencil.app -> dev.penboard.app  (Tauri app ID)
```

Specific files to rebrand:
- `package.json` (root + all packages): name, description, repository
- `tauri.conf.json`: productName, identifier, title
- `desktop/src-tauri/Cargo.toml`: package name
- `src/` Vue components: window title, about dialog, branding text
- Locale files: app name strings
- README.md: project description, badges
- AI prompts: system prompt references to app name
- MCP server: server name in registration

### Anti-Patterns to Avoid

- **Modifying @open-pencil/core source files directly:** Use extension mechanisms, TypeScript module augmentation, or a separate package. Direct modifications make upstream cherry-pick sync impossible.
- **Deep Vue reactivity on document data:** Use `shallowRef()` + `triggerRef()`, never `reactive()` for large document structures. Deep reactivity on 200+ nodes causes 10x performance regression.
- **Using `structuredClone()` on Vue proxied objects:** Always call `toRaw()` before `structuredClone()`. Vue Proxies throw `DataCloneError`.
- **Assuming `tauri dev` permissions equal production:** Always test capabilities in a production build (`bun run tauri build`). Dev mode may have broader permissions.
- **Creating a dual-store pattern:** SceneGraph is THE source of truth. Do not create separate Vue stores for PenBoard extension data. Use SceneGraph events + thin reactive wrappers.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| File format detection | Custom magic byte parser | Check first non-whitespace byte for JSON `{` vs Kiwi binary header | Simple heuristic, Kiwi has distinct binary header |
| Node ID generation | `Math.random()` | `crypto.getRandomValues()` / upstream's ID generator | Upstream convention explicitly forbids Math.random() |
| Import path aliases | Custom webpack config | Follow upstream `@/` alias convention + TypeScript project references | Consistency with monorepo tooling |
| Layout computation | Port custom canvas-layout-engine.ts | Use upstream Yoga WASM layout engine | Yoga implements full CSS flexbox+grid spec correctly |
| Component library | Port shadcn/ui components | Use Reka UI (already in upstream) | Same primitives, Vue-native, already configured |
| State management | Create Pinia stores for document data | Use SceneGraph events + shallowRef composables | SceneGraph IS the store; avoid dual-store |
| MCP tool registration | Custom tool router | Use upstream `defineTool()` + `ALL_TOOLS` pattern | Auto-registers across AI, MCP, and CLI |

**Key insight:** Phase 10 adds almost no new code. It sets up the codebase structure, extends types, and configures infrastructure. The temptation to start building features must be resisted -- foundation correctness prevents cascading rewrites in Phases 11-19.

## Common Pitfalls

### Pitfall 1: SceneGraph Extension API May Not Support Custom Fields
**What goes wrong:** The Kiwi schema has a fixed set of 533 definitions. Adding custom fields may require modifying the codec source, which is inside @open-pencil/core.
**Why it happens:** Kiwi binary codecs are schema-defined. Unlike JSON, you cannot add arbitrary fields without schema changes.
**How to avoid:** The spike (10-01) MUST test: (a) can we add a new message type to the Kiwi schema? (b) can we add optional fields to SceneNode? If not, fall back to sidecar JSON in the ZIP archive.
**Warning signs:** Kiwi encode/decode throws for unknown fields; saved files lose PenBoard metadata on reload.

### Pitfall 2: Tauri Capabilities Silently Block Features in Production
**What goes wrong:** Features work in `tauri dev` but silently fail in `tauri build` production binaries because permissions are missing.
**Why it happens:** Tauri's deny-by-default security model. Dev mode may have broader defaults. Missing permissions produce no helpful error messages.
**How to avoid:** Create `capabilities/penboard.json` with ALL required permissions before any feature work. Test every permission in a production build on all 3 platforms.
**Warning signs:** Feature works in dev, blank/silent failure in production. Console shows "Permission denied" or "Command not allowed".

### Pitfall 3: Monorepo Import Paths Break During Migration
**What goes wrong:** TypeScript compilation fails with hundreds of "module not found" errors when porting code into monorepo structure.
**Why it happens:** PenBoard v1.1 uses flat `@/*` imports. Upstream uses `@open-pencil/core/scene-graph` subpath exports. Cross-package imports require explicit boundaries.
**How to avoid:** Map the dependency graph before creating packages. Use TypeScript project references (`composite: true`). Set up `exports` field in each package.json.
**Warning signs:** `tsc --noEmit` passes at root but fails for individual packages.

### Pitfall 4: .pb JSON Import Loses Data During Node Flattening
**What goes wrong:** PenBoard v1.1 uses nested children[] arrays. Upstream uses flat Map<id, SceneNode> with parentId references. Flattening loses parent-child relationships or creates orphaned nodes.
**Why it happens:** The nested-to-flat conversion must correctly set parentId on every node and handle pages, groups, frames, and ref instances.
**How to avoid:** Write unit tests for the node flattener with real v1.1 .pb files. Test round-trip: import JSON -> save Kiwi -> reload -> verify all nodes, connections, entities preserved.
**Warning signs:** Imported documents show missing nodes, wrong parent-child nesting, or lost extension data.

### Pitfall 5: Upstream Package Manager Mismatch
**What goes wrong:** User decided "follow upstream (likely pnpm)" but upstream uses Bun. Using pnpm with Bun workspace configs may cause lockfile conflicts.
**Why it happens:** Research confirmed upstream uses `bun install` with `bun.lock` and `"workspaces": ["packages/*"]` in root package.json.
**How to avoid:** Use Bun as package manager (confirmed upstream standard). Do NOT introduce pnpm -- it would conflict with upstream's bun.lock and workspace configuration.
**Warning signs:** Lockfile conflicts, dependency resolution differences between pnpm and Bun.

### Pitfall 6: Bun Compile for MCP Sidecar May Fail on Cross-Platform
**What goes wrong:** `bun build --compile` produces a binary for the current platform only. Cross-compiling for all 3 targets (Windows, macOS, Linux) requires CI matrix or specific flags.
**Why it happens:** Bun compile embeds the Bun runtime for the host architecture. Cross-compilation support may be limited.
**How to avoid:** The MCP sidecar PoC in Phase 10 validates this works on the current OS. Full cross-platform build is deferred to Phase 18.
**Warning signs:** Compiled binary only works on build machine, not on target platforms.

## Code Examples

### Example 1: Detecting File Format (for .pb import)

```typescript
// packages/penboard/src/migration/detect-format.ts
export type FileFormat = 'pb-json-v1' | 'openpencil-kiwi' | 'unknown'

export function detectFileFormat(buffer: ArrayBuffer): FileFormat {
  const bytes = new Uint8Array(buffer.slice(0, 16))

  // JSON files start with optional whitespace + '{'
  for (let i = 0; i < Math.min(bytes.length, 8); i++) {
    if (bytes[i] > 0x20) {
      return bytes[i] === 0x7B ? 'pb-json-v1' : 'openpencil-kiwi'
    }
  }
  return 'unknown'
}
```

### Example 2: PenBoard Types Extension

```typescript
// packages/penboard/src/types/connection.ts
export interface ScreenConnection {
  id: string
  sourceElementId: string
  sourcePageId: string
  targetPageId: string
  targetFrameId?: string
  label?: string
  triggerEvent: 'click' | 'hover' | 'submit'
  transitionType: 'push' | 'modal' | 'replace'
}

// packages/penboard/src/types/index.ts
export type { ScreenConnection } from './connection'
export type { DataEntity, DataField, DataRow, DataBinding } from './data-entity'
export type { ComponentArgument, ArgumentBinding } from './component-args'
```

### Example 3: Tauri Capability for PenBoard

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "penboard",
  "description": "PenBoard storyboard extension permissions",
  "windows": ["main", "preview"],
  "permissions": [
    "core:default",
    "core:window:default",
    "fs:default",
    "fs:allow-read-file",
    "fs:allow-write-file",
    "fs:allow-read-text-file",
    "fs:allow-write-text-file",
    "fs:allow-stat",
    {
      "identifier": "fs:scope",
      "allow": [
        { "path": "$HOME/**/*.pb" },
        { "path": "$HOME/**/*.op" },
        { "path": "$HOME/**/*.pen" },
        { "path": "$HOME/**/*.openpencil" },
        { "path": "$DOCUMENT/**/*" },
        { "path": "$DOWNLOAD/**/*" },
        { "path": "$TEMP/**/*" }
      ]
    },
    "dialog:default",
    "opener:default",
    {
      "identifier": "shell:allow-spawn",
      "allow": [
        { "name": "binaries/penboard-mcp", "sidecar": true }
      ]
    }
  ]
}
```

### Example 4: MCP Sidecar PoC (bun build --compile)

```typescript
// poc/mcp-sidecar-poc.ts (hello-world spike)
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'

const server = new Server(
  { name: 'penboard-mcp', version: '2.0.0' },
  { capabilities: { tools: {} } }
)

server.setRequestHandler('tools/list', async () => ({
  tools: [{ name: 'hello', description: 'PoC tool', inputSchema: { type: 'object', properties: {} } }]
}))

const transport = new StdioServerTransport()
await server.connect(transport)
```

```bash
# Build standalone binary
bun build --compile poc/mcp-sidecar-poc.ts --outfile poc/penboard-mcp

# Test it works
echo '{"jsonrpc":"2.0","method":"initialize","params":{"capabilities":{}},"id":1}' | ./poc/penboard-mcp
```

## State of the Art

| Old Approach (PenBoard v1.1) | Current Approach (v2.0 Upstream) | When Changed | Impact |
|------------------------------|----------------------------------|--------------|--------|
| React 19 + TanStack Start | Vue 3 + Reka UI | OpenPencil v1.0 (2026) | Full UI rewrite |
| Electron 35 | Tauri 2 | OpenPencil v0.7+ | 7MB vs 120MB binary |
| Zustand v5 stores | Vue reactive (shallowRef + triggerRef) + SceneGraph events | Architecture change | No dual-store pattern |
| Custom SkiaEngine | @open-pencil/core SkiaRenderer (10 files) | Architecture change | No syncFromDocument() |
| Custom layout engine | Yoga WASM (full flexbox + CSS Grid) | Architecture change | Standards-compliant layout |
| Nitro (h3) server API | Tauri commands (Rust IPC) | Architecture change | No HTTP server in desktop |
| .pb JSON files | Kiwi binary + Zstd + ZIP (.openpencil format) | Architecture change | Figma-compatible codec |
| MCP via Nitro HTTP route | MCP standalone sidecar binary | Architecture change | No bundled Node.js |
| Flat src/ directory | Monorepo packages/ | Architecture change | Explicit package boundaries |

**Deprecated/outdated:**
- PenBoard v1.1's custom `SkiaEngine.syncFromDocument()` pipeline: replaced by SceneGraph event-driven rendering
- PenBoard v1.1's Nitro server API: Tauri has no HTTP server; use Rust commands + IPC
- PenBoard v1.1's BroadcastChannel for preview communication: use Tauri event system between windows
- PenBoard v1.1's `canvas-layout-engine.ts`: replaced by Yoga WASM in upstream

## Open Questions

1. **SceneGraph Extension Mechanism (HIGHEST PRIORITY)**
   - What we know: SceneGraph is a flat Map<id, SceneNode> with nanoevents. Kiwi codec has 533 definitions.
   - What's unclear: Can custom fields be added to SceneNode without modifying @open-pencil/core source? Can document-level metadata be added to the Kiwi schema? What are the actual extension hooks?
   - Recommendation: The spike task (10-01) MUST answer this before any other work. Clone upstream, read the source, attempt to add a field.

2. **Upstream vs Fork: Core Modifications**
   - What we know: User decided "extend, don't modify" with fallback to "minimal core modifications".
   - What's unclear: How minimal can modifications be if the extension API is insufficient? Will upstream accept PRs for extension hooks?
   - Recommendation: Document every core modification in a separate commit tagged `[core-mod]` for upstream PR consideration.

3. **Package Manager: Bun vs pnpm**
   - What we know: User said "follow upstream (likely pnpm)". Research confirmed upstream uses Bun.
   - What's unclear: Nothing -- this is now clear.
   - Recommendation: Use Bun. The user's "likely pnpm" assumption was incorrect. Upstream uses `bun install` with `bun.lock`.

4. **Kiwi Schema Extension for .pb Import**
   - What we know: Kiwi binary codec has a fixed schema. PenBoard needs custom fields that don't exist in the schema.
   - What's unclear: Can the Kiwi schema be extended without breaking .fig compatibility? Are unknown fields silently dropped or cause errors?
   - Recommendation: Test during spike. If extending breaks compatibility, use sidecar JSON approach.

5. **Tauri Sidecar Binary Naming for Cross-Platform**
   - What we know: Tauri expects `binaries/name-$TARGET_TRIPLE` format. `bun build --compile` produces host-platform binaries.
   - What's unclear: Does `bun build --compile` support cross-compilation? Will Phase 10 PoC need CI matrix?
   - Recommendation: Phase 10 PoC only needs current OS. Full cross-platform build deferred to Phase 18 CI matrix.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest (unit) + Playwright (E2E) -- upstream has 764 unit + 188 E2E tests |
| Config file | Upstream: vitest in monorepo workspace config; Playwright in `playwright.config.ts` |
| Quick run command | `bun run test:unit` |
| Full suite command | `bun run test` (E2E) + `bun run test:unit` |

### Phase Requirements -> Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FORK-01 | App launches as "PenBoard" with correct branding on all 3 platforms | E2E | `bunx playwright test tests/branding.spec.ts` | Wave 0 |
| FORK-02 | SceneGraph schema includes connections[], dataEntities[], context, dataBinding | unit | `bun test packages/penboard/src/__tests__/schema-extension.test.ts` | Wave 0 |
| FORK-03 | v1.1 .pb JSON file imports into v2.0 preserving all extension data | unit | `bun test packages/penboard/src/__tests__/migration/pb-import.test.ts` | Wave 0 |
| FORK-04 | Tauri capabilities allow fs, dialog, opener, webview in production build | E2E + manual | `bunx playwright test tests/capabilities.spec.ts` | Wave 0 |

### Sampling Rate
- **Per task commit:** `bun run test:unit` (fast, <10s)
- **Per wave merge:** `bun run test:unit && bun run check` (lint + type check + unit)
- **Phase gate:** Full suite green + production build test before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `packages/penboard/src/__tests__/schema-extension.test.ts` -- covers FORK-02 (SceneGraph schema extension)
- [ ] `packages/penboard/src/__tests__/migration/pb-import.test.ts` -- covers FORK-03 (.pb import)
- [ ] `tests/branding.spec.ts` -- covers FORK-01 (E2E branding verification)
- [ ] `tests/capabilities.spec.ts` -- covers FORK-04 (E2E Tauri permission verification)
- [ ] `packages/penboard/vitest.config.ts` -- Vitest workspace config for penboard package
- [ ] Vitest workspace config for monorepo (`vitest.workspace.ts` at root)

## Sources

### Primary (HIGH confidence)
- [OpenPencil GitHub Repository](https://github.com/open-pencil/open-pencil) -- Monorepo structure, README, tech stack confirmed
- [OpenPencil PLAN.md](https://github.com/open-pencil/open-pencil/blob/master/PLAN.md) -- Architecture, SceneGraph, Kiwi codec, tool system
- [OpenPencil AGENTS.md](https://github.com/open-pencil/open-pencil/blob/master/AGENTS.md) -- ToolDef registry, defineTool(), ALL_TOOLS, code conventions, subpath exports
- [OpenPencil v0.10.0 Release](https://github.com/open-pencil/open-pencil/releases/tag/v0.10.0) -- Latest stable release (March 15, 2026)
- [Tauri 2 Capabilities](https://v2.tauri.app/security/capabilities/) -- Permission system, file format, directory conventions
- [Tauri 2 File System Plugin](https://v2.tauri.app/plugin/file-system/) -- Permission identifiers, scope configuration
- [Tauri 2 Opener Plugin](https://v2.tauri.app/plugin/opener/) -- Permission identifiers, API
- [Tauri 2 Dialog Plugin](https://v2.tauri.app/plugin/dialog/) -- Permission identifiers
- [Tauri 2 Sidecar](https://v2.tauri.app/develop/sidecar/) -- External binary embedding, target triple naming
- [Bun Compile Documentation](https://bun.com/docs/bundler/executables) -- `bun build --compile` for standalone binaries
- PenBoard v1.1 source code -- Types (pen.ts), stores, tests verified by direct inspection

### Secondary (MEDIUM confidence)
- [OpenPencil Features](https://openpencil.dev/guide/features) -- 90+ tools, component system
- [Tauri 2 Shell Plugin](https://v2.tauri.app/plugin/shell/) -- Sidecar spawn permissions
- [Tauri Sidecar Node.js Guide](https://v2.tauri.app/learn/sidecar-nodejs/) -- Node.js as external binary
- [Building MCP Servers with Bun](https://dev.to/gorosun/building-high-performance-mcp-servers-with-bun-a-complete-guide-32nj) -- Bun MCP server patterns

### Tertiary (LOW confidence)
- @open-pencil/core internal SceneGraph API -- Cannot inspect source directly; inferred from PLAN.md + AGENTS.md. Actual extension mechanism needs spike verification.
- Kiwi codec extension capability -- Inferred from "533 definitions" description; actual schema extensibility unknown until tested.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- upstream stack confirmed from multiple sources (README, package.json, releases)
- Architecture patterns: MEDIUM -- monorepo structure confirmed, but SceneGraph extension mechanism is LOW confidence
- Pitfalls: MEDIUM-HIGH -- Tauri permissions verified against official docs; Vue reactivity patterns verified; SceneGraph-specific pitfalls need spike validation
- .pb migration: MEDIUM -- PenDocument JSON structure fully known; Kiwi codec mapping needs testing

**Research date:** 2026-03-23
**Valid until:** 2026-04-07 (14 days -- SceneGraph spike result may invalidate architecture decisions)
