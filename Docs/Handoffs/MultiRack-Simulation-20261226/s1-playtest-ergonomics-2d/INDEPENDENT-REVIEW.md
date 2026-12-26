# Independent review: Scenario 1 playtest, 2D tutorial and map

Commit reviewed: `2e1a2a7dc2ef50d76e9e95ae7a7f26f89e3ad7aa`. Base: `837a67863c6f4f61640952eb6cd8648adc689874`.
One blocking finding (requirement 4). Requirements 1, 2, 3, 5, 6 and 7 are met.

Paths below are relative to `Tools/MultiRackSitkaP1Lab`.

## Blocking

### B-1 The competitor list still needs scrolling in ordinary Tree panel states

Requirement 4 asks for the metrics, the competitor list and Add to Fell plan to fit without vertical scrolling at 1920x1080 and 1280x720. They fit for a Crop Tree being released for the first time. They do not fit in these states, all reached with normal clicks and with the panel scrolled to the top:

| State | 1280x720 | 1920x1080 |
|:---|:---|:---|
| Crop Tree, plan approved | 2 of 5 rows fully shown, 79 px short | 3 of 5, 107 px short |
| Crop Tree, plan returned to draft | 4 of 5, 32 px short | 4 of 5, 33 px short |
| Tree already on the Fell plan, with marked neighbours | 3 or 4 of 5, 21 to 47 px short | fits |
| Crop Tree with all five rivals pending | 4 of 5, 10 px short | fits |

The first two matter most. Three rivals can still be ticked there, and ticking one is the offered way to reopen an approved plan.

Reproduce the first two: select R1-99, Retain as Crop Tree, tick two rivals, Add to Fell plan, open Work Plan, Approve, then select R1-99 again. Choose Edit plan and select R1-99 once more. The result strip from Add was still showing in both measurements.

Reproduce the third: select R1-93 after adding it as a rival of R1-99. In a plan with nine Crop Trees and 18 rivals, all five pending trees I opened at 1280x720 were cut off.

Causes:

- The plan notes above the list take several lines and full-size buttons: `src/Ui/multi/panels/fell-draft.js:112-120`. The small-screen rule at `src/Ui/multi/multi.css:2807` only trims their padding, and nothing trims them at 1920x1080.
- A pending tree shows "Pending Fell (P)" twice, as a chip and again in the summary, where it wraps to another line: `src/Ui/multi/panels/inspector.js:134` and `:147`.
- Every blocked rival adds a 13 px status line: `src/Ui/multi/multi.css:2805`.

Related, and worth fixing in the same repair: **Remove from Fell Plan** moved below the list (`src/Ui/multi/multi.html:950`). At 1280x720 it is now always below the fold (26 to 91 px). At 1920x1080 it is cut off when neighbours are marked (11 to 26 px). Before this change it was visible at both sizes. The Rack 2 by-hand card tells the player to use it. Undo with Z and removal in the Work Plan still work.

The base was worse for the list itself (66 to 205 px short at 1280x720), so this is an unfinished improvement, not a new overflow.

The browser check does not catch this. `panelFit` in `tests/s1-tutorial-reshuffle-20261225/drive-reshuffle.mjs:145` runs only on a new Crop Tree and a Habitat Tree (`:482`, `:533`). A repair should add the approved, returned-to-draft and pending-tree states.

## Notes (not blocking)

- **N-1** Folding the help takes two presses the first time. The first press on Show me how changes the label to Hide instructions, and the second folds it. On cards with no page action the first press looks as if it did nothing. `src/Ui/multi/tutorial/runner.js:1155`.
- **N-2** With many returned marks (23) at 1280x720 or far zoom, labels never overlap but some leaders are long (up to 195 px, 355 px at the panel edge) and cross. Zooming in clears it. `src/Ui/multi/map/view25d/adapter.js:758`.
- **N-3** On Step 4 at 1280x720, a line of the long check result shows below the sticky Continue button. `src/Ui/multi/multi.css:1744`.
- **N-4** The "Reference R1-1 · 0 draft choices" strip can cover a returned mark's label. It is not in the list of boxes the labels avoid. `src/Ui/multi/map/view25d/adapter.js:763`.
- **N-5** On Step 12, if Show Habitat Candidates is already on while the player is in Rack 1, the gold cue points at the Tree tab. The card text still says to press E. `src/Ui/multi/tutorial/runner.js:1630`.
- **N-6** `tests/s1-starter-wolf-tree-20261218/mark-wording.test.mjs` pins the lesson text to a commit on this branch (`6ee0c1359`). A squash merge would break that test. An ordinary merge keeps it.

## Requirements

1. **Help open.** Open with Why closed on every card I opened. It folds, stays folded across renders, reopens, and is open again on the next card and after a reload.
2. **Steps 5 and 12.** Step 5 names Overlays and Show Crop Candidates and highlights the Overlays button. Step 12 has no R2-13 shortcut. R2-13, R2-60 and R2-96 are offered. An unsuggested tree (R2-32) completed the step, a second Habitat Tree was accepted, and Extend kept both out of the fell list.
3. **Tab.** Went once round the eight unmarked first-half candidates and wrapped, never landing on a marked tree. With every candidate marked it stays put and announces that none remain. With both switches off it steps the marked Crop Trees. F6 panes and the text field keep Tab.
4. **Tree panel.** Not met. See B-1.
5. **Check my marks.** 23 marks (7 Crop, 14 Fell, 2 Habitat) at five views and after real wheel zooming: no overlapping labels, no label over another tree's anchor. Removing a mark removes its pin. Pins go on Continue and the usual badges return. Frame time was the same with and without 19 pins (113 to 116 ms median here).
6. **Step 16 warning.** Appears for a draft Fell, fully in view at both sizes. It goes on approval, returns when the plan goes back to draft, and goes when cleared. A Crop Tree mark alone does not trigger it. Advance Year asks before cancelling anything.
7. **Audit.** Recomputed from a fresh server with my own script. R1-93 ranks first of 32 neighbours, at 8.25% of a total of 5.226927. It is also first by crown overlap (2.18 m). Two neighbours are taller: R1-88 (17.31 m, 4.78 m away, eighth) and R1-121 (16.83 m, 6.91 m away). My ranking matches the engine in order and to within 0.0000002. 246 stems, 1.983 m mean nearest neighbour, crown cover 88.48% overall and 97.66% outside the extraction rack, all as in the handoff. Leaving crown scale alone is supported. I did not repeat the mesh half-width measurement.

## Scope and tests

- Only UI, test and handoff files changed. No Core, server, save, bridge, package or Unity file is in the diff. No personal names or host paths in added lines. All 13 commits carry an Executed-By trailer.
- The changed tests still test real behaviour. Run against the base page files, four suites fail as they should: controls, encyclopedia, pacing (1 of 27) and reshuffle (7 tests, covering open help and the Step 16 warning).
- The only weak check found is the panel fit check described in B-1.

## Checks run

Release build: 0 warnings, 0 errors. My own drivers, headless Chromium with WebGL against a fresh server:

| Check | 1280x720 | 1920x1080 |
|:---|:---|:---|
| Returned marks | 12/12 | 12/12 |
| Steps 1 to 9, panel, Tab, F6, reload | 26/26 | 26/26 |
| Steps 12 to 16 | 13/13 | 13/13 |
| Panel fit across 20 trees | 3/4 (B-1) | 4/4 |
| Five rivals, help folding | 6/7 (B-1) | 7/7 |
| Approved, then returned to draft | 1/3 (B-1) | 1/3 (B-1) |
| Older progress on four changed steps | 5/5 | not run |
| Pin frame cost and reload on Step 4 | 1/1 | not run |

The older progress was made by editing the browser's stored progress, not taken from a real older save. No run reported console, page or HTTP errors.

## Not tested

Real Unity player, Windows, screen readers, Scenario 2, and Stage 2 beyond reading the diff. The desktop host was simulated against the real bridge endpoints. I did not repeat the suites already reported as passing on this commit.

NEEDS CHANGES
