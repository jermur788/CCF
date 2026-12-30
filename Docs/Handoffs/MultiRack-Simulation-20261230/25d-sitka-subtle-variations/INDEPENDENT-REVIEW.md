# Independent review: Sitka variations in the 2.5D Stand Map

One blocking fault: inside a stand, the coarse Sitka crowns are drawn far too bright and turquoise. Everything else the owner asked for passed.

- Feature reviewed: `1599d4951550c91ba9e589db68cb771caa38e120` on `feat/multi-2d-25d-sitka-subtle-variations-20261230`
- Base: `c050579bf9b446ddfc38ce383b46c3a33ee2f142`
- Approved source: `~/CCF-Asset-Workshop/Sitka-Subtle-Variations-20261230/`. All 55 checksums passed before and after.

## The four requested items

| Item | Result | Screenshot |
|---|---|---|
| 1. A, B and C beside coarse and forked trees, thin dead branches, shared textures, size from engine fields | VERIFIED (with screenshot) | `review-evidence/R2-lower-stems-base-vs-feature-1080p.jpg`, `review-evidence/R3-lineup-and-mixed-base-vs-feature-1080p.jpg` |
| 2. Every non-Sitka pack unchanged, replaced Sitka files listed | VERIFIED (with screenshot) | `review-evidence/R3-lineup-and-mixed-base-vs-feature-1080p.jpg` |
| 3. Comparison with natural bark and foliage shading | MISSING: the comparison exists, but natural foliage shading fails on the coarse trees (F1) | `review-evidence/R1-coarse-colour-approved-vs-live.jpg` |
| 4. Picking, tags, marks, inspection, year advance, memory, frame time | VERIFIED (with screenshot) | `review-evidence/R4-marks-and-hover-on-new-shapes-1080p.jpg` |

## Findings

### F1. Coarse Sitka crowns glow turquoise in a stand. High, BLOCKS.

`Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/view25d/geometry.js:4947` (the multipliers) and `:2696` (where they are applied).

Crown colour was sampled at the same visible crown points in the Scenario 1 stand:

| Picture | Coarse crown RGB | Other Sitka RGB | Coarse brightness / others |
|---|---|---|---:|
| Approved render 03 | 48, 65, 37 | 58, 63, 36 | 1.00 |
| Base, 1080p | 58, 69, 44 | 54, 64, 41 | 1.07 |
| Feature, 1080p | 72, 97, 66 | 61, 73, 47 | **1.31** |
| Feature, 720p | 70, 97, 64 | 59, 69, 45 | **1.36** |
| Reviewer trial, coarse materials at half strength | 55, 75, 49 | 61, 72, 47 | 1.01 |

- **Cause:** the approved look brightens the ordinary needles by 2.0 and the coarse needles by 1.0 (`scripts/studio.py`, `LOOK`). The packer records the same difference as `unityCalibration`. The live view ignores it and applies 1.65 / 1.82 / 1.95 to both.
- **Proof:** halving the two coarse materials at run time, with no file changed, brought the ratio to 1.01 and gave the approved deep green.
- **Where it shows:** Scenario 1 and the mixed stand, at both sizes. It is plain in the builder's pictures 03 and 04. The handoff does not mention it.
- **On base:** not present. Base draws a different coarse model with the ordinary needles.
- **Suggested repair:** give `sitkaforms-spruce` its own needle multiplier, about half the current one. Judge the coarse bark separately: its brightness against the crop stem already matches the approved line-up (0.7 in both). Then retake pictures 01 to 04, and add a check on the coarse / ordinary ratio.

### Notes, none blocking

- **N1. Bark is still darker than approved.** In the eye-level line-ups the crop stem averages RGB 67, 60, 51 on base, 78, 70, 60 on the feature and 132, 116, 104 in the approved render. The feature is an improvement. The lighting differs, so an exact match is not expected.
- **N2. A few built-in stubs exceed 19 mm.** See the measurements below. They read as thin close up. The approved coarse tree itself allows 22 mm.
- **N3. Crown base does not reshape the tree.** `crownBaseHeightM` feeds picking only (`geometry.js:4905`). Base does the same, and the handoff says so.
- **N4. If the Sitka pack fails, the old Pass 7 trees appear.** The console logs an error, but the player sees no message about it. Same on base.
- **N5. Coarse foliage looks broad-leaved at full zoom.** The dense sprays come from the approved texture. Halving the map changed its cut-out coverage only from 39.1% to 40.3%, so the packer did not break it. Softer colour from F1 should help.
- **N6. Stand Inspection is switched off for players on both builds** (`store.js:345`). The hidden button and `false` flag were confirmed by running both.

## Coordinator decisions

- **Choosing A, B and C from the engine form and tree ID:** sound. It is stable under marks and leaves the engine alone. Scenario 1 draws 44 Crop, 62 Crop B, 40 A, 46 B, 40 C, 8 coarse, 3 low fork and 3 ForkedB.
- **Thin versions derived in the packer:** sound. No loose pieces were found.
- **Coarse tree with its own reduced maps:** sound. The brightness applied to them is the fault.

## Visual judgement against base

I opened all eight builder pictures, the approved renders and my own matched captures at both sizes.

| Subject | Verdict |
|---|---|
| Bark colour and brightness | Better, still dark (N1) |
| Ordinary crown shading | Slightly better. Brightness rose 13% and looks natural |
| Crown undersides | Same. Very dark at eye level, as in the approved render, and not inverted |
| Coarse trees within a stand | **Worse** (F1) |
| Branch joints | Better. No gaps, floating crowns or detached limbs seen |
| Lower dead branches | Clearly better. The thick pegs are gone |
| Leaf edges | Same on ordinary trees. Coarse cut-out intact (N5) |
| Oak, beech, Scots pine, hedges, grass | Same |

The new multipliers look natural on ordinary Sitkas and wrong on coarse needles.

## Checks

**Build and packing.** Release build: 0 warnings, 0 errors on both revisions. Module graph: 63 modules, pass. Packer `--check` and binary index check: pass. The reference Core DLL kept SHA-256 `9a99f781…34b3`. All changed files are in the allowed areas, with no source masters.

**Byte identity, confirmed with my own SHA-256 script.** Thirteen packs match base exactly: asset, beech, beechforms, deadwood, ground, hedgebank, hedgerow, oakforms, pathroad, pine, regen, sessile-oak and sitka-spruce (Pass 7). Ten of the eleven generated blocks in `geometry.js` also match. Only `sitkaforms.bin` and its SITKAFORMS block changed. Of the UI's 169 base files, five changed and one was added, all in the 2.5D folder, so the grass code is untouched.

**Replaced or removed Sitka assets, confirmed.** `sitkaforms.bin` went from 5,715,274 bytes (`ef7632b1…`) to 9,266,365 bytes (`7db30e02…`). The handoff lists the eight earlier model inputs. No standalone file was deleted. The four shared maps are each stored once with unchanged checksums, plus three coarse-only maps.

**Node tests.** 48 of 49 files pass. The exception is `test-mg-units.mjs`, 126 of 127 (SP-U14), with the same count on base. In my first run six more files failed while the laptop was overloaded, and all six passed when rerun:

| Test | Rerun |
|---|---:|
| camera controls | 48 |
| surround disposal | 31 |
| hedgerow hawthorn / oak / beech | 36 |
| hedgerow foundation | 259 |
| opening | 47 |
| packs table | 75 rows |

Under the same load, base failed camera controls, hedgerow hawthorn and opening too. I did not repeat those on base or finish the full base run. Edited tests were read: counts changed to match the new pack, and the stem-diameter check now cuts the real mesh. None was weakened.

**Builder's browser suite.** 18 of 18 at 1920x1080 and 18 of 18 at 1280x720. It covers picking on all eleven shapes, hover, rings, Fell tint, year 0 to 1 and teardown to zero. No console, WebGL or request errors.

**My own checks**

- **Shape under marks:** one tree of each of the eight drawn shapes was marked and unmarked as Crop, Habitat and Fell. Model, matrices, stem fit and geometry were identical at all six steps for all eight. The Fell steps ran at 1280x720. At 1920x1080 my script selected the tree wrongly on both builds, so only Crop and Habitat were proved there.
- **Memory:** 12 stand switches returned to the same geometry, texture and program counts each time, at both sizes. The suite's byte count was also flat over eight switches (286,974,577 and 286,843,269 bytes).
- **Failed pack:** a missing pack and a cut-short pack both logged an error and drew all 246 trees from the old models. No partial mix.
- **Inspection layer:** opened and closed on A, B and C with no errors.

**Dead-branch thickness.** I measured the widest line across each open base ring, at real Scenario 1 sizes. This reads a little higher than the builder's mean diameter.

| Shape | Base mm: median, max | Feature mm: min, median, max |
|---|---|---|
| Crop | 22.4, 36.4 | 5.3, 11.0, 20.4 |
| Crop B | 26.1, 98.3 | 6.8, 12.0, 24.0 |
| A Gentle Sweep | new | 6.0, 10.8, 22.1 |
| B Heavy Side | new | 6.3, 11.3, 21.6 |
| C High Fork | new | 5.9, 11.1, 21.1 |
| Coarse | 78.4, 114.9 | 10.2, 16.5, 23.0 |
| Low fork | 25.8, 43.2 | 8.2, 10.3, 16.4 |
| ForkedB | 24.2, 61.0 | 8.3, 9.9, 13.0 |

The builder's own test, run with the real sizes, passed: added branches 7.01 to 17.41 mm, and no loose pieces in 984 fits.

**Frame time.** `ANGLE (NVIDIA Corporation, NVIDIA GeForce GTX 980M/PCIe/SSE2, OpenGL 4.5.0)`. Scenario 1, 240 frames per cell, six alternating rounds. None of my other work was running. Other people's jobs were, so small differences mean nothing.

| Size and view | Base median ms | Feature median ms | Change |
|---|---:|---:|---:|
| 1920x1080 stand | 15.8 | 15.9 | +0.6% |
| 1920x1080 close | 21.5 | 21.3 | -0.9% |
| 1280x720 stand | 10.1 | 10.2 | +1.0% |
| 1280x720 close | 11.5 | 11.3 | -1.7% |

## Not tested

- Unity, Windows, other graphics cards, the full 2D gate, Core tests and save tests.
- CropReleased, BrokenTop and Habitat in a real stand. Scenario 1 has none at year 0. They were checked in the builder's test stand and by measurement.
- Years beyond 1, and drivers' own memory use.

INTEGRATION DECISION: NEEDS CHANGES
