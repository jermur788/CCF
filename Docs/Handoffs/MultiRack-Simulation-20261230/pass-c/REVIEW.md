# Pass C final review: floor brightness and overcast light

**Commit reviewed:** `8905a15e6a96526958f2b199058adb357c7432bf`, on base `467b4059661ed9205f3f07c5051cf5993ea22dfc`. This is the review after repair round 1; the first review was of `70152ef3115868aad80ffe5665c74d2215d0cd0d`.
**Players:** C4 (`CCF-S1-20261230-C4-8905a15-Linux-x64`) and B4 as the "before" build. Each `build-identity.json` names the expected commit.

I played 15 Scenario 1 walks (13 on C4, 2 on B4) with real key and mouse input against private servers. All 15 returned to the Stand Map, with 0 exceptions in `Player.log`.

**Result in short:** the glowing strip around the stand is gone on all four sides, at both sizes. Dark edges stay dark, thinned edges stay bright, and both items pass.

## Step 0: does the walk snapshot carry the engine's 2.5 m light grid?

**Yes.** In my own Stage 3 snapshots `regeneration.gridCellM` is 2.5 and all 128 cells of each rack carry a `light` value (256 in total, none missing).

## The first review's finding: fixed

The finding was that deep-shade ground glowed in the outer metre of the stand. I repeated it at the same spots, on the same stand, facing the same way. Brightness is mean luma, 0 to 255, in the same picture.

| Spot | Side | 1080p strip / about 1 m in | 720p strip / about 1 m in |
|---|---|---:|---:|
| 0.8, 6.25 | West | 54 / 52 | 53 / 52 |
| 0.8, 16.25 | West | 43 / 42 | 42 / 47 |
| 13.75, 0.8 | South | 34 / 39 | 38 / 41 |
| 39.2, 21.25 | East | 53 / 42 | 53 / 43 |
| 31.25, 39.2 | North | 42 / 40 | 52 / 51 |

The first review measured 90 beside the bank against 51 inside, at a similar western spot on its own stand. On the east side the strip is bare needles and the inner patch is darker moss, which explains the difference of about 10. There is no glow there.

- **Corners and seam:** the southwest and northeast corners are evenly shaded. The seam between the racks shows no line.
- **Bright edges stay bright:** I made my own thinning with a gap against the west edge (R1-36, 40, 47, 49, 50, 52) and one against the east edge (R2-38, 40, 42, 44, 48, 53). Both stay bright right up to the bank and darken smoothly along it (`edge-C4-1080-alongwest.png`, `edge-C4-1080-alongeast.png`).
- **Hedge line:** it looks natural in Stage 1 and Stage 3. Stones and verge plants are dim at the foot and brighten gradually up the hedge. I saw no hard line or black band.

## Sign-off

Screenshots are in `~/ccf-scratch/overnight-3d-20261230/pass-c-review2/shots/`.

| # | Item | 1280x720 | 1920x1080 |
|---|---|---|---|
| 1 | Honest engine-driven floor brightness | **VERIFIED** (`rimW-C4-720-p_00.80_06.25.png`, `rimE-C4-720-p_39.20_21.25.png`, `s-pts720.jpg`, `pts-C4-720-westgap.png`) | **VERIFIED** (`rim-C4-1080-p_00.80_16.25.png`, `rim-C4-1080-p_39.20_21.25.png`, `s-pts1080.jpg`, `edge-C4-1080-alongwest.png`) |
| 2 | Diffuse overcast sky balance | **VERIFIED** (`s-paint720.jpg`, `move-C4-720-whiteside.png`, `stage1-C4-720-sky.png`, `s-move.jpg`) | **VERIFIED** (`s-paint1080.jpg`, `s-stage1.jpg`, `paint-C4-1080-crown.png`) |

## Light against brightness, my own points

My thinning, facing north and looking 66 degrees down. The Stand Map Light Guide picture of this stand (`proof/ref-edge-light.png`) shows the same bright and dark places.

| Cell centre X, Z | Place | Engine light | 720p | 1080p |
|---|---|---:|---:|---:|
| 13.75, 8.75 | closed pocket | 0.002 | 42 | 42 |
| 8.75, 8.75 | closed pocket | 0.005 | 44 | 44 |
| 6.25, 13.75 | beside the gap | 0.024 | not taken | 63 |
| 3.75, 11.25 | gap margin | 0.055 | 65 | 65 |
| 18.75, 18.75 | extraction rack | 0.278 | 83 | 81 |
| 3.75, 13.75 | gap | 0.400 | 105 | 106 |
| 1.25, 13.75 | gap at the west edge | 0.901 | 128 | 130 |

The order matches the engine exactly at both sizes. A thinned gap is about 2.5 to 3 times as bright as a closed pocket.

## Sky, trunks and marks

- The sky is an even bright grey and no slanting sunbeams reach the shaded floor. B4 had a blue sky.
- Bark, blue, orange and white paint, ground rings and crowns are all clear in deep shade. The white triangle is light grey but easy to read.
- Walking and turning frames, including from shade into the gap, showed no flicker, grid squares or sun stripes.

## Frame time

Median milliseconds per frame from the same starting place on my stand. Lower is better. These were short samples of about 4 seconds a view.

| View | 720p B4 | 720p C4 | 1080p B4 | 1080p C4 |
|---|---:|---:|---:|---:|
| Ahead | 111 | 44 | 133 | 69 |
| Floor | 166 | 56 | 204 | 87 |
| Up | 64 | 39 | 87 | 63 |

C4 was faster in every view, so there is no regression.

## Code, tests and diff

- **Missing readings:** in code, a cell with no reading is drawn at normal brightness and its reported neighbours keep their own value. That would make a visible step, spread over roughly a third of a metre. I found no missing cell in any Scenario 1 snapshot, and no walk logged an unavailable neighbour. If the whole neighbouring rack failed to load, the step would fall in the middle of the extraction rack.
- **Tests:** four new cases fail on the old code (`pass-c/logs/edge-red.xml`: expected 0.32 or 2.3, got 1.0). They check fixed expected values, not the formula itself. A further new test uses the new boundary call, so it could not run on the old code.
- **Existing results:** 1024/1024 and 5/5 name this commit. I did not rerun them, as instructed.
- **Protected stands:** the repair touches only the rack walk's light reading and one call when a rack walk is built. Compact30, Legacy40, Enlarged80 and Reference Future v1 do not use either.
- **Diff:** only permitted paths changed, every commit carries `Executed-By:`, and I found no personal names or home paths. The worktree was on this commit and clean at the start and end.

## Findings

None blocking, and no other defects found.

## Not tested

- Protected stands on screen, Windows and Scenario 2.
- Hilly stands, and a missing reading on screen (Scenario 1 did not produce one).
- The east and north edges near a dark corner in B4; B4 was used for frame time only.

APPROVED
