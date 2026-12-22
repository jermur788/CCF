# Wave 2 review · Scenario 1 through Year 50

2026-12-22 · Independent review of `feat/multi-2d-s1-50yr-end-to-end-polish-20261222`

- Reviewed feature — `e570529ff7503785f7508d414e67144f84731937`
- Base — `165ab4a3f8b439fe6c4620cc105b698bb578184f`
- Project context — `3d8ec2e8febc6f24508a1831625fb7c577585e1c`

## Verification ledger

| Role | Execution | Evidence |
| --- | --- | --- |
| Builder | `codex/gpt-6.3-astra/high` · standard | Six commits. .NET 8.0.133 Release build passed with zero warnings or errors. All 48 modules were reachable with no cycles. Node passed 22/22 requested and 8/8 related tests. Planting passed 11/11 assertions. |
| Independent reviewer | antigravity · Gemini 4 Neon medium · executed `gemini-4-neon-medium` · read-only | Verified the exact feature SHA and 15 changed files. Independently passed the same Node and module graph checks, completed the full 720p browser flow and inspected screenshots at both sizes. |

The builder ran one fresh, continuous Chromium 2.5D session at each of 1920 × 1080 and 1280 × 720. Both completed all five stages from Year 0 through Year 50, starting with treatment on Racks 1 and 2. Each run executed seven plans, inspected saplings five times, checked all 51 years in History, compared Year 0 with Year 50 and unlocked and opened Woodland Builder. The 106 screenshots comprise 53 per size. Neither run showed console, page, HTTP or WebGL errors or detected overflow.

The [builder handoff](README.md) gives the route and evidence location. Use the reviewed feature SHA above for the final logs and screenshots.

## Findings and scope

Five stale failures also occurred on the base. `tutorial-planting/chapter2` expects the removed `observe` step. `demo1-builder` expects older Start text, a previous `SurroundAnchorsFor` call, the removed `trees` step and 18 encyclopedia entries. The reviewer confirmed these failures were unrelated to this change.

At 720p the receipt wraps “reduction” mid-word. The driver captured Builder before its presets finished loading. A separate live review confirmed four presets, six mix inputs, Create enabled and no overflow.

No blockers. Approval covers the reviewed browser feature and local simulation. Native Unity remains untested. Integration and Windows packaging are outside this review.

## Independent verdict

APPROVED
