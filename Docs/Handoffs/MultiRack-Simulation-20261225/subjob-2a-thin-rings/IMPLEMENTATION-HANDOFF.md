# Sub-Job 2A: thin, crown-matched ground rings

- Branch: `feat/multi-2d-thin-ground-rings-20261225`, from `571b563978d54e5b7c66121cc4d1044c13826606`
- Tested code commit: `77e9229ca62ecc9f992d679e363cbe7c562c2c46` (later commits change documents only)
- Status: ready for independent review. Not pushed or merged. Not checked in Unity or on Windows.

## What changed, in plain English

- Every ring in the Overhead and 2.5D views is now one clean line, 2 screen pixels thick. It stays 2 pixels on a sapling, on a veteran and at any zoom.
- A ring is exactly as big as the crown it goes round. It uses the crown radius the engine sends. The old rings ranged from 16% smaller to 84% bigger than the crown, and small crowns got a ring sized for a crown of about 1 m.
- If a tree has several marks, the first ring sits on the crown edge and each further ring sits 4 pixels inside it. No ring is drawn bigger than the crown.
- The wide soft gold band round Crop Trees is gone. A Crop Tree now has a thin double gold ring.
- The "Check my marks" ring used to be a small 30 px circle that pulsed. It is now a steady thin ring just outside the crown.
- Clicking works as before: rings never block a click on the tree beneath.
- The Map Key symbols for Habitat Tree and the two candidates now show a thin ring at the crown edge.

Rings still float 0.5 m above the crown top, as the owner accepted earlier. In the 2.5D view they therefore sit over the treetop, not on the ground.

## Ring by ring

"Crown" means the engine crown radius of that tree. Every ring drawn in the 3D scene is 2 px thick.

| Mark | Stands for | Size before | Size now | How to tell it apart |
|---|---|---|---|---|
| Retained Crop Tree | this tree's crown | 1.02 x crown, plus a band to about 1.37 x | crown | gold, double line; full strength when selected, 0.85 otherwise |
| Retained Habitat Tree | this tree's crown | 1.08 x | crown | dark green, solid |
| Crop candidate | this tree's crown | 1.48 x | crown | amber, solid |
| Habitat candidate | this tree's crown | 1.63 x | crown | light green, solid |
| Pending Fell / Prune | this tree's crown | 1.12 x / 1.26 x | crown | pale amber, dashed, with label |
| Approved Fell / Prune | this tree's crown | 1.12 x / 1.26 x | crown | pale blue, solid, with label |
| Draft Fell | this tree's crown | 1.18 x | crown | orange, dashed |
| Ranked competitor | this tree's crown | 0.89 x | crown | rank colour, short dashes, number badge |
| Extend: proposed Crop / Habitat | this tree's crown | 1.84 x | crown | gold / green, dashed |
| Extend: proposed felling | this tree's crown | 0.84 x | crown | orange, solid |
| Extraction rack preview trees | this tree's crown | 0.84 x | crown | orange, solid (same as proposed felling) |
| Standing snag marker | spread of the drawn snag | 0.71 x its engine crown radius | the drawn snag's own spread | bone white, dashed |
| Selection corners | the selected tree | 1.33 x | crown; stump or fallen tree 0.75 m | white corners |
| "Check my marks", tutorial example | the tree being pointed at | fixed 30 px / 27 px circle | 4 px outside the crown | HTML ring with a label |
| Spot Clear preview | real 0.564 m circle (1 square metre) | 0.564 m, thick band | same radius, thin line | blue, short dashes |
| Spot Clear orders, Plant preview | real 0.564 m circle | 0.564 m, thick band | same radius, thin line | blue, amber or pale blue |

"Before" sizes are for crowns over about 1 m radius.

### Left alone on purpose

- Spot Clear and planting radius (0.564 m), and the rim of a cleared patch: real measurements.
- Stand Inspection floor rings: already 1 px lines on the engine radius.
- The 0.75 m frame round a selected sapling: saplings have no crown radius.
- Expired-shelter cross: not a ring.
- Map Key symbols that live in `multi.html`: outside this job's files.
- Survey map and minimap symbols: not stand-view rings.

## Checks

All run on `77e9229ca62ecc9f992d679e363cbe7c562c2c46`, with .NET SDK 8.0.133 and Node 22.

| Check | Result | Same check on the base |
|---|---|---|
| Release build of `SitkaP1.Ui.csproj` | 0 warnings, 0 errors | 0 / 0 |
| `module-graph.mjs` | PASS: 55 modules, acyclic, 1 module script tag | PASS |
| New unit test `thin-rings.test.mjs` | 17 of 17 pass | 0 of 17 pass |
| New Chromium driver, 1920x1080 | 115 passed, 0 failed | 12 passed, 103 failed |
| New Chromium driver, 1280x720 | 115 passed, 0 failed | 14 passed, 101 failed |
| Existing related unit files (62) | 50 pass, 12 fail | 50 pass, the same 12 fail |
| `drive-mg.mjs`, 1920x1080 | 46 passed, 1 failed (MGC-07) | 46 passed, 1 failed (MGC-07) |
| `drive-mg.mjs`, 1280x720 | 45 passed, 1 failed (MGC-07) | 45 passed, 1 failed (MGC-07) |
| `drive-view25d-assets.mjs`, 1920x1080 | fails V04 and V05 only | fails V04 and V05 only |

What the Chromium driver measures, in both views and at two zooms:

- Line thickness 1.95 to 2.25 px across all rings. On the base it ran up to 32 px.
- Distance from the engine crown radius -0.12 to +0.23 px. On the base it was up to 95 px.
- Trunk diameters of 10 to 90 cm on equal crowns give equal rings.
- The picture is pixel-identical over 2 seconds, and nothing on the map is animated.
- A click through a ring picks the same tree as without it.
- 0 console errors, page errors, failed requests or content-policy refusals.

One `drive-mg.mjs` run at 1920x1080 timed out waiting for the Soil Moisture switch while three drivers shared the machine. Run alone on the same commit it gave the result in the table.

### The 12 unit files that already fail on the base

`view25d-assets/test-asset-geometry`, `view25d-tidy/test-overlay-seam`, and in `view25d-slice`: `test-beech-pass5`, `test-camera-controls`, `test-oak-pass5`, `test-oak-sitka-joints`, `test-realistic-trees`, `test-scots-pine-adapter-readiness`, `test-scots-pine-assets`, `test-scots-pine-picking`, `test-sitka-pass7`, `test-species-geometry`.

They stop on older art, asset or overlay-list assertions. `test-overlay-seam` and `test-species-geometry` contain ring checks after that point, so both were also run with failures collected instead of stopping: base and new code miss exactly the same assertions, none about rings.

### Existing tests changed, and why

| Test | Change |
|---|---|
| `test-mg-units.mjs` | ring radius is the crown radius, not 1.02 x with a 1.05 m minimum; no wide Crop band; the click ray goes through the ring line |
| `test-extend-preview-rings.mjs` | proposal rings equal the crown, not wider than the Crop band |
| `wave2-stand-inspection.test.mjs` (R1) | candidate ring is a line, not a 0.9 to 1.0 band |
| `turntable.test.mjs` | same |
| `demo1-builder.test.mjs` (W02) | Map Key Habitat ring stroke 0.2, was 0.28 |
| `test-overlay-seam.mjs`, `test-species-geometry.mjs` | new radius and count names |
| `panels.test.mjs`, `test-instand-inspection.mjs` | renamed anchor field; removed old mesh name |
| `drive-mg.mjs`, `drive-view25d-slice.mjs`, `drive-view25d-assets.mjs` | crown radius, ring counts, Crop ring strength 0.85 (was 0.46), sample points on the thin lines |

## Screenshots (before on the left, after on the right)

- All marks, Overhead: [1920x1080](screenshots/before-after-all-marks-overhead-1920x1080.jpg), [1280x720](screenshots/before-after-all-marks-overhead-1280x720.jpg)
- All marks, 2.5D: [1920x1080](screenshots/before-after-all-marks-angled-1920x1080.jpg), [1280x720](screenshots/before-after-all-marks-angled-1280x720.jpg)
- Crop candidates in a real woodland, Overhead: [1920x1080](screenshots/before-after-woodland-overhead-1920x1080.jpg), [1280x720](screenshots/before-after-woodland-overhead-1280x720.jpg)
- Crop candidates in a real woodland, 2.5D: [1920x1080](screenshots/before-after-woodland-angled-1920x1080.jpg), [1280x720](screenshots/before-after-woodland-angled-1280x720.jpg)

The "all marks" pictures come from a test stand of eight trees, not from a saved game.

My view as a player: crowns and stems are clear and rings plainly belong to one tree. Two weaker points:

- Light green habitat rings on green leaves in the 2.5D view are harder to spot than before.
- Many crowns still look a little smaller than their ring. The tree models are scaled so that their longest branches reach the engine crown radius, which is where the ring is. The typical leaf edge sits further in: at 82 to 91% of that radius on the Sitka models and 60 to 87% on the oak models (measured from the model shapes; beech was not measured). The ring follows the engine number, as the task asked. If the owner wants rings to touch the leaves instead, that is a separate decision, because the ring would then no longer show the engine crown radius.

## Not tested

- Unity, Windows, touch screens and high-density (2x) displays.
- A person playing with it: the owner should confirm 2 px is the thickness they want (`RING_STROKE_PX` in `geometry.js`).
- Ranked-competitor and snag rings were not measured pixel by pixel. They use the same line drawing; competitor rings appear in the screenshots.
- `drive-view25d-slice.mjs` stops at the start menu on the base and on this branch, so its edited lines have not been run.
- Skipped as instructed: Core.Tests, Phase1Save.Tests, selftest.sh, the full 2d-gate.sh.
