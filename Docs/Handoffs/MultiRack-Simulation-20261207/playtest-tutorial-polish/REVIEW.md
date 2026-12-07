# Independent review — Woodland tutorial playtest polish

## Round 1 — 2026-12-07 17:49 UTC

```text
INTEGRATION DECISION
Status: NEEDS CHANGES
Gate: G2 ACCEPTANCE — Chapter 1 playtest tutorial copy and Overlays cue
Reviewed branch: feat/multi-2d-playtest-tutorial-polish-v1
Reviewed HEAD: 1483fee54d37e016be3794bcec4acecba1eda792 (1483fee5)
Base: 215fe6400d42f4e13b96e33c1a60df2cf33620e8
Context commit: bdeb6a324acaf4129c10fb0846faac8b64974360
Reasons:
- The normal crop-step Next cue suppresses the new Overlays outline. The class and Escape plumbing are present, but the requirement is a visible cue.
- Observe's Show me how can teach the 2D fit lockout for 2.5D, where the pad works at fit. The Trees lens copy omits the requested candidate and competitor cues.
- All five offline gates passed on the reviewed HEAD. Both test edits are legitimate corrections or additions.
Required fixes / remaining gates:
- Coordinate a visible, Escape-dismissible Overlays cue with the owner of main.js / multi.css. Repeat the candidate gates and check the actual crop-step cue and Escape in a rendered follow-up.
- Scope the fit lockout explicitly to the 2D map in observe.how. Mention candidate halos when enabled and numbered competitor marks when a competition reading is shown, without implying either is exclusive to Trees.
Integration target: single integrator's playtest combine on the integration/2d-sim lineage
Integrated HEAD: pending
Post-integration verification:
- Integrator to recheck the corrected behaviours at the combined HEAD, including the 2.5D quick-mark and shortcut card if the controls lane changes them.
```

The review ran in the separate review worktree at the exact candidate SHA, which matched the remote feature branch. The base matched the remote integration branch. The primary checkout had a pre-existing untracked directory and was left in place. The coordination copy was read from live GitHub main and the bounded review followed the supplied assignment. Reviewer route was OpenAI Codex GPT-6.2 Sol with medium effort, a successor in the Sol family to the workflow's preferred GPT-6.1 Sol and independent of the Claude implementation thread. The dispatch assigned this review directly to this session.

## Requirement verdicts

Code paths below are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/` at the reviewed SHA. `lesson` denotes `tutorial/lessons/01-reading-releasing.js`.

| # | Verdict | Evidence |
|---|---|---|
| 1 | PASS | `lesson:64–73` contains the exact requested title and prompt, plus the required sentences in note and how. Only Observe adds a step title. `tutorial/runner.js:682–685,804–816` uses the optional nonempty title for the existing labelled headline and uses only the prompt for `#tutorial-prompt`. Case-insensitive tree search found zero “walk the plot” hits in tutorial code. |
| 2 | PARTIAL — B2 | `lesson:70–71` gives both zoom-first instructions. The note expressly scopes the lockout to 2D. `map/renderer-svg.js:2067,2086–2092,2161–2168` disables pan at the first zoom step and returns without movement. `panels/work-plan.js:1090–1097` applies that to the pad. The 2.5D adapter keeps the pad enabled even at fit and applies pan subject to spatial limits only (`map/view25d/adapter.js:155–169,361–377,869–885,987–1002`). The how paragraph places the same unqualified lockout immediately after a 2.5D wheel instruction. |
| 3 | PASS | `lesson:55–62` preserves the 2D pad and zoom sentence. The controls are bound in `main.js:2875–2885`. `map/view25d/adapter.js:35–37,1099–1106` sets OrbitControls left PAN, right ROTATE, middle no action, ground-plane pan and enabled zoom. Vendor `map/view25d/vendor/OrbitControls.js:1535–1613` dispatches the configured actions, with modifier overrides. `main.js:2399–2407,2421–2435,2309–2315` handles brackets, M, T and ?, with T confined to 2.5D by `main.js:813–823`. The separate shortcut card has the stale middle-click conflict in N1. |
| 4 | FAIL — B1 | `lesson:95` sets the crop spotlight. `tutorial/runner.js:832–848` targets the real `#overlays-toggle` (`multi.html:712`), adds the existing class and observes the shared hide flag. `main.js:2337–2340` and `tutorial/runner.js:1178–1188` share Escape removal and suppress reapplication for that step. However, `main.js:1307–1312,1334–1339,1364–1377` assigns the Next cue to a separate control and `multi.css:1320` suppresses the Overlays outline/shadow in that state. |
| 5 | PASS for the competitor gate, with N2 | `lesson:132–134` explains the retention trade and keeps the Work Plan prerequisite. `panels/fell-draft.js:49–55,78–105,155–173` shows that all non-Crop selections, including Habitat, lock rival ticks and clear the draft from which the Add button is enabled. `api.js:1425` controls the button's disabled state. `panels/inspector.js:256–273` confirms the designation rules and removable designation. |
| 6 | PASS for the scoped tutorial workflow | `lesson:141–147` keeps the focal-Crop halo, teaches the candidate overlay and uses 1–5 or the Tree-tab checkboxes plus Add to Fell plan. `multi.html:656`, `main.js:642–647,675–688,2600` implement the named toggle, and `main.js:2380–2396` plus `panels/fell-draft.js:101–105,155–171` confirm the marking route. For right-click, `map/view25d/adapter.js:28,32,797–813,1297–1305` routes button 2 with travel ≤10 px in Select Tree mode to the already-selected tree, independently of the pointer hit. `main.js:1945–1957` validates the selection, busy state and living status, then calls `commands.js:227–234` to send Crop mark or unmark. The SVG renderer registers ordinary click and rank-click handlers at `map/renderer-svg.js:2196–2229` and has no right-click route. The tip is correctly 2.5D-scoped and uses normal command eligibility. `lesson:120` also lost the obsolete queue path, and the rendered lesson and encyclopedia source have zero middle-click references. |
| 7 | PARTIAL — B3 | `lesson:70,79–80` distinguishes overview and stem inspection accurately. `store.js:21–47` and `main.js:155–175,1628–1650` support the canopy/rack overview, the persistent whole-woodland numbers, and the Trees Map Key entries. `panels/inspector.js:139–150,233–253` supplies diameter, height and form. The Trees text gives selected-tree and prune key entries, but omits both candidate halos and numbered competitor marks required by the packet. `main.js:642–647` and `map/renderer-svg.js:625–635,795–806,1645–1648,1760–1776` show the conditions under which they are available. |

## Findings

- **B1 — Blocking: Overlays' outline is suppressed on the normal crop-step path.** Advance to the Crop Tree step with the ordinary living selection from Observe/Trees. `syncTutorialDock()` refreshes the Next cue (`main.js:1185–1201`), and the crop mapping sends it to the Tree tab or Crop button (`main.js:1273–1285,1307–1312,1338`). In that state, `#overlays-toggle` has `.tutorial-spotlight` but lacks `data-next-action`, so `multi.css:1320` removes its outline and shadow. The new Chapter 1 test checks class assignment only. Coordinate the visible cue with the shared UI lane under the file fence, and verify that Escape clears the cue without moving the tutorial step.
- **B2 — Blocking: Observe's how paragraph attributes the fit lockout to the 2.5D pad by implication.** Open Observe's Show me how while in 2.5D, leave the view fitted and press an on-screen direction. `map/view25d/adapter.js:869–885,987–1002` leaves all directions enabled and pans within the spatial limits. Put “on the 2D map” on the lockout sentence in `lesson:71` and keep the wheel as a 2.5D zoom option.
- **B3 — Blocking: The Trees lesson omits both requested stem-level cues.** Read the note and how at `lesson:79–80`. They cover inspector metrics and selected/prune Map Key entries. Describe candidate halos when Overlays enables them and numbered competitors when competition for the selected reference is shown. Both can occur independently of the lens. Avoid promising that switching to Trees itself enables them.
- **N1 — Non-blocking for this lane: the out-of-fence shortcut card still teaches middle-click.** Press `?` during the lesson to see the row rendered from `store.js:167` via `main.js:2269–2280`. A stationary middle-click in 2.5D does nothing (`map/view25d/adapter.js:28,37,1209–1215`). The orphaned Fell branch and stale comments in `main.js:1943–1944,1958–1976` do not restore the adapter route. Reconcile the player-facing row through the controls lane before playtest distribution. The camera bindings named in the tutorial are real.
- **N2 — Non-blocking: Chapter 1 uses “permanent” as the retention objective but describes the exemption as absolute.** `lesson:131–134` already used “permanent” and “permanently exempt” at base. In the actual UI a player can select a retained Habitat Tree and remove its designation (`panels/inspector.js:264–273`), including through a confirmed Fell workflow (`commands.js:249–255,286–303`). The competitor gate and intent to retain the stem remain accurate. “While designated” is the mechanical boundary.

## Tests and protected contracts

| Changed test file | Verdict | Checks |
|---|---|---|
| `tests/encyclopedia/encyclopedia.test.mjs:192–210` | **Correction.** Camera changes only the two inverted button phrases. The 2D pad, wheel and keyboard assertions remain. The mark assertion replaces a removed input path with Add to Fell plan and 1–5, and checks for obsolete middle-click wording across Chapter 1 prompt, note, how and why. | 29 groups, zero failed. No existing assertion deleted or loosened beyond the two changed behaviours. |
| `tests/tutorial-planting/chapter2.test.mjs:23,406–449` | **Additive coverage.** The diff adds a Chapter 1 import and five reporting groups. Existing Chapter 2 assertions and the warning logic remain intact. The new checks are copy and wiring checks. They do not prove computed spotlight visibility, fitted pan semantics or lens-copy completeness. | 50 groups, up five from 45 at base, all passed. |

A machine comparison of the imported base and candidate lesson objects matched the original lesson metadata, every non-copy step field and the exact 13-step order, excluding only the authorised crop spotlight replacement. The order is `camera, observe, trees, crop, competitors, mark, habitat, wave1, execute1, advance1, historyOpen, growthResponse, historyFinale`. Checks, progress, `baselineFrom`, snapshots and wave1's spotlight are preserved. No new import entered the pure-data lesson, the one-script-tag and 39-module rules passed, and all seven changed tracked blobs were LF-only with no BOM. `git diff --check` passed. The `curriculum.js:45–49` warning copy still includes `under the 15.0% target`. The unchanged `tests/tutorial-planting/chapter2.test.mjs:247–285` checks the 15.0% boundary, plan projection and warning wording.

## Independent gate results

All five gates ran at `1483fee54d37e016be3794bcec4acecba1eda792` with Node v22.22.1 and .NET 8.0.134 in WSL. The pinned reference was copied into the review worktree and its DLL digest matched. Commands ran from `Tools/MultiRackSitkaP1Lab`.

- `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`
- `node build/2d-gate/module-graph.mjs`
- `node tests/intro-three-page/check-intro-contract.mjs`
- `node tests/tutorial-planting/chapter2.test.mjs`
- `node tests/encyclopedia/encyclopedia.test.mjs`

```text
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll
Build succeeded.
    0 Warning(s)
    0 Error(s)
MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/adapter.js, store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/persistence.js, tutorial/runner.js, main.js]
INTRO-CONTRACT-SUMMARY checks=128 failed=0
ok - thinningReductionReached compares at one decimal, so the figure and the verdict never disagree
ok - thinningTotalReduction measures the draft/approved plan against the step baseline, or reports nothing
ok - the warning copy names the 15.0% target and the second minimum-fee visit
50 tutorial-planting assertions PASS
ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0
```

## Implementation handoff audit and verification limits

`IMPLEMENTATION-HANDOFF.md:46–51,87` overstates requirements 2, 4 and 7. It confirms the 2D fit guard without checking the how paragraph against 2.5D, equates spotlight wiring with visible guidance, and correctly avoids a Trees-only claim but leaves out both requested cues. Its right-click dependency correction and middle-click repair match the reviewed code. `IMPLEMENTATION-HANDOFF.md:24` calls the additional test coverage six groups. It adds five reporting groups, consistent with the handoff's own gate count and the diff. The handoff header gives the original code snapshot and the addendum has repair results. The gate lines in this review are from the final remote candidate SHA, including the later routing-ledger commit.

The browser-rendered headline, actual pointer and keyboard gestures, and the visible Escape interaction were outside this offline assignment and were not exercised. Those findings come from source inspection. No browser, Edge suite, server, UI smoke, Core.Tests or Unity was run. Combined-branch behaviour remains unverified.

## RE-REVIEW (round 2) — 2026-12-07

```text
INTEGRATION DECISION
Status: APPROVED
Gate: G2 ACCEPTANCE — bounded re-review of B1–B3 and the offline regression gates
Reviewed branch: feat/multi-2d-playtest-tutorial-polish-v1
Reviewed HEAD: 3aa9108f69ae9d105dd979f017bd8eb26a104e86 (3aa9108f)
Base: 215fe6400d42f4e13b96e33c1a60df2cf33620e8
Context commit: bdeb6a324acaf4129c10fb0846faac8b64974360
Reasons:
- B1, B2 and B3 are closed at the reviewed HEAD. All five offline gates passed independently.
- The repair stays within the file fence and keeps the lesson and module graph contracts.
Required fixes / remaining gates:
- No blocking repair finding remains in this lane. The recorded 2D pan pad layout mismatch remains a playtest dependency in the parallel layout lane.
Integration target: single integrator's playtest combine on the integration/2d-sim lineage
Integrated HEAD: pending
Post-integration verification:
- At the combined HEAD, reach Crop Tree with the separate Next cue visible and confirm that Overlays is outlined. Press Escape with the cue as the active dismissal layer and confirm the outline disappears while the step stays active. Check for stale paint after advancing, pausing and choosing Show all controls.
- Before playtest, verify that the layout lane resolved access to the named 2D pan pad. Carry round-one N1 and N2 forward as non-blocking observations outside the repair.
```

| Finding | Closure | Independently checked evidence |
|---|---|---|
| B1 — Overlays spotlight | Closed | `tutorial/runner.js:830–870` sets `outline`, `outline-offset` and `box-shadow` on `#overlays-toggle` with CSSOM `style.setProperty(..., 'important')`. The inline author-important outline and shadow outrank the author-important suppression at `multi.css:1320`. The page policy in `PlayerApi.cs:34` allows direct CSSOM property changes under `style-src 'self'`. The shared clear function removes the class, all three properties and the marker, and can find a marked node even if it lost the class. Escape calls it immediately and records the current step key (`runner.js:1203–1214`, `main.js:2324–2341`). Every spotlight application clears first. Changing steps repaints only the new step's cue, pausing supplies a null step on the queued render, and Show all controls sets the hide key before that render (`runner.js:328–339,376–386,1124–1187`). The workaround is confined to `runner.js`. |
| B2 — fitted-view pan wording | Closed with the recorded playtest dependency | `observe.how` at `tutorial/lessons/01-reading-releasing.js:71` assigns the disabled-at-fit claim to 2D. The 2D renderer reports all four directions disabled and refuses a pan at the first zoom step (`map/renderer-svg.js:2062–2093,2161–2168`). `panels/work-plan.js:1090–1097` applies those flags. The 2.5D adapter keeps the flags enabled and pans subject to spatial limits (`map/view25d/adapter.js:869–885,987–1002`). The pad exists at `multi.html:726` and `.ov-foot .nav-pad` is hidden at `multi.css:1718`. The handoff's **KNOWN COPY/LAYOUT MISMATCH** records that gap, the owner's decision to retain the pad wording without adding new instructions, and the parallel layout lane's responsibility before playtest. |
| B3 — lens-independent stem cues | Closed | `trees.note` at `tutorial/lessons/01-reading-releasing.js:79` says the marks *can* appear in every lens and both views. `main.js:630,642–647` supplies filter-gated candidate lists, and the 2D renderer inserts them into `candidate-halos` in both layouts and renders numbered `rank-layer` controls from the competition report in Select Tree mode (`map/renderer-svg.js:595–600,669,739–745,854,1645–1666,1762–1776`). The 2.5D adapter keys its scene build on `candidateHalos` and competition (`map/view25d/adapter.js:479–497,547`). Its geometry draws halos on matching standing live stems and creates competitor badges for a matching selected Crop Tree report in Select Tree mode (`map/view25d/geometry.js:5333–5340,5361–5375,5774–5781,6890–6898`). `map/view25d/competitor-badges.js:34–45` numbers the anchored competitors in engine order. None of these paths gates the marks on the lens. The conditional wording accommodates a pending report, empty candidate list or absent visible stem. |

### Test and file-fence checks

The repair adds exactly two §4b reporting groups, from 50 to 52, with zero changes to earlier assertions. The first uses source-text checks to pin the inline priority, marker, cleanup properties and calls from apply and Escape. The second reads the imported lesson data and pins the 2D qualifier plus the two marks, their conditions and view/lens scope. These checks are proportionate for the bounded repair. The browser-facing runner needs a DOM and the suite already uses a small DOM stand-in for other behavior. The new groups would catch removal of the repaired wiring or wording. Computed style, DOM lifecycle and renderer output were checked by source inspection only.

The repair changes four files: the Chapter 1 lesson, `runner.js`, `chapter2.test.mjs` and the implementation handoff. The full commit path list from base through `3aa9108f` contains seven allowed files and no forbidden path. The repair preserves the exact 13-step ID order. A machine comparison against the base also preserved lesson metadata and non-copy fields apart from the authorized crop spotlight, and the repair delta against round one changes only `observe.how` and `trees.note` in the lesson. The warning copy and rounding gates passed. `git diff --check` passed for both ranges. All seven changed blobs are LF-only with no BOM, and the full module graph passed its encoding, reachability and single-script checks.

### Independent gate results

All five commands listed in round one ran from `Tools/MultiRackSitkaP1Lab` in the review worktree detached at `3aa9108f69ae9d105dd979f017bd8eb26a104e86`, using Node v22.22.1 on `PATH=$HOME/.local/node/bin:/usr/bin:/bin` and `~/.dotnet/dotnet` 8.0.134. The reference digest matched before and after the gates.

```text
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  .p0ref/SitkaLab.Core.dll
Build succeeded.
    0 Warning(s)
    0 Error(s)
MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/adapter.js, store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/persistence.js, tutorial/runner.js, main.js]
INTRO-CONTRACT-SUMMARY checks=128 failed=0
ok - thinningReductionReached compares at one decimal, so the figure and the verdict never disagree
ok - thinningTotalReduction measures the draft/approved plan against the step baseline, or reports nothing
ok - the warning copy names the 15.0% target and the second minimum-fee visit
ok - Overlays spotlight survives the next-action suppression inline and Escape clears it
ok - Observe lockout is 2D-scoped; Trees note names candidate halos and numbered competitor marks
52 tutorial-planting assertions PASS
ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0
```

The rendered outline, keyboard dismissal and lifecycle cleanup on screen remain unverified. The review did not start a browser, server, Edge or Unity. The candidate results apply to the feature HEAD above. The combined build still needs its post-integration verification.
