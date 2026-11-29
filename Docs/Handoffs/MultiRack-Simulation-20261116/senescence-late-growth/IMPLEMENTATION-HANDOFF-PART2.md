# Natural Old-Age Tree Death and Smooth Late-Life Growth V1 — Part 2 Implementation Handoff

```text
IMPLEMENTATION HANDOFF
Task: MULTI-2D-SENESCENCE-P2-20261129
Worker: opencode-go/deepseek-v4.1-flash (OpenCode harness)
Role: Sole implementation writer (Playable Milestone 8 Part 2 packet, 2026-11-29)
Branch: feat/multi-2d-senescence-late-growth-part2-v1
Review branch: review/multi-2d-senescence-late-growth-part2-v1
Base: 524a83d6 (origin/integration/2d-sim, refreshed 2026-11-29)
Worktree: /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Senescence-P2-20261129
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261116/senescence-late-growth/IMPLEMENTATION-HANDOFF-PART2.md
```

**State:** implemented on an isolated feature branch; **not merged** to `integration/2d-sim` or `main`.
The protected `main` branch was not touched. This branch does not edit the strategic roadmap or `Docs/Project/**`.

## Repair cycle 1 (independent review `NEEDS CHANGES`)

A fresh read-only Codex GPT-6.1 Sol review of `c1b952e` returned **NEEDS CHANGES** with three P2 findings; all three are fixed on top of the original candidate, which was not amended. The review's build check confirmed both test projects compile with 0 warnings/0 errors against a hash-pinned external `.p0ref`; it did not run the test executables.

| Finding | Resolution |
| --- | --- |
| Late-life growth made `WithinGrowthDomain`/`WithinTeachingDomain` true, so the inspector showed “Inside the domain/window” and hid the late-life note (`ScotsPineReadout.cs`, `BirchAlderReadout.cs`, `inspector.js`). | The view now carries an engine-computed `LateLifeContinuation` flag. `inspector.js` shows `GrowthNote` when that flag is set, before the domain/window branch, in the tree inspector and both lens slot summaries. SEN-P2-07 asserts the flag. |
| The annual report listed old-age victims in `Deaths` but left them alive in `report.Trees[].After` (`AnnualPipeline.cs`). | `SenescenceStep` now updates each victim's audit row `After` to the dead tree while preserving the year's growth measurements. SEN-P2-04 asserts the row death, the death list and the stand all agree. |
| Plain “Died of old age” wording depended on the separate standing-deadwood lifecycle (`inspector.js`). | `MultiAreaUiModels` now carries Core's `DeathCauseLabels`, so the inspector resolves the cause from the session models first and only then from the deadwood lifecycle. SEN-P2-04 asserts the model vocabulary directly. |
| Coverage note: `SEN-SAVE-02` did not call a save codec. | Added `SEN-SAVE-03`, which decodes a real Save v3 file with the inner-payload old-age record mutated to each of its three species (Sitka spruce, Sessile oak, and the payload's `beech` id). Scots pine and the native broadleaves travel in their own v3 blocks; `SEN-SAVE-01` round-trips real birch/alder old-age records and `SEN-SAVE-02` exercises the same six-species replay path the block restore uses. |

The repair changes only `src/Core/MultiArea/**` and `src/Ui/multi/**` plus the two test files. No new production file was added. The full review record is in `REVIEW-RESULT-PART2.md`; the re-review returned **APPROVE** for `1db30d3f3e29545fd8f3e3c13ddbe9f58267c1e8`.

## Outcome

Part 1's isolated senescence engine and late-life growth continuation are now wired into the live annual loop, Save v3 lineage, and the History / Habitat / inspection read-outs, behind an explicit `SenescenceModelVersion` gate that is **Disabled on every existing session, every Version 2 save and every frozen baseline**.

- Smooth late-life growth now reaches live Scots pine (past 60), Common alder (past 60) and Downy birch (past 70).
- Natural old-age death is evaluated once per living tree per year, after this year's growth and density mortality and before deadwood capture.
- The old-age roll has its own registered, prefix-free stream (`SENESCENCE-OLD-AGE-v1-`); no existing density, storm or frozen stream was shifted.
- An old-age death is a biological death (`old-age`), never a Fell: zero timber revenue, Crop marks cleared in the same publish, and a normal fallen-deadwood record that the standing-deadwood lifecycle treats as a natural-death standing snag.
- Save v3 persists the model in the engine lineage (`+old-age-v1`, composed before the existing `+snag-decay-v1` suffix) and admits old-age deadwood records for all six species. Version 2 is untouched and cannot carry the model.
- History shows old-age death counts and tree IDs per area; the inspector shows the plain wording **“Died of old age”** from Core's deadwood cause vocabulary; the species inspector shows the smooth late-life growth note.

## Version and creation gate

`SenescenceModelVersion` is `Disabled = 0` / `OldAgeV1 = 1`. The direct `MultiAreaContinuation` default is `Disabled`, so every existing construction, test, baseline and save keeps its exact behaviour.

`ForestMakerGenerator.CreateSession` takes an optional `senescenceModel`. When it is omitted, it **follows the New Woodland standing-deadwood opt-in**: a woodland created with `DeadwoodModelVersion.SnagDecayV1` also records `OldAgeV1`; every other woodland stays `Disabled`. That gives the existing New Woodland UI a live, explicit, persisted route without editing the out-of-fence `src/Ui/*.cs` host. Passing `Disabled` or `OldAgeV1` explicitly overrides the follow rule. `SaveV3Codec` records whichever value the session was created with.

## What changed

### Live annual pipeline and determinism

- `src/Core/MultiArea/AnnualPipeline.cs`
  - `YearInProgress` carries the session's `SenescenceModelVersion`.
  - New `SenescenceStep` sits between `AdultGrowthStep` and `DeadwoodStep`:
    - returns immediately when Disabled (zero evaluations, zero draws, zero state change);
    - submits every post-growth living tree with its own area's seed and species;
    - applies each returned death with `LifeStates.ApplyBiologicalDeath` and cause `old-age`;
    - clears a dead tree's Crop mark in the same publish and raises `LostCrop`;
    - updates the committed area-year and annual report `After`/`Deaths` truthfully;
    - leaves the growth audit rows untouched.
- `src/Core/RngSalts.cs`
  - registers `SenescenceOldAge = SenescenceStreams.OldAgeTreePrefix` (`"SENESCENCE-OLD-AGE-v1-"`) in `Families`, before the frozen natural-process tail.
- Late-life growth wiring:
  - `src/Core/MultiArea/ScotsPine/ScotsPineLive.cs` and `BirchAlder/BirchAlderLive.cs` keep the existing in-window evaluator bit-exactly and call `LateLifeGrowth` only when the model is enabled and age is past the species cutoff.
  - `Phase2MixedDensity.StepRack` passes the model into both live growers.
  - Sitka spruce, Sessile oak and European beech growth equations are untouched.

### Save format v3

- `src/Core/Saves/SaveV3Codec.cs`
  - `LineageFor(...)` composes `+old-age-v1` before the existing `+snag-decay-v1`.
  - `Decode` and `VerifyRecipeGenesis` refuse an old-age deadwood record without the lineage marker and refuse the marker without a Stage 4 woodland (`SaveInconsistent`).
- `src/Core/MultiArea/MultiAreaContinuation.cs`
  - adds `SenescenceIdentity` (`+old-age-v1`, `ModelOf`);
  - session field/property and constructor argument;
  - token and save-header lineage composition;
  - Save v3 restore reads the model from the lineage;
  - Save v2 restore refuses a session or file that records the model (`SaveCannotRepresentSenescence`).
- Six-species support uses the existing `DeadwoodHazard.SupportedSpecies` / `SpeciesMoistureTable.SpeciesIds` vocabulary. No new save block is needed: the model lives in the header lineage and the deaths live in the existing Stage 4 deadwood records and `standingDeadwood` lifecycle. Sitka spruce, Sessile oak and the inner `beech` id travel in the v2 payload; Scots pine and the two native broadleaves travel in their existing `scotsPine` / `birchAlder` v3 blocks, exactly as their living trees already do.

### Screen, History and Habitat read-outs

- `src/Core/MultiArea/MultiAreaHistoryQuery.cs`: `HistoryAreaAnnualOutcome` gains `OldAgeDeathCount` and `OldAgeDeathTreeIds`, computed from the recorded `old-age` cause.
- `src/Ui/multi/panels/time-history.js`: the observed-outcome and earlier-transition tables show an “Old-age deaths” column, with a plain note that such a tree died of old age, was not felled and yielded no timber.
- `src/Ui/multi/panels/inspector.js`: death cause and life-state text use Core's `deadwoodLifecycle().causeLabels` mapping, so an old-age stem reads **“Died of old age”** with no machine tag or calibration tag.
- `src/Core/MultiArea/ScotsPine/ScotsPineReadout.cs` and `BirchAlder/BirchAlderReadout.cs`: the inspector growth note says the tree is past the age/teaching window and its diameter growth continues at a gently slowing rate (or gives the honest stand-domain reason when it cannot).
- `src/Ui/multi/multi.html`: the standing-deadwood New Woodland option now states that it also enables natural old-age tree death.

## Files changed (vs base 524a83d6)

Production:

- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/AnnualPipeline.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaContinuation.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/MultiAreaHistoryQuery.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/Phase2MixedDensity.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ScotsPine/ScotsPineLive.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ScotsPine/ScotsPineReadout.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/BirchAlder/BirchAlderLive.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/BirchAlder/BirchAlderReadout.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/RngSalts.cs`
- `Tools/MultiRackSitkaP1Lab/src/Core/Saves/SaveV3Codec.cs`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/inspector.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/time-history.js`
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.html`

Tests and handoff:

- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/SenescencePart2Tests.cs` (new)
- `Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs`
- `Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/SenescenceSaveTests.cs` (new)
- `Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/Program.cs`
- `Docs/Handoffs/MultiRack-Simulation-20261116/senescence-late-growth/IMPLEMENTATION-HANDOFF-PART2.md` (new)
- `Docs/Handoffs/MultiRack-Simulation-20261116/senescence-late-growth/REVIEW-RESULT-PART2.md` (new)

**Fence check:** every changed path is inside `src/Core/MultiArea/**`, `src/Core/RngSalts.cs`, `src/Core/Saves/**`, `src/Ui/multi/**`, `tests/Core.Tests/**`, `tests/Phase1.Save.Tests/**` or `Docs/Handoffs/MultiRack-Simulation-20261116/senescence-late-growth/**`. No `Assets/**`, `Packages/**`, `ProjectSettings/**`, `src/Core/Phase1/**`, `src/Ui/wwwroot/**`, `Docs/Project/**`, roadmap, main branch or protected binary was modified. `.p0ref` was copied from the integration worktree as the external pin and is ignored, not committed.

## Targeted tests

New Core cases (`SenescencePart2Tests`):

| Case | Covers |
| --- | --- |
| SEN-P2-01 | old-age stream is the Part 1 prefix, registered once, prefix-free |
| SEN-P2-02 | Disabled draws nothing; 20 live years are bit-identical with the model off or on; lineage marker only when on |
| SEN-P2-03 | pine/alder/birch continue past 60/70 through the live evaluators; in-window bits unchanged; Sitka/oak/beech refused |
| SEN-P2-04 | a real live old-age death is biological, never a Fell, starts a standing natural-death snag, keeps the annual report's death list and audit/stand in agreement; History count/IDs and plain wording |
| SEN-P2-05 | all six species pass the live old-age death entry rules as standing natural-death stems |
| SEN-P2-06 | `CreateSession` follows the standing-deadwood opt-in; an explicit Disabled overrides it |
| SEN-P2-07 | the inspector read-out reports the model's smooth late-life increment and the `LateLifeContinuation` flag in plain words |

New Save v3 cases (`SenescenceSaveTests`):

| Case | Covers |
| --- | --- |
| SEN-SAVE-01 | lineage marker, a real old-age death, its species and deadwood record round-trip through Save v3 and re-save byte-identically |
| SEN-SAVE-02 | all six species are admitted by the Save v3 deadwood replay path |
| SEN-SAVE-03 | a real Save v3 file decodes with the inner-payload old-age record as each of Sitka spruce, Sessile oak and beech |
| SEN-SAVE-04 | an old-age record without the lineage marker is refused with a message naming the rule |
| SEN-SAVE-05 | an untouched woodland keeps the model off: no marker, no old-age record, no behaviour change |

## Verification run

Environment: pinned .NET SDK **8.0.134** (satisfies `global.json` 8.0.133/latestPatch), linux-x64, external `.p0ref` pin intact.

| Gate | Command | Result |
| --- | --- | --- |
| Core build | `dotnet build tests/Core.Tests/SitkaP1.Core.Tests.csproj -c Release` | **0 warnings, 0 errors** |
| Core tests | `dotnet run --project tests/Core.Tests ...` | **355/355 passed, 0 failed** |
| Save build | `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release` | **0 warnings, 0 errors** |
| Save tests | `dotnet run --project tests/Phase1.Save.Tests ...` | **99/99 passed, 0 failed** |
| Part 1 senescence gate | `dotnet run --project tests/Core/Senescence/SitkaP1.Senescence.Tests.csproj -c Release` | **42/42 passed, 0 failed**, digest `313e0f5a795bd7774752affb673927cc875bc6d89b9b988ddaadf3efa4e4bbb6` unchanged |
| UI host build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | **0 warnings, 0 errors** |
| Frozen anchors | `build/2d-gate/frozen-anchors.json` verified against the Core log | **9/9 frozen SHA-256 anchors verified, 0 drift** |
| UI JavaScript | `node --check` on both touched JS files | syntax OK |

Baseline comparison:

- Core tests before any change: **348/348**. After: **355/355** (the seven new SEN-P2 cases).
- Save tests before any change: **94/94**. After: **99/99** (the five new SEN-SAVE cases).
- Frozen anchors 1–9: unchanged, including the model 0 single-area and MA-1 two-area fingerprints and the MA-1-MIXED 30-year fingerprint.

**Browser render check: NOT RUN.** Native Chromium is not installed in this environment (`/usr/bin/chromium` absent), so no CDP screen sweep could be performed. The touched UI was checked by the UI host build, `node --check`, and the Core read-out/history tests that feed it. A real browser pass remains for the integrator or a Chromium-equipped lane.

**Not run, per the strict verification diet:** full browser sweeps, `selftest.sh`, Unity, the NaturalProcesses standalone test project (its known Part 1 glob prerequisite is resolved by the integrator as already documented in Part 1), and a full `2d-gate.sh` (only its frozen-anchor manifest was verified).

## Determinism and compatibility notes

- `Disabled` returns before any species/age inspection, so no draw is taken and every existing tree outcome is unchanged. SEN-P2-02 proves 20 live years are byte-identical off vs on before any hazard exists.
- When enabled, the engine makes one roll per living tree per year even at zero hazard, under the isolated `SENESCENCE-OLD-AGE-v1-` prefix. Density, storm and Phase 2 streams are untouched.
- The old-age roll is the Part 1 64-bit FNV-1a/SplitMix64 roll. Any change after this integration needs `OldAgeV2` (D-050 rule 4).
- `Math.Exp` in the Part 1 continuation is unchanged. It now influences persisted live tree sizes and therefore Save v3 bytes, tied to the verified runtime/platform as noted in Part 1.
- Version 2 files and the nine frozen anchors are byte-identical because the model is off there.
- Common alder heart rot remains a timber-quality downgrade only; it is never consulted by the old-age hazard or engine.

## Known limitations

- The old-age model is selected by the existing standing-deadwood New Woodland opt-in in `CreateSession`; there is no separate player-facing checkbox on this branch because `src/Ui/*.cs` is outside the write fence. The engine accepts an explicit `SenescenceModelVersion` for a later host control.
- The live trigger is the standing-deadwood pathway, so a player sees old-age death in woodlands created with that option. A woodland with old-age but no deadwood lifecycle would still record fallen deadwood, but that combination is not exposed by the current host.
- Browser wording is source- and read-out-tested only; no Chromium was available for a rendered check.
- All numeric hazards and late-life decay rates remain `[C]` gameplay calibration from Part 1, not fitted Irish mortality or yield curves.

## Unrelated work preserved

The worktree was created cleanly at `524a83d6` with `core.autocrlf=false`. The main checkout, other active worktrees, saves, Unity `Library`, protected reference binaries and `Docs/Project/**` were not edited. `.p0ref` was copied read-only from the integration worktree only to satisfy the external reference pin; it is ignored by Git.

## INTEGRATION DECISION

```text
INTEGRATION DECISION: APPROVED FOR THE SINGLE INTEGRATOR ONLY — NOT INTEGRATED. Merge feat/multi-2d-senescence-late-growth-part2-v1 into integration/2d-sim only after the integrator re-runs the combined-tree gates; do not merge to main.
```
