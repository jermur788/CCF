# Downy Birch and Common Alder V1 — Part 2 Independent Review Record

```text
REVIEW RECORD
Task: MULTI-2D-BIRCH-ALDER-P2-20261128 review
Reviewed candidate: 72c5ef3d993eda5eb1636e90de186e5bd4faf808 (review/multi-2d-birch-alder-part2-v1)
Base: 71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5 (origin/integration/2d-sim)
First candidate: f6db44bb (NEEDS CHANGES)
Repair 1: 747a736f (delta re-review APPROVE WITH NITS)
Repair 2: 72c5ef3d (this candidate)
Reviewer threads: two fresh non-author agents, read-only, no build or test run by them
PROVIDER DIVERSITY: NOT SATISFIED — see the caveat below
PUBLISHED BY: the implementing thread (the reviewer did not push)
```

## Decision

**APPROVE WITH NITS — no blocking or major finding remains on `72c5ef3d`.**

The delta reviewer's exact words: *"No blocking or major runtime defect was introduced by the repair. The blocking finding is genuinely fixed in Core, the silent-grant default is fixed, both new regression tests are real … and the pine lane's numbers are numerically identical."* Every nit it raised is closed in repair 2 and recorded in the worker handoff's "Repair cycle 2" table.

## Review trail

| Round | Candidate | Verdict | Substance |
| --- | --- | --- | --- |
| 1 | `f6db44bb` | **NEEDS CHANGES** | 1 blocking (native Plant on a state-less Forest Maker woodland was inert and unsavable), 2 major (Part 1 values re-declared as prose; `woodlandCi = 0f` silent-grant default), 6 minor, 7 observations. |
| 2 | `747a736f` | **APPROVE WITH NITS** | All 1/2/6/9 findings CLOSED with file:line evidence; 2 new minors (a site-only pine state blocked a legitimate native order; the one-site-state rule was not enforced on load), plus documentation and whitespace nits. |
| 3 | `72c5ef3d` | (this record) | Nits closed: site-only placeholder handover, load-time invariant in both codecs, same-year promotion occupancy, derived species note, save-while-Pending regression, documentation counts. |

## What the review checked and accepted

- **Reuse (FR-1).** Both families read `BirchAlderEngine`, `SpeciesMoistureTable` and `FutureSpeciesCatalog`; no moisture vocabulary, table row, card value, price or density is re-declared in code. The timber rule, the quality-stem triggers, the buyer note and the heart-rot onset year are now generated from the Part 1 constants and rendered by the Trees lens.
- **Sequencing.** Planted saplings → recruits → local-seed recruitment, Downy birch before Common alder, each with its own RNG key and its own Part 1 seed-year salt; save ordering is structural (separate tree-id arrays, birch-first account fields).
- **NeutralLegacy and saves.** No state ⇒ no `birchAlder` block; the inner v2 payload is native-free; `src/Core/Phase1/**` is untouched; absent block ⇒ NeutralLegacy or the recipe's genesis; tamper refusals are fail-closed; the `Approved` empty-approval rule matches the frozen validator.
- **Fences.** No change to `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/Phase1/**`, the Strategic Roadmap, the Year-30 compaction lane, the MapLibre adapter files or the Natural Old-Age Tree Death lane.
- **Copy.** Live native copy carries no calibration tags and makes no Irish-yield, premium-market or mortality claim; the heart-rot row says it is a flag only.
- **Tests.** BA2-05 recomputes every native DBH gain from the Part 1 engine for >500 stems; BA2-06 exercises the moisture, mineral and seed-tree gates; BA2-S1–S6 are real round-trip and tamper tests with re-sealed envelopes; the three former `check(true)` browser checks are now falsifiable predicates.

## What the review could not verify

Neither reviewer ran a build, test, module-graph check, UI smoke run or Edge drive. The worker's receipts (solution build 0/0, Core 341/341, Phase1Save 66/66, Scots pine 27/27 with digest `96d214ce…1748`, Part 1 birch/alder 40/40 with digest `ca2e61bd…0f23`, module graph 17 acyclic, smoke 377/377, Edge 25+25 and 29+29) are **author-reported** in the handoff, not independently reproduced. The single integrator's own minimum necessary testing is the next real gate.

## Caveat that must travel with this record

The brief for this wave requires the independent review to run on a separate top-level thread with a **different model or provider** from the builder. That was **not possible in this session**: the runtime exposes no cross-provider delegate or top-level thread tools, so both review rounds were fresh-context, read-only, non-author agents on the same provider family as the builder.

This record is therefore an **independent in-process review**, not the provider-diverse review the brief asks for. **A different-provider review is still outstanding** and should be run before or alongside the integrator's combination. Do not cite this file as satisfying that requirement.

## Recommended next step

The single integrator combines one approved branch at a time — **Downy birch changes first, then Common alder** — under minimum necessary testing, and bundles the latest complete roadmap from the CCF Simulator notebook on the shared 2D branch. Nothing in this lane merges, and `main` stays untouched.
