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
- The floor rises 10 to 17 cm up each stem to cover the deep roots of the mature models. Snags and young trees would lose their root flare in that, so they are lifted until their lowest side is about 17 mm under the floor. Between root lobes and on bumps the cover ranges from 14 to 40 mm.
- Planted oak and beech saplings also use the new models. The weathered, split shelter appears only where Management marks a planted sapling's shelter as expired. Active shelters keep the existing tube.

### Hand tools (Pack 9)

- **Can.** A real model held in front of the camera, blue for Crop, white for Habitat, orange for Fell. The colour follows the armed mark. Mist leaves the nozzle and lands where the mark is made. Refused marks spray nothing.
- **Tablet.** The live Work Plan and Inspect pages are drawn on the model's screen at twice the screen's own pixel density, at one scale in both directions, in portrait and in all three landscape holds. Map taps still work.
- Both tools are drawn in the nearest 2% of the depth range, so trunks and leaves never cut into them.

### Carry-over fixes

1. **Plant limit.** Gap plants stop at 0.4 per m² and never more than 1,000. When a stand has too many places, whole drifts are kept or dropped, so clumps stay clumps. The same stand always gives the same plants.
2. **Short coarse Sitka.** The stroke now goes on clear bark below the lowest leaves, down to 0.4 m, instead of staying at 0.9 m among the needles. A model study put visible bark at 75 to 94% there, against 35 to 41% before. Forked trees still take the mark below the crotch. The same rule covers young trees.
3. **Layout fingerprint.** It now includes the kind and look of every plant and loose piece.

## Assumptions

None of these is an ecological fact. They are display choices that need research before anyone treats them as ecology.

| Rule | Value | Why |
|---|---|---|
| A cut looks fresh | up to 2 years | Lets the player tell a recent cut from an old one. Not a decay rate |
| Sapling, pole and mature models | 4 m and 12 m | Keeps each model near its own size. Not a silvicultural definition |
| Tall or short snag | 12 m | Management reports height and girth but no decay class |
| Where logs lie, and how many | see above | Management reports no fallen deadwood. Amounts are not a deadwood target |
| Plant limit | 0.4 per m², 1,000 in all | Frame time and a readable floor |
| Lowest paint height | 0.4 m | Keeps paint in view on small trees. Real marks go higher |

## Size

Added art: **85,241,019 bytes** (81.3 MiB) in 63 files, before Unity metadata, materials and prefabs. No Git LFS. [PROVENANCE.md](PROVENANCE.md) lists every file, its source and its hash.

| Folder under `Assets/ForestPrototype/Art/` | Bytes |
|---|---|
| `AgedWoodAndHedge` | 33,554,039 |
| `YoungTrees` | 34,583,853 |
| `HeroTools` | 17,103,127 |

## Checks

Counts for the final commit are in the evidence folder's `INDEX.md`. That folder sits outside Git.

| Check | Untouched base | This work |
|---|---|---|
| Edit Mode NUnit | 90 of 90 | 147 of 147, none skipped (57 new) |
| Compiler and shader warnings | see `INDEX.md` | see `INDEX.md` |

The new tests cover the hedge's joins, corners and burial on slopes; stump age, snag size and log placement; stage choice, size, girth and burial of young trees; matte two-sided materials; can colours, nozzle and tablet screen; the plant limit with 0, 1 and 6 trees; paint height on small Sitkas; and the fingerprint. Twenty-one deliberate breaks of these rules were each caught by the matching test.

In the player, an open stand with no trees holds 844 gap plants, which is exactly the limit for its 2,112 m².

### Frame times

NVIDIA GTX 980M, driver 580.178.04, Vulkan, private X display. Same constructed fixture, standing point and three views for both players. Two runs each with the order swapped, 7 seconds per view. Each figure is the middle of the two runs.

| Size | Year | View | Base median / p95 (ms) | New median / p95 (ms) | Change in median | Run spread base, new |
|---|---|---|---|---|---|---|
| 1280x720 | 0 | gap | 39.6 / 43.9 | 40.1 / 44.3 | +0.5 (+1%) | 39.0–40.2, 39.4–40.7 |
| 1280x720 | 0 | rack | 37.6 / 42.2 | 38.7 / 44.3 | +1.1 (+3%) | 37.3–37.9, 38.7–38.7 |
| 1280x720 | 0 | floor | 39.8 / 44.1 | 39.7 / 44.8 | -0.1 (-0%) | 39.1–40.5, 39.0–40.3 |
| 1280x720 | 20 | gap | 42.4 / 49.8 | 40.8 / 46.8 | -1.7 (-4%) | 40.3–44.5, 40.2–41.3 |
| 1280x720 | 20 | rack | 38.6 / 43.5 | 39.6 / 44.4 | +1.0 (+3%) | 38.2–39.0, 39.3–40.0 |
| 1280x720 | 20 | floor | 40.3 / 44.6 | 40.6 / 44.6 | +0.3 (+1%) | 40.3–40.3, 40.2–40.9 |
| 1920x1080 | 0 | gap | 70.6 / 80.6 | 69.3 / 74.8 | -1.3 (-2%) | 69.6–71.5, 68.7–69.9 |
| 1920x1080 | 0 | rack | 68.9 / 74.9 | 67.6 / 72.2 | -1.4 (-2%) | 68.2–69.7, 66.8–68.3 |
| 1920x1080 | 0 | floor | 67.9 / 72.8 | 68.3 / 73.6 | +0.4 (+1%) | 67.9–68.0, 67.9–68.8 |
| 1920x1080 | 20 | gap | 71.0 / 77.9 | 71.2 / 77.0 | +0.2 (+0%) | 70.7–71.2, 70.9–71.4 |
| 1920x1080 | 20 | rack | 68.7 / 73.4 | 68.3 / 72.3 | -0.4 (-1%) | 68.3–69.1, 68.0–68.6 |
| 1920x1080 | 20 | floor | 70.1 / 80.4 | 69.5 / 76.1 | -0.6 (-1%) | 69.3–70.8, 69.3–69.7 |

- **No clear regression.** Differences run from -1.7 to +1.1 ms and are about as large as the difference between two runs of the same player.
- The largest rise is about 1 ms (3%), looking along the rack at 1280x720, in both years. It may be a small real cost of the hedge.
- These are laptop discrete-GPU figures. Do not compare them with the Wave 4 integrated-GPU numbers. The private display copies every frame, which adds to all of them.

These figures come from commit `f65e651ad`. Only documents and trailing spaces in Unity text files changed afterwards.

## Try it

1. Run the tests: Unity 6000.6.0f1, `-batchmode -nographics -projectPath <worktree> -runTests -testPlatform EditMode -testResults results.xml` (no `-quit`). Expect 147 passed.
2. Build from a clean tree: `python3 -B Tools/Build/S1B/build_linux.py --unity <Editor> --license-dir <licences> --output-root <folder> --sequence L01`.
3. Open a rack walk from Management, or run the evidence folder's `tools/scene <player folder> <name> <scene>`. Scenes: `aged`, `hedge`, `young`, `tools`, `empty0`, `small`, `smallmarks`, `marks`, `gap`, `trees`, `year0`.
4. Walk to the edge of the stand. Expect one unbroken stone and hedge bank with closed corners. Expect to stop just short of the leaves.
5. In a thinned stand, expect pale fresh stumps beside dark mossy ones, and a few logs lying on the floor but never across a rack.
6. Press `C`, `H`, then `X`. Expect a blue, white, then orange can. Aim at a trunk within 4 m and left-click. Expect mist from the nozzle and the mark on the bark.
7. Press `T`, then `G` a few times. Expect the tablet to turn, with sharp text inside the bezel each time.
8. Mark a 5 m coarse Sitka from 2 to 3 m away. Expect the paint low on clear bark, in view.

The player logs `CCF_RACK_HEDGE`, `CCF_RACK_LOGS`, `CCF_RACK_UNDERGROWTH` (with the plant count) and `CCF_BRIDGE_STUMPS` once per walk.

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
