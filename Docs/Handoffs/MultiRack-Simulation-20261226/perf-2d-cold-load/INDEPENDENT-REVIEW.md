# Independent review, 2026-12-27

Reviewed `653f54bffd69f0455ecca972d7161e29b4dac10d` against `6e384710b52ad6c2fbfb4bd8a9439b51290304a3`. All 25 changed files are in scope. Release built with zero warnings or errors.

## Findings

**Blocking 1 — Light Guide can make the whole stand disappear.** Open the two-rack pure Sitka benchmark. Delay the idle request for `sitka-spruce.bin` by six seconds. While it is pending, choose Overlays → Light Guide. Chromium showed bare ground with no cover. The trees stayed missing after the download finished, until I chose None. The same buttons on the base kept the trees visible. I checked screenshots and saw 447 uncovered animation frames with hidden Sitka in a separate run.

In `geometry.js:2956`, a pending stand-in hides even ready display forms. The overlay rebuild uses that hidden state. Once the file arrives, `adapter.js:2922` skips the redraw because the stand does not need the stand-in. Prefer ready forms throughout the idle download. Test an overlay change during that download and check the visible stand both before and after completion.

**Blocking 2 — The opening regression test passes without drawing the replacement woodland.** In a scratch copy, change `adapter.js:3358` from `drawNow();` to `if (!switchingSpecies) drawNow();`. Run `node tests/perf-2d-cold-load-20261226/view25d-opening.test.mjs` from the lab. All 14 assertions passed. Logging the fake renderer's render calls showed zero draws in all three changed-stand cases. The test samples the built scene and its cover. Record the species submitted to the fake renderer and require a complete draw before each reveal.

**Note — Unused downloads without WebGL2.** Make canvas WebGL context requests return null before navigation. Both versions show the required-WebGL2 notice. The new page fetched eight packs (49,258,055 bytes) against zero on the base. Consider skipping prefetch when rendering is unavailable.

## Independent checks

Chromium on Intel UHD 630 at 1920×1080, three alternating pairs per stand, fresh profiles and servers. Milliseconds, median (worst). Opening ends when the cover disappears. Freeze is the longest browser task before then.

| Racks | Base opening | Reviewed opening | Base freeze | Reviewed freeze |
|---|---:|---:|---:|---:|
| 2 | 2787 (2992) | 2293 (2446) | 1369 (1486) | 442 (452) |
| 5 | 3549 (3614) | 2907 (3135) | 1889 (1918) | 714 (736) |

No separate one-second startup stall on either build in these 12 runs.

- Held each opening pause in Chromium, resized to 1280×720 and started Scenario 2 with pine delayed 1.8 seconds. Both revealed all four species. Loading a two-rack save after switching woodland during pause one and advancing to year one during pause two also finished with Sitka visible. Failing both Sitka files at opening gave the same reload notice on both builds, with no stuck cover.
- The five-rack Crop mark, real cell 409 and offline stand GET failed the browser test on the base and passed on the reviewed build. The refusal stayed, Re-read restored the mark and normal inspection worked. Scratch tests rejected removing the early panel repaint and replacing the final frame update with a direct draw.
- Reviewed the changed waits, request filtering, DLL selection, timing hooks, pack selection, disposal and refusal branches. I did not repeat the full suites, picture comparison or legacy failures.

I did not independently test all ages, deadwood, planting, regeneration, birch or alder, portraits, turntable, repeated mount memory, shader variants, navigation away during a pause, keyboard focus, single-rack inspection, or the budget, lock, guard, stale and superseded responses in Chromium. No Windows or Unity runs.

INTEGRATION DECISION: NEEDS CHANGES
