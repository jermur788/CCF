# 3D walk fixes 2

Unity 6000.6.0f1 · Linux x64 `CCF-S1-20261227-L102-550b63e` · code `550b63ea8fca3e04012c717c85990d7348b83b51`. The next commit adds only this handoff and review images. The approved tablet and Inspector came from `52b032c08`.

## What to try

* Start Rack 1. Both lenses stay off through tutorial changes and can selection. Press F for amber Crop suggestions or Y for dotted green Habitat suggestions, or Tab and click the badges. L still toggles Crop. Each lens covers unmarked living candidates in both halves of the registered rack. A pending mark hides the ring immediately. Refusal or undo restores it if still eligible. Aim at or inspect one marked Crop Tree to see its rivals. Only that group fades with distance.
* Raise the tablet with T. Enter, Got it or lowering dismisses the directions, remembered per profile. B expands the canopy map. Zoom with the wheel and drag to pan. Either mouse button selects and pins a tree. A new pick replaces the cyan pin. It stays on arrival, separate from the gold lesson cue. Delete, Clear pin, a missing tree on map refresh or a new walk clears it. Look-only walks allow both lenses and pins.
* Approach within 3 m of the stump. Look up the indicated retained Crop Tree to check for crown space. The cue retires when looking up about 34° or more within 6 m, facing the tree or directly underneath. Opening the tablet alone does not count. F10 returns to the Woodland Map.

## Year 4 findings

On `0b593efa1`, both headers used the fixed rack authorised for writes. They still showed Rack 2 at x = 18.32 m in Rack 1. A separate Rack 1 launch on the same host and profile already showed the correct number. The new display follows known map bounds, switching once the walker is more than 0.25 m across the edge. It resets on launch. Crossing updates the guide, counts and tablet framing without changing marking rights.

The old guide accepted only Year 0 Rack 2 observation for `s1-after-thinning` and Year 4 Rack 1 marking for `s1-follow-up`. Both Rack 2 Year 4 registrations fell into free walk. Even the Rack 1 guide lacked a direct return prompt. Year 4 now recognises these visits on either rack, keeps the card and names F10. A missing objective remains a free walk.

**The host supplies regeneration for just the requested rack.** `RackSession` requests `rack-snapshot?rack=0&bufferM=25` for Rack 1 or index 1 for Rack 2. `RackStand` reads the floor at entry. Crossing does not fetch another floor. Each response had zero cells or bands in the other rack and zero individual natural or planted saplings. No simulation or placement rules changed.

| Launch | Cells read | Bands | Represented / remainder | Visual plants requested | Cell cap loss | No site | Placed | In range | Drawn |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Rack 1 | 128 | 126 | 97 / 29 | 222 | 42 | 2 | 178 | 156 | 9 |
| Rack 2 | 128 | 140 | 106 / 34 | 233 | 42 | 2 | 189 | 163 | 48 |

`RackFloorCues` uses 1–5 illustrations per represented band, normally up to nine per cell. Zero band centres fell outside the area. The 1,000 walk cap removed none. Two placements per rack exhausted 24 attempts with edge, trunk, rut and spacing checks combined. Distance is limited to the smaller of 40 m and 14 m plus 110 times plant reach. Drawn means instances submitted within the opening camera view, excluding shadows. This does not measure visible pixels. Both sizes matched. Looking into Rack 1 after crossing from Rack 2 gave 157 in range and zero in view.

## Verification

871/871 EditMode and 4/4 PlayMode passed. Zero compile or shader errors, 17 EditMode compiler warnings. Eight keyboard and mouse walks returned and unlocked with unchanged drafts, zero exceptions and four known stripped post-processing warnings each. All 44 tablet fit checks passed. Reviewed 24 PNGs per size under `$E/<code SHA>/final`, including the 720p Inspector. Interrupted runs were excluded. The candidate, banner and return tests failed before the fixes at `541532580`. Refusal, undo and missing trees were tested in fixtures. No other platforms or live saves were tested.

Use the local verification folder `unity3d-fixes2-20261227` as `$E` with the code SHA and its matching build. The scripts use the prebuilt Release host and temporary saves. `starter.py` creates a 40 × 40 m two-rack pure Sitka stand, seed 20261130. `worked(s).years(4)` marks both racks, executes and advances four years. Compare `right.json` and `cross.json` with `summary.json` and the base captures under `0b593efa1…/base`.

```sh
bash "$E/tools/run-gate" broad broad
bash "$E/tools/run-gate" play play
python3 -IB "$E/tools/record.py"
for size in 1280x720 1920x1080
do
  bash "$E/tools/fix-display" "$size" repeat map cross right observe
done
```

[Crop Lens](map-crop.jpg) · [Habitat Lens](map-habitat.jpg) · [Tablet pin](map-pin.jpg) · [Woodland pin](map-wood.jpg) · [Crossing](cross-tablet.jpg) · [Year 4 Inspector](right-inspector.jpg)
