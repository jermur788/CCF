# Independent review — MultiRack UI Redesign Slice 2

- Repository: `jermur788/CCF`. Product paths below are relative to `Tools/MultiRackSitkaP1Lab/`.
- Integration base: `2b2dc8413424ae4c00869b77bc8fb07d2bfa9aea` (`origin/integration/2d-sim`).
- Candidate: `da172537a1f418ba2e6fb4cf5d7bf51594c56c3c` (`origin/feat/multi-2d-ui-redesign-slice2-v1`).
- Review commit: the single child of the candidate on `review/multi-2d-ui-redesign-slice2-v1` that adds this file. Resolve its SHA with `git log -1 --format=%H -- Docs/Handoffs/MultiRack-Simulation-20261205/ui-redesign-slice2/INDEPENDENT-REVIEW.md` on the review branch.
- Reviewer: OpenAI Codex `gpt-6.2-sol`, high reasoning effort, as identified by the T3 Code runtime.
- Acceptance authority: [Slice 2 task packet](TASK-PACKET.md) §§3–5 and [design handoff](../ui-blend-design/DESIGN-HANDOFF.md) §§3, 4 and 6. Review covers acceptance and integration readiness for the exact candidate.

## Findings

| Severity | Reference | Evidence |
| --- | --- | --- |
| BLOCKER | `src/Ui/multi/tutorial/runner.js:272`, `:335`, `:985` | Completing Chapter 1 clears the lens limit while the same chapter and woodland stay active. In isolated Edge at 1280×720, I seeded the 11 preceding steps in browser-local progress to reach the final read step, then clicked the real Continue button. The lens bar changed from Woodland and Trees to all five. Key 5 selected Habitat. The stored active lesson remained `01-reading-releasing` and Show all controls was off. The same completion predicate applies to Chapter 2. |
| BLOCKER | Task packet §5.3, `tests/tutorial-part1-ui/drive-tutorial-part1.mjs:308` and `:368` | The required updated browser suites are **NOT TESTED**. The Chapter 1 driver still dereferences `.topbar` and waits on `#tutorial-opening`, both absent on the candidate. A JavaScript syntax check cannot qualify those flows. The handoff's “every required gate PASS” verdict exceeds its evidence. |
| MAJOR | `src/Ui/multi/multi.html:1179`, `src/Ui/multi/main.js:848` | The Starting Menu declares itself modal, but the covered workspace remains in the Tab order. In isolated Edge, after reopening Menu from a new woodland, Tab moved through hidden-under-the-menu controls including Inspect Cell, Work Plan and Advance Year. This establishes focus escape. A year change from that position was not observed. |
| MAJOR | `src/Ui/multi/multi.css:1087`, `:1093` and `src/Ui/multi/main.js:1456` | The old Chapter 1 simplification hides Inspect Cell and Skip to Review. The main screenshots show a one-tool rail at both sizes. In Edge I opened the Chapter 1 Advance Year split menu and found Skip to Review and Inspect Cell had no rendered boxes even with Woodland selected. §3.2 calls for both. |
| MAJOR | `src/Ui/multi/multi.css:1315` and `:1823`, both `*-03-work-plan-tab.png` | The existing Next highlight overrides the blue Approve fill with amber. It has the same override for Execute and can replace its brown fill. The gold outline and cue can survive without overriding either button's specified status colour. |
| MAJOR | `src/Ui/multi/multi.html:1032` and `:1058`, `1280x720-03-work-plan-tab.png` | The full batch-prune block precedes the marked trees and Quote. At 1280×720 neither the marked rows nor the quote is visible in the initial viewport, while Approve remains visible in the foot. At 1920×1080 only the first quote row is fully visible. The blueprint makes the marked trees and quote the primary reading order before approval. |
| MAJOR | `src/Ui/multi/panels/inspector.js:129`, both `*-02-scenario1-main.png` | The Tree tab renders species and life state together as plain text. The specified species link is absent. The existing encyclopedia notice can serve as the link's destination for this slice. |
| NIT | `coordinator-probe-1280x720.json` and `coordinator-probe-1920x1080.json`, `.start-menu-panel` | The reported 449 px height reproduces with “Back to the woodland” present. In Edge with fonts loaded I measured 580×412 fresh and 580×449.375 on return. Desktop was 660×501.469 fresh and 660×542.156 on return. The extra return navigation fits both viewports. |
| NIT | Both `*-02-scenario1-main.png`, `verify-*.json` geometry | The tutorial card can be taller than the reference. The equivalent step 6 is about 353/390 px tall versus 350/369 px, including the existing About this lesson disclosure. Step 1 is 416/467 px and the step 7 Work Plan capture is 430/471 px. The card fits and no measured crown is under it. A fixed height would need to preserve the step content. |
| NIT | `src/Ui/multi/tutorial/curriculum.js:143` and `src/Ui/multi/main.js:2097` | Pause and Show all controls belong in the Lessons List per blueprint §3.4, and both entries are reachable there. The blocked-key announcement still directs users to Show all controls “in the tutorial card.” |
| NIT | `src/Ui/multi/multi.css:1946`, both `*-02-scenario1-main.png` | The Crown radius value is visible in the three-reading row, but its label is ellipsised at both widths. The reference shows the full label. |

## Blueprint comparison

Compared the staged Edge captures in `/home/jer/.ccf-orch/evidence/ui-redesign-slice2-20261205/screenshots/` with the Mist & Ink renders in `C:\Users\hp\Documents\CCF-UI-Encyclopedia-Variations-20261205\design-renders\`. The pairs were both main views, the 1920 start menu, both Work Plan views and the 1920 minimised tutorial. There are no matching 1280 start or minimised reference renders in that folder, so those 1280 captures were also checked against the blueprint dimensions. The 1280 Work Plan reference shows an approved plan and the candidate capture shows pending work. I compared their layout and stage hierarchy and used the desktop pending pair for the Approve colour comparison.

| Element | 1920×1080 | 1280×720 |
| --- | --- | --- |
| Right panel | `1504,72 400×992`, 22 px corners, 16 px gap. Matches. | `948,60 320×648`, 18 px corners, 12 px gap. Matches. |
| Floating top bars | In the main view, status/panel buttons/Advance Year widths are 928/484/204 px versus 894/447/200 px. Heights are 46 px. Status readings include cents. | 664/176/169 px versus 647/196/177 px. Heights are 42 px. Woodland name is omitted and the right group uses icons. |
| Bottom bars and map | Full-bleed map, 446×52 Chapter 1 lens pill versus 741×52 for the five-lens reference. All-controls width 764 px. Zoom 138 px versus 150 px. Woodland crown bounds span 820 px versus 790 px in the blueprint. | Full-bleed map, 339×46 Chapter 1 lens pill versus 610×46. All-controls width 612 px. Zoom 122 px versus 150 px. Woodland crown bounds span 404 px versus 444 px. The separate mini-map floats above Zoom at both sizes. |
| Tutorial and tools | Card begins at 108,76, width 400 px. One-step minimised strip 384×53. Woodland stays at the same bounds. Rail 80×104 versus 80×174 with Inspect Cell absent. | Card begins at 86,62, width 300 px. Strip 274×53. Woodland shifts into freed space and widens to 492 px. Rail 66×94 versus 66×160 with Inspect Cell absent. |

The full-bleed mist surround, dark green rounded bars, 97% Mist & Ink bar opacity and 5 px blur match the intended palette and packet. The Newsreader headings and key readings and Figtree controls retain the reference hierarchy. The starting painting, butter guided button, four tiles and footer follow the blueprint. The active lens reads as neutral cream and Select Tree, Add to Fell plan and Advance Year read as butter. The map shows the actual dimmed focus rack, an extra reference-tree tag and a separate mini-map above zoom. The Tree panel's added details make it denser at laptop size, where reading all five competitors requires scrolling. The Work Plan retains its four named stages and fixed foot, with the content priority and approval colour differences above.

The source logs report zero horizontal overflow at both sizes. The full-flow probes counted 252 living crowns in the observe, mark and minimised states at each size, with zero crown intersections against the card, tools rail or right panel. The separate coordinator probes also found zero card intersections in Chapter 1. This covers the measured framing states.

## Lens visibility

| Context | Woodland | Trees | Regeneration | Harvesting | Habitat | Keyboard and evidence |
| --- | --- | --- | --- | --- | --- | --- |
| Scenario 1, active Chapter 1 step | Shown | Shown | Hidden | Hidden | Hidden | 1–2 permitted, 3–5 rejected by the same predicate. Edge exercised 2, 3 and 5 in the captures. |
| Scenario 1, active Chapter 2 step | Shown | Shown | Shown | Hidden | Hidden | 1–3 permitted, 4–5 rejected. Edge exercised 4 and 5 and clicked Regeneration. |
| Scenario 1, completed Chapter 1 with Chapter 1 still active | Shown | Shown | Shown | Shown | Shown | **FAIL.** Key 5 selected Habitat in the isolated Edge check. Chapter 2 completion uses the same predicate by inspection. |
| Free Play through fresh New Woodland | Shown | Shown | Shown | Shown | Shown | All five permitted by code. Observed all five and selected Habitat with key 5 in isolated Edge. |
| Just Show Me the Controls | Shown | Shown | Shown | Shown | Shown | All five permitted. Both full-flow logs record all five visible. |
| Show all controls in Lessons List | Shown | Shown | Shown | Shown | Shown | All five permitted. Both full-flow logs record all five visible and confirm Simplify again restores the Chapter 1 list. |

Chapter 1 `observe` describes the whole-stand Woodland view and its Show me how selects it. Chapter 1 `trees` introduces comparison of diameter, height and stem form under Trees and spotlights that lens. Chapter 2 `regen-lens` explains the ground light, undergrowth and seedling view and directs the player to choose it. See `tutorial/lessons/01-reading-releasing.js:39` and `tutorial/lessons/02-next-generation.js:35` under `src/Ui/multi/`. The keyboard handler uses the same allow-list as the button render and enforces the active lens against it on rerender. The issue is the allow-list lifetime. Pause clears the active lesson and returns to unrestricted controls by inspection. The completed chapter still renders its completion state.

## Work Plan safety, page policy and file fence

- **PASS — Work Plan safety in the reviewed flow.** `main.js:2513` wires Approve directly to its plan endpoint and Execute to the confirmation dialog. `commands.js:958` submits the fenced plan ID and execution key only after confirmation and revalidation. `MultiRoutes.cs:219`–`:230` keeps draft, approval, execution and year advance separate. Core approval moves orders into approved state. Core execution publishes a work revision at the existing year. The two Edge logs record two approved orders with zero execution events, the confirmation dialog opening, and execution leaving ecological year at 0. The draft, row dispositions and confirmation paths are present.
- **PASS — engine ownership.** The product diff uses JS for presentation, counts and formatting. `panels/work-plan.js:253` reads the engine quote fields and basal-area projection. `panels/fell-draft.js:97` scales a display bar from the already supplied `sharePercent`. I found no forestry, timber or money calculation moved to JS.
- **PASS — page policy.** Candidate `multi.html` has zero source `style=` attributes and exactly one script, `multi/main.js`. The served-source counts agree at both sizes. The candidate adds no served modules. The new `tests/shared/start-menu.mjs` is a test helper and needs no route or embedded-resource entry. Both `verify-*.json` files have empty `console`, `exceptions`, `csp` and `badResponses` arrays. The coordinator logs also have empty `errors` arrays.
- **PASS — file fence.** I checked the 32-path base-to-candidate diff against the allowlist. It has no entries under `src/Ui/multi/map/view25d/**`, `tests/view25d-slice/**`, `src/Core/**`, `src/Ui/wwwroot/**`, `Assets/**`, `Packages/**`, `ProjectSettings/**` or `Docs/Project/**`. The pinned Core reference hash matched before and after the build. The candidate diff passes `git diff --check` against the supplied base.

## Independent gate results

I ran the supplied `slice2-gates.sh` checks on the exact candidate. The runner's hard-coded shared log and Windows mirror locations were redirected to scratch inside this review worktree. I used the installed Linux Node v26.13.1 on that mirror and enabled pipefail for the Release build pipeline so the recorded build exit reflects the compiler. The review worktree started without a local `.p0ref` DLL. I copied the existing pinned DLL read-only from the build lane and checked its SHA-256 before and after. No DLL was rebuilt as a reference. The results match the builder's static results.

```text
== dotnet 8.0.134
Build succeeded.
    0 Warning(s)
    0 Error(s)
build-exit=0
MODULE-GRAPH PASS: 34 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/paths-road.js, map/view25d/geometry.js, map/view25d/surround.js, map/view25d/adapter.js, store.js, dom.js, api.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, intro/intro.js, tutorial/checks.js, tutorial/persistence.js, tutorial/runner.js, main.js]
module-graph-exit=0
DIFF-CHECK OK
theme-exit=0
intro-exit=0
INTRO-CONTRACT-SUMMARY checks=128 failed=0
chapter2-exit=0
```

| Gate | Result |
| --- | --- |
| Release build | PASS |
| Module graph | PASS |
| Theme | PASS · 27 `ok`, 0 `not ok` |
| Intro contract | PASS · 128 checks, 0 failed |
| Chapter 2 static suite | PASS · 40 `ok`, 0 `not ok` |
| Diff check against base | PASS |
| Updated browser suites | NOT TESTED · changed `.mjs` files passed syntax checking. The independent Edge probe exercised focused product flows and does not qualify these suites. |
| 2.5D parallel suite, Unity, full guided progression and unexercised browser/input flows | NOT TESTED |

The reference SHA-256 was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. The two existing Edge full-flow logs each show `{"passed":49,"failed":0}`. Those checks do not include finishing Chapter 1, Tab containment on Menu, or asserting visible Skip to Review during Chapter 1. I inspected the probe source and independently exercised those cases in Edge `158.0.4370.61` using an isolated WSL-served Release build and a disposable fixture and profile. The reported ancillary smoke result is `OVERALL: FAIL (298 passed, 4 failed)`. Base source corroborates the missing `#ccf-log` and `#area-switch` targets and already has the painted intro/start-up flow that conflicts with the witness's boot assumptions. A base runtime comparison of that smoke suite is **NOT TESTED** in this review.

## Required repairs

1. Retain the active chapter's allow-list on its completion screen until the player switches chapter, leaves the guided lesson or opts into Show all controls. Cover the completion transition and hidden-lens number keys.
2. Keep keyboard focus and interactions within the Starting Menu while it covers the woodland, including when returning from a nested dialog.
3. Restore Inspect Cell to the rail and Skip to Review to the Advance Year menu in the guided layout. Keep Plant and Spot Clear limited to Regeneration.
4. Keep Approve blue and Execute brown while showing the Next cue. Put marked rows and the live quote ahead of the optional batch-prune block and keep the approval foot fixed. Wire the Tree tab species label to the existing encyclopedia affordance.
5. Update the stale selectors and start flows in the required browser suites and produce passing runs under a supported browser setup.

INTEGRATION DECISION: NEEDS CHANGES
