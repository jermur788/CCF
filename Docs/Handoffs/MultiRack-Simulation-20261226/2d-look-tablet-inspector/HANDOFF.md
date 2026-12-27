# Field Tablet and Tree Inspector · 2D look

Local branch `feat/unity-3d-2d-look-tablet-inspector-20261226` from `7f4ba6da4e75179eeb675ddecd1739698b107ebd`. Display only. Nothing is pushed or merged. This is the state after the one repair round. Integration is still to come.

The owner replaced the cream notebook style with the 2D game's look and approved the mockup ("build as shown"). Both screens now use dark green panels, pale text and gold accents. Headings and large figures use Newsreader, and everything else uses Figtree. The black top and bottom bars and the guide panel are unchanged. So are marking, ranking, saves, bridge calls and simulation rules.

## Commits

| Commit | What it does |
| --- | --- |
| `5fdf6c427` | Adds 18 crown pictures (`Bridge/Resources/TabletCrowns`) and 6 static font files (`Bridge/Resources/TabletFonts`), with both OFL licences and a provenance note in each folder. |
| `0108ec892` | Restyles both screens and adds the competitor badges, tests and stylesheet. |
| `ff92d532a` | After the first player look: the key keeps its icons in the landscape map column, and the coached Inspector ends above the bottom band. |
| `c7934570f` | After the second player look: with all six entries the key wraps to a second row, and at 720p the coached Inspector tightens a little more. |
| `599121262` | The first handoff, with 15 JPEGs from L91. |
| `fe06dbb26` | Two faults found in review. Competitor rows put the badge, name and figures on one centre line. At the whole-map zoom, every rack and its marks sit clear of the map pills. Adds one test with four cases. |
| `275e7a4b8` | The handoff for that fix, with 16 JPEGs. |
| `38927f697` | **Repair round, last code commit.** The details side fits in every hold and size, and a still pointer gives a still map. Details below. |
| (this commit) | Updates this handoff, and replaces the JPEGs with 16 from L99 and L88. |

## Repair round

An independent review of `275e7a4b8` found two blocking faults and three small ones. All five are fixed in `38927f697`.

### 1. The details side overflowed when a tree was shown

**Cause.** Two things combined. First, the runtime theme gives every label its own margins and padding. Second, UI Toolkit lets every child shrink by default. With a tree, five rows and the key, the parts were squeezed instead of overflowing. Figures dropped out of their boxes, the chip was cut, the note printed over the next line and the height icons slid under the footer.

**Change.**
- `WalkOverlays.uss`:
  - Inside `.tablet-card`, labels have no theme margin or padding, the card's parts never shrink, and the card clips at its edge.
  - The spacing each part needs is restated with `.tablet-card` in front, so it still applies.
  - Rows are 3 units apart instead of 4.
  - Held upright, the map is 310 units tall instead of 350. That gives the card 411 units instead of 371, the same as the landscape card's 421 less 10.
- `RackTablet.cs`, `TabletCard`. The card goes back to the mockup's single stem-form line:
  - The line reads `Stem form <class> · Crown <vigour> · <defect>`.
  - "Competitor N of Tree M" is no longer a separate line. It is the last item on the stem-form line, and it shows only when the shown tree is not in the list below. When the tree is in the list, its row gets a gold outline instead, because the list already gives its rank. No fact is lost.
- The symbol key names only the stem and height icons in use in the list, in a fixed order. It used to always name Straight, Sweep, Level and Taller, plus any extra icons.
- No text size changed.

**Proof.**
- `RackTabletFitTests` (new) builds the real page and lays it out at 800×500 and 500×800, using the same theme, stylesheets and fonts as the game. It checks that no label, badge, icon or portrait is past the card, that no label is squeezed below its own text height (wrap included), and that no two parts overlap.
- It runs 11 contents in each hold:
  - a Crop Tree in sight;
  - Marked to fell and Approved to fell, each picked with the note;
  - a Habitat Tree on the map with the note;
  - an unmarked tree with no form assessed, with the note;
  - the shown tree outlined in the list;
  - a standing dead tree with a list;
  - the Stand map prompt;
  - waiting for the list;
  - no ranked competitors;
  - no list.
- The longest content is a European beech, Tree 145, Class C, co-dominant, "Coarse branching", "Competitor 5 of Tree 145", MAP PICK with Clear pick, and five rows that use all five stem icons and all three height icons. All 22 cases pass.
- Measured fit, worst case:
  - landscape: 402 of 421 units used (19 spare), with the stem-form line on 2 lines and the key on 2;
  - upright: 400 of 411 (11 spare).
- In the L99 player, the tablet logs a `CCF_TABLET_FIT` line each time the card's content changes, using the same check on the live card. Across all 16 L99 walks, 581 lines were logged, every one with `faults=0`. The smallest gap was 26.7 units (upright, Tree 75 picked with "Competitor 3 of Tree 79"). The stem-form line never took more than 2 lines, and the key never more than 1.

### 2. A still pointer on a Crop Tree's badge flipped the map

**Cause.** The map ranked competitors for whatever tree was under the pointer. Over a badge whose tree is itself a Crop Tree, the map re-ranked for that tree and its badges moved. That put a different badge under the pointer, which re-ranked again, frame after frame.

**Change.** `RackTablet.cs`:
- A small new class, `MapPointer`, keeps the hovered and picked trees apart.
- The map ranks for the picked Crop Tree only. With no pick, it ranks for the walk's Crop Tree, or else the nearest ranked one. Pointing never changes which Crop Tree the map shows.
- Pointing at a badge or trunk still names that tree on the card ("ON THE MAP"), and its row is outlined if it is in the list.
- A click picks the tree. If the tree is a ranked Crop Tree, the map then shows its own competitors.
- After a click, the card keeps the pick and ignores what is now under the pointer until the pointer moves more than the drag threshold (6 units). Then pointing works again.
- The map works out the focus once per frame, so the badges, rings, lines, list and heading always belong to the same Crop Tree.

**Proof.**
- `RackTabletTests.AStillPointerOnACropTreesBadgeGivesAStillMap` and `AStillPointerOnACropTreesOwnTrunkGivesAStillMap` (new):
  - Two Crop Trees, A and B, are each other's competitors, with six other trees.
  - Each frame, they run the pointer, focus and badge placement just as the tablet does.
  - With the pointer held still on B's badge for 30 frames, the focus stays A and no badge moves. After a click on it, B is picked and stays picked and still for 30 frames, although another badge now lies under the pointer. Over A's own trunk and then B's, the result is also still.
- In the L99 player, the mixed walk points at Rack 2, where Trees 92 and 95 are each other's competitors, at both sizes. In turn, it holds the pointer still on badge 3 (Tree 95), clicks it, then points at Tree 95's trunk and then Tree 92's.
- At each step it grabbed 6 frames over the whole tablet and compared them pixel by pixel:
  - every step at 1080, and every step but the first at 720: 0 pixels changed;
  - the first step at 720: 2 of the 5 pairs differed by 1 colour level, with 0 pixels changed by more than 40;
  - no `CCF_TABLET_FIT` line was logged during the hover or trunk bursts, so the card did not change.
- What each step showed:
  - Pointing at badge 3 showed "ON THE MAP · Rack 2 · Tree 95" over "Competitors of Tree 92", with row 3 outlined.
  - Clicking showed "MAP PICK · Rack 2 · Tree 95" with Tree 95's own list. Tree 92 is rank 5 in it, and the stem-form line ends "· Competitor 3 of Tree 92".
  - Pointing at Tree 92's trunk after that showed "ON THE MAP · Rack 2 · Tree 92" over "Competitors of Tree 95", with row 5 outlined.

### 3. The lone "·" at a line end

Each separator now starts the words after it: "· Crown" and "· <defect>". It is no longer a label of its own, in the Inspector (`RackWalkHud.cs`) and on the tablet. When the line wraps, the dot moves to the start of the next line with its words. Seen at 720p in the Inspector ("· Forked stem", "· Minor sweep") and on the landscape tablet ("· Coarse branching", "· Straight bole · Competitor 3 of Tree 92").

### 4. Size-box labels in capitals

Done: DIAMETER, HEIGHT and CROWN RADIUS in the Inspector, and DIAMETER, HEIGHT and CROWN R. on the tablet, at both sizes. They fit in every shot, and the fit test includes them.

### 5. Dead code and one wrong line

- Removed: the unused `tablet-brand` class, `Show(portrait, true)`, the extra seventh slot in the stem-form words, and `UsualStems` and `Heights` in `RackMapInk.cs`. The last two are no longer used once the key shows only icons in use.
- This handoff now says that Suggested trees have solid amber rings. The earlier text said "dashed gold".

## Files

Runtime, under `Assets/ForestPrototype/Bridge`: `RackTablet.cs`, `RackMapInk.cs`, `RackWalkHud.cs`, `RackHudState.cs`, `RackMaps.cs`, `RackStand.cs`, `RackTabletView.cs`, `RackInk.cs` and `Resources/WalkOverlays.uss`, plus the two new resource folders.

Tests, under `Assets/ForestPrototype/Editor`: `RackTabletLookTests.cs` (new), `RackTabletFitTests.cs` (new in the repair round), `RackTabletTests.cs`, `RackFirstWalkTests.cs` and `RackHudTests.cs`.

No other file changed. In particular, `RackTabletBody.cs`, `RackCompetitors.cs` and `RackCoach.cs` are untouched. No scene, prefab, project setting, package, save format, bridge call or `Tools/` file changed. The repair round touched only `RackTablet.cs`, `RackMapInk.cs`, `RackWalkHud.cs`, `WalkOverlays.uss` and the four test files.

- `RackMaps.cs` reads each crown's height and its recorded form (quality class, defect note, vigour). The snapshot already carries these, so the badges can show stem form and relative height. `RackStand.cs` passes the crown radius, the badge data and the tree in sight to the HUD. Neither changes what is marked or ranked.
- `RackTablet.cs` fits and centres the map in the part of the plot below the tool and north pills (`UnderPills`, a 44-unit band). Every zoom, pan, pick and drawing call uses that area, so at zoom 1 the whole rack and its marks are clear of the pills. Zoomed in, the map still passes under them. Clamps and culling still use the whole plot.
- `RackTablet.cs` also holds `MapPointer` (fault 2) and the card's fit check, `TabletCard.FitFaults`. The tests and the `CCF_TABLET_FIT` player log line both use the fit check.
- `RackTabletView.cs` only changes the bearing text to `North up · Facing N 000°`.
- `RackInk.cs` loses the unused cream crown drawing. The guide's half-map diagram already borrowed the tablet's Crop and Habitat colours, so it now shows the same gold and the 2D game's Habitat green.
- Removed cream code: the round number chips, the shield and halo drawings, the old number placement and its symbol sizes, the cream page colours, and every cream style rule for both screens. The tree portraits are kept and still used.

## What the screens show

**Tablet.**
- Across the top: the title, underlined Inspect and Work Plan tabs, and "Press T to lower".
- The map sits on the left in landscape and on top when held upright. Its pills show the rack name, the zoom factor, Wider view and the − / + buttons in one, and north in another. North stays up and only the arrow turns.
- Each living tree is the 2D game's own top-down picture for its species (three variants each), at its real crown radius. The pictures sit over a soil floor with the extraction racks' worn strips and ruts. A species without pictures gets a plain drawn crown.
- Crop, Habitat and Fell keep the 2D map's badges: gold C, green H and dashed amber slashes. Suggested trees have solid amber rings.
- The key strip below the map names Crop, Habitat, Fell and Competitors. It also names Active half and Suggested whenever those appear, and with all six it wraps to a second row.
- The details side shows the picked tree, else the pointed-at tree, else the tree in sight:
  - the portrait, "SPECIES · LIVING" and where the tree comes from (IN SIGHT, ON THE MAP, or MAP PICK with Clear pick);
  - the name and the mark chip;
  - three size boxes (DIAMETER, HEIGHT, CROWN R.);
  - one stem-form line;
  - the ranked list, headed "Competitors" for the Crop Tree itself and "Competitors of Tree N" otherwise, with the shown tree's row outlined in gold;
  - the symbol key for the icons in use.
- With no tree, it says "Stand map · Point at a tree on the map." above the list.
- The footer shows the draft counts, the bearing and "Read only".

**Competitor badges.**
- Each ranked competitor gets the 2D badge: its engine rank in the rank colour, a stem-form icon, and a taller, level or shorter icon. It also gets a dashed ring in the rank colour round its crown and a line to the Crop Tree.
- The rules are the 2D `map-key.js` ones (`fieldTagData`, `STEM_PATHS`):
  - Class A is straight and Class B sweep.
  - Class C is forked, coarse or cavity from the defect note, and any other defect otherwise.
  - A tree is level within 1 m of the Crop Tree's height either way.
- Every visible ranked trunk gets a badge, including one marked to fell and one that is itself a Crop Tree. A badge never covers a trunk, the arrow, a paint badge, a pill or another badge. It stays nearer its own trunk than any other listed trunk.
- Pointing at or clicking a badge names that badge's own tree, wherever the badge has moved to. Only after that does the nearest crown win. Pointing never re-ranks the map; a click on a Crop Tree does.
- The same badges appear in the tablet list and the Inspector list, with diameter and distance. In each row the badge, the name and both figures sit on one centre line.
- Unity does not calculate any rank, score or crowding. The list shows the engine's ranks only.

**Tree Inspector.**
- The portrait, "SPECIES · LIVING" or "STANDING DEAD", the name (`Rack 1 · Tree 99`) and a mark chip (`C · Crop Tree`, `H · Habitat Tree`, `X · Marked to fell` or `No mark`).
- The three size boxes (DIAMETER, HEIGHT, CROWN RADIUS) and the stem-form line.
- The Competitors list with badges, and a symbol key for the icons in use.
- The guide's coaching note, then the spray keys and E · Close as pills.

## Kept functions

These were listed from the brief before the work started. Each was checked in a player or in EditMode. The latest player is L99 (`38927f697`), with shots in `after-L99/` in the evidence folder. Earlier players are L91 (`after/`) and L92 (`after-L92/`).

- [x] Zoom with the wheel and the − / + buttons (`second-zoom`, `second-whole-zoomed-out`; `ZoomKeepsThePointUnderThePointer`, `ZoomStaysBetweenTheWholeMapAndEightTimes`).
- [x] Pan by dragging and by walking (`second-drag`, `second-pan`; `ADraggedMapFollowsThePointerUntilItReachesTheEdge`, `PanningNeverLeavesTheRacks`).
- [x] Picking a tree on the map, and Clear pick (`badges-badge-*-click` and `cards-*-pick` show MAP PICK and the picked tree; `ASmallMovePicksButADragOnlyPans`).
- [x] Wider view and back (`second-wider`, `steep-wider`, `mixed-wider`; `TheMapOpensOnTheOccupiedRackWithTheWiderViewOneStepAway`).
- [x] Whole rack, zoomed right out, in every hold and size (`whole-whole-{portrait,straight,towards,away}-{big,small}`, `second-whole-zoomed-out`, `steep-whole-zoomed-out`; `AtTheWholeMapZoomEveryRackAndItsMarksClearThePills`).
- [x] Contours and slope tags. The base tablet has no contour lines. What it has is the 10 m distance tags down the rack side, and they are kept (`steep-*`, 10 m to 80 m).
- [x] Active-half outline (dashed, `second-*`), and Active half in the key when it shows.
- [x] Suggested trees (solid amber rings), and Suggested in the key when they show.
- [x] Work Plan page with Previous / Next (`second-plan`, `second-plan-next`).
- [x] Every hold and size: straight, towards, away and upright, each big and compact.
  - Shots: `second-[in-|wide-]{straight,towards,away,portrait}-{big,small}`, and in the repair round `cards-{hold}-{big,small}-{sight,hover,pick}`, with a tree in sight, pointed at and picked in each.
  - Tests: `CompactLeavesTheAimClearAndExpandedIsMuchLargerForEveryHold`, `EveryHoldWorksWithEveryHudAndSurvivesLowering`.
- [x] Walking with the tablet raised (`second-walking-raised`).
- [x] Guide beside the tablet (every tablet shot; `TheTabletStopsShortOfTheGuideCard`).
- [x] Draft counts and "Read only" in the tablet footer (`dead-read-only`, every tablet shot).
- [x] Two headings: north stays up and only the arrow turns (`second-north`, `second-turn`; `NotebookOnlyTheArrowTurns`).
- [x] E on another trunk switches the Inspector (`opening-insp-switch`; `InspectAnotherTrunkWithOnePress`).
- [x] E on the same trunk closes it (`opening-insp-same-close`), and E on empty ground closes it (`opening-insp-ground-empty`, then `opening-closed`).
- [x] Esc closes it (`opening-insp-esc`; `NotebookEscapeClosesTheSwitchedSheet`).
- [x] Spraying with the Inspector open: Crop, Fell and Habitat (`opening-insp-crop-sprayed`, `opening-insp-fell`, `opening-insp-habitat`; `ThePaintGoesOnWithTheInspectorOpenButNotUnderATabletOrMenu`).
- [x] Left-clicking a Crop Tree opens its separate competitor list (`opening-crop-list`; `AClickOnACropTreeOpensItsListAndShutsTheInspector`). That list has its own style and does not share the tablet or Inspector rules, so it is unchanged.
- [x] Coaching note in the Inspector during the first walk (`opening-insp-*` at both sizes), and the Inspector without coaching (`second-insp-crop`, `mixed-insp-crop`, `steep-insp-crop`).
- [x] Waiting and empty competitor messages ("Competitors are still being ranked." and "No ranked competitors."). These were checked in EditMode only (`NotebookDistinguishesMissingAndEmptyRankLists`, `ACropTreeWithNoRivalToMarkSaysHowToGoOn`, and the fit test's `WaitingForTheList` and `NoRankedCompetitors`). The walks always had ranks ready.
- [x] Standing dead trees: the Inspector says STANDING DEAD (`dead-insp-dead`). As before, the tablet map does not draw dead trees. The read-only tablet card for a dead tree in sight keeps its plain text (`dead-read-only`), as in L91.
- [x] States the mockup does not draw use the same style: upright, compact, Work Plan, coached steps, no tree picked ("Stand map · Point at a tree on the map"), and no list.

## Assets

Route: the 2D game's own files, copied from 2D `837a67863`.
- The crown PNGs are copied byte for byte.
- The fonts are the 2D WOFF2 variable fonts, pinned to static TrueType instances with fontTools.
- They live in `Bridge/Resources/TabletCrowns` and `Bridge/Resources/TabletFonts`. Each folder has a `PROVENANCE.md`, and the fonts folder has both OFL licences.
- They load through `Resources.Load` and USS `resource()`. No package or import setting outside these folders changed. Each crown picture's import settings are in its own `.meta`.

The repair round added no asset.

| | Repository bytes | Player bytes |
| --- | ---: | ---: |
| 18 crown PNGs (6 species × 3) | 2,503,051 | ≈ 1,539 KB (BC3 + mips) |
| 6 TTF fonts | 198,152 | ≈ 196 KB |
| Licences, provenance, `.meta` | 63,077 | ≈ 11 KB |
| **Total** | **2,764,280** (1,430,024 under the 4 MB stop line) | **≈ 1.75 MB** |

Details are in `ASSET-SIZE.md` in the evidence folder.

## Tests

Full EditMode on the last code commit `38927f697`, in batch mode: **837 total, 837 passed, 0 failed, 0 skipped** (7 min 12 s). No compiler warning comes from a changed file. Earlier runs:
- `fe06dbb26`: 811/811;
- `c7934570f`: 807/807;
- the base `7f4ba6da4`: 764/764.

The repair round adds 26 cases:
- `RackTabletFitTests` (new file, 22 cases): 11 contents × 2 holds, laid out for real, as described under fault 1. Each case also checks the card's size, and the cases with the note check that it is kept on the stem-form line. The test lays out the page by calling the panel's internal update method through reflection. It worked under `-nographics` on Unity 6000.6.0f1. A later Unity could rename that method, and then the test would fail loudly, not pass.
- `RackTabletTests.AStillPointerOnACropTreesBadgeGivesAStillMap` and `AStillPointerOnACropTreesOwnTrunkGivesAStillMap` (fault 2).
- `RackTabletTests.AtTheWholeMapZoomEveryRackAndItsMarksClearThePills` gains two upright map sizes (500×234 and 500×273). These are the sizes the player logs now that the upright map is shorter.

Earlier new tests, still present:
- `RackTabletLookTests` (40 cases): the stem-form and height rules, badge widths, the symbol key, crown pictures, fonts and licences.
- `RackTabletTests.AllFiveBadgesShowWhenOneIsMarkedToFellAndOneIsACropTree`.
- `RackTabletTests.PointingAtAMovedBadgeNamesItsOwnTree`.
- `RackFirstWalkTests.InspectorBadgesShowForACompetitorMarkedToFellAndOneMarkedAsACropTree`.
- `RackTabletTests.AtTheWholeMapZoomEveryRackAndItsMarksClearThePills` (4 cases).

Old tests changed in the repair round. Each change follows a change the brief asked for, and none checks less than before:
- `RackTabletLookTests.TheSymbolKeyNamesEveryIconInUse`. It now expects exactly the icons in use, each once, in the key's order, with an icon beside every name, and a fresh key when the list changes. It used to expect Straight, Sweep, Level and Taller to be named even when no row used them.
- `RackFirstWalkTests.NotebookShowsTheInspectedTreeAndEngineRanks`. The size boxes are now in capitals, and the separators are joined to the words after them (`· Crown`, `· Straight bole`). The same facts are checked, in the same order.

Older changes, from before the repair round, where tests asserted the cream look: `MapNumbers*` → `MapBadges*` (seven cases), `NotebookOnlyTheArrowTurns` (bearing spacing), `MarkersStayReadableButNeverSwampACrown`, and `TheKeybarNamesTheLensAndTheInspectorItsCan`. They are described in the history of this file at `275e7a4b8`.

**Negative runs.**
- Repair round (`logs/neg-repair2.out`). The script `tools/neg-repair.sh` swapped in two parts of the `275e7a4b8` behaviour. It put back that commit's `WalkOverlays.uss`, and it put back the old pointer rule (focus follows the pointed-at tree, no pause after a click). Then it ran the 24 new cases:
  - 19 failed and 5 passed, and the files were restored (checksums match).
  - Every case that shows a tree failed in both holds, for example with "45.6 squeezed (3.0 for 21.0)" or "EUROPEAN BEECH · LIVING past the card".
  - Upright, the other cases failed on the old 371-unit card.
  - Both stability tests failed ("frame 0: pointing does not re-rank the map", and "frame 0 on B: the map keeps ranking A").
  - The 5 that passed are short landscape states with no tree shown, which already fitted at `275e7a4b8`: the Stand map prompt, a dead tree, waiting, no ranked competitors and no list.
- Earlier rounds: 10 rule breaks were all caught (`logs/mutants-look.out`, `logs/mutants-look-rerun.out`). `PillBand` set to 0 failed all four pill cases (`logs/neg-pills.out`).

## Player checks

Which evidence is from which player:

| Player | Built from | Evidence folder | Used for |
| --- | --- | --- | --- |
| L88 | `7f4ba6da4` (before) | `before/` | Before shots and frame times. |
| L91 | `c7934570f` | `after/` | The first full set of after shots, and frame times. |
| L92 | `fe06dbb26` | `after-L92/` | The row and pill fixes, at both sizes. |
| L99 | `38927f697` (last code commit) | `after-L99/` | Everything in the repair round, at both sizes, and frame times. |

**L99** (`CCF-S1-20261226-L99-38927f6-Linux-x64`), Release Linux x64 with the real 2D host, ran at 1920×1080 and 1280×720 on a private display, through the lock wrappers. L94 to L98 belong to another lane, so L99 was the next free number. The walks:
- **cards** (new): every hold and size, each with a tree in sight, a tree pointed at and a tree picked. It also points at and picks a tree whose card carries "Competitor N of Tree M", upright and straight. These are Trees 75 and 78 ("Competitor 3 of Tree 79" and "Competitor 4 of Tree 79"). Outlined rows were seen too (Tree 73 row 4, Tree 72 row 5).
- **opening**: the Inspector with coached steps (unmarked, switch, close, Esc, Crop spray, the separate list, Fell spray, Habitat spray, E on bare ground). It also includes the tablet upright with a tree in sight, upright pointing at and picking the fell-marked badge 1 (Tree 93), and straight with a pick and a pointer.
- **second half**: every hold and size at the opening zoom and wider view, plus zoom, drag, pan, north, a turned heading, walking raised, Work Plan pages and the uncoached Inspector.
- **whole**: every hold and size zoomed right out.
- **badges**: pointing at and clicking all five badges near Tree 65.
- **Scenario 2 mixed**: holds, whole rack, wider view and the Inspector. It also holds the pointer still on the mutual Crop Trees 92 and 95, as described under fault 2.
- **steep slope**: holds, whole rack, wider view and the Inspector.
- **dead**: inspecting a standing dead tree, and the read-only tablet.

That is 260 shots, plus 48 burst frames. Every shot was opened at actual size, cropped to the screens, and the details side was read line by line:
- Nothing overlaps or is cut, and every figure sits inside its box.
- The chip clears the boxes, and the stem-form line is one line, or two in landscape when the defect or the note is long.
- Five rows fit, and the key names every icon in the rows and nothing else, above the footer.
- Text is readable at 720p. Compact holds are smaller, as before.

Pointing at and clicking all five badges named Trees 57, 67, 62, 73 and 72 at both sizes. These are the engine's ranks 1 to 5 for Tree 65. Pointing shows ON THE MAP and outlines that row. Clicking shows MAP PICK with Clear pick, and the map and list stay on Tree 65, which is the walk's Crop Tree.

All 16 L99 walk runs and the 4 L99 bench runs had 0 exceptions in their `Player.log`. Every run released the walk lock. Earlier: all 67 runs on L88 to L92 had 0 exceptions.

## Frame times

The repair round changes what the tablet draws each frame. The map works out its focus once, and the card is checked for fit every 15 frames and only measured when its content changes. So the frame times were measured again, L92 against L99.

Second-half walk, standing still near Tree 65, straight expanded hold. Each state was timed over 5 s with `CCF_NOPRESENT=1`. The runs went in the order L92, L99, L99, L92 at each size, so drift as the GPU warms falls on both builds. The figures are frame intervals in milliseconds.

| run | exceptions | neither median / p95 (n) | inspector median / p95 (n) | tablet median / p95 (n) | whole-rack median / p95 (n) |
|---|---|---|---|---|---|
| after-bench-L92-bench-1080-a | 0 | 13.31 / 14.00 (374) | 13.47 / 13.97 (371) | 16.59 / 17.34 (301) | 17.12 / 17.79 (291) |
| after-bench-L99-bench-1080-a | 0 | 15.73 / 16.37 (318) | 15.93 / 16.53 (314) | 18.09 / 19.18 (274) | 18.14 / 18.93 (275) |
| after-bench-L99-bench-1080-b | 0 | 15.97 / 16.52 (313) | 16.94 / 17.61 (294) | 18.75 / 19.48 (265) | 18.36 / 19.06 (272) |
| after-bench-L92-bench-1080-b | 0 | 15.69 / 16.32 (319) | 16.14 / 16.95 (308) | 18.56 / 19.27 (269) | 18.20 / 18.94 (274) |
| after-bench-L92-bench-720-a | 0 | 12.47 / 13.19 (402) | 12.71 / 13.23 (393) | 13.98 / 14.60 (358) | 13.74 / 14.42 (364) |
| after-bench-L99-bench-720-a | 0 | 12.30 / 12.98 (406) | 12.97 / 13.57 (385) | 13.81 / 14.54 (361) | 13.72 / 14.37 (364) |
| after-bench-L99-bench-720-b | 0 | 12.58 / 13.25 (396) | 12.73 / 13.30 (393) | 14.03 / 14.63 (356) | 13.99 / 14.82 (357) |
| after-bench-L92-bench-720-b | 0 | 12.31 / 13.05 (406) | 12.47 / 13.12 (401) | 13.81 / 14.38 (362) | 13.61 / 14.33 (367) |

Mean of the two medians, L92 → L99:

| State | 1080 | 720 |
| --- | --- | --- |
| Neither | 14.50 → 15.85 | 12.39 → 12.44 |
| Inspector open | 14.80 → 16.43 | 12.59 → 12.85 |
| Tablet raised | 17.57 → 18.42 | 13.89 → 13.92 |
| Whole rack on the tablet | 17.66 → 18.25 | 13.67 → 13.86 |

The first L92 run at 1080 was faster than the other three in every state, by 1.0 to 3.5 ms. That includes "Neither", which runs none of the changed code. That one run makes up the 1080 gap. Against the second L92 run alone, L99 is within 0.5 ms in every state: tablet 18.56 against 18.09 and 18.75, whole rack 18.20 against 18.14 and 18.36. At 720 all four runs agree within 0.4 ms. The cost of raising the tablet over "Neither" is the same or lower: 2.57 ms on L99 against 3.07 on L92 at 1080, and 1.48 against 1.50 at 720. As before, differences under about 1 ms are noise on this laptop.

The bench screenshots are black because nothing is presented in this mode. The states are confirmed by the tablet layout lines in each log.

The L88 and L91 frame times (before → after the first build) are in this file at `275e7a4b8`.

## Not tested

- Windows and macOS players. Only the Linux x64 player was run.
- The live "still being ranked" and "No ranked competitors" messages. They were covered in EditMode only, including the fit test, because every walk had ranks ready.
- Approved to fell on the tablet card in a player. No walk offers an approved draft. It is covered by the fit test.
- The longest species name ("European beech") in a player. The Scenario 1 and 2 walks show Sitka spruce, sessile oak and Scots pine. The fit test uses European beech.
- Dead trees on the tablet map. The map never drew them, before or after.
- Contour lines. They do not exist on the base tablet, so only the 10 m distance tags were checked.
- Screen sizes other than 1920×1080 and 1280×720, and UI scale settings.
- A real-hardware gamepad. Mouse and keyboard only.
- The before (L88) opening walk stopped at its fell step, because the old build's camera was looking at the ground. Its earlier before shots are kept.

## Where the result differs from the mockup

- **The note joins the stem-form line.** The mockup has no "Competitor N of Tree M" text. When the shown tree is not in the list, the build ends the stem-form line with it. In landscape that makes the line wrap to a second line. When the shown tree is in the list, the row is outlined in gold instead, which the mockup also does not draw.
- **A long stem-form line wraps in landscape.** A Class C tree with a long defect note ("Coarse branching") takes two lines in the narrow landscape column, where the mockup's Class A line takes one.
- **The symbol key shows only icons in use.** The mockup's key shows Straight, Sweep, Level and Taller. The build shows only the icons the five rows use, so it is often shorter. With all eight icons in use, it wraps to two lines (fit test). No walk used more than one line.
- **Upright, the map is 40 units shorter** than at `275e7a4b8` (310 instead of 350), so the details side has the room it needs. The mockup draws only landscape.
- **The map key wraps** when Active half and Suggested also show. Six entries do not fit one row of the landscape map column.
- **No Crop / Habitat shields on competitor badges.** The 2D badge can carry a small shield when the competitor is itself a Crop or Habitat Tree. The mockup leaves it out, so the build does too. On the map such a tree still carries its own paint badge next to its competitor badge.
- **"CROWN R."** On the tablet the third size box says "CROWN R." because "CROWN RADIUS" does not fit a third of the details column at the mockup's figure size. The Inspector, which is wider, says "CROWN RADIUS".
- **The coached Inspector is a little more compact** than the mockup's uncoached one, so the coaching note and pills end above the bottom band at 720p. Without coaching, the spacing matches the mockup.
- **The map sits a little lower.** At every zoom the map is centred in the part of the plot below the pills, so the whole rack and its marks are clear of them.
- **The separate competitor list** (left-click on a Crop Tree) keeps its existing style, because it does not share the tablet or Inspector styling.
- **The read-only tablet card for a dead tree in sight** keeps its plain text lines (species, name, "Standing dead", mark, size). That was its form before this work, and the mockup does not draw it.

## Repository checks

- Every changed path is on the brief's allowed list. No scene, prefab, project setting, package, `Tools/` file or `Assets/InnerverseInteractive` file is in the branch.
- `git diff --check 7f4ba6da4 HEAD` passes once two kinds of file are left out:
  - The new `.meta` files carry Unity's usual trailing space after `userData:` and similar keys, which 1,868 existing `.meta` files also have.
  - The two OFL texts are copied unchanged.
- A privacy scan of the branch diff, the commit messages and this folder found no personal name, account handle or absolute host path. All 16 JPEGs were saved from fresh images, with no EXIF, ICC or text chunks.
- Each commit message ends with `Executed-By: anthropic/claude-opus-5.5/high` and has no other attribution line.
- No licence copy is in the evidence or build folders.

## Screenshots

In this folder: 16 JPEGs, 1280 wide, with metadata stripped. Each name says which player it shows.
- `before-L88-` and `after-L99-1920x1080-second-north.jpg`: the tablet, cream against the 2D look.
- `before-L88-` and `after-L99-1920x1080-opening-insp-crop-sprayed.jpg`: the coached Inspector on a new Crop Tree, with capitals and joined separators.
- `after-L99-1280x720-opening-insp-fell.jpg`: Marked to fell, in the coached Inspector at 720p.
- A picked tree, upright and landscape, at both sizes:
  - `after-L99-1920x1080-cards-portrait-big-pick.jpg` (Tree 54);
  - `after-L99-1280x720-cards-portrait-big-pick.jpg` (Tree 55);
  - `after-L99-1920x1080-cards-straight-big-pick.jpg` and `after-L99-1280x720-cards-straight-big-pick.jpg` (Tree 73, row 4 outlined).
- `after-L99-1920x1080-cards-straight-note-pick.jpg` and `after-L99-1280x720-cards-portrait-note-pick.jpg`: a picked tree with "Competitor N of Tree 79" at the end of the stem-form line.
- `after-L99-1920x1080-badges-badge-3-click.jpg`: badge 3 clicked; the card names its own tree (MAP PICK, Tree 62).
- `after-L99-1920x1080-mixed-mutual-badge3-click.jpg`: Crop Tree 95 picked from its badge on Tree 92's map. The map now shows Tree 95's competitors, Tree 92 among them.
- `after-L99-1280x720-whole-portrait-small.jpg`: the whole rack, clear of the pills.
- `after-L99-1280x720-steep-wider.jpg`: slope, wider view, at 720p.
- `after-L99-1920x1080-dead-insp-dead.jpg`: standing dead.

The full sets are in the evidence folder, outside Git: `before/` (L88), `after/` (L91), `after-L92/` (L92) and `after-L99/` (L99). The mutual Crop Tree burst frames are `after-L99/*-mixed-mutual-*-f0.png` to `-f5.png`.
