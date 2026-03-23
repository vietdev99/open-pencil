---
phase: 10-foundation
plan: 02
subsystem: infra
tags: [rebrand, tauri, capabilities, permissions, fork, monorepo, bun]

# Dependency graph
requires:
  - phase: 10-01
    provides: Forked PenBoard-v2 repo with working dev environment
provides:
  - Fully rebranded PenBoard codebase (479 files, zero OpenPencil references in config)
  - Tauri capabilities file with fs/dialog/opener/webview/shell permissions
  - fs:scope covering .pb, .op, .pen, .openpencil file extensions
  - penboard-mcp sidecar spawn permission configured
affects: [10-03, 10-04, phase-11, phase-12, phase-13, phase-14, phase-15, phase-16, phase-17, phase-18, phase-19]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Rebrand pattern: sed-based batch replacement in order of specificity (scoped packages first, then kebab-case, PascalCase, lowercase, snake_case)"
    - "Tauri capabilities: separate penboard.json for extension permissions alongside default.json"
    - "Preserve upstream npm package refs (yoga-layout alias, repository URLs) while rebranding local workspace packages"

key-files:
  created:
    - "(PenBoard-v2) desktop/capabilities/penboard.json"
  modified:
    - "(PenBoard-v2) package.json"
    - "(PenBoard-v2) packages/core/package.json"
    - "(PenBoard-v2) packages/mcp/package.json"
    - "(PenBoard-v2) packages/cli/package.json"
    - "(PenBoard-v2) desktop/tauri.conf.json"
    - "(PenBoard-v2) desktop/Cargo.toml"
    - "(PenBoard-v2) desktop/src/main.rs"
    - "(PenBoard-v2) desktop/src/lib.rs"
    - "(PenBoard-v2) index.html"
    - "(PenBoard-v2) README.md"
    - "(PenBoard-v2) 479 files total across src/, packages/, tests/, docs/, .github/"

key-decisions:
  - "Tauri app identifier set to dev.penboard.app (replacing upstream net.dannote.open-pencil)"
  - "Upstream repository URLs and yoga-layout npm alias preserved (external package references not rebranded)"
  - "Tauri permission core:webview:allow-create-webview-window used (not core:window: which doesn't exist)"
  - "CHANGELOG.md excluded from rebrand (historical attribution preserved)"

patterns-established:
  - "Rebrand exclusion list: CHANGELOG.md, LICENSE, .planning/, node_modules/, .git/, bun.lock, Cargo.lock, upstream repo URLs, external npm aliases"
  - "Tauri capabilities split: default.json for upstream defaults, penboard.json for PenBoard extension permissions"

requirements-completed: [FORK-01, FORK-04]

# Metrics
duration: 9min
completed: 2026-03-23
---

# Phase 10 Plan 02: Rebrand & Tauri Capabilities Summary

**Full OpenPencil-to-PenBoard rebrand across 479 files with Tauri capabilities granting fs/dialog/opener/webview/shell permissions for all PenBoard file extensions**

## Performance

- **Duration:** 9 min
- **Started:** 2026-03-23T11:31:26Z
- **Completed:** 2026-03-23T11:40:32Z
- **Tasks:** 2
- **Files modified:** 480 (479 rebrand + 1 new capabilities file)

## Accomplishments
- Rebranded entire codebase from OpenPencil to PenBoard: package names, Tauri config, Rust crate, CLI binary, MCP server, Vue components, tests, docs, CI workflows, locales
- Set Tauri app identifier to `dev.penboard.app` with productName and window title "PenBoard"
- Created `desktop/capabilities/penboard.json` with comprehensive permissions: fs (scoped to .pb/.op/.pen/.openpencil), dialog, opener, webview, and shell:allow-spawn for penboard-mcp sidecar
- Verified `bun install` resolves cleanly with renamed workspace packages
- Verified `cargo check` passes with all Tauri plugins and new capabilities

## Task Commits

Each task was committed atomically:

1. **Task 1: Full rebrand from OpenPencil to PenBoard** - `4650acc` (feat)
2. **Task 2: Configure Tauri capabilities for all PenBoard permissions** - `c4cacc7` (feat)

## Files Created/Modified
- `(PenBoard-v2) desktop/capabilities/penboard.json` - New Tauri capabilities file with all PenBoard extension permissions
- `(PenBoard-v2) package.json` - Root package renamed to "penboard", workspace deps to @penboard/*
- `(PenBoard-v2) packages/core/package.json` - Renamed to @penboard/core
- `(PenBoard-v2) packages/mcp/package.json` - Renamed to @penboard/mcp, binary to penboard-mcp
- `(PenBoard-v2) packages/cli/package.json` - Renamed to @penboard/cli, binary to penboard
- `(PenBoard-v2) desktop/tauri.conf.json` - productName: PenBoard, identifier: dev.penboard.app, title: PenBoard
- `(PenBoard-v2) desktop/Cargo.toml` - Rust crate: penboard, lib: penboard_lib, bin: PenBoard
- `(PenBoard-v2) desktop/src/main.rs` - Calls penboard_lib::run()
- `(PenBoard-v2) desktop/src/lib.rs` - macOS app menu and about dialog say "PenBoard"
- `(PenBoard-v2) index.html` - Page title: PenBoard
- `(PenBoard-v2) README.md` - Full project description rebranded
- `(PenBoard-v2) 460+ more files` - Vue components, tests, docs, CI, locales, AI prompts, CLI commands

## Decisions Made

1. **Tauri app identifier: dev.penboard.app**
   - Original upstream used `net.dannote.open-pencil` (developer's personal domain)
   - Changed to `dev.penboard.app` per project decision in CONTEXT.md

2. **Upstream package references preserved**
   - `yoga-layout: npm:@open-pencil/yoga-layout@3.3.0-grid.2` kept as-is (points to real npm package)
   - Repository URLs in package.json kept pointing to `open-pencil/open-pencil` (upstream source)
   - Git remote URLs untouched (upstream tracking preserved)

3. **Tauri permission correction: core:webview not core:window**
   - Plan specified `core:window:allow-create-webview-window` which doesn't exist in Tauri 2
   - Corrected to `core:webview:allow-create-webview-window` after cargo check validation
   - Auto-fixed per deviation Rule 1 (bug in plan specification)

4. **CHANGELOG.md excluded from rebrand**
   - Historical entries reference OpenPencil as part of the project's history
   - Preserving attribution per plan instruction

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed yoga-layout npm alias accidentally rebranded**
- **Found during:** Task 1 (rebrand)
- **Issue:** Batch sed replaced `@open-pencil/yoga-layout` with `@penboard/yoga-layout` in package.json, but this is an external npm package that doesn't exist under @penboard
- **Fix:** Manually restored `npm:@open-pencil/yoga-layout@3.3.0-grid.2` in root and core package.json
- **Files modified:** package.json, packages/core/package.json
- **Verification:** `bun install` resolves cleanly
- **Committed in:** 4650acc (Task 1 commit)

**2. [Rule 1 - Bug] Fixed incorrect Tauri permission identifier**
- **Found during:** Task 2 (capabilities)
- **Issue:** Plan specified `core:window:allow-create-webview-window` which doesn't exist; correct is `core:webview:allow-create-webview-window`
- **Fix:** Updated penboard.json with correct permission identifier
- **Files modified:** desktop/capabilities/penboard.json
- **Verification:** `cargo check` passes successfully
- **Committed in:** c4cacc7 (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (2 bugs)
**Impact on plan:** Both fixes necessary for correct operation. No scope creep.

## Issues Encountered
None beyond the auto-fixed deviations documented above.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- PenBoard-v2 fully rebranded and ready for extension development
- All Tauri permissions pre-configured for phases 10-19
- Capabilities cover: fs (with extension-scoped paths), dialog, opener, webview (preview window), shell (MCP sidecar)
- Next: 10-03 (SceneGraph schema extension) and 10-04 (.pb migration) can proceed

## Self-Check: PASSED

- [x] penboard.json exists at desktop/capabilities/penboard.json
- [x] Commit 4650acc (Task 1) found
- [x] Commit c4cacc7 (Task 2) found
- [x] 10-02-SUMMARY.md created

---
*Phase: 10-foundation*
*Completed: 2026-03-23*
