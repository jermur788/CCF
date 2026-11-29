# Standing Deadwood (Snags) and Gradual Decay V1 — Implementation Plan

- **Spec** `SPEC-multi-2d-standing-snags-decay-v1`
- **Status** APPROVED / IMPLEMENTING (Part 1)
- **Base** `71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5` (`origin/integration/2d-sim`)
- **Branch** `feat/multi-2d-standing-snags-decay-engine-v1`
- **Task class** SPEC REQUIRED

## Approach

Part 1 is a new isolated module plus a standalone console test executable. No existing file is edited, so no existing build, save or baseline can move. The module follows the precedent set by `NaturalProcesses/Senescence`: immutable contracts, a version enum defaulting to `Disabled`, a versioned RNG prefix declared inside the module, and a test project that compiles only the species vocabulary and the new module.

### Module layout

```text
Tools/MultiRackSitkaP1Lab/src/Core/NaturalProcesses/Deadwood/
  DeadwoodContracts.cs   enums, records, factories, snapshots, player text
  DeadwoodHazard.cs      species group map and annual snag-fall hazard
  DeadwoodDecay.cs       loss rates, stage boundaries, stage assignment
  DeadwoodEngine.cs      version gate, validation, annual evaluation, keyed roll
  DeadwoodReadout.cs     immutable habitat readout
```

### Test layout

```text
Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/
  SitkaP1.Deadwood.Tests.csproj
  Program.cs, TestRunner.cs, Fixtures.cs
  VersionGateTests.cs, HazardTests.cs, DecayTests.cs,
  LifecycleTests.cs, DeterminismTests.cs, ReadoutTests.cs,
  ValidationTests.cs, HygieneTests.cs
```

The test project compiles `src/Core/SpeciesWave2/**/*.cs` and `src/Core/NaturalProcesses/Deadwood/**/*.cs` directly. It has no `ProjectReference` or `PackageReference`, so it runs offline.

## Key decisions

1. **Immutable record, internal mutation path.** Public factories (`NaturalDeath`, `Windthrow`, `RetainedFelling`, `Restore`) are the only way to create a stem. The engine creates the next year's record through an internal method, so posture, stage, remaining volume and year fields cannot drift apart.
2. **Entry kind fixes initial posture.** Natural deaths start standing; windthrow and retained felling start fallen. No caller can reverse the mapping.
3. **Decay first, then fall.** The year's decay uses the posture at the start of the year, then a surviving standing stem makes its fall roll. A stem that completes this year makes no fall roll, so a completed record never emits a spurious fall event.
4. **Complete at 5% remaining.** The old 12% floor is dropped. `VeryAdvanced` spans 75–95% loss; at 95% loss the stem is complete, returns its remaining volume to the floor, and leaves `Active`.
5. **One roll per standing stem.** Fallen and completed stems draw nothing. Disabled draws nothing and returns input order unchanged.
6. **Ordering is canonical.** Enabled evaluation and output use `DeadwoodId` ordinal order, so caller collection order cannot change fates or bytes.
7. **Species group affects fall only.** v1 keeps one decay rate per posture; species-specific decay is deferred rather than invented.
8. **Readout is derived, not stored.** `DeadwoodHabitatReadout.From(active, completed)` is pure and testable, and Part 2 can call it without duplicating counting rules.

## Verification plan (Tier 1, engine-only lane)

1. `dotnet --version` inside `Tools/MultiRackSitkaP1Lab` must print `8.0.133`.
2. `dotnet restore tests/Core/Deadwood/SitkaP1.Deadwood.Tests.csproj`.
3. `dotnet build ... -c Release --no-restore` → 0 warnings, 0 errors.
4. Run the console gate twice in separate processes; both must exit 0 and print the same total and canonical digest.
5. `git diff --name-only 71cfb473` must list only new files under the four authorised prefixes; `git diff --stat` must show zero modifications to existing files.
6. Do **not** run browser suites, unrelated test suites, safety self-tests, full 2D gate or Unity checks on this engine-only lane.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Existing `NaturalProcesses` test project picks up the new folder and fails to compile | Recorded as an integration prerequisite; integrator adds a `Compile Remove` (Senescence precedent). Part 1 does not edit it. |
| A future edit silently changes v1 behaviour | Version discipline in FR-4; canonical digest pinned; hygiene test forbids ambient RNG/clock/IO. |
| Snag-fall hazard leaves the locked 3–10%/yr band | Hazard test asserts the band at every species × diameter point. |
| Records double-count when a snag falls | Lifecycle test asserts one record, unchanged identity and volume conservation. |
| A permanent floor creeps back in | Decay test explicitly passes below 12% while active, then completes at 5%. |

## Stop conditions

Per spec: stop if a locked rule is ambiguous, an out-of-fence file must change, or verification needs Part 2 wiring, new packages or shared-file edits.
