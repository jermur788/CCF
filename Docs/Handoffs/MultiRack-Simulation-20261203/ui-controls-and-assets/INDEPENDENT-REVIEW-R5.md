# Independent review R5 · Habitat-to-Fell recovery and overhead camera

INTEGRATION DECISION: NEEDS CHANGES

- Reviewed remote feature tip `4bf0c20c23afdc412270e05337e5c315e67eb27a` on `feat/multi-2d-ui-controls-and-floor-assets-v1`.
- Repair base `672143f1ccfb50bb464a02f57f48e9ca2f153029`, the tip reviewed in R4.
- Review branch `review/multi-2d-ui-controls-and-floor-assets-v1-r5`, based directly on the feature tip. Integration target `origin/integration/2d-sim`. [R4 report](https://github.com/jermur788/CCF/blob/review/multi-2d-ui-controls-and-floor-assets-v1-r4/Docs/Handoffs/MultiRack-Simulation-20261203/ui-controls-and-assets/INDEPENDENT-REVIEW-R4.md) · [Builder handoff](BUILDER-HANDOFF-R5-REPAIR.md)

## Blocking findings

### R5-1 · A Fell can commit before a 503 and be approved or removed before recovery

The 503 settle path recognizes only a pending Fell with Habitat absent. It sends every other readable state to the failed-Fell branch, which claims the request failed. In the independent host probe, the page's actual Fell returned HTTP 200 with the order pending. Before substituting the 503, a second client approved that order with HTTP 200. The fresh view correctly showed the approved Fell, and the page sent no mark. The alert nevertheless said “Fell order not queued,” asserted the fresh read proved the Fell “was not added,” and attributed the approved order to somebody else. When the second client removed the order with HTTP 200 in a separate run, the page sent `habitat/mark` and it committed. The UI then said “This page made no other change,” despite the successful original Fell request. [commands.js:449](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L449) · [commands.js:481](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L481) · [commands.js:523](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L523)

The inverse attribution error also reproduced. When a second client queued the same tree with a distinct reason before the page request, the page's Fell returned real HTTP 409. With the refusal reply substituted by a 503, the fresh view contained only the second client's pending Fell, but the page displayed “Added to the Fell Plan” and recorded its batch as confirmed. No restore was sent.

Settle the request using evidence that distinguishes a refused Fell from a Fell that committed before a subsequent write. A complete unchanged fence relative to the submitted Fell is one way to establish non-commit when the same woodland is read. An approved Fell should suppress restoration and be reported as approved without unsupported attribution. An intervening revision and an absent order leave the original outcome unconfirmed unless the engine can prove it. Re-run the approval, removal and second-client add sequences and verify that the notice reflects the current Work Plan state, with no compensating mark for all three sequences.

### R5-2 · A Crop designation made between the recovery read and the mark is preserved, but the alert says the tree is unmarked

The independent probe let the page read the plain tree, then sent a real second-client Crop mark using that fence just before forwarding the page's restore. The second client received HTTP 200. The restore received HTTP 409 `PlayerPlanStateStale` and engine truth showed Crop present and Habitat absent. The alert said the tree “is now unmarked” and invited designating it again or adding the Fell, even though the page had refreshed successfully. This message was carried over from R4 and remains reachable with the new recovery read. [commands.js:553](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L553) · [commands.js:580](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L580)

On a stale restore refusal, tell the player the restore did not apply. If the refreshed view establishes the new designation or order, state it explicitly. Otherwise ask for a re-read without asserting the tree is unmarked. Verify the same interleaving keeps the Crop mark and reports it accurately.

### R5-3 · A readable frame without the confirmed tree bypasses the unavailable-state lock

The recovery counts a schema-valid frame as authoritative even when it contains no row for the confirmed tree. `treeStateIn()` records `exists: false`, but the decision uses `living: false` to report the tree as dead and leaves commands unlocked. I injected an otherwise-valid full view with the target row omitted after a known Fell refusal. The actual engine still reported the tree as living. The page sent no mark, reported the tree as “no longer a living tree,” and left commands available. This was an incomplete-response probe. The unmodified host's full view retains every stem, including dead stems. [commands.js:349](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L349) · [commands.js:373](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L373) · [commands.js:411](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L411) · [Full view projection](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.View.cs#L409)

Require the confirmed tree to be present in the authoritative snapshot. Try the matching refusal view if it supplies the row. If neither source supplies the tree state, send no mark, lock, and describe the state as unavailable. Keep the existing no-restore behavior for a row that actually says the tree is dead.

## Disposition of R4 findings

- **R4-1 · Still open for unavailable state and refusal messaging.** The original Crop overwrite is closed in both tested paths. A schema-checked full GET or a matching refusal view supplies the order and designation state, and the same view supplies the only fence carried by the restore. The decision skips Crop, pending or approved Fell, pending or approved Prune, existing Habitat and dead trees. The fresh-view and refusal-view Crop cases send no mark. If a new Crop mark lands after that check, the fence refuses the attempted restore and preserves Crop. R5-2 and R5-3 cover the remaining behavior. [Recovery read and decision](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L345)
- **R4-2 · Still open.** `run()` locks after a mutation 503. `addSequence()` records `unconfirmed.budget` and locks unless the Habitat caller requests settlement. A committed Fell still pending is reported as pending, and an unreadable response locks with an uncertain notice and no restore. In independent probes, a substituted 503 after real unmark commit sent no Fell and locked. A substituted 503 after real restore commit left Habitat present, recorded `restored: null`, and locked with an honest notice. A known stale Fell refusal hidden by a 503 also exercised the intended restore path on an eligible tree. R5-1 shows why the implementation cannot infer that the Fell failed from the order's absence in a later view. [Mutation lock](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js#L869) · [Batch result](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js#L289) · [Restore lock](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L562)
- **R4-3 · Closed.** The 420 ms timer and frame loop converge on the final polar and clear `animating`. They cancel each other and are both cancelled by a new snap or unmount. Mount generation checks rule out callbacks from the old mount. The hover hold remains through the snap and releases on real pointer movement. The independent camera probe suppressed every RAF callback in a visible SwiftShader page at 1280×720. The end states were 89.99° elevation and 40° polar with `animating: false` at samples 444 ms and 441 ms after the respective toggles. The 420 ms delay schedules completion independently of frame cadence. It cannot bound time while the browser is blocked or throttling timers, and the probe did not measure the exact callback time. [Snap completion](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L672) · [Unmount](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js#L1109)

## Regression-test assessment

- **UC-07h/h2** perform a real same-tree Crop write with the fence carried by the outgoing Fell after real unmark. They require second-client HTTP 200, stale Fell refusal, exactly `habitat/unmark → pending/add` from the page among the traced mutation routes, engine Crop present, Habitat absent and no pending Fell. They check the result source, failed reads where applicable, unlocked state and alert wording. The revision delta is logged and the test asserts the successful write and resulting engine truth. [Crop cases](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs#L602)
- **UC-07i/i2** require actual Fell HTTP 200 before the browser substitutes the budget reply. They verify the exact same mutation trace, engine pending Fell and no Habitat, no guard refusal or misleading alert and batch text. UC-07i checks the successful settlement and UC-07i2 checks the lock and unconfirmed batch. These assertions are substantive. Neither case changes the Work Plan between commit and the recovery read, which leaves R5-1 uncovered. [Budget cases](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs#L668)
- **UC-11/11c** wait for a new snap to finish. The delta retains both angle thresholds and all existing selection, target, rings, view-read, reload and hover assertions. UC-11 retains overhead ≥89.9° and return polar within 0.5° of 40°. UC-11c retains the same angles, original hover and held crown at a pixel that hits a different tree overhead, and its release on real pointer movement. Its intermediate sample verifies the hovered tree ID as before. The test allows up to five seconds to observe completion. The separate RAF-suppression probe checks that the completion path operates without RAF. [Camera assertions](../../../../Tools/MultiRackSitkaP1Lab/tests/view25d-management-graphics/drive-ui-controls.mjs#L385)
- The test diff removes no existing assertion. UC-07g’s header comment and console summary still describe the refusal fence. Its ordinary recovery now uses the fresh view when available, while UC-07h2 separately covers the refusal source.

Code inspection found one secondary UI-state difference. Ordinary Fell success clears the reason picker. The 503 settlement marks the batch confirmed after that cleanup point, so a custom reason can remain in the input and be reused for a later Fell. Successful settlement should use the existing completion cleanup once its outcome can be established. [Ordinary cleanup](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/fell-draft.js#L305) · [503 settlement](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/commands.js#L466)

## Independent verification

Commands ran from `Tools/MultiRackSitkaP1Lab` in the review worktree. The pinned .NET SDK was 8.0.133. The browser runner used Node 26.14.0, `DOTNET=/usr/bin/dotnet`, and Chromium 148.0.7778.96 with SwiftShader. The browser commands used `CHROME=/home/jer/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome`, `NODE=/home/jer/.local/share/vite-plus/js_runtime/node/26.14.0/bin/node`, `SKIP_MG_DRIVE=1` and `SKIP_SELECTION=1`. Its counts include the runner's unit and server shutdown checks.

| Command | Observed result |
|---|---|
| `bash build/build-p0-core-ref.sh` | PASS, pinned P0 DLL SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental` | PASS, 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` | PASS, 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 31 modules, all reachable and acyclic |
| `node tests/view25d-management-graphics/test-mg-units.mjs` | PASS, 118 assertions |
| `VIEWPORTS="1920x1080 1280x720" bash tests/view25d-management-graphics/run-mg-linux.sh "$evidence/controls-both"` | **PASS**, 73 passed, 0 failed. 1920x1080 UI controls 34/0. 1280x720 UI controls 34/0 |
| `VIEWPORTS=1920x1080 bash tests/view25d-management-graphics/run-mg-linux.sh "$evidence/controls-1920-run2"` | **PASS**, 39 passed, 0 failed. 1920x1080 UI controls 34/0 |
| `bash "$evidence/run-review-probe.sh" "$evidence/review-probe.mjs"` | Real-host fault injection completed. Reproduced the blocking findings above, confirmed the unmark and mark locks, and observed completion with RAF suppressed. |

| Case | 1920×1080 | 1280×720 | 1920×1080 repeat |
|---|---|---|---|
| UC-07e | PASS | PASS | PASS |
| UC-07f | PASS | PASS | PASS |
| UC-07g | PASS | PASS | PASS |
| UC-07h | PASS | PASS | PASS |
| UC-07h2 | PASS | PASS | PASS |
| UC-07i | PASS | PASS | PASS |
| UC-07i2 | PASS | PASS | PASS |
| UC-11 | PASS · 89.99° / 40° | PASS · 89.99° / 40° | PASS · 89.99° / 40° |
| UC-11c | PASS · 89.99° / 40° | PASS · 89.99° / 40° | PASS · 89.99° / 40° |
| UC-13 | PASS | PASS | PASS |

The browser logs and per-viewport telemetry JSON, screenshots, build logs, and probe script and logs are under `/media/jer/Files/CCF/Verification/CCF-2D-UI-R5-Review-20261204/` (the `$evidence` path above). For UC-11 and UC-11c the values shown are overhead elevation and return polar. UC-13 reported zero failed, 404 or external requests, zero console errors, and zero CSP violations at both viewports and on the repeat.

## Path fence and limitations

The R4-to-R5 diff contains exactly six tracked paths. These are `src/Ui/multi/api.js`, `src/Ui/multi/commands.js`, `src/Ui/multi/panels/fell-draft.js`, `src/Ui/multi/map/view25d/adapter.js` and `tests/view25d-management-graphics/drive-ui-controls.mjs`, all under `Tools/MultiRackSitkaP1Lab`, plus `BUILDER-HANDOFF-R5-REPAIR.md`. The diff has no C# and no paths under lab `src/Core`, lab `src/Ui/*.cs`, `Assets`, `Packages`, `ProjectSettings` or `Docs/Project`. `git diff --check` passed. The checkout was clean at intake. This report is the only tracked file added by the review.

I did not re-run the old adapter or the new UC cases against `672143f1`. The observed R4 failure, the repaired runs and the independent timer probe are sufficient to close the camera finding. The new UC cases exercise real writes and assert engine truth. Neither omitted baseline run blocks approval on its own. The probe substitutes the post-commit 503 response at the browser boundary. It does not force the host to hit its natural size ceiling. The approval, removal, second-client Fell and Crop writes were real API mutations. The mark-budget, mark-race and missing-row probes used a synthetic known pre-commit guard for the original Fell. The missing-row case also altered the returned read. Pending and approved Prune and true dead-tree branches were checked by code inspection. Other mutation flows that retain the old 503 message remain outside this delta and are not an approval blocker for it.

Core.Tests, Corridors.Tests, Phase1.Save.Tests, `build/2d-gate/selftest.sh`, the full solution gate and Unity were skipped as requested. Browser verification was limited to the controls runner and the independent probes. No merge or source/test edit was made.
