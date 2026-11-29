# Standing Deadwood (Snags) and Gradual Decay V1

- **Spec ID** `SPEC-multi-2d-standing-snags-decay-v1`
- **Status** APPROVED / IMPLEMENTING (Part 1); Part 2 DEFERRED
- **Owner** Overall Manager
- **Decision** Playable Milestone 9 Part 1 isolated engine packet (2026-11-29)
- **Task class** SPEC REQUIRED
- **Created** 2026-11-29
- **Last updated** 2026-11-29
- **Milestone** Playable Milestone 9 — Standing Deadwood (Snags) & Gradual Decay, Part 1 (isolated engine)
- **Related evidence** `Docs/Project/decision-log.md` (D-030, D-050, D-059), `Docs/Handoffs/MultiRack-Simulation-20261116/2D_Simulator_Strategic_Roadmap.md` (v1.27, Track B), `Tools/MultiRackSitkaP1Lab/src/Core/Stage4Records.cs`, `Tools/MultiRackSitkaP1Lab/src/Core/NaturalProcesses/Senescence/`
- **Supersedes / superseded by** none

## Product intent

Existing 2D deadwood is a flat fallen-stem record: it has a cause, a stem volume and a position, but no posture and no decay. This makes every biological death look instantly fallen and leaves deadwood unchanged forever, so the Habitat lens cannot honestly show standing snags, slow breakdown, or the point where a stem has fully returned to the forest floor.

Part 1 adds a self-contained, deterministic deadwood lifecycle model with two linked behaviours:

1. **Standing snags that eventually fall** — non-mechanical natural deaths (overcrowding, old age) start standing, while windthrow and retained felling start fallen. A standing stem has a gentle annual chance of falling, shaped by trunk diameter (thicker stems stand longer) and broad species group (oak and conifers outlast birch and alder).
2. **Gradual decay across Stages 0–4, then exit at Stage 5** — standing stems decay slowly (about 1% of remaining volume per year); once fallen, ground-contact decay is faster. Stage 5 is complete breakdown into the forest floor, and the stem leaves the active coarse-deadwood count. The old 3D permanent 12% floor is deliberately **not** carried over.

A dead stem keeps **one continuous record** from death to complete breakdown. Falling changes posture on that record; it never creates a second record or double-counts volume.

**Part 1 (this branch)** delivers the isolated, pure .NET 8 computation library and its standalone offline console test gate. Nothing calls it.

**Part 2 (explicitly DEFERRED)** will wire the engine into `AnnualPipeline.cs`, `RngSalts.cs`, Version 3 saves and the Habitat lens, and will map existing deadwood causes onto the new entry kinds.

## Problem

- `FallenDeadwoodRecord` has no posture or decay state, so a natural death and a windthrow are indistinguishable on the map after the year of death.
- Standing deadwood is ecologically distinct from fallen deadwood (habitat, decay rate, fall hazard), and the simulator currently cannot represent it.
- Without a decay exit, deadwood volume never returns to the forest floor, which contradicts the locked decision to drop the permanent 12% floor.
- Without a version gate, adding annual rolls would change frozen baselines and older saves.

## Goals

- Define a version-gated, pure, deterministic annual deadwood lifecycle evaluator for the six `SpeciesMoistureTable` species.
- Model one immutable record per dead stem across standing and fallen postures, with no duplicate record when a snag falls.
- Apply a gentle annual snag-fall hazard in the locked 3–10%/yr band, decreasing with trunk diameter and ordered by broad species group.
- Apply slow standing decay and faster fallen decay, assigning Stages 0–4 from remaining volume and completing at Stage 5.
- Provide plain-English posture, stage and habitat readout labels with no calibration tags in player-facing strings.
- Guarantee `Disabled` (default) is a byte-identical no-op: zero draws, zero evaluations, zero state changes.
- Prove the behaviour with a standalone offline test suite, run twice with a pinned deterministic digest.

## Non-goals

- No wiring into `AnnualPipeline.cs`, `RngSalts.cs`, `MultiAreaContinuation`, saves, `src/Ui/**`, `src/Core/Stage4Records.cs` or `FallenDeadwoodRecord` in Part 1.
- No edits to any existing file, any other test project, the solution file, Unity `Assets/`, packages, ProjectSettings, `Docs/Project/**` or the Strategic Roadmap.
- No deliberate tree girdling (parked by the owner).
- No biodiversity score, economic value, habitat-quality rating or carbon accounting.
- No species-specific decay-rate differences in v1; decay differs only by posture. Species group affects snag-fall hazard only.
- No fitted Irish deadwood-decay dataset; every numeric value is gameplay calibration `[C]`.

## Player workflows

Not applicable in Part 1 (pure offline library with no runtime call site).

In Part 2 (deferred), a natural death appears as **Standing deadwood**, a windthrow or retained felling appears as **Fallen deadwood**, and each stem advances through **Fresh**, **Early decay**, **Moderate decay**, **Advanced decay** and **Very advanced decay** before disappearing as **Complete breakdown**. The Habitat lens will report standing and fallen counts and volume, large-diameter deadwood (≥20 cm), and the mix of decay stages, with no calibration tags on screen.

## Functional requirements

### FR-1 — One continuous deadwood record

- Define `DeadwoodStem` with: `DeadwoodId`, `TreeId`, `AreaId`, `SpeciesId`, `XM`, `ZM`, `EntryYear`, `EntryKind`, `DbhCm`, `HeightM`, `OriginalVolumeM3`, `Posture`, `DecayStage`, `RemainingVolumeM3`, `FallYear`, `CompletionYear`.
- `DeadwoodId` identifies the stem for its whole life. It must not change when the stem falls, advances stage, or completes.
- A stem exists in exactly one of three states at any time: active standing (`Posture == Standing`), active fallen (`Posture == Fallen`), or completed (`DecayStage == CompleteBreakdown`, only in the result's `Completed` list).
- `FallYear` records an actual fall only. A stem that completes while standing stays `Posture == Standing` with `FallYear == null`; completion must never invent a fall.
- A fall mutates only `Posture` and `FallYear` (plus that year's decay), never identity, volume or stage history. No second record may be created for the same `DeadwoodId`, or for the same `(AreaId, TreeId)` pair.
- Construct records only through public factories so entry semantics cannot be reversed:
  - `DeadwoodStem.NaturalDeath(...)` → `Posture == Standing`, `DecayStage == Fresh`, `FallYear == null`;
  - `DeadwoodStem.Windthrow(...)` → `Posture == Fallen`, `DecayStage == Fresh`, `FallYear == EntryYear`;
  - `DeadwoodStem.RetainedFelling(...)` → `Posture == Fallen`, `DecayStage == Fresh`, `FallYear == EntryYear`;
  - `DeadwoodStem.Restore(...)` for an already-active record with explicit posture/stage/remaining state.
- A record with `EntryKind == NaturalDeath` can never be constructed initially fallen; windthrow and retained felling can never be constructed initially standing, and both mechanical kinds must have `FallYear == EntryYear`.
- `FallYear` is non-null exactly when the stem is fallen; `CompletionYear` is null for every active record. A completed fallen stem has `FallYear <= CompletionYear`.
- `OriginalVolumeM3` is immutable. `RemainingVolumeM3` is always `> 0` for an active record and `<= OriginalVolumeM3`.

### FR-2 — Annual snag-fall hazard

- Reuse the six species IDs directly from `SpeciesMoistureTable`. Do not define a second species vocabulary.
- Map each species to exactly one broad snag-fall group:
  - `Pioneer` — `common-alder`, `downy-birch` (fall fastest);
  - `Intermediate` — `european-beech`;
  - `Durable` — `sitka-spruce`, `scots-pine`, `sessile-oak` (stand longest).
- For a stem of diameter `d = DbhCm`, define `thicknessFactor(d) = clamp((60 - d) / (60 - 10), 0, 1)`, so thin stems (`d <= 10 cm`) use the group maximum and thick stems (`d >= 60 cm`) use the group minimum.
- Annual hazard is `h = minimumAnnualHazard + (maximumAnnualHazard - minimumAnnualHazard) * thicknessFactor(d)`.
- Locked group values (all `[C]`):

| Group | Species | Maximum (thin) | Minimum (thick) |
| --- | --- | ---: | ---: |
| `Pioneer` | common-alder, downy-birch | 0.10 | 0.04 |
| `Intermediate` | european-beech | 0.075 | 0.035 |
| `Durable` | sitka-spruce, scots-pine, sessile-oak | 0.055 | 0.03 |

- Required properties: every hazard is finite and inside `[0.03, 0.10]`; hazard is non-increasing in diameter; at equal diameter `Pioneer > Intermediate > Durable`; the group maximum and minimum are attained at `d <= 10` and `d >= 60`; hazard does not depend on year, seed, position, volume or decay stage.
- Expose read-only per-species profiles (`SpeciesId`, `Group`, `MinimumAnnualHazard`, `MaximumAnnualHazard`, `Evidence`) and `AnnualSnagFallHazard(speciesId, dbhCm)`; do not hide numeric literals in tests or Part 2.
- `Disabled` performs no hazard evaluation and does not reject unknown species.

### FR-3 — Decay progression and Stage 5 exit

- Apply one annual decay step per active stem using the posture held at the start of the year.
- Locked rates (all `[C]`):
  - standing: `1%` of **remaining** volume per year (`0.01`);
  - fallen: `6%` of **remaining** volume per year (`0.06`).
- `RemainingVolumeM3` is multiplied by `(1 - rate)`; decay is therefore gradual, monotone and never negative. No transcendental function is used. If multiplication would round back to the same volume (possible only at subnormal scale), the result moves down by one representable step so decay always progresses; the result may be zero.
- Assign `DecayStage` by comparing the **remaining fraction** `RemainingVolumeM3 / OriginalVolumeM3` directly with the locked remaining fractions. Do not classify through `1 - remaining/original`, because that subtraction can round a stem sitting exactly on a boundary into the lower stage:
  - `Fresh` — remaining `> 0.90`;
  - `Early` — remaining `<= 0.90` and `> 0.75`;
  - `Moderate` — remaining `<= 0.75` and `> 0.50`;
  - `Advanced` — remaining `<= 0.50` and `> 0.25`;
  - `VeryAdvanced` — remaining `<= 0.25` and `> 0.05`;
  - `CompleteBreakdown` — remaining `<= 0.05`.
- The boundaries are inclusive at the locked fraction: `0.90` remaining is `Early`, `0.75` is `Moderate`, `0.50` is `Advanced`, `0.25` is `VeryAdvanced`, and `0.05` is `CompleteBreakdown`. Tests must cover each boundary and its adjacent representable values.
- Stage is monotone non-decreasing. A stem may skip a stage in one year only if the annual step crosses a boundary; the result must still report the advance to the final stage.
- Stage 5 is complete breakdown: the stem exits the active coarse-deadwood count, `RemainingVolumeM3` becomes `0`, `CompletionYear` is set, and the event reports the volume returned to the forest floor. The stem is not carried into `Active`. Completion preserves the posture held at the start of the year and never invents a `FallYear`.
- There is no permanent percentage floor. A stem must be able to pass below 12% and below 10% remaining while still active at `VeryAdvanced`, then complete at the locked 5% threshold.
- Decay never increases volume, never changes `DbhCm`, `HeightM` or `OriginalVolumeM3`, and never moves a stem between areas.

### FR-4 — Annual evaluation order, determinism and version gate

- Define `public enum DeadwoodModelVersion { Disabled = 0, SnagDecayV1 = 1 }`; `Disabled` is the default for `DeadwoodYearRequest`.
- When `Disabled`:
  - return the caller's active stems unchanged, in the caller's order;
  - `Completed` and `Events` are empty; `RngDrawCount == 0`; `StemsEvaluated == 0`;
  - perform no species, diameter, stage or volume evaluation, and do not throw for an unknown species;
  - still reject a null request, `Year < 1`, and an undefined model value.
- When `SnagDecayV1`:
  - snapshot caller collections defensively by plain enumeration; later caller mutation must not alter the request or result;
  - validate every stem: non-null, non-blank/duplicate `DeadwoodId`, non-blank `TreeId`/`AreaId`, unique `(AreaId, TreeId)`, supported `SpeciesId`, finite position, positive finite `DbhCm`/`HeightM`/`OriginalVolumeM3`, active stage `Fresh..VeryAdvanced`, consistent `FallYear`/`CompletionYear`, `0 < RemainingVolumeM3 <= OriginalVolumeM3`, `EntryYear <= Year`, and `FallYear <= Year` when fallen;
  - reject a stem whose entry or recorded fall lies after the evaluation year; disabled evaluation still passes historical/unknown records through unchanged;
  - evaluate in `DeadwoodId` ordinal order so caller order cannot affect any fate or output order;
  - per active stem: apply that year's decay; if it reaches the completion threshold, complete it and emit no fall roll; otherwise update the stage and, if still standing, make **exactly one** stateless keyed roll and fall the stem when `roll < hazard`.
- Keyed roll: key `SNAG-FALL-v1-<species>/<deadwoodId>`, hashed with 64-bit FNV-1a over every **UTF-16 code unit** of the key (offset basis `14695981039346656037`, prime `1099511628211`), then mixed with `year` and `seed` through the same SplitMix64 steps as Model 1, returning the top 53 bits as a uniform double in `[0, 1)`. No `System.Random`, clock, I/O or ambient state. At least one independently computed hash/roll vector must be pinned in the offline tests before persistence.
- The key builder accepts only the six supported species IDs. None contains `/`, so `prefix + speciesId + "/" + deadwoodId` is injective even when a deadwood ID contains `/`.
- Output lists (`Active`, `Completed`, `Events`, readout) are immutable snapshots and are ordered deterministically by `DeadwoodId` ordinal.
- Version discipline: `SnagDecayV1` and `SNAG-FALL-v1-` are new and have never been accepted, registered or persisted. Any change to the roll, decay rates, thresholds or hazard curves after Part 2 integration requires `SnagDecayV2`, never an edit to v1.

### FR-5 — Habitat readout and player-facing wording

- `DeadwoodYearResult` exposes an immutable `DeadwoodHabitatReadout` computed from the year's `Active` and `Completed` lists:
  - `TotalCount`, `TotalVolumeM3`;
  - `StandingCount`, `StandingVolumeM3`, `FallenCount`, `FallenVolumeM3`;
  - `LargeDiameterCount`, `LargeDiameterVolumeM3` using the locked threshold `DbhCm >= 20`;
  - `StageCounts` for stages `Fresh..VeryAdvanced` (sum equals `TotalCount`) and `DecayStageCount` (number of stages with at least one stem);
  - `CompletedThisYearCount`, `CompletedThisYearVolumeM3`.
- Completed stems never appear in active counts or volumes.
- Player-facing strings are plain natural forestry wording and contain no `[C]`, `[E]`, `[T]` or `[I]` tags, no `"calibration"`, and no academic disclaimer:
  - posture: `"Standing deadwood"`, `"Fallen deadwood"`;
  - stages: `"Fresh"`, `"Early decay"`, `"Moderate decay"`, `"Advanced decay"`, `"Very advanced decay"`, `"Complete breakdown"`.
- Expose `DeadwoodText.PostureLabel` and `DeadwoodText.StageLabel`; internal documentation may carry evidence labels.

### FR-6 — Integration boundary

- Pure .NET 8 BCL-only library in namespace `SitkaP1.Core.NaturalProcesses.Deadwood` under `Tools/MultiRackSitkaP1Lab/src/Core/NaturalProcesses/Deadwood/`.
- Zero I/O, zero system clock, zero `System.Random`, zero Unity references, zero P0 references, zero project or package references.
- Zero edits to any existing file in Part 1. Part 2 integration is deferred to a separate packet.

## Authority and source of truth

- **Accepted product intent.** The Playable Milestone 9 Part 1 task packet (2026-11-29), the locked Track B owner choices recorded in the Strategic Roadmap v1.27, Decision Log (`D-030` verification/integration language, `D-050` versioned model/stream discipline, `D-059` evidence honesty), Current Milestone and Game Brief.
- **Implementation facts.** Inspected repository at base `71cfb473cfcbf3af1e1fc3b8fe0ff2891b1e8ec5` (`origin/integration/2d-sim`): `FallenDeadwoodRecord`, `FelledStemDeadwood`, `SpeciesMoistureTable`, `RngSalts`, the Senescence Part 1 module and its offline test project.
- **Spec authority.** Approved and task-level implementation authority for Part 1 only, subordinate to the project authority hierarchy.

## Provenance and evidence classification (Track B)

The locked owner design combines general deadwood-ecology knowledge with deliberate gameplay calibration. No fitted Irish snag-fall or decay dataset was supplied to this lane, and none is invented.

| Element | Evidence class | Provenance and evidence limit |
| --- | --- | --- |
| Non-mechanical natural deaths start standing; windthrow and retained felling start fallen | `[I]` Inference | General silvicultural/ecological expectation and the locked owner choice; not a measured Irish outcome distribution. |
| Thicker stems stand longer than thin suppressed stems | `[I]` Inference | General deadwood-ecology expectation used qualitatively; no fitted diameter–fall curve. |
| Oak and conifers outlast birch and alder as standing snags | `[I]` Inference | Broad species-group ordering only; beech is placed in an intermediate group as a deliberate simplification. Not a measured Irish species ranking. |
| Annual snag-fall hazards (`0.03–0.10`), diameter band `10–60 cm`, group maxima/minima | `[C]` Calibration | Chosen to keep fall inside the owner-locked 3–10%/yr band, make diameter monotonically protective and preserve strict group ordering. |
| Standing loss `1%/yr`, fallen loss `6%/yr` | `[C]` Calibration | Deliberate teaching/simulation rates: slow standing decay and clearly faster ground-contact decay, without claiming measured Irish decomposition constants. |
| Stage loss boundaries `10/25/50/75/95%` and Stage 5 exit at 95% loss | `[C]` Calibration | Produces five visible active stages and a definite return to the forest floor; deliberately replaces the old permanent 12% floor. |
| Large-diameter habitat threshold `>= 20 cm` | `[C]` Calibration | Locked Part 2 Habitat readout threshold; not an ecological quality score. |
| No decay-rate difference between species in v1 | `[C]` Calibration | Deliberate simplification to keep v1 reviewable; species group affects fall hazard only. |

### Calibration disclosure

All numeric fall hazards, decay rates and stage boundaries in this module are gameplay calibration (`[C]`), informed qualitatively by general deadwood ecology (`[I]`). They are not empirical forecasts of Irish snag fall or deadwood decomposition.

## Save / backward compatibility

- **Part 1:** Zero save impact. No save file is read or written, no save schema is changed, and no existing file is modified.
- **Version gate guarantee:** `DeadwoodModelVersion.Disabled` performs zero draws and zero state changes, so all nine frozen baselines and legacy saves remain byte-identical once wired.
- **Version 2 Phase1:** Completely untouched in both Part 1 and Part 2.
- **Part 2 (deferred):** Version 3 deadwood persistence, `RngSalts.cs` registration and `AnnualPipeline.cs` wiring will be specified and verified in Part 2.

## Security / write-back

Pure in-process computation with no file I/O, no network, no external parsing and no writes. Caller collections are defensively copied via plain enumeration; all identifiers and numerics are validated against finite/non-negative/non-empty bounds; completion is bounded by the original volume.

## Integration prerequisites and known risks

- **Existing NaturalProcesses test project (G4 integration prerequisite).** `tests/Core/NaturalProcesses/SitkaP1.NaturalProcesses.Tests.csproj` compiles `src/Core/NaturalProcesses/**/*.cs` recursively and currently removes only the Senescence folder. Once this branch is combined it will pick up the new Deadwood files and fail to compile because they reference `SitkaP1.Core.SpeciesWave2` types. Part 1 deliberately does not edit that project (outside the write fence), and **adding a `Compile Include` for Species Wave 2 is not acceptable**: the project's `JW-T64` check asserts exactly two `Compile` elements. The single integrator must add `<Compile Remove="../../../src/Core/NaturalProcesses/Deadwood/**/*.cs" />` (matching the Senescence precedent) and update `JW-T64` to assert the intended three-element exclusion set while retaining its standalone dependency guards. That project's recursive hygiene scan also reads the new folder; `HYG-01` already checks the banned list.
- **RNG registration (Part 2 prerequisite).** Part 2 must register `SNAG-FALL-v1-` in `RngSalts.cs` and confirm prefix freedom. `HYG-02` checks it against every family registered at base plus the merged Senescence prefix. Appending the entry blindly can break the existing Jay/Windstorms assertion that its six entries occupy the registry tail; update that assertion deliberately with the new family.
- **Main Core project.** `SitkaP1.Core.csproj` globs all of `src/Core/**`, so it compiles the new files while no Core code references them. No type-name clashes are expected; it is not built in this lane because it needs the out-of-scope `.p0ref`.
- **No transcendental functions.** Only IEEE-754 multiplication and comparison are used, so the pinned digest is not platform-sensitive beyond ordinary IEEE-754 semantics.
- **Restore precision.** `DeadwoodStem.Restore` requires the stored decay stage to agree exactly with the stored remaining volume. Part 2 persistence must preserve binary double precision (or re-derive and validate the stage on load); a lossy decimal round-trip could otherwise move a stem across a 10/25/50/75/95% boundary.
- **Disabled envelope.** `Disabled` still rejects `Year < 1` and undefined model values, matching the Senescence precedent. Part 2 must call it only with `Year >= 1`.

## Acceptance criteria

- **AC-1 (Version gate & baseline preservation):** `Disabled` returns 1,000 mixed active stems unchanged in caller order, with zero completed, zero events, `RngDrawCount == 0`, `StemsEvaluated == 0`, and no throw for an unknown species; `SnagDecayV1` makes exactly one roll per still-standing stem and none for fallen or completed stems.
- **AC-2 (Snag-fall hazard shape):** All six species have finite hazards inside `[0.03, 0.10]`; hazard is non-increasing across a `1–80 cm` grid; at 10, 20, 40 and 60 cm `Pioneer > Intermediate > Durable`; thin (≤10 cm) and thick (≥60 cm) stems hit the declared maximum and minimum; hazard is independent of year, seed and decay stage.
- **AC-3 (Decay and Stage 5 exit):** First-year standing loss is exactly 1% of original; first-year fallen loss is exactly 6%; stage classification compares remaining fractions directly and is inclusive at `0.90/0.75/0.50/0.25/0.05` with adjacent representable values correct; stages are monotone; a fallen stem crosses below 12% remaining, remains active at `VeryAdvanced`, and then completes at ≤5% remaining and leaves `Active`; completion returns the remaining volume to the floor and sets `CompletionYear`; a standing completion keeps `Posture == Standing` and `FallYear == null` with zero draws.
- **AC-4 (Continuous single-record lifecycle):** Natural death starts standing; windthrow and retained felling start fallen and must have `FallYear == EntryYear`; a snag that falls keeps its `DeadwoodId`, `TreeId`, original volume and stage, gains `FallYear == year`, and appears exactly once in `Active`; a stage advance and a fall can occur in the same year with exact standing-decay volume; no duplicate `DeadwoodId` or `(AreaId, TreeId)` pair is ever emitted; a completed record appears only in `Completed`.
- **AC-5 (Deterministic order-independent rolls):** Same seed/year/stems produce identical results and digest; shuffled input order produces identical output; changing seed, year, species or deadwood ID changes at least one roll; a discovered 32-bit key-hash collision pair receives distinct 64-bit rolls; 20,000 synthetic deadwood IDs give 20,000 distinct rolls; independently computed FNV-1a-64 and roll vectors match exactly.
- **AC-6 (Habitat readout & plain wording):** Counts and volumes partition active stems exactly between standing/fallen, all active stems sit in one of the five active stages, large-diameter counts use `>= 20 cm`, completed stems are excluded from active totals, and every player-facing label is free of `[C]`/`[E]`/`[T]`/`[I]`, `"calibration"` and disclaimers.
- **AC-7 (Pinned offline determinism & build gate):** Restored and built with pinned SDK 8.0.133 (`0 warnings / 0 errors` under `TreatWarningsAsErrors`), standalone console executable passes all checks with exit code 0, and two separate processes produce byte-identical output and matching pinned canonical SHA-256 digest (doubles encoded as raw IEEE-754 bits).
- **AC-8 (Hard write fence):** Only new files under the four authorised prefixes exist versus base `71cfb473`; zero existing files are modified; no Unity asset, package, ProjectSettings, solution, roadmap or `Docs/Project/**` file changes.
- **AC-9 (Timeline integrity):** Enabled evaluation rejects `EntryYear > Year` or `FallYear > Year`; disabled evaluation still passes such records through unchanged.
- **AC-9 (Part 2 — DEFERRED):** Wire snag fall and gradual decay into `AnnualPipeline.cs`, register `SNAG-FALL-v1-` in `RngSalts.cs`, persist continuous records in Version 3 saves (leaving Version 2 Phase1 untouched), and surface plain-English Habitat lens readouts in an integrated candidate.

## Stop conditions

Stop and return to the Manager if:

- product authority conflicts or a locked rule in FR-1..FR-6 is materially ambiguous;
- implementation requires modifying any file outside the four authorised prefixes;
- Part 1 cannot compile or pass offline verification without wiring Part 2, adding packages, or touching `RngSalts.cs` / `AnnualPipeline.cs` / saves;
- any frozen baseline or protected file would be altered.
