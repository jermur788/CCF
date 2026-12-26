# 2D speed work P1/P2: smaller replies and lighter redraws

- Branch: `feat/multi-2d-perf-payloads-redraws-20261226`
- Base: `837a67863c6f4f61640952eb6cd8648adc689874`
- Tested code commit: `fd5009ab29fa5f882450726a3fbb4d20974550a7` (only this document comes after it).
- Builders: Gemini 4 Neon built most of it and stopped at its usage limit. Claude Opus 5.6 reviewed it, fixed the defects
  listed below, repaired the five findings of the independent review and ran every check in this document.
- Status: repaired after review, ready for the second review. Not merged. Not tested on Windows, in Edge or with Unity.

## What the player notices

Clicking a tree or marking it responds about 4 to 8 times faster. The picture and the rules are the same.

## Before and after

Fedora PC, Intel UHD 630, 1920x1080, real WebGL. Measured again after the repair, in the order base, new, base, new with the
same scripts and nothing else running. Load average (1 min) 1.0 to 2.2. "Settled" is the median of the two runs' medians; "worst" is
the slowest settled sample. Server rows use 5 settled samples per run, click rows use 4.

| Stand | Measure | Before: first / settled / worst | After: first / settled / worst |
|---|---|---|---|
| 2 racks | Click a tree, to paint | 511 / 438 / 607 ms | 159 / 108 / 173 ms |
| 2 racks | Crop mark, to paint | 586 / 328 / 399 ms | 145 / 80 / 146 ms |
| 2 racks | Fell mark, to paint | 494 / 613 / 801 ms | 109 / 77 / 94 ms |
| 2 racks | Click a tree in another loaded rack | 554 / 462 / 648 ms | 103 / 127 / 181 ms |
| 5 racks | Click a tree, to paint | 1425 / 1625 / 2009 ms | 338 / 242 / 278 ms |
| 5 racks | Crop mark, to paint | 2258 / 1570 / 1764 ms | 265 / 220 / 310 ms |
| 5 racks | Fell mark, to paint | 1517 / 1442 / 1693 ms | 184 / 210 / 238 ms |
| 5 racks | Click a tree in another loaded rack | 2881 / 2106 / 2958 ms | 238 / 267 / 395 ms |
| 8 racks | Click a tree, to paint | 2751 / 3024 / 5677 ms | 179 / 646 / 1032 ms |
| 8 racks | Crop mark, to paint | 4558 / 3226 / 4026 ms | 740 / 468 / 492 ms |
| 8 racks | Fell mark, to paint | 3476 / 3101 / 3480 ms | 461 / 473 / 493 ms |
| 8 racks | Click a tree in another loaded rack | 4564 / 4610 / 6322 ms | 568 / 552 / 922 ms |

| Stand | Server request | Before: first / settled / worst, size | After: first / settled / worst, size |
|---|---|---|---|
| 2 racks | Read racks (`stand?lanes=`) | 44 / 10 / 15 ms, 196 KB | 51 / 5 / 9 ms, 196 KB |
| 2 racks | Select a tree | 13 / 13 / 14 ms, 356 KB | 1 / 1 / 1 ms, 4 KB |
| 2 racks | Crop mark | 56 / 13 / 15 ms, 353 KB | 18 / 3 / 3 ms, 5 KB |
| 2 racks | Fell mark | 21 / 14 / 15 ms, 353 KB | 11 / 2 / 2 ms, 6 KB |
| 5 racks | Read racks (`stand?lanes=`) | 286 / 164 / 277 ms, 127 KB | 78 / 9 / 10 ms, 127 KB |
| 5 racks | Select a tree | 43 / 45 / 49 ms, 1712 KB | 1 / 1 / 4 ms, 4 KB |
| 5 racks | Crop mark | 41 / 41 / 47 ms, 1708 KB | 28 / 26 / 29 ms, 9 KB |
| 5 racks | Fell mark | 42 / 43 / 56 ms, 1709 KB | 26 / 25 / 26 ms, 8 KB |
| 8 racks | Read racks (`stand?lanes=`) | 251 / 191 / 211 ms, 166 KB | 10 / 11 / 15 ms, 166 KB |
| 8 racks | Select a tree | 255 / 253 / 265 ms, 2649 KB | 4 / 1 / 4 ms, 5 KB |
| 8 racks | Crop mark | 252 / 252 / 258 ms, 2645 KB | 98 / 98 / 100 ms, 13 KB |
| 8 racks | Fell mark | 246 / 252 / 260 ms, 2645 KB | 98 / 98 / 99 ms, 13 KB |

The new build's mark requests carry the selected tree, as the screen sends them, so their replies also hold the competitors. The
old screen fetches those, the racks and the review preview with extra requests that this table does not add up. On five racks one
Crop mark takes 7 requests before and 3 after (5 and 1 without the tree history and Scots pine details).

| Per click, all three stands (medians) | Before | After |
|---|---|---|
| Full 3D scene rebuilds | 2 (Fell 3, other rack 3 to 4) | 0 |
| Shadow redraws | 2 (Fell 3, other rack 2 to 3) | 0 |
| `renderAll` | 5 (Fell 7, other rack 5 to 6) | 1 |
| Hidden panels rebuilt | 19 to 80 ms | 0 ms |
| Mini-map | 23 to 234 ms | 3 to 30 ms |
| Selection picks / pointer picks on a tree click | 1 / 5 | 1 / 2 (one for the pointer move, one to rename the tree under a still pointer) |

In all 120 new-build samples `renderAll` ran exactly once. Five samples (two Crop marks on 2 racks, one on 5 racks, two tree clicks on
8 racks) also held one scene rebuild and one shadow redraw, never more than one per opened woodland. That fits the pine textures finishing
their loading at that moment (see Known limits).

`stand?lanes=` now writes a player-made woodland's reply once (`X-Multi-Lane-Compaction-Attempts: 1`). BASE does not report a number.

Stands: 2 racks = Forest Maker 40x40 m, 1800 stems/ha, age 25, all Sitka, seed 20261130. 5 racks = preset
`fm-064-sitka-edge-broadleaves-v1`. 8 racks = Forest Maker 120x120 m, 2000 stems/ha, age 20, Sitka with edge broadleaves, seed 8000101.

### Five-rack marks: correction

The first version of this document gave 42 ms before and 91 ms after for one 5-rack mark request, and explained it by extra work in
the reply. That explanation was wrong. What the measurements show:

- About 90 ms of that request was the Core tree assessment. Everything else in it took 0.1 ms or less per step.
- BASE runs the same assessment in the same request. With .NET told to optimise all code from the start
  (`DOTNET_TieredCompilation=0`), a mark takes about 50 ms on BASE and 24 ms in the new build.
- In a fresh server both builds start slow (BASE 164 ms, new 101 ms for the first mark) and speed up as .NET optimises the
  assessment after repeated use. BASE runs it on every read, so the benchmark's earlier steps had already warmed it up. The new build
  runs it once per change, so it was still cold.

The server's build setting `TieredCompilationQuickJit` is now off, so our own code is compiled optimised at first use. A 5-rack
mark takes about 26 ms from the second one on. The cost: the server starts about 80 ms later, and its first page and first
data reply together take about 150 ms longer. Later year advances were about 5% slower (273 against 260 ms), early ones up to a third
faster. Creating a five-rack woodland fell from 0.6-0.7 s to 0.47 s. The simulated woodland was identical after six years.

### What did not improve

- The size of the rack read is the same on purpose: it must hold the same data.
- Opening the 2-rack woodland takes the same time (2.7 s). Five racks went from 3.8 to 3.4 s and eight from 5.0 to 4.3 s
  (page reload to woodland shown, two runs each, during the benchmark; not comparable with the table under "Opening a woodland").

## What changed

- **Rack read** (`MultiApi.Stand.cs`, `MultiApi.Stand.CompactWriter.cs`, `MultiLaneTableCompaction.cs`): chooses the plain or the
  small form once, from row counts, and writes it once. Before, it built a large one and shrank it.
- **Short replies** (`MultiApi.Delta.cs`, `api.js`): the screen asks for `replyMode: "delta"` when selecting or marking. Every
  other caller, every refusal and every full read keeps the full reply. The screen merges a short reply only onto the exact
  session and revision it was made from; otherwise it reads the full stand.
- **Assessment kept per revision** (`MultiSessionHost.cs`): cleared on refusals and loads. Core gives each load a new session
  id, so an old entry cannot match.
- **3D view** (`view25d/geometry.js`, `adapter.js`): rings, halos, badges and tree shading are updated in place.
- **Panels and mini-map** (`main.js`, `minimap.js`, `tutorial/runner.js`): a hidden panel is marked out of date and drawn when
  it opens. The mini-map is redrawn only when its racks, stems or focus change; it shows no marks and no selected tree.
- **One draw per click** (`main.js`, `store.js`, `api.js`, `fell-draft.js`, `work-plan.js`): the picked tree's card is drawn at once. The
  rest waits up to 60 ms for the competitor reply so both are drawn together. Any read-only reply that comes later redraws only the
  parts that show it.
- **Server build setting** (`SitkaP1.Ui.csproj`): see "Five-rack marks" above.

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

## Repair after review

The independent review of `cbab0585c` found five blockers. Each was reproduced first. The new checks fail
on that build, or for finding 5 when the rings are taken away, and pass now.

| Finding | Cause | Repair | Failed before, passes now |
|---|---|---|---|
| 1. Scenario 2 lost slope, exposure and aspect after a mark or undo | The one redraw ran while the page was busy, and a busy page skipped the site read for good | The read is asked for at once and waits for the command to end. A mark's redraw comes after busy ends | `late-replies.mjs --only site-readings`: 5 of 9 checks failed (also Habitat on and off, and removing a Fell) |
| 2. An older review preview replaced "Work plan open" | Nothing tied the reply to the plan it was asked for | A preview for an older plan is dropped | `--only old-replies`: 3 of 4 failed |
| 3. `stand?lanes=` could write the reply twice | The size guess was up to 43% too low on woodlands with many dead trees, so a plain reply could be written, thrown away and written again | The form is chosen once from a ceiling and is final. The compact reply is written once with gaps for the history lists, and trimming fills only those | Core.Tests `perf-p1 A.1`: the review's case took 2 attempts, a trimmed dense stand 3 |
| 4. More than one `renderAll` per action | Late replies and the end of a command each drew the whole page | Late replies draw only their own parts | `--only one-draw`: 15 failures each on the two-rack starter and on Scenario 2 with replies 200 ms late |
| 5. The ring check passed without rings | It read counts from data, not the scene | `browser-acceptance.mjs` compares the live ring positions with the trees that must have them | `--prove-rings` removes ten kinds of ring one at a time; each run fails on its own check |

Related faults found and repaired:

- A rack read started before a mark could put the older plan back on the page. A short reply is now not merged while such a read is
  still out; the racks are read again.
- An older cell reading could do the same (BASE has this fault too).
- Compact replies in a woodland's first seven years left long death lists uncompacted and could be up to 47% larger than
  the old compact form.
- A compact reply over its soft target wrote the whole reply 4 or 5 times while trimming history (dense three-rack custom woodland).
- A test browser that closed before answering could leave a test waiting for ever.

How finding 3 was checked: 328 replies (Forest Maker, custom, presets and Scenario 2; 1 to 3 racks; up to 90 years; Money On
and Off) were each written once, matched BASE's method after decoding, and stayed at least 14% under the ceiling. The tests keep a
smaller set.

Three existing tests changed: `extend.test.mjs` and `stage4-scenario2-ui.test.mjs` replace the page's full redraw with a stub and now
also stub the late-data redraw; `wave4-cleanup.test.mjs` matches the new call name in the source. Their assertions are the same.

## Checks on the tested commit

Run from `Tools/MultiRackSitkaP1Lab` with .NET 8.0.133, `CCF_ANGLE=gl` (`gl-egl` for the scenario drivers) and system Chromium.

| Check | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS: 55 modules, acyclic, 1 module script tag; 0 inline `style=` |
| Every `tests/**/*.test.mjs` | 54 of 54 files pass |
| `dotnet run -c Release --project tests/Core.Tests/SitkaP1.Core.Tests.csproj` | 608 of 608 (7 new) |
| `... tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` | 155 of 155 |
| `... tests/UnityBridge.Tests/UnityBridge.Tests.csproj` | 845 checks pass |
| `... tests/WindowsFile.Tests/WindowsFile.Tests.csproj` | 30 pass, 4 skipped |
| `node tests/perf-p1p2-20261226/browser-acceptance.mjs --viewport 1920x1080` and `1280x720` | PASS, 0 console, page or CSP errors |
| `... browser-acceptance.mjs --prove-rings` | 10 of 10 kinds of missing ring are noticed |
| `node tests/perf-p1p2-20261226/late-replies.mjs` (three stands, replies 0 and 200 ms late) | 199 checks pass, 0 fail |
| Scenario 1 drivers: reshuffle (acts, browser, rings), pacing, final behaviour, save continuity, Continue | 47, 20, 20, 63, 56, 87, 102 pass, 0 fail |
| Scenario 2 smoke; Extend compare (guided, free, many); wave 4 follow-up; inspector portraits at both sizes | 24; 20, 32, 15; 10; 11 and 11 pass, 0 fail |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | unchanged, `9a99f781...4b3` |

- **Short replies are proven equal** by `delta-merge.test.mjs`: named cases plus random actions on three stands, each compared
  with a fresh full stand. 1,530 more random steps with other seeds also matched on this commit.
- **Panels** are opened by button, key, collapse and expand after clicks, and compared with a forced full redraw. The tutorial
  route is covered by the Scenario 1 drivers. Tab still steps the trees after a click on a tick box or card button.
- **Pictures:** `picture-states.mjs` and `compare-screenshots.mjs` compared 138 whole-page pictures, BASE against new, on four
  stands. 137 are identical. One at 1280x720 (Work Plan open, 2 racks) differs in 10 pixels by one brightness step out of 255, at
  smoothed corners in the side panel, because the browser repaints less of the panel. The 3D view is identical in all of them.
- **Memory** (first round, not repeated; the 3D code has not changed since): about 100 select and mark actions on 2 and 5 racks
  left the number of 3D shapes and textures level.

No existing test was weakened. `tests/Core.Tests/Program.cs` only registers the new tests.

Some older browser drivers fail on BASE as well (first round, not repeated): quick-mark, controls-tutorial, b11, wave 1, 2, 2a, 2b, wave 4 and its cleanup,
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
- Reopening an approved plan sends several commands and draws once for each (4 draws, 11 on BASE). Advancing a year draws twice
  (7 on BASE). Turning candidates on also picks the first one, which is a second draw. Reply speed does not change these numbers.
- The two built-in demonstration stands (`ma-1`, `ma-1-mixed`) never use the compact form. After about 40 years a rack read there still
  writes the reply several times to trim history, as BASE does. The page normally reads those stands whole, not by rack.
- Both approved playtest branches are now merged into `integration/2d-sim` at `0a4bdcec`. This branch currently merges with it
  without text conflicts. The combined version has not been built or tested.

## Repeat the measurements

```
node tests/perf-p1p2-20261226/bench-server.mjs --label new --runs 5 [--ui-dll <BASE dll>]
node tests/perf-p1p2-20261226/bench-25d.mjs --label new --runs 4 --stand 5-rack [--ui-dll <BASE dll>]
node tests/perf-p1p2-20261226/bench-25d.mjs --cold-load --label base --ui-dll <BASE dll>
node tests/perf-p1p2-20261226/picture-states.mjs --stand 5-rack --out <dir> [--ui-dll <BASE dll>]
```

Raw results stay outside Git.
