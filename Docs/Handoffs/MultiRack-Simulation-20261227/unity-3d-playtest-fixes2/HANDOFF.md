# 3D walk fixes 2

Unity 6000.6.0f1 · Linux x64 `CCF-S1-20261227-L107-be16ff7` · code `be16ff7e4a27b297df177759b734b4202a534f47`. Only handoff text and review images follow this code commit. The approved tablet and Inspector came from `52b032c08`.

## What to try

* Start Rack 1. Both lenses stay off through tutorial changes and can selection. Press F for amber Crop suggestions or Y for dotted green Habitat suggestions, or Tab and click the badges. L still toggles Crop. Each lens covers unmarked living candidates in both halves of the rack you are in. Marking stays in the starting rack. A pending mark hides the ring immediately. Refusal or undo restores it if still eligible. Aim at or inspect one marked Crop Tree to see its rivals. Only that group fades with distance.
* Raise the tablet with T. Enter, Got it or lowering dismisses the directions, remembered per profile. B expands the canopy map. Zoom with the wheel and drag to pan. Either mouse button selects a tree and pins it if its trunk is in the walk. A new pick replaces the cyan pin. It stays on arrival, separate from the gold lesson cue. Delete, Clear pin, a missing tree on map refresh or a new walk clears it. Look-only walks allow both lenses and pins.
* Approach within 3 m of the stump. Look up the indicated retained Crop Tree to check for crown space. The cue disappears when looking up about 34° or more within 6 m, facing the tree or directly underneath. Opening the tablet alone does not count. F10 returns to the Woodland Map.

## Year 4 findings

On `0b593efa1`, both headers used the fixed rack authorised for writes. They still showed Rack 2 at x = 18.32 m in Rack 1. A separate Rack 1 launch on the same host and profile already showed the correct number. The new display follows known map bounds, switching once the walker is more than 0.25 m across the edge. It resets on launch. Crossing updates the guide, lens flags and tablet framing. Only the original registration governs the walk, visits, progress and draft.

The old guide accepted only Year 0 Rack 2 observation for `s1-after-thinning` and Year 4 Rack 1 marking for `s1-follow-up`. Both Rack 2 Year 4 registrations fell into free walk. Even the Rack 1 guide lacked a direct return prompt. Year 4 now recognises these visits on either rack, keeps the card and names F10. A missing objective remains a free walk.

### Seedlings and neighbouring racks

Unity originally asked only for its starting rack. The host buffers the trees but stops the ground grid at the rack edge. The walk therefore left the other rack bare, despite 126 bands in Rack 1 and 140 in Rack 2. At entry Unity now requests `rack-snapshot?rack=0&bufferM=25` for Rack 1 (index 1 for Rack 2) and a read-only `bufferM=0` snapshot for each other rack in parallel. It accepts matching draft revisions only, retries a mismatch once and logs unavailable data while keeping the walk usable. When the draft changes, Unity discards the old neighbour flags before refreshing them.

The host listed 27 Crop and 2 Habitat suggestions for Rack 1, and 23 Crop and 3 Habitat suggestions for Rack 2. The 25 m buffer already covered all 244 tree records and two stumps in both reads. No planted saplings or individual natural plants were present. Unity adds only missing cells, keeping the starting rack's lesson targets. Ground light uses both grids. Each launch read 128 cells per rack. The plants illustrate abundance.

| Start | Ground | Represented / remainder | Requested | Cell cap loss | No site | Placed | Entry in range / drawn | Boundary 720p | Boundary 1080p |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1 | 97 / 29 | 222 | 42 | 2 | 178 | 156 / 9 | 150 / 24 | 150 / 24 |
| 1 | 2 | 106 / 34 | 233 | 42 | 2 | 189 | 125 / 0 | 152 / 104 | 152 / 103 |
| 2 | 1 | 97 / 29 | 222 | 42 | 2 | 178 | 142 / 35 | 151 / 93 | 151 / 95 |
| 2 | 2 | 106 / 34 | 233 | 42 | 2 | 189 | 163 / 48 | 157 / 71 | 157 / 72 |

`RackFloorCues` requests 1–5 plants per represented band, normally up to nine per cell. All band centres were inside the stand. Two requests per rack exhausted 24 placement attempts. The 1,000-plant limit removed none of the 367 placements. Above it, racks take turns, using spare places from sparser racks. Range is the smaller of 40 m and 14 m plus 110 times plant reach. Drawn counts camera submissions, excluding shadows. Boundary columns show in range / drawn after crossing with both lenses off. Opening counts matched at both sizes.

## Earlier floor repair (L106)

At `82a3761c8`, the map list omitted racks that extended past the 25 m tree buffer. This also skipped their floor and lens readings. Both regression cases failed at `1425a7f50` before the repair. Create a pure Sitka stand with seed 20261130. Advance eight years, start in Rack 1 and head east. The reviewer’s 720p captures are in `$E/review/shots/b`. Compare with `$E/3b6eac179655f15c76f0d3959c45ef04bc64778e/partial`.

| Stand | Old banner / floor | New banner and tablet | x in m, 720p / 1080p | Bands total / in buffer | Placed | Drawn 720p / 1080p |
| --- | --- | --- | --- | --- | ---: | --- |
| 3 × 20 m | Rack 2 / absent | Rack 3 | 42.42 / 42.73 | 150 / 40 | 138 | 51 / 52 |
| 4 × 10 m | Rack 3 / absent | Rack 4 | 32.00 / 32.08 | 83 / 36 | 88 | 28 / 28 |

Both stands are 40 m long. Each last rack supplied 36 buffered trees. The walkable floor covers the full stand. Unity uses the host’s rack bounds and polygons for crossings and ground placement. Trunks, lens rings and pin targets still stop at the original tree buffer, so distant ground can show seedlings without mature trees. An 80 × 40 m eight-rack walk opened in 8.84 s and received all eight grids. An 80 × 60 m four-rack walk from Rack 2 also reached Rack 4, with the guide and tablet following.

A stalled neighbour request now leaves an active lens with an unavailable-suggestions notice. The Inspector directs marking back to the starting rack. The readout says “Look only” and paint failures describe the space needed on the trunk.

At the same 720p Year 4 Rack 2 entry view, median launch to first walk frame was 20.346 s on L104 and 7.31 s on L106. Median frame times were 33.57 and 33.67 ms, with 95th percentiles of 36.3 and 36.64 ms. Three launches per build, three seconds sampled each under Xephyr with Vulkan and logging. An L104 repeat measured 19.412 s. Launch times vary, so these results do not establish a speedup.

## L107 review repairs

**R1.** L106 counted a known rack outline as complete tree coverage. Starting in Rack 1, the HUD and tablet said “Crop 0”, Work Plan said “No marks in this rack yet” and “All racks” painted soil where trees were missing. Both far racks had a Crop Tree beyond the 25 m limit.

| Pure Sitka, seed 20261130, eight years later | Far mark | Tree records in walk / host | Walk east to |
| --- | --- | --- | --- |
| 60 × 40 m, three racks | MA-C-0056 at 58.698 m | 36 / 144 in Rack 3 | x ≈ 43 m |
| 90 × 40 m, six racks | MA-F-0035 at 88.779 m | 0 / 108 in Rack 6 | x ≈ 82 m |

Press F, then T. Open Work Plan, Inspect, Wider view and B. Zoom with the wheel. The map stripes incomplete racks at every scale and keeps the loaded crowns selectable. The card and Work Plan explain how to see the whole rack. The draft says “Marks unavailable”. Either active lens warns that suggestions may be missing. To see all marks, start a walk in that rack. The 3D load limit remains. Neighbour readings still supply outlines, ground and suggestions only. A missing or stale extra reading cannot promote a partial rack. Optional map-only trees show “Outside this walk” and cannot receive a pin.

**R2.** L106 offered spray and clear based on the walk and can alone. Start Year 4 in Rack 2, take the blue can with C and aim at Rack 1 Tree 46. The bar, minimal HUD (R) and Inspector (E) withhold both actions. Neither click changes the draft. Aim at eligible Rack 2 Tree 37 to see them again. Paint eligibility also excludes dead trees, trees under 0.8 m, look-only walks and approved plans.

[Work Plan](three-plan.jpg) · [Six racks](six-full.jpg) · [Neighbour](hint-blocked.jpg) · [Minimal HUD](hint-minimal.jpg)

## Verification

At `c845b3143` both marked racks and the neighbour, dead and short tree prompts failed as expected. L107 passed 12/12 focused checks, 891/891 full EditMode and 4/4 PlayMode, with zero compile or shader errors. All 14 real walks returned and unlocked with unchanged drafts, zero exceptions and four known stripped post-processing warnings each. All 48 tablet fit checks passed. Reviewed 96 PNGs, 48 at each size under `honest` and `final`. Both sizes covered the three new routes and four two-rack routes. The latter matched L106 for host readings, floor layout, candidate counts and pin choices. The new dead and short tree prompt cases and optional map-only pin were checked in fixtures. No live approved-plan walk or fault injection was repeated for L107.

Regression tests first failed for the candidate rings, banner and return prompt at `541532580`, then for neighbouring ground and both lenses at `d467803e0`. Fixtures cover mismatched revisions, refusal, undo, dense racks, light and lesson selection, and a sloping polygon edge. Irregular stands were not walked live. Tablet framing still uses rectangular bounds. No personal saves or other operating systems were tested.

**Known review notes** — N4 remains. While refreshing suggestions after a mark, a Year 4 Crop mark can get a brief “Wait” response (up to 0.75 s per neighbour attempt). N5 remains. Unit tests set pins directly. Real player walks exercised clicks, right-click replacement, drag and clear.

Use the code commit and the local verification folder `unity3d-fixes2-20261227` as `$E`. Scripts use the matching player, the prebuilt Release host and temporary saves. `worked(s).years(4)` marks both racks, executes and advances four years in a 40 × 40 m pure Sitka stand with the same seed. Compare `right.json` (start 1) and `cross.json` (start 2) in `$E/<code SHA>/final/<size>` with `summary.json`. Use a fresh tag for each repeat.

```sh
bash "$E/tools/run-gate" honest honest
bash "$E/tools/run-gate" broad broad
bash "$E/tools/run-gate" play play
for size in 1280x720 1920x1080
do
  bash "$E/tools/repair-display" "$size" repeat map cross right observe
  bash "$E/tools/honest-display" "$size" repeat-honest three six hint
done
```

Earlier L106 captures · [Crop Lens](map-crop.jpg) · [Habitat Lens](map-habitat.jpg) · [Tablet pin](map-pin.jpg) · [Woodland pin](map-wood.jpg) · [Crossing](cross-tablet.jpg) · [Year 4 Inspector](right-inspector.jpg) · [Started in Rack 1](right-boundary.jpg) · [Started in Rack 2](cross-boundary.jpg) · [Rack 3](three-crop.jpg) · [Rack 4](four-tablet.jpg)
