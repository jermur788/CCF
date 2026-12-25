# Sub-Job 2B: Scenario 1 tutorial and pacing

- Branch: `feat/multi-2d-s1-tutorial-pacing-20261225`, from `374232c54519220694cef5a5a32677eb6c6ea45c`
- Trunk taken in: `ae318617e37c510c8d6b843a8d929e0476cabfce` (terrain ecology), by merge commit `74bd40bd36e4ad9fb342f5aba6026f60f07ecdda`, no conflicts
- Tested code commit: `e52c16cac436edfde18eb2b13e1e5fc2d40ee03b` (later commits change documents only)
- Status: Repair 2 done after the second independent review, of `766b775e`. Not pushed or merged into integration. Not checked in Unity or on Windows.

## Repair 2

The second review found three problems. Each was reproduced on `766b775e` first, then fixed.

**R2-1. The card said to apply while Extend had nothing to offer.** The card knew only whether Rack 1 had felling. It now reads what the Extend panel shows, which is the engine's own answer. Nothing is calculated in the tutorial. While Rack 1 has felling this year and the plan is a draft:

| Extend panel | Card | Points at |
|---|---|---|
| Suggests trees to fell in Rack 2 | "Carry Across to Rack 2", as before | Extend, then Apply |
| No trees to fell to suggest, Rack 2 not eligible, or the read failed | "Thin Rack 2 by Hand" | the Tree tab and its buttons |
| Waiting for the R2-13 inspection | "Carry Across to Rack 2": inspect R2-13 first, then apply | Inspect R2-13, then Apply |
| Rack 2 not ticked | "Carry Across to Rack 2": tick Rack 2 | nothing |
| Another rack chosen as the source | "Carry Across to Rack 2": choose Rack 1 | nothing |

The panel forgets its answer when it closes, so the tutorial remembers "nothing to suggest". It drops that when Rack 1's marks or felling change, when a Rack 2 mark is taken back, or when Extend suggests something again. After a page reload the card starts on Extend and changes as soon as the panel has read the racks.

Two choices to know about:

- If Extend suggests only marks and no felling, the card is the by-hand one, although Apply works. Applying would not finish the step, because Rack 2 needs a tree to fell. This also holds if one of those marks is R2-13.
- Apply is also locked for a moment while a command runs, and when the page has lost touch with the engine. The page shows its own message for the second. The card does not change for either.

**R2-2. No advice after the last Rack 2 tree was taken out of the plan.** On "Review, Approve & Execute", the card now follows Rack 2:

| Work Plan | Card | Points at |
|---|---|---|
| Draft or empty, no Rack 2 tree to fell and none felled yet | "Rack 2 Needs a Tree to Fell", with the by-hand steps | the Tree tab and its buttons |
| Approved, no Rack 2 tree to fell | "Add Rack 2 to Your Plan" | Edit plan |
| Any Rack 2 tree to fell | "Review, Approve & Execute", as before | Approve, then Execute |

It changes back as soon as a Rack 2 tree is chosen. Played: an empty plan, only Rack 1 left, approved, Edit plan, reloaded as a draft and as an approved plan, an older save, Rack 1 felled alone, and a year later.

**R2-3. The visibility check accepted a transparent Snapshot.** `tests/shared/on-screen.mjs` now also looks at the pixels. It takes a picture of the place, one with only that content hidden, and one with it back. The content counts only if hiding it clearly changes the picture and showing it restores the picture. So fading of any kind is caught without a list of CSS properties. The older checks for size, position and covering stay.

Each run that reaches the first review also hides the real pane for a moment in four ways, as negative controls: `filter: opacity(0)`, `opacity: 0`, `filter: opacity(0.04)`, and moved off the screen. All four must count as not visible, and the real pane must count again afterwards. The old check wrongly accepted the first and the third.

**Small wording fix.** The first Review Snapshot card no longer says "Four years" or "Year 4", so it is also right at Year 5.

New tests on the reviewed code: 7 of the 27 unit tests fail there. In the browser, `nothing` stops at "expected headline Thin Rack 2 by Hand, on Carry Across to Rack 2", and `dropped` and `later` stop at "expected headline Rack 2 Needs a Tree to Fell, on Review, Approve & Execute".

One older test changed because of R2-2: the 20% guardrail test in `tutorial-s1-50yr/stages` had a plan with Rack 1 trees only. It now has one tree in each rack. Its checks are the same.

The merged engine changed no result: every existing driver gives the same counts as after Repair 1. Exact counts are under [Checks](#checks).

## Repair 1

The review found two blockers. Both were reproduced on `0cd14b8b` first, then fixed.

**B1. A player who left Rack 1 empty was sent to a disabled Apply.** Extend copies felling from Rack 1, so with none it has nothing to offer. The card on that step now follows the woodland:

| Woodland | Card | Points at |
|---|---|---|
| Rack 1 has no felling this year | "Thin Rack 2 by Hand" | the Tree tab and its buttons |
| Rack 1 has felling this year, planned or carried out | "Carry Across to Rack 2" (Extend, as before) | Extend, then Apply |
| Plan approved with nothing to fell in Rack 2 | "Add Rack 2 to Your Plan" | Edit plan |

It changes at once when the player adds or removes the felling, approves the plan, turns it back into a draft or moves on a year. Show me how opens the Tree tab or the Work Plan on the two new cards, never Extend. Rack 2 Crop Trees marked by hand do not stop Extend, so that card stays. A tree already chosen to fell in Rack 2 finishes the step, as before.

New wording: "Rack 2 needs at least one tree chosen to fell. Press E if you are not in Rack 2. Click a tree you want to keep and choose Retain as Crop Tree. Then tick a rival that crowds it and choose Add to Fell plan. Or click any other tree and choose Fell this tree. Nothing is cut yet. Extend Treatment can't help yet, because Rack 1 has no felling this year to copy. To use it instead, first choose a tree to fell in Rack 1."

*Still true:* if the player opens the Extend tab anyway in that state, the panel asks the engine and gets an HTTP 409, which the browser logs as a console error. The panel explains itself in words. That panel is outside this job's files. Following the card no longer causes it, and no check was loosened to hide it.

**B2. The first-review check passed with the Snapshot off the screen.** It accepted the selected pane alone. `tests/shared/on-screen.mjs` now requires the heading and a Recovery line chart to be fully inside the inspector and the window, with nothing covering them. The opening, highlight and reopening checks all use it. With `#pane-history { transform: translateY(-500vh) !important; }` added:

| | Reviewed commit's driver | Now |
|---|---|---|
| `few`, 1280x720 | 41 passed, 0 failed (heading at -3434 px) | 40 passed, 4 failed |
| `few`, 1920x1080 | not run | 40 passed, 4 failed |

Run it with `drive-pacing.mjs <output dir> <width> few offscreen`. It must fail.

Other weak checks of the same kind, also fixed: every highlight must now be on screen and not just carry a class; the finish buttons and each card must be in view; "forked stem", the History tip and Then vs. Now must be on screen, and Then vs. Now must show R1-99 at Year 0 and Year 8; an "either cue will do" check became one exact cue; one old-save unit test that accepted two cards now accepts one. `s1-final-behaviour` and `drive-flow-a` use the same Snapshot check.

**Two small notes, also done.** With no Crop Tree in the woodland, the first two cards of Stage 2 say on the card to choose one. At 1280x720, with the first Crop Tree and the Habitat Tree both unmarked, the finish button had slipped 42 px below the card. The button that finds the Habitat Tree now comes after it, one sentence is shorter, and the finish button stays in view.

The new `empty` run on the reviewed code gave 33 passed and 8 failed, with the HTTP 409. Now it gives 41 passed, 0 failed, with no errors, through Year 4 and into Stage 2.

## What changed, in plain English

- **Moving and Overhead come first.** Two new cards open Stage 1: how to move, zoom and turn the view, then Overhead as the working view. The angled view is for an overview.
- **No number of Crop Trees is asked for.** The "4" is gone from the text, the counter, the checks and the button. The player ends each half of Rack 1 with the "I've finished" button, which is always available. The game never ends a half by itself.
- **Habitat Tree and Extend Treatment are two lessons.** The player first protects a Habitat Tree in Rack 2 (R2-13 is the example), then uses Extend Treatment.
- **History waits until Year 8.** The first review (Year 4) and the second (Year 8) point at the Review Snapshot only. The first History prompt is the first card of Stage 3, after two review cycles.
- **Older saves carry on.** Nobody is sent back or shown a removed card.

## Step order in Stage 1

| Before (13) | Now (15) |
|---|---|
| | 1. `look-around` (new) |
| | 2. `overhead-view` (new) |
| 1. `stand-metrics` | 3. `stand-metrics` |
| 2. `crop` | 4. `crop` |
| 3. `mark` | 5. `mark` |
| 4. `habitat` | 6. `habitat` |
| 5. `rack1-framework`, at least 4 Crop Trees | 7. `rack1-framework`, no number |
| 6. `walk-mark`, 4 more Crop Trees | 8. `walk-mark`, no number |
| 7. `overhead-scan` | 9. `overhead-scan` |
| 8. `draft-review` | 10. `draft-review` |
| | 11. `rack2-habitat` (new) |
| 9. `rack2-thinning`, Extend and Habitat together | 12. `rack2-thinning`, Extend only |
| 10. `thinning-execute` | 13. `thinning-execute` |
| 11. `advance1` | 14. `advance1` |
| 12. `historyOpen` (Year 4) | removed |
| 13. `growthResponse` | 15. `growthResponse`, the Review Snapshot |

Then Stage 2 (`review`, `competitors`, `wave2`, `execute`, `advance2`) ends at Year 8. Stage 3 opens with `compare1`, the first History prompt.

## New card wording

**1. Move around the stand.** You are looking at the stand from an angle. This view is good for an overview. Try it now. Drag with the left mouse button to move across the stand. Roll the mouse wheel to zoom in and out. Drag with the right button to orbit, which turns the view around the trees.

**2. Switch to Overhead, your working view.** Choose Overhead (T) or press T. Now you look straight down on the stand. Use Overhead for most of your work: choosing trees, judging the space between crowns and finding gaps. Go back to the angled view when you want an overview or want to compare tree heights. Press R to go back.

**7. Choose Crop Trees across the first half of Rack 1.** (changed part) Choose Crop Trees spread evenly across this half, roughly 5 to 7 metres apart, so each crown has room to grow. Where a rival crowds a Crop Tree, pick it to fell. There is no set number to mark. When you're happy with this half, choose I've finished the first half.
Under it: "In this half: 1 Crop Tree, 1 with a rival to fell. You decide when this half is finished. The remaining amber rings are only suggestions."

**8. Second half of Rack 1.** Before a walk: "Here is what you marked in the first half of Rack 1. Next, step into 3D to see your marks at eye level and work the second half. Choose more Crop Trees there, and pick rivals to fell where a crown needs room. Choose Walk This Rack in 3D."

**11. A Habitat Tree for Rack 2.** Rack 2 has no Habitat Tree yet. Choose Show me R2-13 to go to a good example. The Tree tab lists it as a forked stem: its trunk splits into two leaders instead of one. A fork makes a poor saw log, but it can be useful to wildlife. Choose Designate as Habitat Tree or press H.

**12. Carry Across to Rack 2.** Open Extend Treatment. It uses your Rack 1 marks as a sample and suggests a matching thinning for Rack 2: Crop Trees to keep and trees to fell. Look at the suggestions on the map, and check how much basal area would come out. When you're happy, choose Apply Marks & Stage Removals. Nothing is cut yet.

**15. Read your first Review Snapshot.** The trees have had a few years to grow, and this is your first review. The Review Snapshot is open in Results on the right. If you closed it, choose Show me how to open it again. Follow the Recovery Line chart from before the cut, through the drop in basal area, to this year. Then compare Mean DBH gain and stems removed. How much crown space has opened up?

**Stage 3, card 1. Open History, then carry out the third thinning.** You have finished two review cycles, so there is now real change to look back on. Open History and review both thinnings. Under Then vs. Now, see how your first Crop Tree has grown since Year 0. Then close History and check your Crop Trees with Tab. (The rest is as before.)

The welcome card now says "This is your whole woodland", not "This is an overhead view", because the page opens in the angled view.

## Decisions

- **Finishing with no Crop Trees is allowed.** The card says so honestly: "You have no Crop Trees in this half yet. You can finish with none. This half will then have no Crop Trees to release. You can choose some at a later review." Blocking it would be a hidden quota.
- **A Crop Tree without a rival is fine.** The card counts it, says "That is fine if the crown already has room", and offers to show it.
- **Any Habitat Tree in Rack 2 completes card 11.** R2-13 is only the example.
- **Carrying out the first thinning no longer checks each Rack 1 Crop Tree for a felled rival.** That check would have trapped a player who chose fewer. Rack 2 still needs a thinning, by Extend or by hand.
- **History stays open to players who look for it.** Only the prompts, tips and highlights moved.
- **3D walk objective.** The message keeps its shape. Targets went from 4 and 4 to 1 and 1. The server also accepts 0, but the 3D guide shows its second-half coaching only when the Crop Tree target is above 0. The title is now "Pass your map marks, then choose Crop Trees in the unmarked half and pick rivals to fell".

## Older saves

| Saved at | What happens now |
|---|---|
| Stage 1 opened, nothing done | starts at the new first card |
| Any later Stage 1 card | stays on that card; new cards before it count as passed |
| Extend card, R2-13 not yet inspected | stays there; Extend still asks for the inspection, and the card says to do it first |
| Removed History card (Year 4) | goes to the first Review Snapshot card |
| Stage 1 finished | stays finished |

## Checks

All run on `e52c16cac436edfde18eb2b13e1e5fc2d40ee03b`, on Linux. "Base" is `374232c5`, untouched.

| Check | Result | Base |
|---|---|---|
| Release build of `SitkaP1.Ui.csproj`, SDK 8.0.133 | 0 warnings, 0 errors | same |
| `module-graph.mjs` | PASS: 55 modules, acyclic, 1 module script tag | same |
| New `pacing.test.mjs` | 27 of 27 pass | first 16 tests: 2 pass, 14 fail |
| All `*.test.mjs` except B11 | 47 files: 197 pass, 0 fail, 1 skipped | 46 files: 170 pass, 0 fail, 1 skipped |
| B11 stands test | 4 of 4 pass | 4 of 4 pass |

The skipped test needs original icon files that are not in the repository. On the second reviewed commit `766b775e`, 7 of the 27 pacing tests fail, as they should.

New Chromium run `drive-pacing.mjs`, with 0 console, page or HTTP errors, except one expected answer in `panel`:

| Variant | 1920x1080 | 1280x720 |
|---|---|---|
| `few`: 1 Crop Tree in the first half, none in the second; an old save on the removed History card; to the first History prompt | 50 of 50 | 50 of 50 |
| `many`: 10 Crop Trees in Rack 1; to the first History prompt | 48 of 48 | 48 of 48 |
| `old`: an older save resumed on the Extend card; inspect R2-13, then apply | 35 of 35 | 35 of 35 |
| `empty`: Rack 1 left with nothing; Rack 2 by hand; through Year 4 into Stage 2 | 47 of 47 | 47 of 47 |
| `nearby`: the Extend card as the woodland changes under it | 49 of 49 | 49 of 49 |
| `nothing` (R2-1): Extend offers felling, then nothing; panel closed, Edit plan, reload, Rack 1 felled | 49 of 49 | 49 of 49 |
| `panel` (R2-1): another source rack, and Rack 2 not ticked | 38 of 38 | 38 of 38 |
| `dropped` (R2-2): the last Rack 2 tree taken out of the plan | 51 of 51 | 51 of 51 |
| `later` (R2-2): Rack 1 felled alone, then a year; first review at Year 5 | 49 of 49 | 49 of 49 |
| `empty offscreen`: Snapshot moved off the screen, must fail | 39 passed, 3 failed | 39 passed, 3 failed |
| `empty transparent`: Snapshot faded with `filter: opacity(0)`, must fail | 39 passed, 3 failed | 39 passed, 3 failed |

In `panel` the player picks Rack 2 as the source. It has no felling, so the engine refuses with one HTTP 409, which the browser logs. The driver requires exactly that one answer, from that one address, and nothing else. The other routes still allow no errors at all.

Existing Chromium drivers, run at both sizes:

| Driver | 1920x1080 | 1280x720 |
|---|---|---|
| `walk-rack/drive-flow-a` (with and without the 3D bridge) | 2 of 2 | 2 of 2 |
| `s1-final-behaviour` | 56 of 56 | 56 of 56 |
| `s1-save-continuity` | 86 of 86 | 86 of 86 |
| `map-welcome-intro` | 70 of 70 | 70 of 70 |
| `trackb-tutorial-loader` | 2 of 2 | 2 of 2 |
| `tutorial-s1-50yr`, played to Year 50 | pass | pass |
| `walk-rack/drive-walk` | pass | pass |
| `walk-rack/drive-walk-focus` | 9 of 9 | known HTTP 409 from `api/multi/competition` on the first run, 9 of 9 on the rerun |
| `playtest-r3-20261223` (one run covers both) | 86 of 86 | |

Failures seen earlier in this job, before Repair 1, all since passed: `playtest-r3` once missed its toast timing with two browsers running, as the base did once; `drive-trackb` once checked the finish button while the card was redrawing, and now reads the button on the page at that moment.

### Drivers that already fail on the base

These are out of date from earlier work. They were left alone and were not run on this branch: `floating-tutorial-ux`, `stage1-playtest-polish`, `wave4-stage1-fixes`, `wave4-cleanup`, `tutorial-stage1-ladder`, `tutorial-flow-fix`, `tutorial-part1-ui`, `ui-redesign`, `intro-scen1-order` (their `drive-*.mjs` files). Most wait for a step or a button that no longer exists.

### Existing tests changed, and why

| Test | Change |
|---|---|
| `tutorial-s1-50yr/stages`, `wave3`, `wave4`, `stage1-polish`, `tutorial-planting/chapter2`, `playtest-r3` unit, `playtest-fixes`, `map-welcome` | new step order, count of 15 and new wording |
| `walk-rack/flow-a.test` | the quota test became a test of the plain counts; objective targets 1 and 1 |
| `s1-final-behaviour/history-progress` | rewritten: it proved the Year 4 History card, which is gone; it now proves older saves leave it safely |
| `encyclopedia` | one documented exception for the link `01-reading-releasing/historyOpen`, whose step is gone |
| `s1-starter-wolf-tree/mark-wording` | compares with lesson commit `4d477695`. That commit must stay in the history, so merge, do not squash |
| `shared/opening-flow.mjs` and the drivers above | pass the two new cards, press the finish button, protect R2-13 on its own card, meet the Review Snapshot at Year 4 |

## Outside this job's files, for follow-up

- **3D walk.** Unity will still say "map needs 1", still asks for a rival for each Crop Tree, and still has its own "carry on until no amber rings are left" line. The player can always leave with Esc, then Return. This needs a Unity change.
- The locked Apply button in the Extend panel looks almost the same as a working one: still bright yellow. The cards no longer send players to it, but a clearer locked style in `multi.css` would help.
- `panels/work-plan.js` still holds back Apply until R2-13 is inspected, on step `rack2-thinning`. New players never meet it, because R2-13 or another tree is already protected. Older saves still can.
- The Work Plan panel's own heading says "recorded in History" after the first thinning. It is a label, not a prompt.
- With no Crop Trees at all, the Year 4 card still says "Your released Crop Trees now have time to put on diameter". Small, and left alone in Repair 1.
- Now unused: the `historyOpen` entries in `encyclopedia/links.js` and `main.js`, and `hooks.rack1HalfCandidatesLeft` in `main.js`.
- Stage 2 still asks for at least two rivals in its follow-up thinning. The request was about the four Crop Trees, so this was left alone.
- If a player adds map marks after a 3D walk, the "marks added" message counts the walk's marks too. That was already so.

## Not tested

- Unity, the real 3D walk, Windows and the desktop app. The 3D side was played by the drivers through the real bridge.
- A person new to the game playing it.
- The new Rack 2 cards inside the desktop app. They were played in the browser only.
- Skipped as instructed: Core.Tests, Phase1Save.Tests, selftest.sh, the full 2d-gate.sh.

## Screenshots

- [Overhead card, 1920x1080](screenshots/01-overhead-view-1920.webp)
- [Rack 1 with no set number, 1280x720](screenshots/02-rack1-no-quota-1280.webp)
- [Habitat Tree for Rack 2, 1280x720](screenshots/03-rack2-habitat-1280.webp)
- [Extend Treatment on its own, 1920x1080](screenshots/04-rack2-extend-1920.webp)
- [First review, Snapshot only, 1280x720](screenshots/05-first-review-snapshot-1280.webp)
- [First History prompt at Year 8, 1920x1080](screenshots/06-first-history-year8-1920.webp)
- [Rack 2 by hand when Rack 1 has nothing to copy, 1280x720](screenshots/07-rack2-by-hand-1280.webp)
- [Plan approved too early, 1920x1080](screenshots/08-plan-approved-1920.webp)
- [Extend has nothing to suggest, 1920x1080](screenshots/09-extend-nothing-1920.webp)
- [Inspect R2-13 first, 1280x720](screenshots/10-inspect-first-1280.webp)
- [No Rack 2 tree left in the plan, 1280x720](screenshots/11-rack2-dropped-1280.webp)
