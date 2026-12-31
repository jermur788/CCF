# Test debt sweep · 31 December 2026

Base `3f40e1b1e`. Only tests and this note changed. Gameplay, saves, artwork, lesson text and fixtures are unchanged.

## Why the two racks look the same

The matching display is expected on a fresh Scenario 1 start. The game generates each 0.08 ha rack separately from the same recipe. After clearing the central strip and leaving three planting gaps per rack, each has 123 trees, or 1,537.5 per hectare. The live API gave Rack 1 a mean trunk diameter of 20.404 cm and basal area of 50.273 m²/ha, and Rack 2 gave 20.412 cm and 50.314 m²/ha. I checked both tree lists and ran the Rack panel with each rack selected. It reads both racks correctly and rounds both to 1,538, 20.4 and 50.3. Showing two decimal places would reveal the differences. I couldn’t reproduce 1,316, 20.2 and 80.3 together. The panel uses a quadratic mean, so 1,316 trees/ha at 20.2 cm implies 42.2 m²/ha. The arithmetic means do both round to 20.2 cm.

## What failed and what changed

- The unchanged Quick Mark API test passed 12/12 on the parent of `a401c57be` and failed on that commit after two groups. Crop choices started changing Habitat advice about close rivals. Later, `f5c06d689` also excluded trees queued for felling from the shortlist. The test now checks the exact advice before and after staging on both presets, unchanged Habitat designations and all tree measurements and life states. It passes 12/12.
- In `test-mg-units.mjs`, SP-U14 expected a direct await. Since `30f62143c` the handler stores the Crop save promise so Tab can wait too. The check now requires the save, await and cleanup, the existing command routes and the ban on direct calls, approval and execution. This took the file from 126/127 to 127/127.
- `mark-wording.test.mjs` now pins the whole lesson through `4f2df708e`, including the competitor icons and comparison before the walk. It keeps the earlier wording comparison. `theme.test.mjs` checks the transparent Work Plan sheet inside the themed inspector and its display type after `e4c4c806c`. Both pass, 2/2 and 26/26.
- `startup-perf/identity.mjs` compared new art with the original inline assets. It now verifies the original lossless conversion at `628b6f899` separately and checks all 1,028 decoded buffers and 65 images against `776e71735`, including the revised pine needles and Sitka forms.

## Checks and limits

- Release UI built with SDK 8.0.133, zero warnings and errors. Core passed 656/656 including all 10 Quick-Mark cases. UnityBridge passed 68,581 checks including the Scenario Two Quick Mark refusal. Phase1.Save passed 155/155. The sparse checkout initially failed the build and Core source check. Exact Git blobs supplied in scratch resolved both. The frozen DLL hash matched.
- Of 111 self-contained Node files, 107 passed on base. The four failures above bring the result to 111/111 with 3,381 reported tests and check groups, counting each pack row once. Quick Mark UI passed 7/7. Scots pine adapter readiness passed 33/33 and camera controls 48/48 unchanged since the fixes merged in `5a7baffa`. The module graph passed with 63 modules.
- The hedgerow fallback test missed its draw deadline once and passed 36/36 unchanged on rerun. Opening and save needed longer command timeouts. Two optional external comparisons lacked the 270 captured frames and 25 original SVGs. No browser, Unity or private playtest session was opened. The rack check used a fresh API session and the real panel code with a minimal DOM.
