# Independent review — Full Custom Woodland Builder Part 2

## INTEGRATION DECISION

Status: **NEEDS CHANGES**<br>
State (D-030): **IMPLEMENTED ON TASK BRANCH · REVIEWED · NEEDS CHANGES**<br>
Integration target: integration/2d-sim. **NOT merged to integration/2d-sim or main.**<br>
Gate and scope: Independent feature acceptance, spec conformance and gate-evidence review.<br>
Specification: specs/multi-2d-custom-woodland-builder-v1, marked IMPLEMENTING at the reviewed SHA. Conformance: **FAIL**.<br>
Reviewed branch: feat/multi-2d-custom-woodland-builder-ui-v3-v1.<br>
Reviewed HEAD: [79e5ff6676fe280f2481b5b8146e894fe40e621f](https://github.com/jermur788/CCF/commit/79e5ff6676fe280f2481b5b8146e894fe40e621f).<br>
Integration base: 523e2e59cc329f661c723946ac05b4e056c3d5f5.<br>
Context and protected main at preflight: bdeb6a324acaf4129c10fb0846faac8b64974360.<br>
Review branch: review/multi-2d-custom-woodland-builder-ui-v3-v1.

## Reviewer provenance

| Stage | Evidence |
| --- | --- |
| Requested | Fresh independent top-level review by GPT-6.2 Sol at medium or high reasoning effort. Allowed fallback GPT-6.1 Sol. |
| Selected | Parent T3 launch record shows Codex pool instance codex_3, gpt-6.2-sol, reasoningEffort medium. |
| Resolved | Active T3 thread and run both report codex_3 and gpt-6.2-sol. Independent resolved-effort telemetry was unreported. |
| Executed | Codex harness runtime identifies gpt-6.2-sol at medium reasoning effort. T3 run executedModel was null at readback. T3 execution-effort telemetry was unreported. |

Reviewer thread ID: mcp:launch:813dcbcb09f0ebf0d584e48327782b6375185a3a1452a7993314ff0f28181c9f.<br>
Run ID: run:thread:mcp%3Alaunch%3A813dcbcb09f0ebf0d584e48327782b6375185a3a1452a7993314ff0f28181c9f:ordinal:1.<br>
Launch thread ID: d1830669-3301-4d95-a4ac-0b6014cc29f7. T3 reports null parentThreadId and relationshipToParent for this reviewer. The feature handoff and commit trailers identify Claude Opus 5.5 in the close-out. This review ran in the separate Codex thread with no delegation.

## Required changes

1. **Flagged item 1 — FR-10 requires flag-gating before merge.** MultiAreaExperiment keeps strict convex validation for non-custom inputs. CanopyLightEvaluator relaxes its own strict convex validation for every caller, and both it and Stage5Promotion change their shared point-in-polygon result. A reflection probe against independently built base and feature assemblies used the same 30 m counter-clockwise rectangle at (x=1e-12 m, z=10 m). Both helpers returned true on the base and false on the feature. At the exact edge and at ordinary interior coordinates the outputs agreed. Stage5Promotion feeds the Phase2Planting batch validator. The frozen anchors show zero drift in their covered cases, while this example establishes a legacy predicate difference. Carry the explicit custom capability through these consumers and preserve their convex behavior for existing callers.
2. **Flagged item 2 — 512 KiB soft lane-filtered target fails. The 4 MiB hard ceiling passes the measured cases.** The authoritative API preview and creation path used a 120 × 120 m five-lane field, 2,083 planted stems/ha, 3,000 living trees and 2,304 moisture cells. I measured raw UTF-8 HTTP response body bytes for every contiguous one-, two- and three-lane selection at Year 0 and Year 1. All 24 lane reads returned HTTP 200. This is the player-facing contract for selections that include the active lane and neighbors. The inherited ForLaneFiltered method scales with the entire stand, which allows these replies to bypass compact serialization toward 512 KiB. Restore the lane-filtered target for the high-count custom case and verify delivery of the same player-visible data.

   | Raw HTTP response | Year 0 max bytes | Year 1 max bytes |
   | --- | ---: | ---: |
   | One lane | 429,598 | 465,288 |
   | Two adjacent lanes | 832,708 | 875,082 |
   | Three adjacent lanes | 1,246,129 | 1,295,744 |
   | Overview | 155,464 | 183,959 |
   | Whole view | 2,663,453 | 2,726,521 |

   Preview was 241,432 bytes, create was 2,663,592 bytes and advance was 2,746,566 bytes. The largest measured reply used 65.5% of 4,194,304 bytes. The probe covered the maximum initial stem count and one advance for one recipe. Later years, other high-count recipes and a synthetic ceiling breach were outside this probe.
3. **The deer selection persists but has no live effect.** The normal builder request with Heavy produced a v3 save whose genesis recipe says Heavy while its Stage 5 backgroundBrowsePressure is 0.2 (float bits 3e4ccccd). FR-5's Heavy mapping is 0.4 (3ecccccd). GenerateCustom never transfers the builder's deer setting into Stage5Options, and the normal session constructor uses the default when no override is supplied. Connect the recipe to the live model and verify the distinct settings through create, advance and restart.
4. **AC-11 / FR-14 horizontal overflow at 1280 × 720.** The targeted run found 1,386 CSS px document scroll width at 1,280 CSS px on first load and restart, and horizontal overflow while the builder was open. A separate early-load DOM probe measured 1,300 px on both the base and feature with the same Chromium setup, and identified the top action row and Reread button extending past the viewport. This is reproducible on the base, so I did not attribute it to the new builder. The explicit zero-scroll acceptance check still fails on this host. Fit the action row and verify the full flow at both sizes.

## Flagged item 3 — G4 scanner accepted

The G4 parser in 609ea94d strips comments before discovering codec declarations. The embedded fixture passed during G4, and G4 passed the real tree. I ran its unchanged Python body on a disposable source copy with only the real DeadwoodLifecycleFeatureBlockCodec registration removed. It refused the missing entry and named the actual codec. This tests a codec beyond the requiredCodecs list. Discovery and registration checks cover all seven declared codecs. The summary prints the five configured requirements and is acceptable as a non-blocking reporting detail. The existing regex is designed for the current declarations and registry shape.

## Save compatibility and Part 1

- Built the base UI and wrote real Version 2 and prior Version 3 slots. Loaded both into a fresh feature server, compared areas, scenes and recipe projections, and compared the slot file hashes before and after load. Both loads passed with identical slot bytes. G4 separately verified the committed 24,703-byte Version 2 golden and frozen Phase1 path.
- Created a chamfered L shape with five clipped lanes, a stream moisture pattern, two ordered paint overrides, Heavy browsing and six species. Advanced one year, saved, restarted and loaded. The lane polygons, area/tree data, moisture cells, scene entries and simulation source matched. Re-saving retained an identical full genesisRecipe block, including the recipe hash. The required deer-setting fix is described above. CWB-P2-04 independently refused a tampered custom payload in the Core suite.
- MIX-05 passed the fixed species-table tie-break. GEN-07 passed the tight-corner one-metre separation with the existing spacing implementation. MOIST-10 passed null-entry validation and defensive copying, and CAP-03 accepted 3,000 and refused 3,001. Two independent Part 1 processes produced byte-identical stdout and the pinned digest.

## Fence and UI review

- The 35-path diff was limited to the simulator, its tests and gate, the feature spec quartet and implementation handoff. The diff was empty for Assets, Packages, ProjectSettings, Core/Phase1, Core/Saves, Ui/wwwroot, Docs/Project and the strategic roadmap. There were zero npm, bundler or dependency manifest changes. The feature diff passed git diff --check.
- Reviewed the JS delta for calculation ownership. It forwards recipe fields and cell IDs and draws server-authored polygons and moisture cells using SVG coordinate transforms, padding and local styling. It adds no forestry evaluation, lane clipping, or moisture classification. The workspace keeps its existing map and side columns. The builder's visible copy checks passed at both sizes, including the explicit checks for [C], [E] and GAMEPLAY CALIBRATION.
- Non-blocking copy maintenance finding: the live map legend duplicates the five moisture labels in renderer-svg.js. Those labels currently agree with Core. FR-11 calls for names from the server, so using the existing server labels would remove the drift path.
- Fetched the authoritative coordination document from GitHub main at task start. The generated reviewer worktree was clean and at the exact feature HEAD. The live feature and review refs both matched the feature SHA before review work. The review branch's next tree adds only this report.

## Independent verification

| Check | Result |
| --- | --- |
| Clean feature builds | Solution, UI, Phase1 Save tests and Part 1 console project: 4/4, each 0 warnings and 0 errors |
| Clean base UI build for save and layout controls | 1/1, 0 warnings and 0 errors |
| Core.Tests | 360/360, 0 failed, including CWB-P2-01–05 |
| G3 frozen manifest | 9/9 exact 64-character SHA-256 values, zero drift. The manifest includes the P0 binary pin. |
| Phase1.Save.Tests | 99/99, 0 failed on the first run |
| Part 1 console | 46/46, 0 failed in each of two processes, digest 86db0555aaf41405995b4213ecb3cbcadd9c0bab8fa36ac58bc37412dce8cbf5 |
| G4 | Committed positive fixture and gate passed. Independent missing-registration negative control refused as expected. |
| Chromium at 1920 × 1080 | Build/create/save 16 passed, 0 failed. Restart/load 4 passed, 0 failed. |
| Chromium at 1280 × 720 | Build/create/save 14 passed, 2 failed. Restart/load 3 passed, 1 failed. All three failures were horizontal overflow checks. |
| Static builder forestry source check | 1 passed, 0 failed, separate from Chromium counts |

### Reproduction and evidence

- WSL Linux. PATH began with ~/.local/share/vite-plus/bin. Linux Node v26.13.1 and pinned .NET SDK 8.0.133. The standalone harness extracted the checked-in G1, G3 and G4 functions and used the external --p0ref-dir at the evidence root. The seed hash was 9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3.
- The first isolated source archive missed linked Unity files. One build attempt failed with two missing linked compile inputs, and two diagnostic Core attempts reported 359/360 due to missing cited files in the archive. The final exact-head runs used all four Git-pinned links. I did not change tracked code, fixtures or expected hashes to get the final result.
- Shared preview returned available=false and no tab ID. I ran Chrome for Testing headless shell 158.0.8127.88 with the checked-in CDP assertions adapted outside the worktree to Linux Node, local profile paths and orderly shutdown. I added two viewport/copy assertions per full run. Short-lived servers used independent fixture copies and save paths, exited on SIGINT, and used none of ports 33767, 43649 or 46593.
- Durable WSL evidence: /home/jer/.ccf-orch/evidence/custom-woodland-part2-sol-20261130/. Key records are diff-stat.txt, remote-before.txt, g1-build-*.log, g2-core-tests-final.log, g2-save-tests.log, g3-anchors.json, g4-negative.log, part1.log, geometry.log, budget.log, save-restart.log, browser.log and layout.log.
- Full selftest, unrelated regression sweeps and Unity were skipped as directed. Post-integration verification is pending a later candidate and an authorized integrator.
