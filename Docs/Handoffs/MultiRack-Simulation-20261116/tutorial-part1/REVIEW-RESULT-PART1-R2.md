# RE-REVIEW RESULT (round 2): Playable Milestone 10, Part 1 (guided tutorial, map distance aids, plain-English live screen)

**Verdict: NEEDS CHANGES (narrow, test-only).** F1, F2, F3 and F4 are each CLOSED. The repair did not introduce a product defect. One new MAJOR finding (R2-1) is in the test estate, not in player behaviour. Three existing Edge drivers that I was asked to run all abort on this candidate. Two of those drivers pass on the base commit. The third has three failures on base. If the owner accepts the U-08 deferral for these drivers, the verdict becomes **APPROVED WITH NOTES**. That is the owner's call, not mine; see section 8.

## 1. Independence statement

The implementer was GPT-6.2 Sol. The repairer was Claude Opus 5.5. I am Claude Sonnet 5.5 in a fresh session. I wrote none of the code or spec in this candidate. I am the same reviewer who wrote `REVIEW-RESULT-PART1.md` (NEEDS CHANGES). I treated every repair claim as a claim and re-ran the evidence myself. Every number below is from a command I ran on this candidate, unless a row says otherwise.

| Item | Value |
|---|---|
| Candidate SHA (`git log -1 --format=%H`) | `906c25846e12c84e665c67a38e60a670de339b45` |
| Reviewed original candidate | `3c7eb63ace737f88db7eda9d4893ddc77e4e4b94` |
| Base | `523e2e59cc329f661c723946ac05b4e056c3d5f5` |
| Repair commits | `a0ebfb83` (F3), `f2694320` (F4), `0f4972bc` (F2), `af6e01d4` (F1), `1a8c84a0` (notes), `906c2584` (handoff) |
| Review branch (local) | `rereview/multi-2d-tutorial-part1-v1` |
| Toolchain | `~/.dotnet/dotnet` 8.0.134; WSL Node v26.13.1 (smoke); Windows Node (Edge drivers, module graph); Windows Edge |
| Pinned Core reference | `SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (matches the expected hash) |

### Departures from the lane setup (stated, not hidden)

- **No Windows-mount run.**
  - The assigned host worktree is a git worktree whose gitdir is `//wsl.localhost/Ubuntu/home/jer/Development/CCF-HP/.git/worktrees/...`.
  - Windows git refused it ("detected dubious ownership"). WSL git said "not a git repository". I changed no git config.
  - I worked in a WSL-native clone: `/home/jer/Development/CCF-HP-Worktrees/CCF-TutorialP1-ReReview-20261130`.
  - A first `git clone` from GitHub died with `early EOF` after 12 minutes. I cloned from the local WSL repo (`git clone --no-checkout --no-hardlinks`), set the clone's own `origin` to GitHub, then ran `git checkout -b rereview/multi-2d-tutorial-part1-v1 906c2584...`. `git log -1 --format=%H` printed the candidate SHA. `git status --short` was empty.
  - So the "two Core failures on the Windows mount" case never arose. There is one Core run, in the WSL-native clone. I did not run Core on the Windows mount.
- **Base worktree.** I made a base worktree at `523e2e59` inside my clone (`.../CCF-TutorialP1-ReReview-BASE-20261130`), with the same pinned P0 reference, to get baselines.
- **Push target.** See section 10. The remote review branch already holds my first review and is not an ancestor of the candidate, so a plain push of this commit is non-fast-forward.

## 2. Commands run and exact outputs (candidate `906c2584`)

| # | Command | Result |
|---|---|---|
| 1 | `dotnet build MultiRackSitkaP1Lab.sln -c Release --no-incremental --nologo` | `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` / `Time Elapsed 00:00:13.11` / exit 0 |
| 2 | `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release --no-incremental --nologo` | `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` / exit 0 |
| 3 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --no-incremental --nologo` | `Build succeeded.` / `0 Warning(s)` / `0 Error(s)` / exit 0 |
| 4 | `dotnet run --project tests/Core.Tests/SitkaP1.Core.Tests.csproj -c Release --no-build` | `360/360 passed, 0 failed`; `FAIL` lines 0; exit 0. The five `TUT-P1 summary` tests pass. |
| 5 | `dotnet run --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release --no-build` (first run) | `99/99 passed, 0 failed` / `scratch removed: True` / exit 0 |
| 6 | `node build/2d-gate/module-graph.mjs` | `MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag` / exit 0 |
| 7 | `git diff --check 523e2e59..HEAD` and `git diff --check 3c7eb63a..HEAD` | no output, exit 0 for both |
| 8 | `dotnet build src/Ui/SitkaP1.Ui.csproj -nologo` (Debug) | exit 0 |
| 9 | `bash tests/ui-smoke-multiarea.sh` run 1 | **`OVERALL: FAIL (270 passed, 1 failed)`**, exit 1. See F4 and R2-2. |
| 10 | same, run 2 (idle machine) | `OVERALL: PASS (377 passed, 0 failed)`, 67 s |
| 11 | same, run 3 (idle machine) | `OVERALL: PASS (377 passed, 0 failed)`, 65 s |
| 12 | `bash tests/tutorial-part1-ui/run-tutorial-part1-edge.sh <evidence>` (groups 1-4, both viewports) | `VIEWPORT 1920x1080: 210 passed, 0 failed` / `VIEWPORT 1280x720: 210 passed, 0 failed` / `OVERALL: PASS (436 passed, 0 failed)`. `FAIL` lines 0. |
| 13 | Save suite, 8 further consecutive runs | 7 of 8 `99/99 passed`; **run 4 `98/99 passed, 1 failed`**. See R2-3. |

Other checks I ran:

| Check | Result |
|---|---|
| Protected paths in `git diff --name-only 523e2e59..HEAD` (Assets/ Packages/ ProjectSettings/ `src/Core/Phase1/` `src/Ui/wwwroot/` Docs/Project/ fixtures/ `Tools/MultiRackSitkaLab/` `build/2d-gate/`, `package.json`) | none. The only `.csproj` in the branch diff is `SitkaP1.Ui.csproj` (the original candidate's embedded-resource entries). No `.cs` and no `.csproj` file changed in the repair (`git diff --name-only 3c7eb63a..HEAD -- '*.cs'` is empty). |
| `wwwroot` tree id at HEAD | `dabdbd7fa07cd01148af14464c45ceea02548378`, equal to `frozen-anchors.json` `wwwrootTreeId` |
| Anchors in my Core stdout | anchor 7 `776a68df048a640c849801e743db3372d9d6d76808828d0e0623222ae35ce22d`; anchor 9 `93e9abda0670cb7a7f56fda91cc1e96e8bc931b330f57d99ec1b588600b9251f` |
| Save code changed by the branch? | `git diff --stat 523e2e59..HEAD -- src/Core/Phase1 tests/Phase1.Save.Tests` is empty |
| Economy, growth, mortality, RNG, save format | no change: the only `.cs` files in the branch are `WoodlandStandSummary.cs`, `MultiApi.Stand.cs`, `MultiApi.View.cs`, `MultiRoutes.cs` and two Core test files, all from the original candidate and none from the repair |
| New package | none |
| Checklist tick | `git diff 3c7eb63a..HEAD --stat -- specs/multi-2d-tutorial-part1-v1/checklists` is empty |
| Debug residue in added repair lines (`console.log`, `debugger`, `TODO`, `.only(`) | none |
| Clone status at the end | `git status --short` empty; HEAD `906c2584...` |

## 3. Close-checks of my findings

I ran an independent runtime probe (not the repair's Edge suite) against **head** and against **base** at 1920x1080, using Windows Edge over CDP. It reads the live DOM, so the numbers below are from rendered pages. Output: `C:\Users\hp\AppData\Local\Temp\rr-probe-out\probe-head-1920.json` and `probe-base-1920.json`. The probe source is `/home/jer/rr-probe/probe.mjs` (outside the repo).

### F1: "Lane A" / "lanes" at 3+ racks. **CLOSED**

I created a 5-rack Forest Maker woodland (`fm-064-sitka-edge-broadleaves-v1`) and scanned every text node and every `title`, `aria-label`, `alt`, `placeholder` and `value` in 20 stages, including closed dialogs and hidden nodes.

| Surface | Base (`523e2e59`) | Head (`906c2584`) |
|---|---|---|
| `#map-subtitle`, Rack 1 | `Lane A · 2 lanes visible · 0.1280 ha` | `Rack 1 · 2 racks visible · 0.1280 ha` |
| `#map-subtitle`, every rack via minimap | `Lane A..E · 2/3/3/3/2 lanes visible` | `Rack 1..5 · 2/3/3/3/2 racks visible` |
| One-rack mode subtitle / mode / toggle | `Lane E · 1 lane` / `1 lane precision` / `1 lane (on)` | `Rack 5 · 1 rack` / `1 rack shown` / `1 rack (on)` |
| Mini-map title | `Woodland (5 lanes)` | `Woodland (5 racks)` |
| Mini-map `aria-label` | `... (5 lanes; showing 2); click or press Enter on a lane to switch` | `... (5 racks; showing 2); click or press Enter on a rack to switch` |
| Mini-map pills | `A B C D E` | `1 2 3 4 5` (match `Rack N` in the subtitles) |
| `#advance-label` | `... (all lanes)` | `... (all racks)` |
| Announce banner | `Started new woodland: Forest maker — 0.64 ha, 5 lanes, ...` | `Started new woodland: Forest Maker · 0.64 ha · 5 racks · Sitka with edge broadleaves · Simulated woodland.` (identical to the header badge) |
| Preset titles in the New Woodland dialog | `(5 lanes)` x2 | `0.64 ha Sitka + edge broadleaves (5 racks)`, `0.64 ha pure Sitka control (5 racks)` |
| Preview disclosure | `... USE ALL LANES ... STAY PER LANE ...` | `... USE ALL RACKS ... STAY PER RACK ...` |
| Load receipt after a real Save then Load | `all 5 lanes restored` | `all 5 racks restored` |
| Whole-DOM scan for `/\blanes?\b/i` | 19 stages, 63,524 rows, **1,458 hits** (806 in rendered nodes) | 20 stages, 66,921 rows, **0 hits** |

Stages scanned on head: New Woodland dialog with the 5-rack preset, after create, after visiting every rack, one-rack mode, the panes tree / navigator / plan / trees / history / details / learn, the explanations `navigator-scope`, `work-plan-gate`, `harvest-floor`, `felling-choices`, the Saved games dialog, the History drawer, the `?` help, the Money dialog on a 5-rack woodland, and the load receipt alert.

**DR-05 check of the keyed display copies.**

- **Server strings are untouched in the API.** On head, `GET api/multi/woodland/options` still returns `"0.64 ha Sitka + edge broadleaves (5 lanes)"` and `"0.64 ha pure Sitka control (5 lanes)"`. `POST api/multi/woodland/preview` still returns the disclosure with `ALL LANES` and `PER LANE`. `POST api/multi/woodland/new` still returns `experimentBadge` `Forest maker — 0.64 ha, 5 lanes, ...`. The area `label` stays `Lane A`; `displayLabel` is `Rack 1`.
- **Preset titles** (`woodland.js:16-19, 27-30, 234`) are keyed by `preset.presetId`, a stable ID. The rack count comes from `preset.recipe.laneCount`. It does not match server prose. This meets DR-05.
- **Preview disclosure** (`woodland.js:22-25, 173`) shows a fixed constant in place of `preview.disclosure` on every Forest Maker preview. It does not match server prose, and it is keyed by the preview path. Every preview and options payload takes the text from `ForestMakerBounds.Disclosure` (`MultiApi.Woodland.cs:101, 132`), so the substitution is correct today. It is acceptable under DR-05 with the drift risk recorded as R2-4.
- **Announcement** (`woodland.js:345`) reuses `hooks.experimentBadgeText()`, which builds the badge from the recipe's `laneCount` and `speciesMix`. It does not read the server badge string.
- The announce and header badge strings are equal on head.

### F2: Money Off dialog. **CLOSED**

Probe on head, with both toggle directions:

| Direction | `#economy-toggle-text` on head |
|---|---|
| Money On to Off | `Turning Money Off opens a fresh Year-0 session of this stand with Economy disabled. This session will have no cash figures: cash, costs and timber income are not recorded. Save v2 slots are available.` |
| Money Off to On | `Money is a launch-time opt-in. Starting with Money On opens a fresh Year-0 session of this stand with the engine's opening cash balance and annual landowner hour allowance.` (unchanged from base) |

- The base Off text read `(financial history reads NOT RECORDED and Save v2 slots are available)`. The raw token is gone.
- **State and API unchanged by the wording.** `economyEnabled` was `false` before the dialog, `false` after Cancel (no `economy/session` request), and `true` after Confirm. The Confirm request was `POST api/multi/economy/session` with body member `"enabled":true`, status 200, identical on base and head. The label moved from `Money: Off` to `Money: On` on both.
- The repair's own mutation log shows its new assertion fails on the old text (section 5).

### F3: `#disclosure` restored. **CLOSED**

- **Source.** `main.js:195-201` on head against `main.js:185-189` at `523e2e59`. The expression is the same except that the "unavailable" lead sentence `'Model read-out unavailable for this view, so the model statements are not shown. Choose Re-read. '` became `READINGS_UNAVAILABLE + ' '` (`'Some readings did not arrive — choose Re-read.'`, `store.js:108`). The `phase2`/`stage4` branch (including the `mad-ma1-mixed-demo-v1` special case), the `legacy` branch, and the four trailing statements (`MultiSyntheticStatement`, `MultiNotComparable`, `MultiSiteUnknown`, `MultiNoTransfer`) are unchanged.
- **Runtime, byte for byte, base against head.**
  - Default 2-area view: `#disclosure` IDENTICAL (309 characters). `#flags` IDENTICAL.
  - 5-rack Forest Maker woodland: `#disclosure` IDENTICAL.
- **Nothing else lost from this line.** The one difference I found is the notice line: `... · Site unknown · Modelled light · not calibrated PAR` became `... · Site unknown`. That is the deliberate Guardrail 7 removal of "not calibrated PAR". It is recorded in the handoff audit table (handoff line 129) and it matches the forbidden list. It is not part of F3.
- The unavailable branch is exercised by the smoke assertions F2b and F2c, which pass (377/0 in runs 2 and 3). I did not force that branch in a browser.

### F4: smoke suite. **CLOSED** (reservation recorded in R2-2)

- **Root cause confirmed.** The smoke DOM stand-in defines `setAttribute` (`tests/ui-smoke-multiarea.sh:1310`) and `removeAttribute` (`:1313`). `grep -c toggleAttribute tests/ui-smoke-multiarea.sh` prints `0`. No `toggleAttribute` call remains in `src/Ui/multi`. `runner.js:76` defines `setFlagAttribute`, used at `:379` (`data-news`) and `:488` (`data-tutorial-simplify`). Presence semantics equal `toggleAttribute(name, force)`, and the CSS reads these as attribute-presence selectors (`multi.css:995, 1020-1023`).
- **Reproduced.** `377 passed, 0 failed` in two consecutive runs on an idle machine (67 s and 65 s). A third run on a busy machine gave `270 passed, 1 failed`; see R2-2. That one was my own doing.
- **Nothing deleted, skipped or loosened.**
  - `git diff --numstat 3c7eb63a..HEAD -- tests`: `ui-smoke-multiarea.sh` 3 added / 3 removed, `drive-map-first-lenses.mjs` 1 / 1, `drive-tutorial-part1.mjs` 87 / 1.
  - The three smoke edits keep the same element and the same strength. `:1648` and `:1651` replaced `includes('unavailable')` with the full sentence `'Some readings did not arrive — choose Re-read.'`, which is stricter. `:2268` replaced `includes('RECORDED')` with `includes('Recorded at the time')`.
  - The line that checks `'Not recorded'` is still there.

## 4. Check that the repair did not introduce new problems

- **Gates.** Release builds, Core, Save, module graph, `git diff --check`, Debug UI build and the targeted Edge suite all pass. See section 2.
- **Original 400 Edge checks still pass.** Per viewport the groups report 25 / 17 / 96 / 72 (group 4 was 54 before the repair, +18). 210 per viewport; 16 server checks; 436 total. Zero `FAIL` lines.
- **New Edge assertions bite on the old behaviour.** I read the repair's mutation logs (section 5).
- **Spec change at `spec.md:296`.** See R2-6.
- **File boundary.** See R2-7.
- **Provenance.** See R2-9.
- **No protected path, no economy/growth/mortality/RNG/save-format change, no new package, no checklist tick.** See section 2.
- **Driver regression found.** See R2-1. It comes from the original candidate, not from the repair, but the repair declined to run these drivers and wrote "possibly affected" in its handoff.

## 5. Evidence that the repair's new assertions fail against the old behaviour

I did not re-do the mutation. I read the logs the repair cites:

- `%LOCALAPPDATA%\Temp\ccf-tutorial-part1-repair-mutation-old-product\run.log`: `OVERALL: FAIL (50 passed, 12 failed)`. The failing checks include `R19 New Woodland preset titles say racks` (shows the `(5 lanes)` titles), `R19 new-woodland announcement says racks` (shows `... 5 lanes ...`), `R19 5-rack map subtitle names Rack 1` (shows `Lane A · 2 racks visible`), `R19 mini-map title, label and pills use racks` (shows `Woodland (5 lanes)` and pills `A B C D`), and the starter's `2 lanes` announcement. One driver error `timed out waiting for Rack 3 subtitle` follows.
- `...-mutation-old-commands\run.log`: `OVERALL: FAIL (72 passed, 2 failed)`, both on `NOT RECORDED` in the Money Off dialog.
- My own runtime probe independently reproduces the same old text on the base commit (section 3), so the old behaviour is real.
- No reverted file and no debug code remains. `git status` is empty and the added-lines grep is clean. The mutation logs live in a Windows temp directory, not in the repo (R2-10).

## 6. The drivers the repair did not run

All three use the Debug UI build. Where a runner defaults to a different SDK I set `DOTNET=/home/jer/.dotnet/dotnet` (8.0.134); `run-economy-edge.sh` defaults to `~/.dotnet-8.0.133/dotnet`.

| Driver | Base `523e2e59` | Head `906c2584` | Head, with the opening modal pre-dismissed (copy outside the repo) |
|---|---|---|---|
| `tests/map-first-lenses-ui/run-map-first-lenses-edge.sh` | `OVERALL: PASS (56 passed, 0 failed)`, 0 FATAL | `OVERALL: FAIL (12 passed, 0 failed)`; `FATAL timed out waiting for Full legend expanded`; the load phase then fails `ENOENT ... vp1920-expected.json` | `OVERALL: FAIL (44 passed, 0 failed)`; `FATAL timed out waiting for Blocking WorkPlanOpen refusal ranks above Attention Required with grouped alert expand button` |
| `tests/phase2b2a-economy-ui/run-economy-edge.sh` | `OVERALL: FAIL (71 passed, 3 failed)`; the 3 failures are all `Quote panel verified (...) hasDisclaimer:false` (pre-existing, 0 FATAL) | `OVERALL: FAIL (21 passed, 0 failed)`; `FATAL timed out waiting for Advance to Year 1 while Off` | `OVERALL: FAIL (21 passed, 0 failed)`; `FATAL timed out waiting for Year 0 detail loaded while Off` |
| `tests/phase2b2b-ui/run-phase2b2b-edge.sh` | `OVERALL: PASS (66 passed, 0 failed)`, 0 FATAL | `OVERALL: FAIL (10 passed, 0 failed)`; `FATAL timed out waiting for Advance to Year 1 while Off` | `OVERALL: FAIL (10 passed, 0 failed)`; `FATAL timed out waiting for Year 0 detail (Off)` |

Cause of the first abort (proved, probe 2, `probe2-head-1920.json`):

- On a fresh browser profile at head, `#tutorial-opening` is open (`openingOpen: true`).
- A real mouse click on `#advance` leaves the year at `0`. `elementFromPoint` at the button returns `tutorial-opening`.
- After dismissing through the product's own `[data-tutorial-opening="none"]` button, the same click reaches Year `1`.
- On base there is no modal and the click advances the year.

The modal is by design (TUT-P1-R08). The existing drivers never dismiss it.

Cause of the second abort (source evidence, not tested by changing the product):

- `drive-economy.mjs:247` and `drive-phase2b2b.mjs:226` wait for `history-detail-pane` to contain `'Not Recorded in 2D History'`. That heading is at `time-history.js:590` on base and absent on head, where the detail pane now has a `[data-history-section="not-recorded"]` card.
- `drive-map-first-lenses.mjs:580` waits for the blocking alert text to include `'WorkPlanOpen'`. Head's alert reads `Could not skip to review / The Work Plan is still open. ...` (`reviewStopText`, `store.js:112`). The code string is no longer shown in the alert text.
- Those drivers also still assert `FinancialLedger` plus `NOT RECORDED` at `drive-economy.mjs:253` and `drive-phase2b2b.mjs:232`. I did not reach those lines.

I did not go further than the second abort in each driver, so more failures may follow. The "pre-dismissed" copies live in `/home/jer/rr-patched` (outside the repo). They differ from the repo drivers only by one `Page.addScriptToEvaluateOnNewDocument` call that sets `ccf.multi.tutorial.v1` to `{schemaVersion:1,opening:'none',activeLessonId:null,lessons:{},simplifyOverride:false}` before navigation.

The repair edited one line of `drive-map-first-lenses.mjs` (`:512`, `'1 lane'` to `'1 rack'`). As the driver ships, it aborts before that line, so the edit could not have been checked by running it. That is the same failure mode as F4. In my pre-dismissed copy the line was reached and its check passed at both viewports (`MLUI-03 1-lane precision toggle (M) isolates MA-C and syncs mini-map ({"rangeFrame":"MA-C","modeText":"1 rack shown","pressed":"true"})`), so the edit itself is right.

## 7. Findings

Severity scale: BLOCKING = unsafe to integrate or breaks a frozen guarantee; MAJOR = violates a stated requirement or leaves a test the candidate made false; MINOR = real deviation with small impact; NOTE = observation.

**There are no BLOCKING findings.**

### R2-1. MAJOR. Three existing Edge drivers abort on this candidate (two pass on base).
- **Where.** `tests/map-first-lenses-ui/drive-map-first-lenses.mjs:256-257` (first abort) and `:580` (second); `tests/phase2b2a-economy-ui/drive-economy.mjs:242-243` and `:247`; `tests/phase2b2b-ui/drive-phase2b2b.mjs:226`. Product cause: the opening dialog (`tutorial-opening`) and the replaced strings at `panels/time-history.js:590` and `:128`.
- **Evidence.** Section 6 table: base 56/0 and 66/0, head 12/0 and 10/0 with `FATAL`; the economy driver has 3 pre-existing failures on base and aborts on head. Probe 2 proves the modal blocks the click.
- **Why MAJOR.** TUT-P1-R23 says existing tests that assert exact replaced live text are updated, same element and exactness. Two drivers assert text that this candidate replaced, and the third asserts a code string the alert no longer shows. U-08 allowed these drivers to go unrun and listed them for the integrator, which is why this is not BLOCKING. It is still a red existing suite with a known cause, which is the F4 pattern. About ten other drivers also open `/multi` (section 9), so the modal effect is probably wider.
- **Smallest fix.** Test-only. In each driver, seed `localStorage` before load (the repair's own group 4 shows the key) or click `[data-tutorial-opening="none"]`. Update the three predicates: the `Not Recorded in 2D History` heading to the new card selector or text, and the `WorkPlanOpen` text check to the new plain sentence (or check the refusal code through a data attribute). Re-run each until it matches base (56/0, 66/0, and economy back to its 71/3 baseline). Decide separately whether to sweep the other drivers.

### R2-2. MINOR. The smoke suite aborts silently after a 15 s HTTP timeout in the Python witness, so a slow save drops about 106 checks.
- **Where.** `tests/ui-smoke-multiarea.sh`, workflow witness `urlopen(req, timeout=15)` at the call `send('api/multi/save', body={... 'slot': 'e2e' ...})`.
- **Evidence.** Run 1 gave `OVERALL: FAIL (270 passed, 1 failed)`. The only failure was `FAIL W999 the HTTP workflow witness completed without stderr` with `TimeoutError: timed out` from `api/multi/save`; the check ran after W155. The remaining W checks never ran (270 against 377). Run 1 overlapped my own base-worktree checkout and `dotnet build`. Runs 2 and 3, on an idle machine, were 377/0.
- **Assessment.** I attribute run 1 to machine load I caused. I cannot rule out a slow save on a loaded machine. The repair did not touch this code.
- **Smallest fix.** Optional. Raise the timeout or report skipped checks as failures. Not required for this change.

### R2-3. MINOR. Save test NB1c is intermittently flaky. It is unrelated to this branch.
- **Where.** `tests/Phase1.Save.Tests/Program.cs:679-710`.
- **Evidence.** I reproduced it once in 8 consecutive runs (run 4): `FAIL NB1c: a generation read and written inside the slot scope is unique per save — the second save carries the next generation after the first: expected 1, got 3`, `98/99 passed, 1 failed`. The other 7 runs were `99/99`. The first run in section 2 was also `99/99`. This is very likely the coordinator's 98/99 case.
- **Assessment.** The test starts two threads, each taking the slot lock, and the diff of `src/Core/Phase1` and `tests/Phase1.Save.Tests` against base is empty, so this branch cannot have caused it. I did not investigate the mechanism; the "expected 1, got 3" delta suggests a third generation write from a prior test's still-running threads (`NB1b` starts two threads and polls for up to 4 s), but that is a guess.
- **Smallest fix.** Out of scope for this change. Record as a known flaky test.

### R2-4. MINOR. The rack-wording preview disclosure is a hard-coded copy of a C# constant, with no test that ties it to the server text.
- **Where.** `src/Ui/multi/dialogs/woodland.js:22-25` and `:173`.
- **Evidence.** The constant is the server string with "LANES" and "PER LANE" reworded. `renderPreviewBox` now ignores `preview.disclosure` entirely. If `ForestMakerBounds.Disclosure` (`ForestMakerRecipe.cs:47`) is edited, the dialog silently keeps the old text.
- **DR-05.** Not a violation: it does not match server prose, and the API string is intact (section 3).
- **Smallest fix.** One Edge assertion that compares the dialog text to the server `preview.disclosure` with the two word swaps applied.

### R2-5. NOTE. The New Woodland preview shows a literal `null` between "Simulated woodland" and "ID:". This is pre-existing.
- **Where.** `woodland.js:162-173`. `box.replaceChildren(a, b, cond ? el(...) : null, ...)` turns a `null` argument into the text `"null"` when `siteLabel` is absent. Present on base and on head in my probe (`...Simulated woodlandnullID: mad-fm-064...`).
- **Fix.** Filter out falsy children. Not caused by this change.

### R2-6. NOTE. The `spec.md:296` change is minimal and honestly recorded.
- The persisted shape now lists `activeLessonId: null|<lessonId>`, with a dated sub-bullet "Accepted addition (review F9, repair 2026-11-30)".
- It matches the code: `persistence.js:16` (default `null`), `:40` (accepts undefined, null, or string; anything else makes the object corrupt), `:59` (absent becomes `null`). `persistence.js` was not changed by the repair.
- It widens the R06 shape by one optional field, with the validation rule and the effect stated. It does not change the key, the schema version, completion semantics or the corrupt-storage rule.
- "Accepted" means accepted in the repair brief. The owner or integrator should confirm. No other spec text changed.

### R2-7. NOTE. The file-boundary deviation is recorded, and the plan §8 update is not assigned.
- `minimap.js` and `saves.js` are outside plan §8. The handoff records this (handoff line 230, and its F1 audit row at line 140). It says the repair brief named both files.
- The handoff does not say that updating plan §8 is left to the integrator. I read the plan §8 update as an integrator task and I accept the deviation as a note.

### R2-8. NOTE. Residuals I accept as notes.
- F5: the multi-rack ruler still draws no north labels. The repair's Edge group 2 logs `{"xTicks":7,"xLabels":[],"zLabels":["0 m",...,"80 m"]}` (I saw it in my run). The handoff states R15 "stays half-met in the multi-lane view". This is honest.
- R13: Tab order with and without the spotlight is still unverified.

### R2-9. NOTE. The git author name does not match the handoff.
All six repair commits carry the author name `DeepSeek V4.1 Flash orchestrator`. The handoff names Claude Opus 5.5 as the single repair writer. I cannot tell which is correct. Local git `user.name` may differ from the actual writer. The integrator should reconcile the record.

### R2-10. NOTE. Some cited evidence is not in the repository.
The repair's Edge and mutation logs are under `%LOCALAPPDATA%\Temp\ccf-tutorial-part1-repair-*` on one machine. That is consistent with the project's "evidence stays outside the repo" rule. I read them locally.

## 8. Dispositions and verdict

| Finding | Disposition |
|---|---|
| F1 "Lane A" / "lanes" at 3+ racks | **CLOSED** |
| F2 Money Off dialog | **CLOSED** |
| F3 `#disclosure` | **CLOSED** |
| F4 smoke suite | **CLOSED** |

Every BLOCKING and MAJOR finding: no BLOCKING; MAJOR R2-1 only.

**Verdict: NEEDS CHANGES.** F1 to F4 are closed and the repair introduced no product regression. R2-1 is a MAJOR test-estate regression that I rate by the same standard I used for F4 in the first review: R23 requires tests that assert replaced text to be updated. The fix is small and test-only, but I cannot approve while three existing drivers abort and the edited line in one of them has never run. If the owner or integrator formally accepts the U-08 deferral for these three drivers (with a named owner for the repair), I would change the verdict to **APPROVED WITH NOTES**; the product behaviour needs no further change from my side.

## 9. What I did not verify

- **Windows-mount run.** Not done; git cannot open the host worktree. The "two Core failures on the Windows mount" case was never observed.
- **R13 Tab order** with and without the spotlight.
- **Other existing Edge drivers.** NOT TESTED, because I was asked for three: `phase2a-ui/drive-phase2a.mjs`, `phase1-save-ui/drive.mjs`, `phase1-time-history-ui/drive-step2.mjs`, `birch-alder-part2-ui`, `scots-pine-part2-ui`, `jay-windstorms-part2-ui`, `Ui/standing-deadwood-part2/drive-chromium.mjs`, `s0c-parity/drive-parity.mjs`. Each navigates to `/multi` and none handles the opening dialog, so they likely have the same first failure. `tests/ui-smoke.sh`, `build/2d-gate/selftest.sh`, S0a asset identity and Unity were not run.
- **Beyond the second abort** in the three drivers (section 6), so further failures are possible.
- **My own runtime probe ran at 1920x1080 only.** The repair's Edge suite ran at both viewports.
- **The `unavailable` branch of `#disclosure`** was exercised only through the smoke assertions F2b and F2c, not in a browser.
- **Other presets and custom previews** (Scots pine, wet valley, Custom rectangle) were not opened in my probe. Group 4 of the repair's suite scans the custom preview and passes.
- **Screen readers, a broader visual sweep, owner playtest** and anything not listed above.

## 10. Delivery note

The remote branch `refs/heads/review/multi-2d-tutorial-part1-v1` already holds my first review (`60277412`). `60277412` is not an ancestor of the candidate `906c2584`, so a commit built on the candidate cannot fast-forward that ref. A non-fast-forward push was refused by design (no force-push, no merge, no rebase). I attempted the push to the requested ref first. The outcome is in the final message of this task.
