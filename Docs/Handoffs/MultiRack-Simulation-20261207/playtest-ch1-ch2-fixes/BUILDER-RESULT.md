# Builder result — Chapter 1–2 playtest fixes

Branch `feat/multi-2d-playtest-ch1-ch2-fixes-v1` from `accd5013a9843360e8aaf92f67d95966102d856b`. Local implementation candidate `b4e982bf7d60f8fe39ce1f3983ea8193f400c03f`.

## Candidate commits

```text
3e869c2b941ce44ffdc5e5cebd3673c9ee87788a  Work Plan layout and tutorial guidance
ce66976a154eb3d0a9191afbf908851a74c4fc37  Planted sapling picking
b4e982bf7d60f8fe39ce1f3983ea8193f400c03f  Static contract test
```

`git log --oneline accd5013a9843360e8aaf92f67d95966102d856b..HEAD` at the code/test candidate:

```text
b4e982bf test(ui): cover chapter playtest fixes
ce66976a fix(ui): make planted saplings easier to inspect
3e869c2b fix(ui): improve work plan layout and tutorial guidance
```

The following documentation commit contains this handoff. Its own SHA is available in the branch log.

## Gates

```text
$ dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release --artifacts-path /tmp/ccf-ch1-ch2-fixes-20261207-build
Build succeeded.
    0 Warning(s)
    0 Error(s)

Time Elapsed 00:00:09.00
```

```text
$ node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs
MODULE-GRAPH PASS: 39 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/competitor-badges.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/adapter.js, store.js, encyclopedia/topics.js, encyclopedia/links.js, encyclopedia/discovery.js, dom.js, api.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, encyclopedia/panel.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/persistence.js, tutorial/runner.js, main.js]
```

```text
$ node Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs
PASS main.js exposes syncTutorialDock through the sealed store hooks
INTRO-CONTRACT-SUMMARY checks=128 failed=0
```

```text
$ node Tools/MultiRackSitkaP1Lab/tests/tutorial-planting/chapter2.test.mjs
ok - Chapter 2 R4: genuine same-root beech planting advances cleanly through the history fallback

52 tutorial-planting assertions PASS
```

```text
$ node Tools/MultiRackSitkaP1Lab/tests/encyclopedia/encyclopedia.test.mjs
PASS topics.js and links.js are pure data (no imports, functions, DOM, storage or network)
ENCYCLOPEDIA-TEST-SUMMARY checks=29 failed=0
```

```text
$ node Tools/MultiRackSitkaP1Lab/tests/theme/theme.test.mjs
ok - CSS declarations: full-width .theme-select in Settings & Controls, status pill flex + nowrap items unchanged (structural only, not rendered)

PASS 27 checks
```

```text
$ node Tools/MultiRackSitkaP1Lab/tests/playtest-ch1-ch2-fixes/fixes.test.mjs
PASS — Chapter 1–2 playtest static contracts (2.1–2.6)
(node:24267) ExperimentalWarning: localStorage is not available because --localstorage-file was not provided.
(Use `node --trace-warnings ...` to show where the warning was created)
```

```text
$ git diff --check
```
Exit 0 with no output.

```text
$ sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
```

`git diff --name-only accd5013a9843360e8aaf92f67d95966102d856b..HEAD` with the handoff included. Fence **PASS**.

```text
Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ch1-ch2-fixes/BUILDER-RESULT.md
Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/adapter.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/modes/interactive.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css
Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html
Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/01-reading-releasing.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/lessons/02-next-generation.js
Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js
Tools/MultiRackSitkaP1Lab/tests/playtest-ch1-ch2-fixes/fixes.test.mjs
```

## Requirement evidence

Source paths below are relative to `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`. The added test, `Tools/MultiRackSitkaP1Lab/tests/playtest-ch1-ch2-fixes/fixes.test.mjs`, covers all six groups.

| Requirement | Evidence |
| --- | --- |
| 2.1 Work Plan summary and pending orders | `multi.html:1068` puts quote and impact first, then the closed native disclosure. `panels/work-plan.js:288` renders all six existing metrics and `panels/work-plan.js:560` counts all order kinds and updates only the disclosure label. Pending salvage follows the pending section and approved salvage follows the approved section. `multi.css:1865` wraps long values and styles the disclosure and its keyboard focus ring. |
| 2.2 History and tutorial | `multi.css:1406` gives only the running card a higher stack level while History is open. It reserves side-by-side space at desktop widths and a compact row above History at narrower widths. The browser fixture checked non-overlapping bounds and hit-tested both the tutorial minimise and History close controls with a Chapter 1 review card present. |
| 2.3 Tutorial cues and crop ring tip | `tutorial/lessons/01-reading-releasing.js:129` gives Habitat the Overlays spotlight. `main.js:1018` refreshes the cue on popup changes and `main.js:1355` resolves the current control. `tutorial/runner.js:872` lets the Habitat cue move while retaining Chapter 1 Crop Tree's independent inline spotlight. `tutorial/lessons/02-next-generation.js:56` includes the crop ring tip. |
| 2.4 Canopy gap and Light Index | `tutorial/lessons/02-next-generation.js:56` explains opening a 2–4 adjacent-crown gap and reassessing remaining shade. `tutorial/lessons/02-next-generation.js:66` names the species tiers and ranges as teaching guidance. `modes/interactive.js:207` shows the exact simulated Light Index mapping without replacing the existing ground facts or caveat. The static test also verifies `lightWord()` at tier boundaries. |
| 2.5 Planted sapling picking | `map/view25d/geometry.js:5978` records displayed stem/tube positions. `map/view25d/adapter.js:608` checks a 14 CSS px radius after tree picking and emits `JUVENILE_PICK` at `map/view25d/adapter.js:1371`. `map/renderer-svg.js:1102` derives the same 14 CSS px minimum from the map scale and retains the metre fallback. Both views route through `main.js:2104` and `main.js:1949` to `modes/interactive.js:380`. Promoted and dead records still use the Planted saplings list at `panels/work-plan.js:814` and `main.js:2848`. |
| 2.6 Whole-woodland review | `tutorial/lessons/02-next-generation.js:101` gives the field note verbatim and then prompts a Trees-lens check of an original Crop Tree's crown. Show Me still selects the Regeneration lens and Select Tree. |

## Verified sapling root cause

At the base, the 2.5D adapter raycast only adult-tree/deadwood pick meshes and ground meshes. The geometry drew planted saplings and shelters, but the adapter had no planted target and could emit only a tree or ground intent for those clicks. A 4–5-year-old living sapling therefore resolved to ground when no tree was hit. The existing inspector and lookup already accepted its record. The repair projects the drawn stem and active tube span into screen space, takes the nearest target within 14 CSS px, and prefers the nearer camera depth for candidates in the same rounded pixel distance. Tree raycast hits retain priority and Cell, Plant and Spot Clear bypass the sapling check. The 2D hit radius also used a metre-based size with only a 10.8 px floor from its prior proportional term. It now takes the maximum of the existing size and the map-unit equivalent of 14 CSS px.

## Offline interaction verification

A disposable `file://` Chromium fixture loaded the real stylesheet, renderer modules and juvenile inspector with representative records in memory. It exercised the production selection and intent functions with the surrounding service calls stubbed. Pointer events went through the 2.5D canvas and live 2D SVG targets. Inspected records showed species, height, age, planting year, browse and shelter data. The fixture also checked the Work Plan layout and simulated a count refresh on the existing disclosure element.

```text
OFFLINE FIXTURE PASS | 1280×777 | History and tutorial geometry plus both controls, expanded and minimised | Habitat cue follows Overlays and Inspect Cell cue follows lens and overlay | Work Plan summary placement and native disclosure state | 2.5D canvas clicks to inspector for browsed, active-shelter and expired-shelter saplings, plus adult and ground tools | 2D CSS hit radius and click-to-inspector checked at two zooms | Promoted and dead records selectable from the Planted saplings list
OFFLINE FIXTURE PASS | 920×677 | History and tutorial geometry plus both controls, expanded and minimised | Habitat cue follows Overlays and Inspect Cell cue follows lens and overlay | Work Plan summary placement and native disclosure state | 2.5D canvas clicks to inspector for browsed, active-shelter and expired-shelter saplings, plus adult and ground tools | 2D CSS hit radius and click-to-inspector checked at two zooms | Promoted and dead records selectable from the Planted saplings list
OFFLINE NARROW LAYOUT PASS | 500×707 | History and tutorial geometry plus both controls, expanded and minimised | Habitat cue follows Overlays and Inspect Cell cue follows lens and overlay | Work Plan summary placement and native disclosure state
```

## Implementation choices and limits

- The build used `--artifacts-path` under `/tmp` to keep generated .NET output outside the checkout and preserve the file fence. The pinned assembly SHA-256 matched before and after the build.
- The History card docks on the left at desktop widths and above the drawer on narrow screens. Both remain independently usable. At 500 px only the layout and cues qualified. An exploratory 2D target at that width was not pointer-reachable in the fixture, which is below the page's documented 1280 px minimum desktop width.
- Promoted and dead juveniles continue to open from the existing tree list rather than being drawn as living map saplings. No lookup or simulation change was needed.
- The packet and routing ledger were already untracked when the branch was opened and remain untouched. `tests/tutorial-planting/chapter2.test.mjs` passed with its existing assertions intact. The Chapter 2 copy uses approximate teaching ranges rather than inequality notation that could read as engine-enforced limits.
- **NOT TESTED** — a server-backed Chapter 1–2 playthrough, live Work Plan approval/execution, actual History data loading and chart reading, live engine-generated shelter expiry and promotion, and the 2.5D Workshop pack's rendered assets. No protected ports or servers were used. The skipped screenshot matrices, legacy Edge suites, Core.Tests, selftest.sh and Unity were outside the packet gates.

For a live follow-up, open Work Plan with mixed pending orders and check the metrics, disclosure count and Approve/Execute footer while opening and closing the list. At Chapter 1 Step 12, open History and compare years while using the tutorial card. At Chapter 2 Step 6, select a browsed or sheltered sapling in both map views and compare its inspector fields, then open a promoted or dead record from the Planted saplings list.
