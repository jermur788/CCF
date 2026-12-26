# Independent re-review: competitor numbers on the Field Tablet map

Reviewed commit: `7f4ba6da4e75179eeb675ddecd1739698b107ebd` (last code commit `ab059413c`), compared with `4971236dbde25627f579cb467326ef6f3469823a`.
Reviewer: Claude Opus 5.6, read-only. Nothing under review was changed, committed, pushed or merged.

## Result

The blocking finding is repaired. At the opening view, every ranked competitor whose trunk was on the map showed its number, marked or not, in all four holds, both sizes and both resolutions. Numbers and order matched the host's own ranks. I found nothing blocking. There are four notes; the first is worth a small follow-up.

## What I ran

Twenty player sessions against the real 2D host, one at a time, driven by my own script (`review2/tools/r2.py` and its two variants). Fourteen were walks on L88: seven routes, each at both resolutions. Six were timing runs, three on L88 and three on L87; the first of each stopped early because of a mistake in my script and gave no timing. All twenty players exited normally, released their walk and logged no exceptions. They produced 208 screenshots. I looked at about 150 of them, mostly as crops at or near actual size.

| Walk (each at 1280x720 and 1920x1080) | Host's ranks 1 to 5 | Numbers shown at the opening view |
| --- | --- | --- |
| Opening, Tree 99 Crop, then Tree 93 marked to fell | 93, 96, 95, 101, 103 | 1 to 5, before and after the mark |
| Same place, Trees 93 and 96 both marked to fell, player almost on Tree 96 | 93, 96, 95, 101, 103 | 1 to 5 |
| Second half, Tree 65 | 57, 67, 62, 73, 72 | 1 to 5 |
| Steep slope, Rack 2, Tree 145 | 149, 138, 151, 141, 154 | 1 to 5 |
| Mixed forest, Rack 2, Tree 92 | 87, 99, 95, 96, 86 | 1 to 5 |
| My case: steep slope, Rack 2, Tree 251 at the top edge. Two competitors are Crop Trees, two are marked to fell, and the player stands almost on one | 256, 240, 250, 257, 255 | 1 to 5 |
| My case: Rack 1, Tree 16 in the corner. Competitors marked Fell, Habitat and Crop, player beside Tree 14 | 14, 19, 23, 25, 10 | 1 to 5 |

The first two rows used the upright hold in both sizes; the double-fell row also used the other three holds. The other rows used all four holds in both sizes. I also covered zooming in, dragging, panning, the whole rack, the wider view, the Work Plan page, pointing and clicking.

Beyond the player I did two things:

- **Simulation.** I copied the placement rule into a script and ran it over 50,400 number positions, using ranks and trees from six racks in four kinds of real host stand. No number was missing and none overlapped the arrow, a mark or another number. In 148 cases (0.3%), all in very dense spots, a number sat nearer another ranked or marked tree than its own. The script's positions agreed with the player screenshots I compared.
- **Test check.** I compiled the shipped placement code and its seven tests outside Unity and planted eight faults.

## Findings

### 1. Pointing at a moved number can name a different tree. NOTE

`Assets/ForestPrototype/Bridge/RackTablet.cs`, `Nearest`, with positions from `NumberPosition`.

The pointer picks the nearest trunk and knows nothing about numbers. A number pushed off its tree's mark can lie closer to an unranked neighbour.

Reproduce, second-half walk, straight hold, either resolution: point at the middle of the red 1. The page says "Rack 1 · Tree 61 · No mark", but the 1 belongs to Tree 57. Clicking keeps Tree 61. Pointing at the left part of the 1, or at the Fell mark, names Tree 57 correctly.

Why it does not block: the line, the Fell mark and the list beside the map all show that 1 is Tree 57, the map is read-only, and the tutorial's Tree 93 is named correctly. A small fix would be to pick the number's own tree when the pointer is on a number.

### 2. At the wider view some links are hard to follow. NOTE

With three racks on the page all five numbers show, but they form a ring around the arrow and marks, and short links disappear under the symbols. The handoff says so and advises zooming in. It is clearer than L84, where numbers covered the arrow and each other.

### 3. No test covers two numbers colliding. NOTE

`Assets/ForestPrototype/Editor/RackTabletTests.cs`, `CheckNumbers`. It asserts that numbers do not overlap, but no case puts two close enough to collide. With the spacing between numbers removed, all seven tests still passed. The shipped code spaces them correctly.

### 4. Distance tags give way beside the numbers when one rack is zoomed right out. NOTE

On the steep slope at x1.0, the "40 m" and "50 m" tags were hidden while the numbers sat next to them. The other tags stayed. The rule that tags give way is older than this repair. At the second-half opening view the "20 m" tag is hidden on both L87 and L88, so that is not new.

## What passed

- **Each number with its own tree:** I compared the screenshots with positions calculated from the host's coordinates. Unmarked competitors carry the number on the crown. Moved numbers sit beside their tree with a short line. At actual size at 1280x720 I could read the numbers and follow the lines at the opening view, including in the compact holds.
- **Symbols:** no number covered a Crop, Habitat or Fell symbol or the arrow. The arrow itself can partly cover the mark of a tree the player is standing beside, as before.
- **Zoom and pan:** numbers followed their trunks and left the map only when the trunk did.
- **Changes:** clearing the Crop Tree removed every number and line. Marking it again brought them back. Marking competitors to fell left the order unchanged.
- **Work Plan and Inspector:** the Work Plan page looked as before. My own Inspector capture missed the trunk, so I relied on the writer's two captures, which are correct, and on the unchanged code.
- **Tests:** the shipped code passed all seven. Putting the old clearance rule back failed five, and six of the other seven planted faults failed at least one test. The writer's own run on the old placement failed all seven, and its messages match the reported fault.
- **Full suite:** the recorded result is 764 of 764. I did not rerun it.
- **Frame time:** in the densest case, at 1280x720, L88 with the tablet raised was no slower than L87. Median milliseconds, two runs each: upright 6.41 and 6.55 on L88 against 6.67 and 6.61 on L87; wider view 9.42 and 9.56 against 9.68 and 9.64. With the tablet down the two builds overlapped (4.47 and 4.72 against 4.69 and 4.63). So I see no slowdown from the new search. The absolute figures are lower than the writer's because the place and method differ.
- **Logs:** no exceptions in any of my walks or the writer's 20.
- **Fence and privacy:** only `RackTablet.cs`, its test file and the handoff folder changed. Both commits end with the Executed-By trailer. I found no personal names or absolute paths in the text, images or messages.
- **Handoff:** its text, rank table and five replaced pictures match what the player shows.

## What I did not check

- I did not rerun the Unity suite, because this checkout has no Library.
- My script did not manage to mark Trees 95 and 101 to fell (I did not look into why), so the most Fell marks I had on ranked competitors at once was two. Four marked competitors of mixed kinds were covered on the steep slope.
- Windows, other screen shapes and a physical display.

APPROVED
