# 2D speed work P1/P2: smaller replies and lighter redraws

- Branch: `feat/multi-2d-perf-payloads-redraws-20261226`
- Started from: `837a67863c6f4f61640952eb6cd8648adc689874`
- Merged baseline: `0a4bdcec`, the shared 2D branch with both approved playtest branches. Merge commit `6b14c9449`, no text conflicts.
- Last product code commit: `6df549dae`. Tested commit: `6c3487d4e` (adds tests only). Only this document comes after it.
- Builders: Gemini 4 Neon built most of it and stopped at its usage limit. Claude Opus 5.6 reviewed it, fixed the defects
  listed below, repaired the findings of both independent reviews, merged the baseline and ran the checks in this document.
- Status: final repair done and checked on the combined version, waiting for the reviewer's check. Not pushed, and not merged into
  the shared 2D branch. Not tested on Windows, in Edge or with Unity.

"Before" and BASE mean the shared 2D branch at `0a4bdcec`, except where a section says it is from an earlier round.

## What the player notices

Clicking a tree or marking it responds about 3 to 10 times faster. The picture and the rules are the same.

## Before and after

Fedora PC, Intel UHD 630, 1920x1080, real WebGL. Measured on the combined version, alternating before and after, two rounds, with
nothing else running. Load average (1 min) 0.8 to 1.9. "First" and "settled" are the median of the two runs; "worst" is the slowest
settled sample. Each run has 1 first and 3 settled samples.

| Stand | Measure | Before: first / settled / worst | After: first / settled / worst |
|---|---|---|---|
| 2 racks | Click a tree, to paint | 512 / 455 / 605 ms | 155 / 94 / 171 ms |
| 2 racks | Crop mark, to paint | 500 / 359 / 490 ms | 152 / 80 / 92 ms |
| 2 racks | Fell mark, to paint | 476 / 662 / 739 ms | 191 / 87 / 106 ms |
| 2 racks | Click a tree in another loaded rack | 642 / 478 / 683 ms | 174 / 165 / 170 ms |
| 5 racks | Click a tree, to paint | 1419 / 1753 / 2029 ms | 330 / 252 / 277 ms |
| 5 racks | Crop mark, to paint | 2243 / 1409 / 1792 ms | 272 / 226 / 320 ms |
| 5 racks | Fell mark, to paint | 1459 / 1442 / 1692 ms | 226 / 223 / 442 ms |
| 5 racks | Click a tree in another loaded rack | 2886 / 1660 / 3277 ms | 277 / 278 / 299 ms |
| 8 racks | Click a tree, to paint | 2738 / 3025 / 4060 ms | 185 / 505 / 925 ms |
| 8 racks | Crop mark, to paint | 4700 / 4034 / 4058 ms | 573 / 459 / 678 ms |
| 8 racks | Fell mark, to paint | 4475 / 4628 / 5286 ms | 471 / 476 / 493 ms |
| 8 racks | Click a tree in another loaded rack | 3908 / 4393 / 6655 ms | 541 / 552 / 577 ms |

| Stand | Server request | Before: first / settled / worst, size | After: first / settled / worst, size |
|---|---|---|---|
| 2 racks | Read racks (`stand?lanes=`) | 44 / 10 / 15 ms, 196 KB | 51 / 5 / 5 ms, 196 KB |
| 2 racks | Select a tree | 13 / 13 / 14 ms, 356 KB | 1 / 1 / 1 ms, 4 KB |
| 2 racks | Crop mark | 52 / 13 / 14 ms, 353 KB | 18 / 3 / 10 ms, 5 KB |
| 2 racks | Fell mark | 16 / 13 / 13 ms, 353 KB | 12 / 3 / 3 ms, 6 KB |
| 5 racks | Read racks (`stand?lanes=`) | 277 / 240 / 252 ms, 127 KB | 77 / 9 / 9 ms, 127 KB |
| 5 racks | Select a tree | 79 / 56 / 93 ms, 1712 KB | 1 / 1 / 1 ms, 4 KB |
| 5 racks | Crop mark | 46 / 44 / 46 ms, 1708 KB | 26 / 26 / 29 ms, 9 KB |
| 5 racks | Fell mark | 44 / 44 / 46 ms, 1709 KB | 26 / 25 / 27 ms, 8 KB |
| 8 racks | Read racks (`stand?lanes=`) | 281 / 193 / 236 ms, 166 KB | 12 / 11 / 20 ms, 166 KB |
| 8 racks | Select a tree | 254 / 251 / 259 ms, 2649 KB | 1 / 1 / 1 ms, 5 KB |
| 8 racks | Crop mark | 251 / 252 / 259 ms, 2645 KB | 99 / 98 / 98 ms, 13 KB |
| 8 racks | Fell mark | 252 / 252 / 262 ms, 2645 KB | 98 / 98 / 98 ms, 13 KB |

The new build's mark requests carry the selected tree, as the screen sends them, so their replies also hold the competitors. The
old screen fetches those, the racks and the review preview with extra requests that this table does not add up. On five racks one
Crop mark takes 7 requests before and 3 after (5 and 1 without the tree history and Scots pine details).

| Per click, all three stands (medians) | Before | After |
|---|---|---|
| Full 3D scene rebuilds | 2 (Fell 3, other rack 3 to 4) | 0 |
| Shadow redraws | 2 (Fell 3, other rack 2 to 3) | 0 |
| `renderAll` | 5 (Fell 7) | 1 |
| Hidden panels rebuilt, on a tree click | 22 to 61 ms | 0 ms |
| Mini-map, on a tree click | 25 to 135 ms | 3 to 5 ms |
| Selection picks / pointer picks on a tree click | 1 / 5 | 1 / 2 (one for the pointer move, one to rename the tree under a still pointer) |

In all 96 new-build samples `renderAll` ran exactly once. Four samples (one per opened woodland on 2 and 5 racks) also held one scene
rebuild. That fits the pine textures finishing their loading at that moment (see Known limits).

`stand?lanes=` now writes a player-made woodland's reply once (`X-Multi-Lane-Compaction-Attempts: 1`). BASE does not report a number.

Stands: 2 racks = Forest Maker 40x40 m, 1800 stems/ha, age 25, all Sitka, seed 20261130. 5 racks = preset
`fm-064-sitka-edge-broadleaves-v1`. 8 racks = Forest Maker 120x120 m, 2000 stems/ha, age 20, Sitka with edge broadleaves, seed 8000101.

### Five-rack marks: correction (measured before the merge)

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
- Opening the 2-rack woodland takes the same time (2.7 to 2.8 s). Five racks went from 3.8 to 3.4 s and eight from 4.9 to 4.3 s
  (page reload to woodland shown, two runs each; not comparable with the table under "Opening a woodland").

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

## First repair (five findings)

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
- An older cell reading could do the same (BASE has this fault too). That repair was incomplete; see the final repair.
- Compact replies in a woodland's first seven years left long death lists uncompacted and could be up to 47% larger than
  the old compact form.
- A compact reply over its soft target wrote the whole reply 4 or 5 times while trimming history (dense three-rack custom woodland).
- A test browser that closed before answering could leave a test waiting for ever.

How finding 3 was checked: 328 replies (Forest Maker, custom, presets and Scenario 2; 1 to 3 racks; up to 90 years; Money On
and Off) were each written once, matched BASE's method after decoding, and stayed at least 14% under the ceiling. The tests keep a
smaller set.

Three existing tests changed: `extend.test.mjs` and `stage4-scenario2-ui.test.mjs` replace the page's full redraw with a stub and now
also stub the late-data redraw; `wave4-cleanup.test.mjs` matches the new call name in the source. Their assertions are the same.

## Final repair

"Failed before" was measured on the merged version without these repairs.

| Finding | Cause | Repair | Failed before, passes now |
|---|---|---|---|
| 1. A late Inspect Cell reading put an older plan back on the page | After a plan change, a late success still published the older woodland view it carried | The reading waits for a running command. After a plan change only the ground reading is used, never the older view. After a new year, work, load or new woodland the reading is dropped | `late-replies.mjs --only cell-readings`: undone marks came back, and a reading outlived its year |
| 2. A late Inspect Cell refusal did the same, and showed a warning about the older plan | Refusals took the same path | A refusal or failure of an older request clears the panel quietly. A refusal of the current request still shows its reason | same check |
| 3. A tree click with Extend open drew the page twice | Closing Extend drew the page, then the click drew it again | `showPane` can leave the draw to its caller. Used wherever a draw follows at once | `--only panel-clicks`: 6 of 73 failed on each stand (2 draws instead of 1) |

The same kind of fault, found and repaired:

- A whole-woodland read, made when a competitor reply cannot be read, could put the previous year back on the page.
- Clicks that close a collapsed Extend or the Work Plan comparison also drew twice.
- An Inspect Cell reading that failed for a current reason left the panel on "Reading cell detail…".

The coverage note on held rack reads is closed: `--only old-replies` now holds a read of a newly requested rack, and one from an older
woodland. Neither needed a product change.

**The merge.** Contours in every camera view and their switch, the engine's ground height in Inspect Cell, the fifth competitor in
view at 1280x720, and the new Tree panel and tutorial steps all work with the lighter redraws. No product fault came from combining
the two. Two Scenario 1 drivers still clicked a tutorial button the baseline had removed; they now reach the same tree through the
Tree list, with the same checks.

## Checks on the tested commit

Run from `Tools/MultiRackSitkaP1Lab` with .NET 8.0.133, `CCF_ANGLE=gl` (`gl-egl` for the scenario drivers) and system Chromium.
Rows marked * ran on `6df549dae`, which has the same product code.

| Check | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `node build/2d-gate/module-graph.mjs` | PASS, 55 modules |
| Every `tests/**/*.test.mjs` | 54 of 54 files pass |
| `dotnet run -c Release --project tests/Core.Tests/SitkaP1.Core.Tests.csproj` | 610 of 610 |
| `... tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` | 155 of 155 |
| `... tests/UnityBridge.Tests/UnityBridge.Tests.csproj` | 845 checks pass |
| `... tests/WindowsFile.Tests/WindowsFile.Tests.csproj` | 30 pass, 4 skipped |
| `node tests/perf-p1p2-20261226/browser-acceptance.mjs --viewport 1920x1080` and `1280x720` | PASS, 0 console, page or CSP errors |
| `... browser-acceptance.mjs --prove-rings` | 10 of 10 kinds of missing ring are noticed |
| `node tests/perf-p1p2-20261226/late-replies.mjs`, all groups | 539 checks pass, 0 fail |
| Scenario 1 final behaviour; save continuity (1920x1080 and 1280x720) | 56 and 56; 87 and 87 pass |
| * Scenario 1 reshuffle: acts (both sizes), browser, rings | 69 and 69, 66, 21 pass |
| * Scenario 1 pacing with few trees (both sizes); Continue | 65 and 65; 102 pass |
| * Scenario 2 smoke; Extend compare (guided, free, many) | 26; 20, 32, 15 pass |
| * Terrain contours (both sizes); inspector portraits; wave 4 follow-up; title light; walk flow A | 80 and 80; 100 and 100; pass; pass; 4 pass |
| `.p0ref/SitkaLab.Core.dll` SHA-256 | unchanged, `9a99f781...34b3` |

A few browser runs timed out while too many ran at once. Each passed when repeated with fewer running. Not run on the combined
version: the reshuffle's cancelled and fewer-trees routes and the other pacing variants.

- **Short replies are proven equal** by `delta-merge.test.mjs`: named cases plus random actions on three stands, each compared
  with a fresh full stand. 1,530 more random steps with other seeds matched before the merge.
- **Panels** are opened by button, key, collapse and expand after clicks, and compared with a forced full redraw. The tutorial
  route is covered by the Scenario 1 drivers. Tab still steps the trees after a click on a tick box or card button.
- **Pictures:** `picture-states.mjs` and `compare-screenshots.mjs` compared 188 whole-page pictures, before against after, on four
  stands at both sizes. 164 are identical. The other 24, all at 1280x720, differ in 1 to 11 pixels by at most 2 brightness steps out
  of 255. All those pixels are at smoothed corners and edges in the side panel, probably because the browser now repaints less of
  the panel. The 3D view is identical in all of them.
- **Memory** (first round, not repeated): about 100 select and mark actions on 2 and 5 racks
  left the number of 3D shapes and textures level.

No existing test was weakened. `b11` was run again on the combined version and stops at the same step on both builds.
`tests/Core.Tests/Program.cs` only registers the new tests.

Some older browser drivers fail without this work as well (first round, not repeated except `b11`): quick-mark, controls-tutorial, b11, wave 1, 2, 2a, 2b, wave 4 and its cleanup,
stage 1 polish, thin rings, builder audit, builder parity, and `s2-playable-screen`, which waits for an intro button this page
no longer has. The others were run on both builds, on an earlier commit of this branch. Five of them (quick-mark, controls-tutorial, wave 1,
2a and 2b) are sensitive to timing and could stop at different steps. With a short wait added in a temporary copy, wave 1, 2a, 2b and
controls-tutorial stopped at the same step on both builds. Quick-mark's start click is missed at random on both. `s2-playable-screen`
was run only on the new build.

## Opening a woodland (first round, before this work, reading only)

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

## Repeat the measurements

```
node tests/perf-p1p2-20261226/bench-server.mjs --label new --runs 5 [--ui-dll <BASE dll>]
node tests/perf-p1p2-20261226/bench-25d.mjs --label new --runs 4 --stand 5-rack [--ui-dll <BASE dll>]
node tests/perf-p1p2-20261226/bench-25d.mjs --cold-load --label base --ui-dll <BASE dll>
node tests/perf-p1p2-20261226/picture-states.mjs --stand 5-rack --out <dir> [--ui-dll <BASE dll>]
```

Raw results stay outside Git.
