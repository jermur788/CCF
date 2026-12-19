# Independent review: Christmas polish for the 2D simulator

- **Commit reviewed:** `cb94753ef3636b7f395f6e6ccfd6be1570b08d82` (`feat/multi-2d-christmas-polish-20261218`), checked out detached.
- **Base:** `300d6796ea990a0dd991292db33662d88b618711` (`integration/2d-sim`).
- **Role:** independent reviewer, read-only on the work. This file is the only change.
- **Environment:** Linux, .NET SDK chosen by `global.json`, Node 22.22.1, system Chromium 159 headless with ANGLE GL, the existing Playwright module, the read-only pinned seed. I used a scratch temporary directory outside the repository. Every server and browser I started was closed. I did not touch the protected ports or the pre-existing playtest server.

## Summary

All four packet goals are met. Core owns the display rule. The UI filter is a one-line caller. The Core candidate lists are unchanged by construction. The frozen baselines still pass. In the browser, the player-visible results match the packet at both window sizes, with zero console, page, CSP or HTTP errors. The retirements and the driver rewrites I sampled follow current live behaviour. None of them turns a real bug into a pass. I found no blocking issues, only the notes below.

## Commands and results

Run from `Tools/MultiRackSitkaP1Lab`, with `P0_SEED`, `CustomAfterMicrosoftCommonTargets`, `TMPDIR` and `NODE_OPTIONS=--no-warnings` set as briefed.

| Command | Result |
|---|---|
| `dotnet build MultiRackSitkaP1Lab.sln -c Release` | 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 errors |
| `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release` | 0 errors |
| `dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll` | **529/529 passed**. This includes the new `Balance: local comparison ends at 3.2 m`, `Balance: retain close alternatives…` and `Display: only a clean larger neighbour can hide a sound candidate` |
| `git diff --exit-code 300d6796..cb94753e -- tests/Core.Tests ':!tests/Core.Tests/CropCandidateBalanceTests.cs'` | no difference, so every pinned hash test in Core.Tests is unchanged |
| `git diff 300d6796..cb94753e -- src` outside the two Core candidate files and `src/Ui` | empty, so no growth, competition, mortality, regeneration or save code changed |
| `dotnet tests/Phase1.Save.Tests/bin/Release/net8.0/Phase1Save.Tests.dll`, run **3 times** | 104/104 passed each time, with NB1c passing every time |
| `node build/2d-gate/module-graph.mjs` | PASS, 48 modules |
| `node tests/view25d-hedgerows/test-west-approach.mjs` | PASS: Demo 1 layout digest, then 40×40/2, 60×70/3, 60×70/5 and 40×112/8 |
| `node tests/s1-starter-wolf-tree-20261218/mark-wording.test.mjs` | PASS |
| `node tests/view25d-hedgerows/test-hedgerow-deblob.mjs` | PASS, 44 assertions |
| `node tests/view25d-slice/test-surround-layout.mjs` | PASS, 151 assertions |
| `node tests/view25d-slice/test-hedge-entrance.mjs` | PASS, 26 assertions |
| `DOTNET=$(command -v dotnet) node tests/b11-playtest-fixes-20261218/stands.test.mjs` | 4/4 pass (141/115/100 displayed; Rack A gaps pinned; MA-A-0019 / MA-C-0234 shown; MA-A-0013 / MA-C-0240 hidden) |
| `node tests/quick-mark/quick-mark-api.mjs` | 12/12 passed |
| `DOTNET=$(command -v dotnet) node tests/woodland-builder-audit-20261218/api.mjs` | 26 API checks passed |
| My own Playwright walk-through (scratch script outside the repo, using `tests/shared/chromium-boot.mjs` `withFreshServer`), at 1920×1080 and 1280×720 | see "Using the product" |
| Fence and privacy checks: `git diff --name-only` against the allowed paths, and a grep of added lines for home paths and names | all files are inside the fence, and no matches were found |

## Source review (6 files)

- **`src/Core/MultiArea/CropCandidateDisplay.cs` (new).** A neighbour can hide a candidate only if it is a clean stem: not Class C, `DefectNote == Straight bole`, not a Habitat candidate and not a Habitat mark. It must also be at least 1.10× the candidate's DBH and within 3 m. Neighbours from other racks and neighbours that are themselves candidates still count. The rule only flips `IsCropCandidate` on rows it is given. It runs only for `WorkingMixedForestPreset.ExperimentId`, which matches the literal it replaces. `living[row.TreeId]` is safe because `MarteloscopeRules.Assess` emits rows for living trees only, and both call sites (`MultiApi.Habitat.cs:135`, `MultiApi.View.cs:373`) take the view and the assessment from the same snapshot. A tree cannot hide itself: it is never 1.10× its own size.
- **`CropCandidateSpacing.cs`.** The two "guide" constants now refer to `CropCandidateDisplay.RadiusM` / `DbhFactor`, so 3 m and 1.10 are defined once (NOTE 6). Their values are unchanged, so Core selection is byte-identical. The `Select` doc comment now has a numbered pass list. The 3.2 m summary carries `[GAMEPLAY CALIBRATION]`.
- **`MultiApi.Habitat.cs`.** `DisplayCandidates` is now a one-line call to the Core rule. Nothing else uses `CropCandidateDisplay`, so Quick-Mark and the Core candidate lists cannot be affected.
- **`woodland.js`.** Only the hint string changed. It says "racks", not "corridors".
- **`surround.js`.** Both changes apply only when a west-facing gateway exists. `westApproach` comes from `anchored?.entrance.westGate`, and the ground mask requires `layout.anchors?.gateway.outward === 'West'`. Core sets `OnWestEdge` only for custom rack centres (`RectangularSurroundAnchors.Create`, `customCentres` branch). Demo 1 is south-facing and built-in stands have no anchors, so they keep the old paths. The test-pinned Demo 1 layout digest confirms this.
- **`01-reading-releasing.js`.** Only paragraph 1 of the `mark` note changed (verified by diff and by the wording test).

**Save-test race (NB1c).** This change is test-only. At base, each writer saved a fixed fixture whose header carried its own generation, so the second `NextGeneration` read depended on which fixture won. The new test saves exactly the generation each writer read under the slot lock. It now also joins both threads, asserts the first generation is approved+1, and reads back the last persisted generation. It is stricter than before and hides no production change, because `Phase1SaveSlots` is untouched.

## Retired and rewritten drivers

- **`phase2a-ui/drive-phase2a.mjs` and `run-phase2a-edge.sh`.** This driver exercised the old SVG lane window and preset wizard. Its API contracts are still covered elsewhere: the 503 `MultiViewPayloadBudgetExceeded` checks in `ui-smoke-multiarea.sh` M17, `SaveEconomyRequiresV3` in Core, Save and the economy driver, `ForestMakerStemCapExceeded` in Core.Tests, and `PlayerSessionMismatch` in several suites. The retirement is genuine.
- **`Ui/standing-deadwood-part2/drive-chromium.mjs`.** The SVG glyph parts are genuinely superseded. See NOTE A for the parts that are only dormant.
- **Sampled rewrites:**
  - `wave2-stand-inspection/drive-wave2.mjs` keeps every inspection assertion behind `STAND_INSPECTION_ENABLED`, which is `false` in `store.js`. The live path now asserts that inspection stays hidden.
  - `view25d-management-graphics/drive-ui-controls.mjs`:
    - UC-08b now follows the active rack and excludes the marked stem.
    - UC-10 matches Demo 1's money-free scope and still checks that the engine quote fields exist.
    - UC-11 and UC-11c now use R, because T no longer toggles back.
    - The core assertion that hover holds while overhead is kept, and it still fails, as the handoff reports.
  - `tutorial-planting/chapter2.test.mjs` replaces source-shape checks that inline-painted `!important` with checks against the current guided-control code and the `!important` CSS rule.
  - `playtest-controls-tutorial` and `wave1` lost checks only for retired controls.

  I found no assertion turned into a pass for a live bug.

## Using the product (headless Chromium, 1920×1080 and 1280×720)

- **Stage 1 `mark` card.** Paragraph 1 reads exactly as committed. Paragraph 2 is unchanged. The card fits the dock: 586/586 px at 1280×720 and 918/918 px at 1920×1080, with no internal overflow. Errors: none.
- **Scenario 2, Year 5, Rack C.** MA-C-0234 (27.56 cm) is a displayed candidate and has a 2.5D ring. MA-C-0240 (33.41 cm Habitat candidate, 2.23 m away) has no ring. The stand shows 36 crop rings, and the API counts are 115 displayed at Year 5 and 141 at Year 0. At Year 0, MA-A-0019 is shown and MA-A-0013 is not. My screenshot matches the builder's `rack-c-year5-1280.png`. Errors: none.
- **Custom stands, west gate overhead.** I created custom stands at 40×112/8, 40×40/2, 60×70/3 and 60×70/5 at 1920, and at 40×112/8 at 1280.
  - Every stand has a West gateway.
  - Stand Inspection is hidden (`STAND_INSPECTION_ENABLED` is false, and `#crop-inspect-open` is hidden and not visible).
  - The gravel L has a grass verge under both legs and the bend.
  - No crop stripes show under the road, and no short hedge stubs show beside it.
  - My screenshot matches the builder's `west-road-1280.png`.
  - Errors: none. See NOTE B for one faint residue.
- **Narrow field (112 wide × 40 deep, 8 racks).** The hint reads "No cleared extraction racks. Use a whole-metre rectangle with square corners and a deeper field or fewer racks to include them." The only "corridor" text in the dialog is the existing site option "Stream corridor with wet banks", which is about a stream, not racks.

## Findings

### NOTE A: the standing-deadwood retirement removes checks for dormant UI, and the named successors do not cover them

**What happened.** The deleted driver also checked UI that is hidden today rather than gone:

- the Habitat-lens deadwood card: five lines matching Core, "Not recorded in this woodland" when disabled, and preserved after save and load;
- the `#woodland-standing-deadwood` opt-in;
- the inspector's snag, log and decayed facts.

**Why it is only a note.** That code is still in `multi.html`, `inspector.js` and `woodland.js`. Players cannot reach it today, because `ACTIVE_SCENARIO_SCOPE = 'demo1'` hides the Habitat lens and the whole `#woodland-natural` fieldset. I confirmed in the browser that the Habitat lens is absent even on the Working Mixed Forest preset. Engine and save coverage remains in `StandingDeadwoodTests`. This is therefore not a live regression.

**Successors and wording.** None of the named successors (`view25d-slice`, `jay-windstorms-part2-ui`, `StandingDeadwoodTests`) checks the card or inspector text. The handoff says the opt-in was "retired", but it is only hidden by scope.

**Recommendation.** Record that this driver must be ported, not just restored, when the scope switches back to `scenario-2`. The wave2 driver's `STAND_INSPECTION_ENABLED` guard is a pattern to copy.

**Reproduce:**

```
git show 300d6796:Tools/MultiRackSitkaP1Lab/tests/Ui/standing-deadwood-part2/drive-chromium.mjs
grep -rn "data-deadwood-state\|standing-deadwood\"" tests
```

The grep finds no remaining browser check. See also `store.js:127` and `multi.html` `#woodland-natural`.

### NOTE B: faint field ghost inside the road bend on one size

On the 60×70/5 custom stand, a faint pale L of arable texture shows inside the bend, between the gravel and the stand hedge. It sits about 2–4 m inside the road, not under it. The cause is that `paintGround` keeps the field colour where `fieldAt` still returns the arable field, partly softened by the footprint `edge` blend. The new verge mask reaches only one texel past the gravel. I did not see this on 40×40/2, 60×70/3 or 40×112/8. The 40×112/8 stand shows slight texel stepping at the field edge. The packet's requirement (nothing under the road, no stubs) is met. This is cosmetic. I did not compare it with a base build.

**Reproduce:** use the Custom Woodland Builder with `?unlock=builder` and a 60 m wide × 70 m deep stand with 5 racks. Create it, press Overhead, and frame the west gate at zoom 2–3. Raising the screenshot contrast makes the L obvious.

### NOTE C: the wolf-tree wording is better but still slightly loose

**N1.** "Most rivals are straight neighbours close to its size or a little smaller" has two small problems:

- "its" has no clear antecedent: the nearest nouns are "a broad crown" and "wolf trees".
- "a little smaller" understates rivals at 71–86% of the Crop Tree's DBH.

It is not false, and paragraph 2 covers ▼ rivals.

**N2.** "Choose the rival whose crown crowds your Crop Tree's crown the most" means much the same as "presses hardest". It sits just above the legend "Rank … strongest to weakest", so players may still read it as rank 1. The added "Check shields and stem form, then" is a real improvement and makes the `why` consistent.

**Possible future polish:** "…straight neighbours a little smaller than your Crop Tree. Rank shows crowding only; check shields and stem form before you choose." This is optional.

### NOTE D: the display rule counts Class B ("Minor sweep") stems as defective, which the owner should know about

The prior review suggested ignoring Class C and Habitat neighbours. The new rule goes further: only `Straight bole` (Class A) stems can hide a candidate. A larger Minor-sweep stem 0.5 m away therefore no longer hides a smaller sound candidate. The measured effect is small: about one extra ring per review year. The extra conditions (`Quality != ClassC`, `!IsHabitatCandidate`) are redundant with the `Straight bole` check, which is harmless.

Core's gap-fill preference still deliberately counts every stem. That is documented in the comment, and it is needed to keep the Core lists unchanged. If the owner later wants Class B stems to suppress, change `CropCandidateDisplay` only.

### NOTE E: record-keeping

- **Test environment.** `tests/tutorial-flow-fix/harness.mjs` defaults to `/usr/bin/dotnet` and `/usr/bin/chromium`. Without `DOTNET` set, `stands.test.mjs` and `woodland-builder-audit…/api.mjs` time out waiting for the server URL. This is pre-existing, and the handoff's exports cover it.
- **Phase 2a successors.** The handoff's successor list for the Phase 2a retirement does not name `ui-smoke-multiarea.sh` M17, which is where the 503 payload-budget contract now lives.
- **Pair counts.** The handoff reports them as requested: 11 and 23 unordered pairs, with stem counts of 18 and 40.

## What I did not verify

- I did not run the full browser, API and shell inventory: the 51 primary commands plus extra modes, and the two shell smoke suites (287 and 385). For the drivers, I read the retired files and a sample of the rewrites. I ran 5 of the 80 standalone Node checks and 3 server-backed API tests.
- I did not build or run the base commit. The NOTE B residue, and the builder's claim that the four remaining driver failures reproduce on base, are unverified.
- I did not run a pixel-level comparison of Demo 1 or the built-in scenarios. I relied on the code-path gating and the pinned Demo 1 layout digest in `test-west-approach.mjs`.
- I did not run Windows, Unity, packaging, the native X11 input launcher or performance qualification. No integration was attempted.

INTEGRATION DECISION: APPROVE
