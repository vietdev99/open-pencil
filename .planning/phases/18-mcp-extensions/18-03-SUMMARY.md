---
phase: 18-mcp-extensions
plan: 03
subsystem: mcp
tags: [mcp, stdio, sidecar, bun-compile, tauri, cli-integration]

# Dependency graph
requires:
  - phase: 18-mcp-extensions
    provides: registerPenBoardTools (Plan 01), registerWorkspaceTools (Plan 02), startServer with sendToBrowser
  - phase: 10-foundation
    provides: MCP server architecture, PoC sidecar binary validation
provides:
  - Standalone penboard-mcp sidecar binary via bun build --compile with dual stdio+HTTP transport
  - Build script (scripts/build-mcp.ts) for producing compiled binary
  - Tauri externalBin config for sidecar bundling
  - Example MCP configs for Claude Code, Codex, and Gemini CLI
affects: []

# Tech tracking
tech-stack:
  added: []
  patterns: [dual-transport-stdio-http, bun-build-compile-sidecar, tauri-externalBin]

key-files:
  created:
    - packages/mcp/src/stdio-entry.ts
    - scripts/build-mcp.ts
    - packages/mcp/mcp-config.example.json
  modified:
    - packages/mcp/src/server.ts
    - packages/mcp/package.json
    - package.json
    - desktop/tauri.conf.json

key-decisions:
  - "sendToBrowser exposed from startServer return value for stdio entry reuse (not refactored as separate module)"
  - "Logging to stderr in stdio mode to keep stdout clean for MCP protocol transport"
  - "Tauri externalBin config at binaries/penboard-mcp matching existing capabilities sidecar entry"

patterns-established:
  - "Dual transport entry: stdio-entry.ts starts both HTTP/WS bridge and stdio MCP server using same sendToBrowser dispatch"
  - "Build script pattern: scripts/build-mcp.ts uses bun $ shell for build --compile with explicit outfile"

requirements-completed: [MCP-06]

# Metrics
duration: 5min
completed: 2026-03-24
---

# Phase 18 Plan 03: MCP Sidecar Binary Summary

**Standalone penboard-mcp sidecar binary with dual stdio+HTTP transport, bun build --compile script, Tauri sidecar config, and installation examples for Claude Code/Codex/Gemini CLI**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-23T20:52:08Z
- **Completed:** 2026-03-23T20:57:11Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments
- Created stdio-entry.ts with dual stdio+HTTP transport for CLI tool integration
- Build script produces standalone binary via bun build --compile
- server.ts exposes sendToBrowser for stdio entry reuse without code duplication
- Tauri sidecar config (externalBin) added for production app bundling
- Example MCP configurations documented for all 3 target CLI tools

## Task Commits

Each task was committed atomically:

1. **Task 1: Create stdio entry point + build script** - `f1c74af` (feat)
2. **Task 2: Tauri shell scope + installation configs** - `fcc8c8a` (feat)

## Files Created/Modified
- `packages/mcp/src/stdio-entry.ts` - Standalone sidecar entry with dual stdio+HTTP transport
- `scripts/build-mcp.ts` - Build script for bun build --compile producing penboard-mcp binary
- `packages/mcp/mcp-config.example.json` - Example MCP configs for Claude Code, Codex, Gemini CLI
- `packages/mcp/src/server.ts` - Exposed sendToBrowser in startServer return value
- `packages/mcp/package.json` - Updated bin field to stdio-entry.ts
- `package.json` - Added build:sidecar script
- `desktop/tauri.conf.json` - Added externalBin entry for penboard-mcp sidecar

## Decisions Made
- Exposed sendToBrowser from startServer() return value rather than extracting it as a separate module -- minimal change, stdio-entry.ts is the only additional consumer
- All stdio-entry.ts logging goes to stderr to preserve stdout for MCP protocol transport (critical for stdio mode)
- Tauri externalBin uses `binaries/penboard-mcp` path matching existing capabilities penboard.json sidecar entry

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- Pre-existing TypeScript errors in packages/core and packages/penboard (unused variables) unrelated to this plan. No new errors introduced.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 18 (mcp-extensions) fully complete: all 3 plans done
- MCP sidecar binary buildable, configurable for all target CLI tools
- All 13 MCP tools (upstream + PenBoard + workspace) available via both stdio and HTTP transports

## Self-Check: PASSED

All 3 created files verified on disk. Both task commit hashes (f1c74af, fcc8c8a) found in git log.

---
*Phase: 18-mcp-extensions*
*Completed: 2026-03-24*
