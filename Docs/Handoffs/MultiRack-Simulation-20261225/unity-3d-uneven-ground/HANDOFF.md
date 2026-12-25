# Unity 3D walk: hills, walking on slopes, and the "no set number" wording

- Base: `b2d8610b4105d72b3f55c89a3fba2ac5db0c87f0`
- Branch: `feat/unity-3d-uneven-ground-sloped-walk-20261225`. The first delivery (`0dd1a05d5`) was pushed by the coordinator. Repair 1 is committed locally on top of it and is not pushed. Not merged, no pull request.
- **Last code commit: `babd871fba7d1bc3f0a3dc80f0d253b3942647c1` (Repair 1).** The commit after it only changes this folder.
- First delivery's last code commit: `38aafaa4ce117b21e61a39bb5633d3a49427be0d`. Results from it are labelled below.
- Builder: Claude Opus 5.6 (high). An independent review of the first delivery returned NEEDS CHANGES with two blockers. Repair 1 fixes both and has not been reviewed yet.

The walk now reads the engine's `ccf-elevation-grid` version 1 and shows and walks those hills. Unity only reads and interpolates the grid; it works out no water, wind or growth. On flat ground the walk looks the same as before. No package, project setting, scene, prefab, reference stand, 2D file or engine file changed.

Evidence paths below (`runs/`, `logs/`, `build/`) are relative to the evidence folder `Unity3D-UnevenGround-20261225`, which is not in Git.

## Repair 1: the view jumped at the start and on landing

**Cause.** On a slope the round-bottomed walker rides higher than the ground under its middle, so the eyes are lowered to stay at 1.68 m. That correction was wrong in two places. At the start it began at zero and took frames to catch up. In the air it kept the take-off slope's value, so it was wrong for the ground landed on.

**Fix.**
- The walk now puts the body on the ground and corrects the eyes before the first look is aimed and before anything is drawn. There is no warm-up.
- In the air, the walk works out where the jump will land and moves the correction evenly to that slope's value over the rest of the flight. It is exact on the first frame of contact.
- Eyes in the air are never lower over the ground than when standing.
- Walking with the Field Tablet up had the same fault and now uses the same movement code on hills.

Flat ground and other scenarios keep the old movement path. Changed files: `ForestPlayer.cs`, `RackTerrain.cs`, `StandaloneSessionMenu.Bridge.cs`, `RackTerrainTests.cs`.

### Eye height before and after

Same script, real 2D host, Valley and Ridge on a 30x40 m wood. Metres above the ground, read from the player's frame log. "Jump up" is the largest one-frame rise after the top of the jump. Before is `38aafaa4c` (L78, `r1-before-b`, 1920x1080). After is `babd871fb` (L79, `r1-after-1080` and `r1-after-720b`; where they differ, the worse).

| Moment | Slope | Before: lowest, jump up | After: lowest, jump up |
|---|---|---|---|
| Walk opens | 63° | 2.098, 2.041, then 1.680 | 1.680 on every frame |
| Jump, steep to shallow | 63° to 7-27° | 1.364, 31.6 cm | 1.680, 0 |
| Jump, shallow to steep | 32° to 62-63° | 1.680, 0 | 1.680, 0 |
| Jump from the valley floor on to either wall | 15-23° to 63° | 1.668, 5.2 cm | 1.680, 1.3 cm (720p only) |
| Standing jump | 63° | 1.680, 0 | 1.680, 0 |
| Double jump | 63° to 63° | 1.680, 0 | 1.680, 0 |
| Jump, tablet raised in the air | from 63° | 1.366, 31.4 cm | 1.680 once lowered (see Not tested) |
| Jump, paused in the air | 63° to 57° | 1.363, 31.7 cm | 1.680, 0 |
| Three marks, each refreshing the snapshot | 57-63° | 1.680, 0 | 1.680, 0 |

### Regression tests

`TheWalkOpensWithTheEyesWhereTheyStay` (4 cases) and `AJumpLandsWithTheEyesInPlace` (3 cases, about 510 jumps each) go through the real start and movement code. The jumps cover eight directions, three speeds, single and double, on Rolling Hills and the steepest valley, at 60 and 30 frames a second.

**Limit: in one frame the eyes may move at most 4 cm more than the body and the ground do (8 cm at 30 frames a second).** A jump itself moves the eyes 11 cm in its first frame and 12 to 25 cm in its last, so 4 cm is small beside it. It cannot be zero because the walked ground is made of triangles up to 7 cm off the exact surface on the steepest hill, so a landing cannot be foreseen exactly. On first contact the eyes must also be within 3 cm of 1.68 m, and at the start within 1 cm.

| Worst one-frame jolt in the tests | Before | After |
|---|---|---|
| Rolling Hills, 60 fps | 45.4 mm | 3.0 mm |
| Steepest valley, 60 fps | 369 mm | 35.7 mm |
| Steepest valley, 30 fps | red | 41.6 mm |

With the reviewed behaviour put back, all 7 cases fail. Correcting only on contact, which just moves the jolt to another frame, also fails on the steepest valley (348 and 359 mm).

### Neighbouring moments

- **Take-off and walking off an edge** use the same air path and are continuous.
- **Pause and Inspect** stop the walker and keep its state.
- **An unchanged refresh** only applies marks and never touches the walker.
- **Changing rack** starts a new session, so it opens the same way as any walk. There is no respawn inside a rack walk.
- **The chop shake** cannot happen in a rack walk: `Update` returns before chopping.

### Checks on `babd871fb`

| Check | Result |
|---|---|
| Compile | 0 errors, no new warning against base |
| EditMode suite, `-nographics` | **686 of 686 passed**, 0 skipped |
| Linux player | Built. `build/p3/CCF-S1-20261224-L79-babd871-Linux-x64` |
| Steepest valley, 1920x1080 and 1280x720 | Both finished, 0 exceptions |
| Rolling Hills up, down, across, spraying, tablet, 1920x1080 | Finished, 0 exceptions, eyes 1.661 to 1.680 m, worst jolt 10.7 mm |
| The same at 1280x720 | Finished, 0 exceptions, eyes 1.664 to 1.680 m, worst jolt 7.2 mm |
| Flat Scenario 1 against the base player | 10 of 10 views match at 1920x1080 and 10 of 10 at 1280x720 |
| Flat jump, double jump and walk | Same end point as base; walk, jump and landing heights same as `38aafaa4c` |

The flat pictures differ from base by a mean of 0.13 to 0.62 out of 255, as two base runs do from each other. At 1920x1080, two views were compared from repeat runs because the script's mouse turn sometimes loses a 3.6° step, on the base player too. The last one was taken by turning until the heading matched the base. All pictures were opened and looked at.

Flat frame times, 1920x1080, three alternating rounds, median / 95th percentile in milliseconds:

| Wood | View | Base | `babd871fb` |
|---|---|---|---|
| Scenario 1 | closed canopy | 18.3 / 19.3 | 18.6 / 19.1 |
| Scenario 1 | sunlit gap | 19.6 / 22.4 | 19.5 / 22.5 |
| Mixed wood | along, south | 35.8 / 36.5 | 36.1 / 36.7 |
| Mixed wood | along, north | 32.1 / 32.7 | 32.1 / 32.9 |
| Mixed wood | felled gap | 35.3 / 36.0 | 35.4 / 36.1 |

No measurable change.

## Results of the first delivery (`38aafaa4c`)

Everything in this section was measured on `38aafaa4c`, before Repair 1.

| Check | Result |
|---|---|
| EditMode suite on the untouched base | 625 of 625 passed |
| EditMode suite on `38aafaa4c` | 679 of 679 passed |
| Compile | 0 errors, no new warning against base |
| Linux player | Built. `build/p2`, sequence L78 |
| Walks on the real 2D host at `e987d1bc6` | 5 of 5 finished, plus 1 flat walk on a saved snapshot. 0 exceptions |
| Flat ground against the base player | Same: 19 of 20 view pairs match to within the difference between two base runs. The other pair could not be compared (see below) |
| Frame times | Flat: no measurable cost. Hills: about the same as flat |

### Walks

The eye should be 1.68 m above the ground. "Jolt" is the largest sudden change in eye height between two frames.

| Run | Ground | Size | Steepest walked | Eye height (m) | Worst jolt |
|---|---|---|---|---|---|
| `f1-rolling-1080` | Rolling Hills, Rack 1 | 1920x1080 | 20° | 1.658 to 1.680 | 8.8 mm |
| `f2-valley-rack2-720` | Valley and Ridge, Rack 2 | 1280x720 | 36° | 1.667 to 1.680 | 12.6 mm |
| `f3-steepest-1080` | Valley and Ridge on a 30x40 m wood, the steepest ground found | 1920x1080 | 64° | 1.680 | 0 mm |
| `f4-mountain-rack3-720` | Steep Mountain Side, Rack 3 | 1280x720 | 29° | 1.680 | 0 mm |
| `f5-rolling-720` | Rolling Hills, Rack 1 (views, marks, bases and stumps only) | 1280x720 | not walked | not measured | not measured |
| `f6-flat-720` | Flat, saved snapshot | 1280x720 | 0° | 1.680 | 0 mm |

In the five hill runs a Crop Tree, a Habitat Tree and a tree to fell were each aimed at and sprayed, from below, above and beside, and the real host recorded all three. In f1, f2 and f3 the player also walked with the Field Tablet up. Every picture from all six runs was opened and looked at.

### Flat ground

Base was run twice and the new player once, on Scenario 1 and on a flat mixed wood, at 1280x720, 10 views each. The mean difference is 0.17 to 0.60 out of 255, with no shift and no change in brightness. That is the fine dithering that also differs between two runs of the base player. The scattered plants and ground logs have the same layout in all runs.

One pair (flat mixed wood, last view of the first walk) could not be compared: the test's own mouse turn lost steps, and the three runs did not end up looking the same way.

### Frame times

1920x1080 on the laptop GPU, without waiting for the display, base and new alternating. Median / 95th percentile in milliseconds, middle value of the runs.

| Wood | View | Base | New |
|---|---|---|---|
| Scenario 1 | sunlit gap | 22.6 / 23.2 | 22.1 / 22.7 |
| Scenario 1 | closed canopy | 18.9 / 19.5 | 18.4 / 18.9 |
| Six species, flat | along, south | 33.3 / 34.0 | 33.5 / 34.1 |
| Six species, flat | along, north | 30.7 / 31.4 | 31.0 / 31.7 |
| Six species, flat | up into canopy | 33.6 / 34.3 | 33.8 / 34.3 |
| Mixed wood, flat | along, south | 35.9 / 36.7 | 36.1 / 36.9 |
| Mixed wood, flat | along, north | 32.1 / 32.8 | 32.2 / 32.9 |
| Mixed wood, flat | felled gap | 35.3 / 36.0 | 35.7 / 36.4 |

The mixed wood had 7 runs each because the first 3 showed the new player about 1 ms slower. The GPU had run at a lower clock in more of those runs. At the same clock the difference is about 0.2 ms at most.

The same mixed wood on hills, new player, 3 runs:

| View | Flat | Rolling Hills | Valley and Ridge |
|---|---|---|---|
| along, south | 36.1 / 36.9 | 35.5 / 36.2 | 33.5 / 34.3 |
| along, north | 32.2 / 32.9 | 32.5 / 33.0 | 30.4 / 31.2 |
| felled gap | 35.7 / 36.4 | 35.9 / 36.5 | 33.0 / 33.5 |

## How the ground works

- `RackTerrain` reads the grid and gives height, slope and normal: bilinear between points, nearest edge outside. The grid uses woodland coordinates, so Racks 2 and 3 read their own part of it; this is tested.
- No grid, `null` or `isFlat: true` means flat, and flat keeps the old path. An unknown contract or version, a wrong count, a non-finite height or a bad cell size stops the walk with its existing refusal message. It is never treated as flat.
- The old small bumps (`RackRelief`) stay on top of the hills.

**Worst ground gap.** The drawn ground is made of triangles, so it can differ slightly from the engine's exact surface. Everything is seated on the drawn ground, so these are not visible gaps.

| Ground | Worst difference |
|---|---|
| Gentle Slope | 6.3 mm |
| Rolling Hills | 13.1 mm |
| Steep Mountain Side | 14.4 mm |
| Valley and Ridge, 60x80 m | 26.4 mm |
| Valley and Ridge, 30x40 m (64°) | 73.8 mm |

The middle value is about 0.01 mm. The shallowest root edge is 17.0 mm below ground on flat and Rolling Hills, and 16.5 mm on the steepest valley, so no trunk edge hangs in the air.

## Everything that places something

| Component | On hills |
|---|---|
| `RackGround`, `WoodlandFloor` | Floor, walk collider and surrounding land follow the grid, with mesh lines on the grid points |
| `RackStand`: mature living trees | Trunk plumb. Below 0.8 m the roots bend with the slope, up to about 50° |
| `RackStand`: trees under 12 m, snags, small Habitat trees | Plumb and not bent. Sunk so the downhill edge is covered |
| `RackPaintMarks`, `RackCanister`, aiming | Follow the trunk, no change needed |
| `RackRings` | Each point sits on the slope, lifted slightly along its normal |
| `RackStumps` | Lean part of the way with the slope, then sunk to cover the downhill edge |
| `RackFallenLogs`, `RackUndergrowthSites`, `RackFloorCues` | Seated through `RackRelief`; logs and litter lie with the slope |
| `RackUndergrowth` | Plants seated. Shadows are kept for the full drop of the hill |
| `RackSaplings` and shelters, `RackRegeneration` seedlings | Seated, upright |
| `RackHedge` | Bank and planting follow the ground |
| `RackHarvestDressing` | Brash follows the slope. Gate posts stay plumb and its bars slope. The timber stack lies with the ground |
| `ForestPlayer`, tablet walking | Steady pace along the slope, settles without bouncing, eyes 1.68 m up from the first frame and through every landing (Repair 1) |
| `RackWalkHud` | Its diagnostic frame line now also gives eye height |
| `RackDaylight`, `RackCanopy`, `RackCompetitors`, `RackSightline` | Use no ground height |

## Wording (`RackCoach.cs`)

| Before | After |
|---|---|
| `(map needs N)` and `(map needs N: met)` | `(no set number)` |
| The Woodland Map suggests no more Crop Candidates in this half, but its check needs N. Choose ... yourself, well spaced from your other Crop Trees, then mark one of its competitors. | The Woodland Map suggests no more Crop Candidates in this half. There is no set number to mark. To add a Crop Tree, choose ... yourself, roughly 5 to 7 metres from your others, then mark one of its competitors. |
| The Woodland Map needs N; carry on until no amber rings are left. Rings near ... | There is no set number to mark: spread them evenly, roughly 5 to 7 metres apart. The amber rings are only suggestions. Rings near ... |
| Title: The first half needs its Crop Trees | Look again at the first half |
| The Woodland Map counts N Crop Trees in the first half of this rack, and it now has M. Walk back and mark more there, each with a rival. | The first half of this rack now has M Crop Trees (or "no Crop Trees", "1 Crop Tree"). There is no set number to mark. Walk back and choose Crop Trees there where good trees have room to grow, each with a rival. |

Only text changed. The live 2D page still sends a Crop Tree target of 1, so the walk still asks for at least one before a half counts as done. Changing that would be a rule change.

## Tests

`RackTerrainTests` is new. Repair 1's additions are described above. The rest covers reading and refusing grids, height and slope accuracy, edges, the Rack 2 frame, plumb trunks and covered roots, stumps, rings on the slope, and walking height and steadiness. Its two data files hold only grids from the real host.

On `38aafaa4c`, eight parts were broken on purpose and each turned a test red: version check, point count, bilinear order, root bend, eye height, settling, Rack 2 frame and wording. A ninth, the ring slope, stayed green at first; the missing test was added and then failed as it should. One deliberate break is **not** caught: removing the extra sinking of older upright stumps, because those models already have a 7 cm skirt that covers the drop.

## Known limits

- **At 60° and more** the leaf litter texture stretches downhill and the timber stack tilts with the hillside (`e-steepest-ground-64-degrees.jpg`).
- Small Habitat trees are sunk rather than bent, so their low marks sit slightly lower on a slope.
- The gate, stumps and roots are display choices, not ecological claims.
- In a read-only walk the guide's "Inspect a tree" step shows "Left-click a Crop Tree Its competitors" twice. The lines this branch changed do not touch it.

## Not tested

- A landing made while the tablet is still up, frame by frame in the player. The player does not log frames while the cursor is free, so only the eye height afterwards was read (1.680 m). It uses the same movement code as the tested jumps.
- Jumps from the valley floor on to the walls at 1920x1080 after the repair (measured at 1280x720), and hill frame times after the repair.
- Windows, or any other graphics card.
- A person playing it. All walks were driven by a script.
- Loading a different woodland while the walk is open, and an older 2D host that sends no grid at all, in the player. The missing grid is covered by a unit test only.
- Natural broadleaf Habitat trees close up on a slope.
- The changed guide wording on screen. It is checked as text; the hill walks use free marking, which does not show it.

## Build note

The player build needs `CCF_ART_PACK_DIR` to point at the licensed art inputs. It copies them into the ignored folder `Assets/InnerverseInteractive/`, which must not be committed. The first build took 44 minutes for shaders, the next one 6.

## Pictures

- `a-rolling-hills-uphill-downhill-across-tablet.jpg`
- `b-tree-bases-on-a-28-degree-slope.jpg`: beech, Sitka spruce, young oak, dead Sitka spruce
- `c-rings-and-paint-on-a-26-degree-slope.jpg`
- `d-stumps-saplings-gate-log.jpg`
- `e-steepest-ground-64-degrees.jpg`
- `f-flat-scenario1-base-left-new-right.jpg` (1280x720)
- `g-flat-scenario1-full-hd-base-left-repaired-right.jpg` (1920x1080, `babd871fb`)

Pictures a to f are from `38aafaa4c`.

Full-size pictures: `runs/f1-rolling-1080`, `runs/f2-valley-rack2-720`, `runs/f3-steepest-1080`, `runs/f4-mountain-rack3-720`, `runs/f5-rolling-720`, and `runs/fc2-*` (base) against `runs/fm2-*` (new). Repair 1: `runs/r1-*`, and `runs/r1a*`, `runs/r1c*`, `runs/r1d*` (base) against `runs/r1m*`, `runs/r1e*`, `runs/r1v-mine` (new).
