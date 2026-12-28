# Connected moss in the rack walk

[Compare the roots at native resolution](root-detail.jpg) · [Inspect, spray, preview and revisit](mark-and-return.jpg)

**One requirement remains open.** Median frame time rose slightly in both resolutions. See [measurements](#frame-times).

Linux **CCF-S1-20261228-L111-12067cb** uses `12067cb6ea0d8a48f6332c6913dea526c0cc4540`. L109 (`f845a52cd`) differs from base `68c70188d` only in documentation. The handoff commit adds only documentation and captures. Run `git log -1 --format=%H -- HANDOFF.md` in this folder for that SHA. Both identities are in the verification record.

## Why the soil line showed

Bark measured moss height from the model pivot, even on hills. Light direction, tree seed and noise controlled its reach. Two separate patches went onto the coarse floor grid at **every** stem. Between vertices, litter, rack wear and base darkening could erase them. The trunk tinted the blended moss again, while the floor desaturated and dulled the same Moss002 texture.

### Before the change

I traced the selectors, prefabs and materials, then rendered 256 px square swatches in ForestTest with RackDaylight on Vulkan URP. These are median sRGB values at x 9.93, z 17.96 on equal horizontal cards, bark 2 cm above soil, tint 0.78 and seed 0.92. Direct light was 3, reduced to 0.3 for a shade proxy. The player sheets show actual canopy shadows. A second render measured roughness (1 minus smoothness) and metallic before lighting. Metallic was zero throughout.

| Original surface | Models or display | Direct RGB | Reduced RGB | Roughness |
|---|---|---|---|---|
| SitkaB11Bark | CropInterior, CropInteriorB, CropReleased, Forked, ForkedB, BrokenTop, Habitat, legacy Wolf | 142/157/64 | 60/77/30 | .925 |
| SitkaDefectBark | CoarseWolf for engine Wolf. LowFork unused | 148/165/63 | 71/92/32 | .925 |
| SessileOakP5Bark | Oak CropA, CropB, Forked, Swept, Wolf | 155/169/76 | 75/95/38 | .925 |
| BeechP5Bark | Beech CropA, CropB, Forked, Swept, Wolf | 167/181/106 | 84/106/60 | .925 |
| OakHabitatBark | OakHabitat | 143/163/59 | 67/90/29 | .925 |
| BeechHabitatBark | BeechHabitat | 151/169/77 | 73/96/39 | .925 |
| OakBark / BeechBark | Older planted mature oak / beech | 152/167/72 · 162/177/96 | 73/93/36 · 80/103/53 | .925 |
| Sitka/Bark / LaterBark | B10 Interior fallback, Edge and Open elsewhere / older standalone trees including pruned displays | 154/168/78 · 154/168/78 | 74/93/39 · 73/92/39 | .925 |
| NeedleLitter / Scatter | Rack floor moss / moss quadrant | 153/158/80 · 150/158/81 | 73/85/41 · 72/87/43 | .949 · .936 |
| FloorMoss | Banked, Domed, Trilobe, moss atlas region | 145/151/57 | 70/83/35 | .906 |
| Forest Ground | Older plain ground | 126/78/51 | 59/37/31 | .950 |
| Ground_Moss_Shoots_03 | Older leaf / tuft crown, visible texels | 147/193/85 · 137/174/89 | 71/117/50 · 70/103/58 | .933 · .996 |

The first eight rows cover all ten enabled bark materials. Class A engine CropInteriorB uses CropInterior. Habitat broadleaves supersede older broken, cavity and rot-fungi variants. Short trees retaining a defect or Habitat model can qualify. Young sapling and pole models, Scots pine (Interior, Edge, Open, Habitat), downy birch and common alder (Interior, Open), hazel, holly, rowan, hawthorn, snags, logs and stumps get no collar. Old MossyBark and MossyWood weathering stays separate. Shared bark outside the walk keeps the original path.

## What changed

* `RackRootMoss.Add` selects living, opaque `_ROOT_MOSS` bark when `WoodlandSpruce.Variation(id + "/moss") % 100 < 62`. This is a visual choice. All bark detail levels get that decision in `_RootGround.w`. Positive enables moss with a local soil plane, negative skips it and zero preserves standalone behaviour. Paint remains separate.
* One feathered mask covers the actual floor triangles. Lobes vary by seed and diameter at breast height. Needles break up the margins. The mask uses 20 samples/m up to 4096 per side, about 640 KB per copy for a 40 m square.
* One mesh without colliders holds 2–5 cushions per selected tree. Pockets follow gaps measured in the lowest 42 cm of 21 forms and rotate with each tree. Older models use seeded angles. Vertices follow the visible relief with a 3 cm buried skirt and 3.2–5.5 cm crowns. Mesh and mask rebuild on entry and preview changes. Hidden or missing trees drop out on refresh.
* `WoodlandMoss.hlsl` shares grain, olive colour and finish across the selected bases, aprons, mounds, rack scatter moss and existing rack cushions. Solid cushions use the floor shader including DepthNormals. No changes to lighting, simulation, saves, marks, quality settings or game binaries in source control.

In the same URP swatches, all ten selected barks, the apron, the mound and rack scatter measured **.925 roughness, zero metallic**. The apron gave 145/163/70 and 66/89/35. Cushions gave 145/164/71 and 69/92/36. Beech P5 gave 146/165/71 and 69/92/36. Sitka B11 retained stronger dark relief at 133/151/62 and 55/74/29. Clean Sitka and a copy with the keyword disabled matched pixel for pixel in both lights.

| Flat stand, including buffer | Standing | Before | After | Clean now |
|---|---:|---:|---:|---:|
| Sitka spruce | 158 | 141 | 82 | 76 |
| Sessile oak | 56 | 47 | 32 | 24 |
| European beech | 85 | 78 | 49 | 36 |
| Total | 299 | 266 | 163 | 136 |

The original count includes enabled bark with an appreciable shader response. Four directions on diameter-scaled test trunks over the stand relief gave at least 5% of the lower 75 cm above half coverage for every eligible ID. This estimates presence. The new count uses renderer settings on all 299 fitted models. This stand produced 564 cushions, 28,200 triangles in one mesh and an 840 × 840 mask.

## Checks and replay

Unity 6000.6.0f1 compiled cleanly. The Linux build matched all 272 existing project warning lines with zero new ones, zero compiler or shader errors and zero shader warnings. **924/924 EditMode** (906 original plus 18 new) and **4/4 PlayMode** passed. For the targeted set use EditMode `-testFilter "RackRootMossTests|RootCushions"`. It checks models, property blocks, the shader guard, seed and diameter, missing and dead trees, preview, flat and sloping vertices and normals, colliders and a real ray through the crowns.

Reversing selection caused 13 failures, raising the mesh 25 cm caused 2, adding a collider intercepted the ray and caused 1, and bypassing the clean-bark guard caused 1. Each change was removed separately. The restored targeted run passed 18/18 before the full suites.

Use a disposable copy of 2D host `aed74120c`, Scenario 2, year 0, seed 20261, 40 × 40 m, two racks, 20% each oak and beech, no mature edge. Enter Rack 1 for marking. Use W to walk, mouse to aim and R twice for the clear view. Keep the starting eye height and fixed daylight. Each link compares L109 on the left with L111 on the right.

| View | 1280 × 720 | 1920 × 1080 |
|---|---|---|
| Flat canopy, Sitka 68 and beech 86 | [Canopy](flat-1280x720.jpg) | [Canopy](flat-1920x1080.jpg) |
| Same trees after opening a gap of 36 trees | [Opening](gap-1280x720.jpg) | [Opening](gap-1920x1080.jpg) |
| Separate opening of 28 trees within 2 m of x = 10, by Sitka 56 and oak 63 | [Rack](rack-1280x720.jpg) | [Rack](rack-1920x1080.jpg) |
| SteepMountainSide | [Hill](hills-1280x720.jpg) | [Hill](hills-1920x1080.jpg) |
| Hold D across the slope, seven consecutive frames | [Motion](moving-1280x720.jpg) | [Motion](moving-1920x1080.jpg) |

The beech’s diagonal band gives way to streaks and a shaded pocket between roots. I saw no detached edge, circular stamp or flicker. The small Sitka tufts show best in shade. Stationary cameras matched to logged precision. Moving passes differ by up to 4.2 cm at 720p and 3.1 cm at 1080p. The aim label briefly covers part of the root.

Aim low on 68, press E, close with Escape, press X and click, then F for the lens. The Inspector names tree 68. The orange slash and ring stay readable. Q hides the tree and its moss, Q restores both. F10 returns to Management. Execute the cut and re-enter to see the stump without a collar.

## Frame times

Linux Vulkan on GTX 980M, highest quality, identical stands, poses and real input. Each resolution had two warm L109, L111, L111, L109 cycles with `CCF_NOPRESENT=1`. Rehearse each view for 1.6 s, settle for 2 s and sample 9 s of unscaled frame times. There were 49,206 warm frames at 720p and 38,512 at 1080p. The earlier 720p warm-up cycle (26,351 frames, 14.85 / 21.34 to 16.56 / 22.48 ms) is separate because the first baseline started at 1037 MHz and the GPU later settled near 810 MHz.

| Median / p95 in ms | L109 720p | L111 720p | L109 1080p | L111 1080p |
|---|---:|---:|---:|---:|
| Canopy, Sitka | 18.71 / 20.02 | 18.90 / 20.27 | 22.84 / 25.05 | 23.09 / 24.85 |
| Canopy, beech | 12.92 / 13.68 | 13.06 / 13.75 | 17.01 / 17.89 | 17.21 / 18.21 |
| Canopy, stand | 18.90 / 20.41 | 18.98 / 20.60 | 23.41 / 25.31 | 23.87 / 25.60 |
| Gap, Sitka | 17.80 / 19.32 | 18.04 / 19.35 | 22.23 / 24.40 | 22.83 / 24.82 |
| Gap, beech | 12.37 / 13.11 | 12.54 / 13.20 | 16.50 / 17.33 | 16.79 / 17.46 |
| Gap, stand | 16.72 / 17.55 | 16.82 / 17.77 | 20.85 / 22.96 | 21.18 / 23.36 |
| Slope, Sitka | 24.09 / 26.66 | 23.90 / 25.38 | 28.47 / 30.34 | 28.31 / 29.98 |
| Slope, beech | 11.83 / 12.87 | 12.02 / 13.09 | 15.76 / 16.36 | 15.84 / 16.38 |
| Ruts | 16.34 / 17.55 | 17.40 / 18.53 | 21.25 / 23.39 | 21.67 / 23.22 |
| Rack, Sitka | 17.23 / 18.33 | 18.03 / 19.46 | 21.91 / 23.89 | 22.16 / 23.70 |
| Rack, oak | 17.62 / 18.89 | 18.33 / 19.73 | 22.08 / 24.27 | 22.29 / 23.77 |
| **All warm frames** | 16.76 / 22.92 | 17.42 / 22.90 | 21.32 / 27.70 | 21.62 / 27.67 |

**The no-regression check did not pass.** Pooled p95 barely changed. Some 720p rack views ran at lower GPU clocks on L111. Even comparing only neighbouring A/B views where all six clock readings matched, 18/20 pairs at 720p and 19/23 at 1080p had slower medians. Median paired increases were 0.15 and 0.21 ms respectively. The measurements do not separate the cost of the new mesh from the shader work.

## Evidence and limits

100 walks (20 visual and 80 timed) returned normally with zero exceptions. Both builds logged the same four stripped URP post-processing warnings per walk. All 88 player images were reviewed. The 12 JPEGs here are 5,723,901 bytes from those captures. Verification covers one GPU, the listed woods and these viewpoints. Other seeds, every possible root intersection and other hardware remain unverified.

Build folder `CCF-Builds/MossGrounding-20261228/CCF-S1-20261228-L111-12067cb-Linux-x64`. In `CCF/Verification/unity3d-moss-grounding-20261228`, see `commit.txt`, `base-render-2` and the code SHA folder for test XML, player logs, measured swatches and timings. The replay recipes are in `tools/stands.py` and `tools/visit.py`. Use the separate disposable host, private display and Unity lock. The opening retains 68, 72 and 86 and cuts eligible Rack 1 neighbours where `hypot(0.85 × (x − 13), z − 21) < 7.8`.
