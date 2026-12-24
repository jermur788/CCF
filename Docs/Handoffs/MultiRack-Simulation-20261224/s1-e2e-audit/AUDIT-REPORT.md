# Scenario 1, played start to finish: is it ready for Windows packaging?

## Owner Summary

**Verdict: nearly. Fix one fault first, then package.**

Scenario 1 can be played from the opening screen to "Scenario 1 complete" at Year 50 at both screen sizes, 1920x1080 and 1280x720. Marking, inspection, felling, Extend Treatment, planting, time and History all worked. Finishing it unlocked the Woodland Builder. The played runs produced no page errors, console errors or server errors.

The fault to fix first affects a player who comes back to a saved game. If they press **Continue Scenario 1** within about a second of the menu appearing, the game opens a brand-new Year 0 woodland instead of offering their save. It looks as if their progress has gone. The save itself is not harmed, and Menu > Load brings it back.

Calling this a blocker is my judgement. It loses no data, but returning players will meet it often because it happens on a normal, quick click.

### Blocker

1. **Continue pressed quickly opens the wrong woodland.** The lesson card says "Stage 3" while the woodland behind it is an untouched Year 0.

### Polish

2. **The lesson card is missing after loading a Stage 4 save.** The player gets their woodland but no instructions. Menu > Continue Scenario 1 brings the card back. I would fix this together with number 1.
3. **Growth figures restart when a save is loaded.** A Year 4 save shows "Start · year 4: 22.7 cm, Now · year 4: 22.7 cm", so the Stage 2 step that asks the player to check growth shows none. "Since Thinning 1" also restarts its count. History still has the Year 0 figures.
4. **Internal codes and programmer wording are visible.** The worst places are History's "Detailed records", the planting lines in the Work Plan, and the message shown after every load: "the session has a new authority, so every earlier token is refused."
5. **"Apply Marks & Stage Removals" looks ready when it is switched off.** It only works after Inspect R2-13. A line above says so, but the button keeps its full bright colour.
6. **"Added 2 trees to the Fell plan … as pending (not felled)" stays on screen after those trees have been felled.**
7. **Some text is cut short at 1280x720.** "Added 1 tree to the Fell plan" shows as "Added 1 tree t…", and the lesson title is cut while the Encyclopedia is open.
8. **The Tree list is wider than its panel at both sizes**, so its last columns need sideways scrolling.
9. **The same plan shows two reductions:** 7.6 % in the Work Plan and 7.7% on the lesson card.
10. **A few labels are confusing**, for example "Approve whole two-rack Work Plan — 0 trees felled · 18 orders" and "Not approved yet (zero ecology changed)".

### Observation

11. The audit brief called the safe default tool "Inspect Ground". The live game calls it **Select Tree**, and its own documentation agrees. The safe default works; only the brief's name differs.
12. Stage 3's first card says "Carry out the third thinning before planting", but Continue is offered without doing it.
13. The Spot-clear tick stays on for the next sapling unless the player clears it.
14. The welcome card talks about an overhead view, but the map opens at an angle.
15. Notices stay over the top of the map until dismissed. At 1280x720 they cover a good part of it.
16. "Avg diameter 20.2 cm" and "Mean DBH 20.4 cm" are two different kinds of average, shown without explanation outside History.

## What was tested

- Code: commit `57bc6c9626f13052781c5bdd18463dd2a8293fe1` (approved inspector branch on top of `integration/2d-sim` `fdb5702bbb44ce74dc2ee677932dd3209c042ce0`), existing Release build, no tracked file changed.
- Headless Chromium on Linux, driven by a temporary Playwright script with real clicks and key presses. Page internals were used only to read state and find trees.
- The arc was split into eight parts per size. Each part loaded the previous part's save in a new game session. That is how snags 1 to 3 came to light.

## Results by step

| # | Step | 1920x1080 | 1280x720 |
|---|---|---|---|
| 1 | Loading veil and Morozov quote, then the menu | Pass | Pass |
| 2 | Start, Scenario 1 briefing (and Back) | Pass | Pass |
| 3 | "Welcome to the Woodland Map", then Step 1 of 13 | Pass | Pass |
| 4 | Restart asks first, then gives a clean Year 0 | Pass | Pass |
| 5 | Select and inspect a Sitka spruce: portrait, whole title "Rack 1 · Tree 122", measurements | Pass | Pass |
| 6 | Crop Candidates on and off | Pass | Pass |
| 7 | Mark Crop Trees; five rivals ranked 1 to 5 | Pass | Pass |
| 8 | Habitat Tree, including the "Fell a Habitat Tree?" question | Pass | Pass |
| 9 | Overhead (T) and reset (R) | Pass | Pass |
| 10 | "Auto-switch to Fell" setting survives a reload | Pass | Pass |
| 11 | Queue rival fellings in Rack 1 | Pass | Pass |
| 12 | Extend Treatment into Rack 2 (9 Crop, 1 Habitat, 9 removals) | Pass | Pass |
| 13 | "Apply" button looks off while it is off | **Fail** (5) | **Fail** (5) |
| 14 | Approve, Execute: exactly the 18 planned trees felled, 123 + 123 became 114 + 114 | Pass | Pass |
| 15 | Advance to Year 4 and Year 8 | Pass | Pass |
| 16 | Regeneration lens opens on the safe default (Select Tree) | Pass | Pass |
| 17 | Inspect ground light in a gap | Pass | Pass |
| 18 | Queue sheltered oak with Spot Clear and sheltered beech | Pass | Pass |
| 19 | Approve, Execute, advance to Year 12; saplings alive and sheltered | Pass | Pass |
| 20 | History overview and year view in plain English | Pass | Pass |
| 21 | History "Detailed records" free of internal codes | **Fail** (4) | **Fail** (4) |
| 22 | Main text not cut short | Pass | **Fail** (7) |
| 23 | No sideways scrolling: page itself never scrolls, Tree list does | **Fail** (8) | **Fail** (8) |
| 24 | Stages 4 and 5 to Year 50, "Scenario 1 complete", Woodland Builder unlocked | Pass | Pass |
| 25 | Continue a saved game from the menu, pressed quickly | **Fail** (1) | **Fail** (1) |
| 26 | Lesson card present after loading a Stage 4 save | **Fail** (2) | **Fail** (2) |
| 27 | No console, page or server errors | Pass | Pass |
| | **Total** | **22 pass, 5 fail** | **21 pass, 6 fail** |

Numbers in brackets are the snags above. The script's own automatic checks came to 152 pass, 3 fail at 1920x1080 and 147 pass, 8 fail at 1280x720. Those totals differ from the table because one snag can fail several checks, and snags 1 and 4 were judged from separate trials and by reading the screens.

"Racks" and "extraction racks" were the words used on the screens I read. I did not see "corridor".

In step 17 the ground I read was "Moderate" (light index about 0.6), just under the game's "Bright" band, which starts at 0.65.

## How to reproduce each snag

1. **Continue too soon.** Play into Stage 2 or later and save. Close and reopen the game, click quickly through the intro, and press Continue Scenario 1 as soon as the menu appears. Expected: the saved-games list. Actual: a Year 0 woodland.

   | When Continue was pressed | Wrong woodland |
   |---|---|
   | At once | 1 of 4 |
   | 0.3 s after the menu appeared | 4 of 4 |
   | 1 s after | 0 of 2 |
   | 1 s after, with the saved-games check slowed by 3 s | 2 of 2 |

   Cause: the menu lets Continue be pressed before the game has finished checking for saves (`main.js`, `onScenarioOneClick` and `scenarioOneNeedsLoad`). That check finished about 2 seconds after the page opened here. A slower Windows disk could widen the window; I did not measure that. The driver-sweep branch does not appear to change this code.
2. **Missing Stage 4 card.** Save during Stage 4, reopen the game, wait, press Continue, load the save. The opening Year 0 woodland trips the "Advance to Year …" gate for Stage 4, which pauses the lesson before the save has loaded (`tutorial/runner.js`, `stageFourWait`). Stage 3 and Stage 5 saves kept their card. The same code is on the driver-sweep branch.
3. **Growth restarts.** Load a Year 4 save, press Tab to select a Crop Tree, and read Diameter growth. In the status bar, "since Thinning 1" appears after the third thinning if a save was loaded in between.
4. **Codes and wording.** After planting, open History > Year 8 > Detailed records: `P2W0001`, `PJ0001`, `SpotClear`, `WholeWoodland`, "act/prom/dead". Planted saplings are titled "PJ0001 · Sessile oak". More > Details also shows technical names such as `MA-A` and `M_i`, but that page is meant to be technical. For the load message, load any save.
5. **Apply button.** Stage 1, step 9: open Extend and look at the button before pressing Inspect R2-13.
6. **Stale "Added" message.** Tick two rivals, add them, Approve, Execute, then return to the Tree tab with the same tree selected.
7. **Cut text.** At 1280x720 add one rival to the Fell plan; separately, open the Encyclopedia during a lesson.
8. **Tree list.** More > Tree list.
9. **Two reductions.** Stage 1, step 10: compare the Work Plan panel with the lesson card. The Work Plan cuts the number down to one decimal on purpose; the card rounds it.
10. **Labels.** Work Plan tab with orders waiting for approval.

## What was not tested

- Windows, Edge, the launcher and Unity were **not run**. "Walk This Rack in 3D" was only checked in a plain browser, where it correctly says it needs the desktop app.
- Keyboard focus after a 3D walk, which needs the desktop app. The brief lists this as already fixed on the driver-sweep branch.
- One unbroken sitting from Year 0 to Year 50 without loading a save.
- Scrollbar appearance: the test browser hides scrollbars.
- Speed on a normal graphics card, sound, other browsers and other screen sizes.
- Stage 5 reloading was checked at 1280x720 only.

## Screenshots

| Screen | 1920x1080 | 1280x720 |
|---|---|---|
| Opening and quote | [view](screenshots/1920-01-opening-quote.png) | [view](screenshots/1280-01-opening-quote.png) |
| Briefing | [view](screenshots/1920-02-briefing.png) | [view](screenshots/1280-02-briefing.png) |
| Welcome card | [view](screenshots/1920-03-welcome.png) | [view](screenshots/1280-03-welcome.png) |
| Inspecting Tree 99 | [view](screenshots/1920-04-crop-r1-99.png) | [view](screenshots/1280-04-crop-r1-99.png) |
| Habitat Tree marked | [view](screenshots/1920-05-habitat-marked.png) | [view](screenshots/1280-05-habitat-marked.png) |
| Overhead view (snag 7 at 1280) | [view](screenshots/1920-06-overhead-scan.png) | [view](screenshots/1280-06-overhead-scan.png) |
| Extend Treatment (snag 5) | [view](screenshots/1920-07-extend.png) | [view](screenshots/1280-07-extend.png) |
| Work Plan for both racks (snags 9, 10) | [view](screenshots/1920-08-plan-both-racks.png) | [view](screenshots/1280-08-plan-both-racks.png) |
| Regeneration lens (snag 6) | [view](screenshots/1920-09-regeneration-lens.png) | [view](screenshots/1280-09-regeneration-lens.png) |
| Planting in the Work Plan (snag 4) | [view](screenshots/1920-10-planting-plan.png) | [view](screenshots/1280-10-planting-plan.png) |
| History, planting year | [view](screenshots/1920-11-history-planting-year.png) | [view](screenshots/1280-11-history-planting-year.png) |
| History, Detailed records (snag 4) | [view](screenshots/1920-12-history-details.png) | [view](screenshots/1280-12-history-details.png) |
| Scenario 1 complete | [view](screenshots/1920-13-scenario-complete.png) | [view](screenshots/1280-13-scenario-complete.png) |
| Continue pressed too soon (snag 1) | [view](screenshots/1920-14-continue-too-soon.png) | [view](screenshots/1280-14-continue-too-soon.png) |
