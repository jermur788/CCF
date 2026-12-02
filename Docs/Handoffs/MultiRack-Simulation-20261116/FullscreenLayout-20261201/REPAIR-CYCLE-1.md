# Full-Screen Map-First Layout — Repair Cycle 1 (of max 1)

- **Branch:** `feat/multi-2d-fullscreen-map-layout-20261201-v1`
- **Repaired from:** `2bc5876370fa431c584d498c26c0f245600b5527` (base `901a8b3f525159fa78da5daa7f762c6a0a646944`)
- **Trigger:** independent review verdict **NEEDS CHANGES**, with three reproduced blockers and four should-fix items.
- **Scope:** only the items below. Not changed: horizontal-rack rotation, pad direction letters, the no-grass-gap decision,
  tutorial `controls.js` wording, inspector widths, and the thresholds of the 8 layout gates. No JS maths, Core, API or
  save-schema change.

## Blockers

All three are the same defect: a raw engine tree ID (`MA-C-0001`) printed as visible text. R6 says it must not be. Each fix
uses the store's existing `treeLabel()` helper (`store.js:372`). No second formatter was added.

| ID | Reviewer location | Fix (file:line after repair) |
|---|---|---|
| B-1 | `panels/work-plan.js:268` felling-dispositions table printed `d.treeId` | `panels/work-plan.js:268`: now `treeLabel(d.treeId)`, the same as `panels/time-history.js:568` |
| B-2 | `panels/work-plan.js:290` non-harvest table printed `l.kind + ' ' + l.targetKey` (`Prune MA-C-0002`) | `panels/work-plan.js:290`: `l.kind === 'Prune' ? treeLabel(l.targetKey) : l.targetKey`. Other target keys (a ClearUndergrowth `col,row` cell, planting order IDs) are not tree IDs, so they are left as they were. |
| B-3 | `tutorial/runner.js:257-258` Then-vs-Now caption and header printed `snap.treeId` | `tutorial/runner.js:257-258`: now `treeLabel(snap.treeId)`. `treeLabel` added to the existing `../store.js` import (`runner.js:13`). The module graph is still acyclic. |

**Audit of `#pane-plan` for other raw tree IDs.** I checked every element inside `#pane-plan` in `multi.html`: the plan
steps, salvage, economy quote, pending/approved boxes, plan scope and receipt. One more raw ID was printed there, in an
accessible name rather than as visible text: the executor button group's `aria-label` (`Executor for Prune MA-C-0002`,
`panels/work-plan.js:102`). It now uses the same `kind === 'Prune' ? treeLabel(...)` rule. Every other tree ID in the pane
is in a `data-*` attribute, a focus key, or a lookup.

## Should-fix

| ID | Fix |
|---|---|
| S-1 | `panels/time-history.js:577-580`: ledger references of the form `Prune:<treeId>` now show as `Prune R3-2`. Other references (`harvest-variable`, `harvest-minimum-floor`, `<species>:<grade>`, planting/material keys) are unchanged. From the Core sources (`EconomyQuoteCalculator.cs:339-387`, `MultiAreaContinuation.Commands.Economy.cs:151-180`), Prune is the only order kind whose target key is a tree ID. |
| S-2 | `tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs:515-547`: new gate **M1**. With Money On, the driver queues a Prune and a Fell in Rack 3 through the API and reloads. It opens the Work Plan, waits until both the *Felling dispositions* and *Non-harvest labour* tables are present, and requires 0 visible texts matching `/\bMA-[A-Z0-9]+-\d+\b/` in `#pane-plan`. It does the same for the History drawer. M1 fails if either order could not be queued. |
| S-3 | `multi.css:1198-1199`: under `@media (max-width: 1599px)`, which is the existing breakpoint that sets the 290 px inspector, `.workspace.fullscreen .comp-head` may wrap (`white-space: normal; align-items: end; line-height: 1.15`). At 290 px the header now reads `Tree · DBH · CI` / `share` · `Distance` · `Crowding`, with no overlap. At 1920×1080 (320 px) the rule does not apply. The reviewer cited `multi.css:1631`, but the file has 1222 lines; the colliding rule was the fullscreen `.comp-head` grid at `multi.css:1194-1196`. |
| S-4 | `tests/fullscreen-layout-ui/run-fullscreen-layout-edge.sh` is now committed as mode `100755` (`git update-index --chmod=+x`). |

`multi.css` still has no trailing newline.

## Money-On leak: before / after (the reviewer's path)

The same new M1 gate was run against both versions. Prune and Fell queued, Money On, Work Plan open:

- **Before** (`src/` at `2bc58763`, rebuilt; only the new driver applied): `FAIL [1280x720] M1 … #pane-plan 100 visible
  texts, 2 raw IDs ["MA-C-0002","Prune MA-C-0001"]; History drawer 0 raw IDs []`. This reproduces B-1 and B-2 exactly.
- **After** (repaired `src/`): `PASS [1280x720] M1 … queued Prune yes + Fell yes; #pane-plan 100 visible texts, 0 raw IDs
  []; History drawer 0 raw IDs []`.

## Re-run gates (repaired code)

- Build: `$HOME/.dotnet/dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Debug --no-incremental` →
  `Build succeeded. 0 Warning(s) 0 Error(s)`.
- Module graph: `MODULE-GRAPH PASS: 26 modules, acyclic, all reachable from main.js, 1 module script tag`.
- Driver (`run-fullscreen-layout-edge.sh`, headless Edge over CDP): **17 PASS, 0 FAIL, OVERALL PASS**.

| Gate | 1920×1080 | 1280×720 |
|---|---|---|
| G1 Map Height | PASS: map 1080/1080 = 100.0% | PASS: map 720/720 = 100.0% |
| G2 Map Width | PASS: open 1600/1920 = 83.3%, inspector 320 px; collapsed 100.0% | PASS: open 990/1280 = 77.3%, inspector 290 px; collapsed 100.0% |
| G3 Horizontal Rack & Ruler | PASS: racks 1444×289, stacked, 0 label/pill overlaps | PASS: racks 859×172, stacked, 0 overlaps |
| G4 Compact Floating Nav | PASS: 138×106 px (max 160×110), 7/7 controls | PASS: 138×106 px, 7/7 controls |
| G5 Short Tree Label | PASS: raw IDs map 0, competitors 0, header 0, Work Plan 0 | PASS: same, all 0 |
| G6 Minimal Species Hover | PASS: "Sitka spruce · R3-114", one line, 27 px | PASS: "Sitka spruce · R3-108", one line, 27 px |
| G7 Core Interaction | PASS: select/Crop toggle/mark 2/Approve/Execute → 2 felled; errors 0, CSP 0, 404/5xx 0 | PASS: same, all 0 |
| G8 Zero Completed-Work Clutter | PASS: 0 texts after Execute and after Year 1; 2 stumps as symbols | PASS: same |
| M1 Money-On raw IDs (new, S-2) | runs once, after both viewports | PASS: Prune + Fell queued; `#pane-plan` 0 raw IDs; History 0 |

The redacted run log, the summary JSON, the module-graph log and the four screenshots in `evidence/` were replaced with this
cycle's run. Outside the repository, the same set is in `CCF-Multi-2D-FullscreenLayout-Evidence-20261201/cycle1/` and the
before-run is in `…/cycle1-before/`. In the 1920×1080 set, `panel-collapsed` and `tree-hover` are byte-identical to the
previous capture. That is expected: nothing in those views changed.

## Still not verified

- **Tutorial Then-vs-Now (B-3) was not exercised in a browser.** The table only renders inside a lesson with a saved
  snapshot. The fix was checked by code inspection and by the module-graph/build gates, not visually.
- **Prune ledger reference (S-1) was not exercised in a browser.** It appears in the History drawer only after an executed
  Money-On plan with contractor Prune labour. M1 scans the History drawer, but in M1's state there is no executed year, so
  that row is not present. The fix was checked by code inspection only.
- At 1920×1080 the M1 check was not run (it runs once, at the last viewport). The changed lines do not depend on viewport.
- Headless Edge only; the limits listed in `IMPLEMENTATION-HANDOFF.md` §7 still apply.
