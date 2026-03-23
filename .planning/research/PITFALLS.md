# Domain Pitfalls: PenBoard v2.0 Upstream Alignment

**Domain:** React+Electron design tool migration to Vue 3+Tauri 2+@open-pencil/core monorepo
**Researched:** 2026-03-23
**Confidence:** MEDIUM-HIGH (verified against Tauri 2 docs, Vue 3 docs, OpenPencil architecture; some @open-pencil/core API details are LOW confidence due to limited public documentation)

---

## Critical Pitfalls

Mistakes that cause architectural rewrites, data loss, or weeks of wasted effort.

---

### Pitfall 1: React Hook Mental Model Applied to Vue Composables

**Severity:** CRITICAL
**Affected extensions:** ALL 9 extensions

**What goes wrong:**
Developers porting React hooks to Vue composables assume the same execution model. In React, hooks re-execute on every render cycle -- `useState`, `useEffect`, `useMemo` all run again each time the component renders. In Vue, the `setup()` function runs ONCE. `ref()`, `computed()`, and `watch()` set up reactive dependencies that persist for the component's lifetime. Porting a React hook line-by-line produces a composable that either: (a) does not react to changes because reactive dependencies were never established, or (b) over-reacts because `watch()` was used where `computed()` was correct.

**Why it happens:**
React's `useEffect(fn, [dep1, dep2])` pattern requires manual dependency arrays. Vue's `watchEffect()` automatically tracks accessed reactive properties. Developers coming from React instinctively add manual dependency lists to `watch()` when `watchEffect()` would be correct, or they create imperative `watch()` callbacks for what should be declarative `computed()` values.

Specific traps:
- `useState` + `useCallback` patterns become unnecessary -- Vue composables return reactive refs, no setter needed
- `useRef` for mutable non-reactive values maps to plain `let` variables in `setup()` (not `ref()`)
- `useMemo(() => expensive, [deps])` maps to `computed(() => expensive)` with automatic dependency tracking
- `useEffect(() => { return cleanup }, [deps])` maps to `watchEffect()` or `onMounted()`/`onUnmounted()` depending on whether DOM access is needed
- Cleanup functions in React effects return from the effect; Vue uses `onScopeDispose()` or the return value of `watch()`

**Consequences:**
- Canvas sync hooks (`use-canvas-sync.ts`, `use-canvas-events.ts`) silently stop reacting to document changes
- Preview hot-reload composable misses document mutations
- Workflow diagram never regenerates because the watch dependency was wrong
- Data binding section shows stale entity data after updates

**Prevention:**
Create a migration cheat sheet before any porting begins:

| React Pattern | Vue 3 Equivalent | Key Difference |
|--------------|-------------------|----------------|
| `useState(x)` | `ref(x)` | Mutate via `.value =`, no setter function |
| `useReducer` | `reactive({})` or Pinia store | Direct mutation, no dispatch |
| `useEffect(fn, [])` | `onMounted(fn)` | Runs once after DOM mount |
| `useEffect(fn, [dep])` | `watch(dep, fn)` or `watchEffect(fn)` | `watchEffect` auto-tracks deps |
| `useEffect cleanup` | `onUnmounted(fn)` or `onScopeDispose(fn)` | Explicit lifecycle hook |
| `useMemo(fn, [deps])` | `computed(fn)` | Auto-tracks, no dep array |
| `useCallback(fn, [deps])` | Just define the function | No stale closure problem in Vue |
| `useRef(val)` (mutable) | `let val` in setup | Not reactive, just a variable |
| Zustand `useStore(selector)` | `storeToRefs(useStore())` | Pinia/Vue reactive stores |

**Detection:**
- Composable has manual dependency arrays passed to `watch()` that mirror React `useEffect` deps -- likely wrong
- Composable calls `watch()` where the callback only computes a derived value -- should be `computed()`
- Template reactivity breaks after porting but the data looks correct in devtools

**Phase to address:** Phase 1 (Foundation) -- establish patterns before any feature porting begins

---

### Pitfall 2: Zustand Store Architecture Cannot Map 1:1 to Vue Reactive

**Severity:** CRITICAL
**Affected extensions:** ALL 9 extensions (every store is touched)

**What goes wrong:**
PenBoard v1.1 has 9 Zustand stores (`document-store`, `canvas-store`, `history-store`, `ai-store`, `agent-settings-store`, `uikit-store`, `theme-preset-store`, plus page and data slices). Zustand stores use `get()` and `set()` with immutable state updates -- each `set()` call creates a new state object. Vue's reactive system uses mutable proxied objects where direct property assignment triggers updates. Naively wrapping each Zustand store in a Vue `reactive()` object causes:

1. **Deep reactivity on PenDocument** -- Vue's `reactive()` recursively proxies all nested objects. A PenDocument with 200+ nodes, each with fills, strokes, effects, children arrays, gets thousands of Proxy wrappers. Every property access during rendering creates dependency tracking overhead.
2. **Lost immutability guarantees** -- Zustand's `set()` pattern returns a new object reference, making change detection trivial (old !== new). Vue mutates in place, so the history store's `structuredClone` comparisons and the undo system's snapshot approach need rethinking.
3. **Cross-store subscriptions break** -- Zustand's `subscribe()` with selectors has no direct Vue equivalent. `watch()` on a reactive store watches the entire store unless you use `computed()` selectors carefully.

**Why it happens:**
OpenPencil upstream uses `shallowReactive`/`shallowRef` for its core stores, which only tracks top-level property changes. But developers porting PenBoard stores may use `reactive()` (deep) by default, causing massive performance regression on large documents.

**Consequences:**
- Canvas rendering drops to <10fps on documents with 100+ nodes due to deep reactivity tracking overhead
- History undo/redo breaks because mutating the document in-place means the "previous state" reference was also mutated
- Memory usage doubles because every object in the document tree has a Proxy wrapper

**Prevention:**
- Use `shallowRef()` for `PenDocument` and any large nested data structures. Only the `.value` replacement triggers reactivity, not deep property changes.
- Call `triggerRef(docRef)` explicitly after mutations to force re-render.
- For the history store, `structuredClone()` before mutation (same as current) -- but be aware Vue proxies interfere with `structuredClone`. Use `toRaw()` before cloning.
- Follow OpenPencil upstream's pattern: the SceneGraph emits typed events (`node:created`, `node:updated`, `node:deleted`), and the Vue layer listens to these events rather than watching the entire document tree.

```typescript
// WRONG: deep reactivity on large document
const document = reactive(penDocument) // Proxies 1000+ nested objects

// CORRECT: shallow ref with manual trigger
const document = shallowRef(penDocument) // Only .value replacement tracked
function updateNode(id: string, patch: Partial<PenNode>) {
  const raw = toRaw(document.value)
  // mutate raw document...
  triggerRef(document) // manually signal update
}
```

**Detection:**
- Vue devtools shows thousands of reactive dependencies for a single component
- `toRaw()` usage is missing before `structuredClone()` calls
- Undo produces corrupted state (symptoms: wrong node positions, missing children)

**Phase to address:** Phase 1 (Foundation) -- document store migration must be correct before any extension porting

---

### Pitfall 3: Custom SkiaEngine API vs @open-pencil/core SceneGraph Mismatch

**Severity:** CRITICAL
**Affected extensions:** Screen connections, ERD visualization, Data binding, Component arguments, Storyboard UI

**What goes wrong:**
PenBoard v1.1's custom `SkiaEngine` class owns the entire rendering pipeline: `syncFromDocument()` -> flatten nodes -> compute layout -> render. The extensions add custom resolution steps to this pipeline (e.g., `resolveDataBindings()` inserted between `resolveVariables()` and `premeasureText()`). In @open-pencil/core, the SceneGraph is the source of truth and emits events on mutations. The rendering is handled by `SkiaRenderer` internally. There is no `syncFromDocument()` hook to inject custom resolution steps.

Key API mismatches:
- **PenBoard**: `SkiaEngine.syncFromDocument(doc)` -- imperative, called by the store after mutations
- **OpenPencil**: `SceneGraph` event-driven -- mutations trigger `node:updated` events, renderer subscribes automatically
- **PenBoard**: Custom `canvas-layout-engine.ts` with `computeLayoutPositions()`
- **OpenPencil**: Yoga WASM layout engine integrated into core
- **PenBoard**: Flat `RenderNode[]` array with absolute coordinates
- **OpenPencil**: SceneGraph tree with Yoga-computed positions

The 9 extensions all assume PenBoard's pipeline exists. Porting them means adapting to a fundamentally different rendering architecture.

**Why it happens:**
PenBoard forked OpenPencil at v0.4.1 and built a custom SkiaEngine with a specific pipeline. Upstream OpenPencil v1.0 evolved independently with a proper SceneGraph + Yoga architecture. The two codebases diverged significantly in the rendering layer.

**Consequences:**
- Data binding resolution (`resolveDataBinding()`) has no insertion point in the @open-pencil/core pipeline
- ERD renderer (`SkiaErdRenderer`) is a completely custom renderer that does not exist upstream
- Component argument resolution (`applyArgumentValues()`) must adapt to upstream's ref/instance system
- Canvas sync lock mechanism has no equivalent (SceneGraph events replace it)

**Prevention:**
1. **Map PenBoard's pipeline stages to OpenPencil's extension points.** Identify if @open-pencil/core supports:
   - Pre-render hooks (for data binding resolution)
   - Custom node types (for ERD nodes, connection badges)
   - Post-layout hooks (for connection arrows)
2. **If no hooks exist, contribute them upstream** or use the SceneGraph event system to intercept mutations and apply transformations before they reach the renderer.
3. **For ERD rendering**, investigate if it can be a separate canvas overlay or a dedicated SceneGraph subtree rather than a custom renderer class.
4. **For data binding**, resolve bindings when writing to the SceneGraph (at mutation time), not at render time. This inverts the current pipeline order but matches OpenPencil's event-driven model.

**Detection:**
- Extensions reference `SkiaEngine` methods that do not exist in `@open-pencil/core`
- Layout positions are wrong because Yoga computes differently than the custom layout engine
- Canvas shows raw `$variable` refs or unresolved data bindings

**Phase to address:** Phase 1-2 (Foundation + first extension) -- must be resolved before porting ANY extension that touches the canvas

---

### Pitfall 4: Tauri IPC Permission Model Blocks Features Silently

**Severity:** CRITICAL
**Affected extensions:** Interactive HTML preview, MCP server, Workflow visualization (export)

**What goes wrong:**
In Electron, the main process has unrestricted access to the filesystem, network, and child process spawning. PenBoard v1.1 freely opens preview windows, spawns MCP stdio servers, reads/writes `.pb` files from any path, and uses `shell.openExternal()`. In Tauri 2, NOTHING is permitted by default. Every capability must be explicitly declared in `capabilities/*.json` files. If a permission is missing, the API call silently fails or throws a Rust panic that surfaces as a cryptic error in the webview console.

Specific capabilities needed for PenBoard extensions:
- `fs:allow-read` + `fs:allow-write` with scope patterns for `.pb` files (beyond app directories)
- `shell:allow-execute` or `shell:allow-spawn` for MCP stdio server sidecar
- `window:allow-create` for HTML preview window
- `clipboard:allow-write` for workflow diagram export
- Custom capability scopes for file dialogs (`dialog:allow-open`, `dialog:allow-save`)

**Why it happens:**
Electron developers are accustomed to the main process having full system access. Tauri's security model is the opposite -- deny by default, allow explicitly. Missing a single permission declaration means the feature silently fails in production even though it worked in development (where dev mode may have broader permissions).

**Consequences:**
- HTML preview opens blank window (missing `window:allow-create` or CSP violation)
- MCP server fails to start (missing `shell:allow-spawn` for sidecar)
- Save dialog does not appear (missing `dialog:allow-save`)
- File read fails for `.pb` files outside the app data directory (missing filesystem scope)
- All failures are silent or show unhelpful error messages

**Prevention:**
- Create a comprehensive `capabilities/penboard.json` at the start of the project listing ALL required permissions
- Test each capability in isolation on all 3 platforms (Windows WebView2, macOS WKWebView, Linux WebKitGTK)
- Add explicit error handling for Tauri invoke failures -- never assume the call succeeds
- Use Tauri's `allow-list` audit tool to verify all frontend API calls have corresponding permissions

**Detection:**
- Feature works in `tauri dev` but fails in production build
- Console shows "Permission denied" or "Command not allowed" errors
- Feature works on one platform but not another (WebView2 vs WebKitGTK permission handling differs)

**Phase to address:** Phase 1 (Foundation) -- capability file must be established before features are ported

---

### Pitfall 5: HTML Preview Sandbox Architecture Completely Different in Tauri

**Severity:** CRITICAL
**Affected extensions:** Interactive HTML preview

**What goes wrong:**
PenBoard v1.1's preview architecture relies on Nitro server routes (`/api/preview/:id`), SSE hot reload via BroadcastChannel, and `window.open()` to a same-origin URL. In Tauri 2:
1. **No Nitro server** -- Tauri uses Rust commands, not a Node.js HTTP server. There is no server to host preview routes.
2. **No same-origin guarantee** -- Tauri webviews use `tauri://localhost` (or similar custom protocol), and spawned windows may not share the same origin.
3. **BroadcastChannel may not work** -- Cross-webview BroadcastChannel behavior depends on the system WebView implementation and is not guaranteed.
4. **iframe sandbox on Linux is limited** -- WebKitGTK has known issues with sandboxed iframes, and Tauri cannot distinguish between iframe requests and main window requests on Linux/Android.

**Why it happens:**
The entire preview architecture was designed for a browser + Nitro server environment. Tauri eliminates the server and uses a different content serving model.

**Consequences:**
- Preview feature is completely non-functional after naive porting
- Attempting to serve preview HTML via Tauri custom protocol may expose XSS vectors
- BroadcastChannel-based hot reload does not work cross-webview
- Linux users see broken or blank preview (WebKitGTK iframe bugs)

**Prevention:**
Redesign the preview architecture for Tauri from scratch:

1. **Use a Tauri secondary webview window** (not an iframe) to display preview HTML
2. **Generate preview HTML as a self-contained string** and pass it via Tauri IPC to the preview window, which loads it via `srcdoc` or `data:` URI
3. **Replace BroadcastChannel with Tauri event system** (`emit`/`listen`) for hot reload signaling between windows
4. **Replace Nitro POST/GET routes with Tauri commands** that store/retrieve preview data in Rust state
5. **Test extensively on Linux** -- WebKitGTK sandbox behavior differs from Chromium

Alternative: Use the Vercel AI SDK's approach or serve a minimal HTTP server via Tauri sidecar for the preview route, but this adds complexity.

**Detection:**
- Any code referencing `window.open('/api/preview/...')` or `BroadcastChannel` in the Tauri build
- Preview window shows blank content or CORS errors
- Preview works on Windows but crashes on Linux

**Phase to address:** Phase for Interactive HTML Preview -- requires complete architecture redesign, not just porting

---

### Pitfall 6: MCP Server Cannot Run as Nitro Route in Tauri

**Severity:** CRITICAL
**Affected extensions:** MCP extensions (7), all AI-agent integrations

**What goes wrong:**
PenBoard v1.1's MCP server runs in two modes: stdio (spawned by Claude Code) and HTTP (Nitro route). In Tauri:
1. **No Nitro server** -- The HTTP mode has no server to bind to
2. **stdio mode requires a sidecar** -- The MCP server must be a standalone executable, not a bundled library
3. **Node.js may not be available** -- The current MCP server is a Node.js process. Tauri does not bundle Node.js.
4. **Rust-based MCP servers have compatibility issues** -- Claude Desktop and other clients have known issues with non-Node.js MCP servers, causing immediate disconnections after initialization.

OpenPencil upstream already has `packages/mcp` as a separate package, but it must be built as a standalone binary (or run via bundled Node.js sidecar) for Tauri distribution.

**Why it happens:**
Electron bundles Node.js, so running a Node.js MCP server in a child process is trivial. Tauri does not bundle Node.js, and its sidecar system requires pre-compiled binaries for each target platform.

**Consequences:**
- MCP server does not start -- AI agents cannot connect
- stdio transport fails because the executable is not found
- HTTP transport fails because there is no HTTP server
- Installing PenBoard MCP server into Claude Code / Codex / Gemini CLI configs fails

**Prevention:**
Three viable approaches (in order of recommendation):

1. **Node.js sidecar** (recommended) -- Tauri 2 supports Node.js as a sidecar via `@nicedoc/tauri-plugin-node`. Bundle the MCP server as a standalone Node.js script and spawn it as a sidecar with `shell:allow-spawn`. The sidecar binary must be named with the `$TARGET_TRIPLE` suffix for cross-platform builds.

2. **Standalone binary via `pkg` or `bun compile`** -- Compile the MCP server into a standalone executable using `bun build --compile` (since PenBoard uses Bun). Distribute as a sidecar.

3. **Rust-native MCP server** -- Rewrite MCP tools in Rust using `tauri-mcp` crate. Most complex but no Node.js dependency. Risk: compatibility issues with Claude Desktop.

For upstream alignment, follow OpenPencil's `packages/mcp` pattern but ensure the build produces a standalone executable.

**Detection:**
- MCP install command (`mcp-install.ts`) references Nitro routes or Node.js paths that do not exist in Tauri
- `claude mcp list` shows PenBoard server but it immediately disconnects
- Sidecar process exits with "node not found" error

**Phase to address:** Phase for MCP Extensions -- requires sidecar infrastructure setup first

---

## Important Pitfalls

Mistakes that cause significant rework (days to weeks) but are recoverable.

---

### Pitfall 7: .pb File Format Incompatibility with OpenPencil .openpencil Format

**Severity:** IMPORTANT
**Affected extensions:** ALL 9 (all read/write document data)

**What goes wrong:**
PenBoard v1.1 uses `.pb` files -- plain JSON, human-readable, Git-friendly. OpenPencil v1.0 uses `.openpencil` files -- Kiwi binary format with Zstd compression in a ZIP archive (same codec as Figma `.fig` files). The node schemas are different:
- PenBoard: 11 node types with custom extensions (`PenConnection[]`, `DataEntity[]`, `dataBinding`, `aiContext`, `componentArguments`)
- OpenPencil: 29 node types following the Figma Kiwi schema (533 property definitions)

PenBoard extensions add custom fields (`dataBinding`, `aiContext`, `connections[]`, `dataEntities[]`) that do not exist in the Kiwi schema.

**Why it happens:**
PenBoard diverged from OpenPencil's data model when it added storyboard features. The upstream format evolved independently with the Kiwi binary codec.

**Consequences:**
- Existing `.pb` files from PenBoard v1.1 cannot be opened in v2.0 without migration
- Custom PenBoard fields are lost or corrupt when saved in Kiwi binary format
- Users lose their connections, data entities, bindings, and AI context annotations

**Prevention:**
1. **Extend the Kiwi schema** -- Add PenBoard-specific fields to the schema definition. Kiwi supports optional fields, so existing .openpencil files remain compatible.
2. **Build a migration tool** -- `pb-to-openpencil` converter that reads `.pb` JSON and encodes to the extended Kiwi schema. Run once per file on import.
3. **Preserve `.pb` import support** -- Keep the JSON parser as a read path so users can open old files.
4. **Version the schema** -- Add a `penboard_version` field to distinguish PenBoard extensions from vanilla OpenPencil documents.
5. **Use plugin metadata** if upstream Kiwi schema does not support extension fields -- store PenBoard-specific data in a separate JSON within the ZIP archive.

**Detection:**
- Opening a v1.1 `.pb` file in v2.0 shows only the base design, missing all connections and entities
- Saving a v2.0 file and reopening loses PenBoard extension data
- Round-trip test (save + load) changes the document content

**Phase to address:** Phase 1 (Foundation) -- file format compatibility must be resolved before any feature porting

---

### Pitfall 8: Monorepo Import Path Breakage During Migration

**Severity:** IMPORTANT
**Affected extensions:** ALL 9

**What goes wrong:**
PenBoard v1.1 uses flat `src/` structure with `@/*` path alias mapping to `./src/*`. OpenPencil v1.0 is a monorepo:
```
packages/
  core/    @open-pencil/core
  cli/     @open-pencil/cli
  mcp/     @open-pencil/mcp
src/       Vue app (components, composables, stores)
desktop/   Tauri v2 (Rust + config)
```

Porting PenBoard code means:
1. All `@/stores/*` imports must change to reference the monorepo structure
2. All `@/types/*` imports for core types (`PenNode`, `PenDocument`) must reference `@open-pencil/core` package types
3. TypeScript `paths` configuration in `tsconfig.json` does not merge between monorepo root and package configs -- if both define `paths`, the package-level config wins entirely
4. Circular dependency between `packages/core` (engine) and `src/` (Vue app) is easy to create

**Why it happens:**
Flat-to-monorepo migration requires rethinking the dependency graph. In a flat project, everything can import everything. In a monorepo, packages have explicit boundaries. PenBoard extensions import freely across stores, types, services, and canvas -- these cross-cutting imports may violate package boundaries.

**Consequences:**
- TypeScript compilation fails with "module not found" errors for hundreds of imports
- Runtime errors from incorrect module resolution (import resolved to wrong package)
- Build outputs include code from wrong packages due to bundler misconfiguration
- Accidentally importing a heavy package (`packages/core` with Yoga WASM) into a lightweight package (`packages/mcp`)

**Prevention:**
1. **Map PenBoard's import dependency graph** before porting. Identify which files belong in `packages/core`, which in `src/` (Vue app), and which in `packages/mcp`.
2. **PenBoard extension types** (`DataEntity`, `DataBinding`, `PenConnection`, etc.) should live in a dedicated `packages/penboard` package or extend `@open-pencil/core` types via module augmentation.
3. **Use TypeScript project references** (`composite: true` in tsconfig) so each package compiles independently and catches cross-package import violations early.
4. **Set up `exports` field in each `package.json`** to enforce public API boundaries.
5. **Run `tsc --noEmit` in CI for each package individually** to catch broken imports.

**Detection:**
- `tsc --noEmit` passes at monorepo root but fails for individual packages
- Runtime `Cannot find module '@open-pencil/core/...'` errors
- Bundle size unexpectedly includes entire core engine in MCP package

**Phase to address:** Phase 1 (Foundation) -- monorepo structure and import conventions must be established first

---

### Pitfall 9: Yoga Layout Engine Produces Different Results Than Custom Layout Engine

**Severity:** IMPORTANT
**Affected extensions:** Screen connections (badge positioning), ERD visualization (table node layout), Data binding (table row layout), Storyboard UI (panel layouts)

**What goes wrong:**
PenBoard v1.1 uses a custom `canvas-layout-engine.ts` with `computeLayoutPositions()` that implements a subset of flexbox. OpenPencil v1.0 uses Yoga WASM (Facebook's layout engine) which implements the full CSS flexbox + grid specification. The two engines produce different results for:
- **Padding resolution** -- PenBoard's `resolvePadding()` handles single/axis/4-point modes; Yoga uses full CSS shorthand
- **Gap computation** -- PenBoard computes gaps differently in edge cases (empty children, nested layouts)
- **Text measurement** -- PenBoard uses `canvas-text-measure.ts` with CJK detection; Yoga's text measurement depends on the text engine integration
- **Min/max constraints** -- PenBoard's layout engine may not handle all min/max width/height combinations that Yoga does

**Why it happens:**
The custom layout engine was written for PenBoard's specific needs and does not implement the full CSS flexbox spec. Yoga implements the spec correctly (tested against the W3C flexbox test suite). Edge cases that PenBoard handled with custom logic may produce different results in Yoga.

**Consequences:**
- ERD table nodes have wrong column widths or row heights
- Connection badge positions are offset because the parent frame layout changed
- Data-bound tables render with different spacing than in v1.1
- Users opening migrated designs see shifted elements

**Prevention:**
1. **Create visual regression tests** for key layouts before migration. Capture screenshots of: ERD tables, data-bound tables, connection badges, component argument panels.
2. **Test the same PenDocument against both layout engines** and compare computed positions. Document the differences.
3. **Adjust Yoga configuration** to match PenBoard's custom behavior where possible (Yoga is configurable).
4. **Accept some layout differences** as a trade-off for standards compliance. Document known changes for users.
5. **Do not try to replicate PenBoard's custom layout quirks in Yoga** -- migrate to Yoga's correct behavior and fix the designs.

**Detection:**
- Visual comparison between v1.1 and v2.0 for the same document shows shifted elements
- E2E layout tests fail after migration
- ERD table nodes have overlapping or truncated content

**Phase to address:** Phase 2 (first canvas extension) -- test with real documents before proceeding

---

### Pitfall 10: Tauri Cross-Platform WebView Rendering Inconsistencies

**Severity:** IMPORTANT
**Affected extensions:** Interactive HTML preview, Workflow visualization (Mermaid SVG), Storyboard UI

**What goes wrong:**
Tauri uses the OS-provided WebView: WebView2 (Chromium) on Windows, WKWebView (Safari/WebKit) on macOS, and WebKitGTK on Linux. Unlike Electron which ships a consistent Chromium version, Tauri's rendering depends on the user's OS version:

- **CSS Grid/Flexbox** rendering may differ between Chromium (Windows) and WebKit (macOS/Linux)
- **Mermaid SVG rendering** uses CSS custom properties (`var(--card)`) which may not inherit into SVG on all WebKit versions
- **Font rendering** differs significantly between platforms (hinting, subpixel rendering, CJK support)
- **WebKitGTK on Linux** is particularly problematic -- glitchy rendering has been reported, and different Ubuntu versions ship different WebKitGTK versions with incompatible behaviors

Specific known issue: WebKitGTK has become increasingly unstable with recent releases. Community members report they cannot recommend Tauri for Linux production use cases that require pixel-perfect rendering.

**Why it happens:**
Tauri's lightweight approach (no bundled browser) means the rendering engine varies across platforms. This is the fundamental trade-off versus Electron's consistent-but-heavy bundled Chromium.

**Consequences:**
- Mermaid workflow diagrams look different on Windows vs macOS vs Linux
- HTML preview renders differently on each platform (CSS rendering differences)
- Storyboard UI panels have alignment issues on specific platforms
- Users report "it works on my machine" bugs that are impossible to reproduce cross-platform

**Prevention:**
1. **Test on all 3 platforms in CI** -- set up cross-platform test matrix in GitHub Actions
2. **Avoid cutting-edge CSS features** -- stick to features in Baseline 2023 or earlier for maximum WebView compatibility
3. **For Mermaid SVG**, resolve CSS custom properties to concrete values BEFORE generating the SVG (use `getComputedStyle()` to extract actual color values)
4. **For HTML preview**, test the generated HTML in Safari, Chrome, and a Linux WebKitGTK build
5. **Document known Linux WebKitGTK limitations** and consider providing Chromium fallback via Tauri's optional Chromium mode (if available)

**Detection:**
- CI tests pass on one platform but fail on others
- Screenshots differ between platforms for the same document
- Linux users report rendering glitches not seen on Windows/macOS

**Phase to address:** All phases -- cross-platform testing must be continuous

---

### Pitfall 11: Mermaid Rendering Without Server-Side Puppeteer in Tauri

**Severity:** IMPORTANT
**Affected extensions:** Workflow visualization

**What goes wrong:**
PenBoard v1.1 renders Mermaid diagrams client-side in the browser via `mermaid.render()`, which works fine in Electron (Chromium). In Tauri, the system WebView may not fully support Mermaid's DOM requirements:

1. **Mermaid requires DOM access** -- `mermaid.render()` internally creates DOM elements, computes layout via the browser's layout engine, and produces SVG. This works in the main webview but may have issues in isolated contexts.
2. **SVG export to PNG** requires Canvas API which may behave differently across WebView implementations
3. **Mermaid bundle size** (~800KB gzipped) is significant for Tauri apps where the total binary should be small
4. **WebKitGTK may not support all SVG features** that Mermaid generates

However, client-side Mermaid rendering should generally work in Tauri's webview since it's a standard browser environment. The main risk is on Linux with WebKitGTK edge cases.

**Why it happens:**
Mermaid was designed for browser environments and should work in any modern WebView. The risk is lower than other pitfalls but exists specifically for Linux WebKitGTK.

**Consequences:**
- Workflow diagram renders correctly on Windows/macOS but shows rendering artifacts on Linux
- SVG-to-PNG export produces blank or corrupted images on some platforms
- Mermaid initialization fails on older WebView versions

**Prevention:**
1. **Test Mermaid rendering on Linux WebKitGTK** specifically
2. **Use `mermaid.render()` (returns SVG string)** rather than `mermaid.run()` (DOM manipulation) -- the string approach is safer for cross-platform
3. **Consider @rendermaid/core** (pure TypeScript Mermaid renderer without browser dependencies) as a fallback for server-side or headless rendering
4. **Lazy-load Mermaid** (dynamic `import()`) to avoid initial load penalty

**Detection:**
- Mermaid diagram shows blank on Linux
- Console errors from Mermaid on specific WebView versions
- SVG export produces different results across platforms

**Phase to address:** Phase for Workflow Visualization

---

### Pitfall 12: Vue Reactive Proxy Breaks structuredClone for Undo/Redo

**Severity:** IMPORTANT
**Affected extensions:** ALL 9 (undo/redo is cross-cutting)

**What goes wrong:**
PenBoard's history store uses `structuredClone(document)` to snapshot the PenDocument before each mutation. Vue's `reactive()` and `ref()` wrap objects in Proxy. `structuredClone()` cannot clone Proxy objects -- it throws `DataCloneError: Failed to execute 'structuredClone'`. Even if you use `shallowRef()` for the document root, nested objects may be inadvertently proxied if they pass through reactive contexts.

**Why it happens:**
Zustand stores are plain JavaScript objects -- no proxies, no special wrappers. `structuredClone()` works perfectly. Vue wraps everything it touches in Proxy for reactivity tracking. The two systems are fundamentally incompatible for cloning.

**Consequences:**
- First `Ctrl+Z` crashes the app with `DataCloneError`
- History pushes fail silently if error is caught, resulting in no undo capability
- All 9 extensions that modify the document become non-undoable

**Prevention:**
- **Always call `toRaw()` before `structuredClone()`**:
  ```typescript
  import { toRaw } from 'vue'
  const snapshot = structuredClone(toRaw(document.value))
  ```
- **Wrap the history store's `pushState()` method** to automatically call `toRaw()` on input
- **Alternatively, use JSON serialization** (`JSON.parse(JSON.stringify(toRaw(doc)))`) which is proxy-safe but slower
- **OpenPencil likely handles this** in their undo system -- study their approach before implementing

**Detection:**
- `DataCloneError` in console after any document mutation
- Undo stack is always empty despite successful edits
- Memory grows unbounded if snapshots contain proxy references

**Phase to address:** Phase 1 (Foundation) -- history/undo must work before any features

---

## Moderate Pitfalls

Mistakes that cause days of debugging or suboptimal implementations.

---

### Pitfall 13: Tauri Event System Replaces BroadcastChannel for Cross-Window Communication

**Severity:** MODERATE
**Affected extensions:** Interactive HTML preview, MCP live sync

**What goes wrong:**
All cross-window communication in PenBoard v1.1 uses browser APIs: BroadcastChannel for preview hot reload, SSE for MCP sync, postMessage for iframe communication. In Tauri, cross-webview communication should use the Tauri event system (`emit`/`listen`) which works across all windows/webviews regardless of origin. Developers may try to use BroadcastChannel which may not work reliably between Tauri webview windows.

**Prevention:**
- Replace `BroadcastChannel` with `@tauri-apps/api` event system
- Replace SSE endpoints with Tauri command polling or event streams
- Replace `postMessage` with Tauri IPC for cross-window data transfer

**Phase to address:** Phase for Interactive Preview and MCP

---

### Pitfall 14: SceneGraph Event-Driven Model vs Document Store Imperative Model

**Severity:** MODERATE
**Affected extensions:** ALL 9 (all mutate document state)

**What goes wrong:**
PenBoard's document-store uses imperative Zustand actions: `updateNode(id, patch)` mutates state and pushes to history. OpenPencil's SceneGraph emits events on mutation: `node:updated`, `node:created`, `node:deleted`, `node:reparented`, `node:reordered`. If PenBoard extensions continue using imperative patterns instead of subscribing to SceneGraph events, they will fight the upstream architecture and miss changes made by other parts of the system (e.g., collaborative sync, undo/redo replays, AI-generated mutations).

**Prevention:**
- Subscribe to SceneGraph events rather than watching store state
- Adapt imperative store actions to call SceneGraph mutation methods
- Use event listeners for side-effects (e.g., cascade cleanup on entity deletion)

**Phase to address:** Phase 1 (Foundation) -- establish event subscription patterns early

---

### Pitfall 15: ERD Page Type Has No Upstream Equivalent

**Severity:** MODERATE
**Affected extensions:** Data entities + ERD, Data binding

**What goes wrong:**
PenBoard v1.1 has three page types: `screen`, `erd`, and `component`. The `erd` page type uses a completely custom `SkiaErdRenderer` class with its own table node visualization, relation edge drawing, and entity interaction handling. OpenPencil upstream likely only has a single "page" concept (design canvas). The ERD page type must either:
- Be implemented as a new page type within @open-pencil/core (requires upstream extension)
- Be implemented as a specialized canvas overlay/mode on a regular page
- Be implemented as an entirely separate Vue component (not using the SceneGraph)

**Prevention:**
- Investigate how OpenPencil handles custom page types or modes
- Consider implementing ERD as a regular design page with special nodes (entity frames, relation arrows) rather than a separate renderer
- This may require mapping ERD concepts to standard SceneGraph nodes

**Phase to address:** Phase for Data Entities + ERD

---

### Pitfall 16: Component Arguments System May Conflict with Upstream's Instance System

**Severity:** MODERATE
**Affected extensions:** Component arguments, Data binding (which uses argument-like binding)

**What goes wrong:**
PenBoard v1.1's component system uses `FrameNode.reusable=true` for definitions and `RefNode` for instances, with `ComponentArgument[]` (5 types: text/number/boolean/select/color) and `argumentValues` on RefNode instances. OpenPencil upstream likely has its own component/instance system following the Figma model (Component + Instance with property overrides). These two systems may have incompatible data models, especially for:
- Argument type definitions
- Instance override resolution order
- Nested component argument propagation
- Variable binding within component arguments

**Prevention:**
- Study upstream OpenPencil's component/instance model thoroughly before porting
- Map PenBoard's `ComponentArgument` types to upstream's property override system
- If upstream uses Figma-style property overrides, adapt PenBoard's 5 argument types to that model
- Test argument resolution with nested components (component using another component)

**Phase to address:** Phase for Component Arguments

---

## Minor Pitfalls

Mistakes that cause hours of confusion or minor UX regressions.

---

### Pitfall 17: Vue Template Syntax Limitations for Complex Canvas Event Handlers

**Severity:** MINOR
**Affected extensions:** Storyboard UI, all panel components

**What goes wrong:**
PenBoard v1.1's JSX event handlers use inline arrow functions freely: `onClick={() => handleSelect(node.id)}`. Vue templates discourage inline complex expressions and prefer method references: `@click="handleSelect(node.id)"`. However, for canvas components with complex event handling (mouse down + move + up for drag-connect binding), the template syntax becomes verbose and may push developers toward `<script>` complexity.

**Prevention:**
- Use `<script setup>` with locally defined handler functions
- For canvas components, consider render functions (`h()`) instead of templates for event-heavy components
- Or use Vue's JSX support (which exists but is less common)

**Phase to address:** All phases -- coding convention

---

### Pitfall 18: Tailwind v4 + Reka UI vs Tailwind v4 + shadcn/ui Component Differences

**Severity:** MINOR
**Affected extensions:** ALL panel UI components (9 extensions have UI)

**What goes wrong:**
PenBoard v1.1 uses shadcn/ui (React + Radix UI primitives). OpenPencil upstream uses Reka UI (Vue port of Radix UI). While the APIs are similar, they are not identical:
- Component prop names may differ
- Slot patterns differ (React: render props/children, Vue: named slots)
- Styling approach may differ (shadcn uses `cn()` utility, Reka UI may use different patterns)

**Prevention:**
- Create a mapping table of shadcn/ui components to Reka UI equivalents
- Port UI components one at a time, testing each
- Most structural HTML/Tailwind will transfer directly -- only the component wrappers change

**Phase to address:** Each phase as UI components are ported

---

### Pitfall 19: Missing Electron-Specific Features in Tauri

**Severity:** MINOR
**Affected extensions:** ALL (desktop integration)

**What goes wrong:**
PenBoard v1.1 uses several Electron-specific features that have different or missing Tauri equivalents:
- `electron-builder` auto-updater (Tauri has its own updater plugin)
- `.op`/`.pb` file association (Tauri supports file associations differently)
- Native menu bar (Tauri has `@tauri-apps/plugin-menu`)
- `shell.openExternal()` for preview (Tauri has `@tauri-apps/plugin-opener`)
- `dialog.showOpenDialog()` (Tauri has `@tauri-apps/plugin-dialog`)

**Prevention:**
- Map each Electron API to its Tauri equivalent before porting
- Most features have direct Tauri plugin equivalents
- File associations require `tauri.conf.json` configuration, not builder config

**Phase to address:** Phase 1 (Foundation) -- desktop integration basics

---

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Severity | Mitigation |
|-------------|---------------|----------|------------|
| Foundation / Monorepo setup | Import path breakage (P8) | IMPORTANT | Establish package boundaries + tsconfig references first |
| Foundation / State migration | Vue Proxy breaks structuredClone (P12) | IMPORTANT | `toRaw()` wrapper in history store |
| Foundation / Store migration | Deep reactivity performance (P2) | CRITICAL | `shallowRef()` + `triggerRef()` for document |
| Screen Connections | SceneGraph node model mismatch (P3) | CRITICAL | Map connection badges to SceneGraph overlay system |
| Data Entities + ERD | No upstream ERD page type (P15) | MODERATE | Implement as special nodes on regular page |
| Data Binding | Yoga layout differences (P9) | IMPORTANT | Visual regression tests before/after |
| Context Annotations | Kiwi schema lacks custom fields (P7) | IMPORTANT | Extend schema or use plugin metadata |
| Interactive HTML Preview | Preview architecture redesign (P5) | CRITICAL | Tauri webview window + IPC, no Nitro |
| Workflow Visualization | Mermaid WebKitGTK issues (P11) | IMPORTANT | Test on Linux, resolve CSS vars before SVG |
| MCP Extensions | No Node.js server (P6) | CRITICAL | Sidecar binary approach |
| Component Arguments | Upstream instance model conflict (P16) | MODERATE | Study upstream API before porting |
| Storyboard UI | Cross-platform rendering differences (P10) | IMPORTANT | Test on all 3 platforms in CI |

---

## Integration-Specific Pitfalls

When extensions interact with each other or with the upstream system, these are the compound failure modes.

| Integration | What Goes Wrong | Prevention |
|-------------|----------------|------------|
| Data Binding + SceneGraph | Binding resolution in PenBoard happens at render time; SceneGraph resolves at mutation time | Resolve bindings when writing to SceneGraph, not when rendering |
| Connections + Yoga Layout | Connection badge positions computed from custom layout; Yoga produces different coordinates | Recompute badge positions after Yoga layout pass |
| ERD + SceneGraph | SkiaErdRenderer directly draws Skia primitives; SceneGraph expects node-based rendering | Convert ERD entities to SceneGraph nodes with custom rendering hints |
| Preview + Tauri IPC | Preview HTML generation assumed Nitro server routes; Tauri has no HTTP server | Generate HTML string, pass via Tauri command to preview webview |
| MCP + No Node.js | MCP tools reference Nitro APIs and in-process document state | MCP sidecar must communicate with Tauri app via IPC or shared file |
| Component Args + Upstream Instances | PenBoard uses 5 explicit types; upstream may use generic property overrides | Adapter layer between PenBoard arg types and upstream override model |
| Workflow + Mermaid + WebKitGTK | Mermaid SVG uses CSS vars; WebKitGTK may not resolve vars in SVG | Pre-resolve CSS custom properties to hex values before Mermaid classDef |
| File Format + All Extensions | .pb JSON has custom fields; .openpencil Kiwi binary has fixed schema | Schema extension or sidecar metadata file within ZIP archive |
| Undo/Redo + Vue Proxy | All extensions create undo states; Vue proxies prevent structuredClone | Centralized `toRaw()` + `structuredClone()` wrapper |

---

## Technical Debt Patterns

Shortcuts that seem reasonable during migration but create long-term problems.

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Use `reactive()` instead of `shallowRef()` for document | Simpler code, no `triggerRef()` calls | 10x performance regression on large docs | Never for PenDocument |
| Keep PenBoard's custom layout engine alongside Yoga | Avoids layout differences | Two layout engines to maintain, different results | Only as temporary bridge during migration |
| Store PenBoard extensions in JSON sidecar file instead of extending Kiwi schema | No schema changes needed | Every save/load must synchronize two files; risk of data loss | Acceptable as Phase 1 temporary solution |
| Use `window.open()` for preview in Tauri | Works in dev mode | Fails in production with different WebView behavior | Never -- use Tauri webview API |
| Skip Linux testing (WebKitGTK) | Faster iteration | Ship broken experience to Linux users | Never if Linux is a target platform |
| Run MCP server in-process (not sidecar) | Simpler architecture | Cannot support stdio transport; breaks agent connectivity | Only for HTTP mode during development |

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Deep reactivity performance regression (P2) | MEDIUM | Replace `reactive()` with `shallowRef()` + `triggerRef()` across all stores. Approximately 1-2 days per store. |
| SkiaEngine API mismatch (P3) | HIGH | Requires architectural redesign of how extensions hook into the rendering pipeline. 1-2 weeks. |
| Preview architecture broken in Tauri (P5) | HIGH | Complete rewrite of preview system. Original React+Nitro code is not salvageable. 1 week. |
| MCP server non-functional (P6) | MEDIUM | Build sidecar binary + Tauri shell integration. 2-3 days. |
| .pb file format data loss (P7) | HIGH | Build migration tool retroactively. Risk of data loss for early adopters if not caught before release. |
| Yoga layout differences (P9) | LOW | Adjust node properties to match Yoga output. Mostly cosmetic fixes. 1-2 days per extension. |
| WebKitGTK rendering bugs (P10) | LOW-MEDIUM | CSS workarounds or platform-specific fallbacks. Ongoing maintenance. |
| structuredClone proxy crash (P12) | LOW | Add `toRaw()` wrapper. 30 minutes fix once identified. |

---

## "Looks Done But Is Not" Checklist for v2.0 Migration

- [ ] **State management:** Vue stores use `shallowRef` for document -- verify by checking Vue devtools reactive dependency count
- [ ] **Undo/redo:** `toRaw()` is called before every `structuredClone()` -- verify by triggering undo after a document mutation
- [ ] **Layout engine:** Yoga produces same visual output as custom engine for key documents -- verify by screenshot comparison
- [ ] **File format:** Round-trip test: save v1.1 .pb -> migrate to .openpencil -> save -> reload -- verify no data loss
- [ ] **HTML Preview:** Works in Tauri production build (not just dev) on all 3 platforms -- verify by running packaged app
- [ ] **MCP Server:** stdio mode works when spawned by Claude Code -- verify by running `claude mcp list` and making a tool call
- [ ] **Cross-platform:** Mermaid diagram renders identically on Windows, macOS, and Linux -- verify by CI screenshots
- [ ] **Connection badges:** Positioned correctly after Yoga layout -- verify visually on documents with auto-layout frames
- [ ] **Data binding cascade:** Deleting an entity cleans up all bound nodes -- verify by deleting entity and inspecting node tree
- [ ] **Component arguments:** Argument values survive component definition update -- verify by editing definition and checking instances

---

## Sources

### Primary (HIGH confidence)
- [Tauri 2 File System Plugin](https://v2.tauri.app/plugin/file-system/) -- permission model, scope configuration
- [Tauri 2 Capabilities](https://v2.tauri.app/security/capabilities/) -- deny-by-default security model
- [Tauri 2 Sidecar](https://v2.tauri.app/develop/sidecar/) -- external binary embedding, target triple naming
- [Tauri 2 Isolation Pattern](https://v2.tauri.app/concept/inter-process-communication/isolation/) -- iframe sandbox limitations
- [Tauri 2 Webview Versions](https://v2.tauri.app/reference/webview-versions/) -- platform WebView matrix
- [Tauri Node.js Sidecar](https://v2.tauri.app/learn/sidecar-nodejs/) -- Node.js as external binary
- [Vue 3 Reactivity Advanced](https://vuejs.org/api/reactivity-advanced) -- shallowRef, shallowReactive, triggerRef, toRaw
- [Vue 3 Composables](https://vuejs.org/guide/reusability/composables.html) -- composable patterns
- [Vue 3 Performance Guide](https://vuejs.org/guide/best-practices/performance) -- shallowRef for large data
- [OpenPencil PLAN.md](https://github.com/open-pencil/open-pencil/blob/master/PLAN.md) -- SceneGraph, Yoga, Kiwi codec architecture
- [OpenPencil GitHub](https://github.com/open-pencil/open-pencil) -- monorepo structure, packages/core

### Secondary (MEDIUM confidence)
- [Tauri iframe issues](https://github.com/tauri-apps/tauri/discussions/11059) -- iframe content manipulation limitations
- [WebKitGTK instability](https://github.com/orgs/tauri-apps/discussions/8524) -- Linux rendering concerns
- [Tauri WebKitGTK rendering bugs](https://github.com/tauri-apps/tauri/issues/13157) -- glitchy rendering on Linux
- [Vue 3 shallowRef performance](https://dev.to/mochafreddo/optimizing-vuejs-performance-with-shallowref-an-in-depth-guide-25lb) -- optimization guide
- [Vue shallowReactive array issues](https://github.com/vuejs/core/discussions/9900) -- unexpected reactivity in shallow arrays
- [tauri-plugin-mcp](https://crates.io/crates/tauri-plugin-mcp) -- Rust MCP server for Tauri
- [tauri-plugin-mcp-client](https://github.com/sublayerapp/tauri-plugin-mcp-client) -- MCP stdio transport support
- [Mermaid SSR without browser](https://blogo.timok.deno.net/posts/mermaid-ssr-renderer) -- alternative rendering approaches
- [Electron to Tauri PoC](https://developer.mamezou-tech.com/en/blogs/2025/12/01/porting-an-electron-app-to-tauri2/) -- real-world migration experience
- [Tauri vs Electron comparison](https://www.dolthub.com/blog/2025-11-13-electron-vs-tauri/) -- IPC, security, WebView differences
- [Vue 3 for React developers](https://blog.logrocket.com/vue-3-react-developers-side-by-side-comparison-demos/) -- side-by-side comparison
- [React to Vue migration](https://dev.to/nikhilverma/switching-from-react-to-vue-heres-what-to-expect-5i8) -- common mistakes

### Tertiary (LOW confidence)
- [Nx TypeScript monorepo](https://nx.dev/blog/managing-ts-packages-in-monorepos) -- monorepo import path patterns (generic, not PenBoard-specific)
- [Yoga layout engine](https://github.com/facebook/yoga) -- general performance claims (not verified against PenBoard's custom engine)

---

*Pitfalls research for: PenBoard v2.0 Upstream Alignment -- React+Electron to Vue 3+Tauri 2+@open-pencil/core migration*
*Researched: 2026-03-23*
