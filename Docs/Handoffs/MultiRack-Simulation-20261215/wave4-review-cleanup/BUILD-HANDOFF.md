# Wave 4 review cleanup and F-01 verification

**Builder result — F-01 blocked on two product behaviors. The owner decisions and F-02 through F-05 passed.** The required 22/22 browser result is unmet. The feature still needs independent review and integration. The repair changes only verification files and this handoff. The player-facing changes and roadmap were already in the first parent.

| Revision | Git object |
| --- | --- |
| Feature branch | `feat/multi-2d-wave4-review-cleanup-20261215` |
| UI and initial test implementation | `0a33c3733af15aaa2c4354020b8af4952975bc69` |
| Original feature with handoff | `bd5fe80cc8727d4336809b0079f73eec541806f3` |
| Approved integration baseline | `6c3d040bc8c81cd3b594422eba4d4c0901bc0a56` |
| Supplied merge of those two parents | `9b3a750aebc8e764ea7af2eafc9116b8263ed289` |
| Tested repair commit | `0b78c9d0690e65879fe46e7e5cfdacd495570167` |

Evidence lives under `CCF/Verification/MultiRack-Wave4Cleanup-20261215/builder/codex/` on the Files volume. `publication.log` records the final documentation commit and remote branch readback. `driver-results.tsv` lists the selected runs, exit codes, PASS and FAIL lines and screenshot counts. `runs.tsv` is the wider investigation history. It includes superseded failures and an interrupted rendering run. Only the complete runs below count. `matrix-audit.log` cross-checks the recorded exits and both viewport labels. `freshness.log` compares the run times to the drivers and their imported test helpers. `checksums.sha256` covers the selected logs, summaries and captures.

## Player-facing changes from the first parent

- **Focus and navigation** — Tab and Shift+Tab cycle trees when the map owns focus. F6 and Shift+F6 move among the map, tutorial dock and visible inspector. Tab wraps inside a pane entered with F6. Collapsed panes and controls inside closed details are skipped. The browser keeps F6 when the app cannot handle it. Controls and keyboard help describe the bindings.
- **Direct execution and field tags** — Approval remains the confirmation. Execute applies an approved plan immediately in guided and Money On play. Step 6 shows timber classes A, B and the four C variants. There is no class D.
- **F-02** — The highlighted Apply Marks & Stage Removals action uses dark spruce text on butter. Both viewports measured 9.73:1 with text rgb(18, 48, 43) on rgb(242, 212, 114), above the 4.5:1 minimum.
- **F-03** — Lessons, help, alerts and encyclopedia wording match direct execution and tree cycling. Deep links use the 12-step Stage 1 sequence.
- **F-04** — Extend reads the latest source and targets when queued updates run. It coalesces synchronous replacements, refreshes stale previews and waits for player action after a refusal.
- **F-05** — The obsolete confirmation modal, state and handlers are gone from the multi-area page. `confirmationOf(view)` still supplies the current session, revisions, plan ID and execution key. The module remains in the graph. The single-area page keeps its own dialog.

## F-01 repair scope and checks

The drivers launch Linux Chromium headlessly, use the current painted introduction and Starting Menu, and run against disposable servers and user data. The real stand uses WebGL2 and ANGLE GL. Chromium ran with its normal sandbox, including both Playwright drivers. The slice driver also exercises deliberately disabled WebGL and a lost graphics context. Restart scenarios reuse only their own save directory. The smoke script uses HTTP and a simulated DOM, so it has no browser viewport. The browser rows below cover both requested sizes.

- The 12-step tutorial drivers wait for current rival reports, candidate lists and plan projections. The first example search has its own reads. The flow driver waits for the example, uses a displayed rank, verifies the checkbox and matches the pending server tree ID. The redesign driver holds a real Year 16 timeline response until Year 17 is visible, then checks the stale response cannot overwrite the view or store.
- The drivers exercise visible controls including the Woodland and Regeneration lenses, Overlays, the rack minimap and Extend. For features gated by Demo 1 they check the boundary, create supported fixtures through the real server, and check the remaining inspector, history, plan and persistence paths. Gated controls remain unavailable to a Demo 1 player. Money Off keeps the server's FinancialLedger disclosure and hides finance in Demo 1. The economy driver matches the Money On slot list refusal (`SaveEconomyRequiresV3`) to the visible warning. Entering a valid slot name leaves Save disabled on the built-in stand. Save v3 success uses an eligible Forest Maker stand.
- Negative cases include stale and foreign fences, deliberate failed reads, empty-rack Extend, partial queues and financial refusals. The checks keep expected refusals separate from unexpected browser errors. The smoke script now creates its server log before polling startup and allows 30 seconds for the three sequential Plant, Shelter and duplicate Spot Clear replies. Both earlier orders must still be removable after the third is refused.
- The graphics units check all four asset species and three variants. Each has one live LOD0 model. Level 1 and 2 lookups must return that same object. The crown must have vertices and its nominal height must map to the requested tree height. Scots pine's nominal 20 m height is separate from the measured mature, dominant and suppressed foliage tips (20.609478, 20.297300 and 20.647964 m, tolerance 0.00001 m). The tests also cover workshop and fallback deadwood, picking, log orientation, dashed Crop and Habitat rings and the removal X.
- Slice D01 retains the under-40 limit for nonempty stand mesh batches. It checks all 1,344 living trees on five racks, a drawn surround with zero simulated trees, zero WebGL errors and at most 77 full-scene calls. The complete scene now includes the surrounding hedgerow banks. The 77-call reference comes from the wide view in the [16 December hedgerow banks Pass 2 handoff](../../MultiRack-Simulation-20261216/view25d-hedgerow-banks-pass2/BUILD-HANDOFF.md). This is a test threshold for the expanded scene. The earlier whole-frame limit of fewer than 40 calls predates the surround and would fail this scene. Both sizes measured 21 stand batches and 65 full-scene calls. Frame timings are diagnostics on a shared host.

## Build and verification

| Gate | Result | Evidence |
| --- | --- | --- |
| SDK and browser | .NET 8.0.133, Node v26.15.0, Chromium 156.0.8078.79 on Linux | `versions.log` |
| Release and Debug builds | PASS, zero warnings and errors | `build-release.log`, `build-debug.log` |
| Module graph | PASS, 46 modules, acyclic, all reachable, one module script | `module-graph.log` |
| JavaScript units | 28 `*.test.mjs` and 40 `test-*.mjs` suites exited 0. Two external comparisons were skipped, detailed below | `unit-summary-final.txt` and `units/` |
| Opening contract | PASS, 145 checks | `intro-contract.log` |
| Focused cleanup units | PASS, six tests covering copy, focus, coalescing, confirmation removal, CSP, contrast styling and stem forms | `units/tests_wave4-cleanup_wave4-cleanup.test.mjs.log` |
| Repaired auxiliary units | PASS, 44 geometry, 9 asset log orientation, 127 management graphics, 18 Extend rings, 17 overlay seam and 9 intro helper checks | `units/` |
| Multi-area smoke | PASS, 385 passed and zero failed | `smoke-verified.log` |
| Wave 4 Stage 1 | PASS, 9 checks per size | `drivers/wave4-verified.log` |
| Focused browser cleanup | PASS, 6 checks per size, including three reopens, source switch, same-task replacements, F6, contrast and one execution on double click | `drivers/focused-verified.log` |
| Git, syntax and reference | PASS, 57 JavaScript files and the smoke script checked, reference unchanged | `scope-final.log`, `syntax.log` |

Smoke F2f confirmed the server refused a stale execution request and left the trees standing. The focused run recorded one intentional HTTP 409 per size when switching Extend to an empty rack. The multi-area page has no inline style attributes and one module script.

The roadmap remains at v1.75 from the original feature. The baseline file is unchanged. The multi-area smoke floor remains 363 passes and zero failures. The module count is unchanged. The reference DLL remains untracked with mode 0444 and SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

The external Cycle 4 directory (`CWB_MATRIX_DIR`, 270 saved payloads) and original Wave 1 Cut corners source directory (`CCF_TUTORIAL_SVG`, 25 SVGs) were unavailable. The compact-frame suite ran 251 checks and Wave 3 ran seven. Both unit tests that read the 2.5D slice driver passed again after the Chromium shutdown change (`unit-guard-rerun.txt`). See `unit-audit.log` for the two omitted comparisons. Neither external comparison is counted as a pass. No browser case depends on those two directories.

## F-01 browser matrix

All 22 legacy drivers ran, with **20 passing at both sizes**. There were 32 invocations and 1,596 PASS lines, with four failing checks across two drivers. These are driver-reported check or group lines, including restarts and repeated coverage. The separate Wave 4 and focused cleanup runs add 18 and 12 passing checks. The final browser runs reported no unexpected page or console errors and no horizontal overflow. Across the 34 invocations including Wave 4 and focused cleanup there are 406 PNG captures.

Each row covers 1920×1080 and 1280×720. The evidence column gives the log stem under `drivers/`. Add `.log` for the log and use the matching directory for captures. `{v}` means one run per viewport. A combined count describes a driver that includes both dimensions in one invocation. It does not imply that every assertion runs twice.

| # | Driver directory | Result | Checks and observed behavior | Evidence |
| --- | --- | --- | --- | --- |
| 1 | `birch-alder-part2-ui` | PASS | 25 per size. Wet-valley site, 609 birch and 465 alder after restart, planted tree and sapling outcomes | `birch-verified` |
| 2 | `crown-ui` | PASS | 66 combined. Legend, 2/5/8 racks, synthetic 1/10 racks, selection, shelter expiry and restart | `crown-verified` |
| 3 | `floating-tutorial-ux` | PASS | 52 per size. Guided and controls paths, floating card and inspector | `floating-verified` |
| 4 | `fullscreen-layout-ui` | PASS | 8 per size and one additional Money On check at 1280×720. Full-window map, 380/320 px panels, rack ruler and real tree pick | `fullscreen-verified` |
| 5 | `inspector-portraits` | PASS | 11 per size. Crop and Habitat states, remount after felling or natural death, layout and errors | `portrait-verified-{v}` |
| 6 | `jay-windstorms-part2-ui` | PASS | 23 per size. Grouped events, bearing, retained windthrow, History and restart | `jay-check` |
| 7 | `map-first-lenses-ui` | PASS | 23 per size. Woodland, Regeneration, Map Key, planting, rack focus, plan and reload | `lenses-verified` |
| 8 | `phase1-save-ui` | PASS | 59 combined. Save, overwrite, cold load, continuation, corruption and backup recovery | `save-check` |
| 9 | `phase1-time-history-ui` | PASS | 63 combined. MA-1 and mixed, partial queue refusals at orders 2 and 3, historical dead trees, live load and refreshed charts | `time-check` |
| 10 | `phase2b2a-economy-ui` | PASS | 28 per size on each of MA-1 and MA-1-MIXED. Quote, floor, executor, approval, settlement and save eligibility | `economy-verified`, `economy-ma1-1920x1080`, `economy-ma1-1280x720` |
| 11 | `phase2b2b-ui` | PASS | 32 per size. Non-default disposition, stale and invalid orders, execution, save v3 and restart | `dispositions-check` |
| 12 | `s0c-parity` | PASS | 8 per cell across MA-1 and MA-1-MIXED at both sizes. Nine HTML/PNG pairs per cell from load through History and work state | `parity-verified-ma-1-{v}`, `parity-verified-ma-1-mixed-{v}` |
| 13 | `scots-pine-part2-ui` | PASS | 30 per size. 692 pine and 652 Sitka, site, asset, growth, price, planting and restart checks | `pine-verified` |
| 14 | `tutorial-flow-fix` | PASS | 36 per size. Intro navigation and replay, one execution across both racks and three separate approvals and executions | `flow-rank` |
| 15 | `tutorial-part1-ui` | FAIL | 292 passed, 2 failed (146 passed, 1 failed per size). Four groups per size including all 12 steps, ruler, Then and Now, wrong woodland, storage and wording. Only R06 write-only warning failed | `tutorial-verified` |
| 16 | `tutorial-stage1-ladder` | PASS | 15 groups per size, 62 and 65 assertions respectively | `ladder-verified` |
| 17 | `ui-redesign` | PASS | 62 per size. Plan edits, direct execution, history race, retries, guided lesson, competition snapshots and deadwood | `redesign-isolated-1920x1080`, `redesign-isolated-1280x720` |
| 18 | `view25d-assets` | PASS | 16 per size. Asset transforms, pick proxies, LOD, year rebuilds, stump and slope checks and four viewport-sized captures | `assets-check-{v}` |
| 19 | `view25d-management-graphics` | FAIL | 46 and 45 passed respectively. Only MG08-02 failed at both sizes. MGC-08 adds a desktop-only combined canopy image check | `mg-verified-{v}` |
| 20 | `view25d-slice` | PASS | 55 per size. Real picks, slope, context loss, draw limits, real assets, workshop stumps, shelters, brash expiry and decomposition | `slice-verified-1920x1080`, `slice-verified-1280x720` |
| 21 | `wave2a-panels` | PASS | 12 per size. Two and five racks, exclusive Overlays, Extend and Results | `wave2a` |
| 22 | `wave3-stage1-tutorial` | PASS | 40 groups per size, 194 and 197 assertions. Includes the ladder checks, so these rows overlap | `wave3-verified` |

## Remaining product findings and timing risk

**MG08-02 — the Soil Moisture switch leaves the old tint on the map.** In the management graphics run, load the stand with supplied moisture (240 and 216 class cells on the two visible racks). Open Overlays, turn Soil Moisture off, close the panel and inspect the map before changing anything else. The switch reports `aria-pressed=false`, `state.moistureHidden` becomes true and the render count advances. The renderer still reports 456 custom cells and one `mg-moisture` mesh. Off should give zero cells and zero meshes. Turning it back on reports the same 456 cells. A separate MG08-02b check forces a new scene with a lens change and verifies zero cells while hidden and all 456 restored in Woodland. It cannot satisfy MG08-02.

Compare `drivers/mg-verified-{v}/08-moisture-off-{v}.png` and `08-moisture-on-{v}.png`. The central map crop changed by 0 of 1,093,500 pixels at 1920×1080 and 0 of 319,500 at 1280×720 (see `moisture-pixels-final.log`). The page filters cells in `src/Ui/multi/main.js` around line 691. Its scene revision inputs around line 885 and the renderer cache key in `map/view25d/adapter.js` around line 844 omit the visibility flag toggled near line 1491. This is consistent with reuse of the previous mesh.

**R06 — Learn can hide the temporary-progress warning after a failed write.** In tutorial Part 1 group 3, reset progress, store malformed tutorial JSON, reload and verify that the Starting Menu still works. Deny only writes to `ccf.multi.tutorial.v1` with a quota error. Choose the Controls lesson, continue to the lenses step, then open Learn. The lesson advances in memory, and the original key remains corrupt. In both runs the browser recorded three rejected writes and four successful reads after the first rejection. The reported storage flag was true and the note was hidden. When reads are also denied, the lesson continues and Learn shows “Progress cannot be kept in this browser right now, so it lasts until you close the page.” The driver keeps the write-only assertion separate.

See `drivers/tutorial-verified/{v}-group3-storage-write-denied-{v}.png` and `{v}-group3-storage-denied-{v}.png`. The comparison in `storage-controls.png` puts write-only denial on the left and both operations denied on the right. The driver also checked the hidden attribute directly. In `src/Ui/multi/tutorial/persistence.js`, failed writes set `storageAvailable` to false at line 102. A successful read sets it back to true at line 83, even for malformed JSON. The time menu reads tutorial progress in `panels/time-history.js` around line 318. The Learn menu uses that flag to hide the note in `tutorial/runner.js` around line 1043.

`baseline-probes.log` compares the relevant product code with the approved integration baseline. Product changes are outside this repair. Both failures need separate product work followed by the same browser checks at both sizes. All three original owner decisions remain in effect. No integration or independent approval is claimed.

**Work Plan timing risk.** A concurrent desktop run before the last driver change recorded an unexpected `/api/multi/competition` HTTP 409 between the approval and execution screenshots (`drivers/redesign-check-1920x1080.log`). Both the console and network checks failed that run. Each return to draft issues multiple writes and reads. The final driver waits for current plan and prune data before changing steps and logs the intervening requests in `draftRestores` in each `summary-{v}.json`. It keeps both error checks. Both final isolated runs recorded HTTP 200 on all 57 requests during Edit plan and all 77 requests during the competitor tick. Only the two deliberate HTTP 409s and two aborted reads appeared in the redesign error logs at each size. These results cover sequential driver launches. They leave the possibility of a race under load open.

## Reproduction

Run the following Bash from `Tools/MultiRackSitkaP1Lab` on Linux. Export `E` as a fresh evidence directory outside Git and `PLAYWRIGHT_MODULE` as the absolute path to the installed Playwright `index.mjs`. If original fixtures are available, export `CWB_MATRIX_DIR` and `CCF_TUTORIAL_SVG`. Keep the lab and its Git status unchanged throughout smoke. Browser invocations run sequentially here to limit memory use. Each invocation records its own status, and a failure makes the whole script return nonzero.

```bash
# Run inside Tools/MultiRackSitkaP1Lab with a fresh external output directory.
set -eu
: "${E:?Set E to a fresh directory outside Git}"
: "${PLAYWRIGHT_MODULE:?Set PLAYWRIGHT_MODULE to the installed Playwright index.mjs}"
export E PLAYWRIGHT_MODULE NODE_OPTIONS=--no-warnings CCF_ANGLE=gl
export DOTNET="$(command -v dotnet)" CHROMIUM="$(command -v chromium)"
export BROWSER="$CHROMIUM" UI_DLL="$PWD/src/Ui/bin/Release/net8.0/sitkap1-ui.dll"
mkdir -p "$E/drivers" "$E/units"
dotnet --version
node --version
chromium --version
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers > "$E/build-release.log"
dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --disable-build-servers > "$E/build-debug.log"
node build/2d-gate/module-graph.mjs > "$E/module-graph.log"
node tests/intro-three-page/check-intro-contract.mjs > "$E/intro-contract.log"
bad=0
while read -r file; do
  rc=0
  MG_UNITS_VERBOSE=1 node "$file" > "$E/units/${file//\//_}.log" 2>&1 || rc=$?
  printf '%s %s\n' "$rc" "$file"
  if ((rc)); then bad=1; fi
done < <(find tests -type f \( -name '*.test.mjs' -o -name 'test-*.mjs' \) | sort)
bash tests/ui-smoke-multiarea.sh "$E/smoke-verified" > "$E/smoke-verified.log" 2>&1 || bad=1
run_driver() {
  local name=$1 file=$2 rc=0 arg
  shift 2
  local dir="$E/drivers/$name"
  local -a argv=()
  mkdir -p "$dir"
  for arg in "$@"; do argv+=("${arg//@OUT@/$dir}"); done
  node "tests/$file.mjs" "${argv[@]}" > "$dir.log" 2>&1 || rc=$?
  printf '%s %s\n' "$rc" "$name"
  if ((rc)); then bad=1; fi
}
sizes=(1920x1080 1280x720)
run_driver birch-verified birch-alder-part2-ui/drive-birch-alder-part2 --shots 1 --out @OUT@
run_driver crown-verified crown-ui/drive-crown-ui --out @OUT@
run_driver floating-verified floating-tutorial-ux/drive-floating-tutorial @OUT@ "${sizes[@]}"
run_driver fullscreen-verified fullscreen-layout-ui/drive-fullscreen-layout --out @OUT@
run_driver jay-check jay-windstorms-part2-ui/drive-chromium @OUT@
run_driver lenses-verified map-first-lenses-ui/drive-map-first-lenses --out @OUT@
run_driver save-check phase1-save-ui/drive --out @OUT@
run_driver time-check phase1-time-history-ui/drive-step2 --out @OUT@
run_driver economy-verified phase2b2a-economy-ui/drive-economy --out @OUT@
run_driver economy-ma1-1920x1080 phase2b2a-economy-ui/drive-economy --experiment ma-1 --width 1920 --height 1080 --out @OUT@
run_driver economy-ma1-1280x720 phase2b2a-economy-ui/drive-economy --experiment ma-1 --width 1280 --height 720 --out @OUT@
run_driver dispositions-check phase2b2b-ui/drive-phase2b2b --out @OUT@
run_driver pine-verified scots-pine-part2-ui/drive-scots-pine-part2 --shots 1 --out @OUT@
run_driver flow-rank tutorial-flow-fix/drive-tutorial-flow @OUT@
run_driver tutorial-verified tutorial-part1-ui/drive-tutorial-part1 --out @OUT@
run_driver ladder-verified tutorial-stage1-ladder/drive-stage1-ladder @OUT@ "${sizes[@]}"
run_driver wave2a wave2a-panels/drive-wave2a @OUT@ "${sizes[@]}"
run_driver wave3-verified wave3-stage1-tutorial/drive-wave3 @OUT@ "${sizes[@]}"
run_driver wave4-verified wave4-stage1-fixes/drive-wave4 @OUT@ "${sizes[@]}"
run_driver focused-verified wave4-cleanup/drive-wave4-cleanup @OUT@ "${sizes[@]}"
for v in "${sizes[@]}"; do
  run_driver portrait-verified-$v inspector-portraits/browser-check "$v" @OUT@
  for exp in ma-1 ma-1-mixed; do
    run_driver parity-verified-$exp-$v s0c-parity/drive-parity --cell "${exp}_$v" --width "${v%x*}" --height "${v#*x}" --out @OUT@
  done
  run_driver redesign-isolated-$v ui-redesign/drive-ui-redesign --viewport "$v" --out @OUT@
  run_driver assets-check-$v view25d-assets/drive-view25d-assets --viewport "$v" --save-screenshots 1 --out @OUT@
  run_driver mg-verified-$v view25d-management-graphics/drive-mg --viewport "$v" --save-screenshots 1 --out @OUT@
  run_driver slice-verified-$v view25d-slice/drive-view25d-slice --viewport "$v" --save-screenshots 1 --out @OUT@
done
stat -c '%a' .p0ref/SitkaLab.Core.dll
sha256sum .p0ref/SitkaLab.Core.dll
git diff --check 6c3d040bc8c81cd3b594422eba4d4c0901bc0a56 HEAD
git diff --name-status 9b3a750aebc8e764ea7af2eafc9116b8263ed289 HEAD -- ../..
exit "$bad"
```

## Exact file list

The repair changes 31 test and verification files and this handoff. The complete feature delta from `6c3d040b` has 61 files. Paths below are repository-relative. `repair-files.tsv` isolates the test and handoff changes since `9b3a750a`.

```text
M  Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md
A  Docs/Handoffs/MultiRack-Simulation-20261215/wave4-review-cleanup/BUILD-HANDOFF.md
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/candidate-cycling.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/dialogs/execute-confirm.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/encyclopedia/links.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/encyclopedia/topics.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/02-next-generation.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/03-timber-habitat.js
M  Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/controls.js
M  Tools/MultiRackSitkaP1Lab/tests/birch-alder-part2-ui/drive-birch-alder-part2.mjs
M  Tools/MultiRackSitkaP1Lab/tests/crop-turntable/turntable.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/crown-ui/drive-crown-ui.mjs
M  Tools/MultiRackSitkaP1Lab/tests/demo1-builder/demo1-builder.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/encyclopedia/encyclopedia.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/extend-treatment/test-extend-preview-rings.mjs
M  Tools/MultiRackSitkaP1Lab/tests/floating-tutorial-ux/drive-floating-tutorial.mjs
M  Tools/MultiRackSitkaP1Lab/tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs
M  Tools/MultiRackSitkaP1Lab/tests/inspect-focus/inspect-focus.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/inspector-portraits/browser-check.mjs
M  Tools/MultiRackSitkaP1Lab/tests/jay-windstorms-part2-ui/drive-chromium.mjs
M  Tools/MultiRackSitkaP1Lab/tests/map-first-lenses-ui/drive-map-first-lenses.mjs
M  Tools/MultiRackSitkaP1Lab/tests/phase1-save-ui/drive.mjs
M  Tools/MultiRackSitkaP1Lab/tests/phase1-time-history-ui/drive-step2.mjs
M  Tools/MultiRackSitkaP1Lab/tests/phase2b2a-economy-ui/drive-economy.mjs
M  Tools/MultiRackSitkaP1Lab/tests/phase2b2b-ui/drive-phase2b2b.mjs
M  Tools/MultiRackSitkaP1Lab/tests/playtest-ch1-ch2-fixes/fixes.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/s0c-parity/drive-parity.mjs
M  Tools/MultiRackSitkaP1Lab/tests/scots-pine-part2-ui/drive-scots-pine-part2.mjs
A  Tools/MultiRackSitkaP1Lab/tests/shared/chromium-boot.mjs
A  Tools/MultiRackSitkaP1Lab/tests/shared/direct-execute.mjs
A  Tools/MultiRackSitkaP1Lab/tests/shared/species-browser.mjs
M  Tools/MultiRackSitkaP1Lab/tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/tutorial-ch3/chapter3.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/tutorial-flow-fix/drive-tutorial-flow.mjs
M  Tools/MultiRackSitkaP1Lab/tests/tutorial-part1-ui/drive-tutorial-part1.mjs
M  Tools/MultiRackSitkaP1Lab/tests/tutorial-stage1-ladder/drive-stage1-ladder.mjs
M  Tools/MultiRackSitkaP1Lab/tests/ui-redesign/drive-ui-redesign.mjs
M  Tools/MultiRackSitkaP1Lab/tests/ui-smoke-multiarea.sh
M  Tools/MultiRackSitkaP1Lab/tests/view25d-assets/drive-view25d-assets.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-assets/test-asset-geometry.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-assets/test-asset-log-orientation.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-mg.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/mg-cdp.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/test-mg-units.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/drive-view25d-slice.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-slice/test-intro-opening-helper.mjs
M  Tools/MultiRackSitkaP1Lab/tests/view25d-tidy/test-overlay-seam.mjs
M  Tools/MultiRackSitkaP1Lab/tests/wave2-stand-inspection/wave2-stand-inspection.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/wave2a-panels/drive-wave2a.mjs
M  Tools/MultiRackSitkaP1Lab/tests/wave3-stage1-tutorial/drive-wave3.mjs
A  Tools/MultiRackSitkaP1Lab/tests/wave4-cleanup/drive-wave4-cleanup.mjs
A  Tools/MultiRackSitkaP1Lab/tests/wave4-cleanup/wave4-cleanup.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/wave4-stage1-fixes/drive-wave4.mjs
M  Tools/MultiRackSitkaP1Lab/tests/wave4-stage1-fixes/wave4.test.mjs
M  Tools/MultiRackSitkaP1Lab/tests/woodland-builder-parity-unlock/unlock-parity.test.mjs
```
