# B11 playtest fixes: independent review

- **Commit reviewed:** `aee7c5e5e672c65201aacf4693f2e002ccdf0085` (`origin/fix/multi-2d-b11-playtest-fixes-20261218`)
- **Base:** `c1644af1fa058caaa3bd10611155dd40a9be7514` (`origin/stage/ccf-unified-windows-b11-20261218`)
- **Diff reviewed:** `c1644af1..aee7c5e5` in full (7 commits, 26 files, +541/−64), together with `BUILD-HANDOFF.md` and `routing-ledger.jsonl`
- **Reviewer role:** independent review only. No change was made to the work under review. This file is the only change on top of `aee7c5e5`.
- **Environment:** Linux, .NET SDK 8.0.134, Node 22.22.1, Chromium (system package), `CCF_ANGLE=gl`, short `TMPDIR`. Builds used the pinned P0 seed through an MSBuild targets file kept outside the repository. Its SHA-256 matched `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.
- **Base comparison:** the base lab was exported with `git archive c1644af1` (plus the two `Assets/ForestPrototype` source files the Core project links), built the same way, and given a copy of the new test folder from `aee7c5e5`.

## Verdict summary

No blocking findings. All seven owner goals are met in the web/server line or, for the two Unity-only parts, documented concretely and accurately, as the brief allows. The new tests fail on the base and pass on the candidate, so they genuinely guard the fixes. No files outside the fence changed.

## Commands run and results

All lab commands ran from `Tools/MultiRackSitkaP1Lab` unless marked "base".

| # | Command | Result |
|---|---|---|
| 1 | `git fetch origin`; `git checkout -b review/multi-2d-b11-playtest-fixes-20261218 aee7c5e5…`; `git rev-parse HEAD` | HEAD = `aee7c5e5e672c65201aacf4693f2e002ccdf0085` |
| 2 | `sha256sum` of the pinned P0 seed | `9a99f781…34b3`, matches the pin |
| 3 | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release -p:CustomAfterMicrosoftCommonTargets=<external targets>` (candidate) | 0 warnings, 0 errors |
| 4 | Same build (base) | 0 errors |
| 5 | `node build/2d-gate/module-graph.mjs` | PASS: 48 modules, acyclic, all reachable, 1 module script tag |
| 6 | `node --test tests/b11-playtest-fixes-20261218/*.test.mjs` (candidate) | 9/9 pass. Starter example MA-A-0099 26.2 cm vs max 24.8 cm; 94 Working Mixed Forest proposals checked |
| 7 | Same 9 tests (base) | **0/9 pass, 9 fail.** Starter example is MA-A-0118. Mixed forest proposals include MA-A-0019 and MA-A-0176. No `stumps` in the snapshot. Tab, Extend, Stage 3 check and title assertions all fail |
| 8 | `node tests/candidate-cycling/candidate-cycling.test.mjs` | 81/81 |
| 9 | `node tests/b11-playtest-fixes-20261218/drive.mjs` (candidate, Chromium 1280×720) | 7/7 checkpoints PASS in 34 s: single opening title with walk controls clear of it; starter example on screen; Tab/Tab/Shift+Tab at Year 4 (MA-A-0002 → MA-A-0021 → back); Extend after manual Rack 1 cuts at Year 8; Stage 4 locked at Years 8 and 11 and started at 12; Tab at Year 12 (Stage 4); Extend at Year 12 |
| 10 | Same driver (base) | Fails at the first checkpoint (`#opening-veil` has no `label`) |
| 11 | Reviewer-made soft-assert variant of the driver (base only; outside the repository) so later checkpoints run | Title: fail. Example: fail (`Good first example · R1-118`). Tab with zero candidates at Year 4: fail (no selection). Stage 3 headline: fail (`Review thinning in History.`). Extend at Year 8: fail (`#extend-tab` never usable). Stage 4 menu button: **unlocked at Year 8 and Year 11**. Tab at Year 12 in Stage 4: fail (same tree twice, `MA-A-0002`). Every guarded behaviour reproduces the owner's report on the base |
| 12 | `node tests/wave3-stage1-tutorial/wave3.test.mjs` (candidate / base) | Candidate 6 pass, 1 fail, 1 skip. Base 5 pass, 2 fail, 1 skip. The shared failure is "12 cards" (B11 has 13). Matches the handoff |
| 13 | `node tests/wave4-stage1-fixes/wave4.test.mjs` (candidate / base) | Both 7 pass, 3 fail: items 2/3, 5 and 6. Same failures on both. Matches the handoff |
| 14 | `dotnet run -c Release --project tests/UnityBridge.Tests` (pinned seed) | `PASS 809 checks` |
| 15 | `node tests/playtest-fixes-20261217/playtest-fixes.test.mjs` | 25/25 |
| 16 | `node tests/extend-treatment/extend-treatment-api.mjs` | 89/89 |
| 17 | `node tests/intro-scen1-order/drive-intro-scen1-order.mjs <shots> 1280 walk` (Playwright, Chromium) | `ALL PASS: 31 checks`. The captured `intro-walk-opening` frame shows one staggered title, "Opening the woodland in 3D…", an indeterminate bar, and the walk dialog bottom-right clear of the type |
| 18 | Reviewer script on the real Working Mixed Forest preset (API only) | Experiment `mad-fm-working-mixed-forest-v1`. 94 proposals at Year 0; 88 at Year 8; zero with a ≥10 % thicker neighbour within 3 m at either year; map flags equal the candidates list. MA-A-0019's 26.6 cm neighbour is 1.75 m away, and MA-A-0176's 31.2 cm neighbour is 2.64 m away. Quick-Mark preview returns 409 (not offered on this preset) |
| 19 | Reviewer script: preset → save → replace woodland → load → candidates | Save 200, load 200, experiment ID kept, 94 proposals before and after, identical lists, MA-A-0019/0176 still excluded |
| 20 | `git diff --name-only c1644af1..aee7c5e5` filtered against the fence | Nothing outside `Tools/MultiRackSitkaP1Lab/**` and the handoff folder. Nothing under `src/Core/**`, `.p0ref`, `Assets/**`, `ProjectSettings/**`, `Packages/**`, Unity YAML or `.meta` |
| 21 | `git diff --check c1644af1..aee7c5e5` | Clean |
| 22 | Grep of added lines and commit messages for host paths, personal names and email addresses | None in files or messages (see note N1 on commit author metadata) |
| 23 | `git show 3daea920:<paths>` for the Unity facts in the handoff | All confirmed (see items 1 and 4) |

## Per-item verdicts

### 1. 3D loading wording and one title screen: **PASS (web) / documented (Unity)**

- `walk.js:137-139,151,246` uses "Opening the woodland in 3D…" for the introductory walk, both before and during the request. Regular walks keep "Opening Rack N". `main.js:1928` uses woodland wording on the veil.
- The duplicate static heading was removed from `multi.html` (lines 1816-1823 at base). `intro/intro.js:126-142` clones the prepared page-0 title into the veil, with unique IDs for the status label and progress bar and an indeterminate bar. `initIntro()` runs unconditionally at boot (`main.js:4548`), so the veil markup always exists before `showOpeningVeil()`.
- `intro.css:102-109` moves the walk dialog to the bottom-right while the veil is up and hides its duplicate title.
- Verified in Chromium (commands 9 and 17, including the screenshot) and shown failing on the base (commands 7, 10 and 11).
- Unity: checked at `3daea920` (whose files differ from this server branch). `CcfOpeningTitle.png` is 2560×1440 and reads "Loading the woodland…" under the older left-aligned stacked title. Its GUID `8dee8013…01ac` is `splashScreenBackgroundSourceLandscape` in `ProjectSettings.asset:807`. `StandaloneSessionMenu.Walk.cs` `BuildOpeningScreen` hardcodes the track at (438, 1155) and 580×16 (lines 67-70). `PlayOpeningScreen` is at line 133. The documented replacement is concrete and accurate.

### 2. Stage 1 "Good first example": **PASS**

`tutorial/runner.js:758` requires the focal tree to be at least 5 % thicker than **every** living stem in the 8 m competition report, not only the top five. On the real starter this moves the example from MA-A-0118 (base) to MA-A-0099, at 26.2 cm against a 24.8 cm maximum. The test checks this against independently computed neighbours across both racks. Allowing a shorter Dominant or CoDominant rival (`runner.js:764`) is needed once the focal tree is the largest. The tag text and Stage 1 note match it.

### 3. Scenario 2 proposals beside much larger neighbours: **PASS**

- `MultiApi.Habitat.cs:147-162` (`DisplayCandidates`, called at line 135) removes Crop proposals that have a living neighbour at least 10 % thicker within 3 m, across species and racks. It is applied to both the candidates route and the view's tree flags (`MultiApi.View.cs:373`), which agree (commands 6 and 18). The filter applies only to `mad-fm-working-mixed-forest-v1`. It still holds after 8 years and after save/load (commands 18 and 19). Core is untouched, and Quick-Mark is not offered on this preset.
- **Prior-attempt finding:** accurate. `62d5b05e` (pocket cap, Crop Tree clearance zones) and `92868d35` (5.5 m floor, queued-stem exclusion, 7 m coverage fallback that ranks by quality and vigour before DBH) are both in the base. Neither compares a candidate with larger non-candidate neighbours. The answer is "earlier work touched candidate spacing but never screened this case", which is concrete and correct.
- The thresholds are gameplay calibration. See note N3.

### 4. Year-4 stumps in the 3D walk: **PASS (data) / documented (Unity)**

- `MultiApi.UnityBridge.cs:190,242-258` adds an optional `stumps` array after `plantedSaplings`. It holds only Core `FelledStump` records in the selected rack and its buffer. `Death` is always set for that life state (`Stage4Models.cs:123-125`), so `Death!` is safe. The `trees` array is unchanged. The bridge tests check the key order, the stump after execution and the buffer exclusion (809 checks pass). The Node test checks the Year-4 snapshot: retained crop present, cut stem absent from `trees`, and the exact stump in both rack 0 and the buffer of rack 1. There is no save change. `Assets/` is untouched.
- The Unity side was confirmed at `3daea920`. `RackStand.PlantRack` is at line 40 and `RackSaplings.Plant(snapshot["plantedSaplings"], ground.SurfaceHeight, art)` at line 63. The snapshot is read as a tolerant `JObject`, so the B11 Player ignores the new key. The documented placement, sizing and material rules are concrete. Visible stumps need a new Player (note N7).

### 5. Tab fallback and the Stage 4 Tab failure: **PASS**

- `candidate-cycling.js:296-303`: with Crop candidates on, one remaining unmarked candidate is now reachable. Zero falls back to the rack's living marked Crop Trees (kind `marked`) in the same spatial order both ways. Habitat behaviour is unchanged. `main.js:1210,1221` passes the rack's marks.
- The root cause is credible and reproduced. The base dropped any list with one or no unmarked entries, so whether Tab worked depended on rack, year and marks. On the base, Tab at Year 12 in Stage 4 selected the same tree twice; on the candidate it cycles (commands 9 and 11).
- Regression tests cover zero remaining in both directions, dead and other-rack exclusion, and the single remaining candidate (`controls.test.mjs`). The updated `candidate-cycling` p2 case reflects the intended change. See note N2 on "still need thinning".

### 6. Extend after every thinning/review stage: **PASS**

Lesson-level `extendTreatment` applies to Stages 2-5. In Stage 1 it applies from `rack2-thinning` onward, and on every Scenario 1 completion card (`runner.js:918,937`). `tutorialStepAllowsExtend` (`work-plan.js:472`) now honours either level. Chromium opened a ready Extend preview from two manual Rack 1 cuts at Year 8 (Stage 3) and Year 12 (Stage 4). Both fail on the base. Earlier Stage 1 steps, before the Rack 2 exercise, stay closed, as previously approved.

### 7. Stage 3 thinning prompt and four-year gate: **PASS**

- The first Stage 3 headline now reads "Carry out the third thinning before planting.", with instructions through Execute (`02-next-generation.js:78-79`).
- `checks.js:522-528` adds `stageFourYear` = max(12, baseline + 4) and `stageThreeReviewComplete`, which counts committed years only. This replaces the engine's suggested review year, which could be less than four years away.
- `runner.js:348-354` (`stageFourWait`, used at lines 358-359, 909-910, 1056 and 1729-1730) applies the same guard to the lesson menu, the completion card and an active Stage 4. The Stage 3 and Stage 4 requirements cannot disagree in a way that blocks a finished Stage 3, because the Stage 4 requirement is never higher.
- Chromium: Stage 4 is locked at Years 8 and 11 and starts at 12. On the base it was unlocked at Year 8.

## Findings

No blocking findings.

| ID | Severity | Finding | Location / reproduction |
|---|---|---|---|
| N1 | note | The seven builder commits use the account's GitHub username and noreply address as author/committer. The B11 line before them uses an agent identity (`CCF Agent`). No personal identifiers appear in files or commit messages. Changing this would need a history rewrite, which is outside a reviewer's authority. The coordinator should decide whether it matters for integration. | `git log --format='%an <%ae>' c1644af1..aee7c5e5` |
| N2 | note | The zero-remaining fallback cycles **all** living marked Crop Trees in the rack, not just those that "still need thinning". Core has no per-tree flag for that, and this is the same set as the existing candidates-off review mode. The builder says so. The owner may want to confirm that this matches their intent. | `candidate-cycling.js:298-302` |
| N3 | note | The mixed-forest thresholds (10 %, 3 m) sit just under the two reported cases (10.8 % at 1.75 m, 11.4 % at 2.64 m). Remaining proposals can still have a neighbour up to 9.3 % thicker within 3 m, or up to 22 % within 6 m (e.g. MA-B-0149: 1.093 at 3 m, 1.124 at 4 m, 1.222 at 6 m). With about 2.6 m mean spacing, 3 m is a reasonable "beside", but the owner should know the margin is narrow if they spot more cases. This is gameplay calibration, not an established ecological rule. | Command 18 |
| N4 | note | When Stage 4 is blocked from the Starting Menu's Continue, or an active Stage 4 is paused on render, the reason goes through `announce()`. That writes to a screen-reader-only region (`#announce.sr-only`), so a sighted player sees the dock close without explanation. The visible reason appears only on the Learn menu button and the completion card. This can only happen with progress saved before this fix (Stage 3 finished early under B11) or after loading a save below Year 12. Possible polish: show a visible notice. | `runner.js:359,1730`; `api.js:1258` |
| N5 | note | The Stage 3 `compare1` card now leads with the thinning instruction. Its spotlight still points at History, and its `how`/`why` text still describe the History charts. It remains a `read` step, so thinning is prompted but not enforced. The builder chose this deliberately ("cutting remains a judgement call"). Owner review of the wording is advisable. | `02-next-generation.js:76-85` |
| N6 | note | The pre-existing failures were spot-checked on the base and match the handoff exactly: wave3 "12 cards" and wave4 items 2/3, 5 and 6. The wave3 shared-icon test fails on the base and passes on the candidate. The builder's updates to the wave3 fixture (added `dbhCm`/`neighbours`) and the wave4 regex are adaptations to the new contract and do not weaken those tests. | Commands 12-13 |
| N7 | note | Items 1 (native splash) and 4 (visible stumps) are only fully visible to the player after the documented Unity changes and a new Player build, which need separate authorisation. B11's executable will still show the old native splash and no stumps. | `BUILD-HANDOFF.md` "Required Unity follow-up" |
| N8 | note | The new Chromium driver sets up marks and time through fenced API calls, then uses real Tab keys and real lesson controls for the behaviours under test. That is acceptable for these checks. A full manual owner playtest remains outstanding, as does Windows qualification. | `drive.mjs` |

## Not verified by this review

- Windows packaging or qualification, the unified desktop host, the actual Unity Player, native rendering, and long multi-size Chromium runs.
- `tests/tutorial-planting/chapter2.test.mjs` and `tests/extend-treatment/test-extend-preview-rings.mjs`, which the handoff lists as pre-existing failures. They were not rerun here.
- Core quick-mark tests. Core is unchanged by this diff.

INTEGRATION DECISION: APPROVE
