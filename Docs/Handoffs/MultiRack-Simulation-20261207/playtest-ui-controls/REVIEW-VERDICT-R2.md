# Playtest UI Controls — Independent Re-review (R2)

**NEEDS CHANGES**

G2 focused re-review of `33a82d9e08592741e212eb2b21b496999dae0491` on `feat/multi-2d-playtest-ui-controls-v1`, against base `132502461a7335a695f4e9de118347adb20bd85b`. This review follows the first verdict at `abc05acd416f7cebcf3ada2c880569cadc74c85f`.

The final review head is the docs-only commit that adds this verdict. Resolve its full SHA with `git log -1 --format=%H origin/review/multi-2d-playtest-ui-controls-v1-r2 -- Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/REVIEW-VERDICT-R2.md`. The commit hashes this file, so the literal review head SHA is reported in the delivery message.

## Findings

Source paths in the findings are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/` unless stated otherwise.

### Blocker 1 — Raw refusal and error codes — FAIL

The named alert, announcement and lock repairs pass. In `api.js:713–722,1339–1354`, the budget, engine, and guard codes are attributes, and the recovery switch returns player-facing text. The live region receives the text content of the blocking alert parts (`api.js:898–903,1218–1237`, `multi.html:96`). The lock path and its callers supply prose, including the refusal under lock and the uncertain budget outcome (`api.js:865–889,1358–1374`). Queue and Spot Clear announcements preserve their outcome details (`commands.js:157–165,199–205`). Habitat Fell and restore keep their codes in state, comparisons, or attributes, and the locked re-read uses prose (`commands.js:554–596,640–692,1128–1133`).

The other named paths now use player-facing text for errors and refusals. Checked the Fell Add result and its budget lock (`panels/fell-draft.js:305–333,375–385`), inspector detail failures (`panels/inspector.js:305–310,394,454`), Skip to Review and History failures (`panels/time-history.js:178–193,235–244,514–552,916–917`), the Work Plan's failed quote and projection (`panels/work-plan.js:197,247–253,292–295`), Save and Load status and slot text (`dialogs/saves.js:73–82,104,159–160,225–230,259–260`), woodland preview and status (`dialogs/woodland.js:300–305,622–625,687–700`), map and cell selection while locked (`main.js:2204–2208`, `modes/interactive.js:124–128`), and Plant and Spot result details (`modes/interactive.js:319–324,365–368`).

**Newly identified blocking defect.** The batch-prune result still exposes raw refusal codes. The display map omits `PruneIntervalTooShort`, and the fallback appends `r.reasonCode` directly to visible text (`panels/work-plan.js:211–220,267–268`). The Core quote catches pruning refusals and returns their code as the exclusion reason (`src/Core/MultiArea/MultiAreaContinuation.Commands.BatchPrune.cs:135–140,169–175`, project-relative). A qualifying tree considered for another pruning lift before the required interval can generate `PruneIntervalTooShort` (`src/Core/Stage4Records.cs:34–41,55–57`). The UI server groups and forwards the code (`src/Ui/MultiApi.Habitat.cs:181–201`). Evaluating the current display expression with that grouped exclusion produced `Left out: 1 PruneIntervalTooShort.` This fallback predates the repair. Remove the raw fallback and supply player-facing exclusion wording.

### Blocker 2 — Work Plan reduction below 15 percent — PASS

The post-allowance guard compares the original percentage against 15 and caps the displayed value at 14.9 if the allowance would cross the threshold (`panels/work-plan.js:158–176`). The Work Plan and Chapter 1 use the same `basalAreaReduction()` (`store.js:786–790`, `tutorial/checks.js:339–350,412–416`). The Work Plan uses a full-width metric that wraps and disables ellipsis (`panels/work-plan.js:292–305`, `multi.css:2353–2354`).

| Exact input to formatter | Observed display |
| --- | --- |
| 14.7 | 14.7 |
| 14.699999999999998 | 14.7 |
| 14.96 | 14.9 |
| 14.99999995 | 14.9 |
| 14.999999999999998 | 14.9 |
| 15.0 | 15.0 |
| Before 100, after 85.00000005 → 14.999999950000003 | 14.9 |

The numeric check evaluated both original source functions from the candidate in Node.

### Blocker 3 — Tutorial Step 11 target and copy — PASS

`compare1` routes the live cue via History (`main.js:1290–1302,1361`). Show me how opens History, then scrolls to the comparison (`tutorial/lessons/01-reading-releasing.js:166–172`, `tutorial/runner.js:361–373`). The copy names Growth & Response and the More → Results path, which matches the navigation and panel (`multi.html:749–765,1164–1177`). The old capture redirect is gone, `showPane` sets the requested pane directly (`panels/work-plan.js:1084–1101`), and the tracked tree has no `paneRedirect` references. The only lesson diff changes `compare1.how` and `compare1.showMe.pane`.

### Drag quick release — PASS

On pointerup after an above-threshold move, the renderer cancels the queued animation frame and applies the pending pan while the press still exists. It then sets click suppression, releases pointer capture, and clears the press (`map/renderer-svg.js:2013–2048,2062–2075`). The map click handler consumes the suppressed click before hit testing (`map/renderer-svg.js:2290–2294`). A Node check of the source handlers with mocked pointer and animation-frame methods confirmed that an 8 px move followed by release before the frame applied one camera change and suppressed the following click. A subsequent 2 px move still allowed a pick.

### Fence — PASS

Compared `13250246..33a82d9e`. All 17 paths match the original allowlist and the four owner extensions for `api.js`, `commands.js`, `map/renderer-svg.js`, and `tutorial/lessons/01-reading-releasing.js`. The lesson change is limited to Step 11. No changed path matched a forbidden area, including Core, 2.5D, other tutorial modules, encyclopedia, Unity assets or settings, project context, or `.p0ref`. Origin main matched the protected anchor `bdeb6a324acaf4129c10fb0846faac8b64974360` at review start. The verdict is the sole addition on the R2 review branch.

## Observed gates

- `/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` using SDK 8.0.134 succeeded with 0 warnings and 0 errors. The pre-existing `.p0ref/SitkaLab.Core.dll` SHA-256 was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` both before and after the build.
- `node build/2d-gate/module-graph.mjs` reported `MODULE-GRAPH PASS`. All 39 modules are reachable from `main.js`, the graph is acyclic, and there is one module script tag.
- `node --test tests/theme/theme.test.mjs` on the mapped Z: drive reported `PASS 27 checks`, with 1 test passed and 0 failed.
- Parsing `multi.html` counted 1 script tag, 0 inline `style` attributes, and 0 inline `on*` attributes. `git diff --check 13250246..33a82d9e` exited successfully with no output.

## Non-blocking observations

- The older floating tutorial suite still expects the Learn cue and opens Learn during Step 11 (`tests/floating-tutorial-ux/drive-floating-tutorial.mjs:441–447`, project-relative). That assertion conflicts with the approved History destination and should be updated in the suite's own scope.
- The save-list failure branch retains an unused `notice` binding after removing the code from the message (`dialogs/saves.js:73–77`).
- **No browser/rendered verification** was performed. The browser matrix, Edge, `selftest.sh`, Core.Tests, Unity, and protected ports were outside this review. The untracked R2 brief was left in place.
