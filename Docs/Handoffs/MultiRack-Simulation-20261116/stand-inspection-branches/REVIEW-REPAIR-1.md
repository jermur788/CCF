# Re-check of Stand Inspection after repair 1

Reviewed `a31dd3e5fe2847b1622e7cd1c26455d90f1e9ed5` (code `f6f0a62347f52513c5d76ac40793e1c6d43d80cf`) against the previously reviewed `d151ac1403ae38d43b7c33f3a8deb43888003af5`. Base: `588ebf8b1dd1bc993b57d1c9a58e1940f95232f4`.

All five repaired findings are fixed. There are no new blocking findings.

Paths below are under `Tools/MultiRackSitkaP1Lab`. `turntable.js` is in `src/Ui/multi/map/view25d`.

## Results

| Finding | Result |
|---|---|
| F-01 pale rings with Crop on | Fixed |
| F-02 rival trunks not clickable | Fixed |
| F-03 panel covers the hover details | Fixed |
| F-04 Tab stuck in the panel | Fixed |
| F-05 Space queues felling from a checkbox | Fixed |

### F-01

The drawn rings were counted on two Scenario 1 trees and one mixed-stand tree.

- With Crop on, no ring stayed on an unmarked, unranked tree that is not a candidate, at radius 5, 8 or 10 m. The first review's tree, R1-3, had 40 such rings with Crop off.
- "Neighbour" and "Large neighbour" also left the ring key.
- With Crop off, or only Habitat on, the rings and key came back as before.
- The panel button, the Overlays switch and `G` gave the same result.

### F-02

Real mouse hovers and clicks were made at 1, 1.5, 2.5, 4 and 6 m up all five rivals, with these selected trees:

- mixed stand: R1-6 and R1-39 at both sizes, and R1-42 at 1280×720;
- Scenario 1: R1-3 at both sizes, and R1-25 at 1280×720.

Every rival with trunk in view could be hovered and ticked on it. Where the pointer met another tree, the tree in front took the click. A few points gave nothing. The one examined closely was where a curved stem had moved away from the straight line being tested.

A second check did not use the page's own picking shapes. Each rival was removed from the picture in turn, and the pixels that changed were tested. Of these, 61% to 87% reported the right tree and the rest reported a nearby tree or nothing. On the two Scenario 1 trees, at least 92% of the empty pixels for each rival were within 2 px of a point that did respond, so they are the soft edges of thin wood. Results at Spread 3× were similar.

One of the 4,000 reference rays changed, and the change is right. The old test stood a plain cylinder in for the trunk. With that cylinder, the ray hits tree A where the drawn trunk is not there, and the page correctly reports tree B behind it.

### F-03

Every visible tree and stump was hovered on R1-6 and R1-25, at 1280×720 and 1920×1080. Each was tried with the side panel open and collapsed, with and without an open lesson, and with and without a ticked rival.

- The details never touched the panel, title, ring key, tool rail, side panel, minimap or lesson, and never left the screen.
- They always sit 8 px below the panel, including after a resize.
- In the tightest case (1280×720, lesson and side panel open) the longest line is squeezed by 7% and is still easy to read.

### F-04

- After a mouse click on any panel control, a label or the panel's edge, the first Tab and the first Shift+Tab each moved to another candidate. Crop was tried on both stands and Habitat on the mixed stand. Scenario 1 had no Habitat candidates to step through.
- The right arrow key still moved the Spread slider after a click.
- F6 and Shift+F6 went round the map, panel, lesson and side panel in matching orders, and skipped whatever was hidden. With inspection closed, the order is the old one. With nothing else to visit, F6 is left to the browser.
- After F6, Tab visited all nine controls and left for the side panel button. Shift+Tab left for Close. Focus was visible at each stop.

### F-05

With two rivals ticked, Space worked all six checkboxes and buttons, after a click and after keyboard focus. Nothing was added to the Fell plan. Holding Space was also safe. Space on the map still added the two ticked rivals, and `Z` took them back.

## New notes

### R-01 Note: thin trunks need a careful click

`turntable.js:2732`. A trunk responds only where it is drawn. At 1280×720 in Scenario 1 it is about 3 px wide in the opening view. Zooming in, the side panel and keys 1 to 5 all help. A pixel or two of slack around trunks could be added later.

### R-02 Note: the panel can cover a tree's label beside a lesson

At 1280×720 with a lesson open, tick rival 1 on mixed R1-6. The left part of its "felled · light opened" label is under the panel. The panel was already placed there before this repair.

### R-03 Note: no unit test covers the fitted trunk joints in picking

`turntable.js:912`. Switching this adjustment off made neither the Branches nor the clarity test fail. The page itself behaved correctly.

F-06, F-07 and F-08 remain open as notes, as agreed.

## Other checks

- **Build:** Release gave 0 warnings and 0 errors. The module graph passed with 47 modules. The reference library hash is unchanged.
- **Scope:** the repair touches only permitted files. No personal names or host paths were added. The whitespace check passed.
- **Tests:** the Branches and clarity tests passed. In a throwaway copy, each fault was put back on its own. The unit tests failed for F-01 and F-02, and the Branches browser check failed for F-03, F-04 and F-05.
- **Escape:** it closed the inspection from inside the panel, including after F6, and the next Tab worked.
- **Spread:** rivals ticked and unticked by clicking their trunks at 1.5×, 2× and 3×. At 3×, one rival on each stand was behind another tree at the points tried.
- **Stumps:** 32 of 34 gave details on hover. The inspected tree stood in front of the other two. Clicking a stump changed nothing.
- **Speed and memory:** finding the tree under the pointer took about 0.1 ms, and frames stayed at 60 per second. After 12 open and close cycles on each stand, graphics memory had not changed and page memory was steady.

## What was not checked

- The results already supplied for `f6f0a623` were not run again: the other test files, the slice, and the Wave 2, Stage 1, veil and recovery runs.
- The lesson checks used the controls lesson. Other lessons have taller cards.
- The Map Key card was not opened beside the hover details.
- Only Chromium was used. Screen sizes other than 1280×720 and 1920×1080 had only a brief resize check at 1440×900.
- Core.Tests, Phase1.Save.Tests, selftest.sh, the full 2D gate and Unity were skipped as instructed.

APPROVED
