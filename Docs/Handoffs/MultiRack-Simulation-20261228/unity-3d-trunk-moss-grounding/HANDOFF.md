# Connected moss in the rack walk

[Root detail](root-detail.jpg) · [Under-canopy repair](shaded-feet.jpg) · [Inspect, spray, preview and revisit](mark-and-return.jpg)

**The small frame cost is an owner-accepted risk, not a pass.** The pale rims have gone. The 1080p median increase was small but every clock-matched pair was slower. See [the decision](#accepted-risk) and [measurements](#frame-times).

Linux **CCF-S1-20261228-L112-713aab2** uses `713aab2ab78581fe1f9b69435775b1c08176bee2`. L109 (`f845a52cd`) differs from base `68c70188d` only in documentation. Only this handoff folder changes after the build commit. Run `git log -1 --format=%H -- HANDOFF.md` here for the handoff SHA. Both identities are in the verification record.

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
* One mesh without colliders holds 2–5 cushions per selected tree. Pockets follow gaps measured in the lowest 42 cm of 21 forms and rotate with each tree. Older models use seeded angles. Vertices follow the visible relief with a 3 cm buried skirt and 3.2–5.5 cm crowns. The mask and geometry rebuild on entry and preview changes. Once per metre of movement, tufts 7–14 m away gradually sink into their aprons. Beyond 14 m they drop out of both depth and colour draws. Hidden or missing trees drop out on refresh.
* `WoodlandMoss.hlsl` shares grain, olive colour and finish across the selected bases, aprons, mounds, rack scatter moss and existing rack cushions. Tufts share the rack floor material, including depth normals. Instanced mounds sample the same light grid. The rack litter shader compiles separately so the GPU can skip the older bake. No changes to lighting, simulation, saves, marks, quality settings or game binaries in source control.

In matching URP swatches, the apron and root cushion now give identical medians of **149/156/79** in direct light and **69/84/39** in reduced light. Beech P5 gave 150/158/81 and 72/87/42. Sitka B11 kept its darker bark relief at 137/144/71 and 58/69/34. All ten selected barks, apron, tuft and scatter measured .925 roughness and zero metallic. Clean Sitka and a copy with the keyword disabled matched pixel for pixel in both lights.

| Flat stand, including buffer | Standing | Before | After | Clean now |
|---|---:|---:|---:|---:|
| Sitka spruce | 158 | 141 | 82 | 76 |
| Sessile oak | 56 | 47 | 32 | 24 |
| European beech | 85 | 78 | 49 | 36 |
| Total | 299 | 266 | 163 | 136 |

The original count includes enabled bark with an appreciable shader response. Four directions on diameter-scaled test trunks over the stand relief gave at least 5% of the lower 75 cm above half coverage for every eligible ID. This estimates presence. The new count uses renderer settings on all 299 fitted models. This stand produced 564 cushions, 28,200 triangles in one mesh and an 840 × 840 mask.

## Shade at the roots

L111 skipped both contact darkening and the walk's reported light on the raised tufts. The new lighting test found 0 of 93 expected vertex colours there. Every tuft vertex now interpolates shade, reported light and litter coordinates on the underlying floor triangle. The same texture continues up each shoulder and its normal softens at the buried rim. The shared colour uses the original floor moss’s 28% desaturation.

Median linear luminance of the crown divided by that of the apron just ahead, measured in 11–17 px squares on the 1080p PNGs. One means equal brightness. For the [review trees](shaded-feet.jpg), repeat the visits in seed 7341. Walk to about 1.9 m and aim down 38°. Camera positions in the two visits differ by up to 42 cm, so I matched visible features by hand. The other views use seed 20261 with fixed cameras.

| Tree and patch | L111 | L112 |
|---|---:|---:|
| Sitka 76, front / right | 1.76 / 2.57 | 1.06 / 1.23 |
| Oak 94, left | 1.92 | 1.13 |
| Beech 95, downhill | 1.26 | 0.59 |
| Sitka 68 / beech 86, canopy | 1.79 / 1.46 | 1.08 / 0.92 |
| Same trees, opening | 1.03 / 0.63 | 0.86 / 0.56 |
| Same trees, hillside | 1.53 / 1.38 | 0.92 / 0.75 |

The pale rims have gone. The crowns still rise between the roots, subtler in deep shade. The downhill pocket on beech 95 stays dark. The beech 86 gap sample straddles the shadow of the trunk. Beside Sitka 76, the older scatter mound went from 80/103/40 against 61/79/32 to 66/82/39 against 62/72/35 (33 px squares, sRGB). Its raised side still catches more light.

## Checks and replay

The Unity 6000.6.0f1 compile matched all 272 baseline project warning lines. There were no new warnings, compiler errors, shader errors or shader warnings. The first build supervisor stopped while Unity ran. A supervised repeat on the same clean commit passed the package and identity checks. **926/926 EditMode** (906 original plus 20 new) and **4/4 PlayMode** passed. For the targeted set use EditMode `-testFilter "RackRootMossTests|RootCushions"`. It checks real models, shader decisions, variation, missing and dead trees, preview, flat and sloping vertices, normals, distance fade, colliders and a real ray through the crowns. With graphics, switching the moss texture from black to white on a bark card must change only the selected tree. This passed on Vulkan. Headless runs check the shader guard and property blocks.

Reversing selection caused 15 failures. Raising the mesh 25 cm caused two. Removing floor colours, adding a collider or bypassing the clean-bark guard each caused one. Each change was removed separately. The restored targeted run passed 20/20 before the full suites.

Use a disposable copy of 2D host `aed74120c`, Scenario 2, year 0, seed 20261, 40 × 40 m, two racks, 20% each oak and beech, no mature edge. Enter Rack 1 for marking. Use W to walk, mouse to aim and R twice for the clear view. Keep the starting eye height and fixed daylight. Each link compares L109 on the left with L112 on the right.

| View | 1280 × 720 | 1920 × 1080 |
|---|---|---|
| Flat canopy, Sitka 68 and beech 86 | [Canopy](flat-1280x720.jpg) | [Canopy](flat-1920x1080.jpg) |
| Same trees after opening a gap of 36 trees | [Opening](gap-1280x720.jpg) | [Opening](gap-1920x1080.jpg) |
| Separate opening of 28 trees within 2 m of x = 10, by Sitka 56 and oak 63 | [Rack](rack-1280x720.jpg) | [Rack](rack-1920x1080.jpg) |
| SteepMountainSide | [Hill](hills-1280x720.jpg) | [Hill](hills-1920x1080.jpg) |
| Hold D across the slope, seven consecutive frames | [Motion](moving-1280x720.jpg) | [Motion](moving-1920x1080.jpg) |

I reviewed all sheets. The steep beech’s diagonal band gives way to uneven streaks above the pockets. I saw no detached edge, circular stamp or flicker at the roots or wheel ruts. Stationary cameras matched to logged precision. Moving passes differed by up to 4.2 cm at 720p and 2.2 cm at 1080p. The aim label briefly covers part of the root.

Aim low on 68, press E, close with Escape, press X and click, then F for the lens. The Inspector names tree 68. The orange slash and ring stay readable. Q hides the tree and its moss. Press Q again to restore both. F10 returns to Management. Execute the cut and re-enter to see the stump without a collar.

The Q toggle in the 299-tree wood has a one-off hitch. The slowest frame around hiding tree 68 was 102.5 ms at 720p and 130.9 ms at 1080p, including presentation and the rest of the preview. Nearby frame medians were 36.3 and 62.7 ms. Two isolated Editor rebuilds, including filtering the visible triangles, took 64.6 and 65.8 ms on the same stand. Larger masks were not timed.

## Frame times

L111 cost 0.15 ms at 720p and 0.21 ms at 1080p at matched clocks. A 1920 × 1080 Editor probe isolated the floor. Adding L111's mask and shader changes took the median from 5.61 to 5.77 ms, then the full mesh took it to 5.87. Specialising the rack bake saved about 0.07 ms. Forcing a shader branch barely helped. The starting view submits 8,150 tuft triangles after distance filtering. These probes guided the changes. Only the player results below count for the timing check.

Linux Vulkan on GTX 980M, highest quality, identical stands, poses and real input. Rehearse all four layouts on L109 at 720p to warm the GPU. Use `CCF_NOPRESENT=1` for one complete L109, L112, L112, L109 cycle at each size as fixed before the runs. Rehearse each view for 1.6 s, settle for 2 s and sample 9 s of unscaled frame times. The 720p runs contributed 25,752 measured frames and the 1080p runs 19,746.

| Median / p95 in ms | L109 720p | L112 720p | L109 1080p | L112 1080p |
|---|---:|---:|---:|---:|
| Canopy, Sitka | 18.19 / 19.90 | 18.25 / 19.87 | 22.50 / 24.14 | 22.63 / 24.19 |
| Canopy, beech | 12.28 / 13.01 | 12.71 / 13.43 | 16.63 / 17.30 | 16.65 / 17.10 |
| Canopy, stand | 18.35 / 20.16 | 18.42 / 20.42 | 23.00 / 25.00 | 23.74 / 25.13 |
| Gap, Sitka | 16.70 / 17.71 | 16.67 / 18.11 | 21.42 / 23.04 | 22.11 / 23.44 |
| Gap, beech | 11.60 / 12.51 | 12.27 / 12.97 | 16.11 / 16.61 | 16.25 / 16.77 |
| Gap, stand | 15.93 / 16.41 | 16.66 / 18.21 | 20.60 / 22.77 | 20.44 / 21.99 |
| Slope, Sitka | 24.03 / 25.47 | 24.24 / 26.20 | 28.86 / 31.68 | 27.79 / 28.99 |
| Slope, beech | 11.02 / 12.02 | 11.63 / 12.22 | 15.84 / 16.48 | 15.53 / 16.08 |
| Ruts | 16.05 / 16.75 | 15.70 / 16.32 | 19.89 / 21.67 | 20.94 / 22.95 |
| Rack, Sitka | 16.82 / 17.58 | 16.67 / 17.49 | 20.98 / 23.24 | 21.39 / 23.37 |
| Rack, oak | 17.10 / 17.95 | 17.43 / 18.70 | 21.41 / 23.40 | 21.56 / 23.56 |
| **All measured frames** | 16.08 / 23.03 | 16.36 / 23.21 | 20.49 / 27.75 | 21.00 / 27.02 |

**Timing rule failed at 1080p.** Pair adjacent A/B or B/A views only when all six sampled GPU clocks agree. Compare the median change with the median absolute L109-to-L109 difference in the same cycle. The change must fit inside that noise and pairs must not be consistently slower.

| Size | Matched pairs | Slower | Paired median / p95 change (ms) | L109 noise at equal clocks | L109 noise, all 11 views |
|---|---:|---:|---:|---:|---:|
| 720p | 2/22 | 0 | −0.146 / +0.042 | 0.397 (3 views) | 0.635 |
| 1080p | 10/22 | 10 | +0.135 / +0.090 | 0.337 (1 view) | 0.411 |

Both paired shifts fit inside observed baseline variation. The consistent slowdown at 1080p blocks acceptance. Only two pairs qualified at 720p, too few for confidence. Across all views, comparing the mean of each build’s two medians per view, 8/11 were slower at each resolution. Median shifts were +0.166 and +0.194 ms. Mean sampled clocks were 842 versus 832 MHz and 817 versus 814 MHz. No further cycles were added.

## Accepted risk

On 2026-12-28 the owner accepted two costs of L112 and chose not to run a second repair:

* **Frame time at 1080p:** about 0.14 ms, or 0.7% (paired median +0.135 ms, all 10 matched pairs slower).
* **Q gap preview:** a hitch of about 70 ms on each press. The reviewer measured slowest frames of 69–74 ms against about 25 ms in L109. The builder's 1080p capture above peaked at 130.9 ms.

The timing rule still failed, and the independent review of `376e0b675` still reads `INTEGRATION DECISION: NEEDS CHANGES`, for frame time only. It is in `REVIEW.md` on `review/unity-3d-trunk-moss-grounding-20261228` (`1461137a4`). This acceptance does not turn it into an approval.

**The merge into `integration/unity-3d` is on hold until the owner has played L112.**

## Evidence and limits

**59 completed walks, 99 screenshots reviewed, zero exceptions in the completed logs.** This includes 20 matched visual walks (88 images), two more walks to the review trees (8 images), one replaced L109 gap pass (3 images, pitch differed by 0.12°), four warm-ups and 32 measured walks. A warm-up process stopped before the second layout completed. The three remaining layouts ran before the measured cycle. The 13 JPEGs here total 6,578,581 bytes.

One GPU and the listed woods and viewpoints. Other seeds, every possible root intersection and other hardware remain unverified. No new game binary asset. The JPEG sheets come from the player captures.

Build folder `CCF-Builds/MossGrounding-20261228/CCF-S1-20261228-L112-713aab2-Linux-x64`. In `CCF/Verification/unity3d-moss-grounding-20261228`, see `commit.txt`, `base-render-2` and the code SHA folder for XML, build and swatches. Under `repair`, see `protocol.txt`, the code SHA folder and `tools/{stands,visit,look,ratios}.py` for live data, timings and replay. Use the separate disposable host, private display and Unity lock. The opening retains 68, 72 and 86 and cuts eligible Rack 1 neighbours where `hypot(0.85 × (x − 13), z − 21) < 7.8`.
