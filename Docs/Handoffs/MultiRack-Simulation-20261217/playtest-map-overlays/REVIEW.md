# Independent review: Lane A, map, markers and overlays

- Commit reviewed: `35e9e7cf3f33a71c516892d625eaa149bbd36eb1` (last Tools change `547b90d11cbaa000e9ffc57f6cf23c1cdbf17812`)
- Base: `4e9f838d7fa9c87baae062227ccb6517e4b80547`
- Reviewer model: Claude Opus 5.5 (`claude-opus-5-5`). The reviewer did not build this work and used no sub-agents.

## Result

Four of the five requests work. One does not yet: in a 5-rack woodland, the new marks for proposed removals are too thin to notice at the default view. That is the only blocking finding.

## How it was checked

- Release build of this commit: 0 warnings, 0 errors. The P0 reference hash matched.
- The real page, the DLL's real multi-area session and its API, through a small external loopback host, because the stock launcher refuses this fixture on Windows.
- Headless Chrome at 1440 x 900 with software WebGL2, driven by real mouse and key events. Some setup (sample marks, some menu switches) went through the API or a scripted click.
- Woodlands: Scenario 1 Replica (2 racks), 5-Rack Sitka Plantation, 3-Rack Mixed Showcase, and the guided Stage 1 tutorial.
- Large draw calls were skipped during input checks and restored for every screenshot that was judged.
- No console error, exception, or HTTP 4xx/5xx response was seen while the drivers were attached.

## What was seen, per item

1. **Rack border: met.** Trunks, crowns and hedges hide the line at the default angle, 11 and 19 degrees elevation, a reversed view, overhead, and several zooms. It follows the track on the edge shared by two racks, with no spikes or gaps. The Tree and Rack tabs use one material (opacity 0.7, depth test on), and no gold band appears. This held in single-rack view, after Stand Inspection, after a year advance and for every active rack.
2. **Proposed removals: not met at the default view of a 5-rack woodland.** See B1. The 2-rack view is readable. Pending Fell marks, crop proposals and habitat proposals are easy to tell apart.
3. **Tab: met.** Tab and Shift+Tab stayed in the active rack in all five racks, by E and by ground click. The rack selector and minimap also worked, as did focus left on tabs and buttons. Habitat candidates cycled in all three mixed racks. Cycling also worked after marking a tree, in single-rack view and inside Stand Inspection. With both switches off, Tab cycled Crop Trees or said there were none. A rack change during a candidate read did not pull the player back.
4. **Rack scope toggle: met.** It is gone from Overlays, and M still works in both directions. Nothing failed on the removed ids.
5. **Light Guide: met.** It is off at start, after a new woodland, on entering Regeneration and after a year advance. The tutorial's light step points to Overlays while it is off, then to Inspect Cell once it is on.

**Ground clicks that change rack.** Left drag, right drag, a drag that returns to its start, right click, middle click and wheel did not change rack. The camera did not move on a click. Ticked competitors were kept and were still there on return. Inspect Cell, Plant and Spot Clear kept their own behaviour. In the tutorial, a stray click into Rack 2 was recoverable, because the cue then points back to Rack 1.

**Switch reset.** Creating a new woodland cleared the candidate switches and the Light Guide.

**Leaks.** Geometry, texture, program and material counts stayed level over 25 rack switches, 3 M round trips and 4 Extend open/close rounds.

## Findings

### B1. BLOCKING: proposed removals cannot be noticed at the default view of a 5-rack woodland

`Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/overlays/extend-treatment-overlay.js:15` (scale 0.82) and `:62` (`unitThinRing`); the band width is at `map/view25d/geometry.js:1321`.

Steps:

1. Woodland Builder, 5-Rack Sitka Plantation, Create.
2. In Rack 1, mark some Crop Trees and add two rivals of each to the Fell plan. The run used 3 Crop Trees, 1 Habitat Tree and 6 Fells, plus one Crop Tree marked earlier.
3. Open Extend and press the fit-view button.

The panel reports 21 removals in Racks 2 to 5. On the map the crop and habitat proposals are clear, but the removals are almost invisible. Enlarging the screenshot four times is needed to find most of them.

The ring band is 4.5% of its radius. At this view that is about 0.45 of a pixel. Hiding each kind in turn and comparing screenshots gave:

| Mark | Count | Pixels changed per mark |
|---|---|---|
| Proposed removal | 21 | 47 |
| Proposed habitat | 4 | 287 |
| Proposed crop | 15 | 334 |
| Pending Fell ring, Rack 1 | 6 | 47 |

The pending Fell ring is just as faint, but Rack 1 also uses a readable `Fell` badge. The proposals copy the faint half of that language and leave out the part that can be read. The Extend panel gives only counts, so at this view the player is asked to apply and stage removals without seeing which trees they are.

At the 2-rack default view the same rings are about one pixel wide and readable. At the furthest zoom out they break up. The builder's evidence covered only the 2-rack view.

Smallest fix: keep the compact ring, but give it a wider band or a minimum on-screen width, or add the compact badge. Then check it at the default view of a 5-rack woodland.

### Notes (not blocking)

- **N1. The handoff's list of failing suites is incomplete.** It names five. A sixth, `tests/demo1-builder/demo1-builder.test.mjs:427`, passes on the base and fails here (46 of 47) because it expects Regeneration to turn on Light Guide. This is a superseded expectation, not a regression.
- **N2. The five listed failures hide no regression.** In scratch copies, only the superseded expectations were changed or removed. All five suites then passed in full, and so did the sixth. Of the 74 plain-node test files run, no other file changed result between base and this commit. The repository tests still need updating by whoever owns them.
- **N3. The Extend panel still shows an orange x for removals while the map shows a ring.** The Map Key has no entry for it. The panel was outside the builder's permission.
- **N4. The active border is faint at the 5-rack default view.** The "Active Rack" label, the metre scale and the minimap still identify the rack.
- **N5. Tutorial wording is slightly stale.** `tutorial/lessons/01-reading-releasing.js:119` says to click the Rack tab "to see Rack 1 outlined". The outline is now always shown. The tutorial was outside the builder's permission.

## Not tested

- The stock launcher, saving and loading through the interface, Linux and Unity.
- A real graphics card, other window sizes, high-density screens and frame rate.
- Tutorial Stage 1 beyond its habitat step, and Stages 2 onward as a player would reach them. The light step's cue was checked by placing that step's id on the page.
- Steep ground. The border on the woodlands used varied by at most 0.07 m in height.
- A ground click while a multi-tree Fell batch is being sent. The guard was read in the code only.

INTEGRATION DECISION: NEEDS CHANGES
