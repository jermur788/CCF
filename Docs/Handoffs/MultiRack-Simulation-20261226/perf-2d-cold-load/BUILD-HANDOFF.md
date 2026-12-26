# Faster opening of the 2.5D woodland, and the stuck "Reading cell detail…" label

- Branch: `feat/perf-2d-cold-load-and-cell-label-20261226`
- Started from: `6e384710b52ad6c2fbfb4bd8a9439b51290304a3`, called "before" below
- Last product code commit: `36dc926f2`. Tested commit: `50d979f52` (only tests changed after the product
  commit). Only this document comes after it.
- Builders: Gemini 4 Neon wrote the first three commits and stopped at its usage limit. Claude Opus 5.6 read all of it, corrected
  or removed parts, added tests and ran the checks below.
- Status: built and tested on Fedora with Chromium. Waiting for independent review. Not pushed or merged. Not tested on Windows,
  in Edge or with Unity.

## What the player notices

The woodland appears about half a second sooner: after 2.3 seconds instead of 2.8 with two racks, and 2.9 instead of 3.6 with
five. The picture is the same. The longest freeze, when clicks and keys get no answer, is 0.4 seconds instead of 1.4 with two
racks, and 0.7 instead of 1.9 with five.

If an Inspect Cell reading is refused and the page then cannot refresh the woodland, the panel no longer stays on "Reading cell
detail…". It clears at once, keeps the reason for the refusal, says that the woodland could not be refreshed, and offers Re-read.

## Before and after

Fedora PC, Intel UHD 630, 1920x1080. Ten runs of each version per stand, taken in turn, each with a new server and an empty browser
profile. Load average 0.3 to 4.2, no other heavy job running. Milliseconds, median / worst.

| Two racks | Before | After |
|---|---|---|
| Page and scripts, until the stand starts preparing | 798 / 974 | 905 / 1026 |
| Stand data (part of the row above) | 58 / 79 | 117 / 146 |
| Models and pictures read, counted from the start | 1208 / 1375 | 1101 / 1248 |
| Materials, shapes and scene, until the first draw | 1058 / 1064 | 628 / 636 |
| First draw, until the graphics chip has finished | 328 / 329 | 318 / 322 |
| **Page opened to woodland shown** | **2816 / 2979** | **2268 / 2416** |
| **Longest freeze** | **1360 / 1371** | **442 / 452** |

| Five racks | Before | After |
|---|---|---|
| Page and scripts, until the stand starts preparing | 969 / 1022 | 1040 / 2064 |
| Stand data (part of the row above) | 183 / 196 | 274 / 315 |
| Models and pictures read, counted from the start | 1413 / 1482 | 1157 / 2192 |
| Materials, shapes and scene, until the first draw | 1356 / 1366 | 996 / 1057 |
| First draw, until the graphics chip has finished | 559 / 565 | 533 / 568 |
| **Page opened to woodland shown** | **3552 / 3597** | **2911 / 3944** |
| **Longest freeze** | **1866 / 1886** | **724 / 1012** |

- The steps overlap, so they do not add up to the total. The first two rows are slower now because the models are read at the same time.
- Model files read before the woodland shows: 47 MB instead of 65 with two racks, 56 instead of 74 with five.
- One five-rack run after the change took 3.9 seconds, with a 1-second stall while the page was starting. It was the only such stall
  in 88 timed runs of builds with the faster opening. The cause was not found.
- "Woodland shown" is the moment the cover over the stand is removed, in both versions. `cold-bench.mjs` reads every moment from the
  browser and changes no product code. The older `bench-25d.mjs --cold-load`, once per version on five racks, agrees: 3420 ms before
  and 2840 after.
- Page scripts are in the server's DLL. SHA-256 of the two that were timed: before `b64ff250...`, after `e7c29de6...`. The second was
  built at `d2c80f9ab` and also served the browser checks. Only tests changed after that, so the page scripts are the same.

## What changed

All paths are under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`.

| Change | Where |
|---|---|
| The models every woodland needs are requested when the page starts, not after the stand data has arrived. The rest of the opening stand's models are requested while WebGL is being set up. | `main.js`, `map/view25d/adapter.js` (`prefetchBasePacks`, `readAhead`) |
| The 19 MB stand-in Sitka models are read before the first draw only if the normal Sitka models fail. They still load in idle time afterwards, as before. | `map/view25d/geometry.js` (`standPacks`) |
| Shaders are requested only for things that will be drawn (20 programs, not 22), and the slowest ones first, so the graphics driver works while the page builds the stand. | `adapter.js` (`compileVisible`, `precompileHedges`) |
| Two short pauses in the first build let clicks and painting through. If the stand changes during a pause, the new one is shown. | `adapter.js` (`prepareView`) |
| Models arriving in idle time no longer rebuild a stand that does not use them. | `adapter.js` (`structuralSceneKey`) |
| Model numbers are unpacked by one plain loop, fallback tree shapes are made only when a stand needs them, and the Sitka stem fit skips points it cannot move. All results are the same to the last bit. | `packs.js` (`dequantise`), `geometry.js`, `paths-road.js` |
| The Inspect Cell label | `modes/interactive.js` (`inspectCellAtPoint`) |

## Faults found in the first three commits, and what was done

| Fault | Now |
|---|---|
| A stand that changed during one of the pauses was ignored: the page showed the old stand, or the new one without its pines | Fixed, with a test that fails on `23a2db436` |
| After the Sitka models failed once, they were never asked for again | Fixed: the retries go on, with the stand-in models drawn meanwhile |
| The new unpacking, stem fit and countryside code gave slightly different numbers, although described as identical | The first two are exact again. The 200-line countryside rewrite saved about 50 ms on five racks and nothing on two, so the original is back |
| Shader fault reports were switched off to save time | On again. This costs about 40 to 50 ms per opening |
| Loading nine panels only on first use (not committed) saved nothing measurable in six runs, and added retry code to every panel | Left out. No panel is loaded late |
| Its browser check for late species watched a wrong address, so its slow and failed cases tested nothing | Replaced by `late-species-browser.mjs` |
| One required test and six other node checks broke because of the pauses | They now wait for the first draw (see below) |

## Checks

Run from `Tools/MultiRackSitkaP1Lab`. Real Intel graphics in every browser run.

| Check | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 55 modules |
| Every `tests/**/*.test.mjs` | 56 of 56 files pass (54 before, 2 new) |
| Older node checks, `tests/view25d-*/test-*.mjs` | 29 of 44 pass. The other 15 fail in the same place on the version before |
| `compare-geometry.mjs`, before against after | 31 of 31 comparisons identical, 95 MB |
| `browser-acceptance.mjs`, 1920x1080 and 1280x720 | PASS, 0 console, page or CSP errors |
| `late-replies.mjs`, all groups | 538 pass, 0 fail |
| `stuck-label-browser.mjs`, both sizes | PASS. On the version before it fails, still showing "Reading cell detail…" |
| `cell-refusal-recovery.test.mjs` | PASS. Fails on the version before |
| `late-species-browser.mjs`, both sizes: normal, slow, failed, and failed Sitka models | PASS |
| Scenario 1: final behaviour; save continuity; Continue | 56 and 56; 87 and 87; 102 pass |
| Scenario 1: acts; browser; rings; few trees | 69 and 69; 66; 21; 65 and 65 pass |
| Scenario 2 smoke; Extend compare (guided, free, many) | 26; 20, 32, 15 pass |
| Terrain contours; inspector portraits (two checks); walk flow A | 80 and 80; 11 and 11, 100 and 100; 2 and 2 pass |
| Wave 4 follow-up | 10 of 10 steps in all 7 runs (1280x720 six times, 1920x1080 once), after a correction to the test (see below) |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | unchanged, `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

- **Same picture.** `picture-states.mjs` took 188 whole-page pictures of each version: two racks, five racks, Scenario 2 (mixed
  species) and a pine and Sitka stand, at both sizes. 177 are identical. The other 11, all at 1280x720, differ in 2 or 10 pixels by one
  brightness step out of 255, on smoothed edges in the side panel. Two sets of the version before differ from each other in the same
  way. The woodland itself is identical in all 188.
- **The first frame is the finished woodland.** On the two-rack Sitka stand the first frame drawn is pixel-identical to one drawn after
  the idle reading, at both sizes, and that reading causes no extra draw.
- **Species that appear later.** Scots pine, oak and beech were brought into an open Sitka stand by starting Scenario 2. With slow files the
  stand stays covered until every tree can be drawn. After failed reads the page recovers by itself. The final picture is identical
  to the normal one each time.
- **Shaders and pictures.** All 20 shader programs are different and used, and no picture is sent to the graphics chip twice.
- Checks were repeated after a later commit only where that commit changed them. The product code was the same throughout.
- The Scenario 1 Continue check needs over 4 minutes per size, so both sizes were run side by side from a temporary copy, with no check left out.

## Tests changed

The assertions are the same in all of them.

- `tests/inspect-stand-clarity/inspect-stand-clarity.test.mjs`, `tests/view25d-hedgerows/test-hedgerow-hawthorn-oak-beech.mjs`,
  `tests/view25d-slice/test-hedgerow-foundation.mjs`, `test-instand-inspection.mjs`, `test-surround-disposal.mjs` and
  `test-camera-controls.mjs`: they expected the first draw within one turn of the event loop. They now wait for it, for up to 5 seconds (`firstDraw` in
  `tests/shared/woodland-packs.mjs`).
- `tests/view25d-slice/test-tree-readiness-no-flash.mjs`: its check of the source text names the new line that reveals the stand
  after drawing.
- `tests/wave4-followup/drive-wave4-followup.mjs`, one line: it took the first logged request as the first Work Plan edit. Tree
  models now load a little later, and one was sometimes logged first, so the test failed in 5 of 8 runs (0 of 7 before the change).
  In four runs that recorded the page's state, the page had the right readings each time. The test now takes the first API request.
- `tests/shared/chromium-boot.mjs`: a test may name the build it starts.
- `tests/perf-p1p2-20261226/bench-25d.mjs`: measures the same moments in old and new code, reports an error when it cannot find
  one, and records which build it ran.

New, in `tests/perf-2d-cold-load-20261226/`: `view25d-opening.test.mjs`, `cell-refusal-recovery.test.mjs`, `late-species-browser.mjs`,
`stuck-label-browser.mjs`, `compare-geometry.mjs`, `cold-bench.mjs`, `seed-stand.mjs`.

## Known limits

- Scots pine has no stand-in model. If its file fails, the pines are missing until a retry succeeds: 2 seconds later, then up to two
  more tries. The page worked the same way before.
- When the Sitka models fail during the opening and arrive on a retry, a few pixels differ from a normal opening (7 at 1920x1080,
  4 at 1280x720, by up to 14 of 255 steps), because the trees are drawn in another order. The page did exactly the same before.
- Late species were tested by opening another woodland. Planting, regeneration and a loaded save use the same route but were not
  given slow or failed files.
- Most of the time that remains is the graphics driver compiling shaders, about 0.2 seconds of sending pictures to the graphics
  chip, and the 0.22 second fade.
- Times are from one computer. Nobody has measured a Windows computer or a second visit with a filled browser cache.
