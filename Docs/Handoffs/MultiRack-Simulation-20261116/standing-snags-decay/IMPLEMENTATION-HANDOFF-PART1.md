# Standing Deadwood (Snags) and Gradual Decay V1 — Part 1 Implementation Handoff

```text
IMPLEMENTATION HANDOFF
Task: MULTI-2D-STANDING-SNAGS-DECAY-P1-20261129
Worker: T3 Code / DeepSeek V4.1 Flash (opencode-go), sole implementation writer
Role: Primary (Playable Milestone 9 Part 1 isolated engine packet, 2026-11-29)
Branch: feat/multi-2d-standing-snags-decay-engine-v1
Base: 71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5 (origin/integration/2d-sim, refreshed before work)
Context commit: bdeb6a324acaf4129c10fb0846faac8b64974360 (origin/main, untouched)
HEAD at engine/test commit: ffcae1bb148fb883cc500cfa6f1269eeab108a5e
Handoff commit: the commit that adds this file
GITHUB HANDOFF PATH: Docs/Handoffs/MultiRack-Simulation-20261116/standing-snags-decay/IMPLEMENTATION-HANDOFF-PART1.md
EVIDENCE: /media/jer/Files/CCF/Verification/Multi2DStandingSnagsDecayPart1-20261129/
```

**State:** IMPLEMENTED ON AN ISOLATED TASK BRANCH. **NOT merged** to `integration/2d-sim` or `main`. **NOT wired** into anything. **NOT reviewed yet.** No existing file was edited.

## Shared-branch refresh and isolation

- `git fetch origin --prune` was run first. The live shared 2D branch `origin/integration/2d-sim` was at **`71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5`** (merge of Jay/Windstorms Part 2) and is the exact base recorded above.
- `origin/main` remains at **`bdeb6a324acaf4129c10fb0846faac8b64974360`** and was not checked out, moved or merged.
- The lane is a dedicated worktree at `/media/jer/ZX20/ccf-2d-lanes/CCF-Multi-2D-Deadwood-20261129`, with standard repository line endings and its own build output. Other active 2D lanes were not touched.

## What changed

- **Spec quartet** `specs/multi-2d-standing-snags-decay-v1/`: `spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md`. Part 1 is IMPLEMENTING; Part 2 is explicitly DEFERRED.
- **New isolated module** `SitkaP1.Core.NaturalProcesses.Deadwood`:
  - `DeadwoodContracts.cs` — model/entry/posture/stage/event enums; immutable `DeadwoodStem` with public factories (`NaturalDeath`, `Windthrow`, `RetainedFelling`, `Restore`) so entry semantics cannot be reversed; request/result/event records; defensive snapshots; plain player labels.
    - Natural death starts **standing**; windthrow and retained felling start **fallen**.
    - A fall keeps the same `DeadwoodId`, `TreeId`, species, size and original volume. One continuous record, never a second record.
    - Stage 5 is complete breakdown; the completed record keeps the volume returned to the floor and leaves `Active`.
  - `DeadwoodHazard.cs` — six-species snag-fall profiles and the annual hazard.
    - Groups: `Pioneer` (alder, birch), `Intermediate` (beech), `Durable` (oak, Sitka, pine).
    - `h = min + (max - min) * clamp((60 - dbh) / 50, 0, 1)`.
    - Group maximum/minimum: Pioneer `0.10/0.04`, Intermediate `0.075/0.035`, Durable `0.055/0.03`. Every value stays inside the owner-locked 3–10%/yr band, and hazard is non-increasing with diameter.
  - `DeadwoodDecay.cs` — standing `1%/yr`, fallen `6%/yr` of remaining volume; stage loss boundaries `10/25/50/75/95%`; completion at 95% loss (5% remaining). The old permanent 12% floor is not carried over.
  - `DeadwoodEngine.cs` — version gate (`Disabled` default, `SnagDecayV1` enabled), validation, canonical `DeadwoodId` order, annual decay-then-fall order, exactly one 64-bit keyed roll per still-standing stem under `SNAG-FALL-v1-<species>/<deadwoodId>`, and no transcendentals.
  - `DeadwoodReadout.cs` — immutable Habitat readout: standing/fallen counts and volumes, large-diameter (`>= 20 cm`) counts and volume, five active stage counts, stage-mix count, completed-this-year count and returned volume.
- **Standalone offline gate** `tests/Core/Deadwood/**`: 50 checks across VersionGate, Hazard, Decay, Lifecycle, Determinism, Readout, Validation and Hygiene. No package or project references.

## Files changed (versus base 71cfb473)

New files only:

- `specs/multi-2d-standing-snags-decay-v1/{spec,plan,tasks}.md`
- `specs/multi-2d-standing-snags-decay-v1/checklists/requirements.md`
- `Tools/MultiRackSitkaP1Lab/src/Core/NaturalProcesses/Deadwood/{DeadwoodContracts,DeadwoodDecay,DeadwoodEngine,DeadwoodHazard,DeadwoodReadout}.cs`
- `Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/{SitkaP1.Deadwood.Tests.csproj,Program,TestRunner,Fixtures,VersionGateTests,HazardTests,DecayTests,LifecycleTests,DeterminismTests,ReadoutTests,ValidationTests,HygieneTests}.cs`
- This handoff file.

**Zero existing files modified.** No serialized Unity file, asset, package, ProjectSettings, solution, roadmap, `Docs/Project/**`, `AnnualPipeline.cs`, `RngSalts.cs`, `Stage4Records.cs`, `FallenDeadwoodRecord`, UI or existing test project was touched.

## Player-facing result

None yet. Part 1 is a library that nothing calls.

In Part 2, a natural death will appear as **Standing deadwood** and a windthrow or retained felling as **Fallen deadwood**. Stems will read **Fresh**, **Early decay**, **Moderate decay**, **Advanced decay**, **Very advanced decay**, then **Complete breakdown**, with no calibration tags in the live UI. The Habitat lens will be able to show standing and fallen counts and volume, large-diameter deadwood and the mix of decay stages.

## Simulation / save impact

None in Part 1. `DeadwoodModelVersion.Disabled` returns the active stems unchanged in caller order, makes zero draws, performs zero evaluations and returns an empty readout. No save schema is read or written.

## Anchors

- **MUST-NOT-CHANGE:** all nine frozen baselines, Scenario One, save anchors, existing Wave 2 / Birch-Alder / Scots pine digests, Unity `Assets/`, `Docs/Project/**`, the Strategic Roadmap and `main` at `bdeb6a32`. Untouched because no existing file changed.
- **NEW PIN (intentionally changed):** canonical offline digest `f8a67cba5afb1a087375f862289ca9b26b2d67dc330f7107a6d20a53e3eae409` (SDK 8.0.133, linux-x64). It covers hazard curves, decay trajectories, keyed rolls and a fixed 120-year population run, with doubles encoded as raw IEEE-754 bits.

## Verification run

Working directory: `Tools/MultiRackSitkaP1Lab`.

```text
$ dotnet --version
8.0.133

$ dotnet restore tests/Core/Deadwood/SitkaP1.Deadwood.Tests.csproj
  Restored .../SitkaP1.Deadwood.Tests.csproj                                                exit 0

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
SUITE Decay: 9/9 passed, 0 failed
SUITE Determinism: 6/6 passed, 0 failed
SUITE Hazard: 8/8 passed, 0 failed
SUITE Hygiene: 2/2 passed, 0 failed
SUITE Lifecycle: 6/6 passed, 0 failed
SUITE Readout: 5/5 passed, 0 failed
SUITE Validation: 8/8 passed, 0 failed
SUITE VersionGate: 6/6 passed, 0 failed
TOTAL: 50/50 passed, 0 failed
DIGEST canonical-sha256 f8a67cba5afb1a087375f862289ca9b26b2d67dc330f7107a6d20a53e3eae409  (run1 and run2)
```

File-boundary check versus base `71cfb473`: **0 modified tracked files**; 21 new files, all inside the four authorised prefixes (`specs/multi-2d-`, `Tools/MultiRackSitkaP1Lab/src/Core/NaturalProcesses/Deadwood/`, `Tools/MultiRackSitkaP1Lab/tests/Core/Deadwood/`, `Docs/Handoffs/`). Evidence: `file-boundary.txt` in the evidence root.

Skipped deliberately, per the engine-only lane brief: unrelated test suites, full 2D gate, browser suites, safety-script self-tests and all Unity checks.

## Integration prerequisites (for the single integrator; not done here)

1. **Existing NaturalProcesses test project.** `tests/Core/NaturalProcesses/SitkaP1.NaturalProcesses.Tests.csproj` recursively compiles `src/Core/NaturalProcesses/**` and currently removes only `Senescence`. It will pick up `Deadwood/**` and fail to compile because the module references `SitkaP1.Core.SpeciesWave2`. Add either `<Compile Remove="../../../src/Core/NaturalProcesses/Deadwood/**/*.cs" />` (matches the Senescence precedent) or `<Compile Include="../../../src/Core/SpeciesWave2/**/*.cs" />`. That project's recursive hygiene scan also reads the new folder; `HYG-01` already checks the banned list.
2. **RNG registration.** Part 2 must register `SNAG-FALL-v1-` in `RngSalts.cs` and confirm prefix freedom. `HYG-02` checks it against every family registered at base plus the merged Senescence prefix.
3. **Save precision.** `Restore` requires the stored stage to agree with the stored remaining volume. Part 2 persistence must preserve binary double precision or re-derive and validate the stage on load.
4. **Cause mapping.** Part 2 maps overcrowding/old-age deaths to `NaturalDeath`, storms to `Windthrow`, and Leave as Fallen Deadwood to `RetainedFelling`; Part 1 does not edit those call sites.
5. **Disabled readout.** While disabled the engine returns an empty `Habitat`; Part 2 should not present it as a live count. `Active` is returned unchanged and remains the source for persistence/render.

## Known limitations

- No species-specific decay rates in v1; species group affects snag fall only. This is a deliberate, documented simplification.
- No deliberate girdling, biodiversity score, carbon accounting or economic value.
- `Completed` records are a per-year list. Long-term archive/continuity storage is a Part 2 persistence decision.
- The main `SitkaP1.Core` project was not built in this lane because it needs the out-of-scope `.p0ref` binary; this matches the Senescence precedent.

## Unrelated work preserved

- `/media/jer/Files/CCF-Primary` working-tree changes and untracked operations notes were not touched.
- All other 2D lanes, Unity lanes, `main`, the roadmap and `Docs/Project/**` were not touched.

## Decisions needed

None for Part 1. Part 2 product/wiring choices remain for its own packet.

## Verification question answered

**Does the isolated engine prove the locked Track B behaviour — one continuous record, posture-correct entry, diameter/species-shaped 3–10%/yr snag fall, slow standing vs faster fallen decay, Stages 0–4, a Stage 5 exit with no 12% floor, clean labels, and a disabled no-op — under a clean pinned-SDK build and two byte-identical offline runs?** Yes, with 50/50 checks and digest `f8a67cba…e3eae409`.

## Worker assessment

Ready for review: **Yes**.

Recommended next step: independent review on a fresh, separate thread from this builder, against base `71cfb473` and the spec, returning APPROVED / NEEDS CHANGES / REJECTED. **Do not merge.**
