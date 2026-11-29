# Standing Deadwood (Snags) and Gradual Decay V1 — Part 1 Implementation Handoff

```text
IMPLEMENTATION HANDOFF
Task: MULTI-2D-STANDING-SNAGS-DECAY-P1-20261129
Worker: T3 Code / DeepSeek V4.1 Flash (opencode-go), sole implementation writer
Role: Primary (Playable Milestone 9 Part 1 isolated engine packet, 2026-11-29)
Branch: feat/multi-2d-standing-snags-decay-engine-v1
Base: 71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5 (origin/integration/2d-sim, refreshed before work)
Context commit: bdeb6a324acaf4129c10fb0846faac8b64974360 (origin/main, untouched)
HEAD at review repair commit: 0b95f487c410b945670c078f3ffc14ed00bd53e5
Earlier implementation commit: ffcae1bb148fb883cc500cfa6f1269eeab108a5e
Handoff commit: the commit that adds this file
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261116/standing-snags-decay/IMPLEMENTATION-HANDOFF-PART1.md
EVIDENCE: /media/jer/Files/CCF/Verification/Multi2DStandingSnagsDecayPart1-20261129/
```

**State:** IMPLEMENTED ON AN ISOLATED TASK BRANCH; **repaired once** after independent review returned NEEDS CHANGES on `c66c7fc3`. **NOT merged** to `integration/2d-sim` or `main`. **NOT wired** into anything. Awaiting a fresh independent re-review of `0b95f487`. No existing file was edited in any cycle.

## Shared-branch refresh and isolation

- `git fetch origin --prune` was run first. The live shared 2D branch `origin/integration/2d-sim` was at **`71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5`** and is the exact base recorded above.
- `origin/main` remains at **`bdeb6a324acaf4129c10fb0846faac8b64974360`** and was not checked out, moved or merged.
- The lane is a dedicated worktree at `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-Deadwood-20261129`, with standard repository line endings and its own build output. Other active 2D lanes were not touched.

## Repair cycle 1 (independent review NEEDS CHANGES on c66c7fc3)

| Finding | Resolution |
| --- | --- |
| **MAJOR (G2): stage classification rounded at the wrong point.** `0.90` remaining at `1.0` original was `Fresh`, and `0.05000000000000001` remaining was `CompleteBreakdown`, because `1 - remaining/original` loses the boundary under IEEE-754. | `DeadwoodDecay` now compares the **remaining fraction directly** with the locked remaining fractions `0.90/0.75/0.50/0.25/0.05`. One comparison is shared by `Restore` and annual evaluation. `DEC-03` covers every boundary and its adjacent representable value, including the two reported cases; `READ-03` no longer expects `0.90` to be Fresh. |
| **MAJOR (G2): enabled evaluation accepted stems from the future.** A year-5 windthrow decayed in year 4; a year-5 fall completed in year 4. | Enabled evaluation now rejects `EntryYear > Year` and `FallYear > Year`; `VAL-09` also proves disabled evaluation still passes the same records through unchanged. |
| **MAJOR (G2): restored mechanical entries could fall in a later year.** | `Restore` and the record constructor now require `FallYear == EntryYear` for windthrow and retained felling. `VAL-10` covers both mechanical kinds and confirms a natural snag may still fall later. |
| **MINOR: subnormal volumes could stall forever.** | `NextRemainingVolume` moves down by one representable step when multiplication would round back to the same volume, and may return zero. `DEC-11` proves the smallest positive double completes. |
| **MINOR: some green checks were weaker than their names.** | `VG-01` now uses a shuffled 1,000-stem fixture; `LIFE-02` asserts the exact 1% standing-decay volume in the fall year; `LIFE-07` forces a stage advance and fall in the same year with exact volumes; `DEC-10` forces a standing completion with zero draws and no invented `FallYear`; `VG-07` uses the hostile `RetainingCollection` and proves snapshot isolation. |
| **NIT: handoff reported 21 additions; Git reported 22.** | Corrected to 22 (5 module files, 12 test files, 4 spec files, 1 handoff). |
| **Contract ambiguity: a standing completion fabricated a fall.** | Decided and implemented: completion **preserves the posture held at the start of the year** and never invents a fall. A standing stem that breaks down in place keeps `Posture == Standing` and `FallYear == null`; `FallYear` means an actual fall only. `DEC-10` pins it. |
| **Contract ambiguity: hash text encoding was unspecified.** | Spec FR-4 now states **UTF-16 code units** explicitly. `DET-07` pins two independently computed FNV-1a-64 hashes and 53-bit roll vectors, so the encoding is testable before persistence. |
| **G4 blocker: the existing NaturalProcesses project cannot absorb the new folder by adding a `Compile Include`.** | Cannot be fixed in this lane under the Part 1 write fence. The handoff and spec now instruct the single integrator to add a `Compile Remove` for `Deadwood/**` alongside Senescence and update `JW-T64` to assert the intended three-element exclusion set while retaining its dependency guards. See *Integration prerequisites* below. |

New gate after repair: **57/57 checks**, 0 warnings, 0 errors, two processes byte-identical, digest **`f8a67cba…e3eae409`**. The digest is unchanged because the fixed canonical population does not contain the specific boundary values or a standing completion that the repair changed; the new boundary and vector checks pin the corrected behaviour independently.

## What changed

- **Spec quartet** `specs/multi-2d-standing-snags-decay-v1/`: `spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md`. Part 1 is IMPLEMENTING; Part 2 is explicitly DEFERRED.
- **New isolated module** `SitkaP1.Core.NaturalProcesses.Deadwood`:
  - `DeadwoodContracts.cs` — model/entry/posture/stage/event enums; immutable `DeadwoodStem` with public factories (`NaturalDeath`, `Windthrow`, `RetainedFelling`, `Restore`) so entry semantics cannot be reversed; request/result/event records; defensive snapshots; plain player labels.
    - Natural death starts **standing**; windthrow and retained felling start **fallen** and must fall in their entry year.
    - A fall keeps the same `DeadwoodId`, `TreeId`, species, size and original volume. One continuous record, never a second record.
    - Stage 5 is complete breakdown; completion preserves the start-of-year posture, records the volume returned to the floor, and leaves `Active`. A standing completion has no `FallYear`.
  - `DeadwoodHazard.cs` — six-species snag-fall profiles and the annual hazard.
    - Groups: `Pioneer` (alder, birch), `Intermediate` (beech), `Durable` (oak, Sitka, pine).
    - `h = min + (max - min) * clamp((60 - dbh) / 50, 0, 1)`.
    - Group maximum/minimum: Pioneer `0.10/0.04`, Intermediate `0.075/0.035`, Durable `0.055/0.03`. Every value stays inside the owner-locked 3–10%/yr band, and hazard is non-increasing with diameter.
  - `DeadwoodDecay.cs` — standing `1%/yr`, fallen `6%/yr` of remaining volume; remaining-fraction stage boundaries `0.90/0.75/0.50/0.25/0.05`; completion at 5% remaining. The old permanent 12% floor is not carried over. Subnormal decay cannot stall.
  - `DeadwoodEngine.cs` — version gate (`Disabled` default, `SnagDecayV1` enabled), validation including timeline integrity, canonical `DeadwoodId` order, annual decay-then-fall order, exactly one 64-bit keyed roll per still-standing stem under `SNAG-FALL-v1-<species>/<deadwoodId>`, and no transcendentals.
  - `DeadwoodReadout.cs` — immutable Habitat readout: standing/fallen counts and volumes, large-diameter (`>= 20 cm`) counts and volume, five active stage counts, stage-mix count, completed-this-year count and returned volume.
- **Standalone offline gate** `tests/Core/Deadwood/**`: 57 checks across VersionGate, Hazard, Decay, Lifecycle, Determinism, Readout, Validation and Hygiene. No package or project references.

## Files changed (versus base 71cfb473)

New files only:

- `specs/multi-2d-standing-snags-decay-v1/{spec,plan,tasks}.md`
- `specs/multi-2d-standing-snags-decay-v1/checklists/requirements.md`
- `Tools/MultiRackSitkaP1Lab/src/Core/NaturalProcesses/Deadwood/{DeadwoodContracts,DeadwoodDecay,DeadwoodEngine,DeadwoodHazard,DeadwoodReadout}.cs`
- `Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/{SitkaP1.Deadwood.Tests.csproj,Program,TestRunner,Fixtures,VersionGateTests,HazardTests,DecayTests,LifecycleTests,DeterminismTests,ReadoutTests,ValidationTests,HygieneTests}.cs`
- This handoff file.

**22 new files, zero existing files modified.** No serialized Unity file, asset, package, ProjectSettings, solution, roadmap, `Docs/Project/**`, `AnnualPipeline.cs`, `RngSalts.cs`, `Stage4Records.cs`, `FallenDeadwoodRecord`, UI or existing test project was touched.

## Player-facing result

None yet. Part 1 is a library that nothing calls.

In Part 2, a natural death will appear as **Standing deadwood** and a windthrow or retained felling as **Fallen deadwood**. Stems will read **Fresh**, **Early decay**, **Moderate decay**, **Advanced decay**, **Very advanced decay**, then **Complete breakdown**, with no calibration tags in the live UI. The Habitat lens will be able to show standing and fallen counts and volume, large-diameter deadwood and the mix of decay stages.

## Simulation / save impact

None in Part 1. `DeadwoodModelVersion.Disabled` returns the active stems unchanged in caller order, makes zero draws, performs zero evaluations and returns an empty readout. No save schema is read or written.

## Anchors

- **MUST-NOT-CHANGE:** all nine frozen baselines, Scenario One, save anchors, existing Wave 2 / Birch-Alder / Scots pine digests, Unity `Assets/`, `Docs/Project/**`, the Strategic Roadmap and `main` at `bdeb6a32`. Untouched because no existing file changed.
- **NEW PIN (intentionally changed):** canonical offline digest `f8a67cba5afb1a087375f862289ca9b26b2d67dc330f7107a6d20a53e3eae409` (SDK 8.0.133, linux-x64). It covers hazard curves, decay trajectories, keyed rolls and a fixed 120-year population run, with doubles encoded as raw IEEE-754 bits.
- **NEW PIN:** independent FNV-1a-64/roll vectors `E761F8392DE124CA` / `3FC18AE0190B27C8` and `90CEE9772A43CF10` / `3FCAF341FB5170D0` (DET-07).

## Verification run (after repair cycle 1)

Working directory: `Tools/MultiRackSitkaP1Lab`.

```text
$ dotnet --version
8.0.133

$ dotnet clean tests/Core/Deadwood/SitkaP1.Deadwood.Tests.csproj -c Release               exit 0
$ dotnet build tests/Core/Deadwood/SitkaP1.Deadwood.Tests.csproj -c Release --no-restore
Build succeeded.
    0 Warning(s)
    0 Error(s)                                                                             exit 0

$ dotnet run --project tests/Core/Deadwood/SitkaP1.Deadwood.Tests.csproj -c Release --no-build --no-restore > run1.txt
$ dotnet run --project tests/Core/Deadwood/SitkaP1.Deadwood.Tests.csproj -c Release --no-build --no-restore > run2.txt
$ cmp run1.txt run2.txt
byte-identical                                                                             exit 0
```

```text
SUITE Decay: 11/11 passed, 0 failed
SUITE Determinism: 7/7 passed, 0 failed
SUITE Hazard: 8/8 passed, 0 failed
SUITE Hygiene: 2/2 passed, 0 failed
SUITE Lifecycle: 7/7 passed, 0 failed
SUITE Readout: 5/5 passed, 0 failed
SUITE Validation: 10/10 passed, 0 failed
SUITE VersionGate: 7/7 passed, 0 failed
TOTAL: 57/57 passed, 0 failed
DIGEST canonical-sha256 f8a67cba5afb1a087375f862289ca9b26b2d67dc330f7107a6d20a53e3eae409  (run1 and run2)
```

File-boundary check versus base `71cfb473`: **0 modified tracked files**; 22 new files, all inside the four authorised prefixes (`specs/multi-2d-`, `Tools/MultiRackSitkaP1Lab/src/Core/NaturalProcesses/Deadwood/`, `Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/`, `Docs/Handoffs/`). Evidence: `file-boundary.txt` in the evidence root.

Skipped deliberately, per the engine-only lane brief: unrelated test suites, full 2D gate, browser suites, safety-script self-tests and all Unity checks.

## Integration prerequisites (for the single integrator; not done here)

1. **Existing NaturalProcesses test project — G4 blocker.** `tests/Core/NaturalProcesses/SitkaP1.NaturalProcesses.Tests.csproj` recursively compiles `src/Core/NaturalProcesses/**` and currently removes only `Senescence`. It will pick up `Deadwood/**` and fail to compile because the module references `SitkaP1.Core.SpeciesWave2`.
   - **Do not** add a Species Wave 2 `Compile Include`: `JW-T64` asserts exactly two `Compile` elements and would fail.
   - **Do** add `<Compile Remove="../../../src/Core/NaturalProcesses/Deadwood/**/*.cs" />` alongside the Senescence remove, and update `JW-T64` to assert the intended three-element exclusion set while retaining its standalone dependency guards. That project's recursive hygiene scan reads the new folder; `HYG-01` already checks the banned list. This is integration work outside Part 1's write fence; it must be resolved in the integration candidate, not claimed here.
2. **RNG registration (Part 2).** Register `SNAG-FALL-v1-` in `RngSalts.cs` and confirm prefix freedom. `HYG-02` checks it against every family registered at base plus the merged Senescence prefix. Appending blindly can break the existing Jay/Windstorms assertion that its six entries occupy the registry tail; update that assertion deliberately.
3. **Save precision (Part 2).** `Restore` requires the stored stage to agree with the stored remaining volume. Persist binary double precision or re-derive and validate the stage on load.
4. **Cause mapping (Part 2).** Map overcrowding/old-age deaths to `NaturalDeath`, storms to `Windthrow`, and Leave as Fallen Deadwood to `RetainedFelling`; Part 1 does not edit those call sites.
5. **Disabled readout (Part 2).** While disabled the engine returns an empty `Habitat`; Part 2 must not present it as a measured zero. `Active` is returned unchanged.

## Known limitations

- No species-specific decay rates in v1; species group affects snag fall only. This is a deliberate, documented simplification.
- No deliberate girdling, biodiversity score, carbon accounting or economic value.
- `Completed` records are a per-year list. Long-term archive/continuity storage is a Part 2 persistence decision.
- The main `SitkaP1.Core` project was not built in this lane because it needs the out-of-scope `.p0ref` binary; this matches the Senescence precedent.

## Unrelated work preserved

- `/media/jer/Files/CCF-Primary` working-tree changes and untracked operations notes were not touched.
- All other 2D lanes, Unity lanes, `main`, the roadmap and `Docs/Project/**` were not touched.

## Decisions needed

None for Part 1. Part 2 product/wiring choices and the G4 integration-candidate fix remain for their own packets.

## Verification question answered

**Does the isolated engine prove the locked Track B behaviour — one continuous record, posture-correct entry, diameter/species-shaped 3–10%/yr snag fall, slow standing vs faster fallen decay, Stages 0–4, a Stage 5 exit with no 12% floor, honest completion posture, clean labels, timeline integrity and a disabled no-op — under a clean pinned-SDK build and two byte-identical offline runs?** Yes, with 57/57 checks and digest `f8a67cba…e3eae409`.

## Worker assessment

Ready for **fresh independent re-review**: **Yes** (G2 repair). **G4 integration remains open** until the integrator resolves the NaturalProcesses compile boundary and `JW-T64` in the integration candidate.

Recommended next step: fresh independent review of `0b95f487` against this repair table and the spec, returning APPROVED / NEEDS CHANGES / REJECTED. **Do not merge.**
