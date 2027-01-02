# Task 2 review · Esc Menu, F hint, Plant cursor

- **Commit reviewed:** `42874d03bbd9322ab07f4897cb7e24ec3b6755cc`
- **Base:** `562881c5022f2062ee0f3005d9e10927e10b9f5e`
- **Reviewer:** independent, different model family from the builder. Nothing under review was changed.
- **Method:** fresh Release build (0 warnings, 0 errors, SDK 8.0.133), then my own headless Chromium drivers with real keys and mouse at 1280x720 and 1920x1080. Logs, drivers and screenshots are in the shift evidence folder, `task2/review/`.

## Item by item

Every row was run at both sizes.

| Item | How verified | Result |
|---|---|---|
| Esc opens and closes the Menu on a clear Stand Map, first tutorial card included | Real key, screenshot | VERIFIED (with screenshot) |
| Esc twice quickly; Esc held down | Real key with auto-repeat | VERIFIED (real path): open then shut; held key acts once |
| Overlays, Map Key, Advance Year menu, More menu, History, Encyclopedia (also with text in its search box), explanation card | Opened by mouse, then Esc, Esc | VERIFIED (real path): first Esc closes only that item, next opens the Menu. Explanation over Overlays takes two |
| Inspect Cell, Plant, Spot Clear, selected tree | Same | VERIFIED (real path): Esc leaves the tool or tree first, then the Menu |
| Dialogs over the map: keyboard controls, Woodland details, survey import, Skip to Review, Advance Year with an open order, fell a Habitat Tree | Opened by real controls, then Esc | VERIFIED (real path): closes only itself |
| Dialogs over the Menu: saves, woodland builder, survey import, Restart Scenario 1, Start Scenario 2, keyboard controls; Settings page; Encyclopedia | Same | VERIFIED (real path): the Menu stays underneath |
| 3D walk dialog | Server walk through the real button. Only the desktop message receiver was stubbed; no Unity | VERIFIED (real path) in the browser: Esc, repeated Esc and held Esc do nothing |
| Tutorial spotlight and card | Played to step 8 | VERIFIED (with screenshot): Esc 1 hides the spotlight, 2 closes the tree, 3 opens the Menu; card unchanged |
| Survey inspection | Real file import | VERIFIED (real path): Esc does nothing; works again after leaving |
| Esc while a command runs | Held one real Crop Tree request open, pressed Esc three times | VERIFIED (real path): tree closes, Menu opens, Menu shuts; one request sent; the tutorial advanced on the saved mark |
| Esc right after load, introduction, briefing, no woodland yet | Real key | VERIFIED (real path): no early Menu; briefing goes back to the Menu |
| Focus after closing the Menu | Read the focused element | VERIFIED (real path): returns to the opener, or the map heading |
| Search fields | Typed, cleared, pressed Esc again | VERIFIED (real path), see N1 |
| F hint visible, clear, not overlapped or clipped | Layout measurement and screenshot | VERIFIED (with screenshot) |
| Hint matches F, panel open and shut | Real key | VERIFIED (real path): off, Crop, Habitat, off. See N2 |
| Plant cursor over trees, valid ground, refused ground, outside the racks; left, right and middle press and drag; wheel zoom; rotation | Computed cursor read at each moment | VERIFIED (real path): pin throughout, never the hand |
| Cursor tip equals planted point | 6 clicks in each of 5 views: fit, zoomed in, zoomed and rotated, zoomed out and rotated, Overhead | VERIFIED (real path): 0 px difference from the clicked pixel |
| Hillside ground (Scenario 2) | Real clicks; the 1280x720 mid-slope screenshot compared with the click | VERIFIED (with screenshot): preview ring is on the clicked pixel |
| Queue, approve, execute one sapling | Real controls | VERIFIED (real path): under 0.000001 m from the clicked ground |
| Planting refusal (too close to an adult) | Real click and Queue button | VERIFIED (with screenshot): clear refusal, pin stays |
| Leaving Plant, also in mid-drag | Real key | VERIFIED (real path): hand returns, no stray draft |
| Pin image | Rendered at 1x and 12x from the computed cursor | VERIFIED (with screenshot): crisp, same pin and hotspot (16, 27) as the Survey pin |
| Overlap | Measured Overlays against its neighbours; looked at a sample of map, Plant, Menu and spotlight screenshots | No new overlap seen |
| Console and page errors | Recorded in every run | 0, apart from the browser's own network line for deliberate planting refusals (HTTP 409), which I excluded. The refusal request code is not in this diff |
| Tutorial card wording | Diff of the tutorial folder is empty | Unchanged |
| Files touched | Diff list | Only `src/Ui/multi`, `tests` and one handoff note |

The physical system cursor cannot be captured headlessly. I checked the computed cursor, its hotspot and a rendering of its image instead.

**Not exercised by me:** the sapling inspection (the builder's driver covers it), the rack choice dialog, and the full custom woodland dialog. Stand Inspection is switched off in this build. The dialog rule in the key handler is shared by every dialog.

## Findings

No blocking findings.

- **N1 · Minor · Esc does nothing while focus is in an empty search box or a dropdown.** Reproduce: Tree tab, click "Find a tree by its label", press Esc; or choose a Source sample in Extend, then press Esc. The Menu stays shut until focus moves. In the dropdown case, one click on the map was enough. Not blocking: the in-game controls card already says keys do not work in text fields and dropdowns, and nothing is lost. Possible polish: let Esc on an empty search box or a closed dropdown open the Menu.
- **N2 · Minor · F does nothing straight after using "Image opacity" or "Map background" in the Overlays panel.** Clicking the panel heading restores it. This is the existing typing rule. Also, at 1280x720 pressing F can close the Overlays panel when it covers a candidate, so the hint goes with it. That is existing behaviour and the rings still cycle.
- **N3 · Note · An expanded alert card does not take Esc.** The Menu opens over it and the card is still there afterwards. Esc never closed this card before.
- **N4 · Note · One loose test line.** `tests/stand-map-keys/drive.mjs` accepts either the pin or `grabbing` during a drag. It does require the pin while the button is down, and my drags saw only the pin, so a returning hand would still be caught. Tightening it is optional.

## Judgement calls

- **Changed tests are honest.** `inspect-cell-layout` now expects the pin for Plant and still expects the hand for Spot Clear. `time-safety-shortcuts` hides the loading screen in its stand-in page, as the real ready page does, and adds a check that Esc during loading changes nothing. No assertion was weakened.
- **The new driver can fail.** The base log shows it stopping at "Menu opens".
- **Replaced line.** Losing "Change what you see, never the woodland." costs the player nothing they need. The "?" beside the hint still says that lenses never change the forest.
- **Known failures are the same on both commits.** Encyclopedia discovery has the same missing `01-reading-releasing/crop` entry, and the older introduction driver has the same timeout waiting for the retired `camera` step. The logs match apart from run times.

APPROVED
