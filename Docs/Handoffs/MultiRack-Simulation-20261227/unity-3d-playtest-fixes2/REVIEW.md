# Independent re-review: 3D walk fixes 2, far racks and spray hint

- **Commit reviewed:** `62f1a3816689c9651dbab33d7acc26a160967cbe` (code `be16ff7e4a27b297df177759b734b4202a534f47`; the last commit changes only the handoff and its pictures)
- **Previously reviewed:** `352238f796c725313c66d7d2bfe3601527c064c9`
- **Player:** `CCF-S1-20261227-L107-be16ff7`, Linux x64
- **Reviewer:** Claude Opus 5.6, medium effort, fresh read-only thread

## Result in brief

Both requirements are met. I found no regression in the two-rack walks and no blocking issue.

## Status of the two findings

| Finding | Status | What I saw |
| --- | --- | --- |
| R1. False information about racks beyond the 25 m tree limit | **Fixed** | In a partly loaded rack the draft line says "Marks unavailable", Work Plan says the rack is not fully loaded and to start a walk there, and the map is striped. The map label says "Partial" or "Partial map", never "All racks". "Crop 0", "No marks in this rack yet" and plain bare ground did not appear for any partly loaded rack. |
| R2. "Left-click to spray" on a tree that cannot be marked | **Fixed** | Over a tree in the other rack, the bar, the minimal display and the Inspector all drop the spray and clear hints. They return on an eligible tree. |

The stripes keep their spacing when zoomed, so they stay clear at the closest zoom. This held when the whole view was unloaded (Rack 7 of eight) and in small gaps between loaded crowns.

Fully loaded racks still show real counts and marks, including when another rack in the same woodland is only partly loaded.

## New findings

None are blocking.

- **N1. The bar offers "Left-click to spray" on a tree that is already a Crop Tree.** Mark a Crop Tree and keep aiming at it. Left-click now opens its rivals. The label beside it correctly says "Click for rivals", and right-click does clear the mark. This wording is older than these commits. The tree can be marked, so I do not count it against the requirement. Severity: minor.
- **N2. Far racks still look clear-felled in the 3D view.** The tablet and draft line now explain it, and a lens adds a notice. With the tablet down and lenses off, the draft line is the only sign on a marking walk. A look-only walk has no such line, so there the tablet or a lens is needed. The requirement asks for the explanation on the tablet, so it is met. Severity: known limitation.

## What I exercised

Ten complete walks with real key and mouse input. All returned and unlocked with exit code 0 and no exceptions. I compared the host's draft before and after six walks meant to leave it alone, and all six were unchanged.

| Walk | Size | Result |
| --- | --- | --- |
| 60 × 40 m, three racks, a mark in each, from Rack 1 through Rack 2 to Rack 3 and home. Rack 3 had 33 of 132 living trees loaded and its mark at 58.7 m | 720p | Correct |
| Same size, look only, from Rack 3 to Rack 1 | 720p | Correct |
| Same size, with Rack 3's own extra reading made to fail | 1080p | Still shown as partial; clean return |
| 120 × 40 m, eight racks, from Rack 4: racks fully, partly and not loaded on both sides | 1080p | Correct |
| 60 × 40 m, two 30 m racks, so Rack 2 is partly loaded (two walks) | 1080p | Correct |
| Two-rack marking: Habitat and Fell marked and cleared, refused in Rack 2, then marked at home; counts, map, Work Plan and gap preview | 720p | Correct; no writes from the refused clicks |
| Two-rack Crop mark and clear | 1080p | Correct |
| Inspector left open while the aim moves between a Rack 1 and a Rack 2 tree, both ways | 720p | Hints follow the aimed tree |
| First lesson opening, into Rack 2 and back, then a mark | 720p | Card, hints and lesson step correct |

In the first, second, fourth and first 30 m walks I checked both tablet tabs, small and full screen, at several zooms up to ×8.

Three early script faults were mine. One pressed C twice, which put the can away. One missed the "Wider view" button. One searched for trees too close together, which ended two extra launches early. Each check passed after correction.

## Code, tests and scope

- "Partial" is now stored for each rack and survives the extra neighbour reading, which was the cause of R1. A failed or late reading cannot turn a partial rack into a complete one.
- The new tests check the counts, the map label, Work Plan and the draft line with a mark beyond the limit. They are recorded failing before the repair for the right reason.
- The paint hint uses the same rule that refuses the paint, so the two cannot drift apart.
- Outside the handoff folder, only the walk code and its tests changed. `git diff --check` is clean, every commit carries an `Executed-By` trailer, and I found no personal names, handles or absolute host paths in the added text.

## Relied on, not repeated

The records for 891 EditMode tests, 4 PlayMode tests, the build with 0 errors, and the 14 builder walks with 0 exceptions, all on the exact code commit. The dead-tree and too-short-tree hints, and trees shown on the map but absent from the walk, were checked by tests and code reading only.

## Limitations

- Linux only, on a private nested display. Windows was not tested.
- Only pure Sitka woodlands with straight, equal racks were walked.
- The full first lesson and Year 4 walks were not repeated from start to finish.

INTEGRATION DECISION: APPROVED
