# Independent re-review, Repair 1: HUD, Sitka and sky clean-up

Commit reviewed: `5b378e3ed1b0697d488487e5afb3dfbf6b6ffaab` (documentation only; built code `cd89615757728fc0e9b00b50db69bb08f61f4be4`).
Repair range starts at `052b07cc6395d27eefd081fd47499e8f3cff1b52`.

## Result in short

- **B1 (mismatched mature Sitka bark): FIXED.** The dark plated bark is gone. The remaining differences are light and shade, and ordinary neighbours differ by as much.
- **N1 (O hint near the card edge at 1280x720): FIXED.** The hint now sits inside the margin. Only its size changed, from 18 to 16 px; the wording did not.
- No new blocking finding.

## How it was checked

- Read the full repair diff and the code that chooses each tree model.
- Ran the repaired player nine times on private servers, four at 1280x720 and five at 1920x1080. Ran the pre-repair player twice at 1280x720 for comparison. All eleven runs exited 0 with zero Player.log exceptions and no skipped-paint warnings.
- Recomputed the repaired player's folder digest. It matches `3ca68c20...fe034`.
- Viewed all eight proof sheets, reduced to fit, and compared their full-size panels with the stored captures. Every full-frame AFTER panel is pixel-identical to a capture stamped `cd8961575`. The small twig crops on sheet 03 were checked by eye only.
- Not repeated: test suites, compile, build, frame times, the 246-tree branch survey, and the sky and floor measurements. Those numbers are the builder's.

Captures named `new-*` and `r0-*` are in `~/ccf-scratch/cleanup-hud-sitka-sky-20261230-review2/shots/`. `S` is the column's resolution. "Sheet" means the builder's proof sheet at that size.

## Sign-off table

| Condition | 1920x1080 | 1280x720 |
|---|---|---|
| 2. No gnarled or spider-knot upper crown remaining (the three retired variants) | VERIFIED `new-motion-S-crowns.png`, sheet 02 (first review's N3 still applies) | VERIFIED `new-motion-S-crowns.png`, sheet 02 (same) |
| 2. No visible pale-vs-dark bark mismatch between neighbouring mature Sitkas | VERIFIED `new-pair-S-bark93.png`, `new-pair-S-bark96.png`, `new-pair-S-north.png`, `new-motion-S-pair.png`, sheet 04 | VERIFIED same names |
| 2. Dead branches not back up at about 3.9 m | VERIFIED `new-motion-S-pair.png`, sheet 02; stored survey 2.395-2.534 m | VERIFIED `new-motion-S-pair.png`, sheet 02; same survey |
| 2. Perimeter rows present | VERIFIED `new-motion-S-poles.png`, `new-motion-S-pair.png` | VERIFIED same names |
| 2. No teal on young Sitka poles | VERIFIED `new-motion-S-poles.png` | VERIFIED same name |
| Repair broke nothing in Item 1 (box, checklist, O off and on, no top bar) | VERIFIED `new-pair-S-open.png`, `-off.png`, `-on.png`, sheet 01 | VERIFIED same names, sheet 01 |
| Repair broke nothing in Item 3 (sky, twigs, floor) | VERIFIED `new-motion-S-sky.png`, `new-motion-S-crowns.png`, sheet 03; no sky, twig or floor-light file changed | VERIFIED same names, sheet 03 |

## B1 in detail

**Code.** The two prefabs that used the old bark, `SitkaCoarseWolf` and `SitkaLowFork`, now point to `SitkaB11Bark`. Every other mature form already did. All three perimeter rows now use it on their trunks. No mature Sitka prefab still refers to `SitkaDefectBark`. The repair changed no mesh, texture or material file.

**By eye.** Trees 93, 96 and 75 now show the same grey-brown, lichen-flecked bark as the trees beside them. In the first reviewer's pose, tree 93 no longer stands out as a different kind of tree.

**Trunk brightness (0-255), middle half of each trunk, my captures:**

| View | Coarse tree | Ordinary neighbours |
|---|---|---|
| 1280x720, close-up in the first reviewer's pose | 93: 72.1 | 94: 88.5, 103: 87.4 |
| 1280x720, walking distance, facing north | 93: 75.1 | 94: 87.7, 95: 85.6, **99: 71.0** |
| 1920x1080, walking distance, facing north | 93: 73.8 | 94: 86.9, 95: 84.7, **99: 68.7** |
| 1920x1080, 1.5 m from tree 93 | 93: 78.1 | 99: 76.4, 95: 83.2 |
| 1920x1080, tree 96 | 96: 81.6 | 101: 74.1, 114: 74.3 |
| Thinned stand, 1280x720 | 75: 78.3 | 74: 78.8 |
| Thinned stand, 1920x1080 | 75: 78.1 | 74: 78.0 |

**Control.** Ordinary tree 99 is 17-19% darker than ordinary trees 94 and 95 beside it at 1280x720, and 19-21% darker at 1920x1080. These trees have always shared one bark. The builder's remaining 9.4% and 16.8% gaps for tree 93 are inside that ordinary range. Tree 96 is brighter than its neighbours, so the coarse trees are not consistently darker.

My 1920x1080 attempt at the first reviewer's exact position stopped about 20 cm closer. For that exact pose I viewed the builder's `after-pair-1920x1080-bark93.png` at full size; the bark matches there too.

## Paint, tests and files

- **Coarse tree 75:** the Habitat triangle, blue Crop band and orange Fell slashes all sit cleanly on the trunk (`new-paint-S-hab.png`, `new-paint-S-crop.png`, `new-fell-S-fell.png`). Habitat and Crop match the pre-repair player in place and shape. The server confirmed each mark. Unmarking Habitat removed the paint (`new-motion-S-75clear.png`).
- **Low-fork tree:** the walk never selects this model, so it cannot be painted in the player. The builder's six Editor renders show paint on the trunk below the fork, with short branch stubs passing in front of it.
- **Paint code:** the new rule applies only to `SitkaB11Bark` trunks made of one surface. Ordinary mature Sitka prefabs have two or three material slots, so they keep their previous paint path.
- **Tests:** stored results on `052b07cc6` with only the test files changed show the new checks failing on the coarse, low-fork and perimeter trunks. They pass on `cd8961575`.
- **Files:** only `Assets/ForestPrototype/**` and this handoff folder changed. No personal names or absolute home paths were added.

## New findings

None blocking.

- **R1-N1 (note).** Some slim trees, such as 106 (11.6 m tall), have smoother, greyer bark than the mature trees around them. They are young poles, which use their own model below 12 m, and the packet says to keep them. They are not a mature mismatch, but the owner may notice them. See `new-pair-1280x720-bark96.png`, left side. File: `Assets/ForestPrototype/Bridge/RackYoungForms.cs`.
- **R1-N2 (note).** The builder's first Editor render once showed a black Habitat mark on the low-fork model, and the cause was not found. It did not recur in the builder's later renders. That model is not used in the walk, and I saw no black paint in the player.
- **Still open from the first review, not blocking:** N2 (checklist can cover the waypoint marker at 1280x720), N3 (thick twisting limbs inside coarse crowns, which are the reference model and were kept by decision) and the unused retired assets still on disk. `SitkaDefectBark.mat` is now unused by any prefab too.

INTEGRATION DECISION: APPROVED
