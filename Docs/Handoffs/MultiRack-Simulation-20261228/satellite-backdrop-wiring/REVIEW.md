# Independent review: Map Backdrop in the live woodland

Commit reviewed: `77deac5c600967a08ca9e1ab149b651802c22cee`, against base `aed74120cb2d133e0fcd34a9919999e80631ce61`.

INTEGRATION DECISION: NEEDS CHANGES

Placement, picking, session memory, cleanup and offline behaviour held up. Two faults block: part of the image credit is hidden at 1280×720, and PNG files with a rotation tag are drawn rotated.

## Blocking findings

### B-1. At 1280×720 the lens bar hides part of ordinary image credits

Where: `#backdrop-credit` in `src/Ui/multi/multi.css` (bottom left, `max-width: 25vw`, `z-index: 3`). The lens bar sits above it from about x = 257.

Steps:
1. Open a woodland at 1280×720 and choose Satellite / Map Backdrop.
2. Load any valid image whose location file has the credit `Contains Ordnance Survey data © Crown copyright and database right 2026` (71 characters; the limit is 120).
3. Read the credit at the bottom left.

Result: the credit box runs from x = 5 to 325, underneath the Woodland / Regeneration bar. "Crown copyright and" is cut off at "copyr". Two other realistic credits of 60 and 80 characters also lost letters. `© OpenStreetMap contributors` fits. All four fit at 1920×1080.

Why it blocks: proper attribution display is an explicit requirement and 1280×720 is a required size. `tests/satellite-backdrop/e2e.mjs` still passes 48/48, because Playwright's `isVisible()` does not notice an element covered by another.

Needed: keep every permitted credit (up to 120 characters) clear of other controls at both sizes, and add a check that fails when any character is covered.

### B-2. A PNG with a rotation tag is drawn rotated, with no warning

Where: `checkImage` in `src/Ui/multi/map/backdrop.js`. JPEG rotation data is removed before decoding. A PNG goes to `createImageBitmap` unchanged, and Chromium applies the orientation in its `eXIf` chunk.

Steps:
1. Make a 200×100 PNG, top half red and bottom half blue, with an `eXIf` chunk holding orientation 3 or 6. An ordinary route also makes such a file: ImageMagick converting a JPEG with orientation 6 wrote a PNG that kept both the chunk and the tag.
2. Load it with a valid location file at 100% opacity.

Result on the live ground: with no tag, red is north and blue is south. With tag 3 they swap. With tag 6 the colours split west/east. For tag 6 the browser decodes 100×200, which the app then squeezes into 200×100.

Why it blocks: the handoff says the bounds describe stored pixel rows and columns, and JPEG follows that rule. PNG breaks it silently, so the picture lies in the wrong place on the woodland. The in-app help mentions only JPEG tags.

Needed: ignore the tag for PNG as well, for example by leaving `eXIf` out of the decode copy, and test it with real decoded pixels.

## Notes, not blocking

- **N-1. Files can be dropped if the style changes while they are being read.** Load a valid pair and switch to Satellite in the same instant. The selection is cancelled and the panel says "No map location set", which is misleading. Reading took about 0.1 s for a 23.5 MB PNG, so a person is unlikely to hit it. Choosing the files again recovers.
- **N-2. Credit stays after the main stand loses its graphics connection.** The existing "Reload this page" notice appears, but the credit remains beside the empty stand. No exception. Reload clears it.
- **N-3. Tab does not reach the Backdrop controls.** The page's existing Tab handling moves focus back to the map, and F6 did not lead to the panel either. The older Soil Moisture control has the same limit and that code is unchanged, so this is not a regression. The handoff's claim of Tab support is not accurate; the committed test focuses the controls directly. Once focused, the arrow, Home and End keys work and do not move the map.
- **N-4. The bearing and coordinates do not change what the player sees.** The image is placed by its local-metre bounds, and the map rotation is undone on the way back. A north-up photo must therefore be rotated to the woodland's axes first. The help says "Image top is local +Z", but a player may expect the bearing to do this.
- **N-5. No local tile source.** Only an image plus a location file is supported, and the handoff says so. I read the requirement's "local georeferenced imagery / user-configured local tile source" as alternatives. The owner should confirm.
- **N-6. The committed `1280x720-controls.jpg` is out of date.** It shows the older PNG-only help text.

## The two declared adapter check failures

- **B01 (five methods against eight):** no effect on the player. The live page never mounts that flat adapter; it uses only the one-shot image function. The live renderer passes the current contract check at startup. The check needs updating or retiring by its owner.
- **Staging check wanting a wider `img-src`:** no effect on this route, which decodes the file without an image URL. My runs had no policy errors under the existing, stricter policy. Keeping it strict is safer. The integrator should record a waiver.

I judged both from the code and live behaviour and did not rerun those two failing checks.

## What I ran

Release build, real local server, Chromium with `CCF_ANGLE=gl`. The new scripts and logs are in the external evidence folder, under `t1-review`.

| Check | Result |
| --- | --- |
| Release build | 0 warnings, 0 errors |
| Module graph | PASS, 63 modules |
| Committed unit / e2e at 1280×720 | 81/81, 48/48 |
| Vendor integrity / location maths | 18/18, 38/38 |
| Adapter copy against `5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa` | Only the five declared files differ; vendored files identical |
| Files changed, commit trailers, names and home paths | Within limits, all nine trailers present, no names or home paths found |
| New placement test, flat at 1280×720 and Rolling Hills at 1920×1080 | 13/13 each |
| New damaged-file test | 23 refusal, credit-text and JPEG checks passed. Its two PNG rotation checks also reported PASS, but their assertion was too weak; the direct test below replaces them |
| New PNG rotation test | Fault confirmed (B-2) |
| New race and leak test | 8/9; the failure is N-1 |
| New credit test | 1/4 at 1280×720 (B-1), 4/4 at 1920×1080 |
| New panel and keyboard test | Panel fits and scrolls at both sizes; Escape closes it; Tab reach fails (N-3) |

Details worth keeping:
- **Placement:** seven combinations of bearing (including negative and over 180°), latitude, hemisphere and size from 1 m to 9 km. Error stayed at or below 0.5% of the image span, with no mirroring. On the ground, samples 0.4 m outside each image edge never changed and most samples 0.4 m inside did.
- **Clean Woodland:** sampled pixels matched exactly after switching the image on and off (0 differences in 3,136 and 12,192 points). Picking gave the same results with the image on and off. No MapLibre bundle request until needed.
- **Damaged files:** 15 bad location files and 6 bad images were refused and the current image kept. 1,500 damaged JPEGs caused no crash, hang or size disagreement. Markup in a credit stayed plain text.
- **Races and leaks:** 40 quick style changes and 12 replacements left the same number of live WebGL contexts, textures and workers. The newest selection won, late results never appeared on Clean Woodland, and losing the map's graphics context kept the current image. A new woodland dropped the image; advancing a year kept it.
- **Storage and network:** sessionStorage held only style and opacity for this feature. Requests went only to the local server.

## Not tested

Real survey accuracy, real satellite imagery, Windows, other browsers, screen readers, frame rate, browser tabs left in the background, the full adapter browser suite, the 58 older scripts, and the committed e2e at 1920×1080 (the last two were already reported by others). Clean Woodland was compared before and after use on this commit, not pixel by pixel against the base build.
