---
phase: 10
slug: foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-23
---

# Phase 10 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest (unit) + Playwright (E2E) — upstream has 764 unit + 188 E2E tests |
| **Config file** | Upstream: vitest in monorepo workspace config; Playwright in `playwright.config.ts` |
| **Quick run command** | `bun run test:unit` |
| **Full suite command** | `bun run test` (E2E) + `bun run test:unit` |
| **Estimated runtime** | ~30 seconds (unit), ~120 seconds (E2E) |

---

## Sampling Rate

- **After every task commit:** Run `bun run test:unit`
- **After every plan wave:** Run `bun run test:unit && bun run check`
- **Before `/gsd:verify-work`:** Full suite must be green + production build test
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 10-xx-01 | TBD | 1 | FORK-01 | E2E | `bunx playwright test tests/branding.spec.ts` | Wave 0 | ⬜ pending |
| 10-xx-02 | TBD | 1 | FORK-02 | unit | `bun test packages/penboard/src/__tests__/schema-extension.test.ts` | Wave 0 | ⬜ pending |
| 10-xx-03 | TBD | 2 | FORK-03 | unit | `bun test packages/penboard/src/__tests__/migration/pb-import.test.ts` | Wave 0 | ⬜ pending |
| 10-xx-04 | TBD | 2 | FORK-04 | E2E + manual | `bunx playwright test tests/capabilities.spec.ts` | Wave 0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/penboard/src/__tests__/schema-extension.test.ts` — stubs for FORK-02 (SceneGraph schema extension)
- [ ] `packages/penboard/src/__tests__/migration/pb-import.test.ts` — stubs for FORK-03 (.pb import)
- [ ] `tests/branding.spec.ts` — stubs for FORK-01 (E2E branding verification)
- [ ] `tests/capabilities.spec.ts` — stubs for FORK-04 (E2E Tauri permission verification)
- [ ] `packages/penboard/vitest.config.ts` — Vitest workspace config for penboard package
- [ ] Vitest workspace config for monorepo (`vitest.workspace.ts` at root)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Tauri production build permissions | FORK-04 | Production build behavior differs from dev mode; Tauri capabilities are runtime | Build production binary, launch, verify fs/dialog/opener/webview permissions work |
| Cross-platform branding | FORK-01 | Window title/icon rendering varies per OS | Build and launch on macOS, Windows, Linux — verify window title, about dialog, app icon |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
