# Independent review of Sub-Job 2A

Reviewed `ec6425762ff6c346be78989e0311981994d4487b` against `571b563978d54e5b7c66121cc4d1044c13826606`. The two commits after `77e9229ca62ecc9f992d679e363cbe7c562c2c46` change handoff material only. All 31 changed files are in scope. All six commits carry the execution trailer. The diff passed whitespace checks. I found no new simulation calculations, inline style attributes or dependency changes.

## Verdict

No blocking finding. The outer line tracks the engine crown radius. The rings stay thin when trunk size varies independently and the view changes. In the angled view they retain the existing placement just above the crown. Irregular foliage can leave visible space inside that circle, especially when looking across the canopy. I interpreted the engine measurement as the intended radius.

## Independent checks on the feature commit

Run from the lab directory with Node 22, Chromium using GL and the pinned reference assembly. Its SHA-256 remained `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

| Check | Result |
|---|---|
| Release build of `src/Ui/SitkaP1.Ui.csproj` | 0 warnings and 0 errors on SDK 8.0.134 selected by latestPatch, then 0 and 0 on a clean rebuild explicitly pinned to 8.0.133 |
| `node build/2d-gate/module-graph.mjs` | 55 reachable modules, no cycles, one module script |
| `node --test tests/thin-ground-rings/thin-rings.test.mjs` | 17/17 |
| `node tests/thin-ground-rings/drive-thin-rings.mjs --viewport 1280x720` | 115/115, both views, 407 measurement rows |
| Same driver at 1920x1080 | 115/115, both views, 407 measurement rows |
| Additional Chromium session with a temporary probe using the shared browser helpers | 1/1 error audit, observations below |

All three sessions recorded zero console or page errors, failed requests or CSP refusals. Across the two driver runs, measured median widths were 1.95–2.25 CSS pixels and offsets from the projected radius were −0.12 to +0.23 pixels. The two zoom levels, six smaller zoom steps and two-second stillness checks passed. I reviewed fresh screenshots of both views at both sizes. Double Crop, inner dashed Prune, selection corners, ranked badges and the labelled work marks remained distinguishable.

## Extra checks and reproduction

- Use the driver's custom woodland with age changed to 50, seed 20261204, 20% oak and 20% beech. Turn on Crop candidates and close Overlays. Click on a projected stroke and at a projected centre in angled 1280×720. Resize to 1590×890, switch to Overhead and repeat. All four dispatched mouse clicks selected the tree returned by the hit test. Both edge clicks on MA-A-0030 reached neighbouring trees beneath the line, as expected for a transparent overlay.
- Click Advance Year once. History advanced from zero to one entry. All 13 candidate radii before and 14 after agreed with the respective server values to 0.001 m. Eleven trees remained candidates and all eleven radii changed. MA-A-0022 went from 3.198 to 3.202 m.
- In the eight-tree renderer fixture, give every tree Crop and pending Prune, with the tutorial example on T-2 and Check my marks on T-3. Change from angled 1280×720 to Overhead 1920×1080 and back. Both pointers measured 62×50, 90×90 and 62×50 pixels in sequence, with no animation or pointer interception. Alternate bare and marked frames 20 times. At cycles 5, 10, 15 and 20 the renderer reported 57 geometries and 45 textures each time. Shared primitives follow the existing disposal path.

## Non-blocking notes

1. **Picking coverage.** Inspect `drive-thin-rings.mjs` lines 136–151 in Overhead. The “clicking through a ring” assertion compares hit tests at centres without dispatching clicks. A stroke-only blocker could escape that extra assertion. Sample projected circumference points with a visible stroke, compare the underlying hit with marks off and on, then verify actual selection. The separate mouse checks above passed. Dropping the old stock ray intersection in the management unit test is reasonable because the shader now gives the centreline its width. The pick-list and no-op raycast checks remain.
2. **Visibility coverage.** In the same driver, inspect lines 139–141. Low-visibility candidates are excluded from precision measurements and half of eligible candidates suffice for visibility. This accommodates occlusion but cannot prove every candidate is present. A separate unobstructed candidate fixture would improve coverage. The isolated work-mark measurements and screenshot review support the current result.
3. **Label crowding.** In the stacked fixture at angled 1280×720, the example label overlaps part of a neighbouring Prune badge. The lines remain separate. This synthetic dense combination suggests a future label placement check.

## Limits

I inspected the builder's comparison table, screenshot evidence and test changes. I did not independently reproduce the reported base failures in the 62-file run, management graphics, assets or slice drivers. The short resource sample does not settle the earlier graphics memory failure or prove long-session stability. I did not run the full tutorial, alternate themes, high-density displays, Windows, Unity, Core.Tests, Phase1Save.Tests, selftest.sh or the full 2D gate. I did not measure individual snag or ranked competitor strokes or species-specific leaf edges. The review covers this branch only. All review browser and server sessions ended.

INTEGRATION DECISION: APPROVED
