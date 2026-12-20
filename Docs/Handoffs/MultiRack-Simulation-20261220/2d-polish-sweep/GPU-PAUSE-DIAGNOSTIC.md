# Real-GPU diagnostic: Money switch and Re-read pause (2D polish sweep, item 4)

Branch `feat/multi-2d-polish-sweep-20261220` from `origin/integration/2d-sim` at `02c216702dbe790448923e3175a1f4c7c76c9d98`.
Measured on code commit `355973b1824ab80ecd17c32affe4b1c3660a5cfa` (the final code commit; later commits are docs only).

## Result in one line

On the built-in two-rack mixed stand (MA-1-MIXED), nothing is near the 300 ms threshold (every median is under 105 ms).
On a larger six-species, five-rack stand, Money On and Money Off take about 290–300 ms, right at the threshold. About 70% of
that is server work: building a fresh Year-0 session and its 1.1 MB reply, then two fenced stand reads. The page's own share
is about 85 ms, with one 50–60 ms task (applying the new frame and rebuilding the 2.5D stand). This is not a small, clear
UI-layer cause, so **no code was changed**.

## Set-up

- Real GPU: headless Chromium with `CCF_ANGLE=gl`. WebGL renderer reported by the page:
  `ANGLE (Intel, Mesa Intel(R) UHD Graphics 630 (CFL GT2), OpenGL ES 3.2)`. Viewport 1920x1080, Release UI build.
- Script (committed, rerunnable): `Tools/MultiRackSitkaP1Lab/tests/polish-sweep-20261220/gpu-money-reread-measure.mjs`.
- One fresh `sitkap1-ui` server per run, started with `--multi-experiment=ma-1-mixed`.
- Each repetition is Money On, then Money Off, then Re-read, with 400 ms between steps. One warm-up repetition is run
  first and not reported. Then 5 measured repetitions.
- **Start:** the in-page click on the control the player uses. That is `#economy-toggle-confirm` in the Money dialog (the
  dialog is opened first and is not timed), or `#reread`.
- **End:** the page is idle (no busy flag), the expected state is shown (Money mode), the stand view has drawn after the
  click with no loading veil, and two more animation frames have run, so the new frame is on screen.
- **Server time:** the union of the `api/` request intervals inside the step (Resource Timing, request start to response
  end, on localhost). **Page time** = wall clock − server time.
- **Main thread:** the CDP `Performance.getMetrics` `TaskDuration` change. **Long tasks:** tasks of 50 ms or more, from a
  `PerformanceObserver`.

Commands (lab root `Tools/MultiRackSitkaP1Lab`, each run on its own):

```bash
export NODE_OPTIONS=--no-warnings CCF_ANGLE=gl CHROMIUM=/usr/bin/chromium-browser DOTNET=$(command -v dotnet)
timeout 180s node tests/polish-sweep-20261220/gpu-money-reread-measure.mjs 1920x1080 --reps=5
timeout 180s node tests/polish-sweep-20261220/gpu-money-reread-measure.mjs 1920x1080 --reps=5 --stand=custom-5rack
```

`--stand=custom-5rack` builds the custom-builder E2E's CWB-01 woodland through `api/multi/woodland/new`, then reloads the
page. That woodland is 80 x 70 m with 5 racks at 1500 stems/ha, mixed Sitka 50 / oak 20 / beech 10 / Scots pine 10 /
birch 5 / alder 5 (649 living stems). A stand with 3 or more racks takes the page's lane-read path
(`refreshMultiStandFrame`: a fenced overview read, then a lanes read). MA-1-MIXED has 2 racks and 244 living stems, and
takes the two-rack path.

## Timings (ms, 5 repetitions, min / median / max)

### MA-1-MIXED (2 racks, 244 living stems)

| Step | Wall clock | Server | Page | Main thread | Longest task | Requests |
|---|---|---|---|---|---|---|
| Money On | 74.4 / 81.9 / 96.9 | 34.1 / 36.5 / 43.9 | 40.3 / 44.6 / 53.0 | 51.4 / 56.8 / 72.0 | none ≥ 50 | `economy/session` (418 KB), sometimes `year/preview-review` |
| Money Off | 74.2 / 97.6 / 109.3 | 33.6 / 42.3 / 45.8 | 40.6 / 60.5 / 67.0 | 51.5 / 69.7 / 82.2 | none ≥ 50 | `economy/session` (414 KB) |
| Re-read | 59.9 / 102.3 / 144.1 | 14.5 / 31.9 / 33.9 | 45.4 / 68.5 / 129.3 | 38.9 / 56.3 / 75.4 | none ≥ 50 | `multi/view` (414 KB), `year/preview-review` |

The largest Re-read wall time (144 ms) is mostly waiting for the next animation frames: main-thread time stays below 76 ms
and there is no long task.

### Custom five-rack mixed stand (5 racks, 649 living stems)

| Step | Wall clock | Server | Page | Main thread | Longest task |
|---|---|---|---|---|---|
| Money On | 288.7 / 293.7 / 313.5 | 194.7 / 210.0 / 228.0 | 83.7 / 85.2 / 94.0 | 108.4 / 122.8 / 133.3 | 51 / 53 / 61 |
| Money Off | 276.3 / 287.8 / 306.3 | 197.6 / 202.2 / 221.3 | 76.7 / 85.0 / 93.6 | 104.7 / 118.6 / 129.5 | 50 / 54 / 60 |
| Re-read | 158.9 / 176.4 / 208.3 | 98.6 / 104.4 / 142.6 | 55.0 / 65.7 / 72.8 | 71.2 / 77.5 / 85.8 | 0 / 51 / 59 |

Median time per request (Money On; Money Off is within 5 ms):

| Request | Duration | Of which waiting for the server | Size |
|---|---|---|---|
| `economy/session` (fresh Year-0 session) | 111.5 | 109.6 | 1.11 MB |
| `multi/stand` overview (fence) | 9.5 | 8.7 | 54 KB |
| `multi/stand?lanes=…` (all racks) | 85.2 | 84.6 | 163 KB |
| `year/preview-review` (not every repetition) | 10.6 | 9.8 | 239 KB |

The single long task (50–61 ms) starts 206–245 ms after the click, just after the lanes read returns. It is the page
applying the composed frame and rebuilding the 2.5D stand for 649 stems.

An earlier run on the same stand, during development and on the same code, gave these medians: Money On 301.9, Money Off
303.4, Re-read 190.5 ms, with the same split (server 218 / 221 / 120 ms). So the five-rack Money switch sits right at the
300 ms line, varying by run.

## Cause

1. **Server work makes up most of the pause on larger stands.** `api/multi/economy/session` builds a fresh Year-0 session and
   serializes its whole frame (1.1 MB for five racks) in about 110 ms. The page then runs its normal fenced read for stands
   with 3 or more racks: an overview (about 9 ms), then the racks (about 80–85 ms). The two reads run one after the other by
   design, because the lanes request carries the overview's fence (`fetchMultiStandCFence` in `src/Ui/multi/api.js`).
2. **The page's own work is about 85 ms.** Most of it is one 50–60 ms task that applies the new frame and rebuilds the stand
   scene. The rest is parsing replies and two animation frames. There is no repeated work, layout thrashing or idle wait to
   remove in `src/Ui/multi/**`.
3. **On MA-1-MIXED there is no pause.** Its medians are 82–102 ms.

## Decision

The rule was: fix only if the pause reproduces (300 ms or more) and has a small, clear UI-layer cause inside
`src/Ui/multi/**`. The two-rack stand is far below 300 ms. The five-rack stand sits at the threshold, and about 70% of its
time is server work. **No product code was changed for item 4.**

## Possible follow-up (outside this fence; not done)

For stands with 3 or more racks, the page discards the 1.1 MB `economy/session` reply and reads the stand again through the
fenced overview and lanes reads. If the server returned a slim reply (fence and economy only) when the page will re-read
lanes, that would save serializing and parsing about 1 MB, perhaps 30–60 ms of the 110 ms (an estimate; not measured). That is an API change in
`src/Ui/MultiApi.*.cs` or Core, so it is outside this task's fence. It is logged here for the owner.
