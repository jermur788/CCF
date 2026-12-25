# Sub-Job 2B: Scenario 1 tutorial and pacing

- Branch: `feat/multi-2d-s1-tutorial-pacing-20261225`, from `374232c54519220694cef5a5a32677eb6c6ea45c`
- Tested code commit: `3292f85de7e76b7f36e1f643fbfa7fca791c2471` (later commits change documents only)
- Status: ready for independent review. Not pushed or merged. Not checked in Unity or on Windows.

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

**15. Read your first Review Snapshot.** Four years have passed, and this is your first review. The Review Snapshot is open in Results on the right. If you closed it, choose Show me how to open it again. Follow the Recovery Line chart from before the cut, through the drop in basal area, to Year 4. Then compare Mean DBH gain and stems removed. How much crown space has opened up?

**Stage 3, card 1. Open History, then carry out the third thinning.** You have finished two review cycles, so there is now real change to look back on. Open History and review both thinnings. Under Then vs. Now, see how your first Crop Tree has grown since Year 0. Then close History and check your Crop Trees with Tab. (The rest is as before.)

The welcome card now says "This is your whole woodland", not "This is an overhead view", because the page opens in the angled view.

## Decisions

- **Finishing with no Crop Trees is allowed.** The card says so honestly: "You have no Crop Trees in this half yet. You can finish with none. This half will then have no Crop Trees to release in this thinning. You can choose some at a later review." Blocking it would be a hidden quota.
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
| Extend card, R2-13 not yet inspected | stays there; Extend still asks for the inspection, and Show me how explains it |
| Removed History card (Year 4) | goes to the first Review Snapshot card |
| Stage 1 finished | stays finished |

## Checks

All run on `3292f85de7e76b7f36e1f643fbfa7fca791c2471`, on Linux. "Base" is `374232c5`, untouched.

| Check | Result | Base |
|---|---|---|
| Release build of `SitkaP1.Ui.csproj`, SDK 8.0.133 | 0 warnings, 0 errors | same |
| `module-graph.mjs` | PASS: 55 modules, acyclic, 1 module script tag | same |
| New `pacing.test.mjs` | 16 of 16 pass | 2 pass, 14 fail |
| All `*.test.mjs` except B11 | 47 files: 186 pass, 0 fail, 1 skipped | 46 files: 170 pass, 0 fail, 1 skipped |
| B11 stands test | 4 of 4 pass | 4 of 4 pass |

The skipped test needs original icon files that are not in the repository.

New Chromium run `drive-pacing.mjs`, from the start to the first History prompt, with 0 console, page or HTTP errors:

| Variant | 1920x1080 | 1280x720 |
|---|---|---|
| `few`: 1 Crop Tree in the first half, none in the second; also an old save on the removed History card | 41 of 41 | 41 of 41 |
| `many`: 10 Crop Trees in Rack 1 | 40 of 40 | 40 of 40 |
| `old`: an older save resumed on the Extend card | 31 of 31 | 31 of 31 |

Existing Chromium drivers, updated and run at both sizes:

| Driver | 1920x1080 | 1280x720 |
|---|---|---|
| `walk-rack/drive-flow-a` (with and without the 3D bridge) | 2 of 2 | 2 of 2 |
| `s1-final-behaviour` | 56 of 56 | 56 of 56 |
| `s1-save-continuity` | 86 of 86 | 86 of 86 |
| `map-welcome-intro` | 70 of 70 | 70 of 70 |
| `trackb-tutorial-loader` | 2 of 2 | 2 of 2 |
| `tutorial-s1-50yr`, played to Year 50 | pass | pass |
| `walk-rack/drive-walk` | pass | pass |
| `walk-rack/drive-walk-focus` | 9 of 9 | 9 of 9 |
| `playtest-r3-20261223` (one run covers both) | 86 of 86 | |

Three failures on earlier runs, all since passed:

- `drive-walk-focus` once hit the known HTTP 409 from `api/multi/competition`.
- `playtest-r3` once missed its toast timing with two browsers running. The base did the same once.
- `drive-trackb` once checked the finish button while the card was redrawing. The screenshot showed the button in plain view. The driver now reads the button on the page at that moment and asks for the same thing.

### Drivers that already fail on the base

These are out of date from earlier work. They were left alone and were not run on this branch: `floating-tutorial-ux`, `stage1-playtest-polish`, `wave4-stage1-fixes`, `wave4-cleanup`, `tutorial-stage1-ladder`, `tutorial-flow-fix`, `tutorial-part1-ui`, `ui-redesign`, `intro-scen1-order` (their `drive-*.mjs` files). Most wait for a step or a button that no longer exists.

### Existing tests changed, and why

| Test | Change |
|---|---|
| `tutorial-s1-50yr/stages`, `wave3`, `wave4`, `stage1-polish`, `tutorial-planting/chapter2`, `playtest-r3` unit, `playtest-fixes`, `map-welcome` | new step order, count of 15 and new wording |
| `walk-rack/flow-a.test` | the quota test became a test of the plain counts; objective targets 1 and 1 |
| `s1-final-behaviour/history-progress` | rewritten: it proved the Year 4 History card, which is gone; it now proves older saves leave it safely |
| `encyclopedia` | one documented exception for the link `01-reading-releasing/historyOpen`, whose step is gone |
| `s1-starter-wolf-tree/mark-wording` | compares with lesson commit `177705d5`. That commit must stay in the history, so merge, do not squash |
| `shared/opening-flow.mjs` and the drivers above | pass the two new cards, press the finish button, protect R2-13 on its own card, meet the Review Snapshot at Year 4 |

## Outside this job's files, for follow-up

- **3D walk.** Unity will still say "map needs 1", still asks for a rival for each Crop Tree, and still has its own "carry on until no amber rings are left" line. The player can always leave with Esc, then Return. This needs a Unity change.
- `panels/work-plan.js` still holds back Apply until R2-13 is inspected, on step `rack2-thinning`. New players never meet it, because R2-13 or another tree is already protected. Older saves still can.
- The Work Plan panel's own heading says "recorded in History" after the first thinning. It is a label, not a prompt.
- Now unused: the `historyOpen` entries in `encyclopedia/links.js` and `main.js`, and `hooks.rack1HalfCandidatesLeft` in `main.js`.
- Stage 2 still asks for at least two rivals in its follow-up thinning. The request was about the four Crop Trees, so this was left alone.
- If a player adds map marks after a 3D walk, the "marks added" message counts the walk's marks too. That was already so.

## Not tested

- Unity, the real 3D walk, Windows and the desktop app. The 3D side was played by the drivers through the real bridge.
- A person new to the game playing it.
- Skipped as instructed: Core.Tests, Phase1Save.Tests, selftest.sh, the full 2d-gate.sh.

## Screenshots

- [Overhead card, 1920x1080](screenshots/01-overhead-view-1920.webp)
- [Rack 1 with no set number, 1280x720](screenshots/02-rack1-no-quota-1280.webp)
- [Habitat Tree for Rack 2, 1280x720](screenshots/03-rack2-habitat-1280.webp)
- [Extend Treatment on its own, 1920x1080](screenshots/04-rack2-extend-1920.webp)
- [First review, Snapshot only, 1280x720](screenshots/05-first-review-snapshot-1280.webp)
- [First History prompt at Year 8, 1920x1080](screenshots/06-first-history-year8-1920.webp)
