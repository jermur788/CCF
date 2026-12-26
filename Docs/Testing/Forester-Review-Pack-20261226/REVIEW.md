# Independent review · Forester review pack · 26 December 2026

- Commit reviewed: `c9b85f1a36dd0a6136d2dd974ed6bc3b02b5bdff`
- Base: `837a67863c6f4f61640952eb6cd8648adc689874`
- 3D walk source read at: `acaa375c80e84600b4a33a3aea8836ac1c1bd5a1` (read from Git, not checked out)

**The simulator was not run.** This is a check of the text against the source code only.

## Summary

The guide is accurate on almost everything it says. The keys, colours, distances, button names and order of steps match the code. Two gaps on the main route need a line or two each before this goes to first-time testers. Neither is a false statement about forestry or the product.

## What was checked and how

| Area | Method | Result |
| --- | --- | --- |
| Scenario 1, step by step | Followed the briefing, the opening walk, every Stage 1 card and the Year 4 review through `01-reading-releasing.js`, `runner.js`, `walk.js` and `multi.html` | Matches, except B1 and N1 |
| Scenario 2, step by step | Followed the start button, Rack tab, lessons, contours, Inspect Cell, Plant and lenses | Matches, except B2 and N3 |
| Lens limit between scenarios | Checked whether Scenario 1’s Woodland-only limit carries over | It does not. Opening Scenario 2 pauses the Scenario 1 stage (`runner.js` 2320, 426–432) |
| Desktop app without the 3D build | Followed the missing-player path in `Core/Children.cs` and `Core/WalkRegistration.cs` | A message appears, the walk is cancelled and the map carries on. Not a dead end |
| 3D controls | Read `RackStand.cs`, `RackCoach.cs`, `RackHudState.cs`, `RackTablet.cs`, `RackCanister.cs` and `StandaloneSessionMenu.Bridge.cs` | All match, including 4 m, can colours, putting a can away, the switch to orange, undo, Esc and F10 |
| No `L` key | Searched the map key list and the 3D scripts | Correct. No such key exists, and `HANDOFF.md` records it |
| Six species | Read the starting mix and the planting list | Correct. Four stand at the start and two can be planted, as recorded |
| Clearfelling | Read the plan checks in Core and searched for the term | True as worded. See N5 |
| Forestry wording | Read every definition and claim | Sound and brief. No ecological claim is invented, and the guide says results cannot predict a real site |
| `HANDOFF.md` source table | Opened about 25 of its cited ranges | All those opened support their row |
| Scope, privacy, Markdown | Changed-file list, text search of files and commit messages, link and table check | Only the permitted folder changed. No names, handles, addresses or host paths. Links resolve and tables are well formed |

## Blocking findings

### B1 · The first 3D task names trees by labels the 3D walk never shows

- **Where:** `README.md` line 41 (Scenario 1, step 1).
- **Guide says:** the briefing suggests keeping R1-99, marking R1-93 and protecting R1-122, then “Look at each tree before deciding.”
- **Code says:** the walk names trees “Rack 1 · Tree 99”. See `RackStand.cs` 403 and 560–565 for the name, `RackWalkHud.cs` 270 and 281 for the display and `RackTablet.cs` 512 for the tablet. The 3D scripts never show the “R1-99” form, and the walk’s guide panel names none of the three trees (`RackCoach.cs` 119–132).
- **Effect:** in their first task, a new tester looks for a label that is not there. Nothing in the guide says how to find three particular trunks in a full rack. The walk accepts other trees, but the guide does not say so. `HANDOFF.md` calls them “briefing examples” without recording the label difference.
- **To reproduce:** compare line 41 with the lines above.
- **Suggested fix:** “In 3D these are called Rack 1 · Tree 99, Tree 93 and Tree 122. To find one, raise the tablet and point at trees on its map. You can also mark other trees you prefer.”

### B2 · Nothing says how to get from Scenario 1 to Scenario 2

- **Where:** `README.md` lines 48, 52 and 59.
- **Guide says:** Scenario 1 ends on the map at the Review Snapshot. Scenario 2 then begins “Choose **Start Scenario 2 — Working Mixed Forest**”.
- **Code says:** that button exists only on the Starting Menu (`multi.html` 1336). The way back is an icon of three lines at the top left with no visible label (`multi.html` 551). The Stage 1 finish card offers only “Start Stage 2” and “Explore this woodland” (`01-reading-releasing.js` 127–133).
- **Effect:** a tester who does the scenarios in the printed order reaches a button that is not on screen. The only mention of **Menu** is at the end of Scenario 2, and it does not say what the button looks like. The advice to save before switching is there too, after the switch has been made. Starting Scenario 2 with unsaved work asks to discard it (`extraction-rack.js` 26–33).
- **To reproduce:** read lines 48 to 52 in order while on the map.
- **Suggested fix:** move the save paragraph to the end of Scenario 1 and add “Open **Menu** (the three lines at the top left) to return to the Starting Menu.”

## Notes (not blocking)

- **N1 · The fork in R2-13.** Line 44 is a map step and says “Check the fork in its trunk”. The lesson itself says a fork cannot be seen from above and points to the Tree tab (`01-reading-releasing.js` 321–322). “Read its forked stem in the **Tree** tab” would be clearer.
- **N2 · Overlays has no visible label.** The button is an icon with a hover title (`multi.html` 727). Line 42 could say “the stacked-layers icon beside the lenses”.
- **N3 · Which way is west?** Line 56 sends testers to the west ridge without saying where it is. The map’s pan pad puts west at the top (`multi.html` pan pad, `store.js` 394–400), so “towards the top of the opening view” may help. Check this on screen first.
- **N4 · “Rack” for foresters.** The guide defines a rack as a numbered strip. Many foresters use the word for the extraction route. Scenario 2 has both: three strips and two cleared 4 m extraction racks (`03-timber-habitat.js` 214). One sentence would prevent confusion and invite comment on the extraction racks, which the guide does not mention.
- **N5 · Heavy cuts.** “The simulator offers no clearfelling option” is true. The hard stop is narrow, though: a plan is refused only if it would leave a rack with no living trees (`MultiAreaContinuation.Commands.Plan.cs` 186–192). The guide could add that a tester can still mark too heavy a cut. Foresters are likely to try it.
- **N6 · Closing the app.** The guide does not say how to quit the full-screen app. The launcher readme gives **Quit** on the Starting Menu, or Alt+F4, and F11 for a window.
- **N7 · One A4 page is likely but not certain.** The estimate in `HANDOFF.md` counts source lines and leaves out the space most Markdown printing adds between paragraphs. By a rough count with common web-page spacing, the sheet could run slightly over. Do a test print before sharing.
- **N8 · Writing space.** Each open question has one line. “Which tree would you keep or cut, and why?” would benefit from two if the page allows.
- **N9 · Which copy was tested.** The sheet has no line for the version or date. The owner could fill one in before sharing so that comments can be matched to a build.

The feedback questions are neutral and answerable, and the ratings allow “can’t judge”. Both owner-to-fill lines are clearly marked.

## What could not be checked

- Anything on screen: layout, visibility of buttons, map direction, ring colours as drawn, or how easy the three trees are to find.
- A package containing both the map and the 3D walk. The guide and `HANDOFF.md` say the two are built separately and that the combination is untested.
- The printed length of the guide and the sheet.
- Rows of the `HANDOFF.md` source table beyond those opened.

NEEDS CHANGES
