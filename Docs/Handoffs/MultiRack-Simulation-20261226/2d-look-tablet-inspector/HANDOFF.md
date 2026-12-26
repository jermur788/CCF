# Field Tablet and Tree Inspector · 2D look

Local branch `feat/unity-3d-2d-look-tablet-inspector-20261226` from `7f4ba6da4e75179eeb675ddecd1739698b107ebd`. Display only. Nothing is pushed or merged. An independent review and integration are still to come.

The owner replaced the cream notebook style with the 2D game's look and approved the mockup ("build as shown"). Both screens now use dark green panels, pale text and gold accents, with Newsreader for headings and large figures and Figtree for everything else. The black top and bottom bars and the guide panel are unchanged. Marking, ranking, saves, bridge calls and simulation rules are unchanged.

## Commits

| Commit | What it does |
| --- | --- |
| `5fdf6c427` | Adds 18 crown pictures (`Bridge/Resources/TabletCrowns`) and 6 static font files (`Bridge/Resources/TabletFonts`), with both OFL licences and a provenance note in each folder. |
| `0108ec892` | Restyles both screens and adds the competitor badges, tests and stylesheet. |
| `ff92d532a` | After the first player look: the key keeps its icons in the landscape map column and the coached Inspector ends above the bottom band. |
| `c7934570f` | After the second player look: with all six entries the key wraps to a second row, and at 720p the coached Inspector tightens a little more. Last code commit. |
| (this commit) | This handoff and 15 JPEGs. |

## Files

Runtime, under `Assets/ForestPrototype/Bridge`: `RackTablet.cs`, `RackMapInk.cs`, `RackWalkHud.cs`, `RackHudState.cs`, `RackMaps.cs`, `RackStand.cs`, `RackTabletView.cs`, `RackInk.cs` and `Resources/WalkOverlays.uss`, plus the two new resource folders. Tests, under `Assets/ForestPrototype/Editor`: `RackTabletLookTests.cs` (new), `RackTabletTests.cs`, `RackFirstWalkTests.cs` and `RackHudTests.cs`. No other file changed. In particular `RackTabletBody.cs`, `RackCompetitors.cs` and `RackCoach.cs` are untouched. No scene, prefab, project setting, package, save format, bridge call or `Tools/` file changed.

- `RackMaps.cs` reads each crown's height and its recorded form (quality class, defect note, vigour), which the snapshot already carries, so the badges can show stem form and relative height. `RackStand.cs` passes the crown radius, the badge data and the tree in sight to the HUD. Neither changes what is marked or ranked.
- `RackTabletView.cs` only changes the bearing text to `North up · Facing N 000°`.
- `RackInk.cs` loses the unused cream crown drawing. The guide's half-map diagram already borrowed the tablet's Crop and Habitat colours, so it now shows the same gold and the 2D game's Habitat green.
- Removed cream code: the round number chips, shield and halo drawings, the old number placement and its symbol sizes, the cream page colours, and every cream style rule for both screens. The tree portraits are kept and still used.

## What the screens show

**Tablet.** Title, underlined Inspect and Work Plan tabs and "Press T to lower" across the top. The map sits on the left in landscape and on top when held upright, with the rack name, zoom factor, Wider view and the − / + buttons in one pill and a north pill. North stays up and only the arrow turns. Each living tree is the 2D game's own top-down picture for its species (three variants each), at its real crown radius, over a soil floor with the extraction racks' worn strips and ruts. A species without pictures gets a plain drawn crown. Crop, Habitat and Fell keep the 2D map's badges (gold C, green H, dashed amber slashes). The key strip below the map names Crop, Habitat, Fell and Competitors, and also Active half and Suggested whenever those appear. With all six in the landscape column it wraps to a second row. The details panel shows the picked, pointed-at or in-sight tree: portrait, species and status, name, mark chip, three size boxes (Diameter, Height, Crown r.), stem form, crown class and defect note, then the competitor list and the symbol key. The footer shows the draft counts, the bearing and "Read only".

**Competitor badges.** Each ranked competitor gets the 2D badge: its engine rank in the rank colour, a stem-form icon, and a taller, level or shorter icon, with a dashed ring in the rank colour round its crown and a line to the Crop Tree. The rules are the 2D `map-key.js` ones (`fieldTagData`, `STEM_PATHS`). Class A is straight and Class B sweep. Class C is forked, coarse or cavity from the defect note, and any other defect otherwise. A tree is level within 1 m of the Crop Tree's height either way. Every visible ranked trunk gets a badge, including one marked to fell and one that is itself a Crop Tree. A badge never covers a trunk, the arrow, a paint badge, a pill or another badge, and stays nearer its own trunk than any other listed trunk. Pointing at or clicking a badge names that badge's own tree, wherever it has moved to. Only after that does the nearest crown win. The same badges appear in the tablet list and the Inspector list, with diameter and distance. Unity does not calculate any rank, score or crowding. The list shows the engine's ranks only.

**Tree Inspector.** Portrait, "SPECIES · LIVING" or "STANDING DEAD", the name (`Rack 1 · Tree 99`) and a mark chip (`C · Crop Tree`, `H · Habitat Tree`, `X · Marked to fell` or `No mark`). Then the three size boxes, stem form · crown class · defect note, the Competitors list with badges and a symbol key naming every icon that can appear, the guide's coaching note, and the spray keys and E · Close as pills.

## Kept functions

Listed from the brief before the work started and checked in the L91 player (shot names are in `after/` of the evidence folder) or in EditMode.

- [x] Zoom with the wheel and the − / + buttons (`second-zoom`, `second-whole-zoomed-out`; `ZoomKeepsThePointUnderThePointer`, `ZoomStaysBetweenTheWholeMapAndEightTimes`).
- [x] Pan by dragging and by walking (`second-drag`, `second-pan`; `ADraggedMapFollowsThePointerUntilItReachesTheEdge`, `PanningNeverLeavesTheRacks`).
- [x] Picking a tree on the map, and Clear pick (`badges-badge-*-click` shows MAP PICK and the picked tree; `ASmallMovePicksButADragOnlyPans`).
- [x] Wider view and back (`second-wider`, `steep-wider`, `mixed-wider`; `TheMapOpensOnTheOccupiedRackWithTheWiderViewOneStepAway`).
- [x] Whole rack, zoomed right out (`second-whole-zoomed-out`, `steep-whole-zoomed-out`).
- [x] Contours / slope tags. The base tablet has no contour lines; what it has is the 10 m distance tags down the rack side, and they are kept (`steep-*`, 10 m to 70 m).
- [x] Active-half outline (dashed, `second-*`), and Active half in the key when it shows.
- [x] Suggested trees (dashed gold rings), and Suggested in the key when they show.
- [x] Work Plan page with Previous / Next (`second-plan`, `second-plan-next`).
- [x] Every hold and size: straight, towards, away, upright, each big and compact (`second-[in-|wide-]{straight,towards,away,portrait}-{big,small}`; `CompactLeavesTheAimClearAndExpandedIsMuchLargerForEveryHold`, `EveryHoldWorksWithEveryHudAndSurvivesLowering`).
- [x] Walking with the tablet raised (`second-walking-raised`).
- [x] Guide beside the tablet (every tablet shot; `TheTabletStopsShortOfTheGuideCard`).
- [x] Draft counts and "Read only" in the tablet footer (`dead-read-only`, every tablet shot).
- [x] Two headings: north stays up and only the arrow turns (`second-north`, `second-turn`; `NotebookOnlyTheArrowTurns`).
- [x] E on another trunk switches the Inspector (`opening-insp-switch`; `InspectAnotherTrunkWithOnePress`).
- [x] E on the same trunk closes it (`opening-insp-same-close`), and E on empty ground closes it (`opening-insp-ground-empty` then `opening-closed`).
- [x] Esc closes it (`opening-insp-esc`; `NotebookEscapeClosesTheSwitchedSheet`).
- [x] Spraying with the Inspector open: Crop, Fell and Habitat (`opening-insp-crop-sprayed`, `opening-insp-fell`, `opening-insp-habitat`; `ThePaintGoesOnWithTheInspectorOpenButNotUnderATabletOrMenu`).
- [x] Left-clicking a Crop Tree opens its separate competitor list (`opening-crop-list`; `AClickOnACropTreeOpensItsListAndShutsTheInspector`). That list has its own style and does not share the tablet or Inspector rules, so it is unchanged.
- [x] Coaching note in the Inspector during the first walk (`opening-insp-*` at both sizes).
- [x] Waiting and empty competitor messages ("Competitors are still being ranked." and "No ranked competitors."). These were checked only in EditMode (`NotebookDistinguishesMissingAndEmptyRankLists`, `ACropTreeWithNoRivalToMarkSaysHowToGoOn`). The walks always had ranks ready.
- [x] Standing dead trees: the Inspector says STANDING DEAD (`dead-insp-dead`). As before, the tablet map does not draw dead trees.
- [x] States the mockup does not draw use the same style: upright, compact, Work Plan, coached steps, no tree picked ("Stand map · Point at a tree on the map"), and no list.

## Assets

Route: the 2D game's own files, copied from 2D `837a67863`. The crown PNGs are copied byte for byte. The fonts are the 2D WOFF2 variable fonts, pinned to static TrueType instances with fontTools. They live in `Bridge/Resources/TabletCrowns` and `Bridge/Resources/TabletFonts`, each with a `PROVENANCE.md`, and the fonts with both OFL licences. They load through `Resources.Load` and USS `resource()`. No package or import setting outside these folders changed. Each crown picture's import settings are in its own `.meta`.

| | Repository bytes | Player bytes |
| --- | ---: | ---: |
| 18 crown PNGs (6 species × 3) | 2,503,051 | ≈ 1,539 KB (BC3 + mips) |
| 6 TTF fonts | 198,152 | ≈ 196 KB |
| Licences, provenance, `.meta` | 63,077 | ≈ 11 KB |
| **Total** | **2,764,280** (1,430,024 under the 4 MB stop line) | **≈ 1.75 MB** |

Details are in `ASSET-SIZE.md` in the evidence folder.

## Tests

Full EditMode on the last code commit `c7934570f`, in batch mode: **807 total, 807 passed, 0 failed, 0 skipped** (6 min 39 s), with no compiler warning from any changed file. The base was 764/764. The new tests add 43 cases.

New tests:
- `RackTabletLookTests` (new file, 40 cases). Stem-form rules (11 cases, each 2D class and defect). Height rules (11 cases, including exactly 1 m either side and 0 m). Badge widths. The symbol key lists only icons in use. Each species loads its own three crown pictures (6). An unknown or empty species gets the plain crown (3). Both font families load and have a glyph for every character the screens use (6). The licence sits beside each font.
- `RackTabletTests.AllFiveBadgesShowWhenOneIsMarkedToFellAndOneIsACropTree` and `RackTabletTests.PointingAtAMovedBadgeNamesItsOwnTree`.
- `RackFirstWalkTests.InspectorBadgesShowForACompetitorMarkedToFellAndOneMarkedAsACropTree`. This checks engine ranks 1–3, each stem and height icon, and the key, in order.

Old tests changed, only where they asserted the cream look:
- `RackTabletTests.MapNumbers*` → `MapBadges*`: six methods, seven cases. These are FellMark, DenseHillside, ClearTheArrow, Corner, NearestOwnTrunk at ×22 and ×70, and VisibleOnly. They check the same rules against the badge rectangles in place of the round numbers. The badge boxes are bigger than the number chips, so two layouts moved. **Corner** now uses the bottom-left corner, because the map's top-left corner holds the zoom pill. **NearestOwnTrunk** keeps the two trunks the same distance apart (35.4 map units) but puts them beside the arrow, which is now fixed at the plot centre. The helper `CheckNumbers` became `CheckTags`, with the same checks plus no cover over any pill.
- `RackTabletTests.NotebookOnlyTheArrowTurns`: only the spacing in the expected bearing text changed, to `North up · Facing {compass} {angle:000}°`. The headings and arrow checks are the same.
- `RackHudTests.MarkersStayReadableButNeverSwampACrown`: the old symbol size becomes the badge radius and tag height, with the same limits idea.
- `RackFirstWalkTests.NotebookShowsTheInspectedTreeAndEngineRanks`: new kicker (`SITKA SPRUCE · LIVING`), size boxes in order (Diameter, Height, Crown radius), and the stem-form line. The same engine ranks and order.
- `RackFirstWalkTests.TheKeybarNamesTheLensAndTheInspectorItsCan`: checks the key pills and the `E · Close` button in place of one joined key line. The words are unchanged.

Negative runs: the key new rules were broken one at a time in a scratch copy and the tests were run against each. All 10 were caught:
- the level boundary made exclusive;
- heights compared the wrong way round;
- forked drawn as coarse;
- Class B ignored;
- pointing naming the nearest crown before the badge;
- badges allowed over a trunk;
- badges allowed over the arrow and paint badges;
- a badge not kept nearest its own trunk;
- Inspector badges losing their icons;
- the wrong crown picture.

Logs are `logs/mutants-look.out` and `logs/mutants-look-rerun.out` in the evidence folder. Three breaks first failed to compile, so they were rewritten and run again in the rerun. The working tree was restored after each break.

## Player checks

Release Linux x64 player L91, built from `c7934570f` with the real 2D host from `837a678`. It ran at 1920×1080 and 1280×720 on a private display, through the lock wrappers. The walks:
- **opening**: inspect, switch, close, Esc, Crop spray, the separate list, Fell spray, Habitat spray, the tablet, E on bare ground.
- **second half**: every hold and size, compact and expanded, north, a turned heading, walking raised, zoom, drag, pan, whole rack, wider view, Work Plan pages.
- **badges**: point at and click every badge.
- **Scenario 2 mixed** and **steep slope**: inspector, holds, whole rack, wider view.
- **dead**: inspect a standing dead tree, and the read-only tablet.

That is 166 after shots. Every one was opened and looked at, in contact sheets. Nothing overlaps or clips, nothing covers the aim point, and the text is readable at 720p. The coached Inspector ends at y=606 at 720p, above the bottom band at 636.

The first 720 opening run lost window focus on the private display after the bare-ground turn, and the game paused. That run was repeated (`-r2`) and all 15 of its shots are normal.

Pointing at and clicking badges 1, 2, 4 and 5, wherever placement had moved them, named Trees 57, 67, 73 and 72. Those are the engine's ranks 1, 2, 4 and 5 for Tree 65. Badge 3 is drawn correctly in the same shot, inside the tinted active half, but the screenshot colour finder did not pick it up, so it was not pointed at or clicked in the player. The EditMode test covers the same rule. Pointing shows ON THE MAP, and clicking shows MAP PICK with Clear pick.

Before shots: the same walks on L88, at both sizes. The 1080 opening walk stopped at its Fell step because the old build's camera was looking at the ground. Its earlier shots are kept.

Every one of the 54 player runs had 0 exceptions in its `Player.log` and released the walk lock.

## Frame times

Second-half walk, standing still near Tree 65, straight expanded hold. Each state was timed over 5 s with `CCF_NOPRESENT=1`. Runs went in the order L88, L91, L91, L88 at each size, so drift as the GPU warms falls on both builds. The figures are frame intervals in milliseconds.

| run | exceptions | neither median / p95 (n) | inspector median / p95 (n) | tablet median / p95 (n) | whole-rack median / p95 (n) |
|---|---|---|---|---|---|
| after-L91-bench-1080-a | 0 | 15.81 / 16.73 (315) | 16.62 / 18.39 (297) | 18.39 / 19.29 (271) | 19.36 / 21.50 (255) |
| after-L91-bench-1080-b | 0 | 16.02 / 17.59 (310) | 16.53 / 18.03 (301) | 19.31 / 21.68 (254) | 19.05 / 21.18 (259) |
| after-L91-bench-720-a | 0 | 13.01 / 14.62 (383) | 14.03 / 16.15 (354) | 14.71 / 16.73 (337) | 14.42 / 15.65 (348) |
| after-L91-bench-720-b | 0 | 13.15 / 15.08 (378) | 13.90 / 15.89 (356) | 14.56 / 16.20 (341) | 14.46 / 16.03 (345) |
| before-L88-bench-1080-a | 0 | 13.47 / 15.04 (369) | 14.24 / 16.01 (342) | 17.80 / 19.67 (279) | 18.53 / 20.42 (267) |
| before-L88-bench-1080-b | 0 | 16.19 / 17.23 (308) | 17.26 / 19.39 (287) | 19.87 / 21.97 (247) | 20.13 / 22.67 (244) |
| before-L88-bench-720-a | 0 | 12.86 / 14.22 (388) | 13.42 / 15.30 (369) | 14.72 / 16.71 (336) | 15.93 / 18.24 (312) |
| before-L88-bench-720-b | 0 | 12.96 / 14.98 (383) | 13.21 / 15.55 (372) | 14.90 / 16.15 (334) | 15.75 / 17.65 (315) |

Mean of the two medians, before → after:

| State | 1080 | 720 |
| --- | --- | --- |
| Neither | 14.83 → 15.92 | 12.91 → 13.08 |
| Inspector open | 15.75 → 16.58 | 13.32 → 13.97 |
| Tablet raised | 18.84 → 18.85 | 14.81 → 14.64 |
| Whole rack on the tablet | 19.33 → 19.21 | 15.84 → 14.44 |

"Neither" runs none of the changed code, yet it moved by 1.1 ms at 1080, so differences under about 1 ms are noise on this laptop. The tablet and whole-rack states, where the crown pictures draw, are the same or faster. The Inspector costs about the same extra over "neither" as before: +0.66 against +0.92 at 1080, and +0.89 against +0.41 at 720.

The bench screenshots are black because nothing is presented in this mode. The states are confirmed by the tablet layout lines in each log and by the step in frame time when the tablet goes up.

## Not tested

- Windows and macOS players. Only the Linux x64 player was run.
- The live "still being ranked" and "No ranked competitors" messages. They were covered in EditMode only, because every walk had ranks ready.
- Dead trees on the tablet map. The map never drew them, before or after. Only the Inspector's STANDING DEAD state was looked at.
- Contour lines. They do not exist on the base tablet, so only the 10 m distance tags were checked.
- Screen sizes other than 1920×1080 and 1280×720, and UI scale settings.
- A real-hardware gamepad. Mouse and keyboard only.
- The before (L88) opening walk stopped at its fell step. The old build's camera was looking at the ground when the click came, so the click found no trunk. The before shots up to that point (unmarked, switch, close, Esc, crop sprayed, crop list) are kept. The after build ran the whole walk. No camera or input code changed.

## Where the result differs from the mockup

- **The key wraps.** The mockup's key shows four entries. With Active half and Suggested also showing, six entries do not fit one row of the landscape map column, so the key wraps to a second row instead of squeezing the icons.
- **No Crop / Habitat shields on competitor badges.** The 2D badge can carry a small shield when the competitor is itself a Crop or Habitat Tree. The mockup leaves it out, so the build does too. On the map such a tree still carries its own paint badge (gold C, green H or amber slashes) next to its competitor badge.
- **"Crown r."** On the tablet card the third size box says "Crown r." because "Crown radius" does not fit a third of the narrow details column at the mockup's figure size. The Inspector, which is wider, says "Crown radius".
- **Key shown when upright.** The mockup draws only the landscape tablet. Held upright, the key sits under the map in the same style, with tighter spacing.
- **The symbol key wraps** under the list in the narrow column, where the mockup draws one line.
- **The coached Inspector is a little more compact** than the mockup's uncoached one, and starts nearer the top bar, so the coaching note and pills end above the bottom band at 720p. Without coaching the spacing matches the mockup.
- **The separate competitor list** (left-click on a Crop Tree) keeps its existing style, because it does not share the tablet or Inspector styling. The brief allowed restyling it only if it did.

## Repository checks

- Every changed path is on the brief's allowed list. No scene, prefab, project setting, package, `Tools/` file or `Assets/InnerverseInteractive` file is in the branch.
- `git diff --check 7f4ba6da4 HEAD` passes once two kinds of file are left out. The new `.meta` files carry Unity's usual trailing space after `userData:` and similar keys, which 1,868 existing `.meta` files also have. The two OFL texts are copied unchanged.
- Privacy scan of the branch diff, commit messages and this folder found no personal name, account handle or absolute host path. All 15 JPEGs were saved from fresh images, with no EXIF, ICC or text chunks.
- Each commit message ends with `Executed-By: anthropic/claude-opus-5.5/high` and has no other attribution line.
- No licence copy is in the evidence or build folders.

## Screenshots

In this folder, 15 JPEGs (1280 wide, metadata stripped):
- `before-` and `after-1920x1080-second-north.jpg`, and `before-` and `after-1280x720-second-north.jpg`: the tablet, cream against 2D look.
- `before-` and `after-1920x1080-opening-insp-crop-sprayed.jpg`, and `after-1280x720-opening-insp-crop-sprayed.jpg`: the coached Inspector on a new Crop Tree.
- `after-1280x720-opening-insp-fell.jpg` and `after-1280x720-opening-insp-habitat.jpg`: marked to fell, and Habitat.
- `after-1920x1080-badges-badge-2-click.jpg`: a clicked, moved badge naming its own tree (MAP PICK).
- `after-1920x1080-second-portrait-big.jpg`: upright.
- `after-1920x1080-second-plan.jpg`: Work Plan.
- `after-1920x1080-mixed-straight-big.jpg`: Scenario 2 mixed.
- `after-1280x720-steep-wider.jpg`: slope, wider view at 720p.
- `after-1920x1080-dead-insp-dead.jpg`: standing dead.

All before and after shots are in the evidence folder under `before/` and `after/`, outside Git.
