# Independent review: HUD, Sitka and sky clean-up

Commit reviewed: `052b07cc6395d27eefd081fd47499e8f3cff1b52` (documentation only; built code `3f13421e7ec17d81a4cfc66d350cd6acbed09afb`).
BASE `0be6c583ca373561117a63ebd1c3cd86e9c97108`. Reference `2aebe7a085e80e7a7886cb313a3a17cec7c9df15`.

## Result in short

The HUD and sky items pass. The Sitka item fails one packet FAIL line: neighbouring mature Sitkas still show clearly different bark. The builder restored the reference files correctly, but those reference files contain the mismatch.

## How it was checked

- Read the full diff, and opened all six proof sheets plus the supporting revisit frames.
- Ran the new player (`acca1b85...ae59`, identity `3f13421e7`) against a private server on a random port, at 1280x720 and 1920x1080. Also ran the BEFORE player (`3d7074e60`) and reference-look player (`e0ea97115`) at 1280x720. Every run exited 0 with zero Player.log exceptions.
- Captures named `new-*`, `base-*` and `ref-*` are in `~/ccf-scratch/cleanup-hud-sitka-sky-20261230-review/shots/`. `S` in the table is `1920x1080` or `1280x720` to match the column. "Sheet 01/02/03" is the builder's proof sheet at that size.
- Not repeated: the test suites, the compile and the build. The stored result files do show EditMode 1063/1063 and PlayMode 8/8. Frame times are the builder's.

## Sign-off table

| Packet item or FAIL condition | 1920x1080 | 1280x720 |
|---|---|---|
| 1. Full-width top bar gone (code and styles removed; only a short rack and draft readout at the left) | VERIFIED `new-first-S-open.png`, sheet 01 | VERIFIED `new-first-S-open.png`, sheet 01 |
| 1. Compass does not collide with the box, checklist or readout | VERIFIED `new-first-S-open.png`, `new-half-S-walk.png` | VERIFIED `new-first-S-open.png`, `new-half-S-walk.png` (see N1, N2) |
| 1. Top-right Tutorial Steps box present and advancing | VERIFIED `new-first-S-open.png`, `new-first-S-crop.png` | VERIFIED `new-first-S-open.png`, `new-first-S-crop.png` |
| 1. Separate Stage Objectives checklist, ticking live | VERIFIED `new-first-S-crop.png`, `new-half-S-tick.png` | VERIFIED `new-first-S-crop.png`, `new-half-S-tick.png` |
| 1. O hides and shows only the checklist | VERIFIED `new-first-S-off.png`, `new-first-S-on.png` | VERIFIED `new-first-S-off.png`, `new-first-S-on.png` |
| 1. Kept: only the sprayed Crop Tree's group is ringed | VERIFIED `new-first-S-crop.png` | VERIFIED `new-first-S-crop.png` |
| 1. Kept: compact portrait on the E card | VERIFIED `new-first-S-inspect.png` | VERIFIED `new-first-S-inspect.png` |
| 1. Kept: second-half Tab, waypoint, then F | VERIFIED `new-half-S-tab.png`, `-pinned`, `-walk`, `-lens`, `-marking` | VERIFIED same names |
| 1. Kept: honest second-half completion | VERIFIED `new-half-S-tick.png` (Habitat ticks, 15 suggestions still open); `RackHalf.cs` unchanged from BASE | VERIFIED same |
| 1. Kept: Year 4, post-thinning, Stage 3 and closing wording inside the box | VERIFIED `new-after-S-after.png`, `new-follow-S-follow.png`, `new-gap-S-gap.png`, `new-closing-S-closing.png` | VERIFIED same names |
| 1. No new Scenario 1 prose | VERIFIED: checklist labels reuse strings already in `RackCoach.cs` | VERIFIED same |
| 2. The three retired gnarled variants cannot appear | VERIFIED `new-first-S-crowns.png`; no code path selects them | VERIFIED `new-first-S-crowns.png` (see N3) |
| 2. Mature stand Sitkas use reference meshes and materials | VERIFIED `new-motion-S-pair.png`; the five changed art files are byte-identical to the reference | VERIFIED same |
| **2. FAIL line: no visible pale-vs-dark bark mismatch between neighbouring mature Sitkas** | **MISSING. FAIL condition met**: `new-pair-S-bark93.png`, `new-motion-S-pair.png` | **MISSING. FAIL condition met**: `new-pair-S-bark93.png`, `new-first-S-crop.png` |
| 2. Dead branches start about 2.4-2.6 m, 5-19 mm, in the bark, all 246 | VERIFIED `new-motion-S-base.png`; stored survey 2.395-2.534 m, mean 2.479 m; 5.06-18.90 mm | VERIFIED same |
| 2. Three perimeter rows present, original far Sitka meshes | VERIFIED `new-motion-S-north.png`, `new-motion-S-poles.png`; `RackSurround.cs` unchanged | VERIFIED same names |
| 2. Young poles still muted, no teal | VERIFIED `new-motion-S-poles.png`; material unchanged from BASE | VERIFIED same |
| 3. Sky lifted 40-60% of the way | VERIFIED `new-first-S-sky.png`; recomputed from the builder's frames, 54.4% | VERIFIED `new-first-S-sky.png`; my own three-player captures give 54.2% |
| 3. No glare or clipping | VERIFIED `new-motion-S-twigs.png`; 99th percentile 193, no pixels at 245 or above in the stored frames | VERIFIED `new-motion-S-twigs.png`; none in my measured area either |
| 3. Fine twigs do not shimmer or break into dots | VERIFIED `new-motion-S-twigs.png` and `-detail00` to `-detail12`; 1.836 RMS against 3.723 on BASE | VERIFIED same names; 1.774 against 3.660 |
| 3. Forest-floor light unchanged | VERIFIED `new-first-S-floor.png`, sheet 03; at most 0.25% change | VERIFIED `new-first-S-floor.png`, sheet 03; at most 0.23% change |
| 5. Proof sheets complete, before and after poses match, correct player | VERIFIED sheets 01, 02, 03; pose index and commit stamps | VERIFIED sheets 01, 02, 03 |
| Permitted files only | VERIFIED by diff: `Assets/ForestPrototype/**` and this folder | VERIFIED same |

## Findings

### B1. Blocking: neighbouring mature Sitkas still have visibly different bark

The packet says "any visible pale-vs-dark bark mismatch between neighbouring mature Sitkas" is an automatic NEEDS CHANGES.

- **What is seen:** tree 93 has dark, red-brown, plated bark. The Sitkas beside it have pale, grey, lichen-flecked bark. Trees 75 (dark) and 74 (pale) show the same thing.
- **Measured trunk brightness, new player (0-255):** at 1280x720, tree 93 is 64.5 and its neighbours are 81.7 and 80.2. At 1920x1080, tree 93 is 63.9 and its neighbours are 86.3 and 76.4. The plate pattern also differs, so this is more than shading.
- **Not improved by this pass:** tree 93 measures 65.2 on BASE and 62.1 on the reference player.
- **Where it matters:** 8 of the 246 Sitkas are coarse. Two of them, 93 and 96, stand beside R1-99, the first lesson tree.
- **Cause:** `RackSitkaForms.Model` sends every coarse tree to `SitkaDefects/SitkaCoarseWolf`, whose trunk uses `SitkaDefectBark.mat`. All other mature stand Sitkas use `SitkaB11Bark.mat`. Neither material changed between the reference and this build.
- **Why the tests pass:** `MatureSitkasKeepTheirOriginalTrunkMaterials` in `RackDeadBranchesTests.cs` requires the coarse tree to have the different bark. It locks in the mismatch.
- **Reproduce:** start the first walk, press Enter, walk to tree 99 and turn to about 45 degrees west of north. Compare `base-pair-`, `new-pair-` and `ref-pair-1280x720-bark93.png`.
- **Files:** `Assets/ForestPrototype/Bridge/RackSitkaForms.cs`, `Assets/ForestPrototype/Art/SitkaDefects/Resources/SitkaDefects/SitkaCoarseWolf.prefab`, `Assets/ForestPrototype/Editor/RackDeadBranchesTests.cs`.
- **Possible repairs without new art (neither tried here):** put the existing `SitkaB11Bark` on the coarse trunk, or use the reference's own `SitkaB11/SitkaWolf`, which already uses that bark. Either needs a visual check, and the second also needs the dead-branch fit measured again. The test should then require one shared bark.
- **Packet conflict:** the packet asks for the 2aebe7a0 Sitkas exactly and also for no visible mismatch. The reference cannot meet both. The owner could instead accept the darker coarse bark as intended; that would remove this blocker.

### Notes (not blocking)

- **N1.** At 1280x720 the "O Close objectives" hint runs past the card's inner margin, almost to its border. It is readable and not cut off. File: `WalkOverlays.uss`. See `new-first-1280x720-open.png`.
- **N2.** At 1280x720 the checklist can cover the waypoint marker in the woodland when the target is to the right. The compass still shows the direction, and O or turning clears it. See `new-half-1280x720-walk.png`.
- **N3.** The coarse trees also have thick, twisting limbs inside the crown. This is the reference model and it was present on BASE, so it is not one of the three retired variants. The owner may still see it as gnarled, so ask about it together with B1. See `new-motion-1920x1080-pair.png`.
- **N4.** The handoff says the bark materials differ but does not say that this meets a packet FAIL line.
- **N5.** Tree 124 changed shape, so the lower twig-flicker figure is not a like-for-like gain. The handoff says this too. On an unchanged lower branch, the builder measured a very small rise.
- **N6.** The builder's median frame times rose 2.5% to 9.0%, inside the 10% limit but close to it when looking up.

## Old UI and asset clutter

- **Removed:** the full-width objectives band, its inline progress labels, the wide drop-down detail panel and their styles; the extra form roll, swept-limb bending, special moss entries and coarse-needle lookup used by the retired variants.
- **Unused but still on disk, for the owner to decide:** `GentleSweep.fbx`, `HeavySide.fbx`, `HighFork.fbx`, their three `Sitka*` prefabs, and `SitkaCoarseFoliage.mat`. The prefabs are in a Resources folder, so they still ship in the player.
- **New art:** none. No asset was added; every changed art file matches the reference byte for byte. The sky change blends existing values.

INTEGRATION DECISION: NEEDS CHANGES
