# Task 3 review: prominent Survey pin button in Inspect Cell

- Commit reviewed: `2762c51bb29e057f69d9bfe04a04c6a210a62f1f`
- Base: `81ef65d16ddc4d2682a1cf62581ea3c1941ba452`
- Method: fresh Release build (0 warnings, 0 errors), then my own headless browser drivers at 1920x1080 and 1280x720 with real mouse, wheel and keyboard input. Page state was read only to find squares to click and to compare results, except the walk stand-in noted below.
- Evidence: `~/ccf-scratch/shift-2d-20270102-evidence/task3/review/` (drivers, logs, screenshots). Files starting `base-` show the base page on the same server.

## Summary

The button itself is right, and in Scenario 1 the whole panel fits at both sizes. The layout changes made around it damage the same panel in Scenario 2, and the changed layout test still passes when the button is dark.

## Checks

| # | Item | How verified | Result |
|---|---|---|---|
| 1 | Pin button prominent, cream fill, gold edge, dark text, full width, about 46 px high, under the heading | VERIFIED (with screenshot), both sizes | PASS |
| 2 | Icon follows the approved map marker | All 5 shapes compared with `adapter.js`; identical apart from the omitted `tip` id. Seen in screenshots | PASS |
| 3 | Clear pin keeps cream and gold, in the panel and map bar | VERIFIED (with screenshot). Dark fill, gold edge, cream text, gold and cream icon | PASS, see N1 |
| 4 | Mouse: pin, leave and return, pin a second square in the other rack, clear from panel, clear from map bar | VERIFIED (real path), both sizes | PASS |
| 5 | Keyboard: F6, Shift+F6, Tab to the button, Enter pins, Space clears | VERIFIED (real path), both sizes | PASS |
| 6 | Focus: stays on the panel button after pin and clear; goes to the map after the map bar clear; clear blue ring | VERIFIED (with screenshot) | PASS |
| 7 | Hover (underline) and pressed (thick gold inner edge) | VERIFIED (with screenshot) | PASS |
| 8 | Accessible name: "Pin spot for 3D walk" or "Clear pin"; icon silent | VERIFIED (real path) from the accessibility tree after every change | PASS |
| 9 | Map marker on the pinned square | VERIFIED (real path). Needle tip within 2 px of the clicked square centre, both racks | PASS |
| 10 | Walk registration keeps the same groundPin | VERIFIED (real path) through the Walk button and local server; request and reply both matched the page's pin. The desktop host was a stand-in, and no 3D walk was opened | PASS |
| 11 | Scenario 1 with tutorial card, Year 0, and Stage 3 from the Saves dialog with seedling cohorts | VERIFIED (with screenshot), both sizes. 37 or 38 squares at Stage 3, none needed scrolling | PASS |
| 12 | Scenario 1 at Years 4, 8, 12 and 16, up to 5 cohorts | VERIFIED (with screenshot), 16 squares a year, both sizes, no scrolling | PASS |
| 13 | Details open, scrolled, and with a pending undergrowth clear | VERIFIED (with screenshot). No overlap; everything reachable | PASS |
| 14 | Four colour schemes from Settings, pinned and unpinned | VERIFIED (with screenshot), both sizes | PASS |
| 15 | Scenario 2, Year 0 | VERIFIED (with screenshot). Clear undergrowth is cut in half at 1280x720 | **FAIL, F1** |
| 16 | Scenario 2 with cohorts, Years 4 to 16 | VERIFIED (with screenshot). Readings broken up at 1280x720; Clear undergrowth off screen at both sizes | **FAIL, F1 and F2** |
| 17 | Could it be mistaken for the gold Clear undergrowth button? | Judged from screenshots. Unlikely: cream rectangle with a pin at the top, against a solid gold pill with a bramble icon at the bottom, and different words | PASS |
| 18 | Tutorial card wording unchanged | No tutorial file or card text in the diff | PASS |
| 19 | Pin behaviour and data unchanged | Diff changes only the label and a style class; items 4, 9 and 10 agree | PASS |
| 20 | Changed assertions are honest | Ran the unchanged assertions with the cream rule removed | **FAIL, F3** |
| 21 | `pin.mjs` passes on this commit | Ran it 3 times unmodified: 2 failed, 1 passed | **FAIL, F4** |
| 22 | Files within the fence | 3 files in `src/Ui/multi`, 2 in `tests` | PASS |
| 23 | Console errors in my completed runs | 0 | PASS |

Accepted from the logs, not rerun: module graph, `golden.mjs`, `inspect-cell-layout`, `stand-map-keys`, `stage3-checkpoints/drive.mjs`, ground-pin tests. Nothing in those logs looked wrong. The three `base*.log` failures are the builder's deliberate runs against the old page.

## Blocking findings

### F1. High: Clear undergrowth is cut off or off screen in Scenario 2

`multi.css:3236` changes the panel footer from sticky to static. The base kept this button fully visible at all times.

| Scenario 2 | Panel ends at | Button, this commit | Button, base |
|---|---|---|---|
| 1280x720, Year 0 | 707 | 689 to 729, label sliced | 622 to 662 |
| 1280x720, Year 8 | 707 | 832 to 872, off screen | 622 to 662 |
| 1920x1080, Year 0 | 1063 | visible; last note 9 px over | not measured |
| 1920x1080, Year 8 | 1063 | 1126 to 1172, off screen | not measured |

These are the worst squares. Every Scenario 2 square sampled overflowed. The button can still be reached by scrolling, but nothing tells the player it is there.

Reproduce: Start Scenario 2, Overhead, Inspect Cell, click any square at 1280x720. For Year 8, use Skip to next review twice first. See `s2-unpinned-1280.png`, `later-s2-y8-1280.png` and `later-s2-y8-1920.png`.

The base had its own fault: the sticky footer covered the readings until the player scrolled. The repair should keep the action visible without bringing that back, for example by scrolling only the readings above a fixed footer.

### F2. High: Scenario 2 readings are broken up at 1280x720 once seedlings appear

`multi.css:3249-3253` puts the readings in two pairs of columns whenever a cohort table exists. Scenario 2 has long values, so Exposure becomes a seven-line strip reading "+62% / (−100 / sheltere / d to / +100 / exposed / )", splitting a word. Ground moisture takes three lines. The base showed each on one line.

Reproduce: Scenario 2, Skip to next review until squares have seedlings, Inspect Cell at 1280x720. See `later-s2-y8-1280.png` against `base-later-s2-y8-1280.png`.

Use the two-pair layout only where the values fit, or give long values a full row.

### F3. High: the prominence test passes with a dark button

`layout.mjs` checks text contrast and height. Cream text on the dark fill scores the same 16.16 as dark text on cream. With the `#cell-pin:not(.is-pinned):enabled` rule removed, the button is dark again and `layout.mjs` still ends "PASS dialog and cell layout". `pin.mjs` has no colour check either, and neither test opens Scenario 2, so F1 and F2 were also missed.

Reproduce: `mutant-layout.mjs`, `mutant-layout.log`, `mutant/cell-pin-button-1280x720.png`.

Assert the cream fill and gold edge in the unpinned state. Add Scenario 2 cases at both sizes, with and without cohorts, checking that the action is fully visible and that words are not split.

## Fix in the same repair

### F4. Medium: `pin.mjs` has a timing race

It failed in 2 of 3 unmodified runs here, at `pin.mjs:15` called from line 47, with one other browser running. The second size selects the same square as the first. The wait therefore matches the old reading at once, while the new one is loading and the button is hidden. Wait for loading to finish too, or select a different square. This is a false failure, not a product fault.

## Notes, not blocking

- N1. Clear pin has a dark fill. I read that as the intended secondary state because the gold edge, cream text and gold icon match the marker. The owner may want to confirm it.
- N2. I did not press Clear pin in the map bar by keyboard. The mouse route passed.
- N3. Woodland Builder was not opened; Scenario 2 covered the larger woodland with longer values.

## Commit reviewed

`2762c51bb29e057f69d9bfe04a04c6a210a62f1f`

NEEDS CHANGES
