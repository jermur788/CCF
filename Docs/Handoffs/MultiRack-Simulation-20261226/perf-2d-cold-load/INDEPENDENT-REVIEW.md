# Independent re-review, 2026-12-27

Reviewed `ca5f9be50843d2ebbaea7e4b45395ca811276cd2` against base `6e384710b52ad6c2fbfb4bd8a9439b51290304a3`. The first review of `653f54bffd69f0455ecca972d7161e29b4dac10d` returned NEEDS CHANGES. Both original blockers are fixed. One new blocker remains.

## Blocking — Scenario 2 can open framed for the previous woodland

1. At 1920×1080 open the two-rack pure Sitka benchmark. Delay `sitkaforms.bin`, finish the introduction and click Start Scenario 2 in the Starting Menu.
2. Hold the decoded Scenario 2 reply from `api/multi/stand?lanes=…`. Release the Sitka file. Deliver the held reply when `prepareView` schedules its second zero-delay pause, just after `compileVisible(scene)`. Leave the timer running normally.
3. Wait for the cover to disappear. All four species draw, but the camera still targets [20, 0, −20] with 69.4 m of visible height. Reset View jumps to [30, 3.47, −40] and 123.8 m. The base and the first-pause control both open at that wider framing. I also reproduced this by holding pause two while clicking the menu button.

The session change requests a reset in `main.js`. At `adapter.js:3013`, `fitCamera()` consumes it against the previous build. When `render(lastFrame)` builds the new woodland, the camera already counts as fitted. Apply the pending fit to the latest bounds before drawing. Add a test that changes stand dimensions and requests fit in the same pause, then compares the first camera with a normal opening.

## Earlier findings

- **Blocking 1 fixed.** At 1280×720 and 1920×1080, choose Light Guide during the idle Sitka read and hold it six more seconds. The trees stayed visible through release. All 19 pictures per size matched normal loading with the stand-in held or both idle files failed, including overlays, lenses, marks, rack change, cutting and year advance.
- **Blocking 2 fixed.** All 27 opening assertions passed. In scratch copies, skipping the draw while switching species failed with “uncovered without a draw”, removing the second fit failed rack selection, and making pending stand-ins hide ready forms failed the Light Guide row.
- **Accepted note unchanged.** Disable WebGL2 and open the page to reproduce the previously measured 49.3 MB of unused downloads. I did not repeat that measurement.

## Independent checks

Release built with zero warnings or errors. All 32 changed paths were in scope. The review merge differed from the repair only in this report and the ledger.

Chromium on Intel UHD 630, 1920×1080, three alternating pairs per stand with fresh servers and profiles. Milliseconds, median (worst), from navigation to cover removal and longest task before removal.

| Racks | Base opening | Repair opening | Base freeze | Repair freeze |
|---|---:|---:|---:|---:|
| 2 | 2826 (3168) | 2376 (2651) | 1367 (1403) | 444 (473) |
| 5 | 3508 (3518) | 3046 (3289) | 1879 (1887) | 706 (730) |

- At 1280×720 all 24 woodland pictures and drawn lists matched the base for pine/Sitka and birch/alder, including planting, ten years of growth, deadwood and loading saves during idle reads. I failed the held requests. Pine retried successfully. Ready Sitka forms survived the failed stand-in. In a separate run failed forms recovered after the stand-in appeared. I sampled pine and alder portrait identities.
- Checked scene key exclusions and ran five focused Node rows covering idle pine, unused Sitka forms and regeneration recovery. Chromium camera measurements matched the base for unchanged stands, rack selection, reset, closing during preparation, reopening and rebuilding during crop inspection using the renderer directly.
- Nine Inspect Cell cases passed with one of five racks shown. After a real 409 and offline refresh the reading cleared, focus moved to the alert, the reason stayed and Re-read worked without a false current-view claim.

I did not repeat the full suites, every age or pack combination, portrait artwork comparisons, memory or shader measurements, Windows, Edge or Unity checks. I controlled reply order to reproduce the camera fault and did not measure its frequency.

INTEGRATION DECISION: NEEDS CHANGES
