# Field Tablet Map · cached Stand Map trees

Local implementation on `feat/unity-3d-tablet-overhead-map-20261229`, from
`dbdd7922fab61375b4e72f3ef8db95a95af35025`. The rendering reference is the
third panel option from study commit `0429a38b1981de187e5667014788459e39372e0d`.
The 2D source is `c4d43d831f37143c4d3c084c2ad0ad3262458b22`.
This branch is for review. No push, merge, distribution or integration claim.

## What changed

The corner map and raised tablet share one north-up 2048-square colour
texture and one shadow texture. The former redraws when the view would
run out of ground or detail. The latter is reused until the trees change.
New summaries, including confirmed marks, refresh the model choices and
tints. Losing a render target triggers regeneration. The walk owns the
resources and releases them on replacement or panel teardown. Geometry
and texture data load by species on first display. The extra memory buys
a sharp cache without rendering the stand during every pan frame.

Only the background under the existing symbols changed. The player,
marks, lens, competitor badges, picking, Tree Info portraits and walk
models keep their existing controls and data. Shared rack edges determine
the tracks for both north–south and east–west racks. Partial racks keep
their warning stripes. Map-only crowns
remain display data. The old 18 pictures and their loader are gone.

The seven new data files total 40,520,338 bytes. See
`Assets/ForestPrototype/Bridge/Resources/StandMap/PROVENANCE.md`.
Commercial clearance for oak and beech textures remains open.

- Sitka uses its reported form or the Stand Map's legacy designation and
  ID rule. Oak and beech use seven fitted forms each, chosen by designation,
  ID and height. Planted oak and beech use woodland or open forms according
  to exposure. The fitted models use the original stem profiles and turns.
- Pine uses the ID-selected mature, dominant or suppressed model. Pine
  and planted broadleaves use independent trunk and crown scales and the
  Stand Map's small deterministic lean and stretch.
- Birch and alder use the Stand Map's actual generated cluster geometry,
  vertex colours, turns and species trunk tints.
- Full snapshots carry height, radius and diameter. A compact summary
  reuses measured buffer trees. Missing dimensions default to 14 m height,
  1.5 m radius and 18 cm diameter for display only. Completed lifts come
  from the existing matching stand read. Missing crown bases use the
  species ratios from geometry.js. Fitted forms ignore crown base.
- Cutout foliage casts shadows. Wood, cluster crowns and soil receive
  shadows. The reflected north axis and the back-face correction apply
  to both wood and leaf normal maps.

## Verification and evidence

All evidence paths below are relative to the local review folder
`3d-tablet-overhead-map-20261229`. Build and test identity records there
pin the exact revision, including this handoff. The final run report is
`EVIDENCE.md`. It records the actual outcomes and timing table after the
commit so the player and tests can use the same clean Git revision.

- The clean base passed 989 edit-mode cases across 26 Rack fixtures,
  including the dense hillside badge case, and 5 RackWalkPlayTests.
  See `logs/base-edit.xml` and `logs/base-play.xml`.
- The focused suite passed 40/40. Deliberately dropping map-only trees,
  ignoring zoom density and shading needles with received shadow gave
  exactly three failures. See `logs/mutations.diff` and `logs/broken.xml`.
  With those faults removed and a compact summary test added, 41/41
  passed in `logs/restored.xml`. These tests read back rendered pixels,
  check actual resource destruction and check allocations in the still
  cache update. They do not measure allocations across the entire HUD.
- The first pass cleared 991 edit-mode cases and 5 walk tests. The final
  pass adds a rendered test for the two east–west tracks in a three-rack
  Woodland Builder stand. See `logs/before-axis/` for the first pass.
- Final gates use `logs/final-edit.xml`, `logs/final-play.xml`, the three
  compiler outputs under `final/`, and the Unity build log under `build/`.
  Compare the commit files in `logs/` with the player's build identity.
- `proof/` holds labelled comparisons and captures. The 2D references use
  the live Stand Map's overhead control and world-to-screen projection.
  `play/runs/` holds private host snapshots, player logs and events.
  `measurements.json` retains frame and graphics memory samples.
  The opening window is five frame intervals from the first map view.
  Each alternating run uses a fresh process. Graphics residency on this
  integrated GPU can vary by tens of MiB.

## Manual check

1. Open Scenario 1 Replica, mark R1-99 Crop and R1-122 Habitat, then
   walk Rack 1. Press Tab, dismiss help with Enter and expand with B.
   Expect textured green crowns, two clear marks and a north-up arrow.
2. Zoom with the wheel up to 8× and pan with the arrow keys. Check the
   image stays sharp and symbols remain anchored. Click a tree, inspect
   its competitors and cycle the lens with F. Lower with Esc and press
   N for the corner map. Confirm a pending fell and check its warm tint.
3. Return with F10. Execute a fell on R1-112 and a pruning lift on R1-99.
   Walk again. The felled crown should be absent and the pruned tree
   should remain at the radius the engine now reports.
4. Repeat on a mixed Woodland Builder stand, the middle rack of Scenario
   2 and Wet Valley. Check species shapes and multiple track positions
   against the overhead Stand Map. Inspect the partial-rack warning when
   the walk has only part of a neighbouring rack.

The floor is flat, with the study's simplified sunlight projection and
filtered texture sampling. The tablet omits terrain relief, surrounding
countryside, scatter, local contact shadows and browser selection shading.
The comparison is for crowns and ground registration. Windows, other
graphics APIs and commercial asset clearance are outside these checks.
