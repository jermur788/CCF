# CCF Multi 2D tutorial Part 1 implementation handoff

**Status: IMPLEMENTED.** The feature branch is ready for independent review. This is the single-writer implementation result.

| Item | Value |
|---|---|
| Worker | Codex, GPT-6.2 Sol, implementation writer, as recorded by the implementer. Git author fields on every commit read `DeepSeek V4.1 Flash orchestrator`; see "Commit authorship (correction)" in the R2-1 section. |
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
| `main.js`, `store.js`, `multi.html`, `map/renderer-svg.js`, `panels/work-plan.js` | Lane A/B, area cards, map and SVG descriptions, Navigator, work grouping, map controls, hover titles and shortcuts | Rack N via `displayLabel`, preserving Area A/B on built-ins. Navigator and scope copy say racks. *(Repair note: the multi-lane map subtitle was missed at `3c7eb63`; see the F1 rows below.)* |
| `api.js`, overview and mini-map input | Mini-map consumed raw `area.label` for spoken names | UI copy of the overview supplies the display name to the existing renderer. The original response stays intact. |
| `dialogs/woodland.js`, `multi.html`, `main.js` | Lanes in custom inputs, preview names and Forest Maker badge | Racks, Rack N from server order, and badge built from the recipe and authoritative area field. Site selector note uses plain words. |
| `multi.html`, `panels/inspector.js` | Part 2 slots, internal feature placeholder and StormModel 1 | More readings for this lens, Coming later or Available, and no storm-felled trees are recorded. |
| `panels/work-plan.js`, quote price notes | Raw economy and felling evidence strings, including GAMEPLAY CALIBRATION | About these prices explains that the simulator uses estimates and the quote shows this plan's cost. |
| `multi.html`, `panels/time-history.js`, History and Structure | Capitalised provenance codes and tier IDs in pills, title, field keys, table captions and column labels | Plain source labels keyed by tier, and plain descriptions keyed by field. The on-demand technical glossary retains the codes by DR-05. |
| `panels/time-history.js`, History financial ledger | Raw economy assortment disclosure including GAMEPLAY CALIBRATION | Plain statement about size, pruning and simulator price estimates. |
| `map/minimap.js`, `dialogs/saves.js` (repair F1) | Aggregate “lanes” in the three-or-more-rack mini-map (title, `aria-label`, mode text “1 lane precision”), letters A–E in the mini-map pills, and “all N lanes” in the load receipt. Previously listed here as residual. | **Replaced:** “Woodland (N racks)”, “… (N racks; showing M); click or press Enter on a rack to switch”, “1 rack shown”, pills show the rack number of the C# display label, receipt “all N racks”. Both files are outside the plan §8 list; the repair brief named them as required F1 fixes. |
| `map/renderer-svg.js` multi-lane `#map-subtitle` (repair F1) | Engine label `activeArea.label` (“Lane A · 2 racks visible · …”) in woodlands of three or more racks | `areaName(activeArea.areaId)`, the same display-label path as the two-rack subtitle: “Rack 1 · 2 racks visible · …”. |
| `dialogs/woodland.js` new-woodland announcement and banner (repair F1) | Server `experimentBadge` “Forest maker — 0.64 ha, 5 lanes, …” | The header badge builder (`hooks.experimentBadgeText()`), which builds Forest Maker badges from the recipe with rack wording. The server badge is unchanged in the API. |
| `dialogs/woodland.js` New Woodland preset list (repair F1) | Server preset titles “0.64 ha Sitka + edge broadleaves (5 lanes)” and “0.64 ha pure Sitka control (5 lanes)” | Display titles keyed by preset ID, with the rack count from the preset recipe: “… (5 racks)”. The other presets' titles have no lane wording and are shown as sent. The API title is unchanged. |
| `dialogs/woodland.js` New Woodland preview disclosure (repair F1) | `ForestMakerBounds.Disclosure` “… USE ALL LANES; … STAY PER LANE …” | A display copy of that disclosure, word for word except “ALL RACKS” and “PER RACK”, shown on the Forest Maker preview path (the only path that renders it). Keyed by the preview path, never by matching server prose. The C# constant, manifest and API field are unchanged. |
| `commands.js` Money Off confirmation `#economy-toggle-text` (repair F2) | “… with Economy disabled (financial history reads NOT RECORDED and Save v2 slots are available).” | “… with Economy disabled. This session will have no cash figures: cash, costs and timber income are not recorded. Save v2 slots are available.” The Money On direction had no forbidden token and is unchanged. History provenance values and the glossary are unchanged. |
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

## Repair after independent review (2026-11-30)

**Status: REPAIRED, NOT RE-REVIEWED.** This section answers `REVIEW-RESULT-PART1.md` (branch `review/multi-2d-tutorial-part1-v1` at `6027741`), which returned NEEDS CHANGES with four MAJOR findings. Nothing here is integrated or independently verified.

| Item | Value |
|---|---|
| Repair writer | Claude Opus 5.5, single bounded repair writer. The repair commits are authored `DeepSeek V4.1 Flash orchestrator` with a `Co-Authored-By: Claude Opus 5.5` trailer; see "Commit authorship (correction)". |
| Repair base | `3c7eb63ace737f88db7eda9d4893ddc77e4e4b94` (local branch `repair/tutorial-part1`, no tracking) |
| Push target | `git push origin HEAD:refs/heads/feat/multi-2d-tutorial-part1-v1` after every commit; no amend, rebase, force-push or merge |
| Toolchain | `~/.dotnet/dotnet` 8.0.134; Windows Node v26.13.1 (Edge driver, module graph); WSL Node v26.13.1 at `~/.local/share/vite-plus/bin/node` (smoke witness, `node --check`); Windows Edge |
| Pinned Core reference | `.p0ref/SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (matches) |
| Worktree | T3 Windows-mount worktree; git was driven from WSL with `GIT_DIR`/`GIT_WORK_TREE` set to the translated worktree gitdir. No git config was changed. |

### Findings and fixes

| Finding | Commit | Fix (file:line at the repair head) | Evidence |
|---|---|---|---|
| **F3** MAJOR: accepted `#disclosure` replaced by an invented sentence | `a0ebfb83` | `src/Ui/multi/main.js:197` restores the base `523e2e59` branches verbatim (`view.experiment.disclosure` / `MultiDisclosureStage4` / `MultiDisclosure`). In the unavailable branch only the lead sentence uses `READINGS_UNAVAILABLE`; the four statements are restored unchanged. Audit-table row added above. | Smoke J03, F2b and F2g pass. Group 4 wording scans pass with the restored text. |
| **F4** MAJOR: `ui-smoke-multiarea.sh` 377/0 → 313/19 | `f2694320` | **Root cause of the J04–R3b/J99 cascade:** `tutorial/runner.js` called `Element.toggleAttribute`, which the smoke's DOM stand-in does not implement. The throw inside `tutorialAfterRender` aborted `renderAll()` and therefore `chooseTree()` before the competitor read (found by printing the witness's `pageErrors`: `TypeError: tab.toggleAttribute is not a function at renderLearnTab (runner.js:372)`). Fix: `runner.js:76` `setFlagAttribute` (set/remove), used at `:379` and `:488`. Same behaviour in a browser. Exact-text predicates updated to the candidate's own replacements, same element and strength: `tests/ui-smoke-multiarea.sh:1648` and `:1651` (F2b/F2c, "unavailable" → the full `READINGS_UNAVAILABLE` sentence), `:2268` (S2b, `RECORDED` pill → "Recorded at the time"; S2b had been hidden behind the cascade). | Smoke before **313/19** (reviewer; my reproduction 312/20, the extra M05 being Windows `node.exe` unable to open `/tmp` paths). After: **377 passed, 0 failed**, run twice (after F4 and on the final head). No assertion deleted, skipped or loosened. |
| **F1** MAJOR: "Lane A" / "lanes" in woodlands of 3+ racks | `af6e01d4` | `map/renderer-svg.js:558` subtitle uses `areaName()`. `map/minimap.js:42,143,145` say racks, and `:102` pills show rack numbers. `dialogs/saves.js:203` "all N racks". `dialogs/woodland.js:345` announcement uses the header badge builder. `:16,27,234` preset titles keyed by preset ID. `:22,173` preview disclosure copy with RACKS / PER RACK only. `tests/map-first-lenses-ui/drive-map-first-lenses.mjs:512` exact-text `'1 lane'` → `'1 rack'`. Engine ids, labels, manifest, recipe hash, save bytes and API values are untouched; no C# file changed. | Group 4 5-rack scan passes at both viewports (see the new assertions below). |
| **F2** MAJOR: `NOT RECORDED` in the Money Off dialog | `0f4972bc` | `commands.js:282`: plain wording, "This session will have no cash figures: cash, costs and timber income are not recorded." The Money On text had no forbidden token. | Group 4 scans both Money directions at both viewports. |
| **F5** MINOR: multi-lane ruler drops all north labels | `1a8c84a0` (evidence only) | **Recorded as a known gap, not fixed.** The rack pills fill the north label row, and the multi-lane frame keeps only a 5.2 m top margin, so placing labels above the pills needs a map-frame layout change in every multi-lane view. That is not cheap or low-risk inside this repair. Group 2 now logs the axes without asserting (`drive-tutorial-part1.mjs:582`). | Both viewports: `{"xTicks":7,"xLabels":[],"zLabels":["0 m",…,"80 m"]}`. North ticks are drawn and west labels are present; north labels are absent. R15 stays half-met in the multi-lane view. |
| Notes F7–F9 | `1a8c84a0` | F7: `main.js:700` Escape comment lists the spotlight as layer 3. F8: `tutorial/checks.js:62` `quoteShown` fails closed unless Money is On (no reachable change, because `woodlandIsStarter` already requires Money On). F9: `activeLessonId` kept, because resume and Pause depend on it; recorded as an accepted addition in `specs/multi-2d-tutorial-part1-v1/spec.md:296` (R06). | Groups 1 and 3 pass, including resume, Pause and the corrupt-storage cases. |

### New Edge assertions (group 4, both viewports, +18 each)

- A universal `/\blanes?\b/i` rule in every group 4 wording scan, with an empty allow-list (`drive-tutorial-part1.mjs:994,1012`). The old starter-only `Lane [AB]` clause is kept.
- `auditFiveRacks` (`:1087`) runs on the 5-rack preset `fm-064-sitka-edge-broadleaves-v1`:
  - preset titles say racks;
  - the preview keeps the Forest Maker disclosure with rack wording;
  - the announcement says "5 racks";
  - the map subtitle names Rack 1 (outer rack) and Rack 3 (interior rack, reached through a mini-map click);
  - the mini-map title, `aria-label` and pills `1`–`5` use racks;
  - wording scans cover the map, Navigator, Work Plan, Details and Learn panes;
  - a real save and load shows the receipt "all 5 racks restored".
- `auditMoneyDialog` (`:1137`) checks the Money Off confirmation wording, scans it, confirms into a Money Off session, then checks and scans the Money On confirmation.
- **Shown to catch the original defects.**
  - With the five candidate product files from `3c7eb63` restored, group 4 at 1920×1080 failed 12 checks. The failures named "Lane A · 2 racks visible", "Woodland (5 lanes)", pills A–E, the "5 lanes" announcement, the "(5 lanes)" preset titles, the LANES disclosure, and the starter's "2 lanes" announcement, which the original scan had missed. Evidence: `%LOCALAPPDATA%\Temp\ccf-tutorial-part1-repair-mutation-old-product`.
  - With only `commands.js` restored, 2 checks failed on `NOT RECORDED`. Evidence: `…-mutation-old-commands`.
  - The files were restored to HEAD after each run.

### Gates on the repair head

| Gate | Result |
|---|---|
| Release builds (`--no-incremental`): solution, Phase1.Save.Tests, Ui, Core.Tests | each exit 0, 0 warnings, 0 errors |
| Core | 360/360 passed, 0 failed (one run on the Windows-mount worktree with Linux `/tmp` scratch; the two Git/FIFO environment failures did not occur) |
| Save | 99/99 passed, 0 failed, scratch removed |
| Anchors | 7 (`776a68df…ce22d`) and 9 (`93e9abda…9251f`) present in Core stdout; 8 DLL SHA-256 matches. No C# or Core source changed in the repair, so source-pin anchors 1–6 are unchanged from the reviewed candidate. I did not re-run the G3 extractor. |
| Module graph | `MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag` |
| `node --check` on every JS/MJS changed since `523e2e59` | 27 checked, 0 failed; `bash -n` ok on both shell scripts |
| `git diff --check 523e2e59..HEAD` | clean |
| Protected paths since `523e2e59` | none; `wwwroot` tree `dabdbd7fa07cd01148af14464c45ceea02548378` |
| `tests/ui-smoke-multiarea.sh` (Debug UI) | **377 passed, 0 failed** (base 377/0, candidate 313/19) |
| Targeted Edge suite, `run-tutorial-part1-edge.sh`, groups 1–4 at both viewports | **OVERALL: PASS (436 passed, 0 failed)**. Per viewport: group 1 25/0, group 2 17/0, group 3 96/0, group 4 72/0 (was 54); 210/0 per viewport plus 16/16 server checks. The original 400 checks all still pass. Evidence: `%LOCALAPPDATA%\Temp\ccf-tutorial-part1-repair-20261130-final` |

### File boundary note

The repair touched `src/Ui/multi/map/minimap.js` and `src/Ui/multi/dialogs/saves.js`, which are not in the plan §8 list. The repair brief named both as required F1 fixes. `tests/map-first-lenses-ui/drive-map-first-lenses.mjs` changed only on an exact-text line (allowed by §8). Every other repair file is already in §8, except `specs/multi-2d-tutorial-part1-v1/spec.md` (the F9 record, which the repair brief allows).

### Still open, not run

- F5 north labels in the multi-lane renderer (known gap above).
- R13 Tab order with and without the spotlight was not re-verified.
- Outside-diet drivers not run, among them `drive-map-first-lenses.mjs` (one predicate edited), `drive-economy.mjs` and `drive-phase2b2b.mjs`. The last two assert History text containing `FinancialLedger` / `NOT RECORDED` that the original T-11 History wording change may affect. `tests/ui-smoke.sh`, `selftest.sh`, S0a and Unity were not run either.
- Independent re-review (a new reviewer) and integration.

## R2-1 driver repair (2026-12-01)

**Status: TEST-ONLY REPAIR, NOT RE-REVIEWED.** This answers finding R2-1 in `REVIEW-RESULT-PART1-R2.md` (branch `review/multi-2d-tutorial-part1-v1-r2` at `7c1c2f3c`). No product file, specification or protected path changed. Nothing here is integrated or independently verified.

| Item | Value |
|---|---|
| Repair writer | Claude Opus 5.5, single test-only repair writer |
| Base of this repair | `906c25846e12c84e665c67a38e60a670de339b45` (WSL worktree `CCF-TutorialP1-R2-1-Drivers-20261201`, local branch `tests/tutorial-part1-drivers`, no tracking) |
| Baseline tree | `523e2e59` in a separate detached WSL worktree with the same pinned `.p0ref` |
| Toolchain | `~/.dotnet/dotnet` 8.0.134; Windows Node (Edge drivers); WSL Node v26.14.0 at `~/.local/share/vite-plus/bin/node` (smoke, `node --check`); Windows Edge |
| Files changed | `tests/shared/tutorial-opening.mjs` (new), 11 driver files under `tests/**`, this handoff |
| Evidence | `%LOCALAPPDATA%\Temp\ccf-r2-1\{base,base-idle,head-before,head-after-1,head-after-2,head-after-3,gates}`. Each driver folder holds `console.txt` and `run.log`; each run folder has a `SUMMARY.txt`. |

### Opening dialog: how the drivers avoid it

- New module `tests/shared/tutorial-opening.mjs`.
  - `seedTutorialOpeningNone(cdp)` registers one `Page.addScriptToEvaluateOnNewDocument` script before the first `Page.navigate`.
    - The script writes `ccf.multi.tutorial.v1` = `{schemaVersion:1, opening:'none', activeLessonId:null, lessons:{}, simplifyOverride:false}`, the shape `tutorial/persistence.js` accepts.
    - It writes only when the key is absent, so progress the page saves itself survives reloads.
    - Storage errors on opaque origins (`about:blank`) are ignored.
    - The result is the state of a returning player who chose "Start without guidance". `runner.js:434` shows the dialog only when `opening === null`.
  - `assertTutorialOpeningClosed(cdp, where)` runs after the first `/multi` render.
    - It throws, and the driver reports FATAL with the reason, when `#tutorial-opening` is open or the stored value is not `opening:'none'`.
    - So a seed that silently stopped working fails loudly instead of as a blocked click.
    - It adds no PASS line, so pass counts stay comparable with base.
- The tutorial's own suite (`tests/tutorial-part1-ui`) does not import the module. It still opens a fresh profile and asserts the dialog, so a real regression in the opening dialog still fails there. The module header says so.
- The fix is applied identically in all 11 drivers: seed before the first navigation, guard after the first render. The drivers are `birch-alder-part2-ui`, `scots-pine-part2-ui`, `map-first-lenses-ui`, `phase2b2a-economy-ui`, `phase2b2b-ui`, `phase2a-ui`, `phase1-save-ui`, `phase1-time-history-ui`, `s0c-parity`, `jay-windstorms-part2-ui` and `Ui/standing-deadwood-part2`.

### Predicates updated to the new player-visible text

Each new check asserts the exact replacement text on the same element. None of them can pass on the old text.

| File:line | Old predicate | New predicate |
|---|---|---|
| `phase2b2a-economy-ui/drive-economy.mjs:248` | pane text includes `Not Recorded in 2D History` | `[data-history-section="not-recorded"] h3` text `=== 'What History does not record'` |
| `phase2b2a-economy-ui/drive-economy.mjs:254-258` | pane text includes `FinancialLedger` and `NOT RECORDED` | the not-recorded row whose `strong` is `Financial records` has pill text `Not recorded` and description `Financial records are unavailable with Money Off.` |
| `phase2b2a-economy-ui/drive-economy.mjs:500` | ledger text includes `RECORDED` | `.history-pills .prov-pill` text `=== 'Recorded at the time'` (Money On ledger) |
| `phase2b2b-ui/drive-phase2b2b.mjs:227` | same heading as economy `:248` | same new heading predicate |
| `phase2b2b-ui/drive-phase2b2b.mjs:234-238` | same as economy `:254` | same new row predicate |
| `map-first-lenses-ui/drive-map-first-lenses.mjs:581-585` | `#alert` text includes `WorkPlanOpen` | blocking `.alert-custom-parts` children are exactly `Could not skip to review` and `The Work Plan is still open. Execute, cancel or remove pending or approved work before skipping ahead.` |
| `map-first-lenses-ui/drive-map-first-lenses.mjs:618` (MLUI-05) | announcement includes `WorkPlanOpen` | announcement `=== 'Could not skip to review. The Work Plan is still open. Nothing changed.'` (`panels/time-history.js:135`) |

The economy `:500` and lenses `:618` rows were not listed in R2-1. They are the same Guardrail 7 replacements, and the drivers only reach them once the first abort is fixed.

### Driver matrix

Every run used Windows Edge, the Debug UI and `DOTNET=~/.dotnet/dotnet`.

- **Base** is `523e2e59`.
- **Head before fix** is `906c2584` unchanged.
- **Head after fix** is the final test files on `906c2584`'s product.

| Driver | Base | Head before fix | Head after fix |
|---|---|---|---|
| `map-first-lenses-ui` | PASS 56/0 | FAIL 12/0, FATAL `Full legend expanded` | **PASS 56/0** |
| `phase2b2a-economy-ui` | FAIL 71/3 (pre-existing `hasDisclaimer:false` ×3) | FAIL 21/0, FATAL `Advance to Year 1 while Off` | **FAIL 71/3** (same 3 pre-existing) |
| `phase2b2b-ui` | PASS 66/0 (twice) | FAIL 10/0, FATAL `Advance to Year 1 while Off` | **PASS 66/0** (see the note on intermittency) |
| `phase1-save-ui` | PASS 63/0 | FAIL 13/5 (`timed out waiting for the Approve control`) | **PASS 63/0** |
| `phase1-time-history-ui` | FAIL 42/1 (twice) | FAIL 18/3 (`Trees pane`) | **FAIL 42/1** (same NB-2 `Phase2DuplicateOrder` timeout) |
| `phase2a-ui` | FAIL 60/6 + FATAL (twice) | FAIL 31/1 + FATAL (`New Woodland dialog`) | **FAIL 60/6 + FATAL** (same: three topbar-delta layout checks, `SaveEconomyRequiresV3`, near-cap Lane C view timeout) |
| `s0c-parity` (self-check) | PASS 36/36 outerHTML | FAIL, FATAL `Trees pane` | **PASS 36/36 outerHTML** |
| `birch-alder-part2-ui` | PASS 69/0 | FAIL 15/4, FATAL `New Woodland lists the wet-valley preset` | **PASS 69/0** |
| `scots-pine-part2-ui` | PASS 71/0 | FAIL 15/4, FATAL `New Woodland options` | **PASS 71/0** |
| `jay-windstorms-part2-ui` | NOT RUN | NOT RUN | **NOT RUN** (fix applied, `node --check` only) |
| `Ui/standing-deadwood-part2` | NOT RUN | NOT RUN | **NOT RUN** (fix applied, `node --check` only) |

Notes:

- **Every head-after result equals its base result.**
  - The failures in `phase1-time-history-ui`, `phase2a-ui` and the economy quote panel already exist on base, so they are outside R2-1.
  - I reproduced them on base twice: once while a head run was using the machine, and once on an idle machine.
- **Intermittency in `phase2b2b-ui`.**
  - In the first head-after run, the 1920×1080 save leg timed out at `Unsaved progress confirm shown`. The 1280×720 legs of the same run passed 29/0.
  - The next head-after run passed 66/0 at both viewports.
  - The step comes after the predicates I changed, and nothing in the product diff touches that confirmation.
  - I record it as an unexplained single occurrence, not as fixed.
- **Not run.**
  - `jay-windstorms-part2-ui` and `Ui/standing-deadwood-part2` are not Edge drivers. They launch Linux `/usr/bin/chromium` with Linux node and `/usr/bin/dotnet`.
  - Chromium is not installed in this WSL, and I added no package.
  - Both received the same seed and guard, checked only by `node --check`. A grep found no Guardrail 7 replaced-text predicate in either.
  - They still need one real run.

### Gates on the repaired tree

| Gate | Result |
|---|---|
| `tests/tutorial-part1-ui/run-tutorial-part1-edge.sh` (Release UI, groups 1–4, both viewports) | **OVERALL: PASS (436 passed, 0 failed)**; 1920x1080 210/0, 1280x720 210/0 (unchanged from the repair head) |
| `bash tests/ui-smoke-multiarea.sh` | **OVERALL: PASS (377 passed, 0 failed)** |
| Release builds (`--no-incremental`): solution, Phase1.Save.Tests, Ui | each 0 warnings, 0 errors |
| Core | **360/360 passed, 0 failed** |
| Save | **99/99 passed, 0 failed**, scratch removed |
| `node --check` on the 12 changed or new `.mjs` files | all pass |
| Non-test files changed | none apart from this handoff |

### Commit authorship (correction)

The R2 re-reviewer observed that commits name a different author from this handoff. What the history records:

- **Author field.**
  - Every commit on this branch from `ebc19010` to `906c2584` has author and committer `DeepSeek V4.1 Flash orchestrator <jermur788@users.noreply.github.com>`.
  - That is the `user.name` configured in the shared local repository the workers commit from. It names the orchestrating identity, not the model that wrote each change.
- **Co-author trailers.**
  - `ebc19010` (specification) and T-01 to T-10 (`551c0d9f`…`066444e3`) carry `Co-Authored-By: Claude Opus 5.5`.
  - T-11 to T-14 (`2464e2d1`, `3090d30b`, `151dea65`, `3c7eb63a`) carry no co-author trailer.
  - The repair commits (`a0ebfb83`…`906c2584`) carry `Co-Authored-By: Claude Opus 5.5`.
- **What git cannot settle.** The Worker row at the top of this file names Codex GPT-6.2 Sol as the implementation writer, resumed at `066444e3`. Git metadata can neither confirm nor refute which model wrote each commit. The facts above are what the history shows.
- **This section and the repair section.** Claude Opus 5.5 wrote both. The R2-1 commits record author `Claude Opus 5.5 <jermur788@users.noreply.github.com>`, set with a per-command `git -c user.name=…` override. The committer stays the configured orchestrator identity. Each R2-1 commit also carries the `Co-Authored-By: Claude Opus 5.5` trailer.
- **No history rewrite.** No commit was amended, rebased or re-authored, and no git config was changed.

### Still open, not run

- One real run of `jay-windstorms-part2-ui` and `Ui/standing-deadwood-part2` on a host with Linux Chromium.
- The single `phase2b2b-ui` 1920×1080 timeout above.
- `tests/ui-smoke.sh`, `build/2d-gate/selftest.sh`, S0a asset identity and Unity were not run.
- Independent re-review and integration.
