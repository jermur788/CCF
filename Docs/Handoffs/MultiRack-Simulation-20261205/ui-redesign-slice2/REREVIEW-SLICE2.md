# Focused re-review · MultiRack UI Redesign Slice 2

- Integration base `2b2dc8413424ae4c00869b77bc8fb07d2bfa9aea` on `origin/integration/2d-sim`
- Repaired candidate `444b7bf71110755ab11fcf97db063e026cf5f5b1` on `feat/multi-2d-ui-redesign-slice2-v1`
- Review lane `review/multi-2d-ui-redesign-slice2-v1` at `20ae2557701580b5e6a6f287b171e39eff1d72cb` before this handoff. Its diff from the candidate contains only the prior review Markdown.
- Project context commit in the review lane `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`. The branch tips and live coordination file were read from GitHub at task start.
- Acceptance sources [task packet](TASK-PACKET.md) §§3–5, [repair packet](REPAIR-PACKET.md), [prior review](INDEPENDENT-REVIEW.md) and [design handoff](../ui-blend-design/DESIGN-HANDOFF.md) §§3, 4 and 6.

I inspected the candidate source, the builder's paired 85-check Edge runs and the coordinator's separate 14-check probes at both sizes. I compared screenshots 01–07 at both sizes with the Mist & Ink main, Starting Menu and Work Plan renders. I independently reran the supplied build and static gates. Browser results below come from the supplied runs. Product paths are relative to `Tools/MultiRackSitkaP1Lab/`. Browser evidence paths are relative to `/home/jer/.ccf-orch/evidence/ui-redesign-slice2-20261205/`.

## Prior findings

| Finding | Status and evidence |
| --- | --- |
| R1 · Chapter-completion lens allow-list | **Fixed.** `src/Ui/multi/tutorial/runner.js:988` retains the active chapter's list through completion and `main.js:1445,1463,2108` uses that list for the visible buttons and number keys. In both `logs/repair-verify-*.log` runs, the real final Continue after seeded progress retained Chapter 1 as active with Woodland and Trees only. Keys 3–5 left the lens unchanged. Chapter 2 completion retained Woodland, Trees and Regeneration. Keys 4 and 5 were inert and key 3 selected Regeneration. The Lessons List override exposed five lenses, Simplify again restored the Chapter 1 list, and Pause exposed all five. Both sets of screenshots 05 and 07 show the retained lists. The coordinator independently confirmed Chapter 1 completion, keys 3/5 and the override in `logs/coordinator-repair-*.json`. |
| R2 · Starting Menu focus containment | **Covered workspace escape fixed.** `src/Ui/multi/main.js:845–882,2038–2049` inerts the covered regions, blocks workspace shortcuts while the menu is up and restores the opener on Back to the woodland. The builder's sweeps found zero covered workspace stops over seven 36-Tab sequences per size. They covered fresh launch, Settings & Controls, New Woodland, Saves, the Encyclopedia note, and the menu over an open woodland. The coordinator also saw zero covered workspace stops over 40 presses per size. The coordinator observed a body stop at wrap. See the NIT below. |
| R3 · Inspect Cell and Skip to Review | **Fixed.** `src/Ui/multi/multi.css:1086–1095` leaves both available during guided simplification and `store.js:37–41,67–71` includes the cell tool in Trees and Harvesting. Both Edge runs show Select Tree plus Inspect Cell on Woodland and Trees, and both planting tools only on Regeneration in the exercised lenses. Skip to Review has a rendered 290×56 box in the Chapter 1 time menu. At Year 0 it reads “Skip to Review · Year 4 (observation)” under the existing year logic. |
| R4 · Work Plan colours, reading order, species affordance | **Fixed for the reviewed cases.** `src/Ui/multi/multi.css:1318–1319` keeps Approve `rgb(136, 197, 232)` and Execute `rgb(112, 76, 54)` while both show the Next cue. `multi.html:1032–1084` places the marked rows and Quote before batch prune and keeps approval fixed at the foot. At 1280×720, both marked rows, the Quote heading and first metric row are visible at scroll position 0. The remaining four readings require scrolling. All six readings show at 1920×1080. See screenshots 03 and 06 at both sizes. `panels/inspector.js:129–133` renders species as a link-styled button and `main.js:2206–2211` opens the Encyclopedia notice. Both runs exercised the click. |
| R5 · Stale browser-suite selectors and passing runs | **Partially fixed. BLOCKER remains.** The primary Edge drivers use the Starting Menu and current layout helpers. The old positive Chapter 1 waits for `#tutorial-opening` and `.topbar` are gone. Remaining occurrences in the intro and fullscreen checks include explicit absence assertions. I scanned changed suite sources and syntax-checked all 15 changed test modules. The touched smoke witness still uses retired controls, and the required browser gate remains red. See below. |

The old blocked-key message now points to the Lessons List (`src/Ui/multi/main.js:2109`). The Crown radius label wraps (`multi.css:1954`) and fits in both measured Edge captures.

## Findings and browser-suite judgement

- **BLOCKER · R5 remains open.** [Task packet §5.3](TASK-PACKET.md#5-verification-required-real-environment) requires 100% pass for the updated layout and tutorial suites. [Repair packet R5](REPAIR-PACKET.md#r5--blocker-evidence-stale-browser-suite-selectors) also requires current selectors and exact reporting. No staged browser suite earns PASS. In the touched `tests/ui-smoke-multiarea.sh:193,1653,1987,2007`, the SVG contract still requires `ccf-log` and the page witness still dereferences `area-switch`. The candidate has neither target. `logs/repair-ui-smoke-multiarea.log:308–312` records the first-view timeout and the fatal dereference, which prevented later witness checks from running.
- **MAJOR · Fullscreen failure attribution is unsupported.** `tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs:381–422` toggles the selected Crop Tree and explicitly waits for it to be marked before collecting enabled competitors when initially unmarked. Its pending-count assertion can also pass with an empty competitor list. At both sizes `suites/fullscreen-layout/console.log` reports zero short Work Plan labels in G5, then a fatal non-rendered `#approve`. The logged facts show a failed route to approval in this driver. They do not establish the handoff's explanation that the driver simply skipped marking the Crop Tree.
- **NIT · Modal Tab wrap remains.** `src/Ui/multi/multi.html:1179` declares a modal and `main.js:2038–2049` has no menu Tab loop. The coordinator's two JSON logs record a `BODY` stop at wrap. The builder's `scripts/verify.mjs:177–191` explicitly allows that stop. This fixes access to covered workspace controls. A strict loop within the menu and reverse Tab containment were not demonstrated.

| Browser or smoke evidence | Result |
| --- | --- |
| Tutorial Part 1, Edge | **FAIL** · 237 passed, 17 failed |
| Fullscreen layout, Edge | **FAIL** · 13 passed, 2 failed |
| Map-first lenses, Edge | **FAIL** · 12 passed, 4 failed. Both main captures also stop early, leaving their load witnesses without expected files. |
| Phase 1 time history Step 2, Edge | **FAIL** · 20 passed, 5 failed, including the 1280×720 fold check and timeouts in Spot Clear and Execute |
| S0C parity, Edge | **FAIL** · capture stops on the wait for Add to Fell plan enabled |
| Tutorial playtest polish, Windows Edge using the same driver | **FAIL** · 12 of 14 gates passed |
| Multi-area smoke, DOM stand-in plus real server | **FAIL** · 298 passed, 4 failed |

Two read-only source comparisons against `2b2dc841`:

1. **Tutorial polish G3:** Base `src/Ui/multi/tutorial/lessons/01-reading-releasing.js:37,97` already contains “Walk the plot and read the stand numbers.” and “your Habitat Tree”. The candidate driver at `tests/tutorial-playtest-polish/drive-tutorial-polish.mjs:75,827` still expects “Check the stand numbers and select a tree.” and plural “habitat trees”. The recorded copy mismatch therefore predates the slice by source comparison.
2. **Fullscreen approval route:** Base `src/Ui/multi/panels/fell-draft.js:50–54,94–99` already requires the reference to be a Crop Tree before competitor inputs are enabled. That establishes the pre-existing gate. The candidate driver attempts to satisfy it, and I did not establish the cause of the failing path or reproduce it on base.

I did not run the base in a browser or establish that the remaining failures predate the slice. The Step 2 Spot Clear and Execute timeouts remain unclassified, and the fold failures and early exits leave coverage gaps. The focused real-Edge probes establish the individual repaired flows at both sizes. Meeting §5.3 still requires green updated suites. No gate change or waiver appears in the review packet.

## Regression checks

- **Work Plan safety · PASS for the exercised flow.** Both Edge logs show two approved orders, zero execution events at approval, the Execute confirmation opening, and execution leaving ecological year at 0. `src/Ui/multi/commands.js:861–862,958–970` retains distinct fenced approval and confirmed execution requests. `src/Ui/MultiRoutes.cs:223–230` keeps approval, execution and year advance separate.
- **Engine ownership · PASS by diff inspection.** The JavaScript reads and formats the engine's quote and basal-area projection (`src/Ui/multi/panels/work-plan.js:253–268`). The crowding bar scales the engine's supplied percentages for display (`panels/fell-draft.js:93–108`). No forestry, timber or money formula moved to the UI.
- **Page policy · PASS.** Source parsing found zero `style=` attributes and exactly one script, `multi/main.js`. Both Edge audits independently counted zero and one in the served HTML and recorded no console errors, uncaught exceptions, CSP violations or 404/5xx responses.
- **File fence · PASS.** The 34-path base-to-candidate diff stays inside the approved UI, test and handoff paths. It has no entries under `map/view25d`, `tests/view25d-slice`, `src/Core`, `src/Ui/wwwroot`, `Assets`, `Packages`, `ProjectSettings` or `Docs/Project`. `git diff --check 2b2dc841 444b7bf7` returned 0.
- **Geometry · PASS at both sizes.** The panel measures 400×992 at 1920×1080 with a 22 px radius and 16 px outer gap, and 320×648 at 1280×720 with an 18 px radius and 12 px gap. Both have a full-bleed map and zero horizontal overflow. Across the observe, mark and minimised captures, 252 measured living crowns had zero intersections with the tutorial card, tools rail or panel. The paired `logs/verify-*.json` files and screenshots 01–07 support these observations.

## Independent gate rerun

I ran a scratch copy of `slice2-gates.sh <review-worktree> rereview`, redirecting the log and mirror into the review worktree and using installed Linux Node v26.13.1. The script's check commands were retained. I copied in the existing pinned Core DLL for the build, verified the checksum both times, and removed the temporary copy. The static suite result counts were 27 passed and 0 failed for theme, 128 and 0 for Intro, and 40 and 0 for Chapter 2. Runner output follows verbatim.

```text
== worktree /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UI-Redesign-Slice2-Review-20261205
review/multi-2d-ui-redesign-slice2-v1
20ae2557701580b5e6a6f287b171e39eff1d72cb
== dotnet 8.0.134
== p0ref
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UI-Redesign-Slice2-Review-20261205/Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
== release build

Build succeeded.
    0 Warning(s)
    0 Error(s)

Time Elapsed 00:00:10.59
build-exit=0
== module graph
MODULE-GRAPH PASS: 34 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/adapter.js, store.js, dom.js, api.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/persistence.js, tutorial/runner.js, main.js]
module-graph-exit=0
== static fixture checks (diff --check)
DIFF-CHECK OK
== theme suite
theme-exit=0
ok - CSS: floating bar tokens (dark schemes unchanged, mist-ink 97%, ink 86%, edge from --edge)
ok - CSS: map surround defaults equal the old dark values; mist-ink and ink override every surround token
ok - CSS: map pane, grassland, ground, grid, ruler, rack pills/outlines, side and Work Plan surfaces read tokens
ok - CSS: spacing ring keeps gold/geometry/dash/non-scaling/no-pointer; dark schemes unchanged; mist-ink adds a blur-only ink casing
ok - CSS: Newsreader for headings/readings, Figtree for body/controls, real fallback stacks, no font URL
ok - CSS: intro headings/eyebrows inherit the intro Figtree (scoped after the workspace rules); intro Newsreader classes untouched
ok - CSS: theme comment names :root as the baseline and Mist & Ink as the shipped default
ok - fonts: intro.js exports ensureBundledFonts; main.js imports it and calls it once at boot, not awaited
ok - fonts: loader fetches three faces once, caches, and resolves (never throws) on 404, network error or no FontFace
ok - WCAG AA contrast >= 4.5:1 for text/muted/faint on every chrome background, all four schemes (faint on panel-3 exempt for mist-ink/ink only)
ok - multi.html: single gate script, <html data-theme="mist-ink">, #theme-select with the four schemes in order in Settings & Controls (not the status bar)
ok - CSS declarations: full-width .theme-select in Settings & Controls, status pill flex + nowrap items unchanged (structural only, not rendered)
== intro contract
intro-exit=0
PASS CHROME.starterWaitExpired tells the player the page was still loading and how to try again
PASS main.js exposes syncTutorialDock through the sealed store hooks
INTRO-CONTRACT-SUMMARY checks=128 failed=0
== chapter2 suite
chapter2-exit=0
ok - Chapter 2 R3: a plan-only edit while the first read is in flight neither refuses it nor loses the pre-work saplings
ok - Chapter 2 R3: with the pre-work saplings unknown, an older oak in the execution record is not credited after a Spot Clear-only execution
ok - Chapter 2 R3: a stored R1 baseline met at the execution step restarts the planting steps instead of being trusted
ok - Chapter 2 R3: a stored R1 baseline with nothing queued sends the player back to the planning step
ok - Chapter 2 R3: after the quick retries are used up the read resumes by itself when the pause ends
ok - Chapter 2 R4: the history-year route takes its fence check and its history read in one host-lock step, and every woodland-replacing path holds that lock
ok - Chapter 2 R4: the contract rejects the R3 candidate's split-snapshot handler and three mutants of the repaired one
ok - Chapter 2 R4 control: the R3 split-snapshot route credits a replacement root's planting to a Spot Clear-only original action (the defect, reproduced)
ok - Chapter 2 R4: restore lands before the history request is handled, the route refuses it 409 and the Spot Clear-only action stays uncredited
ok - Chapter 2 R4: restore lands after the history request was answered, the answer describes the original root and the Spot Clear-only action stays uncredited
ok - Chapter 2 R4: genuine same-root sessile-oak planting advances cleanly through the history fallback
ok - Chapter 2 R4: genuine same-root beech planting advances cleanly through the history fallback
== git status (worktree)
```

## NOT TESTED

- The Playwright/Linux Chromium browser runs for `intro-three-page/run-intro-three-page.mjs`, `intro-three-page/run-intro-race.mjs`, `ui-redesign`, `floating-tutorial-ux` and `screen-polish-ui`. Playwright and Linux Chromium were unavailable. Syntax checks and Windows Edge probe coverage do not qualify those suites.
- Full Chapters 1 and 2 progression from fresh progress. The two completion probes seeded the preceding steps and exercised the real final Continue. Full keyboard-only use, reverse Tab wrap and screen readers were outside the browser evidence.
- The fenced 2.5D parallel suite, Unity, Core/phase-save and corridor suites, post-integration verification and dashboard synchronization. This handoff records a source review decision for the candidate.

INTEGRATION DECISION: NEEDS CHANGES
