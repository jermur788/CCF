# 3D walk fixes 2

Unity 6000.6.0f1 · Linux x64 `CCF-S1-20261227-L104-f36e7ca` · code `f36e7cafdc49d0fc6513d591527b35802f6e6bee`. Only handoff text and review images follow this code commit. The approved tablet and Inspector came from `52b032c08`.

## What to try

* Start Rack 1. Both lenses stay off through tutorial changes and can selection. Press F for amber Crop suggestions or Y for dotted green Habitat suggestions, or Tab and click the badges. L still toggles Crop. Each lens covers unmarked living candidates in both halves of the rack you are in. Marking stays in the starting rack. A pending mark hides the ring immediately. Refusal or undo restores it if still eligible. Aim at or inspect one marked Crop Tree to see its rivals. Only that group fades with distance.
* Raise the tablet with T. Enter, Got it or lowering dismisses the directions, remembered per profile. B expands the canopy map. Zoom with the wheel and drag to pan. Either mouse button selects and pins a tree. A new pick replaces the cyan pin. It stays on arrival, separate from the gold lesson cue. Delete, Clear pin, a missing tree on map refresh or a new walk clears it. Look-only walks allow both lenses and pins.
* Approach within 3 m of the stump. Look up the indicated retained Crop Tree to check for crown space. The cue disappears when looking up about 34° or more within 6 m, facing the tree or directly underneath. Opening the tablet alone does not count. F10 returns to the Woodland Map.

## Year 4 findings

On `0b593efa1`, both headers used the fixed rack authorised for writes. They still showed Rack 2 at x = 18.32 m in Rack 1. A separate Rack 1 launch on the same host and profile already showed the correct number. The new display follows known map bounds, switching once the walker is more than 0.25 m across the edge. It resets on launch. Crossing updates the guide, lens flags and tablet framing. Only the original registration governs the walk, visits, progress and draft.

The old guide accepted only Year 0 Rack 2 observation for `s1-after-thinning` and Year 4 Rack 1 marking for `s1-follow-up`. Both Rack 2 Year 4 registrations fell into free walk. Even the Rack 1 guide lacked a direct return prompt. Year 4 now recognises these visits on either rack, keeps the card and names F10. A missing objective remains a free walk.

### Seedlings and neighbouring racks

Unity originally asked only for its starting rack. The host buffers the trees but stops the ground grid at the rack edge. The walk therefore left the other rack bare, despite 126 bands in Rack 1 and 140 in Rack 2. At entry Unity now requests `rack-snapshot?rack=0&bufferM=25` for Rack 1 (index 1 for Rack 2) and a read-only `bufferM=0` snapshot for each other mapped rack. It accepts matching draft revisions only, retries a mismatch once and logs unavailable data while keeping the walk usable. When the draft changes, Unity discards the old neighbour flags before refreshing them.

The host listed 27 Crop and 2 Habitat suggestions for Rack 1, and 23 Crop and 3 Habitat suggestions for Rack 2. The 25 m buffer already covered all 244 tree records and two stumps in both reads. No planted saplings or individual natural plants were present. Unity adds only missing cells, keeping the starting rack's lesson targets. Ground light uses both grids. Each launch read 128 cells per rack. The plants illustrate abundance.

| Start | Ground | Represented / remainder | Requested | Cell cap loss | No site | Placed | Entry in range / drawn | Boundary 720p | Boundary 1080p |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1 | 97 / 29 | 222 | 42 | 2 | 178 | 156 / 9 | 150 / 25 | 150 / 24 |
| 1 | 2 | 106 / 34 | 233 | 42 | 2 | 189 | 125 / 0 | 152 / 103 | 154 / 102 |
| 2 | 1 | 97 / 29 | 222 | 42 | 2 | 178 | 142 / 35 | 151 / 93 | 152 / 94 |
| 2 | 2 | 106 / 34 | 233 | 42 | 2 | 189 | 163 / 48 | 157 / 71 | 157 / 71 |

`RackFloorCues` requests 1–5 plants per represented band, normally up to nine per cell. All band centres were inside the stand. Two requests per rack exhausted 24 placement attempts. The 1,000-plant limit removed none of the 367 placements. Above it, racks take turns, using spare places from sparser racks. Range is the smaller of 40 m and 14 m plus 110 times plant reach. Drawn counts camera submissions, excluding shadows. Boundary columns show in range / drawn after crossing with both lenses off. Opening counts matched at both sizes.

In the same 720p Year 4 Rack 2 view, median launch to first walk frame was 19.599 s for L102 and 19.455 s for L104. Median frame time was 33.49 / 33.32 ms and p95 was 36.91 / 35.55 ms respectively. Three launches each, three seconds sampled per launch, Vulkan under Xephyr with frame logging. L102 had earlier loaded in 7.314 s, so use the paired runs for comparison. These samples do not establish a speedup.

## Verification

880/880 EditMode and 4/4 PlayMode passed. Zero compile or shader errors. Focused EditMode and PlayMode logs each contained 549 compiler warning entries, the full EditMode log zero. The art pack checksum differed but all required files matched.

All 12 keyboard and mouse walks returned and unlocked with unchanged drafts, zero exceptions and four known stripped post-processing warnings each. All 42 tablet fit checks passed. Reviewed 35 PNGs per size (31 in `final`, four in `closer`), including the 720p Inspector. The 1080p `cross-crop` view faces back towards Rack 2. Use `closer` for direct views of both lenses after crossing in each direction.

Regression tests first failed for the candidate rings, banner and return prompt at `541532580`, then for neighbouring ground and both lenses at `d467803e0`. Fixtures cover mismatched or unavailable reads, draft refresh, refusal and undo, dense racks, light and lesson selection, and missing pin targets. No live saves, other platforms or live host failure injection were tested.

From the code commit, set `$E` to the local verification folder `unity3d-fixes2-20261227`. The scripts use the matching player, prebuilt Release host and temporary saves. `starter.py` creates a 40 × 40 m two-rack pure Sitka stand, seed 20261130. `worked(s).years(4)` marks both racks, executes and advances four years. Compare `right.json` (start 1) and `cross.json` (start 2) under `$E/<code SHA>/final/<size>` with `summary.json` and the base captures under `0b593efa1…/base`. Use a fresh tag for each repeat.

```sh
bash "$E/tools/run-gate" broad broad
bash "$E/tools/run-gate" play play
python3 -IB "$E/tools/record.py"
for size in 1280x720 1920x1080
do
  bash "$E/tools/fix-display" "$size" repeat map cross right observe
  bash "$E/tools/fix-display" "$size" closer-repeat cross right
done
bash "$E/tools/bench-display" 1280x720 "$(git rev-parse HEAD)" repeat-timing
```

[Crop Lens](map-crop.jpg) · [Habitat Lens](map-habitat.jpg) · [Tablet pin](map-pin.jpg) · [Woodland pin](map-wood.jpg) · [Crossing](cross-tablet.jpg) · [Year 4 Inspector](right-inspector.jpg) · [Started in Rack 1](right-boundary.jpg) · [Started in Rack 2](cross-boundary.jpg)
