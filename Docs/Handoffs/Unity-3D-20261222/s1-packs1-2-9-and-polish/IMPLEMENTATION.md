# Aged wood, hedge bank, young trees and hand tools in the Scenario 1 rack walk

Base: `a9c7f219af8f4ecf5a92b84e4247f716f4f1bf9c`. Branch: `feat/unity-3d-s1-packs1-2-9-and-polish-20261222`. Local only: not pushed, not merged, no Windows package.

Everything here is display only. Nothing reads or changes growth, regeneration, marks, saves or the bridge contract. No package, project setting or scene changed.

## What changed

### Aged wood and hedge bank (Pack 1)

- **Stumps.** A Sitka cut more than 2 years old shows one of the two mossy aged stumps. Newer cuts, and all oak and beech cuts, keep the species stumps they already had (clean when fresh, weathered when old). The snapshot's `fellYear` gives the age.
- **Snags.** A tree Management reports as not living now stands as a snag, fitted to its reported height and girth. 12 m or taller uses the broken tall model, shorter uses the rotten stub. Both models are Sitka, so a dead oak or beech is labelled "Stand-in model" when aimed at.
- **Fallen logs.** Management sends no fallen deadwood, so these are scenery. They appear only where the walk has a rack, and the stand is either old (median height 18 m or more) or already thinned. At most 12, or 1 per 150 m². They keep off racks, wheel tracks, trunks, stumps, saplings and the start point. A log is fresh only near a recent Sitka cut. Positions are fixed for a given stand.
- **Hedge bank.** A continuous bank runs round the whole stand. Each 4 m section is bent to follow the floor, corners are mitred, and both feet sit 14 to 18 mm in the ground. It replaces the old low stone bank and flat hedge in the rack walk only. It has no collider of its own: the existing perimeter wall still stops the player, just clear of the leaves.

### Young trees (Pack 2)

- Sitka, oak and beech under 12 m now use the sapling model (under 4 m) or the pole model (4 to 12 m) instead of a shrunken mature tree. Trees of 12 m or more are unchanged.
- A fault Management reports on a Sitka (coarse, forked, broken top, Habitat) outranks its age. Those trees keep the model that shows the fault.
- Trunk and crown are fitted separately, to reported girth and crown radius. Aiming, walking and paint use the visible trunk.
- The floor rises 10 to 17 cm up each stem to cover the deep roots of the mature models. Snags and young trees would lose their root flare in that, so they are lifted until 17 mm is covered. The drawn floor is made of 33 cm triangles that can fall by several centimetres across one foot, so the few triangles under each young tree, snag, planted sapling and shelter are levelled first. The whole foot is then covered alike, whichever way the tree is turned. Levelling only ever raises the floor, so mature roots close by stay covered. The floor next to each level patch comes up halfway, so no step shows, and wheel tracks are left alone.
- Planted oak and beech saplings also use the new models. The weathered, split shelter appears only where Management marks a planted sapling's shelter as expired. Active shelters keep the existing tube.

### Hand tools (Pack 9)

- **Can.** A real model held in front of the camera, blue for Crop, white for Habitat, orange for Fell. The colour follows the armed mark. Mist leaves the nozzle and lands where the mark is made. A click on a tree that cannot be marked from there (none in reach, too short, or view only) sprays nothing. When Management refuses a mark after the click, for example Fell on a Habitat tree, the mist can already have started; no paint is left on the bark.
- **Tablet.** The live Work Plan and Inspect pages are drawn on the model's screen at twice the screen's own pixel density, at one scale in both directions, in portrait and in all three landscape holds. Map taps still work.
- Both tools are drawn in the nearest 2% of the depth range, so trunks and leaves never cut into them.

### Carry-over fixes

1. **Plant limit.** The safety limit is 0.4 gap plants per m², and never more than 1,000. An open or nearly empty stand grows to 70% of that limit and no further. When a stand has more places than that, whole drifts are kept or dropped, so clumps stay clumps. The same stand always gives the same plants.
2. **Short coarse Sitka.** The stroke now goes on clear bark below the lowest leaves, down to 0.4 m, instead of staying at 0.9 m among the needles. A model study put visible bark at 75 to 94% there, against 35 to 41% before. Forked trees still take the mark below the crotch. The same rule covers young trees.
3. **Layout fingerprint.** It now includes the kind and look of every plant and loose piece.

## Repair 1

An independent review of `920ce9ad7` asked for three changes. Each fault was measured on the old code first.

| Finding | Before | After |
|---|---|---|
| Plants in an open stand of 2,112 m² (limit 844) | 844 with 0, 1 and 6 trees | 590 with 0, 1 and 6 trees |
| Burial round the whole foot, young trees | 14.8 to 73.1 mm | 17.0 mm everywhere |
| Burial round the whole foot, snags | 18.2 to 120.8 mm | 17.0 mm everywhere |
| Unused imported files | 1 (998,241 bytes) | 0 |

- The burial test now follows the model's real bottom rim, fitted and turned, against the drawn triangles, for 121 places on the shipped floor. It demands 14 to 18 mm at every point. A separate check looks for gaps under the foot. The earlier test looked only at the shallowest point and allowed 40 mm.
- The plant test states its numbers itself: fewer than 633, a quarter below the limit, with 0, 1 and 6 trees.
- A new test fails if any model or texture imported for this work is used by nothing.

## Assumptions

None of these is an ecological fact. They are display choices that need research before anyone treats them as ecology.

| Rule | Value | Why |
|---|---|---|
| A cut looks fresh | up to 2 years | Lets the player tell a recent cut from an old one. Not a decay rate |
| Sapling, pole and mature models | 4 m and 12 m | Keeps each model near its own size. Not a silvicultural definition |
| Tall or short snag | 12 m | Management reports height and girth but no decay class |
| Where logs lie, and how many | see above | Management reports no fallen deadwood. Amounts are not a deadwood target |
| Plant limit | 0.4 per m², 1,000 in all | Frame time and a readable floor |
| Open stand | 70% of the plant limit | Keeps clear of the limit, and leaves bare glades between clumps |
| Lowest paint height | 0.4 m | Keeps paint in view on small trees. Real marks go higher |

## Size

Added art: **84,242,778 bytes** (80.3 MiB) in 62 files, before Unity metadata, materials and prefabs. No Git LFS. [PROVENANCE.md](PROVENANCE.md) lists every file, its source and its hash.

| Folder under `Assets/ForestPrototype/Art/` | Bytes |
|---|---|
| `AgedWoodAndHedge` | 33,554,039 |
| `YoungTrees` | 33,585,612 |
| `HeroTools` | 17,103,127 |

## Checks

Counts for the final commit are in the evidence folder's `INDEX.md`. That folder sits outside Git.

| Check | Untouched base | This work |
|---|---|---|
| Edit Mode NUnit | 90 of 90 | 150 of 150, none skipped (60 new) |
| Compiler and shader warnings | see `INDEX.md` | see `INDEX.md` |

The new tests cover the hedge's joins, corners and burial on slopes; stump age, snag size and log placement; stage choice, size, girth and burial of young trees; matte two-sided materials; can colours, nozzle and tablet screen; the plant limit with 0, 1 and 6 trees; paint height on small Sitkas; and the fingerprint. Thirty deliberate breaks of these rules were each caught by the matching test.

An open stand of 2,112 m² holds 590 gap plants with 0, 1 or 6 trees. Its safety limit is 844.

### Frame times

NVIDIA GTX 980M, driver 580.178.04, Vulkan, private X display. Same constructed fixture, standing point and views for both players. Two runs each with the order swapped, 7 seconds per view. Each figure is the middle of the two runs.

These are the figures for commit `920ce9ad7`, before Repair 1. The matched pass after the repair is in the evidence folder's `INDEX.md`, because it can only be measured once the last commit exists.

| Size | Year | View | Base median / p95 (ms) | New median / p95 (ms) | Change in median | Run spread base, new |
|---|---|---|---|---|---|---|
| 1280x720 | 0 | gap | 35.9 / 37.7 | 36.2 / 38.8 | +0.3 (+1%) | 35.8–35.9, 36.2–36.2 |
| 1280x720 | 0 | rack | 34.7 / 37.8 | 33.9 / 35.7 | -0.7 (-2%) | 34.5–34.9, 33.9–34.0 |
| 1280x720 | 0 | floor | 35.6 / 37.2 | 36.2 / 38.4 | +0.6 (+2%) | 35.6–35.6, 36.1–36.2 |
| 1280x720 | 20 | gap | 36.7 / 38.2 | 36.6 / 38.7 | -0.1 (-0%) | 36.7–36.7, 36.6–36.6 |
| 1280x720 | 20 | rack | 34.9 / 38.0 | 35.1 / 37.7 | +0.1 (+0%) | 34.9–35.0, 35.1–35.1 |
| 1280x720 | 20 | floor | 36.8 / 38.5 | 36.6 / 38.2 | -0.1 (-0%) | 36.8–36.8, 36.6–36.7 |
| 1920x1080 | 0 | gap | 63.1 / 65.3 | 62.9 / 64.2 | -0.2 (-0%) | 63.0–63.1, 62.8–63.0 |
| 1920x1080 | 0 | rack | 61.0 / 64.2 | 61.3 / 62.9 | +0.3 (+0%) | 60.9–61.0, 60.8–61.7 |
| 1920x1080 | 0 | floor | 61.9 / 63.6 | 61.9 / 63.5 | -0.1 (-0%) | 61.8–62.1, 61.7–62.0 |
| 1920x1080 | 20 | gap | 64.4 / 67.5 | 64.4 / 66.4 | -0.1 (-0%) | 64.3–64.6, 64.3–64.5 |
| 1920x1080 | 20 | rack | 62.5 / 65.3 | 62.6 / 65.5 | +0.2 (+0%) | 62.3–62.6, 62.5–62.8 |
| 1920x1080 | 20 | floor | 63.6 / 65.7 | 63.3 / 65.5 | -0.3 (-0%) | 63.6–63.6, 63.3–63.4 |

- **No measurable cost.** Medians changed by -0.7 to +0.6 ms.
- These are laptop discrete-GPU figures. Do not compare them with the Wave 4 integrated-GPU numbers. The private display copies every frame, which adds to all of them.

## Try it

1. Run the tests: Unity 6000.6.0f1, `-batchmode -nographics -projectPath <worktree> -runTests -testPlatform EditMode -testResults results.xml` (no `-quit`). Expect 150 passed.
2. Build from a clean tree: `python3 -B Tools/Build/S1B/build_linux.py --unity <Editor> --license-dir <licences> --output-root <folder> --sequence L01`.
3. Open a rack walk from Management, or run the evidence folder's `tools/scene <player folder> <name> <scene>`. Scenes: `aged`, `hedge`, `young`, `tools`, `empty0`, `small`, `smallmarks`, `marks`, `gap`, `trees`, `year0`.
4. Walk to the edge of the stand. Expect one unbroken stone and hedge bank with closed corners. Expect to stop just short of the leaves.
5. In a thinned stand, expect pale fresh stumps beside dark mossy ones, and a few logs lying on the floor but never across a rack.
6. Press `C`, `H`, then `X`. Expect a blue, white, then orange can. Aim at a trunk within 4 m and left-click. Expect mist from the nozzle and the mark on the bark.
7. Press `T`, then `G` a few times. Expect the tablet to turn, with sharp text inside the bezel each time.
8. Mark a 5 m coarse Sitka from 2 to 3 m away. Expect the paint low on clear bark, in view.

The player logs `CCF_RACK_HEDGE`, `CCF_RACK_LOGS`, `CCF_RACK_UNDERGROWTH` (with the plant count), `CCF_RACK_FEET` (shallow feet, and the steepest floor left under any of them: 0) and `CCF_BRIDGE_STUMPS` once per walk.

## Known limits

- **Constructed fixtures.** The Year 0 stems are a real Management snapshot. The worn rack opening, cuts, gap, snags, young trees, saplings, defect flags and the near-empty stands are constructed. No replayable Year 20 snapshot exists.
- **No hand.** Pack 9 has no hand or arm. The old drawn can had one, so the new can is held without a visible hand.
- **Dead broadleaves** borrow a Sitka snag, as noted above. No oak or beech snag was supplied.
- **Snags have no paint.** The engine does not let dead trees be marked, so this was not changed.
- **Young trees have one level of detail** (8,700 to 10,000 triangles for a pole). A stand made mostly of poles was not timed.
- **Very small saplings** (about 2 m Sitka) are bushy to the ground, so their paint is partly hidden at any height. The ring, map and Work Plan still show the mark.
- **`Bridge/Resources/RackTablet.shader` is no longer used.** It was left in place because deleting assets needs approval.
- **One texture setting differs from its neighbours.** The hedge leaves use standard rather than high-quality compression. With the high-quality setting, six compressed bytes happened to match a short private term and the build's privacy scan stopped the build. Nothing private was in the file.
- Not tested: Windows, integrated graphics, a live Management session, or player acceptance.
