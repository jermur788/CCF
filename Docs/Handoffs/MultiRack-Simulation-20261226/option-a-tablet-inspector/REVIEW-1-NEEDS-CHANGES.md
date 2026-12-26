# Independent review: Option A Field Tablet and Tree Inspector

Reviewed commit: `4971236dbde25627f579cb467326ef6f3469823a` (last code commit `3c4082a7e`), against base `f57ee2d41becfe5abaa459b63791ead44523e2ec`.
Reviewer: Claude Opus 5.6, read-only. Nothing under review was changed, committed, pushed or merged.

## Result

The Tree Inspector meets the brief. The Field Tablet does not yet: its map leaves out competitor numbers, often number 1, at the view it opens with. The build before this change drew them. One blocking finding, six notes.

## What I ran

Twelve player walks against the real 2D host, driven by my own script (`review/tools/rv.py`): ten on L87 and two on L84 for comparison. All twelve exited normally, released their walk and logged no exceptions. They produced 172 screenshots. I opened about 70 of them; the 720p ones at full size, most 1080p ones reduced.

| Walk | Size | Covered |
| --- | --- | --- |
| Opening | 720p, 1080p | Fast E presses, HUD modes, Lens, Q, marking, clearing and re-marking with the card open, tablet over an open card, close button, separate list |
| Opening, one competitor felled | 720p | Tablet before and after, list and card afterwards, gap preview |
| Second half | 720p | All four holds in both sizes, zoom steps, whole rack, two headings, walk mode, marking with the card open |
| Second half, ranks | 720p on L87 and L84, 1080p on L87 | Zoom about a felled competitor, Work Plan pages |
| Second half, holds | 1080p | All four holds in both sizes |
| Mixed forest, rack 2 | 720p | Oak, beech, Sitka and a standing dead tree |
| Steep mountain side, rack 2 | 1080p on L87 and L84 | Slope, oak, beech, Sitka |
| Wet valley, rack 5 | 720p | Alder, birch, Sitka, three-digit tree numbers |

I also read the whole code, style and test diff, rendered all 24 portraits in Chromium from the source drawings, recomputed frame intervals from the raw logs, and read the test and deliberately-broken results.

## Findings

### 1. The tablet map hides competitor numbers at its opening view. BLOCKING, major

`Assets/ForestPrototype/Bridge/RackTablet.cs:491` (`Clear`), used at line 545 in `PlaceRankBadges` (line 498).

A number is drawn only if it is at least 31 page units from every mark symbol, and that includes the symbol of the very tree it labels. `Marker` (line 479) limits the number's offset to about one metre of map scale. At the opening zoom that is about 19 to 25 units in the holds I measured, so a marked competitor can never show its number there. In dense places unmarked competitors lose theirs too.

Reproduce, 1280x720, opening walk:
1. Mark Rack 1 · Tree 99 as a Crop Tree and press T. The map shows 1 to 5.
2. Lower the tablet, mark Tree 93 to fell as the guide asks, and press T again.
3. The 1 is gone. The 3, which belongs to Tree 95, moves next to Tree 93's Fell mark, so it can be read as Tree 93's number.

| Place | Host's ranks | Shown on L87 at the opening view | Shown on L84 |
| --- | --- | --- | --- |
| Opening walk after felling Tree 93, upright | 1 to 5 | 2, 3, 4, 5 | not run |
| Second half, Tree 65, every hold and size, both resolutions | 1 to 5 | 2, 3, 4, 5 | 1 to 5 (720p, straight and upright) |
| Steep slope, Tree 145, 1080p, upright | 1 to 5 | 3 only | 1 to 5 |
| Steep slope, Tree 145, 1080p, straight | 1 to 5 | 3, 5 | 1 to 5 |
| Mixed forest, Tree 92, 720p, straight | 1 to 5 | 2, 5 (1 is Tree 87, which has no mark) | not run |
| Wet valley, Tree 135, 720p, compact upright | 1 to 5 | 2, 3, 5 | not run |

In the second-half walk, the 1 stayed hidden at x3.0, x3.7 and x4.6 and first appeared at x5.8.

Why it blocks: the owner asked for ranked competitors on the map and to "keep everything the tablet does now". Following the tutorial's own instruction removes the most important number. The list beside the map still gives every rank and name, and pointing at a tree gives its rank, but the player cannot see on the map which tree is number 1. The handoff mentions that numbers give way in dense views; it does not say that a marked competitor always loses its number at the opening zoom.

What a fix needs: every ranked competitor inside the opening view shows its number, whether or not it is marked. For example, do not test a number against its own tree's symbol, and allow a smaller gap or a wider offset before giving up. Add a test for it.

### 2. No test covers the numbers on the map. NOTE

No Editor test refers to the map numbers or their placement, which is how finding 1 passed 757 of 757 tests.

### 3. The details and the competitor list can be about different trees. NOTE

In the wet valley the page showed Tree 137, a Crop Tree in sight, above "Competitors · Rack 5 · Tree 135". The list follows the nearest Crop Tree, not the aimed one. That rule is older than this change (`RackTablet.cs:458`), but the list now names the trees, so the mismatch is easier to see. The heading does name the right tree.

### 4. The smallest tablet text is thin in the compact holds at 1280x720. NOTE

"IN SIGHT", "READ ONLY" and the competitor heading are about 9 to 11 screen pixels and look lighter than the old light-on-dark text. I could read them all. The angled-towards compact hold is the weakest. B enlarges the page.

### 5. One HUD chip still says "Marked to Fell". NOTE

In the minimal HUD the can label reads "Marked to Fell" (`RackWalkHud.cs:258`, text from `RackStand.cs:665`). It is outside the two restyled screens and was there before.

### 6. The direction marker can cross the inspected trunk. NOTE

With the card open on Tree 99, "Tree 122 · 12 m" lay across the trunk just above the aim point at 720p. It did not cover the aim point.

### 7. Thin black lines beside the rack on some maps. NOTE

They fan out from the map's corner on the slope and mixed maps. L84 draws the same lines, so this change did not cause them.

## What passed

- **Ranks and facts:** card, tablet list and separate list matched the host's order. DBH, height, stem class, crown class and distances matched the host's data for the trees I compared. Unity does not calculate ranks.
- **Inspector rules:** four fast E presses left the card closed and five left it open. Esc and the close button closed it. E over an open list showed the card and a second E returned to the list. The card followed each change from Crop to clear, Habitat, Fell and Crop again.
- **Spraying:** it worked with the card open. Clicking a Crop Tree opened the separate list and sprayed nothing.
- **Dead tree:** no portrait, "Standing dead", and dashes for the classes.
- **Layout:** no card covered the aim point or was clipped, including the tallest coached card at 720p and three-digit tree names. The guide stayed clear beside the tablet.
- **Tablet:** the map stayed north-up while the arrow turned. Holds, sizes, zoom, whole-rack view, pointing at trees and Work Plan pages worked.
- **Portraits:** all 24 match a fresh Chromium render of the source (mean difference at most 0.13 of 255). Sources are recorded, and the handoff states the pruned-drawing limit.
- **Existing tests:** the edits follow the new wording and data type. None was weakened.
- **New tests:** in the builder's broken run 14 of 16 failed, one or more for each planted fault. The two that passed were cases those faults do not affect.
- **Frame time:** the raw logs support the claim. At 1080p the slower build was whichever ran second, so there is no clear loss.
- **Logs:** no exceptions in the 33 player logs present when I searched, the builder's and mine. Compiler message counts are the same before and after (549 lines each).
- **Fence and privacy:** no file outside the allowed folders, every commit ends with an Executed-By trailer, and I found no personal names or absolute paths in text, image metadata or messages.

## What I did not check

- I did not rerun the EditMode suite or break the code myself, because this checkout has no Unity Library. I read the recorded results.
- I did not capture a direct E switch from one trunk to another: my own attempts missed. For that step I rely on the builder's screenshots, which I opened, and the unit test.
- My clicks did not land on "Wider view", I did not drag the map or click to keep a pick, and my walk-mode step did not record a distance. For those I rely on the builder's captures.
- The waiting and empty list messages were not seen live. Tests cover them.
- Scots pine in the player, Windows, other screen shapes and a physical display.

NEEDS CHANGES
