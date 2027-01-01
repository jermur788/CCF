# Review: compass position and Escape wording

- Candidate: `4d34a7617a9ffd101bd8e36dc194af0113a4fc8b` (`fix/multi-2d-small-ui-fixes-20270101`)
- Base: `8635fbc8c7bd610531751663341767cc8f0c9d4d` (`integration/2d-sim`)
- Reviewer: fresh, independent, different model family from the builder

## Verdict: CHANGES REQUIRED

The wording is correct. The compass no longer covers the bottom bar. The same change now puts map tools over the Scenario 2
lesson card at 1024 x 768 and hides lesson text. That did not happen on the base.

## Findings

Paths are under `Tools/MultiRackSitkaP1Lab/`.

### F1. Medium, blocking: map tools cover the lesson card in Scenario 2 at 1024 x 768

`src/Ui/multi/multi.css:2252-2253` (the `min-height: 86px` and wrapping rules for `.map-tool-row`), against `--foot-space`
at `src/Ui/multi/multi.css:1623`.

The card height still reserves a 48 px tool row. The row is now 86 px, or two wrapped rows. The card can reach y = 650.
With Regeneration on, Plant and Spot Clear start at about y = 617. In the other lenses the display row starts at about y = 640.

To reproduce: open Scenario 2 at 1024 x 768, start a Scenario 2 lesson from Learn, then choose Regeneration.

- Timber lesson, step `s2-review-quote-approve`, as it opens: Plant and Spot Clear hide parts of two lines of the
  instruction ("is already approved without a Fell order, open" and "and click Edit plan (or Cancel approved plan)").
  In Woodland the display row clips the last visible line too.
- Opening "Why does this matter?" puts Plant over the text in 8 of the 9 steps reached (the quote step already had it).
- `s2-species-pace` as it opens: Plant overlaps the card by 72 x 33 px and Spot Clear by 35 x 33 px. Continue stays clear.
- Scrolling inside the card can bring the hidden text into view.

The base shows no covered lesson text in the same 9 steps. The overlap also occurs at 1200 x 768 (about 9 px) and
1024 x 600. It does not occur at 1280 x 720.

Needed: keep the card clear of the taller tool row whenever that row is used, for example by raising `--foot-space` under the
same condition. Check every state that wraps, including two lenses with Plant and Spot Clear (Scenario 1 Stage 3): in Free
Play that row starts at y = 620, above the same 650 card limit.

### F2. Low: the new driver cannot see F1

`tests/stand-map-compass-20270101/drive.mjs:20` and `:52-60`. It compares tools with `#tutorial-dock`, but Scenario 2 runs without a
lesson and Scenario 1 uses only its first short card. Add a Scenario 2 lesson at 1024 x 768 with a full-height card, in
Woodland and Regeneration. It must fail on this candidate.

### F3. Low: 1280 x 720 changes while the Encyclopedia is open

`src/Ui/multi/multi.css:2250-2254`. In Scenario 2 the display row moves up 25 px, leaving a gap, because space is reserved for
a compass that is hidden in that state (`multi.css:2518`). The brief asked for no change at this size. With Regeneration on,
the wrap is an improvement: Plant was off the left edge on the base (x = -100) and is now reachable. Keep the wrap and drop
the reserved height when the compass is hidden.

### Notes, no action needed

- At 800 px wide with the panel open, the Active Rack label is further off the left edge, while Contours is easier to reach.
  The bar was already under the panel at 700 to 900 px. All widths from 900 px up improved or stayed the same, apart from F1 and F3.
- At 1700 x 900 with the Encyclopedia open, the compass still covers part of the bar by 46 px. The base is identical.

## Checks run

| Check | Result |
|---|---|
| Release build, candidate and base | 0 warnings, 0 errors |
| `build/2d-gate/module-graph.mjs` | PASS, 63 modules |
| Tool-wording and mark-wording tests | 4 of 4 pass; the new wording test fails on base source |
| `tests/inspect-cell-layout/drive.mjs` | PASS |
| Compass driver, candidate | PASS: Scenario 2 240, Scenario 1 8, Free Play 16 layouts |
| Compass driver, base | FAIL as intended: Scenario 2 64 of 240 (1023, 1024, 1025, 1200 px), Free Play 8 of 16 (Plant off screen). Scenario 1 passes on base, so it is a control only |
| Reviewer probe, both builds | 768 layouts each, 20 sizes from 700 to 1920 px, 3 scenarios; no page errors |
| Reviewer collapsed-panel probe | 28 Scenario 2 layouts at 7 sizes; no new overlap |
| Reviewer lesson probes | F1 on candidate, clean on base |

With the Encyclopedia closed, 1280 x 720 and 1920 x 1080 matched the base in every Scenario 1 and Scenario 2 layout compared.
In Free Play one long run had the Overlays card 4 px shorter at 1280 x 720 with the panel collapsed. Four repeats on each build
in a fresh page were identical, so this is not treated as a finding.

The diff is five files, all in the lab. No change to tutorial card text, `src/Core/Phase1/**`, Assets, Packages or
ProjectSettings. `main.js:311` is unchanged. No names, handles or host paths were added.

## Not tested

- Scenario 1 Stage 3 at its real planting step (the risk in F1 is inferred from Free Play positions).
- The last two Scenario 2 timber steps, touch input, browser zoom, other browsers, Windows, and a real screen reader.
- Full regression suites and Unity.
