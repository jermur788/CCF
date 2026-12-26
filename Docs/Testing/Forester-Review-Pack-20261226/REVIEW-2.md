# Independent review of the repair · Forester review pack · 26 December 2026

- Commit reviewed: `ae7971b1805c97118d2fd6fbd51b26a3e59b56bf`
- Previously reviewed: `c9b85f1a36dd0a6136d2dd974ed6bc3b02b5bdff` ([first review](REVIEW.md), NEEDS CHANGES)
- Base: `837a67863c6f4f61640952eb6cd8648adc689874`
- 3D walk source read at: `acaa375c80e84600b4a33a3aea8836ac1c1bd5a1` (read from Git, not checked out)

**The simulator was not run.** This is a check of the text against the source code only. It covers the repair and what the repair could have affected, not the whole pack again.

## Summary

Both blockers are fixed. Every changed sentence that makes a claim about the simulator matches the code. No blocking findings. Four optional notes follow.

Unless a path is given, map files below are under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`, and `Rack*.cs` files are under `Assets/ForestPrototype/Bridge/` at the walk commit. **S1** is `tutorial/lessons/01-reading-releasing.js`.

## First-review blockers

### B1 · Tree names in 3D · fixed

| Guide (`README.md`) | Code | Result |
| --- | --- | --- |
| Line 41: Rack 1 · Tree 99, Tree 93 and Tree 122, each paired with its map label | `RackStand.cs` 403 and 560–565 build exactly this form. `store.js` 851–858 builds both forms from the same tree ID | Match |
| Line 41: press **T** and point at trees on the tablet map to read their names | `StandaloneSessionMenu.Bridge.cs` 104–120 raises the tablet on any walk and frees the cursor. `RackTablet.cs` 378–385 and 503–524 show the name of the tree under the pointer | Works in the opening walk |
| Line 41: you can choose other trees; the walk asks for one mark of each kind | S1 56–60 sets a target of one of each. `../MultiApi.UnityBridge.Live.cs` 129–141 counts marks by kind, never by tree. `RackStand.cs` 610–613 refuses only trees outside the rack, dead trees and very short trees | True |
| Line 41: lower the tablet, check the names as you aim, spray | `RackWalkHud.cs` 270–281 shows the name of the aimed tree. Spraying needs the tablet lowered (`RackStand.cs` 850) | True, within the 4 m the controls table gives |
| Line 48: find Rack 2 · Tree 13 on the tablet and look for the fork on foot | S1 405 gives the same task. The walk draws the stem form the map sends, and its tests use R2-13 as the forked example (`RackSitkaForms.cs` 22–27 and 53–59, `Assets/ForestPrototype/Editor/RackHudTests.cs` 452) | Match |

### B2 · Getting from Scenario 1 to Scenario 2 · fixed

The new section (lines 50–54) comes after the Review Snapshot and before the Scenario 2 heading, so the save steps come before any switch.

| Guide (`README.md`) | Code | Result |
| --- | --- | --- |
| Line 52: **Menu**, three lines at the top left, returns to the Starting Menu | `multi.html` 549–551, `multi.css` 1612, `main.js` 1796–1812 and 4302 | Match |
| Line 52: switching can discard unsaved work | `panels/extraction-rack.js` 26–33 asks first, then replaces the woodland | True |
| Line 52: **Load / Continue Save**, a new **Slot name** such as `test1`, **Save current forest** | `multi.html` 1341 and 1592–1599. `test1` is a valid name (`dialogs/saves.js` 169) | Works in this order |
| Line 52: wait for confirmation, then **Close** returns to the menu | `dialogs/saves.js` 202–214 shows the result. The dialog opens over the Starting Menu, which stays open (`main.js` 4684–4685) | Match |
| Line 52: a save keeps the work | Scenario 1 is written in the current save format, which carries Habitat Trees (Core `MultiAreaContinuation.cs` 923–947, `Core/Saves/HabitatTreesFeatureBlockCodec.cs`) | True |
| Line 54: **Quit** on the Starting Menu leaves the desktop app | `multi.html` 1325, `main.js` 1966–1975 and 2006–2022. It asks first if work is unsaved | True |
| Line 58: choose Scenario 2 on the Starting Menu | `multi.html` 1335–1336 | Match |

## Smaller changes from the first review

| Note | Changed text | Result |
| --- | --- | --- |
| N1 | Line 44: the **Tree** tab shows the fork that you can’t see from above | True. S1 319–324, `panels/inspector.js` 280–287, `map/map-key.js` 47–49 |
| N2 | Line 42: **Overlays** is the stacked layers beside the lenses | True. `multi.html` 718–727 |
| N4 | Lines 7 and 58: numbered racks, extraction racks, two already cleared, each 4 m wide | True. `tutorial/lessons/03-timber-habitat.js` 214, Core `WorkingMixedForestHillsidePreset.cs` 8–14 |
| N5 | Line 9: heavy cuts are possible; executing refuses the whole plan if it would cut the last living tree in any rack | True. Core `MultiAreaContinuation.Commands.Plan.cs` 186–192, inside `Execute` |
| N6 | Line 54: **Quit** | True, as above |
| N9 | The sheet now asks for the date tested | Present. See note 4 |

N3, N7 and N8 were optional. `HANDOFF.md` says plainly that they were left unchanged.

## Everything else checked

- **Other changed lines.** The shortened wording in lines 7, 9, 41, 42, 44, 48 and 58 is clear and agrees with the unchanged text. “Marking leaves trees standing” still agrees with line 46, where **Execute** does the cutting.
- **`HANDOFF.md`.** Every source citation the repair added was opened, and each supports its row. Unchanged citations in the same rows were not all reopened. The repair section describes the repair correctly. The count of 46 source lines and 20 blank lines in the sheet is right.
- **Sheet length.** One line was changed and none added, so the sheet is still about one A4 page by the same estimate. This was not printed.
- **Scope.** Only `README.md`, `FEEDBACK-SHEET.md` and `HANDOFF.md` in the permitted folder differ from the base.
- **Privacy.** Text search of the three files and all six commit messages found no personal names, account handles, repository URLs or absolute host paths.
- **Terms, links and tables.** Extraction routes are called racks throughout. Local links resolve, every table row has the right number of cells, and Git reports no whitespace errors.

## Blocking findings

None.

## Notes (not blocking)

1. **Finding one tree among many.** `README.md` line 41. Pointing at trees works, but the starting recipe (S1 31: 40 m by 40 m, two racks, 1,800 trees per hectare) gives roughly 140 trees in Rack 1, so finding Tree 99 may take a while. “You can choose other trees” prevents anyone getting stuck. After a trial walk, the owner could add roughly where the three trees stand.
2. **Testers who start with Scenario 2.** The save advice (`README.md` lines 50–54) sits under Scenario 1, and line 15 says Scenario 2 can come first. Nothing at the end of Scenario 2 points back to it. The simulator still asks before discarding work (`main.js` 1910–1911), so nothing is lost silently. One short pointer would help.
3. **Opening a save again.** `README.md` line 52 explains saving but not reopening. The same window lists each slot with a **Load** button (`dialogs/saves.js` 143–145).
4. **Which copy was tested.** The date helps, but does not identify the build if copies change. The owner could add a version to the access line in `README.md` line 5.

## What could not be checked

- Anything on screen: how easily the tablet names read, how visible the Menu and Overlays icons are, or how clearly the fork shows.
- A desktop package containing both the map and the 3D walk.
- The printed length of the guide and the sheet.

APPROVED
