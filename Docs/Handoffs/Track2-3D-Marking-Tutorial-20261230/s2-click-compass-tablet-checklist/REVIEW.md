# Independent review: Year 4 walk fixes

Commit reviewed: `29741b99bf8add26dd104def9b45e4b779dfef71` (base `5b378e3ed1b0697d488487e5afb3dfbf6b6ffaab`, built code `64c4aeb2ce647269ec6ad6cddd727c2cebcf81f5`).

Player: `~/ccf-scratch/s2-click-compass-tablet-20261230/build/CCF-Linux-x64/CCF.x86_64`. I recomputed the folder digest: `2113dd73…878ea6`, as stated. My frames, logs and scripts are in `~/ccf-scratch/s2-click-compass-tablet-20261230-review/`. Names like `ayear720-click` below are in its `shots/`. "Sheet 01" to "Sheet 04" are the builder's proof sheets at the matching size.

**Result.** Trunk clicks, the compass and the checklist guard work. The new "Scroll to zoom" hint prints over the tablet's bearing whenever the player faces NE, SE, SW or NW. That is a cluttered hint, which is an owner Fail Condition for item 3, and the new test cannot see it.

## Sign-off

| Item or Fail Condition | 1920x1080 | 1280x720 |
|---|---|---|
| 1. Year 4: clear R1-57, aim at R1-62, click, mark. R1-62 is taken and no neighbour's rings show | VERIFIED `ayear1080-click`, `-result`, Sheet 01 | VERIFIED `ayear720-click`, `-result`, Sheet 01 |
| 1. Different tree: clear R1-68, then R1-65 empty-handed, H, and refused C | VERIFIED `ayear1080-click65`, `-mark65`, `-blue65` | VERIFIED `ayear720-click65`, `-mark65`, `-blue65` |
| 1. My variation: Crop Lens off, R1-61 compared, then R1-62 empty-handed and with C, X, H | VERIFIED `atwo1080-offclick62`, `-offblue62`, `-offfell62`, `-offhab62` | VERIFIED `atwo720-` same names |
| 1. Before the server confirms or refuses a clear | UNCONFIRMED at this size in play. The logic does not depend on size | VERIFIED for confirmation, from the builder's `aquickdelay720` log. Refusal only in the EditMode test |
| 1. Stage 1 direct trunk click | VERIFIED `afirst1080-clickfirst`, `-mark93`; see N1 | VERIFIED `afirst720-clickfirst`, `-mark93`; see N1 |
| 1. Comparing a group, keeping it while a rival is sprayed, repainting earlier blue, Undo | VERIFIED `atwo1080-held55`, `-fell55`, `-repaint61`, `-undoclear57` | VERIFIED `atwo720-` same names |
| 1. Fail Condition: snaps to a neighbour, or no regression test | VERIFIED not met | VERIFIED not met |
| 2. Compass always shown, with and without a waypoint, and after clearing | VERIFIED `amap1080-pin31`, `-cleared`, Sheet 02 | VERIFIED `amap720-pin16`, `-cleared`, Sheet 02 |
| 2. Full circle, unpinned and pinned | VERIFIED 360.000° each, 60 steps of 6° (`logs/amap1080.txt`) | VERIFIED 360.000° each, 60 steps of 6° (`logs/amap720.txt`) |
| 2. Fail Condition: vanishes, does not turn, or overlaps the top corners | VERIFIED not met, also with the inspection card open: `ayear1080-click` | VERIFIED not met, also with the inspection card open: `ayear720-click` |
| 3. Opens on the whole active rack | VERIFIED `amap1080-map`, Sheet 03 | VERIFIED `amap720-map`, Sheet 03 |
| 3. Zoom, reopen, pin and clear | VERIFIED `anw1080-z1`, `-z0`, `-unpin` | VERIFIED `anw720-z1`, `-z0`, `-unpin` |
| 3. Hover ring | VERIFIED `anw1080-nwhover` | VERIFIED `anw720-nwhover` |
| 3. Clean, compact zoom hint | **MISSING** `anw1080-nwhover`, `-ssw`, `hint-overlap-1080p.jpg` | **MISSING** `anw720-nwhover`, `-ssw`, `hint-overlap-720p.jpg` |
| 3. Fail Condition: tight opening, hint missing or cluttered, or zoom broken | **MET (hint cluttered)**, B1 | **MET (hint cluttered)**, B1 |
| 4. Tallest cards, checklist open and O-collapsed, inspection card open | VERIFIED `atallc1080-warncard`, `-warncardm`, `-warncardo`, Sheet 04 | VERIFIED `atallc720-warncard`, `-warncardm`, `-warncardo`, Sheet 04 |
| 4. Fail Condition: checklist clips, overlaps or leaves the screen | VERIFIED not met | VERIFIED not met |
| "Rack 1 / DRAFT" box unchanged | VERIFIED in diff and Sheet 02 | VERIFIED in diff and Sheet 02 |
| Scenario 1 tutorial wording unchanged | VERIFIED `RackCoach.cs` is byte-identical to base | VERIFIED same file |
| Player.log exceptions in my walks | VERIFIED 0 | VERIFIED 0 |

Scope: 13 files under `Assets/ForestPrototype/Bridge` and `Editor`, plus the handoff. No forbidden file changed, no name or absolute home path was added, and all 11 commits carry `Executed-By`.

My 15 completed walks returned to the host and exited 0. A sixteenth (`atall1080`) stopped at startup on an X error in my own window-finding script, before any input. `atallc1080` covers its cards.

In Stage 1 I played the empty hand and the blue, white and orange cans, but not each can straight after a clear with Crop Lens both on and off. Those combinations rest on the code and the EditMode cases.

Not checked by me: compiler warnings, frame times and a fresh test run. I read the saved XML instead (1078 and 8 passed; the red run failed 18 of 18).

## Findings

### B1. Blocking: the zoom hint prints over the tablet bearing

- **What happens:** "Facing NW 315°" and "Scroll to zoom" are drawn on top of each other, hiding the "S" and the degree sign. Every two-letter direction is affected, which is half of all headings. The walk opens facing 45.67° (NE), so the first press of Tab can show it. Three-digit N headings touch the hint without covering it.
- **Reproduce:** start the second-half visit, face north-west, press Tab, look at the bottom edge of the map. It is also in the builder's own frames `proof/raw/awhy720-hover.png` and `awhy1080-hover.png` (NE 052°). Sheet 03 uses S 180°, one of the narrow readings, so it does not show.
- **Where:** `Assets/ForestPrototype/Bridge/RackNotebook.cs:147` and `:148`, `Resources/WalkOverlays.uss:167`. The bearing label may shrink below its text (`.book-grow` has `min-width: 0`), and the hint takes the space it needs.
- **Test gap:** `TabletOpensWithTheWholeRackAndZoomHint` checks only that the hint exists, is over 80 units wide and has its centre on the page. It passes with this overlap.
- **Needed:** give the hint its own room, for example on the map edge as the owner suggested, and test that the hint and the bearing's measured text do not overlap for all eight directions at both sizes.

### N1. Note: in the first lesson, clicking the tree first makes E close the card

Click R1-99 empty-handed and its card now opens. The guide still says "press E to inspect", but E closes the card and the lesson does not move on. A second E opens it and advances (`afirst720-clickfirst`, `-eonce`, `-etwice`; same at 1080p). On base the click opened nothing, so the first E worked. The player is never stuck: painting without inspecting also advances (`atall720-skipE`). Suggested fix: in `RackStand.InspectAimed`, let E count as the inspection when the open card came from a click.

### N2. Note: hiding the world marker with the HUD hidden lost its test

The old test checked that a hidden HUD had no destination. The marker is still hidden in code at `RackStand.cs:1378`, but nothing now tests it.

### N3. Note: item 4 is preventive

The ordinary cards already fitted on base, as the handoff says. Only the oversized-picture case fails there.

## Item 1 cause

The explanation fits the report. On base the aimed tree was always the one sent to the server, but clearing one group let the next group in view take over the rings, and an empty-handed click opened nothing. A blue spray on R1-62 is also refused by the Year 4 rules. The player therefore saw a refused or silent click and a neighbour's rings. The change covers the class: a direct trunk hit outranks the facing preview, a dismissed preview does not promote the next one, unrelated comparisons close for every can, and a pending clear counts at once. Rings remain when the aimed tree is a ranked rival of the held group, which is intended.

## Tests

The 18 focused cases failed on base for the right reasons, such as `Expected: null But was: "P"` and `Expected: Flex But was: None`. The trunk, compass and opening-zoom tests would fail if their fix broke. The hint test would not catch B1. Two older tests that required the tight zoom and one that required a hidden compass were replaced because the owner's scope reverses them. Apart from N2, none was weakened.

## Diagnostic: Rack 1 and Rack 2 figures (does not affect the verdict)

On a fresh Scenario 1, Rack 2 is **not a clone**, and no view reuses Rack 1's summary.

| Server figure | Rack 1 | Rack 2 |
|---|---:|---:|
| Living trees | 123 | 123 |
| Trees/ha | 1537.5 | 1537.5 |
| Mean DBH (quadratic), cm | 20.404 | 20.412 |
| Basal area, m²/ha | 50.273 | 50.314 |

The tree lists differ: no tree matches on position and DBH, and the first trees are 20.4 cm and 19.1 cm. My sums from the tree lists agree with the server. In `work-plan.js` on `origin/integration/2d-sim`, `compareRacks` reads each rack's own `stand`. The racks look the same because they have equal counts and areas and nearly equal sizes: both display 123, 1538, 20.4 and 50.3.

I could not find a source for 1316 or 80.3. Neither is a constant in the lab source. They also disagree with each other: 1316 trees/ha at 20.2 cm gives about 42 m²/ha, not 80.3. The 20.2 cm matches the whole-woodland arithmetic mean (20.21). A misread of 1538 and 50.3 is possible, but that is a guess. A screenshot from the owner would settle it.

INTEGRATION DECISION: NEEDS CHANGES
