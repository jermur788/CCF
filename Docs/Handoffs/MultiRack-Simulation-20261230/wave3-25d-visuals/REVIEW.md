# Independent review of the 2.5D Stand Map

Both visual upgrades pass. The meadow has a matte, uneven surface and the pine has distinct sprays beside Sitka. The minimum zoom still makes conifers look bare at 720p. Scenario 1 has a small, repeatable rendering cost. I found no noticeable frame-rate loss in motion and a substantial gain in the pine stand. I applied the stated significant-slowdown test. Literal zero additional rendering time is not achieved.

## Picture checks

All pictures are my own, in `~/ccf-scratch/overnight-hybrid-20261230/wave3-review/shots/`. Each PNG name below expands to a before and after pair at the column size. For example, `pine-normal` at 1280×720 means `pine-normal-1280x720-before.png` and `pine-normal-1280x720-after.png`. Braces list separate views. I checked the names and dimensions of all 166 captures. Fourteen full-size side-by-side comparisons also end in `-pair.png` with the base on the left. They cover `s1-{default,south,grass}` and `pine-{normal,zoomed,tips,far}` at each size.

| Item and view | 1280×720 | 1920×1080 |
|---|---|---|
| 1. Pasture, opening and straight Overhead | VERIFIED (with screenshot) `s1-{default,over}` | VERIFIED (with screenshot) `s1-{default,over}` |
| 1. Distant fields and maximum close-up | VERIFIED (with screenshot) `s1-{far,grass}` | VERIFIED (with screenshot) `s1-{far,grass}` |
| 1. Four sides, including low east view | VERIFIED (with screenshot) `s1-{north,east,south,west}` | VERIFIED (with screenshot) `s1-{north,east,south,west}` |
| 1. Hedges, farm lane, hay and barley | VERIFIED (with screenshot) `s1-{lane,hay,barley}` | VERIFIED (with screenshot) `s1-{lane,hay,barley}` |
| 1. Moving across grass | VERIFIED (with screenshot) `s1-pan1` through `s1-pan5` | VERIFIED (with screenshot) `s1-pan1` through `s1-pan5` |
| 2. Pine beside Sitka, opening and normal 2× | VERIFIED (with screenshot) `pine-{default,normal}` | VERIFIED (with screenshot) `pine-{default,normal}` |
| 2. Same pair at 5× and 8× | VERIFIED (with screenshot) `pine-{zoomed,tips}` | VERIFIED (with screenshot) `pine-{zoomed,tips}` |
| 2. Straight Overhead, near vertical and low | VERIFIED (with screenshot) `pine-{over,top,low}` | VERIFIED (with screenshot) `pine-{over,top,low}` |
| 2. Two sides at 0.45×, then 0.60× and 0.75× | VERIFIED (with screenshot) `pine-{far,farN,mid,back}` | VERIFIED (with screenshot) `pine-{far,farN,mid,back}` |
| 2. Moving across crowns | VERIFIED (with screenshot) `pine-pan1` through `pine-pan5` | VERIFIED (with screenshot) `pine-pan1` through `pine-pan5` |
| 2. Click, selection and Reduce crown opacity | VERIFIED (with screenshot) `pine-{selected,reduced}` | VERIFIED (with screenshot) `pine-{selected,reduced}` |
| 2. Pending Fell and stump | VERIFIED (with screenshot) `pine-{marked,felled}` | VERIFIED (with screenshot) `pine-{marked,felled}` |
| Both. Mixed hillside | VERIFIED (with screenshot) `hill-{default,over,low,verge}` | VERIFIED (with screenshot) `hill-{default,over,low,verge}` |
| Satellite backdrop on reviewed build | VERIFIED (with screenshot) `1280x720-{controls,ground,terrain}.jpg` | VERIFIED (with screenshot) `1920x1080-{controls,ground,terrain}.jpg` |

I compared Scenario 1, an 80 m square two-zone stand with 1,000 stems/ha at age 45 (seed 812691) and a 60 m mixed hillside rising 15 m (seed 73). The old pasture looked washed out. I saw no grid, conspicuous repeated grass pattern, gloss or neon green in the replacement. The pale rows follow crop fields. Grass detail continues along the green strip between the wheel tracks.

At 5× and 8×, the former flat grey-green pine shapes resolve into pointed clusters with dark gaps and lighter tips. The neighbouring Sitka keeps its outline and colour. In five small camera steps, fine crown edges flickered slightly on both builds. I saw no distracting new crawl. After compensating for a three-pixel pan at 720p, mean brightness change on a 240×180 crop was 2.65 before and 2.68 after on pine, 0.00 and 0.08 on grass, on a 0–255 scale.

I clicked R2-1 in rack 2 and checked the selected ID, brackets and reduced crowns. I queued, approved and executed a single Fell through the private server API, reloading the view to check the amber mark, then the stump and brash. The tree was no longer living and the stump count went from zero to one on each build. The local satellite test image passed 77 checks per size, including placement, credit, selection and recovery.

## Timings

Chromium reported ANGLE on Mesa Intel UHD Graphics 630, OpenGL ES 3.2. I alternated builds on private servers, checked for the Unity player before each launch and discarded interrupted measurements. The table covers 28 quiet launches using the committed driver’s benchmark cameras and seeds. Each view had 15 warm-up frames and 45 measured frames for Scenario 1 or 32 for pine. Values are the median of run medians and the median of run 95th percentiles, in ms per frame, with GPU readback. Opening is the median time until the loading cover cleared, once per launch.

| Stand and size | Runs per build | View | Before median / p95 | After median / p95 | Open ms, before → after |
|---|---:|---|---:|---:|---:|
| Scenario 1, 1280×720 | 4 | Default | 59.90 / 61.00 | 60.25 / 61.50 | 2148 → 2193 |
| | 4 | Near field | 28.00 / 28.85 | 27.65 / 29.10 | Same launches |
| Scenario 1, 1920×1080 | 4 | Default | 71.30 / 73.05 | 71.90 / 73.70 | 2174.5 → 2229 |
| | 4 | Near field | 32.95 / 33.65 | 33.40 / 34.05 | Same launches |
| Pine, 1280×720 | 3 | Default | 100.10 / 102.50 | 86.70 / 89.40 | 2219 → 2292 |
| | 3 | 5× | 121.30 / 123.90 | 78.95 / 81.00 | Same launches |
| Pine, 1920×1080 | 3 | Default | 122.95 / 125.60 | 101.45 / 104.10 | 2339 → 2368 |
| | 3 | 5× | 202.75 / 204.50 | 123.20 / 125.40 | Same launches |

I also moved the camera across Scenario 1 at 1×, 52° from vertical and 30° bearing. Three more launches per build per size sampled 60 browser animation intervals each. At 720p the median stayed at 116.7 ms and the mean went from 118.51 to 118.61 ms. At 1080p the median stayed at 150 ms and the mean went from 145.83 to 146.38 ms. These intervals include browser scheduling and camera updates. They do not measure physical monitor refresh.

## Findings

No blocking finding under the stated visual and significant frame-time failure conditions. Paths below are relative to the lab.

- **Minor performance cost** — `src/Ui/multi/map/view25d/surround.js:2293–2301,2327`. Open Scenario 1 and time the default view. All eight pairs were slower by 0.3–1.2 ms, with a median cost below 1% at each size. Opening cost 45–55 ms more in this series. I would not expect a player to distinguish that on a roughly 2.2-second opening. The pine stand also opened a little later in my runs, but its zoomed frames took 35–39% less time.
- **Minor distant thinning** — `src/Ui/multi/map/view25d/geometry.js:2649,9805–9813`. At 1280×720, set the two-zone stand to 0.45× and look from the north. The new pine loses scattered dark tips against the field. This is visible side by side. Both builds already read as bare poles here, including Sitka. The change is small in play and the new pine looks fuller by 0.75×. At 1080p I could still see pine foliage at minimum zoom.
- **Coverage note** — `tests/wave3-25d-visuals-20261230/sward.test.mjs:29–33`. The test checks tile-size ratios for denominators one through four. It cannot prove the shader rotates the second layer or rule out visible repetition. The rendered comparisons above provide that visual check.
- **Existing test failure** — `tests/view25d-management-graphics/test-mg-units.mjs:452–460`. Running this file on either build gives 126/127 with only SP-U14 failing. The quick-mark source check is unchanged.
- **Formatting note** — `src/Ui/multi/map/view25d/assets/pine-needle-pads.json:40,79`. Running `git diff --check` from the base to the reviewed commit flags two trailing spaces generated by `assets/pack-pine-needles.py:402`.

## Scope and tests

Both Release builds passed with .NET 8.0.133 and the pinned engine. I built the base from a Git archive of `51d53d1483daf823bd4fb8438ba9926492dfd4fa`. All 16 changed files were inside the allowed paths. All six commits had an `Executed-By` trailer. I found no personal names or absolute home paths in added lines.

The new grass and needle maps are generated locally. The pine record identifies the original workshop geometry and existing CC0 bark. Both packer checks passed, including a further `--pass3` check against the archived pine. The carried stem, branches and bark matched. Only pine gained a new daylight adjustment.

I inspected all five changed tests. The height check now requires the actual reference tip. Only pine pack and block hashes changed in the forms test. In a separate copy I restored the original pine block and pack and removed its new colour adjustment. All seven original fallback checks passed, including the stand and mark hashes. The pine test still checks all three variants and runtime lookups, and adds crown extent and shading checks. The removed distance models were unused. On the reviewed build, fallback passed 7/7, forms 16/16, pine 36/36 and grass 6/6.

## Limits

I did not test Windows, other GPUs, continuous live mouse motion, a real aerial photograph, the full manual Work Plan sequence, save/load, Unity or the entire regression suite. I used private servers and saves. The reviewed checkout was clean at the same commit at start and finish. All review browsers, servers and jobs stopped. I made no repository edits, commits, pushes or merges.

Reviewed commit `c050579bf9b446ddfc38ce383b46c3a33ee2f142`

APPROVED
