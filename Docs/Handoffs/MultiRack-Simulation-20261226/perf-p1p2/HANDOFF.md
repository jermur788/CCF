# 2D speed work P1/P2: smaller replies and lighter redraws

- Branch: `feat/multi-2d-perf-payloads-redraws-20261226`
- Base: `837a67863c6f4f61640952eb6cd8648adc689874`
- Tested code commit: `f4e00d35954b3b3eab7a3b76e2c391ebecb7d06b` (only this document comes after it).
  The checks ran before the commit author name was corrected; the files in this commit are identical to the ones tested.
- Builders: Gemini 4 Neon built most of it and stopped at its usage limit. Claude Opus 5.6 reviewed it, fixed the defects
  listed below and ran every check in this document.
- Status: ready for independent review. Not pushed or merged. Not tested on Windows, in Edge or with Unity.

## What the player notices

Clicking a tree or marking it responds about 3 to 8 times faster. The picture and the rules are the same.

## Before and after

Fedora PC, Intel UHD 630, 1920x1080, real WebGL. Paired runs in the order base, new, base, new with the same scripts. Load
average (1 min) 0.7 to 1.6. "Settled" is the median of the two runs' medians; "worst" is the slowest settled sample. Server
rows use 5 settled samples per run, click rows use 4.

| Stand | Measure | Before: first / settled / worst | After: first / settled / worst |
|---|---|---|---|
| 2 racks | Click a tree, to paint | 515 / 417 / 613 ms | 151 / 123 / 175 ms |
| 2 racks | Crop mark, to paint | 553 / 332 / 361 ms | 134 / 69 / 157 ms |
| 2 racks | Fell mark, to paint | 574 / 592 / 790 ms | 104 / 79 / 99 ms |
| 2 racks | Click a tree in the other rack | 562 / 487 / 644 ms | 105 / 117 / 177 ms |
| 5 racks | Click a tree, to paint | 1422 / 1476 / 2049 ms | 174 / 269 / 278 ms |
| 5 racks | Crop mark, to paint | 1725 / 1434 / 1459 ms | 264 / 314 / 456 ms |
| 5 racks | Fell mark, to paint | 1442 / 1442 / 1691 ms | 167 / 214 / 242 ms |
| 5 racks | Click a tree in another loaded rack | 2746 / 1818 / 3344 ms | 294 / 279 / 428 ms |
| 8 racks | Click a tree, to paint | 2742 / 3153 / 5726 ms | 179 / 528 / 561 ms |
| 8 racks | Crop mark, to paint | 4617 / 3492 / 4042 ms | 717 / 576 / 991 ms |
| 8 racks | Fell mark, to paint | 4150 / 3458 / 4411 ms | 468 / 476 / 970 ms |
| 8 racks | Click a tree in another loaded rack | 3414 / 3927 / 6876 ms | 564 / 543 / 545 ms |

| Stand | Server request | Before: first / settled / worst, size | After: first / settled / worst, size |
|---|---|---|---|
| 2 racks | Read racks (`stand?lanes=`) | 44 / 10 / 16 ms, 196 KB | 40 / 6 / 11 ms, 196 KB |
| 2 racks | Select a tree | 13 / 13 / 20 ms, 356 KB | 2 / 1 / 1 ms, 4 KB |
| 2 racks | Crop mark | 54 / 14 / 17 ms, 353 KB | 17 / 5 / 12 ms, 3 KB |
| 5 racks | Read racks | 315 / 241 / 288 ms, 127 KB | 38 / 23 / 33 ms, 127 KB |
| 5 racks | Select a tree | 45 / 47 / 51 ms, 1712 KB | 4 / 1 / 1 ms, 4 KB |
| 5 racks | Crop mark | 43 / 42 / 50 ms, 1708 KB | **91 / 91 / 110 ms**, 5 KB |
| 8 racks | Read racks | 230 / 189 / 216 ms, 166 KB | 23 / 17 / 28 ms, 166 KB |
| 8 racks | Select a tree | 252 / 255 / 263 ms, 2649 KB | 4 / 1 / 1 ms, 5 KB |
| 8 racks | Crop mark | 251 / 254 / 270 ms, 2645 KB | 93 / 92 / 138 ms, 9 KB |

| Per click, all three stands (medians) | Before | After |
|---|---|---|
| Full 3D scene rebuilds | 2 (Fell 3, other rack 3 to 4) | 0 |
| Shadow redraws | 2 (Fell 3, other rack 2 to 3) | 0 |
| `renderAll` | 5 (Fell 7, other rack 5 to 6) | 1 |
| Hidden panels rebuilt | 20 to 81 ms | 0 ms |
| Mini-map | 23 to 249 ms | 3 to 29 ms |
| Selection picks / pointer picks on a tree click | 1 / 5 | 1 / 2 (one for the pointer move, one to rename the tree under a still pointer) |

Outliers in the new build: one other-rack click on 5 racks ran `renderAll` twice, most likely because its reply took longer than 60 ms. Three
Crop marks (one on 2 racks, two on 8 racks) happened as the pine textures finished loading, which rebuilds the scene once (see
Known limits).

Compaction attempts for `stand?lanes=` are now 1, shown in the `X-Multi-Lane-Compaction-Attempts` header. BASE does not report a number.

Stands: 2 racks = Forest Maker 40x40 m, 1800 stems/ha, age 25, all Sitka, seed 20261130. 5 racks = preset
`fm-064-sitka-edge-broadleaves-v1`. 8 racks = Forest Maker 120x120 m, 2000 stems/ha, age 20, Sitka with edge broadleaves, seed 8000101.

### What did not improve

- **5 racks, one mark request: 42 ms before, 91 ms after.** The single request now also brings the new candidate lists and the
  review preview, which the screen used to fetch separately. All the extra time is the Core tree assessment, unchanged code
  that .NET speeds up after repeated use. Over 60 marks it settled near 50 ms, while all server work for one mark fell from
  about 280 ms (five requests) to about 50 ms (one request).
- The size of the rack read is the same on purpose: it must hold the same data.
- Opening a woodland is not faster. That was measured only.

## What changed

- **Rack read** (`MultiApi.Stand.CompactWriter.cs`, `MultiLaneTableCompaction.cs`): writes the small form once instead of
  building a large one and shrinking it.
- **Short replies** (`MultiApi.Delta.cs`, `api.js`): the screen asks for `replyMode: "delta"` when selecting or marking. Every
  other caller, every refusal and every full read keeps the full reply. The screen merges a short reply only onto the exact
  session and revision it was made from; otherwise it reads the full stand.
- **Assessment kept per revision** (`MultiSessionHost.cs`): cleared on refusals and loads. Core gives each load a new session
  id, so an old entry cannot match.
- **3D view** (`view25d/geometry.js`, `adapter.js`): rings, halos, badges and tree shading are updated in place.
- **Panels and mini-map** (`main.js`, `minimap.js`, `tutorial/runner.js`): a hidden panel is marked out of date and drawn when
  it opens. The mini-map is redrawn only when its racks, stems or focus change; it shows no marks and no selected tree.
- **One draw per click** (`main.js`, `fell-draft.js`): the picked tree's card is drawn at once. The rest waits up to 60 ms for
  the competitor reply so both are drawn together.

A Crop or Habitat mark on **oak or beech** still does one full rebuild and one shadow redraw (BASE does two of each). The mark
changes the shape of the tree that casts the shadow.

## Defects found in review and fixed

1. Fell on the selected tree cleared its competitor list: the reply's empty "if felled" total was rejected.
2. Moisture colours stayed on the ground after changing to a lens that hides them.
3. The mini-map compared only counts, so it could miss a change that kept the same number of stems.
4. Picking a tree from a list, search or Tab could briefly leave the previous tree's card under the new focus.
5. The first pick with nothing selected lost focus on the heading; a slow reply scrolled the panel back to the top.
6. A tree clicked in another rack was selected only after that rack had been read.
7. The name under a still pointer was not refreshed after changing the map tool.
8. The tree panel was drawn twice per click, and `renderAll` usually ran twice.
9. Crop brackets were drawn over the expired-shelter cross.
10. Code comments, some recording owner decisions, were lost when code moved. They are back.
11. Committed code used a removed variable in the 3D view, skipped the read when changing rack, and compared the wrong build in
    the benchmarks. The first builder had fixed these but not committed them.

## Checks on the tested commit

Run from `Tools/MultiRackSitkaP1Lab` with .NET 8.0.133, `CCF_ANGLE=gl` and system Chromium.

| Check | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS: 55 modules, acyclic, 1 module script tag; 0 inline `style=` |
| Every `tests/**/*.test.mjs` | 54 of 54 files pass |
| `dotnet run -c Release --project tests/Core.Tests/SitkaP1.Core.Tests.csproj` | 605 of 605 (4 new) |
| `... tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` | 155 of 155 |
| `... tests/UnityBridge.Tests/UnityBridge.Tests.csproj` | 845 checks pass |
| `... tests/WindowsFile.Tests/WindowsFile.Tests.csproj` | 30 pass, 4 skipped |
| `node tests/perf-p1p2-20261226/browser-acceptance.mjs --viewport 1920x1080` and `1280x720` | PASS, 0 console, page or CSP errors |
| Scenario 1 drivers: reshuffle (acts, browser, rings), pacing, final behaviour, save continuity, Continue | 47, 20, 20, 63, 56, 87, 102 pass, 0 fail |
| Scenario 2 smoke; Extend compare; wave 4 follow-up; inspector portraits at both sizes | 24; 20; 10; 11 and 11 pass, 0 fail |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | unchanged, `9a99f781...4b3` |

- **Short replies are proven equal** by `delta-merge.test.mjs`: named cases plus random actions on three stands, each compared
  with a fresh full stand. About 1,500 more random actions with other seeds also matched.
- **Panels** are opened by button, key, collapse and expand after clicks, and compared with a forced full redraw. The tutorial
  route is covered by the Scenario 1 drivers. Tab still steps the trees after a click on a tick box or card button.
- **Pictures:** `picture-states.mjs` and `compare-screenshots.mjs` compared 138 whole-page pictures, BASE against new, on four
  stands. 132 are identical. Six at 1280x720 differ in 2 to 10 pixels by one brightness step out of 255. All are smoothed
  corners of a side-panel button or the tree portrait, because the browser repaints less of the panel. The 3D view is
  identical in all of them.
- **Memory:** about 100 select and mark actions on 2 and 5 racks left the number of 3D shapes and textures level.

No existing test was weakened. `tests/Core.Tests/Program.cs` only registers the new tests.

Some older browser drivers fail on BASE as well: quick-mark, controls-tutorial, b11, wave 1, 2, 2a, 2b, wave 4 and its cleanup,
stage 1 polish, thin rings, builder audit, builder parity, and `s2-playable-screen`, which waits for an intro button this page
no longer has. The others were run on both builds, on an earlier commit of this branch. Five of them (quick-mark, controls-tutorial, wave 1,
2a and 2b) are sensitive to timing and could stop at different steps. With a short wait added in a temporary copy, wave 1, 2a, 2b and
controls-tutorial stopped at the same step on both builds. Quick-mark's start click is missed at random on both. `s2-playable-screen`
was run only on the new build.

## Opening a woodland (BASE, reading only)

Median of three runs. The start page had already been opened once in the same browser, so its shader cache may have been partly warm.

| Step | 2 racks | 5 racks |
|---|---|---|
| Server start (before the page) | 330 ms | 330 ms |
| Page and scripts until 3D preparation starts (55 files, 3.9 MB) | 524 ms | 781 ms |
| of which stand data | 46 ms | 411 ms (`stand?lanes=`) |
| Read and decode models and textures (67 / 76 MB) | 590 ms | 662 ms |
| Set up materials and shapes | 145 ms | 192 ms |
| Build the scene | 125 ms | 223 ms |
| Start shader compile | 23 ms | 20 ms |
| First draw (shader waits, texture upload) | 817 ms | 522 ms |
| Whole 3D preparation | 1934 ms | 1912 ms |
| Page opened to woodland shown | 2776 ms | 2944 ms |

The rows do not add up exactly: small steps between them are not listed.

The first draw and the decode are the largest parts. An earlier browser-only trial (asynchronous shader compile, one texture
upload per task, with pauses) cut the longest freeze to about 0.4 s with identical pixels. It would be separate work.

## Known limits

- About 5 seconds after opening, the pine textures finish loading and the scene is rebuilt once, even in a woodland with no
  pine. BASE does the same.
- Clicking a tree whose rack changes which racks are loaded still reads and rebuilds them, as BASE does.
- Two approved, unmerged branches edit some of the same files (`main.js`, `adapter.js`, `store.js`, `inspector.js`,
  `fell-draft.js`, `runner.js`). Expect merge conflicts, and rerun the picture and panel checks after merging.

## Repeat the measurements

```
node tests/perf-p1p2-20261226/bench-server.mjs --label new --runs 5 [--ui-dll <BASE dll>]
node tests/perf-p1p2-20261226/bench-25d.mjs --label new --runs 4 --stand 5-rack [--ui-dll <BASE dll>]
node tests/perf-p1p2-20261226/bench-25d.mjs --cold-load --label base --ui-dll <BASE dll>
node tests/perf-p1p2-20261226/picture-states.mjs --stand 5-rack --out <dir> [--ui-dll <BASE dll>]
```

Raw results stay outside Git.
