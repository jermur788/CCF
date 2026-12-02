# Final result — CCF-2D-UI-REDESIGN-20261202 (Lane E)

**Status: IMPLEMENTED · REVIEWED · VERIFIED FOR FEATURE SCOPE · NOT INTEGRATED · OWNER ACCEPTANCE PENDING**

Lane E delivers three things: a spacious Work Plan overlay, graphical History with Then vs. Now, and natural Option E deadwood icons at
physically representative sizes. No merge was performed and no PR was opened. `integration/2d-sim` is still at `19a35db0`.

Sources: the builder handoff (`IMPLEMENTATION-HANDOFF.md` at `fa37f50f`), the Round-1 report (`277ee1e3`), the Round-2 report
(`cf026066`), and git/remote state read by the builder while writing this file. "Coordinator-reported" marks facts the builder did not
observe directly.

## 1. Identity

| Item | Value |
|---|---|
| Task | CCF-2D-UI-REDESIGN-20261202 (Lane E) |
| Pinned base | `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` (`origin/integration/2d-sim`) |
| Feature branch | `feat/multi-2d-ui-redesign-20261202-v1` |
| Final feature commit | `fa37f50f613f1cb8072c1e5bca327dcee20e1bf6` = Repair 1 code commit `526a7196` + Repair 1 handoff commit `fa37f50f` |
| Feature commit chain | `27e07940` lane admission → `f4a692cc` spec quartet → `ac028d76` implementation + tests → `00a34c33` first handoff → `526a7196` Repair 1 → `fa37f50f` Repair 1 handoff |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` (packet value; matched `git ls-remote` when this file was written) |

## 2. Approved specification

`specs/multi-2d-ui-redesign-v1/` (`spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md`): requirements R1–R15 and preservation
items P1–P14. Status line in every file: "Owner-approved via orchestration dispatch 2026-12-02; approval covers R1–R15 as dispatched. Not
a signature." This records the owner's approval as relayed in the orchestration dispatch. It is **dispatch approval, not an owner
signature**. Packet §4 forbade marking APPROVED on the owner's behalf; the dispatch authorised the marking on that recorded basis, and
`spec.md` states this. Round 1 (item 7) found this acceptable. Spec requirements were not changed during repair.

## 3. Provider / model routing and observable effort

| Role | Provider / model | Notes |
|---|---|---|
| Builder | Claude Opus 5.5 (`claude-opus-5-5`), effort medium | One writable session for implementation and Repair 1; no child agents; no subagents or reviewers spawned |
| Coordinator | DeepSeek V4.1 Flash | Read-only coordination, worktree setup and routing |
| Round-1 reviewer | Gemini 4 Neon (Antigravity) | Fresh independent session `cff19243-38cd-478d-aaf9-1343bade778b` |
| Round-2 reviewer | Gemini 4 Neon (Antigravity) | Fresh independent session `6203caad-7dc3-47b9-8e61-03eae2045d9b` |

**Routing exception:** Codex GPT-6.2 Sol (the packet's routed reviewer) and its fallback GPT-6.1 Sol both failed with provider 429 rate
limits (coordinator-reported; also stated in both review reports). Gemini 4 Neon, the packet's named primary reviewer, was used for both
rounds.

## 4. Review history

| Round | Reviewed commit | Verdict | Report commit / branch |
|---|---|---|---|
| 1 | `00a34c33ffae9d4043007b347eb9bdd7cbe3db90` | **NEEDS CHANGES**: 3 MAJOR (F-001 table overflow at 1280×720, F-002 focus/Tab trap, F-003 test integrity), 2 MINOR (F-004 snag regularity, F-005 failed-read retry), 1 NIT (F-006 legacy deadwood references) | `277ee1e3` on `docs/multi-2d-ui-redesign-review-20261202-v1` |
| 2 | `fa37f50f613f1cb8072c1e5bca327dcee20e1bf6` | **APPROVED**: F-001..F-006 all FIXED, no new BLOCKER/MAJOR/MINOR, 122/0 independently reproduced; one cosmetic documentation nit (NIT-R2-1: a stale line reference `work-plan.js:1006-1008` in the handoff, actual `:1014`) | `cf0260668670a1de3aa3061d2930bb5174f0fff6` on `docs/multi-2d-ui-redesign-review-r2-20261202-v1` |

The two review branches are separate because the Round-1 branch could not be rebased onto the repaired candidate without a force-push.
This file is added to the Round-2 branch.

## 5. Changed files and requirement results

### Changed files (20 vs `19a35db0`; Round 2 confirmed the same set)

| Path | Kind |
|---|---|
| `Docs/Handoffs/MultiRack-Simulation-20261202/ui-redesign/LANE-ADMISSION.md` | doc |
| `Docs/Handoffs/MultiRack-Simulation-20261202/ui-redesign/IMPLEMENTATION-HANDOFF.md` | doc |
| `specs/multi-2d-ui-redesign-v1/spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md` | spec (4 files) |
| `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.History.cs` | read-only projection endpoints + DTOs |
| `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs` | two read-only POST JSON routes |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js` | `readOnlyPost` helper |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` | overlay wiring, Escape/Tab, History clicks, MapFrame stem fields |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/contract.js` | documents new read-only frame fields |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js` | Option E deadwood geometry |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` | overlay, tables, charts, bars, deadwood |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` | Work Plan restructure (IDs kept), symbols |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/time-history.js` | timeline loader, charts, year breakdown |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js` | compact rows, metrics, projection, commitment bar, focus trap |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` | presentation state fields |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js` | graphical Then vs. Now |
| `Tools/MultiRackSitkaP1Lab/tests/ui-redesign/drive-ui-redesign.mjs` | targeted Playwright driver |
| `Tools/MultiRackSitkaP1Lab/tests/ui-redesign/run-ui-redesign.sh` | runner |

No change to `src/Core/**`, `src/Ui/wwwroot/**` (tree `dabdbd7f…` as pinned), `Assets/**`, `Packages/**`, `ProjectSettings/**`,
`Docs/Project/**`, fixtures, `build/**`, save formats, or the 7 read-only JS files. No new JS module, static asset route,
EmbeddedResource, hook slot or package.

### Requirements (builder gates at both viewports + Round-2 dispositions)

| Req | Result | Basis |
|---|---|---|
| R1 Spacious overlay | VERIFIED FOR FEATURE SCOPE | Gates R1-a..e, F001 (no horizontal overflow at 1280×720: cards 484/484), R1-b 14 rows / 2 racks visible. Same `#pane-plan` node, IDs kept. With a tutorial card active, the overlay starts to the right of the card (documented adaptation). |
| R2 Compact summary | VERIFIED FOR FEATURE SCOPE | R2-a..c: engine display strings; minimum fee follows engine fields (€2,500.00 in runs); Money Off "Not quoted", no €0. |
| R3 Projected basal area | VERIFIED FOR FEATURE SCOPE | R3-a..c, F005-a; server `POST api/multi/plan/projection` uses `WoodlandStandSummaries.Compute` / `WorkRules.Summarize`; "Projection unavailable" when stale or failed. |
| R4 Grouped rows | VERIFIED FOR FEATURE SCOPE | R4-a..d; dispositions go through the existing server command; mixed Prune + Fell plan kept. Visible disposition words are short; full names are in the accessible label and tooltip. |
| R5 Commitment bar | VERIFIED FOR FEATURE SCOPE | R5-a..d: Execute only after approval, existing confirmation dialog, year unchanged on Execute, existing cancel semantics. |
| R6 Tutorial & focus | VERIFIED FOR FEATURE SCOPE (Chromium keyboard only) | R6-a..c, F002, F002-tut; Round 2 additionally probed the explanation popover, the Execute dialog, and normal Tab when closed. Assistive technology: NOT VERIFIED. |
| R7 Overview default | VERIFIED FOR FEATURE SCOPE | R7-a/b; run to Year 16 with executed thinning in Years 0 and 6 marked. |
| R8 Timeline projection | VERIFIED FOR FEATURE SCOPE | R8-a..c, rewritten R8-d (genuine out-of-order race: stale HTTP 200 delivered last is discarded), F005-b. |
| R9 Data truth | VERIFIED FOR FEATURE SCOPE | R9-a/b; see §8. |
| R10 Year breakdown | VERIFIED FOR FEATURE SCOPE | R10-a..d. |
| R11 Then vs. Now | VERIFIED FOR FEATURE SCOPE | R11-a. |
| R12 Competition capture | VERIFIED FOR FEATURE SCOPE | R12-a..c; only `currentTotal`, same tree and unchanged stand; "Earlier competition not recorded" otherwise; tutorial storage key and schema version unchanged. |
| R13 Option E style | VERIFIED FOR FEATURE SCOPE (owner visual acceptance pending) | R13-a, F004 (irregular limbs: gap spread 40°, length ratio 2.6), F006. |
| R14 Physical dimensions | VERIFIED FOR FEATURE SCOPE, with disclosed proxies (§9) | R14-a..f. The fully decayed (`CompleteBreakdown`) path is code-checked only. |
| R15 Renderer seam | VERIFIED FOR FEATURE SCOPE | R15-a/b; module graph: `renderer-svg.js` imports only `dom.js` and `map/contract.js`; nine-method interface intact. |
| P1 Map-first UI | PASS | The Round-1 keyboard caveat on P1 is resolved by the F-002 fix (Round 2). |
| P2 Floating tutorial card + minimise | PASS | Gate P2. |
| P3 Yellow-gold highlights | PASS | Gates P3, R6-c, F002-tut. |
| P4 Three-page intro | PASS | Gate P4. |
| P5 Crop-Tree competitor gate | PASS | Gate P5/P6. |
| P6 Separate "Fell this tree" | PASS | Gate P5/P6. |
| P7 Order-independent progression | PASS (inspection) | Tutorial checks/lessons untouched (read-only files). |
| P8 46 % crop ring, selected emphasis | PASS | Gate P8 (0.46 ordinary / 1 selected). |
| P9 Woodland creation / loading | PASS (inspection + harness use) | `woodland/new` exercised; interactive Saves dialog NOT VERIFIED in a browser. |
| P10 Inspector selection and zoom | PASS | Zoom gate R14-e; inspector files untouched. |
| P11 Orientation and renderer seam | PASS | Module graph; `rotate(90)` untouched. |
| P12 Woodland / Trees tabs | PASS (inspection) | Unchanged markup. |
| P13 "Rack" wording | PASS (inspection) | No player-facing "Lane"; `areaId` unchanged. |
| P14 Mark → Quote → Approve → Execute → Advance | PASS | Gates R5-a..d. |

## 6. Verification

| Check | Result |
|---|---|
| Clean Debug build of `src/Ui/SitkaP1.Ui.csproj` | PASS, 0 warnings / 0 errors (builder and Round 2) |
| Clean Release build | PASS, 0 warnings / 0 errors (builder and Round 2) |
| Toolchain | .NET SDK 8.0.134 (`global.json` pins 8.0.133, `rollForward: latestPatch`); node v26.14.0; Playwright 1.65.2; Chrome for Testing 159.0.8154.6 |
| Module graph (`node build/2d-gate/module-graph.mjs`, gate file unmodified) | PASS, 26 modules, acyclic |
| File fence vs `19a35db0` | PASS, 20 files, no protected or read-only changes |
| Frozen anchors | Anchors 1–6 and 8 (source pins, `.p0ref` sha `9a99f781…4b3`) PASS; anchors 7 and 9 NOT RUN (runtime fingerprints, no Core changes) |
| Targeted browser matrix (`tests/ui-redesign/run-ui-redesign.sh`), 1920×1080 + 1280×720 | **122 PASS / 0 FAIL** on `526a7196`; independently re-run by the Round-2 reviewer with the same result |
| Console / network | 0 unexpected entries. Per viewport, 4 entries are explicitly classified EXPECTED: 2 deliberate 409s (stale projection fence R3-c, foreign timeline fence R8-b) and 2 deliberate test aborts (F005-a, F005-b) |

## 7. Evidence (outside the repository)

- First candidate (`ac028d76`): `/home/jer/.ccf-orch/tasks/CCF-2D-UI-REDESIGN-20261202/evidence/final-ac028d76/`
  (`run.log`, `summary-1920x1080.json`, `summary-1280x720.json`, 28 PNG).
- Repair 1 (`526a7196`): `/home/jer/.ccf-orch/tasks/CCF-2D-UI-REDESIGN-20261202/evidence/repair1-526a7196/`
  (`run.log`, both summary JSON files, 30 PNG).

Key screenshots, each present for both `1920x1080-` and `1280x720-` in `repair1-526a7196/`: `plan-overlay-14-pending.png`,
`plan-overlay-approved.png`, `plan-execute-confirm.png`, `plan-overlay-mixed.png`, `plan-overlay-money-off.png`, `history-empty.png`,
`history-overview.png`, `history-year-thinning.png`, `tutorial-plan-overlay.png`, `tutorial-then-now.png`, `deadwood-map-fit.png`,
`deadwood-map-zoomed.png`, `deadwood-snag-detail.png`, `deadwood-habitat-lens.png`, `deadwood-legend.png`.

## 8. Historical data limitations

- The annual record stores per-rack **quadratic mean DBH**; History shows it as "Quadratic mean DBH" and never as average DBH. An
  arithmetic mean by year would need data/persistence expansion and is out of packet.
- Whole-woodland History values are server-side display aggregates of recorded per-rack values (area-weighted basal area; QMD pooled by
  living stems).
- Natural regeneration is shown as the engine's **abundance index**, not seedling counts.
- With Money Off, money and timber series show "Not recorded", never €0. Money On series come only from recorded settlements.
- Deadwood returned to the forest floor and per-year deadwood additions are not recorded. Current deadwood is a single current reading,
  never back-filled into a curve.

## 9. Deadwood dimension disclosures

- Stem diameter = recorded `dbhCm` converted to metres (`/ 100`), used for stumps, snag stems and fallen stems.
- Fallen stem length uses the recorded pre-fall height as a **disclosed proxy** (`data-length-source="height-proxy"`), because log length
  is not recorded.
- The snag branch footprint is **symbology** around the stem (stem radius + min(0.75 m, 0.6 × recorded crown radius)), not measured
  branch extent.
- Click targets remain the authoritative Core values (snag hit area = former crown radius, stump 0.35 m) and were deliberately not
  enlarged or changed.
- The fully decayed (`CompleteBreakdown`) no-icon path is **code-checked only** (no such record occurred by Year 20). The
  missing-measurement fallback was not exercised by the builder's runs (code-checked by the builder). The Round-2 reviewer additionally
  verified it at runtime by injecting a synthetic record (`data-stem-dims="unavailable"`, valid geometry, no page errors).

## 10. Unresolved issues / NOT VERIFIED

- Assistive-technology behaviour (screen readers) beyond Chromium keyboard testing: NOT VERIFIED.
- Older browser suites (`tests/fullscreen-layout-ui`, `phase1-time-history-ui`, tutorial and deadwood drivers, `s0c-parity`, …),
  `selftest.sh`, full `build/2d-gate.sh`, Unity, Core.Tests, Phase1.Save.Tests: NOT RUN. Some legacy suites probably need selector
  updates for the intended DOM changes (commitment bar, overlay, chart-first History, snag geometry).
- Windows / Edge and other browsers: NOT VERIFIED.
- Owner visual acceptance is still required. In particular, fallen stems at true length (15–29 m) and very small stumps at fit zoom are
  deliberate physical-sizing outcomes for the owner to judge visually.
- NIT-R2-1 (stale line reference in the handoff) is left as is; this step did not change the handoff.
- Pre-existing, out of fence (Round-2 observation): an `Escape` on a pinned explanation popover can briefly re-open it via `dom.js`
  focus handling. This predates this task.

## 11. Physical lane status

Builder custody ended when the candidate handoff was pushed (`00a34c33`); Repair 1 and this publication step were separately authorised
by the coordinator. The worktrees remain on disk and are to be treated as read-only:

- `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UIRedesign-20261202` (feature)
- `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UIRedesign-Review-20261202` (Round 1)
- `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UIRedesign-Review-R2-20261202` (Round 2; this file)

The packet's `/media/jer/ZX20/ccf-2d-lanes` path does not exist on this host (`/media/jer` absent). The substituted lane is recorded in
`LANE-ADMISSION.md`.

## 12. Orchestration evidence appendix

- **Admission (coordinator-reported):** base `19a35db0` verified unmoved on `origin/integration/2d-sim`, `origin/main` unmoved
  (`bdeb6a32…`), integration worktree clean. Feature worktree and branch created by the coordinator. The builder confirmed the worktree
  clean at `19a35db0` on start, and confirmed `integration/2d-sim` = `19a35db0` and `main` = `bdeb6a32…` via `git ls-remote` when
  writing this file.
- **P0 reference:** copied read-only from the integration worktree; four-way pin check (`9a99f781…4b3`) passed before any build.
- **Lane creation:** `LANE-ADMISSION.md` (coordinator terms) committed by the builder as the first commit (`27e07940`).
- **Provider failures:** Codex GPT-6.2 Sol and GPT-6.1 Sol both returned provider 429 (coordinator-reported); Gemini 4 Neon was
  substituted for both review rounds.
- **Separation of roles:** the coordinator did not edit code, tests or docs and did not author either review (coordinator-reported;
  NOT VERIFIED by the builder). Git shows all six feature commits (`27e07940`..`fa37f50f`) authored as "Claude Opus 5.5". Both review
  report commits (`277ee1e3`, `cf026066`) carry the worktree's default local git identity "DeepSeek V4.1 Flash orchestrator", so commit
  metadata alone cannot show who wrote them. Each report's own text names Gemini 4 Neon (Antigravity) as the reviewer, with the
  session IDs listed in §3.
- **Builder writes:** only the feature branch, plus this one file on the Round-2 review branch, as authorised. No force-push.

## 13. Closing statements

- **NOT INTEGRATED.** No merge, no PR, no force-push. `integration/2d-sim` is still at `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901`.
- **OWNER ACCEPTANCE PENDING.** Next owner action: a visual playtest of the candidate (`fa37f50f`) and an independent decision on
  integration.
- No Unity, Windows build, shared-trunk merge or additional feature work was performed.
