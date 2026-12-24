# Scenario 1, played start to finish: is it ready for Windows packaging?

## Owner Summary

**Verdict: HOLD FOR BLOCKERS.** There is one blocker. Fix it, then package.

Scenario 1 can be played all the way through, from the opening screen to "Scenario 1 complete" at Year 50. I did this at both screen sizes, 1920x1080 and 1280x720. Marking, felling, Extend Treatment, planting, moving time forward and History all worked. There were no errors of any kind behind the scenes.

The blocker affects players who come back to a saved game. If they press **Continue Scenario 1** soon after the menu appears, they can get an untouched Year 0 woodland instead of their save. It looks as if their work is gone. The save is not harmed.

The more saves a player has, the worse it gets. With one save it was rare and only happened to a very fast player. With 10 or 20 saves it happened in 11 of 12 tries at a normal pace.

Calling this a blocker is my judgement, because no saved work is lost. I chose it because it hits the most regular players hardest, and a new woodland where your own should be is alarming.

### Blockers

**B1. Continue Scenario 1 can open the wrong woodland.** The menu offers Continue before the game has finished checking for saves.

- **To see it:** have 10 or more saved games, with the last lesson in Stage 3. Close the game and open it again. Click through the three opening pages at a normal pace. Press **Continue Scenario 1** about half a second after the menu appears.
- **Expected:** the list of saved games.
- **What happens:** a Year 0 woodland opens behind the card "Stage 3 · Step 7 of 8".
- **Way out for the player:** Menu > Load / Continue Save, then load the save. The woodland and lesson card come back.
- **Pictures:** [1920x1080](screenshots/1920-24-continue-too-soon.jpg), [1280x720](screenshots/1280-24-continue-too-soon.jpg)

| Saves | How Continue was pressed | Wrong woodland |
|---|---|---|
| 1 | Normal pace, half a second after the menu appears | 0 of 6 |
| 1 | Same or a little faster, on a computer slowed down six times | 0 of 12 |
| 1 | Clicking through very fast (Continue 0 to 1 second after the menu) | 4 of 24 |
| 10 | Normal pace, half a second after the menu appears | 5 of 6 |
| 20 | Normal pace, half a second after the menu appears | 6 of 6 |

On this computer a player with 10 saves had to wait about 0.6 seconds after the menu appeared. With 20 saves it was more than 3 seconds. The saves were copies of one Year 12 save. I also slowed the save check by 3 seconds on purpose, with one save: 4 of 4 went wrong. That confirms the cause.

### Polish

**P1. The lesson card is missing after loading a Stage 4 save.** I would fix this together with B1.
- **To see it:** save during Stage 4, close and reopen the game, wait, press Continue Scenario 1 and load that save.
- **What happens:** the woodland opens with no instructions. Menu > Continue Scenario 1 brings the card back.
- **Pictures:** [1920x1080](screenshots/1920-25-after-load.jpg), [1280x720](screenshots/1280-25-after-load.jpg)

**P2. Growth figures start again after a load.**
- **To see it:** load a Year 12 save and select Rack 1, Tree 99.
- **What happens:** the panel says "Start · year 12: 31.9 cm" and "Now · year 12: 31.9 cm", so it shows no growth. This tree was 26.2 cm in Year 0. History still has the right figures.
- **Pictures:** [1920x1080](screenshots/1920-25-after-load.jpg), [1280x720](screenshots/1280-25-after-load.jpg)

**P3. Internal codes and programmer wording are on show.**
- **History:** open Year 8 after planting and scroll to "Detailed records". It shows PJ0001, P2W0001, S-JPJ0001, SP0001 and "SpotClear". [1920x1080](screenshots/1920-19-history-codes.jpg), [1280x720](screenshots/1280-19-history-codes.jpg)
- **Work Plan:** queue a sapling and open Pending Tree Orders. It shows "P2W0001" and "SpotClear". [Close-up](screenshots/closeup-d-work-plan-codes.jpg)
- **Sapling panel:** select a planted oak. Its title is "PJ0001 · Sessile oak". [Picture](screenshots/1280-17-oak-year-12.jpg)
- **Load message:** load any save and open "All alerts". It says "the session has a new authority, so every earlier token is refused". [Picture](screenshots/1280-26-load-message.jpg)
- **More > Details:** the heading is "Woodland structure (M_i & T_i)", and the text mentions "Null values" and "PJ saplings".

**P4. The "Inspect Cell" button cannot be read during its own lesson.**
- **To see it:** go to Stage 3, step 3, "Read the light on the forest floor", and choose Inspect Cell.
- **What happens:** the words turn dark on a dark background. It happens at both sizes.
- **Pictures:** [close-up](screenshots/closeup-a-inspect-cell-button.jpg), [whole screen](screenshots/1920-15-bright-gap.jpg)

**P5. "Apply Marks & Stage Removals" looks ready when it is switched off.**
- **To see it:** open Extend Treatment in Stage 1 and look at the button before pressing Inspect R2-13.
- **What happens:** the button is full bright yellow, but pressing it does nothing. A small line above explains why.
- **Pictures:** [close-up](screenshots/closeup-b-highlight-over-text.jpg), [whole screen](screenshots/1920-10-extend-treatment.jpg)

**P6. The yellow lesson highlight covers the words next to it.**
- **To see it:** the same Extend Treatment screen. The box around "Inspect R2-13" touches the end of "Forked stem" at both sizes. At 1280x720 it also happens around "Retain as Crop Tree" and "Designate as Habitat Tree".
- **Pictures:** [close-up](screenshots/closeup-b-highlight-over-text.jpg), [Tree Inspector](screenshots/1280-05-inspector-tree-99.jpg)

**P7. An old message stays after the work is done.**
- **To see it:** in Stage 2, add a rival to the Fell plan, then approve, execute and look at the Tree panel again.
- **What happens:** it still says the tree was added "as pending (not felled)", although it has been felled.
- **Pictures:** [1920x1080](screenshots/1920-13-stale-added-message.jpg), [1280x720](screenshots/1280-13-stale-added-message.jpg)

**P8. Two pieces of text are cut short at 1280x720.**
- Add one rival to the Fell plan: the message reads "Added 1 tree t…". [Close-up](screenshots/closeup-c-added-message-cut.jpg)
- Open the Encyclopedia during a lesson: the lesson title reads "Stage 4 · Step 2 of 8 · Waiti…". [Picture](screenshots/1280-23-encyclopedia.jpg)

**P9. The Tree list is wider than its panel.**
- **To see it:** open More > Tree list. The last columns need sideways scrolling at both sizes.
- **Pictures:** [1920x1080](screenshots/1920-22-tree-list.jpg), [1280x720](screenshots/1280-22-tree-list.jpg)

**P10. Some Work Plan wording is confusing.**
- **To see it:** open the Work Plan with 16 trees marked. The button says "Approve whole two-rack Work Plan — 0 trees felled · 16 orders". A player could read that as "this plan fells nothing".
- **Picture:** [Work Plan](screenshots/1280-11-work-plan-both-racks.jpg)

**P11. History's year list shows the tree count from before the felling.**
- **To see it:** open History after the Year 8 work. The list says "End stems: 223" for Year 8, but the year page says 214 trees were left after the work.
- **Picture:** [History, Year 8](screenshots/1280-18-history-year-8.jpg)

### Observations

These are small, or a matter of taste.

- **O1. The lesson's own light thinning does not make a bright gap.** The best spot reached a light score of 0.62, which the game calls "Moderate". Bright starts at 0.65. To get a bright gap I used the Stage 3 thinning to fell 9 trees together. To repeat: do only light thinnings, then use Inspect Cell in Stage 3. [Bright gap](screenshots/1920-15-bright-gap.jpg)
- **O2. Stage 3 can skip its thinning.** Its first card says to carry out the third thinning, but Continue is offered straight away.
- **O3. The Spot Clear tick stays on** for the next sapling. To repeat: queue an oak with Spot Clear, then start a beech.
- **O4. The welcome card says "overhead view", but the map opens at an angle.** [Welcome card](screenshots/1280-03-welcome-card.jpg)
- **O5. Notices sit over the map until dismissed.** To repeat: load a Year 12 save. [Picture](screenshots/1280-26-load-message.jpg)
- **O6. Two averages are shown without explanation.** At Year 0 the top bar says "Avg diameter 20.2 cm" and Extend Treatment says "Mean DBH 20.4 cm". They are different kinds of average.
- **O7. History has some technical wording outside "Detailed records"**: "2D DECISION → OUTCOME ARCHIVE" and "engine occupancy index". [Picture](screenshots/1280-20-history-year-50.jpg)
- **O8. Esc does not close History if the lesson card was clicked last.** Click inside History first, or use Close.
- **O9. The tree search suggests "R3-215"**, but Scenario 1 has only two racks. [Picture](screenshots/1280-03-welcome-card.jpg)
- **O10. Planting dates differ by a year.** After Year 8 planting, History says "planted in Year 8" and the sapling panel says "Planted for Year 9". [Sapling](screenshots/1280-17-oak-year-12.jpg)
- **O11. The label "Saved for the second half" is partly hidden** by the bottom bar at 1280x720. To repeat: press T in Stage 1 while marking the first half of Rack 1. [Picture](screenshots/1280-08-overhead-view.jpg)

## Results by step

| # | Step | 1920x1080 | 1280x720 |
|---|---|---|---|
| 1 | Loading screen, Morozov quote, same artwork on the opening page | Pass | Pass |
| 2 | Start, briefing, welcome card, Step 1 of 13 | Pass | Pass |
| 3 | Restart asks first, then gives a clean Year 0 | Pass | Pass |
| 4 | Select Rack 1 and open the Rack panel | Pass | Pass |
| 5 | Crop Candidates on and off | Pass | Pass |
| 6 | Tree Inspector: portrait, measurements, whole title | Pass | Pass |
| 7 | Mark a Crop Tree; five rivals ranked 1 to 5 | Pass | Pass |
| 8 | Mark a Habitat Tree; "Fell a Habitat Tree?" question works | Pass | Pass |
| 9 | Overhead view (T) and reset (R) | Pass | Pass |
| 10 | Auto-switch to Fell setting survives a reload, both on and off | Pass | Pass |
| 11 | Queue rival fellings in Rack 1 | Pass | Pass |
| 12 | Extend Treatment: preview and apply to Rack 2 | Pass | Pass |
| 13 | Apply button looks off while it is off | **Fail** (P5) | **Fail** (P5) |
| 14 | Work Plan: Approve, then Execute, with no extra pop-up | Pass | Pass |
| 15 | Only the planned trees were felled | Pass | Pass |
| 16 | Advance Year and Skip to Review | Pass | Pass |
| 17 | Regeneration lens opens on the safe tool, Select Tree | Pass | Pass |
| 18 | Find and read a bright gap | Pass | Pass |
| 19 | Queue oak and beech with 8-year shelters and one Spot Clear | Pass | Pass |
| 20 | Execute the planting; both saplings alive at Year 12 | Pass | Pass |
| 21 | History overview and year page can be read and fit the screen | Pass | Pass |
| 22 | History "Detailed records" free of internal codes | **Fail** (P3) | **Fail** (P3) |
| 23 | Work Plan and sapling panel free of internal codes | **Fail** (P3) | **Fail** (P3) |
| 24 | "Added" message clears after felling | **Fail** (P7) | **Fail** (P7) |
| 25 | Lesson highlight leaves buttons and nearby words readable | **Fail** (P4, P6) | **Fail** (P4, P6) |
| 26 | Messages and lesson titles not cut short | Pass | **Fail** (P8) |
| 27 | Tree list fits its panel | **Fail** (P9) | **Fail** (P9) |
| 28 | The page itself never scrolls sideways | Pass | Pass |
| 29 | Stages 4 and 5 to Year 50; Woodland Builder unlocked | Pass | Pass |
| 30 | Continue at a normal pace with 10 or more saves | **Fail** (B1) | **Fail** (B1) |
| 31 | Continue after waiting opens the saved games list | Pass | Pass |
| 32 | Lesson card present after loading a Stage 4 save | **Fail** (P1) | **Fail** (P1) |
| 33 | Growth figures correct after loading | **Fail** (P2) | **Fail** (P2) |
| 34 | No errors behind the scenes | Pass | Pass |
| | **Total** | **25 pass, 9 fail** | **24 pass, 10 fail** |

### Details worth knowing

- **Tree titles:** "Rack 1 · Tree 122" shows in full on one line at both sizes. It is not clipped. [1920x1080](screenshots/1920-06-inspector-tree-122.jpg), [1280x720](screenshots/1280-06-inspector-tree-122.jpg)
- **Tutorial order:** the lesson asks for all of Rack 1 to be marked, then Extend Treatment, then one Work Plan for both racks. So Execute comes after Extend, not before it.
- **First felling:** 16 trees planned, the same 16 felled. Each rack went from 123 to 115 trees.
- **Saplings at Year 12:** oak 2.00 m, beech 1.45 m. Both were sheltered until Year 17.
- **Auto-switch to Fell** controls the spray can in the 3D walk. I could confirm that the choice is kept, not what it does in 3D.

### Error counts

| Kind | 1920x1080 | 1280x720 |
|---|---|---|
| Console errors | 0 | 0 |
| Page errors | 0 | 0 |
| Failed requests | 0 | 0 |
| 4xx answers from the server | 0 | 0 |
| 5xx answers from the server | 0 | 0 |

I also caused some errors on purpose, to check that the counter works. It caught console errors, page errors, failed requests and a 404. I did not cause a 5xx.

The layout check ran 79 times at each size. The whole page never scrolled sideways. The Tree list was the only panel that was too wide. Cut text was found only at 1280x720 (P8).

## Build results

- Code tested: `8a9a71c54f5106ed133e621b4aa2837afc771690`, the tip of `integration/2d-sim`.
- .NET SDK used: 8.0.133.
- Release build: 0 warnings, 0 errors.
- Module check: pass, 55 modules, no circular links.

## What happened to the earlier audit's snags

The earlier audit tested older code. I repeated each of its snags on the current code.

| Earlier snag | Now |
|---|---|
| 1. Continue pressed too soon | Still there (B1). Rare with one save, very common with 10 or more |
| 2. Lesson card missing after a Stage 4 load | Still there (P1) |
| 3. Growth restarts after a load | Still there (P2) |
| 4. Internal codes and programmer wording | Still there (P3) |
| 5. Apply button looks ready when off | Still there (P5) |
| 6. Old "Added" message after felling | Still there (P7) |
| 7. Cut text at 1280x720 | Still there (P8) |
| 8. Tree list too wide | Still there (P9) |
| 9. Two different reductions for one plan | Not seen. Both said 7.1 %, but my plan was different, so this does not prove it is fixed |
| 10. Confusing labels | Still there (P10) |
| 11. "Inspect Ground" is called Select Tree | Same. This is only a naming difference in the audit request |
| 12. Stage 3 thinning can be skipped | Still there (O2) |
| 13. Spot Clear tick stays on | Still there (O3) |
| 14. "Overhead" welcome, angled map | Still there (O4) |
| 15. Notices cover the map | Still there (O5) |
| 16. Two averages without explanation | Still there (O6) |

P4, P6, P11, O1 and O7 to O11 are listed here for the first time.

The earlier report, its pictures and its results remain in this branch's history at `b20dde2a168e819ab1be2487de98d778aa808177`.

## How it was tested

- Real clicks and key presses in Chromium on Linux, with no visible window. I looked at the pictures myself.
- Years 0 to 50 were played in one game session at each size, with page reloads but no loaded save.
- I loaded saves only to test Continue and loading (B1, P1, P2, the load message), and for the closing look at the Encyclopedia, More > Details and the History codes.
- For the Continue tests, the player's lesson progress was put in place by the test instead of being replayed each time.
- All saves were throwaway ones. No real saves were used or changed.

## Not tested

- Windows, the desktop launcher and the packaged game.
- The 3D walk (Unity).
- Microsoft Edge or any other browser, and other screen sizes.
- Real sound, touch screens and screen readers.
- Scenario 2 and the Woodland Builder, beyond seeing that the Builder is unlocked.
