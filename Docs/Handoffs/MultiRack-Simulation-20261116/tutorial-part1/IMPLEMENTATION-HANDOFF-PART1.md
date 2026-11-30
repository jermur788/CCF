# CCF Multi 2D tutorial Part 1 implementation handoff

**Status: IMPLEMENTED.** The feature branch is ready for independent review. This is the single-writer implementation result.

| Item | Value |
|---|---|
| Worker | Codex, GPT-6.2 Sol, implementation writer |
| Published branch | `feat/multi-2d-tutorial-part1-v1` |
| Local worktree branch | `impl2/tutorial-part1` |
| Implementation base and context | `523e2e59cc329f661c723946ac05b4e056c3d5f5` |
| Approved specification predecessor | `ebc19010` |
| Resumed at | `066444e3b8a34bc0396a93f1e62e108656d01692` |
| Edge-tested implementation | `3090d30b5b0bf46b1c1be380bf697a47c8f92c41` |
| Release gate evidence commit | `151dea65405284359e7fcb0b83d9fa7fb67eab86` |
| Handoff | `Docs/Handoffs/MultiRack-Simulation-20261116/tutorial-part1/IMPLEMENTATION-HANDOFF-PART1.md` |
| Edge evidence | `C:\Users\hp\AppData\Local\Temp\ccf-tutorial-part1-edge-final.4WCi9H8K\run.log` and PNGs in the same folder |
| Release evidence | `C:\Users\hp\AppData\Local\Temp\ccf-tutorial-part1-gates.p8ioXPiq` |
| Baseline evidence | WSL `/tmp/ccf-tutorial-part1-baseline.7MvHCzkj` and Windows `%LOCALAPPDATA%\Temp\ccf-tutorial-part1-baseline-edge.uBUx0obr` |

## Starting state and work completed

The WSL2 checkout was clean at the requested remote SHA. Git ran in Ubuntu with the translated worktree Git directory because T3 created its binder with a Windows UNC path. The local branch was created without tracking. Every push used `git push origin HEAD:refs/heads/feat/multi-2d-tutorial-part1-v1`. The shared Git configuration and lock were preserved. All four P0 pin sources agreed on `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The read-only source was `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Integration-20261125/Tools/MultiRackSitkaP1Lab/.p0ref`.

| Task | Commit | Result |
|---|---|---|
| T-01 | `551c0d9fa978dfb639a684e9066aa398bf9f42d8` | Read-only Core summary pools living trees. It uses arithmetic mean DBH and total basal area per total hectare. |
| T-02 | `f4e7c5fd154c00165d46e7a02bceb852db9b94b6` | Five summary cases pass, including unequal areas and dead stems. |
| T-03 | `6569d6a50e3703a3a25ee093093468dbc80ab945` | Full, compact, overview and filtered view paths carry the summary from the whole session. Forest Maker view areas get additive display labels. Edge exercises the built-in, two-rack starter and five-rack projection. |
| T-04 | `9a3d4f9ddad8247386f5bf9fba42229f74f42b0c` | Nine modules registered and served with HTTP 200 and JavaScript MIME, reachable in the passing module graph. |
| T-05 | `215517c6df65bf7ff5b5045de19178e865dc636b` | Checks read engine facts, and malformed, unknown and missing-data inputs fail closed. Progress uses one browser key. Edge witnesses reload, Reset, corrupt and blocked storage. |
| T-06 | `fc47cedf6458099822ca1709fed3d3eba0a8134f` | Learn, prompt, three-way opening and Escape slot work through the normal page. The comparison scaffold was already here. |
| T-07 | `79ae06e7b8406487738dcb1e45031665c310faec` | Starter uses the New Woodland dialog and existing discard decision. Real request and reply recorded in Edge group 1. |
| T-08 | `b95ac66c6ff43df21765206fb424251339487269` | Chapter 1 title, blurb, intro, all 13 step IDs, kinds and locked strings match the accepted spec exactly. |
| T-09 | `5ffbc991bf514a1c814ebe418a191da7b43af03e` | Six controls steps match the accepted text exactly and run on the original session. Three outlines have no playable steps. |
| T-10 | `066444e3b8a34bc0396a93f1e62e108656d01692` | Ruler, ring, stand chip and simplification exercised at both sizes. The inherited group 2 incorrectly waited for the transient Competitors step after it had already completed. Both baseline viewports reproduced that timeout. The driver now checks recorded completion from the competition reply. |
| T-11 | `2464e2d1d0d884a52f440c5ac919479e8d38e75d` | Then vs. Now snapshot safety, rack labels and Guardrail 7 plain wording. Exact live-text predicates updated in three outside-diet witnesses. |
| T-12 | `3090d30b5b0bf46b1c1be380bf697a47c8f92c41` | Finished and ran the four Edge groups. Measurement exposed the Crop action below the fold at 1280×720. The same button now sits in the reference card above the five ranks and Add. Runtime audit found and resolved the remaining History and Details leaks. Then capture is gated to the matching starter recipe. |
| T-13 | `151dea65405284359e7fcb0b83d9fa7fb67eab86` | Release and file-boundary gates recorded below. |
| T-14 | This document's commit | Handoff. |
| T-15 | Pending | Independent review belongs to a separate reviewer. |

The initial Release solution and the four individual projects built with 0 warnings and 0 errors on SDK 8.0.134. The resumed branch ran 360/360 Core tests, 99/99 Save tests and 9/9 frozen anchors, with a 26-module PASS. The integration receipt for `523e2e59` records 355 Core and 99 Save cases. The observed difference is the five `WoodlandSummaryTests` cases.

The inherited runner had smoke modes and groups 1 and 2. Group 1 passed 22 checks at each viewport before edits. Group 2 had 11 passes and one timeout at each viewport. Groups 3 and 4 had no dispatch implementation. No prior Edge run evidence was found in the designated evidence directory.

## Verification on the implementation candidate

| Gate | Command or evidence | Result |
|---|---|---|
| SDK and pinned reference | `~/.dotnet/dotnet --version`; README four-value comparison | 8.0.134; 4/4 pins agree |
| Clean Release builds | `dotnet build <solution-or-project> -c Release --no-incremental --nologo` | Solution, Core, Core.Tests, Phase1.Save.Tests and Ui each 0 warnings, 0 errors |
| Core | `dotnet run --project tests/Core.Tests/SitkaP1.Core.Tests.csproj -c Release --no-build` | 360/360 passed, 0 failed |
| Save | `dotnet run --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release --no-build` | 99/99 passed, 0 failed; fixed approved-plan bytes pass |
| Frozen anchors | G3 manifest and extractor, Core stdout and DLL SHA-256 | 9/9, zero drift |
| JavaScript and shell syntax | Windows Node `--check` for changed JS/MJS; `bash -n` on runner and edited smoke | 24/24 JS/MJS, 2/2 shell |
| Module graph | `node build/2d-gate/module-graph.mjs` | PASS, 26 modules, acyclic, all reachable, 1 script |
| Diff check | `git diff --check 523e2e59..HEAD` | PASS after removing an inherited trailing blank line in tutorial runner |
| File boundary before handoff | `git diff --name-only 523e2e59..HEAD`, checked against plan §8 | 35 application and verification paths within §8; 4 inherited specification paths listed below |
| Protected asset tree | `git rev-parse HEAD:Tools/MultiRackSitkaP1Lab/src/Ui/wwwroot` | `dabdbd7fa07cd01148af14464c45ceea02548378` |
| Edge groups 1–4 | Final runner in Windows Edge over CDP | 192/192 each viewport, 0 failures; 16/16 clean-server checks |
| Additional Edge witness | Disposable copy of the runner and driver under `ccf-tutorial-part1-edge-checks.zGOMZRQj` in Windows Temp | 8/8 at 1280×720 plus 2/2 server checks |

An initial gate attempt used Windows-mounted scratch space and failed two Core filesystem cases with `mkfifo(): expected 0, got -1`. The external script now uses Linux `/tmp` for scratch, and the complete rerun passed. The failed environment-only attempt is retained as `core-windows-tmpdir-fifo-diagnostic.log`.

```text
MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[store.js, dom.js, api.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, map/contract.js, map/renderer-svg.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, map/minimap.js, modes/interactive.js, panels/time-history.js, tutorial/checks.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, tutorial/persistence.js, tutorial/runner.js, main.js]
```

| Anchor | Witness | SHA-256 |
|---:|---|---|
| 1 | Single-area Model 0 | `7e3a2a869ec1662458b74875cadee1e4b16cf2b87b0aaa05df2d9a0061311ece` |
| 2 | Multi-area 0/0/0/0 | `a692a6d5bc374dd0225153b3bf0e0b0e9467d3c041b0a6b03414f42d3c02233d` |
| 3 | Multi-area 0/0/1/0 (Crown C2) | `814e81650b62428510fe60c3142b51d9055537d6014303074f08733bf8d46287` |
| 4 | Stage 4 1/1/1/0 | `8a926776ffa3ca3dd1611c2e4d462f8c82b4d78f29ad5e83e5a8f8ce1d2b87fb` |
| 5 | Stage 5 1/1/1/1 | `c4b670ede36ef133fb7ab9b43992319b340f27827ce85025ae68444c63d2dc35` |
| 6 | Stage 5 5.0 m purity | `c67edc6b7a8b1633b1b48d4016c3e89022fbd00393121bb9b60d083a16f653d8` |
| 7 | Phase 2 Q6 (1/1/1/1/1 vs 1/1/1/1/0) | `776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d` |
| 8 | P0 Core binary .p0ref/SitkaLab.Core.dll | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| 9 | MA-1-MIXED 30-year fingerprint | `93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f` |

The nine frozen comparisons use the existing G3 extractor and manifest. They cover Single-area Model 0, Multi-area 0/0/0/0, Multi-area Crown C2, Stage 4 full run, Stage 5 full run, Stage 5 5 m purity, both Phase 2 Q6 sides, P0 Core and the MA-1-MIXED 30-year fingerprint. The Save suite exercised its pinned golden encoding.

The full diff from `523e2e59` includes the four inherited specification files. The Manager commissioned this quartet on the same branch and supplied the binding rulings reflected by the earlier commits. Those four paths are outside the literal implementation inventory in plan §8. The implementation and verification diff, with those inherited documents accounted for, fits the list. This writer made zero edits to the quartet. The literal full-branch subset check therefore has those four documented exceptions. No changes were made to protected paths or to the `wwwroot` tree `dabdbd7fa07cd01148af14464c45ceea02548378`.

### Edge

The supplemental 1280×720 run checked actual Tab order with the spotlight on and off, the retained Crop Tree fold with ranks and Add, and append-only completion after explicit Crop unmark. It also scanned the rendered blocked and successful Skip messages. The evidence and disposable driver are under Windows Temp in `ccf-tutorial-part1-edge-checks.zGOMZRQj`.

Command from `Tools/MultiRackSitkaP1Lab` in WSL2:

```bash
bash tests/tutorial-part1-ui/run-tutorial-part1-edge.sh /mnt/c/Users/hp/AppData/Local/Temp/ccf-tutorial-part1-edge-final.4WCi9H8K
```

| Group | 1920×1080 passed / failed | 1280×720 passed / failed |
|---|---:|---:|
| 1. Opening, controls and starter | 25 / 0 | 25 / 0 |
| 2. Ruler, ring and numbers | 17 / 0 | 17 / 0 |
| 3. Chapter 1 and layout | 96 / 0 | 96 / 0 |
| 4. Wording | 54 / 0 | 54 / 0 |
| Total browser assertions | 192 / 0 | 192 / 0 |
| Clean server shutdown and stderr checks | 8 / 0 | 8 / 0 |

Each group used a fresh loopback server and a disposable Edge profile. Group 1 exercised the opening paths, a complete controls lesson, the existing decline and confirm flows, and the 288-stem starter. Group 2 measured ruler ticks, zoom invariance, the spacing ring and hit-through, the summary chip against an independent test oracle, and the five-rack renderer. Group 3 used real Crop, Add, Approve, Execute, Advance, History and Save/Load controls. It checked the Crop action, ranks and Add without scrolling, one-row tabs, prompt geometry, Escape layers, Show me how across the 13 steps, comparison at capture, now, after load and across a different woodland. Group 4 opened default and starter panes, History, New Woodland, the legend and all eight explanation keys. It scanned text, title, aria-label and SVG descriptions with the glossary exemption.

| Viewport | Wave / year | Living Crop Trees | Fell orders | Before | Contractor | Timber | After |
|---|---|---:|---:|---:|---:|---:|---:|
| 1920×1080 | 1 / 0 | 4 | 8 | €12,000.00 | €2,500.00 | €122.14 | €9,622.14 |
| 1920×1080 | 2 / 4 | 8 | 9 | €9,622.14 | €2,500.00 | €205.45 | €7,327.59 |
| 1920×1080 | 3 / 8 | 12 | 4 | €7,327.59 | €2,500.00 | €106.33 | €4,933.92 |
| 1280×720 | 1 / 0 | 4 | 8 | €12,000.00 | €2,500.00 | €113.39 | €9,613.39 |
| 1280×720 | 2 / 4 | 8 | 9 | €9,613.39 | €2,500.00 | €191.72 | €7,305.11 |
| 1280×720 | 3 / 8 | 12 | 4 | €7,305.11 | €2,500.00 | €134.36 | €4,939.47 |

All three jobs applied the €2,500 floor at both sizes. Each settled with 2,400 landowner minutes remaining. The engine fired review targets at Years 4, 8 and 12. Natural mortality removed a Crop mark before the second wave. The driver filled that gap using the same real controls, and Then vs. Now reported the focal tree status from the engine when it died. Comparison measurements remained visible alongside the recorded status. The mid-lesson save was loaded with a fresh session identity. Its slot-file SHA-256 stayed byte-identical across tutorial progress, Load and Reset. The 1920×1080 run hashed to `50d845a0a74edc72b4f37af5f6ea170fae2e89f459e94412d5b6c18db72d077d` and the 1280×720 run to `eebadc1b2380711319aa11b9df787e656128d2307e7709b0eed50d89fd4894c3`.

To repeat manually, open `/multi`, choose Guide me, create the starter, select a living tree and retain it with the Crop action in the reference card. At 1280×720 the Crop action, five ranks and Add should fit together. Complete the three waves through Work Plan, opening History after the final review. Learn should show Then and Now side by side, with the original capture in Then and current readings in Now. Opening a different recipe should show the woodland mismatch message in place of the comparison numbers.

## Guardrail 7 audit

Each server-backed replacement uses an existing code, known field or engine order. None compares an API prose string to find a replacement. The audit covered the UI sources, server label consumers, exact-text predicates and the rendered states listed above.

| Player surface or source | Previous text or source | Display result or exemption |
|---|---|---|
| `multi.html`, `panels/time-history.js`, Skip label and title | Quiet observation, overdue or Fell anchor appended to `GAMEPLAY CALIBRATION`; raw preview label and calibration note in title | Observe, review, overdue and blocked subtitles remain. The title uses the preview status and a plain interval note. |
| `panels/time-history.js`, `api.js`, Skip refusal, Results, announcement and alert strip | Raw stop reason and detail, including `WorkPlanOpen`, `StandCannotAdvance`, `ReachedReviewYear` | Six known stop codes map through `reviewStopText`. Recovery for open work is explicit. Raw codes and API note stay in the response. |
| `store.js`, `multi.html`, `panels/fell-draft.js` | Hegyi Competition Index or Hegyi CI, ENGINE READOUT, abbreviated heading and rank aria-label | Crowding score, Simulator reading, Crowding and Current total crowding. |
| `store.js`, explanation popovers | GAMEPLAY CALIBRATION, MODEL CAVEAT, Modelled light (not calibrated PAR), numbered model phrasing | Game setting, Simulated estimate, Simulated light. The explanation identifies shade and openings as simulator readings. |
| `main.js`, `multi.html`, `map/renderer-svg.js`, `modes/interactive.js` | Modelled light · not calibrated PAR in notice, map notes, overlay legend, disclosure and ground inspector | Removed from notice. Simulated light in map and ground surfaces, with a plain estimate explanation. |
| `main.js` area cards and `panels/work-plan.js` Details | Model tuple badge, Light: not PAR, raw RNG and growth version rows, model boundary and evidence prose | Removed tuple and code rows. Boundary, connected crowding, deadwood and light displayed in plain words. Data and API remain intact. |
| `main.js`, `api.js`, `multi.html`, `commands.js`, `dialogs/execute-confirm.js`, `panels/work-plan.js` | Engine or model read-out unavailable, including paired-view confirmation text | Some readings did not arrive — choose Re-read. Existing withdrawal of Approve and Execute remains visible. |
| `main.js` `#disclosure` (repair F3) | Candidate `3c7eb63` replaced every branch with an unrequested generic sentence | **Restored** the base `523e2e59` branches verbatim: `view.experiment.disclosure` (MA-1-MIXED) or `MultiDisclosureStage4` for Stage 4 / Phase 2, `MultiDisclosure` for legacy. In the unavailable branch only the lead sentence "Model read-out unavailable for this view, so the model statements are not shown. Choose Re-read." is replaced by `READINGS_UNAVAILABLE` (row above); the four following statements (synthetic, not comparable, site unknown, no treatment transfer) are restored unchanged. Reason: the disclosure is an accepted scientific statement; no requirement asked for it to change, and none of the restored text contains a §5.6 forbidden string. |
| `main.js`, `store.js`, `multi.html`, `map/renderer-svg.js`, `panels/work-plan.js` | Lane A/B, area cards, map and SVG descriptions, Navigator, work grouping, map controls, hover titles and shortcuts | Rack N via `displayLabel`, preserving Area A/B on built-ins. Navigator and scope copy say racks. |
| `api.js`, overview and mini-map input | Mini-map consumed raw `area.label` for spoken names | UI copy of the overview supplies the display name to the existing renderer. The original response stays intact. |
| `dialogs/woodland.js`, `multi.html`, `main.js` | Lanes in custom inputs, preview names and Forest Maker badge | Racks, Rack N from server order, and badge built from the recipe and authoritative area field. Site selector note uses plain words. |
| `multi.html`, `panels/inspector.js` | Part 2 slots, internal feature placeholder and StormModel 1 | More readings for this lens, Coming later or Available, and no storm-felled trees are recorded. |
| `panels/work-plan.js`, quote price notes | Raw economy and felling evidence strings, including GAMEPLAY CALIBRATION | About these prices explains that the simulator uses estimates and the quote shows this plan's cost. |
| `multi.html`, `panels/time-history.js`, History and Structure | Capitalised provenance codes and tier IDs in pills, title, field keys, table captions and column labels | Plain source labels keyed by tier, and plain descriptions keyed by field. The on-demand technical glossary retains the codes by DR-05. |
| `panels/time-history.js`, History financial ledger | Raw economy assortment disclosure including GAMEPLAY CALIBRATION | Plain statement about size, pruning and simulator price estimates. |
| `map/minimap.js`, `dialogs/saves.js` | Aggregate “lanes” in the three-or-more-rack mini-map and load receipt, outside plan §8 | Residual generic wording under R19. These strings do not name a rack; the mini-map speaks Rack N. Neither appears on the two-rack starter. |
| Engine sources, API, tests and selectors | `Lane A/B`, `laneCount`, `lanes`, `data-lane-*`, model and provenance values, refusal strings and code fields | DR-05 exemption. Server refusal code and prose are retained where designed, including New Woodland refusals. The Skip-specific player copy is mapped because it is a player result, not a generic refusal display. |
| Locked lesson copy, specifications and documentation | Author-supplied teaching phrases, technical labels and model context | Preserved as supplied. No new research claims or calibration. |

Existing test edits are limited to live strings in `tests/ui-smoke-multiarea.sh` (current crowding, missing readings, simulated light, History provenance and Skip refusal, subtitle and summary), `tests/phase1-time-history-ui/drive-step2.mjs` (Skip subtitles, inline refusal, summary and History provenance), and `tests/phase2a-ui/drive-phase2a.mjs` (All racks advance subtitle). API calibration-note and stop-reason assertions, expected counts, Work Plan preservation, fences, routes and outcomes were retained.

## Specification unknowns and remaining gates

| Item | Disposition |
|---|---|
| U-00 | Blueprint remained unavailable. The received owner rulings and accepted spec supplied the implementation contract. |
| U-01 | Resolved by B-2. All 13 Chapter 1 step strings matched Appendix A.1 in the copy comparison. |
| U-02 | Resolved by B-3. Six controls steps matched Appendix A.2. |
| U-03 | Resolved by B-2. The chapter intro matched character for character, including em and en dashes. |
| U-04 | Edge measured both layouts and the revised Crop action placement. |
| U-05 | Captured the existing dialog request with explicit `siteMoisture: "NeutralLegacy"`. The tutorial uses that same path. Equivalence with an omitted field was not separately measured. |
| U-06 | Comparison matches `view.experiment.experimentId` and `manifestContentHash`. The original `sessionId` is stored for the earlier-session cue. Save/load reproduced the same woodland identity across a new session. Switching to MA-1 suppressed comparison numbers. |
| U-07 | Real Money On thinnings completed at both viewports. No cash, allowance or minimum-floor refusal. |
| U-08 | Outside-diet regressions remain for the integrator. Exact-text predicate edits were inspected and syntax checked. |
| U-09 | `state.economy.activeQuote` or `approvedQuoteFrozen`, observed and latched by the tutorial. The Edge run recorded real quotes, plan execution and settlement. |
| U-10 | Engine preview target captured per lesson baseline. This recipe reached Years 4, 8 and 12. Other recipes and intervals were outside the run. |
| U-11 | The authoring-only limitation is superseded for the exercised build, tests and rendered witnesses. See the non-run list for scope. |

**Not run.** Independent review (T-15), integration and roadmap v1.38 publication (integrator), owner playtest, Unity or 3D runs, Windows Player build, broader visual browser or screen-reader sweep, full 2D gate, `build/2d-gate/selftest.sh`, S0a asset identity, `js-reconstruct.mjs`, `tests/ui-smoke.sh`, the runtime of `tests/ui-smoke-multiarea.sh`, and the existing Phase 1 Time/History, Phase 2A, and other non-tutorial Edge drivers. The Part 1 verification diet names only the targeted browser suite and focused gates. Unrelated browser scenarios such as maximum-size payload saturation, the real-world inspection view and the larger woodland save receipt were outside the targeted matrix. No manual screen reader or physical display-size qualification was performed. Dashboard and Drive publication were not done in this writer lane.

No protected file change, economy retune, failed frozen anchor, merge, or reviewer checklist tick occurred. There is no current blocking stop condition under the approved scope. The lesson pacing and spacing are owner-approved gameplay guidance.
