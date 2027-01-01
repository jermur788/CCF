# Review of repair 1: compass position, lesson cards and Escape wording

- Candidate: `15f40dbee6ae6bb3c36167344de506719251f27b` (`fix/multi-2d-small-ui-fixes-20270101`)
- Before the repair: `4d34a7617a9ffd101bd8e36dc194af0113a4fc8b`
- Base: `8635fbc8c7bd610531751663341767cc8f0c9d4d` (`integration/2d-sim`)
- Prior review: `REVIEW.md` at `b5a5bc607b8d1bdc3a42cbdf0d89df123579a6fe`
- Reviewer: fresh, independent, different model family from the builder

## Verdict: APPROVED

F1, F2 and F3 are closed. There are no blocking findings. The layout change is visual, so it still needs the owner's look
before it is merged.

## Prior findings

Paths are under `Tools/MultiRackSitkaP1Lab/`.

| Finding | Status | Measured |
|---|---|---|
| F1, tools cover lesson text | Closed | Quote step at 1024 x 768 and 1024 x 600: Plant covered the card by 72 x 33 px before the repair, now 0. At 1200 x 768 the 9 px overlap is gone. The Scenario 1 Year 8 planting step really did have the fault (72 x 30 px) and is now clear |
| F2, driver could not see F1 | Closed | The new `lessons` run fails on `4d34a7617` in 43 of 70 layouts, and `planting` in 3 of 24. Both pass on the candidate |
| F3, display row moved at 1280 x 720 with the Encyclopedia open | Closed | The display row is back at its base position (y = 618, was 593) |

## The repair as new code

- **Measured height (`src/Ui/multi/main.js:5257-5261`).** The card does not affect the tool row, so there is no feedback loop.
  No ResizeObserver or page errors appeared. Sizes settled within one frame and were the same when widening and narrowing
  from 700 to 1600 px. Before the first measurement, or with the row hidden, the 48 px minimum applies. Moving from Scenario 2
  to Free Play restored the normal card height.
- **Map credit (`src/Ui/multi/multi.css:1623-1627`).** With the credit line forced visible, the card clears the tool row at 1024,
  1280 and 1920 px. At 1280 and 1920 px it matches the state before the repair; at 1024 px that state still overlapped.
- **Encyclopedia open (`src/Ui/multi/multi.css:2520-2523`).** At 1440 x 900 and 1920 x 1080 every measured control matches the base.
  At 1280 x 720 only Plant and Spot Clear move, and only where the base cut one off at the left edge. Tab still goes Plant,
  Spot Clear, then the display buttons. Visually that is top row first, then left to right, so it still makes sense.
- **Lesson cards at 1024 x 600.** The lesson body is 331 px high in Scenario 2 (377 on base) and 335 px on the planting step in
  Regeneration. Every card tested scrolled to its end, and every button and link could be reached.
- **Edited tests.** Neither is weakened. `playtest-fixes.test.mjs` now checks the new formula, including the 48 px minimum, and the
  measurement line. The painting driver's Year 8 helper moved to `tests/shared/` with an identical body.

## Notes, no action needed

1. When the side panel is expanded at 1024 px in Regeneration, or the window is shrunk to that size, the tools overlap the
   card for one painted frame (33 px and 10 px). It then clears. `main.js:5260` waits one frame on purpose.
2. At 1024 to 1152 px with the Encyclopedia open, the Active Rack label and Reduce crown opacity still run off the left edge.
   The base does the same, and Plant and Spot Clear are now reachable there.

## Checks run

| Check | Result |
|---|---|
| Release build: candidate, base, `4d34a7617` | 0 warnings, 0 errors each |
| `build/2d-gate/module-graph.mjs` | PASS, 63 modules |
| Tool-wording and mark-wording tests | PASS, 0 failures |
| `playtest-fixes.test.mjs` | 25 passed, 0 failed |
| `tests/inspect-cell-layout/drive.mjs` | PASS |
| `tests/stand-map-compass-20270101/drive.mjs` | PASS: hillside 240, guided 8, builder 16, lessons 70, planting 24 |
| `tests/s1-paintings-20261229/drive.mjs` | PASS |
| Reviewer probe on all three revisions | 245 lesson layouts each at 7 sizes, plus 16 widths per lesson and frame-by-frame transitions; no page errors |
| Floating tutorial, Stage 1 polish and December 17 playtest browser drivers, 1280 x 720 | FAIL identically on base and candidate. The first two stop waiting for step `camera`; the third has the same 3 failures |

The wording files are unchanged since `4d34a7617`. No tutorial card text, `src/Core/Phase1/**`, Assets, Packages or
ProjectSettings changed.

## Not tested

- Touch, browser zoom, other browsers, Windows and a real screen reader. Tab order was read from page order, not by pressing Tab.
- A live map credit line; its text was inserted for the measurement.
- The three failing legacy drivers beyond the point where they stop, full regression suites and Unity.
