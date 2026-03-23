---
phase: 11
slug: context-annotations
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-23
---

# Phase 11 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | bun:test (Phase 10 established) |
| **Config file** | Bun built-in test runner |
| **Quick run command** | `bun test packages/penboard/src/context/` |
| **Full suite command** | `bun test` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `bun test packages/penboard/src/context/`
- **After every plan wave:** Run `bun test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 11-xx-01 | TBD | 1 | CTX-02 | unit | `bun test packages/penboard/src/context/__tests__/collect-context.test.ts` | Wave 0 | ⬜ pending |
| 11-xx-02 | TBD | 1 | CTX-01 | unit + manual | `bun test packages/penboard/src/context/__tests__/` | Wave 0 | ⬜ pending |
| 11-xx-03 | TBD | 2 | CTX-03 | unit | `bun test packages/penboard/src/__tests__/schema-extension.test.ts` | Partially exists | ⬜ pending |
| 11-xx-04 | TBD | 2 | CTX-02 | unit | `bun test packages/penboard/src/context/__tests__/collect-context.test.ts` | Wave 0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `packages/penboard/src/context/__tests__/collect-context.test.ts` — stubs for CTX-02 (hierarchy walk + format)
- [ ] Extend `packages/penboard/src/__tests__/schema-extension.test.ts` — stubs for CTX-03 (clone preserves context, page context round-trip)
- [ ] Manual test checklist for CTX-01 (UI visual verification)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Context textarea appears at bottom of property panel when node selected | CTX-01 | Vue component rendering, visual layout | Select any node → verify "AI Context" section appears collapsed at bottom of property panel → expand → verify textarea with placeholder |
| Context section hidden on multi-select | CTX-01 | UI behavior, selection state | Select 2+ nodes → verify "AI Context" section is not visible |
| Page context shown when nothing selected | CTX-01 | UI behavior, deselect state | Click empty canvas → verify "AI Context" section shows with page placeholder text |
| Context visible in AI chat messages | CTX-02 | End-to-end AI integration | Set context on node → send AI chat message → verify context block appears in sent message |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
