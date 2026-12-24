# Benchmark: Scenario 1 rack walk, before and after

Before is base commit `02981886c`. After is code commit `7d62e1f69`. Both are Linux release players built the same way.

## Result

Median time to draw one frame. Lower is better. Five timed runs for each player at each view and size.

| Size | View | Before | After | Change | Before, each run | After, each run |
|---|---|---:|---:|---:|---|---|
| 1280x720 | Sunlit gap | 17.35 ms | 12.80 ms | **-26.2%** | 17.35, 16.98, 17.37, 18.34, 17.32 | 12.26, 12.86, 12.64, 12.80, 13.41 |
| 1280x720 | Closed canopy | 12.76 ms | 10.32 ms | **-19.1%** | 12.34, 12.54, 12.76, 13.27, 13.09 | 10.05, 10.09, 10.32, 10.44, 10.36 |
| 1280x720 | Dense regenerating | 15.00 ms | 11.16 ms | **-25.6%** | 14.37, 15.52, 14.76, 15.27, 15.00 | 11.19, 10.81, 11.16, 10.86, 11.94 |
| 1920x1080 | Sunlit gap | 25.31 ms | 17.28 ms | **-31.7%** | 25.29, 25.24, 25.31, 25.43, 26.34 | 17.22, 17.77, 17.28, 17.17, 17.29 |
| 1920x1080 | Closed canopy | 18.25 ms | 14.30 ms | **-21.6%** | 18.25, 18.23, 18.41, 18.35, 17.78 | 13.75, 14.30, 14.30, 14.16, 14.45 |
| 1920x1080 | Dense regenerating | 20.38 ms | 15.06 ms | **-26.1%** | 20.33, 20.38, 20.61, 20.36, 21.70 | 15.11, 15.84, 14.96, 15.06, 14.96 |

- Every view at both sizes is faster. No "before" run overlaps an "after" run.
- 0 exceptions in all 44 benchmark launches (66 timings) and in every other walk listed here.
- Memory is about the same: 729 MB before and 712 MB after (median, resident), with peaks of 1,469 and 1,470 MB while loading. Graphics memory in use is 1,866 and 1,859 MB, which includes the desktop.
- Walking and turning between the views also got faster:

| Size | Rack | Before | After | Change | Slowest 1%, before → after |
|---|---|---:|---:|---:|---:|
| 1280x720 | Rack with the gap | 15.69 ms | 11.43 ms | -27.1% | 25.80 → 14.50 ms |
| 1280x720 | Dense rack | 13.20 ms | 9.82 ms | -25.6% | 21.96 → 18.10 ms |
| 1920x1080 | Rack with the gap | 21.91 ms | 15.83 ms | -27.7% | 49.45 → 19.27 ms |
| 1920x1080 | Dense rack | 18.99 ms | 13.26 ms | -30.2% | 29.96 → 21.82 ms |

"Slowest 1%" includes loading hitches just after the walk opens, so treat it as a rough figure.

## How it was measured

| Item | Setting |
|---|---|
| Machine | Laptop with a GeForce GTX 980M and 4 processor cores, Unity 6000.6.0f1, Vulkan |
| Data | Real replies saved from the real 2D host: `starter_gap` for the sunlit gap and closed canopy, `mixed-1` (925 seedling bands) for the dense regenerating rack |
| Views | Fixed place and aim for each view. The player walks there with real key and mouse input and stops within 0.18 m |
| Each run | A new player launch, one untimed visit to every view, then 5 seconds timed at each |
| Order | Players took turns, and the order was swapped every round |
| Frame limit | Vsync is off and there is no frame cap. The player reported `vsync=0 target=-1`, and the graphics chip was 99-100% busy |
| Load | Machine load was 0.7 to 2.8 during the timed runs |

**The bench display was hiding the result.** Tests run in a private nested window so they do not take over the desktop. That window copies every finished frame slowly. A test program that draws almost nothing took 19 ms a frame at 1280x720 and 44 ms at 1920x1080 there. For the main table, a small bench-only Vulkan layer skips that copy, which brings the same test program down to about 0.1 ms. The game still draws every frame in full. The layer is not part of the game.

With the copy left in, the gain mostly disappears behind it:

| Size | View | Before | After | Change | Before, each run | After, each run |
|---|---|---:|---:|---:|---|---|
| 1280x720 | Sunlit gap | 36.09 ms | 32.21 ms | -10.8% | 36.09 | 32.21 |
| 1280x720 | Closed canopy | 32.14 ms | 29.85 ms | -7.1% | 32.14 | 29.85 |
| 1280x720 | Dense regenerating | 36.53 ms | 32.25 ms | -11.7% | 36.53 | 32.25 |
| 1920x1080 | Sunlit gap | 64.60 ms | 61.12 ms | -5.4% | 64.78, 64.15, 65.72, 64.42 | 61.61, 59.93, 60.63, 61.69 |
| 1920x1080 | Closed canopy | 59.67 ms | 58.08 ms | -2.7% | 59.33, 58.59, 60.48, 60.02 | 57.81, 59.99, 57.71, 58.35 |
| 1920x1080 | Dense regenerating | 62.88 ms | 59.03 ms | -6.1% | 63.21, 62.84, 62.92, 62.75 | 65.96, 59.36, 58.19, 58.71 |

This is one run at 1280x720 and four at 1920x1080. The first "after" run of the dense view at 1920x1080 was slower than base (65.96 ms), so that size was repeated three times. All runs are shown.

A normal desktop does not use this nested window, but the walk was **not timed on the real desktop**.

**Heat.** The laptop reached 86-88 °C, and the graphics chip slowed from about 1,000 MHz to 800-885 MHz. At 1280x720 the first round began on a cooler machine, so it is left out for both players and a sixth round was added. That choice was made after three of the "before" runs and two of the "after" runs were in. With the first round included the changes are -26.6%, -19.3% and -26.0%. The left-out round was 13.94, 10.04 and 13.83 ms before, and 12.03, 9.95 and 10.54 ms after. In it "before" ran first, on the cooler chip.

## What the time was spent on

The earlier estimate was that the processor held the frame back. That turned out to be the nested window's copy. Without it the **graphics chip** is the limit: about 13.5 ms of graphics work a frame, against 3 to 4 ms on the processor.

Measured by switching parts off at 1280x720 on the base player (graphics ms: gap / closed / dense):

| Switched off | Gap | Closed | Dense |
|---|---:|---:|---:|
| Nothing | 13.5 | 10.1 | 13.1 |
| Ground plants, saplings and loose pieces | 10.2 | 8.5 | 7.8 |
| Trees | 6.9 | 5.0 | 9.6 |
| Tree shadows | 9.7 | 7.2 | 11.4 |
| Soft corner shadows (SSAO) | 11.3 | 8.7 | 10.4 |
| Hedge | 12.7 | 9.4 | 13.3 |

Differences under about 1 ms are within the drift of these short runs.

## What changed, and what each part gave

Graphics time in ms, measured one after another on development players. These runs were cooler and shorter than the main table, so compare them only with each other.

| Step | Gap 720p | Closed 720p | Dense 720p | Gap 1080p | Dense 1080p |
|---|---:|---:|---:|---:|---:|
| Base | 13.4 | 9.7 | 11.8 | 19.6 | 16.5 |
| 1. Draw only the ground plants the camera can see | 13.0 | 9.2 | 10.3 | 18.8 | 14.8 |
| 2. Shade only the front-most surface (depth priming) | 9.7 | 7.9 | 8.7 | 13.2 | 11.6 |

Work sent to the graphics chip in one frame, from development builds of both commits (the same at both sizes):

| View | Triangles | Instanced batches | Material changes (set-pass) | Shadow casters |
|---|---:|---:|---:|---:|
| Sunlit gap | 11.23 M → 10.49 M | 551 → 456 | 349 → 259 | 1,782 → 1,772 |
| Closed canopy | 7.55 M → 6.72 M | 451 → 359 | 304 → 218 | 1,100 → 1,081 |
| Dense regenerating | 12.42 M → 9.09 M | 722 → 548 | 559 → 390 | 596 → 567 |

Unity's plain "Draw Calls" and "Batches" counters read 0 in these builds, so the instanced batch and set-pass counters are given instead.

### Tried and dropped

| Idea | Why it was dropped |
|---|---|
| Smaller plant patches (5 m and 2.5 m) for tighter shadow culling | Slower. The dense view went from 8.7 to 9.9 and 11.3 ms, because each extra batch costs more than it saves |
| Larger plant patches (40 m) | Slower in the gap and the dense view (8.7 to 9.4 ms), because more shadows were drawn |
| Leaving out trees and hedges whose shadow cannot reach the view | No measurable gain. Unity already does this |
| The same selection for cones, twigs and litter | Not built. Switching all of it off saves only about 0.15 to 0.25 ms |

Possible later, but outside this task's files: the shadow and SSAO settings in `Assets/Settings`. Both would need a decision on looks.

## Does it look the same?

Yes, as far as these tests can tell. Development players took pictures from exactly the same camera. Film grain changes every frame, so each still is the mean of 24 frames and each moving step the mean of 8. Base against base shows the noise. Colour steps are out of 255.

**1280x720**

| Picture | mean diff, base-base | base-final | % over 8, base-base | base-final |
|---|---:|---:|---:|---:|
| closed | 0.109 | 0.109 | 0.0001 | 0.0001 |
| gap | 0.147 | 0.147 | 0.0008 | 0.0008 |
| gap: 19 moving and turning steps, worst | 0.332 | 0.333 | 0.0265 | 0.0264 |
| dense | 0.052 | 0.117 | 0.0000 | 0.0004 |
| dense: 19 moving and turning steps, worst | 0.277 | 0.353 | 0.0035 | 0.0113 |
| marks-canister-blue | 0.062 | 0.062 | 0.0003 | 0.0001 |
| marks-canister-orange | 0.062 | 0.062 | 0.0003 | 0.0003 |
| marks | 0.063 | 0.064 | 0.0005 | 0.0005 |
| tablet-sideways | 0.021 | 0.020 | 0.0000 | 0.0001 |
| tablet-upright | 0.049 | 0.049 | 0.0000 | 0.0001 |

**1920x1080**

| Picture | mean diff, base-base | base-final | % over 8, base-base | base-final |
|---|---:|---:|---:|---:|
| closed | 0.077 | 0.109 | 0.0000 | 0.0001 |
| gap | 0.099 | 0.141 | 0.0001 | 0.0005 |
| gap: 19 moving and turning steps, worst | 0.305 | 0.304 | 0.0197 | 0.0188 |
| dense | 0.116 | 0.115 | 0.0004 | 0.0004 |
| dense: 19 moving and turning steps, worst | 0.332 | 0.332 | 0.0098 | 0.0092 |
| marks-canister-blue | 0.068 | 0.068 | 0.0005 | 0.0004 |
| marks-canister-orange | 0.068 | 0.068 | 0.0005 | 0.0004 |
| marks | 0.069 | 0.069 | 0.0004 | 0.0008 |
| tablet-sideways | 0.018 | 0.018 | 0.0001 | 0.0000 |
| tablet-upright | 0.049 | 0.049 | 0.0002 | 0.0002 |

- **Small missing pieces:** averaged over 8x8 pixel blocks, no block changed by more than 2 of 255 in any picture. A missing leaf, shadow or paint stroke would stand out here.
- **The dense view at 1280x720** first looked twice as noisy as base against base (0.117 against 0.052). Seven runs settled it: two "after" runs also differ from each other by 0.117, and so do most mixed pairs. Two pairs of base runs happened to share their grain. Averaged over four base and three "after" runs, the largest block difference is 0.97 of 255.
- **Moving and turning:** 19 steps of a turning walk in each of two racks show no popping.
- **Placement:** all layout hashes and plant, seedling and litter counts are unchanged (`16CFDA00`, `27941CBC`, `EA9A110B`, `36BCF516`, `7C905834`, `B4C4A5B9`).

The screenshots in `screenshots/` are single frames from those runs, so they carry Unity's "Development Build" label.
