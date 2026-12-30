# Independent review: Sitka variations in the 2.5D Stand Map

The repair works. Coarse Sitka crowns no longer glow turquoise in a stand, and nothing else in the UI changed. No blocking findings remain.

- Feature reviewed: `3b33fa252f135c2c485c5dc3d182d0365821b9de` on `feat/multi-2d-25d-sitka-subtle-variations-20261230`
- Base: `c050579bf9b446ddfc38ce383b46c3a33ee2f142`
- First version, reviewed earlier: `1599d4951550c91ba9e589db68cb771caa38e120`
- Approved source: `~/CCF-Asset-Workshop/Sitka-Subtle-Variations-20261230/`. All 55 checksums passed before and after.

## The four requested items

| Item | Result | Screenshot |
|---|---|---|
| 1. A, B and C beside coarse and forked trees, thin dead branches, shared textures, size from engine fields | VERIFIED (with screenshot) | `review-evidence/R4-lineup-and-lower-stems-base-vs-repair.jpg` |
| 2. Every non-Sitka pack unchanged, replaced Sitka files listed | VERIFIED (with screenshot) | `review-evidence/R2-mixed-stand-base-first-repair.jpg` |
| 3. Comparison with natural bark and foliage shading | VERIFIED (with screenshot) | `review-evidence/R1-coarse-in-stand-approved-base-first-repair.jpg`, `review-evidence/R3-coarse-alone-and-close.jpg`, `screenshots/01-side-by-side-workshop-vs-live-25d-1080p.png` |
| 4. Picking, tags, marks, inspection, year advance, memory, frame time | VERIFIED (with screenshot) | `review-evidence/R5-marks-and-hover-repair.jpg` |

## First round

The first review of `1599d4951` said NEEDS CHANGES for one fault, F1. Coarse needles were given the same brightness multiplier as ordinary needles, so coarse crowns glowed in a stand. It measured coarse / ordinary brightness of 1.31 at 1080p and 1.36 at 720p.

**F1 is fixed.** Between the two versions, `geometry.js` is the only UI file that changed. It gained a separate coarse multiplier, half the ordinary one (`geometry.js:2696` and `:4951`). The other changes are the new browser check, the handoff and the eight pictures.

## How F1 was judged

I painted the coarse needles red and the ordinary ones blue in the running page, took a second picture from the same camera, and used it as a mask. The figures therefore cover every visible needle pixel. In stands, ordinary needles were counted only near a coarse crown.

| Coarse / ordinary brightness | Base | First version | Repair |
|---|---:|---:|---:|
| Scenario 1, 1080p | 1.06 | 1.40 | **1.00** |
| Scenario 1, 720p | 1.08 | 1.50 | **1.07** |
| Scenario 1 from the other side, 1080p | 1.05 | 1.44 | **1.03** |
| Scenario 1 from the other side, 720p | 1.07 | 1.52 | **1.09** |
| Scenario 1 close up, 1080p | 0.85 | 1.20 | **0.86** |
| Scenario 1 close up, 720p | 0.85 | 1.22 | **0.87** |
| Mixed stand, 1080p | 0.87 | 1.73 | **1.23** |
| Mixed stand, 720p | 1.06 | 2.55 | **1.83** |
| Two trees alone, eye level, 1080p | 1.08 | 1.97 | **1.40** |
| Two trees alone, eye level, 720p | 1.08 | 2.02 | **1.44** |

- **Against render 03 (stand):** my patches gave 0.78 and the first review's gave 1.00. The repair sits just above that range.
- **Against render 02 (eye level):** the approved coarse tree is about 1.96 times as bright as the ordinary ones. The repair gives 1.40, so it is not too bright. Its average colour is RGB 43, 68, 41, against 56, 69, 48 in the render. It is slightly darker but clearly readable, so it is **not too dark** alone or close up.
- **Mixed stand:** the high 720p ratio comes from very dark ordinary spruces at that distance (RGB 26, 33, 19; base 21, 27, 15). The coarse trees are a muted RGB 38, 63, 42. By eye they look like dark blue-green trees and do not glow.
- **Hue:** coarse trees are still bluer than the rest. The approved report says so and keeps it.

**The new check is sound.** I ran it with the first version's `geometry.js`. It failed at both sizes, 1.330 and 1.412, and the other 17 checks passed. With the repair it passes at 1.034 and 1.093. The masks show that its seven coarse patches are 57 to 80% coarse needles. Its seven ordinary patches are 87 to 97% ordinary needles, with at most 5% coarse.

## Findings

No blocking findings. These are notes.

- **N1. The brightness check covers Scenario 1 only.** `drive-sitka-forms-browser.mjs:126`. It would not notice a colour change seen only in the mixed stand. Low.
- **N2. 720p has little headroom.** The check reads 1.093 against a limit of 1.12, so another graphics card could trip it. Low.
- **N3. Bark is still darker than approved,** though lighter than base. Low, carried over.
- **N4. A few built-in stubs exceed 19 mm.** The largest at real Scenario 1 sizes is 22.3 mm, on the coarse tree. The approved coarse tree allows 22 mm. They read as thin close up. Low, carried over.
- **N5. Coarse foliage looks broad-leaved at full zoom.** This comes from the approved texture. Low, carried over.
- **N6. Same on base:** crown base height affects picking only (`geometry.js:4905`). If the Sitka pack fails, the old trees appear and only the console says so. The Stand Inspection button is switched off for players (`store.js:345`).

## Builder's pictures

I opened all eight. Needle edges are crisp, dead branches are thin, and bark and foliage look natural. I saw no floating crowns, detached limbs, stem gaps, inverted undersides or broken leaf cut-out. Picture 01 has the approved render on the left and the live view on the right.

## Checks

**Scope.** All 20 files changed since base are in the allowed areas. There are no Core, `Assets/`, `.blend` or FBX files.

**Build.** Release: 0 warnings and 0 errors on both revisions. Module graph: 63 modules, pass. Sitka packer `--check`: pass. The reference Core DLL kept SHA-256 `9a99f781…34b3`.

**Byte identity, confirmed with my own SHA-256 script.** These 13 packs match base exactly: asset, beech, beechforms, deadwood, ground, hedgebank, hedgerow, oakforms, pathroad, pine, regen, sessile-oak and sitka-spruce (Pass 7). Ten of the eleven generated blocks in `geometry.js` also match. Only SITKAFORMS differs. Of 223 UI files on base, five changed and one was added, all in the 2.5D folder. That covers oak, beech, Scots pine, grass, hedgerows, deadwood and saplings.

**Replaced or removed Sitka assets, confirmed.** `sitkaforms.bin` went from 5,715,274 bytes (`ef7632b1…`) to 9,266,365 bytes (`7db30e02…`). It is the same file as in the first version. The handoff lists the models it replaces. No standalone file was deleted. The four shared textures are stored once, plus three used only by the coarse tree.

**Node tests.** 44 of 45 files pass. They include all four Sitka tests, realistic trees (29), manifest (22) and asset geometry (44). `test-mg-units.mjs` fails one check of 127 (SP-U14), and base fails the same one. The thin-branch test with real Scenario 1 sizes covered 984 fits with no loose pieces. Added branches measured 7.0 to 17.4 mm.

**Builder's browser suite.** 19 of 19 at 1920x1080 and 19 of 19 at 1280x720, with no console, WebGL or request errors. It includes trunk and crown picking on all eleven shapes and opening Stand Inspection.

**My own browser checks, all at both sizes**

- **Shape under marks:** one tree of each of the eight shapes drawn in Scenario 1 went through select, Fell on and off, Crop on and off, and Habitat on and off. Model, position and stem fit stayed identical at every step. This closes the first review's gap on Fell at 1080p.
- **Picking and hover:** real pointer hover and click chose the right tree on A, B and C, the two crop shapes, ForkedB and coarse. Low fork was checked by click position only. Fell rings and tints appeared on seven shapes, and the Fell ring on low fork. My first run missed low fork because my script searched the wrong rack area. The corrected run passed.
- **Year advance:** 0 to 1 worked. One tree of 246, `MA-B-0001`, turned coarse because the engine changed its form. Base does the same.
- **Memory:** ten stand switches returned to the same two sets of counts. The suite's eight switches also returned to the same bytes (286,974,577 and 286,843,269).

**Frame time.** `ANGLE (NVIDIA Corporation, NVIDIA GeForce GTX 980M/PCIe/SSE2, OpenGL 4.5.0)`. Scenario 1, base and repair open together and taking turns, 240 frames per cell. Nothing else of mine was running, but other jobs on the shared laptop were, so small differences mean nothing.

| Size and view | Base median ms | Repair median ms | Change |
|---|---:|---:|---:|
| 1920x1080 stand | 17.5 | 16.9 | -3.4% |
| 1920x1080 close | 19.3 | 19.0 | -1.6% |
| 1280x720 stand | 11.9 | 11.8 | -0.8% |
| 1280x720 close | 12.4 | 12.2 | -1.6% |

## Reading the evidence pictures

In R5 the camera moved after each click while the pointer stayed still. The hover tags in the first three panels therefore name whichever tree was then under the pointer. The fourth panel shows the tag for the hovered C tree. The last panel of R3 is a coarse tree in Scenario 1.

## Not tested

- Unity, Windows, other graphics cards, the full 2D gate, Core tests and save tests.
- CropReleased, BrokenTop and Habitat in a real stand. Scenario 1 has none at year 0. The suite's test stand covers them.
- Years beyond 1, and the graphics driver's own memory use.
- The failed-pack fallback in the browser. The first review tested it, that code has not changed, and the Node fallback test passes.

INTEGRATION DECISION: APPROVED
