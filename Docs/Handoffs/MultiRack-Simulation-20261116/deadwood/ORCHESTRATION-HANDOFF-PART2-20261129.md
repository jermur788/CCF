# CCF 2D — Standing Deadwood & Gradual Decay, Part 2 — Orchestration Handoff

```text
Task:        MULTI-2D-STANDING-DEADWOOD-PART2-20261129
State:       READY FOR FINAL INDEPENDENT REVIEW
D-030:       REVIEW READY
             NOT MERGED to integration/2d-sim or main
Branch:      feat/multi-2d-standing-deadwood-part2-v1
Review ref:  review/multi-2d-standing-deadwood-part2-v1
Feature tip: this handoff commit
Repair SHA:  b21bf891e434689c3b94f61710280548b2b30ab4
Prior tip:   84a64aaa9f7460aef983d39c70bc85b74f2b1e0a
MERGE_BASE:  549d8e3382e37a9ba33bf9d1a73a50314e4f3ad4
Base:        4c4ae2f4492a92b71eadc6a433c5060a97c9e869 (origin/integration/2d-sim)
Part 1 tip:  9c9d36ba98e2b404ce1704ec5e6158f45bc469d7
Protected:   origin/main = bdeb6a324acaf4129c10fb0846faac8b64974360 (UNTOUCHED)
             origin/integration/2d-sim = 4c4ae2f4492a92b71eadc6a433c5060a97c9e869 (UNTOUCHED)
```

## 1. What this task is

Wire the Part 1 standing-snag / gradual-decay engine into the live yearly 2D simulation
loop and `/multi` UI, add Version 3 save persistence, and update the Habitat lens and map.
Part 1 (`feat/multi-2d-standing-snags-decay-engine-v1`, tip `9c9d36ba`) is an isolated,
tested engine that nothing called. Part 2 is the wiring.

The owner approved two deviations from the written packet before work began:

1. **Base.** `4c4ae2f4` does not contain Part 1. The branch is cut from `4c4ae2f4`, then
   `9c9d36ba` is merged with `--no-ff` as the prerequisite. The merge is additions-only
   (22 files, zero conflicts). That merge commit is `MERGE_BASE`.

2. **Fence.** The live-loop wiring necessarily touches core files outside the original
   fence. The owner authorised a minimal explicit set (listed in §6).

Further owner decisions during the repair:

- **G4 stays with the single integrator.** Do not fix `tests/Core/NaturalProcesses` in
  this branch.
- **Player activation is in scope.** Add a New Woodland opt-in.
- **Salvage-after-completion is a correctness fix.** Refuse it at the shared gate.
- The bounded Repair Cycle 2 packet assigned the two restore findings to GPT-6.2 Sol.

## 2. Repair Cycle 1 baseline

- At the end of Repair Cycle 1, the feature and review refs both pointed to `84a64aaa9f7460aef983d39c70bc85b74f2b1e0a`.
- The code commit is `593e60cd500ea645135ce409cdf38d89c73342fa`; `84a64aaa` adds only the
  updated handoff document.
- Working tree of the repair-1 lane was clean; origin refs were verified with `git ls-remote`.
- Fence (a) `MERGE_BASE..HEAD` = **26 files**, all authorised.
- Fence (b) `4c4ae2f4..HEAD` = **48 files** = Part 1's 22 + Part 2's 26.
- Part 2 did not modify `src/Core/NaturalProcesses/Deadwood/**` (engine Model).
- `src/Core/Phase1/**` and `tests/Core/NaturalProcesses/**` are unchanged.

## 3. What is implemented

### Live annual loop
- `MultiAreaRoot` has an optional trailing `MultiAreaDeadwoodLifecycleState? DeadwoodLifecycle`.
- `AnnualPipeline` has a new fixed `DeadwoodLifecycleStep` immediately after `DeadwoodStep`.
- One continuous record per dead stem. A falling snag changes `Posture`/`FallYear` in place;
  it never creates a second record.
- Order per year: decay using start-of-year posture, then exactly one `SNAG-FALL-v1-` roll
  per still-standing stem, then this year's new deaths join (they do not decay/roll in their
  death year).
- Mechanical entries (`Windthrow`, `RetainedFelling`) require `FallYear == EntryYear`.
- Cause mapping: natural/overcrowding/old age -> `NaturalDeath` (standing); storm ->
  `Windthrow` (fallen); deliberate leave-as-deadwood -> `RetainedFelling` (fallen).
- Model version defaults to `DeadwoodModelVersion.Disabled`; enabling requires Forest Maker
  `1/1/1/1/1` and a recipe that generated that exact woodland.
- `SNAG-FALL-v1-` is registered in `RngSalts.cs` immediately before the six Jay/storm
  entries (an out-of-fence Core.Tests check pins those six last). This placement is accepted.

### Disabled safety
- Disabled performs zero evaluation, zero draws, creates no lifecycle state, writes no save
  block and adds no payload fields.
- The nine frozen anchors are 9/9 exact, zero drift.
- V2 saves and Disabled V3 saves are byte-identical to `MERGE_BASE` and to `6a827569`.

### Save v3
- New `standingDeadwood` feature block, version 1, fail-closed.
- An independent `+snag-decay-v1` marker is written into engine lineage, outside the
  removable block:
  - marker present but block missing -> `SaveRequiredBlockMissing`;
  - block present but marker missing -> `SaveInconsistent`;
  - older saves with neither -> load as Disabled.
- All doubles persist as raw F64/IEEE-754 bits and restore exactly.
- Restore replays the engine from the woodland's own death records and seed and requires a
  bit-exact match, so an impossible chronology (e.g. completion year 2 for a Year 1 log),
  a moved fall year or a nudged volume is refused.
- Stage 5 completions use a separate completion ledger; the Part 1 engine was not edited.
- V2 load/re-save is byte-identical; enabled V3 round-trips exactly.

### Habitat lens and map
- Habitat card: standing snag count, fallen deadwood m3, coarse deadwood >=20 cm, the five
  active stages (Fresh, Early, Moderate, Advanced, Very advanced), Stage 5 exit/returned
  volume, this-year and cumulative completion.
- Disabled shows "Not recorded in this woodland", never a measured zero.
- `#ccf-standing-dead` and `#ccf-log` render in Trees, Harvesting and Habitat with decay cues.
- Natural wording only; no [C]/[E] tags or calibration jargon.
- New Woodland checkbox: "Standing deadwood and gradual decay (experimental)", **Off** by
  default; it persists through Save v3 and survives Money On/Off.

### Tests added
- 16 standing-deadwood save tests (SDW-01..SDW-16) plus a targeted Chromium driver.
- Browser matches every snag (lane, tree, stage) and every log (ID, stage) to Core.
- Repair-1 verification: Phase1.Save.Tests 92/92; Core.Tests 348/348 with 9/9 anchors;
  Part 1 57/57 with digest `f8a67cba5afb1a087375f862289ca9b26b2d67dc330f7107a6d20a53e3eae409`;
  Chromium 102/102 at 1920x1080 and 1280x720; V2/Disabled V3 byte-identical.
- `NB1c` is a pre-existing flaky two-thread save-slot test (reproduced on `MERGE_BASE`).
  It is out of scope; do not fix it here.

## 4. Review history

| Cycle | Reviewer | Verdict | Outcome |
|---|---|---|---|
| Implementation `6a827569` | GPT-6.2 Sol (fresh, read-only) | NEEDS CHANGES | 1 BLOCKER (G4), 4 MAJOR, 2 MINOR, 1 NIT |
| Repair 1 `84a64aaa` | GPT-6.2 Sol (fresh delta) | NEEDS CHANGES | All 7 prior findings closed; 2 new restore gaps |

The BLOCKER was G4, which the integrator owns. The seven repaired findings were:

1. Enabled V3 save missing its block silently downgraded to Disabled.
2. V3 accepted an impossible Stage 5 completion year.
3. A completed Stage 5 storm log could still be salvaged and paid timber.
4. No player-facing activation.
5. Unrelated Forest Maker recipe could enable the lifecycle.
6. Sensitive/wet-ground card called all pine records "deadwood logs".
7. Browser test checked only snag totals.

## 5. Repair Cycle 2

| Finding | Repair | Regression case |
|---|---|---|
| A. V2 load strips an enabled lifecycle | `MultiAreaContinuation.Restore` refuses V2 with `SaveCannotRepresentDeadwoodLifecycle` when the session has the lifecycle enabled or the V2 header carries its lineage marker. The check follows the caller fence and precedes root reconstruction and publication. | SDW-17 loads the matching canonical V2 projection into a Money-Off woodland with active lifecycle records. It also checks a marked V2 against a Disabled session. Both refusals preserve the root, session ID and revisions. SDW-10 covers ordinary V2 restore and byte-identical re-save. |
| B. V3 restore accepts a pending or approved draft targeting a completed log | `RequireLegalRestoredOrders` applies `WindthrowWork.RequireAvailable` after the V3 blocks and stable windthrow IDs are restored. Both saved salvage lists enter the candidate as pending drafts. A Stage 5 target returns `SalvageTargetDecayed` before publication. | SDW-18 re-seals a Year 51 save with each order kind separately. Both Stage 5 drafts are refused without changing the root or session. Both drafts load for an active windthrow log. |

Repair commit is `b21bf891e434689c3b94f61710280548b2b30ab4`. This handoff is a separate documentation commit so it can record the full SHA of the tested code.

## 6. Earlier implementation fence

Repair Cycle 2 changed only `MultiAreaContinuation.cs`, `StandingDeadwoodTests.cs` and this handoff.

Original:
- `Tools/MultiRackSitkaP1Lab/src/Ui/multi/**`
- `Tools/MultiRackSitkaP1Lab/src/Core/Saves/**`
- `Tools/MultiRackSitkaP1Lab/src/Core/NaturalProcesses/Deadwood/Pipeline/**`
- `Tools/MultiRackSitkaP1Lab/tests/Ui/**`
- `Tools/MultiRackSitkaP1Lab/tests/Phase1.Save.Tests/**`
- `Docs/Handoffs/MultiRack-Simulation-20261116/deadwood/**`

Authorised additions:
- `src/Core/MultiArea/{AnnualPipeline,MultiAreaContracts,MultiAreaContinuation,MultiAreaUiReadout,MultiAreaEcology}.cs`
- `src/Core/RngSalts.cs`
- `src/Core/Phase1/{Phase1RootMapping,Phase1SaveState,Phase1SaveValidator}.cs`
- `src/Ui/{MultiApi.View,MultiApi.Stand,MultiRoutes}.cs`
- `src/Ui/MultiApi.Woodland.cs`
- `src/Ui/MultiSessionHost.cs`
- `src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs`
- `src/Core/MultiArea/JayWindstorms/WindthrowWork.cs`

Hard NO:
- `Assets/**`, `Packages/**`, `ProjectSettings/**`
- `Docs/Project/**`, `2D_Simulator_Strategic_Roadmap.md`
- `origin/main`, P0 binaries, protected 3D baselines
- `src/Core/NaturalProcesses/Deadwood/*.cs` (engine Model)
- `tests/Core/NaturalProcesses/**` (G4 integrator work)
- merge to `integration/2d-sim` or `main`

## 7. Repair Cycle 2 verification

Linux x86-64, .NET SDK 8.0.133 resolved from the repository's `global.json`.
The installed .NET 8 runtime was 8.0.33. The host listed by `dotnet --info` was 10.0.14.

| Gate | Passed | Failed |
|---|---:|---:|
| SDW-17 | 1 | 0 |
| SDW-18 | 1 | 0 |
| Phase1.Save.Tests (includes SDW-01 through SDW-18) | 94 | 0 |
| Core.Tests | 348 | 0 |
| Frozen SHA-256 simulation anchors | 9 | 0 |

All three Release builds reported 0 warnings and 0 errors. NB1c passed on the first run.
The V2 golden digest, V2 exact re-save and enabled V3 exact re-save tests passed.

From `Tools/MultiRackSitkaP1Lab`:

```bash
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --nologo
dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release --nologo
dotnet test tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release --no-build --nologo --verbosity normal
dotnet tests/Phase1.Save.Tests/bin/Release/net8.0/Phase1Save.Tests.dll
dotnet build tests/Core.Tests/SitkaP1.Core.Tests.csproj -c Release --nologo
dotnet tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll
```

The save project is a standalone console runner. The `dotnet test` invocation returned without executing cases.
The DLL invocation supplies the test counts. The same Stage G3 check used in Repair Cycle 1 matched
all nine pins in `build/2d-gate/frozen-anchors.json` against the source pins, Core.Tests output and
qualified P0 DLL. The 64-character hashes matched exactly.

Evidence is under `/media/jer/Files/CCF/Verification/Multi2DStandingDeadwoodPart2-Repair2-20261129.ulwTR3/`.
The Repair Cycle 2 verification diet covered the Release builds, save suite and frozen simulation anchors.

## 8. Repair custody and review

| Model provenance | Identity |
|---|---|
| Requested | GPT-6.2 Sol, medium or high |
| Selected | GPT-6.2 Sol, high |
| Resolved | `gpt-6.2-sol`, high |
| Executed | `gpt-6.2-sol`, high, T3 Code Codex harness |

Use the feature tip for the final independent review in a fresh top-level thread.
Review the two refusals against `84a64aaa9f7460aef983d39c70bc85b74f2b1e0a` and the evidence in §7.
The review ref at `84a64aaa` identifies the prior delta-review baseline.

## 9. Open integration item (NOT a Part 2 defect)

**G4:** `tests/Core/NaturalProcesses/SitkaP1.NaturalProcesses.Tests.csproj` recursively
compiles `src/Core/NaturalProcesses/**` and currently excludes only `Senescence`. Once
Part 1 is in the tree it will also pick up `Deadwood/**` and fail to compile.

The single integrator must:
- add `<Compile Remove="../../../src/Core/NaturalProcesses/Deadwood/**/*.cs" />` alongside
  the Senescence remove; and
- update `JW-T64` to assert the intended three-element exclusion set while retaining its
  dependency guards.

Do not do this in the Part 2 branch.

## 10. Evidence and worktrees

- Implementation evidence:
  `/media/jer/Files/CCF/Verification/Multi2DStandingDeadwoodPart2-20261129/`
- Repair 1 evidence:
  `/media/jer/Files/CCF/Verification/Multi2DStandingDeadwoodPart2-Repair1-20261129/`
- Delta review 1 evidence:
  `/media/jer/Files/CCF/Verification/Multi2DStandingDeadwoodPart2-DeltaReview1-20261129.8YEpCg/`
- Implementation worktree (repair 1): `/home/jer/.t3/worktrees/CCF-Primary/t3-026c67bf-e1cd72229ef4dc6a`
- Delta review worktree: `/home/jer/.t3/worktrees/CCF-Primary/t3-6342d07c-b076080b76fcd814`
- Failed repair-2 worktree (clean, no changes): `/home/jer/.t3/worktrees/CCF-Primary/t3-1e120774-cdc8b2297a0ddab9`
- Canonical implementation handoff:
  `Docs/Handoffs/MultiRack-Simulation-20261116/deadwood/IMPLEMENTATION-HANDOFF-PART2.md`
  on the feature branch.

## 11. Current integration state

```text
D-030: REVIEW READY (READY FOR FINAL INDEPENDENT REVIEW).
NOT MERGED to integration/2d-sim or main. The independent review is pending.
The NaturalProcesses project G4 change is assigned to the single integrator.
```

## 12. Do not

- Do not merge to `integration/2d-sim` or `main`.
- Do not touch `origin/main`, the desktop integration checkout, or other lanes.
- Do not edit the roadmap or `Docs/Project/**`.
- Do not edit the Part 1 engine or `tests/Core/NaturalProcesses/**`.
- Do not fix `NB1c`.
- Do not run `build/2d-gate/selftest.sh`.
- Do not claim completion without re-running the §7 gates and verifying the fence.
