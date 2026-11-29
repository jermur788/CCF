# CCF 2D — Standing Deadwood & Gradual Decay, Part 2 — Final Independent Review (Repair Cycle 2)

```text
Task:            MULTI-2D-STANDING-DEADWOOD-PART2-20261129, final repair review
Reviewed HEAD:   c7889f347902893e7b4eedace864e3f529477123 (feat/multi-2d-standing-deadwood-part2-v1)
Repair commit:   b21bf891e434689c3b94f61710280548b2b30ab4
Delta baseline:  84a64aaa9f7460aef983d39c70bc85b74f2b1e0a (stale review ref, prior delta-review baseline)
MERGE_BASE:      549d8e3382e37a9ba33bf9d1a73a50314e4f3ad4
integration/2d-sim: 4c4ae2f4492a92b71eadc6a433c5060a97c9e869 (untouched, verified with git ls-remote)
main:            bdeb6a324acaf4129c10fb0846faac8b64974360 (untouched, verified with git ls-remote)

INTEGRATION DECISION: APPROVED
D-030:           REVIEW APPROVED — NOT MERGED to integration/2d-sim or main
Blocking:        0    Major: 0    Minor: 0    Nit/observation: 4
Unity:           NOT RUN (out of scope). Browser sweep and build/2d-gate/selftest.sh: NOT RUN (verification diet).
```

## 1. Reviewer provenance

| Field | Value |
|---|---|
| Requested | Claude Opus 5.5, medium effort first (step up only if medium fails) |
| Selected | Claude Opus 5.5, medium |
| Resolved | `claude-opus-5-5` |
| Executed | `claude-opus-5-5`, T3 Code (Claude Code harness), no effort step-up |
| Thread | `2925529e-4c17-4647-93d6-13c2f8ab841c`, a fresh top-level thread, separate from the builder and the coordinator |
| Repair-2 builder | GPT-6.2 Sol (`gpt-6.2-sol`, high), per handoff §8 |

**Independence disclosure.** The reviewed delta (`b21bf891`) was written by GPT-6.2 Sol, so this is not a self-review of
the repair. However, the original Part 2 implementation (`3c35fa07`..`6a827569`) and Repair Cycle 1 (`593e60cd`, `84a64aaa`)
were co-authored by Claude Opus 5.5 in earlier sessions. Those sessions are the same model family as this reviewer, and
this reviewer can read their shared notes. This review is limited to the Repair Cycle 2 delta, the two restore findings,
the file fence and the regression gates. The earlier seven findings were closed by the independent GPT-6.2 Sol delta review
of `84a64aaa` and are not re-judged here.

## 2. File fence and isolation

| Check | Result |
|---|---|
| `git diff --stat 84a64aaa..c7889f34` | 3 files, +335/−0: `MultiAreaContinuation.cs` (+8), `StandingDeadwoodTests.cs` (+66), `ORCHESTRATION-HANDOFF-PART2-20261129.md` (+261, new) |
| `549d8e33..c7889f34` | 27 files (Repair 1's 26 plus the new handoff). Every file is inside the original fence or the owner's authorised additions (handoff §6) |
| `Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`, `2D_Simulator_Strategic_Roadmap.md` | 0 changes |
| `src/Core/Phase1/**` vs `549d8e33` and vs `4c4ae2f4` | 0 changes; the V2 golden test passes |
| `src/Core/NaturalProcesses/Deadwood/**` (Part 1 engine Model) | 0 changes |
| `tests/Core/NaturalProcesses/**` (G4) | 0 changes |
| Ancestry | `4c4ae2f4` is an ancestor of HEAD; HEAD is in neither `integration/2d-sim` nor `main` |

**PASS.**

## 3. Targeted repair verification

### Finding A — V2 restore must not strip an enabled lifecycle

`MultiAreaContinuation.Restore` (V2) now refuses with `SaveCannotRepresentDeadwoodLifecycle` in either case:

- the live session's `deadwoodModel` is enabled; or
- the V2 header lineage carries the `+snag-decay-v1` marker.

The check runs inside the lock, immediately after `RequireFence` and before `RequireExpected`, `Phase1RootMapping.Restore`,
candidate construction and the `root`/`sessionId` assignment. A refused load therefore never builds or publishes a candidate.
The UI's V2 load path (`MultiApi.Saves.cs:210`) catches `P1Refusal` and returns the current session's view, so the live
woodland stays in place.

Save side: an enabled session always has a genesis recipe (constructor guard), so `CaptureSaveBytes` always writes V3 for it.
The UI never calls the V2-only `CaptureSave` directly, so a player cannot create such a V2 file in the first place.

SDW-17 covers both cases. It asserts `ReferenceEquals` on the root, an equal fence (session ID and revisions) and a V3
re-save after the refusal. **PASS.**

### Finding B — V3 restore must reject salvage drafts targeting a completed Stage 5 log

`RequireLegalRestoredOrders` now calls `WindthrowWork.RequireAvailable(candidate, id)` for every `PendingSalvage` order.
I confirmed in `JayWindstormsFeatureBlockCodec.Decode` (lines 79–89) that the codec concatenates `pendingSalvage` and
`approvedSalvage` into `PendingSalvage` (and refuses having both). The check therefore covers both saved lists. It runs:

- after every block codec, `RestoreLiveDeadwoodIds` and `DeadwoodLifecycleFeatureBlockCodec.RequireConsistent`; and
- before `root = candidate`.

`RequireAvailable` refuses a `Completed` lifecycle entry with `SalvageTargetDecayed`.

The V3 load builds a new session (`RestoreFromV3`), and `MultiApi.Saves.cs:226–235` swaps only after it succeeds, so a
refusal leaves the live session as it was. The codec already refused unknown, extracted and non-windthrow targets. The new
check only adds the decayed-log condition, so saves that are not affected by this defect load exactly as before.

SDW-18 checks each list separately:

- a Stage 5 target is refused, and the root and fence are unchanged;
- an active windthrow log loads as an unapproved draft (`Approved is null`) that targets that log.

**PASS.**

### Live UI copy

The new refusal strings use plain wording ("standing deadwood and gradual decay", "decayed into the forest floor") with no
`[C]`/`[E]` tags or calibration terms. `git diff 549d8e33..HEAD -- src/Ui/multi` adds no line that matches `[C]`, `[E]` or
`calibrat`. **PASS.**

### Mutation check (reviewer-authored)

Each mutant was applied to `MultiAreaContinuation.cs`, the save suite was rebuilt and run, and the file was restored.

| Mutant | Result |
|---|---|
| A1 remove the V2 refusal | caught by SDW-17 |
| A2 check the session model only (drop the lineage clause) | caught by SDW-17 |
| A3 check the lineage only (drop the session clause) | caught by SDW-17 |
| A4 move the V2 refusal after `root`/`sessionId` publication | caught by SDW-17 (root identity) |
| B1 remove the salvage restore check | caught by SDW-18 |
| B2 check against the live `root` instead of `candidate` | caught by SDW-18 (and JW-P2-05) |

6/6 were caught. After the source was restored, the rerun gave 94/94 and the worktree was clean.

## 4. Verification (strict diet)

Fresh detached worktree at `c7889f34`, Linux x86-64, .NET SDK **8.0.133** resolved through `global.json`. SDK 10 was
installed but not selected. `TMPDIR` was outside the repository.

The P0 reference was copied read-only from the Repair 1 lane. All four values equal
`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`:

- the csproj pin;
- the DLL's SHA-256;
- the `.sha256` record;
- `provenance.txt`.

| Gate | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `dotnet build tests/Phase1.Save.Tests/Phase1Save.Tests.csproj -c Release` | 0 warnings, 0 errors |
| `dotnet build tests/Core.Tests/SitkaP1.Core.Tests.csproj -c Release` | 0 warnings, 0 errors |
| Phase1.Save.Tests (DLL runner) | **94/94 passed, 0 failed**: SDW-17 PASS, SDW-18 PASS, NB1c PASS, V2 golden PASS, SDW-10 V2 byte-identical re-save PASS, SDW-07 V3 exact re-save PASS |
| Phase1.Save.Tests rerun after the mutants were reverted | 94/94 passed |
| Core.Tests (DLL runner) | **348/348 passed, 0 failed** |
| Frozen SHA-256 anchors (`build/2d-gate/frozen-anchors.json` vs source pins, Core.Tests stdout and the P0 DLL) | **9/9 EXACT, zero drift** |

The nine anchors:

1. `7e3a2a86…1311ece`
2. `a692a6d5…3d02233d`
3. `814e8165…f8d46287`
4. `8a926776…d2b87fb`
5. `c4b670ed…d2dc35`
6. `c67edc6b…a16f653d8`
7. `776a68df…35ce22d` (both halves)
8. `9a99f781…1934b3`
9. `93e9abda…f9251f`

Not run, by instruction: Chromium/browser sweeps, `build/2d-gate/selftest.sh`, Unity, the Debug configuration, and the
Part 1 57/57 engine suite. No server was started, and ports :33767, :43649 and :46593 were not touched.

Evidence: `/media/jer/Files/CCF/Verification/Multi2DStandingDeadwoodPart2-FinalReview-20261129/`. It contains the build,
test, anchor and mutant logs, `anchors.py` and `mutants.sh`.

## 5. Findings

No blocking, major or minor findings.

- **O-1 (observation, pre-existing).** NB1c failed in 4 of the 6 mutant runs ("two-thread save slot" race, reproduced on
  `MERGE_BASE` per the handoff). It passed in both unmutated runs. It is not caused by this change and is out of scope.
- **O-2 (nit, copy).** The V2 refusal tells the player to "use Save v3". That is accurate, but a player cannot choose the
  save format: an enabled woodland always saves as v3. Wording such as "this older save format cannot hold standing
  deadwood; load a newer save of this woodland" would be clearer. Non-blocking, and consistent in tone with the existing
  `SaveEconomyRequiresV3` copy.
- **O-3 (observation).** The V2 refusal applies to any V2 file loaded into an enabled session, including one with no
  deadwood records. That is the correct fail-closed choice, because V2 cannot represent the lifecycle at all. The
  `RequireExpected` genesis/lineage check would refuse most such files anyway; the new check gives them a specific code.
- **O-4 (carried, not a Part 2 defect).** G4, the NaturalProcesses test project `Compile Remove` for `Deadwood/**` plus the
  JW-T64 update, remains with the single integrator, as recorded in handoff §9.

## 6. State

```text
INTEGRATION DECISION: APPROVED
D-030: REVIEW APPROVED — NOT MERGED to integration/2d-sim or main.
Next authorised step: the single integrator merges with G4 applied; this reviewer does not merge.
```
