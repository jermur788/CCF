# Silviculture Calibration Workbench — Phase 2 hand-off

Branch `feat/multi-2d-calibration-workbench-p2-20261223`, base `fdc07a3967edda824a7738d28082cd73c81c1a45`
(origin/integration/2d-sim). Builder: Claude Opus 5.5 (high, fast mode). Only headless Chromium was used. Unity was not
opened, Windows was not used, and no paid model was called: chat used the mock provider only.

The final commit hash and the exact check lines on it are in the builder's return report. This file does not pin its own
commit.

## What Phase 2 adds

1. **Live What-If sliders.** Each slider is bound to a real .NET rule constant through an optional tuning record. The
   server sends every range, step, default and unit, and the server re-runs the real engine. JS holds no forestry maths.
2. **A second stand, a mixed-species one:** "Scenario 2 — Working Mixed Forest (720 living stems, 4 species)". Species
   appear on the map, in a legend, in the inspector, in Compare (a Species row) and in the explanations.
3. **Phase 1 limits that were parked:**
   - Habitat-replaces-Crop wording now appears in the status banner and in "What changed".
   - After a reload, chat follows the real current selection.
   - A wording guard for explanation order now runs on both stands.
4. **Layout:** a one-line What-If header in the map pane plus an inspector tab named "What-If". It is usable at
   1920x1080 and at 1280x720.

## What-If sliders

All four are in `src/Core/MultiArea/Calibration/CalibrationTuning.cs`. The live default always equals the production
constant it binds to.

| Key | Label | Binds to | Live | Range / step | Extend |
|---|---|---|---|---|---|
| `coverageRadiusM` | Crop Tree spacing: radial fallback radius | `CropCandidateSpacingCalibration.CoverageRadiusM` (radial fallback step and unsafe-stem step) | 7.0 m | 4.0–10.0 / 0.5 m | not affected |
| `cropTopDbhPercent` | Crop Tree min. trunk size: top % by DBH | `MarteloscopeCalibration.CropCandidateTopDbhFraction` | 20 % | 5–50 / 1 % | not affected |
| `strongerNeighbourRadiusM` | Competitor reach: stronger-neighbour radius | `CropCandidateSpacingCalibration.LocalRadiusM` | 3.2 m | 1.0–4.0 / 0.1 m | not affected |
| `habitatMaxPerRack` | Habitat strictness: per-rack cap | `HabitatCandidateCalibration.MaxPerRack` | 3 trees | 1–6 / 1 | not affected |

- **Extend.** The page says: "The Extend preview always uses the live game rules: none of the What-If sliders changes it."
  The API test confirms the Extend read-out stays identical while sliders move.
- **Range limit.** The largest stronger-neighbour reach (4.0 m) is no bigger than the smallest coverage radius (4.0 m).
  This keeps a production invariant that the radial fallback relies on.
- **Validation.** `POST api/calibration/tuning` with `{values:{...}, client, seq}` validates on the server.
  - An unknown JSON member returns 400.
  - An unknown key, a non-number, an out-of-range value or an off-step value returns 409, and nothing changes.
  - When every value is live, the request maps back to `CandidateRuleTuning.Live`, which means the production null path.
- **Debounce and stale replies.** Requests are sent 220 ms after the slider stops moving. Each page has a client token and
  a sequence number. If the server sees an older sequence number from the same client, it answers `Stale=true` and
  changes nothing. The page also drops replies that arrive out of order.
- **Where the active values appear:**
  - the banner "What-If Sandbox active — live game rules are unchanged";
  - a first "What-If rules" line in every tree explanation, with every number in it using the active value;
  - the "## What-If sandbox" section in the chat context;
  - the casebook JSON (`whatIf {active, banner, moved, sliders, vsLiveRules, extendNote}`; the schema stays v1);
  - the casebook Markdown;
  - "Read under: …" in each log entry.
- **Vs-live summary.** The page compares the What-If rules with the live rules at the same marks. It shows:
  - a short line, for example `vs live: Crop 66 vs 56 (+16 −6), Habitat 6 vs 6 (+0 −0)`;
  - lists of the trees that entered and left, each with its explanation;
  - green and red rings on the map.
- **Reset to Live Rules.** This is the button in the header. It restores the exact live defaults, and the vs-live summary
  returns to 0 differences.
- **Switching stands.** Slider values stay when you switch stand, and the banner stays visible. Marks, selection, compare
  and diff reset. I chose this so a rule proposal can be read on both stands without re-entering it. Reset to Live Rules
  clears the values.

## Scenario 2 — Working Mixed Forest

- **How it is built.** `CalibrationStandCatalog.cs` uses the same call as the live Scenario 2 choice:
  `WorkingMixedForestPreset.RecipeWithFeatureSwitches`, `Phase2WithEconomy`, `SnagDecayV1`.
- **Size and racks.** It has 720 living stems on 60 × 80 m, in three racks (MA-A, MA-B and MA-C) of 240 stems each.
- **Species.** Sitka spruce 356, Scots pine 139, European beech 113 and sessile oak 112.
- **Extraction racks.** No cleared extraction rack is drawn for this preset.
- **Parity.** With live sliders, the candidates match `/multi` `scenario-2` exactly. The API test checks this.

## Core files touched outside `MultiArea/Calibration` (why default behaviour is unchanged)

| File | Change |
|---|---|
| `src/Core/MultiArea/CandidateRuleTuning.cs` (new) | An internal record with the four values. `Live` is built from the production constants themselves. |
| `src/Core/MultiArea/CropCandidateSpacing.cs` | `Select(stems, CandidateRuleTuning? tuning = null)`. The radial fallback, the stronger-neighbour search and the unsafe-stem step read `tuning ?? Live`. |
| `src/Core/MultiArea/HabitatCandidateSelection.cs` | `Select/Decide(stems, tuning = null)`. The per-rack cap is read from the tuning. |
| `src/Core/MultiArea/Marteloscope.cs` | `AssessWithCropSelection(areas, overrides = null, tuning = null)`. The DBH cut fraction is read from the tuning, which is then passed on to `Select`. `Assess` is unchanged. |

- **Who passes a tuning.** Every new parameter is optional and defaults to null. A null tuning resolves to exactly the old
  constants. No live-game caller passes a tuning. Only the calibration workbench does, and only when a slider has moved.
- **Tests.** Core.Tests stays 560/560, and the 9 frozen SHA-256 anchors still verify.
- **Parity check.** `P2 parity` checks for 0 differences against the live rules on both stands, fresh and marked
  (Scenario 1 with 19 marks, Scenario 2 with 60 marks).
- **Untouched paths.** Nothing under `src/Ui/multi/`, `src/Core/Phase1/`, Unity `Assets/`, `Packages/` or
  `ProjectSettings/` changed.

## Explanations and the two pinned texts

- **Species.** The form and broadleaf gates now name the species.
- **Display guide.** The Working Mixed Forest display guide sometimes hides an engine candidate. When it does, the
  explanation names the stem that hides it.
- **Unsafe-stem step.** A tree promoted by this step now says so ("unsafe-stem step").
- **"Then offered".** When the radial fallback found no cover, the turn finds a tree that "could offer neither" and the
  unsafe-stem step later picks it. The text then ends with "… then offered".
- **Pinned tests.** `P2 pinned "could offer neither"` (Scenario 2, coverage 4 m, reach 4 m) and `P2 pinned "then offered"`
  assert the exact texts. The second uses a small hand-built two-rack stand, because no natural stand reaches that path.

## Wording guard (both stands)

**Tests.** The tests are `P2 wording guard: scenario1-two-rack` and `P2 wording guard: scenario2-working-mixed-forest`.

**States swept.** Each test sweeps live rules plus three tuned sets. For each, it runs:
- fresh;
- 12 single Crop marks and 6 single Habitat marks;
- mixed marks;
- three heavy mark levels.

**What it checks, against production records rather than the explainer:**
- every cover citation;
- every "at its turn" claim;
- "could offer neither", "then offered" and the unsafe-promotion texts;
- display-hidden candidates;
- the delta and compare texts.

**Last run:**
- Scenario 1: 68 states, 11 unsafe promotions, 8,024 citations, 1,416 turn claims, 0 violations.
- Scenario 2: 44 states, 42 unsafe promotions, 7 "neither" texts, 13,531 citations, 170 display-hidden candidates,
  0 violations.

**Proof that it can fail.** These were scratch mutations of `CalibrationExplainer.cs`, each reverted with `git checkout`
and never committed:
- **A.** Unsafe-stem picks counted as cover at their turn. Caught on Scenario 1 ("R1-108: cites R1-112 (a
  UnsafeStemCover promotion), which was not cover at its turn"), on Scenario 2 ("R1-138: cites R1-144 …") and by the
  pinned test.
- **B.** Rack-gap picks counted as cover. Caught on Scenario 1 ("R1-2: cites R1-10 (a RackGap promotion) …") and on
  Scenario 2 ("R1-2: cites R2-9 …").
- **C.** The "then offered" sentence dropped. Caught by the pinned test. The stand sweeps cannot catch it, because no
  natural state reaches that path.

## Habitat replaces Crop

- **Wording.** Marking a Crop Tree as Habitat now reads "Marked R1-85 as a Habitat Tree (replaced its Crop Tree mark)" in
  the status banner, the banner title and "What changed".
- **Reverse case.** The reverse reads "(replaced its Habitat Tree mark)".
- **Pending Fell.** The API and engine tests check both cases, and also that Pending Fell on a retained tree is still
  refused with 409.

## Checks

These ran on the code commit before this document. The return report repeats them on the final commit.

| Check | Result |
|---|---|
| Release build `MultiRackSitkaP1Lab.sln` | 0 Warning(s), 0 Error(s) |
| Release build `src/Ui/SitkaP1.Ui.csproj` | 0 Warning(s), 0 Error(s) |
| Core.Tests | 560/560 |
| Frozen anchors | 9/9 |
| `build/2d-gate/module-graph.mjs` | PASS |
| Calibration engine tests | `CALIBRATION-SUMMARY checks=30 passed=30 failed=0` |
| `tests/calibration-ui/calibration-api.mjs` | `CALIBRATION-API passed=90 failed=0` |
| `tests/calibration-ui/drive-calibration.mjs` | `CALIBRATION-UI passed=112 failed=0` |

Before any change, the base gave: Core 560/560, anchors 9/9, calibration 21/21, module-graph PASS, API 65/0, UI 62/0.

To run one calibration test by name:
`dotnet run --no-build -c Release --project tests/Core/Calibration/SitkaP1.Calibration.Tests.csproj -- "P2 wording guard"`.

## Screenshots (`screenshots/`)

Each screenshot exists at 1920x1080 and at 1280x720:

| File (prefix `1920x1080-` or `1280x720-`) | What it shows |
|---|---|
| `p2-whatif-scenario1.png` | Coverage radius 4.0 m on Scenario 1. Vs live: Crop 66 vs 56 (+16 −6), with rings on the map. |
| `p2-mixed-stand-inspector.png` | Scenario 2 with the species legend. Sessile oak R2-44 in the inspector, with the habitat cap still at 2. |
| `p2-mixed-stand-compare.png` | Sessile oak R2-44 vs Scots pine R1-237 in Compare, with the Species row. |
| `p2-crop-to-habitat-banner.png` | The "replaced its Crop Tree mark" status banner and "What just changed". |

## Assumptions and limits

- **"Then offered".** A natural stand does not reach this path at coverage ≤ 5.5 m, and random searches over Scenario 1
  and Scenario 2 marks never found it. Only the hand-built stand tests it.
- **Log folding.** Consecutive What-If log entries fold into one, so the log does not fill while a slider is dragged.
- **Labels.** Slider labels are shortened so the page fits 1280x720. The full meaning is in each slider's hover text.
- **Area names.** Scenario 2 areas are labelled Rack 1–3, as in the rest of the workbench.
- **Not done:**
  - No real model was called.
  - Unity, Windows, Phase1.Save.Tests, selftest.sh and the legacy tutorial sweeps were not run.
- **Case-only folder names.** The repo has `core.ignorecase=true`, and `src/Ui/Calibration/` (C#) and
  `src/Ui/calibration/` (page) differ only in case. Add new page files with
  `git -c core.ignorecase=false add <path>`, or Git may record them under the wrong folder.
