# Implementation handoff — CCF-2D-UI-REDESIGN-20261202 (Lane E)

**Status: IMPLEMENTED · VERIFIED FOR FEATURE SCOPE (builder-run checks only) · NOT INTEGRATED · OWNER ACCEPTANCE PENDING.**
No merge was performed. No PR, review branch or other ref was created. Independent review has not happened yet.

| Item | Value |
|---|---|
| Task | CCF-2D-UI-REDESIGN-20261202 — spacious Work Plan overlay, graphical History / Then vs. Now, natural Option E deadwood |
| Builder | Claude Opus 5.5 (`claude-opus-5-5`), single writable session, no child agents |
| Worktree | `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UIRedesign-20261202` |
| Branch | `feat/multi-2d-ui-redesign-20261202-v1` (only ref pushed) |
| Base | `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` (`origin/integration/2d-sim`) |
| Commits | `27e07940` lane admission · `f4a692cc` spec quartet · `ac028d76` implementation + targeted tests · this handoff commit (its SHA is reported to the coordinator; a file cannot contain its own commit SHA) |
| Verified source commit | `ac028d76` (the handoff commit adds only this file and the executable bit of `run-ui-redesign.sh`) |
| Specification | `specs/multi-2d-ui-redesign-v1/` (spec, plan, tasks, checklists/requirements) |
| Approval recorded | "Owner-approved via orchestration dispatch 2026-12-02; approval covers R1–R15 as dispatched. Not a signature." |

Approval note: packet §4 says the builder must not mark the quartet APPROVED on the owner's behalf. The dispatch prompt recorded an
explicit owner approval and authorised the APPROVED marking on that basis. The spec says so in its header. It is not an owner signature,
and owner acceptance of this implementation is still pending.

## Changed files (20 against `19a35db0`)

| # | Path | Kind |
|---|---|---|
| 1 | `Docs/Handoffs/MultiRack-Simulation-20261202/ui-redesign/LANE-ADMISSION.md` | doc (coordinator terms) |
| 2 | `Docs/Handoffs/MultiRack-Simulation-20261202/ui-redesign/IMPLEMENTATION-HANDOFF.md` | doc (this file) |
| 3–6 | `specs/multi-2d-ui-redesign-v1/{spec.md,plan.md,tasks.md,checklists/requirements.md}` | spec |
| 7 | `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.History.cs` | read-only projections (+ DTOs) |
| 8 | `Tools/MultiRackSitkaP1Lab/src/Ui/MultiRoutes.cs` | 2 read-only POST API routes |
| 9 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/api.js` | `readOnlyPost` helper |
| 10 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/main.js` | overlay wiring, Escape layer, History clicks, MapFrame stem fields |
| 11 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/contract.js` | documents new read-only frame fields |
| 12 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js` | Option E deadwood geometry, `dressSnag` removed |
| 13 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` | overlay, metrics, tables, charts, bars, deadwood (no trailing LF kept) |
| 14 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html` | `#pane-plan` restructure (IDs kept), backdrop, History button, Option E symbols |
| 15 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/time-history.js` | timeline loader, overview charts, year breakdown |
| 16 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js` | compact rows, metrics, projection, commitment bar, overlay state |
| 17 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/store.js` | presentation state fields + reset |
| 18 | `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/runner.js` | graphical Then vs. Now, optional genuine competition |
| 19 | `Tools/MultiRackSitkaP1Lab/tests/ui-redesign/drive-ui-redesign.mjs` | targeted Playwright driver |
| 20 | `Tools/MultiRackSitkaP1Lab/tests/ui-redesign/run-ui-redesign.sh` | runner (server start/stop, both viewports) |

`MultiApi.View.cs` (in the fence) was not changed. No new JS module, static asset route, EmbeddedResource, hook slot or package.

## Requirement results

Evidence IDs refer to gate lines in `run.log` of the final matrix (below). Every browser gate passed at both 1920×1080 and 1280×720.

| Req | Status | Evidence / notes |
|---|---|---|
| R1 Spacious overlay | VERIFIED FOR FEATURE SCOPE | R1-a 82.0 % width centred, dimmed backdrop; R1-b 14 rows / 2 racks visible, no covered Remove; R1-c 6 metrics + commitment bar on screen; R1-d all 10 IDs exactly once; R1-e backdrop takes map clicks. Same `#pane-plan` node, no second mount. With a lesson card on screen the overlay starts right of the card (R6-c), a documented adaptation. At 1280×720 the body scrolls only for notes/receipt below the tables. |
| R2 Compact summary | VERIFIED FOR FEATURE SCOPE | R2-a metrics equal engine display strings; R2-b minimum-fee note follows `minimumJobFloorApplied` and shows `economy.minimumHarvestFloorDisplay` (€2,500.00 in the run); R2-c Money Off shows "Not quoted", no €0. Labour, materials, retained timber, assortments and affordability issues stay in the existing quote panel inside "Quote details"; an ineligible quote's verdict is also shown in the commitment bar. |
| R3 Projected basal area | VERIFIED FOR FEATURE SCOPE | R3-a page = `POST api/multi/plan/projection` (58.6 → 54.2 m²/ha for 14 trees); R3-b no revision/year change; R3-c stale fence 409; R4-c projection updates after Remove. Uses `WoodlandStandSummaries.Compute` (total-area denominator) and `WorkRules.Summarize`; approved set when approved, else pending. "Projection unavailable" while loading, stale or refused. |
| R4 Grouped rows | VERIFIED FOR FEATURE SCOPE | R4-a disposition click → server `economy/disposition`, quote refreshed; R4-b row = label, species, DBH, disposition, executor, Remove; R4-c Remove; R4-d Prune row kept beside Fell rows. Visible disposition words are short (Sell / Keep / Deadwood); each button's accessible name and tooltip carry the full option name. Identity is `areaId` + engine tree id. |
| R5 Commitment bar | VERIFIED FOR FEATURE SCOPE | R5-a Execute hidden before approval; R5-b approval locks editing, quote frozen; R5-c Execute opens the existing confirmation dialog, Back changes nothing, Confirm executes with year unchanged; R5-d Cancel uses the existing command (orders not restored). No "Return to draft". |
| R6 Tutorial & focus | VERIFIED FOR FEATURE SCOPE (partial a11y, see issues) | R6-a close button / Escape / backdrop never change the plan; R6-b focus returns to the opener; R6-c gold highlight lands on the real `#approve` inside the overlay while the card stays on top. `planControl()`/`viaPane()` and tutorial checks unchanged. **No Tab focus trap** (see unresolved issues). |
| R7 Overview default | VERIFIED FOR FEATURE SCOPE | R7-a new woodland opens on overview ("only the starting year is recorded"); R7-b 6 charts over Years 0–16, 17 year columns, thinning marked for executed years 0 and 6 only. |
| R8 Timeline projection | VERIFIED FOR FEATURE SCOPE | R8-a living stems and area-weighted BA equal `history/year` recorded values for Years 3, 9, 16, and Year 0 matches the work receipt; R8-b foreign session 409; R8-c History never mutates; R8-d delayed in-flight response discarded after Advance (see note on request count). Fence-validated, one snapshot under `multiHost.SyncLock`, `startYear`/`maxYears` pagination (≤200). Existing index/year/economy-year endpoints unchanged. |
| R9 Data truth | VERIFIED FOR FEATURE SCOPE | R9-a "Quadratic mean DBH" with explanation, never "average DBH"; R9-b money series only from recorded settlements; regeneration labelled as an abundance index. Money Off: "Not recorded", never €0. Current deadwood is a single CURRENT reading. |
| R10 Year breakdown | VERIFIED FOR FEATURE SCOPE | R10-a thinning year: paired bars (start / after work / observed Y+1), Work Executed Y vs Observed Y+1, existing detail cards under "Detailed records…"; R10-b quiet year; R10-c "Observed Year 17 has not happened yet"; R10-d "← Overview" in one action. |
| R11 Then vs. Now | VERIFIED FOR FEATURE SCOPE | R11-a bars for the captured focal tree with actual years ("Then · Yr 0", "Now · Yr 3"); the original table is kept in "All readings". |
| R12 Competition capture | VERIFIED FOR FEATURE SCOPE | R12-a honest text; R12-b snapshot without competition shows "Earlier competition not recorded", schemaVersion 1 unchanged; R12-c with the focal tree read now: Then 5.461 vs Now 4.586, both `currentTotal`. Only `currentTotal` stored, only for the same rack/tree under a matching competition tag and unchanged committed stand (session, year, annual and work revision). |
| R13 Option E style | VERIFIED FOR FEATURE SCOPE | R13-a snag symbol stays vector after async art load; stump has no cross (R14-a). Inline SVG only. |
| R14 Physical dimensions | VERIFIED FOR FEATURE SCOPE (with disclosed proxies) | R14-a snag reach < former crown radius, 0 snag shadows, 0 crosses; R14-b stump diameter = dbhCm/100 (0.349 m drawn for 34.9 cm); R14-c fallen stems carry recorded diameter + height proxy, 91 wind-rotated, no duplicates; R14-d drawn snag/log ID sets equal the active Standing/Fallen records exactly; R14-e geometry scales with zoom (log 535 → 811 px at 1920); R14-f Habitat lens. |
| R15 Renderer seam | VERIFIED FOR FEATURE SCOPE | Nine-method interface untouched; `renderer-svg.js` still imports no `store.js` (module graph PASS); R15-a single- and multi-rack maps; R15-b legend samples. |
| P1–P14 preservation | Spot-checked | P2 card minimise/restore, P3 gold highlight, P4 three-page intro, P5/P6 crop gate + Fell this tree, P8 ring 0.46 ordinary / 1 selected; Woodland/Trees tabs and "Rack" wording unchanged by source inspection. Not every P item has a browser gate (see "not verified"). |

## Gates actually run

| Gate | Command | Result |
|---|---|---|
| P0 reference | copied `.p0ref` read-only from the integration worktree; 4 checks (csproj pin, DLL sha256, `.sha256` record, provenance) | all `9a99f781…4b3`, PASS |
| Debug build (clean) | `~/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug --nologo --disable-build-servers --no-incremental` after removing `src/Ui/bin/Debug` and `src/Ui/obj/Debug` | PASS, 0 warnings / 0 errors |
| Release build (clean) | same with `-c Release` | PASS, 0 warnings / 0 errors |
| Module graph | `node build/2d-gate/module-graph.mjs <out.json>` from the lab root, gate file unmodified | PASS (26 modules, acyclic) |
| File fence | `git diff --name-status 19a35db0` classified against packet §5 | PASS — 20 files, all in fence, none protected or read-only |
| Protected paths | rules of `build/2d-gate/protected-paths.txt`; wwwroot tree id | PASS; `dabdbd7f…` = pinned |
| Frozen anchors | `build/2d-gate/frozen-anchors.json`: every `sourceChecks` regex at HEAD vs base vs pinned sha; `build/` diff | PASS for anchors 1–6 and 8; `build/` unchanged. Anchors 7 and 9 are runtime stdout anchors: not re-run (no Core/test file changed; not requalified). |
| Browser matrix | `tests/ui-redesign/run-ui-redesign.sh <evidence>` (both viewports, all phases) | **108 PASS / 0 FAIL** |

Tool versions: .NET SDK 8.0.134 at `~/.dotnet` (global.json pins 8.0.133 with `rollForward: latestPatch`), Linux node v26.14.0
(`/home/jer/.local/share/vite-plus/bin/node`), Playwright 1.65.2 (`/home/jer/.npm/_npx/705bc6b22212b352/node_modules/playwright`),
Chrome for Testing 159.0.8154.6 (`~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`, headless). TMPDIR was
`/home/jer/.ccf-orch/tasks/CCF-2D-UI-REDESIGN-20261202/tmp` (outside the repository).

Reproduce: build Debug, then
`NODE=$(command -v node) PLAYWRIGHT_MODULE=<playwright>/index.mjs CHROMIUM=<chrome> tests/ui-redesign/run-ui-redesign.sh <evidence dir outside repo>`.
Each viewport uses a scratch fixture copy and scratch `XDG_DATA_HOME`; capability URLs are redacted from `run.log`.

## Browser evidence (outside the repository)

Directory: `/home/jer/.ccf-orch/tasks/CCF-2D-UI-REDESIGN-20261202/evidence/final-ac028d76/`
(`run.log`, `summary-1920x1080.json`, `summary-1280x720.json`). Screenshots, each at `1920x1080-` and `1280x720-` prefixes:
`plan-overlay-14-pending.png`, `plan-overlay-approved.png`, `plan-execute-confirm.png`, `plan-overlay-mixed.png`,
`plan-overlay-money-off.png`, `history-empty.png`, `history-overview.png`, `history-year-thinning.png`, `tutorial-plan-overlay.png`,
`tutorial-then-now.png`, `deadwood-map-fit.png`, `deadwood-map-zoomed.png`, `deadwood-habitat-lens.png`, `deadwood-legend.png`
(28 PNG files).

Console / network: 0 console or page errors and 0 failed requests or unexpected HTTP errors at either viewport (gates CONSOLE and
NETWORK; deliberate 409 refusals are excluded by design). Server stderr was empty.

Scenarios: Work Plan on a 40 m × 40 m two-rack Forest Maker woodland (the tutorial starter recipe) with Money On, 14 real pending Fell
orders (7 per rack), and a Money Off copy; History on the same recipe run to Year 16 with executed thinning in Years 0 and 6;
tutorial via the real opening dialog and lesson 1; deadwood on preset `fm-064-sitka-edge-broadleaves-v1` with standing deadwood and
windthrow on, three felled trees (one left as deadwood), run to Year 20 (78 standing snags and 114 fallen records across the two racks
shown; windthrow in Year 20).

## Historical data limitations (R9)

- The annual record stores per-rack `QuadraticMeanDbhCm`, not arithmetic average DBH. History shows "Quadratic mean DBH"; a historical
  arithmetic average would need persistence/data expansion (out of packet).
- Whole-woodland figures are server-side display aggregates of recorded per-rack values: basal area weighted by rack area; quadratic
  mean DBH pooled as √(Σ nᵢ·qmdᵢ² / Σ nᵢ). Labelled DERIVED next to RECORDED.
- "Start of Year Y" is the recorded state after the annual step ending in Y (Year 0: the first work receipt's "before", else the first
  annual step's "before"). "After work" exists only in years with executed Fell work (last receipt's "after").
- Natural regeneration is the engine's abundance index summed over species and racks (not seedling counts); null when not recorded.
- Timber sold / felled-left-as-deadwood volumes and timber income come only from recorded settlements (Money On). Money Off: not recorded.
- Deadwood added by natural death is shown as recorded natural-death counts; deadwood returned to the forest floor is not recorded by
  year; current deadwood is one CURRENT reading.

## Deadwood dimension assumptions (R14)

- Stem diameter = recorded `dbhCm` / 100 (unit conversion in `main.js`), for felled stumps, standing snags and fallen stems.
- Fallen stem length = recorded pre-fall `heightM` of the same tree, a **disclosed proxy** (`data-length-source="height-proxy"`); no log
  length is recorded. The stem lies from the stem base along the recorded wind bearing (or the previous default orientation when no
  bearing exists), tapering to ~28 % at the tip. Stems can extend past a rack edge, as a fallen tree would.
- Snag branch footprint is **symbology**: stem radius + min(0.75 m, 0.6 × recorded crown radius). No retained snag height, broken top
  or volume is invented. Branch stubs and lichen on fallen stems are seeded per id (decoration only).
- Missing tree record (rack not loaded) → schematic fallback marked `data-stem-dims="unavailable"` (0 occurrences in the runs).
- Click/hit targets are unchanged Core values (snag hit disc = former crown radius, stump 0.35 m); visible geometry was not enlarged.

## Unresolved issues and limitations

1. **No Tab focus trap** in the Work Plan overlay: the backdrop blocks pointer input, focus moves to the heading on open and returns on
   close, but Tab can reach controls behind the overlay. Recommended small follow-up.
2. **R8-d request count:** the delayed-route check logged 1 delayed timeline request, not 2. The pass is based on the end state (the
   drawer shows Year 0–17 and the stored series ends at Year 17 after an Advance during the delay); the discard path is also visible by
   inspection (`req`/key re-check after every await). A reviewer may want a stricter probe.
3. **Fully decayed deadwood** (`CompleteBreakdown`) did not occur by Year 20 in the scenario, so the "no ghost after full decay" path is
   verified by inspection only (unchanged filters in `main.js`).
4. **Fallen stems at true length are visually prominent** (15–29 m lines across racks). This follows the owner's physical-size rule
   with the height proxy; owner may want to review the look.
5. **Stumps are tiny at fit zoom** (≈3–6 px). Correct at physical size; visible when zoomed.
6. The unused `icons/deadwood.png` is still fetched by the existing art loader (it no longer replaces the snag).
7. The two new API routes are JSON routes in `MultiRoutes.cs`; the hard rule against adding a "route" was read as the static
   module/asset route that a new JS module would need (packet §5). The packet explicitly requests `POST api/multi/history/timeline`.
8. Their 409 refusals return `{fence, refusal}` without a view (lighter than the existing history refusals); the page never applies them.
9. The overlay is driven by `body[data-plan-overlay]`; it also closes when the inspector collapses or blank start returns.

## NOT verified (not run, with reasons)

- `build/2d-gate/selftest.sh`, the full `build/2d-gate.sh`, Unity, legacy smoke scripts (`tests/ui-smoke*.sh`), Core.Tests and
  Phase1.Save.Tests: **NOT RUN** by instruction (no `src/Core/**` change).
- Existing browser suites (`tests/fullscreen-layout-ui`, `floating-tutorial-ux`, `tutorial-part1-ui`, `tutorial-flow-fix`,
  `phase1-time-history-ui`, `map-ring-polish`, standing-snag/deadwood drivers, `s0c-parity`): **NOT RUN**. Some are likely affected by
  intended DOM/visual changes: `#execute`/`#cancel-approved` moved from `#approved-box` into the commitment bar; the Work Plan is now an
  overlay; History opens on charts (detail cards are under a `<details>`); snag `use` width is no longer 2 × crown radius;
  `.stump-x` and the old `stump-disc` circles are gone; Fell rows are table rows, not `li` items.
- Windows/Edge, other browsers, non-desktop viewports, screen readers: not tested.
- Anchors 7 and 9 (runtime stdout fingerprints): not requalified; no Core or Core test file changed.
- Owner visual acceptance of the Option E art and overlay styling: pending.
- Independent review: not done (to be dispatched by the coordinator against the pushed candidate).
