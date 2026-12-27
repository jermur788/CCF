# Faster opening of the 2.5D woodland, and the stuck "Reading cell detail…" label

- Branch: `feat/perf-2d-cold-load-and-cell-label-20261226`
- Started from: `6e384710b52ad6c2fbfb4bd8a9439b51290304a3`, called "before" below
- Last product code commit: `640301b2c`. Tested commit: `087345849` (it adds only two browser checks). After it come only
  this document and `63800c1e8`, which makes `stand-parity-browser.mjs` close both browsers when one side fails. That check was run
  again on two stands at 1920x1080.
- Builders: Gemini 4 Neon wrote the first three commits and stopped at its usage limit. Claude Opus 5.6 read all of it, corrected
  or removed parts, added tests and ran the checks below.
- The first version, `653f54bff`, was reviewed: NEEDS CHANGES. This is the version after the one repair round (see "Repair round").
- Status: built and tested on Fedora with Chromium. Waiting for the re-check. Not pushed or merged. Not tested on Windows, in Edge
  or with Unity.

## What the player notices

The woodland appears about half a second sooner: after 2.3 seconds instead of 2.9 with two racks, and 2.9 instead of 3.5 with
five. The picture is the same. The longest freeze, when clicks and keys get no answer, is 0.4 seconds instead of 1.4 with two
racks, and 0.7 instead of 1.8 with five.

If an Inspect Cell reading is refused and the page then cannot refresh the woodland, the panel no longer stays on "Reading cell
detail…". It clears at once, keeps the reason for the refusal, says that the woodland could not be refreshed, and offers Re-read.

## Before and after

Fedora PC, Intel UHD 630, 1920x1080, measured on the tested commit. Seven runs of each version per stand, taken in turn, each with a
new server and an empty browser profile. No other heavy job was running; the load average fell from 8.4 at the start to about 3.
Milliseconds, median / worst.

| Two racks | Before | After |
|---|---|---|
| Page and scripts, until the stand starts preparing | 842 / 944 | 921 / 1072 |
| Stand data (part of the row above) | 51 / 63 | 125 / 134 |
| Models and pictures read, counted from the start | 1253 / 1348 | 1149 / 1297 |
| Materials, shapes and scene, until the first draw | 1060 / 1089 | 627 / 642 |
| First draw, until the graphics chip has finished | 327 / 330 | 316 / 321 |
| **Page opened to woodland shown** | **2859 / 2960** | **2308 / 2480** |
| **Longest freeze** | **1363 / 1395** | **444 / 453** |

| Five racks | Before | After |
|---|---|---|
| Page and scripts, until the stand starts preparing | 977 / 1441 | 1096 / 1254 |
| Stand data (part of the row above) | 191 / 205 | 264 / 291 |
| Models and pictures read, counted from the start | 1424 / 1896 | 1201 / 1356 |
| Materials, shapes and scene, until the first draw | 1356 / 1358 | 996 / 1008 |
| First draw, until the graphics chip has finished | 522 / 565 | 520 / 557 |
| **Page opened to woodland shown** | **3519 / 4038** | **2921 / 3102** |
| **Longest freeze** | **1835 / 1874** | **686 / 737** |

- The steps overlap, so they do not add up to the total. The first two rows are slower now because the models are read at the same time.
- Model files read before the woodland shows: 47 MB instead of 65 with two racks, 56 instead of 74 with five.
- Ten runs per stand of the first version gave the same picture (2268 and 2911 ms). One of its five-rack runs took 3.9 seconds, with a
  1-second stall while the page was starting. It was the only such stall in 88 timed runs then, and none came in these 14. The cause
  was not found.
- "Woodland shown" is the moment the cover over the stand is removed, in both versions. `cold-bench.mjs` reads every moment from the
  browser and changes no product code.
- Page scripts are in the server's DLL. SHA-256 of the two that were timed: before `b64ff250...`, after `e8f7fb83...`. The second also
  served every browser check below.

## Repair round

| Finding | Seen on `653f54bff` before any change | Now |
|---|---|---|
| 1. Blocking: with Light Guide on while the 19 MB stand-in Sitka file was being read, every living Sitka disappeared, and stayed away after the file arrived | Reproduced in Chromium at 1920x1080; the version before is fine. In a new table of actions and model files, 31 of 75 rows failed | The normal Sitka models are always used once they are ready (`livingDrawSource` in `geometry.js`), so a stand-in file that is still on its way can no longer hide them |
| 2. Blocking: the opening test passed when the replacement woodland was never drawn | Reproduced: with the reviewer's fault put in, all 14 assertions passed | The test records every draw and wants a whole one before the cover comes off. 27 assertions. It fails with that fault |
| 3. Note: a browser without WebGL2 still downloads 49.3 MB of models | Tried asking for WebGL2 first: it added about 64 ms to the two-rack opening in both comparisons and nothing clear on five racks | **Left as it is.** The message such a player gets is the same as before; only the wasted download is new |

Looking for faults of the same kind led to two more changes in `adapter.js`:

- **The camera** (`fitCamera`), a new fault. Choosing a rack or resetting the view during the second pause of the opening did nothing at
  first, and the view jumped at some later change. It now takes effect before the woodland is shown.
- **Scene rebuilds** (`structuralSceneKey`), made narrower. The first version also ignored arriving broadleaf forms, deadwood and young trees
  that it judged unused. Now only the two files read in idle time (Scots pine and the stand-in Sitka) are ignored, while the stand does
  not need them. Everything else rebuilds the scene as it did before.

**Every model file, every action.** `view25d-packs-table.test.mjs` runs the real scene builder. It takes each model file while it is on its way,
after it failed and after it recovered, with files the stand needs, files it reads in idle time and files a later woodland needs. That
makes 75 rows. In each it does 19 steps: overlays, lens, Crop, Habitat and Fell marks, selection, Inspect Cell, one rack, next year, felling,
a death and a fallen tree, planting, another woodland and back. No tree, ground or mark that the finished stand has may be missing from a draw the player can see. Two exceptions work as before: Scots pine is missing after its file
failed, and deadwood or young trees may follow a moment later when a stand first needs their file.
The version before passes 70 of the rows. The other 5 wait for an idle read that it does not do. Its scenes and the new ones are the same in all but 4 to 7 of 1068 compared steps, in runs
that were repeated twice per version. Two of those steps differ every time, but only under the loading cover. The others also change between
two runs of the same version.

**Faults put back.** Each was put into a copy of the tested commit. Eleven of thirteen in the 2.5D code make a test fail, including both of the
reviewer's. The other two each remove one of two repeated "is this view still open?" checks after a pause; the later check does the same job,
so nothing changes. For the label, the old code and the new code without its early repaint both fail `cell-refusal-recovery.test.mjs`.

## Final camera repair (2026-12-27)

Built on `ca5f9be50`. Code and tests: `197e35632`, which is also the commit every check below ran on. Builder: Claude Opus 5.6.

**Fault.** If Scenario 2 arrived during the second pause of the opening, `prepareView` used up its request to be fitted on the woodland
already built. The new woodland was built straight afterwards and kept the old framing until Reset View.

**Change**, in `adapter.js` only. A fit, rack or zoom chosen during a pause is now applied in `render`, after the newest woodland is
built and before it is drawn. The framing comes from the rack outlines and the ground, not from tree models, so it is already
right while the new woodland's models are being read under the cover. A fit does not draw by itself; the one draw that follows
shows it. An ordinary rebuild without a fit leaves the camera alone.

| Scenario 2 reply delivered in the second pause, Chromium, 1920x1080 | Visible height | Centre |
|---|---|---|
| Before (`ca5f9be50`), first view | 69.4 m | [20, 0, -20] |
| After, first view | 123.8 m | [30, 3.47, -40] |
| Reset View, and a page opened on Scenario 2 | 123.8 m | [30, 3.47, -40] |

The check also passes at 1280x720 after the repair. The fault was not reproduced at that size.

**Tests.** `view25d-opening.test.mjs` (now 37 assertions) sends a larger woodland with a fit after every shader request of the opening, with its
models loaded and not loaded, alone and with a zoom before, a zoom after or a rack after. On `ca5f9be50` both model cases fail
(56.4 m instead of 123.8 m). `new-woodland-camera-browser.mjs` is the table above; it fails on `ca5f9be50` with 69.4 m.

**Loading and drawing.** Not changed: 3 shader requests and one draw before the cover comes off, before and after, with and without a fit in the
pause. The timing runs were therefore not repeated.

**Checks.** Release build of the solution and the page server: 0 warnings, 0 errors. Module graph: PASS, 55 modules. Node: 57 of 57
`*.test.mjs` files pass. Chromium at 1280x720 and 1920x1080, all pass: the new camera check, `idle-models-browser.mjs` (all five cases, in
two parts), `late-species-browser.mjs` and `browser-acceptance.mjs`.

Not tested: Windows, Edge, Unity, and how often the fault happened in normal play. The browser check starts Scenario 2 through the
page's own function, not with a click on the menu.

## What changed

All paths are under `Tools/MultiRackSitkaP1Lab/src/Ui/multi/`.

| Change | Where |
|---|---|
| The models every woodland needs are requested when the page starts, not after the stand data has arrived. The rest of the opening stand's models are requested while WebGL is being set up. | `main.js`, `map/view25d/adapter.js` (`prefetchBasePacks`, `readAhead`) |
| The 19 MB stand-in Sitka models are read before the first draw only if the normal Sitka models fail. They still load in idle time afterwards, as before. | `map/view25d/geometry.js` (`standPacks`) |
| Shaders are requested only for things that will be drawn (20 programs, not 22), and the slowest ones first, so the graphics driver works while the page builds the stand. | `adapter.js` (`compileVisible`, `precompileHedges`) |
| Two short pauses in the first build let clicks and painting through. If the stand changes during a pause, the new one is shown. | `adapter.js` (`prepareView`) |
| Scots pine and the stand-in Sitka models no longer rebuild a stand that does not use them when they arrive in idle time. | `adapter.js` (`structuralSceneKey`) |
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

All of these were run again on the tested commit `087345849`, from `Tools/MultiRackSitkaP1Lab`. Real Intel graphics in every browser run.

| Check | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 55 modules |
| Every `tests/**/*.test.mjs` | 57 of 57 files pass (54 before, 3 new) |
| Older node checks, `tests/view25d-*/test-*.mjs` | 29 of 44 pass. The other 15 fail in the same place on the version before |
| `compare-geometry.mjs`, before against after | 31 of 31 comparisons identical, 95 MB |
| `idle-models-browser.mjs`, both sizes: the reviewer's Light Guide case, then 19 pictures through marks, overlays, lenses, racks, felling and the next year, with the idle files arriving, held back and failing | PASS. All pictures the same, and the same as the version before. On `653f54bff` it fails |
| `stand-parity-browser.mjs`, both sizes, against the version before: Sitka stands that start at 10, 20, 40 and 60 years, and five mixed stands. Each as made, after felling and planting, ten years later (dead trees, logs, young trees), and as a save loaded over a Sitka stand | All 232 pictures of the woodland identical |
| `cell-replies-browser.mjs`, both sizes: Inspect Cell with five racks, one of five shown, and two racks | 24 and 24 replies pass (see below) |
| `reopen-memory-browser.mjs`: 2.5D view opened and closed 30 times, half of them while still opening | No growth beyond the version before: heap 16.2 to 18.7 MB (before: 16.3 to 18.8), one WebGL context left |
| `browser-acceptance.mjs`, 1920x1080 and 1280x720 | PASS, 0 console, page or CSP errors |
| `late-replies.mjs`, all groups | 538 pass, 0 fail |
| `stuck-label-browser.mjs`, both sizes | PASS. On the version before it fails, still showing "Reading cell detail…" |
| `cell-refusal-recovery.test.mjs` | PASS. Fails on the version before |
| `late-species-browser.mjs`, both sizes: normal, slow, failed, and failed Sitka models | PASS |
| Scenario 1: final behaviour; save continuity; Continue | 56 and 56; 87 and 87; 102 pass |
| Scenario 1: acts; browser; rings; few trees | 69 and 69; 66; 21; 65 and 65 pass |
| Scenario 2 smoke; Extend compare (guided, free, many) | 26; 20, 32, 15 pass |
| Terrain contours; inspector portraits (two checks); walk flow A | 80 and 80; 11 and 11, 100 and 100; 2 and 2 pass |
| Wave 4 follow-up | PASS at 1280x720, after a correction to the test (see below) |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | unchanged, `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

- **Same picture.** `picture-states.mjs` took 188 whole-page pictures of each version: two racks, five racks, Scenario 2 (mixed
  species) and a pine and Sitka stand, at both sizes. 170 are identical. The other 18, all at 1280x720, differ in 1 to 11 pixels by one
  brightness step out of 255, on smoothed edges in the side panel. A second set of the version before differs from its own first set
  in the same way, in 13 of 94. The woodland itself is identical in all 188.
- **Inspect Cell replies.** Normal, refused, over budget, locked, blocked by the guard, offline and overtaken replies all end with the right message
  and no "Reading cell detail…", and keyboard focus goes where it did before. Of the 24 replies, 20 end exactly as before. The other 4 are the fault that was
  fixed: with five racks, a refusal followed by a re-read that fails.
- **The turntable** ("Inspect in the stand") is switched off in the shipped page. With the switch turned on for the test in both versions, its pictures are
  identical on the two Scenario 2 stands.
- **The first frame is the finished woodland.** On the two-rack Sitka stand the first frame drawn is pixel-identical to one drawn after
  the idle reading, at both sizes, and that reading causes no extra draw.
- **Species that appear later.** Scots pine, oak and beech were brought into an open Sitka stand by starting Scenario 2. With slow files the
  stand stays covered until every tree can be drawn. After failed reads the page recovers by itself. The final picture is identical
  to the normal one each time.
- **Shaders and pictures.** All 20 shader programs are different and used, and no picture is sent to the graphics chip twice.
- The three bullets on the first frame, late species pictures and shader programs were measured on the first version. The late-species check itself was
  run again; the first-frame and shader counts were not.
- The Scenario 1 Continue check needs over 4 minutes per size, so each size was run by itself from a temporary copy, with no check left out.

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
`stuck-label-browser.mjs`, `compare-geometry.mjs`, `cold-bench.mjs`, `seed-stand.mjs`. Added in the repair round: `view25d-packs-table.test.mjs`,
`idle-models-browser.mjs`, `stand-parity-browser.mjs`, `cell-replies-browser.mjs`, `reopen-memory-browser.mjs`, and the shared page and stands
`view25d-host.mjs` and `view25d-frames.mjs`.

## Known limits

- Scots pine has no stand-in model. If its file fails, the pines are missing until a retry succeeds: 2 seconds later, then up to two
  more tries. The page worked the same way before.
- When the Sitka models fail during the opening and arrive on a retry, a few pixels differ from a normal opening (7 at 1920x1080,
  4 at 1280x720, by up to 14 of 255 steps), because the trees are drawn in another order. The page did exactly the same before.
- A browser without WebGL2 downloads 49.3 MB of models it cannot use, then shows the same message as before (see "Repair round").
- Slow and failed files during planting, a death and a new year were tested on the real scene builder in Node, not in a browser. A loaded save was
  tested in a browser with normal files only.
- Most of the time that remains is the graphics driver compiling shaders, about 0.2 seconds of sending pictures to the graphics
  chip, and the 0.22 second fade.
- Times are from one computer. Nobody has measured a Windows computer or a second visit with a filled browser cache.
