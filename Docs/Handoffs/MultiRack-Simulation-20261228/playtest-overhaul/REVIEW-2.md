# Second independent review: 2D playtest overhaul, repair only

- Commit reviewed: `f8031b47e881f3d5da8225f4fd727cffd6bd2bc6` (confirmed before and after; tracked files clean). Repair diff `1615ae676..f8031b47e`.
- Reviewer: Claude Opus 5.6, medium. No product changes made. `LAB` = `Tools/MultiRackSitkaP1Lab`.

Both blockers are cleared. I found no new blocking problem.

## B1. Learning cards ending early: CLEARED

I replayed the first review's steps in a headless browser. Each route below ran at both 1280x720 and 1920x1080.

| Card | Result |
|---|---|
| `follow-up` | Stays through three Tabs, one Shift+Tab, a tree search and a reload. Its button moves on once an earlier Crop Tree is selected. |
| `review` | Stays through two Tabs and a search. Continue moves on once. |
| `wave2`, real sample | Stays when Extend opens, when the preview is ready, when Work Plan opens, when Apply fails and after a reload. A successful Apply by keyboard moves on once. |
| `wave2`, nothing to extend | Apply is disabled and the card says why. Continue moves on. |
| `stand-scan` | Stays when Apply opens Work Plan by itself. Clicking Work Plan then moves on, even though that panel is already open. |
| `inspect-gap` | Stays after one square and after the same square again. A different square moves on once. Continue works after one square. |
| `inspect-gap`, reload between squares | The card is kept and the first square is forgotten. Two more squares, or one and Continue, finish it. |

**The owner's requirement still holds.** Overhead, the Rack tab, Work Plan and Overlays each moved their card on without a confirmation click. Overhead, Rack and Overlays were tried by mouse and by keyboard; Work Plan by mouse here and by Shift+R in the builder's driver. Double-clicking the Rack tab or Continue did not skip a card. Pressing Overhead when it is already on still works.

**Rule audit** (`src/Ui/multi/tutorial/runner.js:493-506`). I compared every automatic rule with its card text. No remaining rule ends a card before its named control has been used. Some Stage 4 and Scenario 2 cards went back to Continue. In each, opening the panel is only the start of the task, so I agree with the change.

## B2. Oak and beech light needs: CLEARED

The card and the Plant panel now share one text, shown for both species and in both lenses:

> Choose Moderate or Bright for sessile oak. European beech can grow in Low light and grows faster in Moderate light. Very shaded is poor for both. If every square is Very shaded, you can still try a sheltered beech where there's room. It may die.

- **Labels:** they match Inspect Cell exactly (`src/Ui/multi/store.js:577`).
- **True to the engine:** oak grows at about 70% of full rate at 0.35 and 100% from 0.50. Beech grows at 35% at 0.10 and 100% from 0.35. Below about 0.05, beech has a 20% yearly chance of dying from shade.
- **No impossible hunt:** the Year 8 tutorial woodland had 18 Moderate, 14 Low, 224 Very shaded and no Bright squares. The text accepts Moderate and gives a fallback when everything is Very shaded.
- **No dead end:** a sheltered beech could be queued and finished the card. Squares without room were refused with a clear message.

## New findings

No blocking findings. Notes only:

- **N1.** At 1280x720 in Regeneration, the planting card is taller than its box (507 px of text in 257 px). The light advice shows first and the "choose Plant..." instructions need a scroll. Nothing is lost, and the Plant panel shows the advice too. Putting the instructions first would help. `src/Ui/multi/tutorial/lessons/02-next-generation.js:22`
- **N2.** After a refused square, the card shows only the "no room" message. The light advice stays visible in the Plant panel. `runner.js:1487`

## Can the tests fail?

Yes. Each fault was tried in a scratch copy and failed at the matching card:

| Fault put back | Caught by |
|---|---|
| All six changed product files returned to `1615ae676` | New driver (at `follow-up`) and all four updated Node files |
| Opening Extend ends `wave2` | New driver |
| One square ends `inspect-gap` | New driver |
| Apply signals before it opens Work Plan, skipping `stand-scan` | New driver |

I read every test change. None was weakened. Two exact-text checks became pattern checks because the wording moved to shared text, and they still require all the light labels.

## What I ran

| Check | Result |
|---|---|
| New driver, 1280 and 1920 | 73/73 each, no console, page or HTTP errors |
| Affected Node suites | 204 passed, 0 failed, 1 skipped |
| Reshuffle driver at 1280, `browser` and `fewer` | 117/117 and 44/44 |
| Pacing driver at 1280, `few` | 31/31 |
| My own playthrough, two routes at both sizes | All B1 and B2 steps passed; a sample of screenshots inspected |

My first probe runs stopped on mistakes in my own script (a missed button press, the introduction after a reload, and a wrong tick-box name). I corrected these and re-ran both routes to the end. The only errors were expected: one forced Apply failure, and refusals for squares without room.

## Not tested

- Unity, the real 3D walk and the Windows launcher.
- A full Scenario 2 playthrough in the browser. Its rules were checked by Node tests and by reading the code.
- A woodland where every square is Very shaded. I checked the parts instead: Continue after a Very shaded square, the fallback text, and a completed beech planting.
- An Apply refused by the server's own rules. I forced a lost connection instead; both skip the success step.
- Release build, module graph and Core Crop tests on the reviewed copy (left to the coordinator), and the Flow A, map-entry, R3, final-behaviour and satellite drivers (builder's results).

INTEGRATION DECISION: APPROVED
