---
phase: 12
slug: screen-connections
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-23
---

# Phase 12 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | bun:test (unit) + manual (canvas rendering) |
| **Config file** | Bun built-in test runner |
| **Quick run command** | `bun test packages/penboard/src/` |
| **Full suite command** | `bun test` |
| **Estimated runtime** | ~10 seconds |

---

## Sampling Rate

- **After every task commit:** Run `bun test packages/penboard/src/`
- **After every plan wave:** Run `bun test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 12-xx-01 | TBD | 1 | CONN-01 | unit | `bun test packages/penboard/src/connections/` | Wave 0 | ⬜ pending |
| 12-xx-02 | TBD | 1 | CONN-02 | unit + manual | `bun test packages/penboard/src/connections/` | Wave 0 | ⬜ pending |
| 12-xx-03 | TBD | 2 | CONN-03 | unit + manual | `bun test packages/penboard/src/connections/` | Wave 0 | ⬜ pending |
| 12-xx-04 | TBD | 2 | CONN-04 | unit + manual | `bun test packages/penboard/src/connections/` | Wave 0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/penboard/src/connections/__tests__/connection-utils.test.ts` — unit tests for connection query/filter utilities
- [ ] `packages/penboard/src/connections/__tests__/connection-overlays.test.ts` — unit tests for overlay data computation (badge counts, arrow geometry)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Badge overlays render on connected frames | CONN-02 | CanvasKit WASM rendering, visual correctness | Create 2 pages, add connection → verify badge appears on source frame |
| Highlight mode dims non-connected elements | CONN-03 | Canvas visual state, opacity rendering | Enter highlight mode → verify unconnected elements are dimmed, arrows visible |
| Navigate modal lists connections | CONN-04 | Reka UI dialog rendering, click interaction | Click badge → verify modal opens with connection list, click-to-jump works |
| Connection CRUD via property panel | CONN-01 | Vue component interaction | Select frame → add connection → edit trigger → delete → verify all operations |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
