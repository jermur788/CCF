using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.NaturalProcesses.Senescence;

namespace SitkaP1.Core;

/// <summary>
/// One fixed compile-time step in the annual woodland advance pipeline (SPEC-multi-2d-s0-seam-extraction-V1 §6.2).
/// Steps read <see cref="YearInProgress.Start"/> (the immutable start-of-year root) and mutate only scratch accumulators
/// on <see cref="YearInProgress"/>. They never take <c>sync</c> and never assign <c>root</c>.
/// </summary>
internal interface IAnnualStep
{
    string Name { get; }
    void Run(YearInProgress year);
}

/// <summary>Read-only per-area metadata supplied by <see cref="MultiAreaContinuation.Advance"/> to the pipeline.</summary>
internal readonly record struct AnnualAreaSpec(string AreaId, int Seed, float AreaHa);

/// <summary>
/// Scratch accumulator for a single annual step, holding exactly the locals of <see cref="MultiAreaContinuation.Advance"/>
/// and nothing new (SPEC-multi-2d-s0-seam-extraction-V1 §6.2).
/// </summary>
internal sealed class YearInProgress
{
    internal YearInProgress(
        MultiAreaRoot start,
        bool hasWork,
        CrownModelVersion crownModel,
        Stage4Options? stage4Options,
        IReadOnlyList<AnnualAreaSpec> areas,
        Func<IReadOnlyList<IReadOnlyList<AnnualTree>>, Stage5AreaInput[]> buildStage5Inputs,
        Action<string>? afterArea,
        SiteMoistureField? siteMoisture = null,
        ulong woodlandSeed = 0,
        SenescenceModelVersion senescenceModel = SenescenceModelVersion.Disabled,
        WoodlandTerrainEcology? terrainEcology = null)
    {
        Start = start;
        TerrainEcology = terrainEcology;
        WorkingAreas = start.Areas;
        JayWindstorms = start.JayWindstorms;
        WoodlandSeed = woodlandSeed;
        SenescenceModel = senescenceModel;
        HasWork = hasWork;
        CrownModel = crownModel;
        // Terrain ecology only: wind exposure is a site factor on adult growth. Without it the options object is the same one.
        Stage4Options = terrainEcology is not null && stage4Options is not null ? terrainEcology.WithExposure(stage4Options) : stage4Options;
        Areas = areas;
        BuildStage5Inputs = buildStage5Inputs;
        AfterArea = afterArea;

        Year = start.EcologicalYear;
        Revision = checked(start.AnnualRevision + 1);
        NextAreas = new MultiAreaAreaState[start.Areas.Count];
        Records = new MultiAreaAreaYear[start.Areas.Count];
        Reports = new MultiAreaAreaReport[start.Areas.Count];
        // CrownModel 1 only: the start-of-year connected woodland, shared read-only by every area's step.
        Woodland = crownModel == CrownModelVersion.LegacyFrozen
            ? null
            : SitkaP1.Core.CrownModel.Woodland(start.Areas.SelectMany(area => area.State.Trees));
        // Stage 4 only: deadwood records are numbered in area order, then in the order the rules recorded the deaths.
        Stage4 = start.Stage4;
        Deadwood = new List<FallenDeadwoodRecord>();
        NextDeadwood = Stage4?.NextDeadwoodNumber ?? 1;
        // Phase 2 only: each rack's density route (pure Sitka or two-part mixed) and the species of every adult.
        Phase2Start = start.Phase2;
        Density = new List<Phase2DensityRecord>();
        SiteMoisture = siteMoisture;
        // Each active species family uses the same site and keeps its own adult totals.
        ScotsPineStart = start.ScotsPine is not null && start.Phase2 is not null ? start.ScotsPine : null;
        if (ScotsPineStart is not null)
        {
            ArgumentNullException.ThrowIfNull(SiteMoisture);
            ScotsPineAdults = new ScotsPineAdultTally();
            var phase2 = start.Phase2!;
            ScotsPineRack = new ScotsPineRackContext(SiteMoisture, phase2.SpeciesIdOf, ScotsPineAdults);
        }
        // Downy birch / Common alder only (null on every other woodland): the same shared site field, plus one tally per species.
        BirchAlderStart = start.BirchAlder is not null && start.Phase2 is not null ? start.BirchAlder : null;
        if (BirchAlderStart is not null)
        {
            ArgumentNullException.ThrowIfNull(SiteMoisture);
            BirchAlderBirchAdults = new BirchAlderAdultTally();
            BirchAlderAlderAdults = new BirchAlderAdultTally();
            var phase2 = start.Phase2!;
            BirchAlderRack = new BirchAlderRackContext(SiteMoisture, phase2.SpeciesIdOf, BirchAlderBirchAdults, BirchAlderAlderAdults);
        }
    }

    internal MultiAreaRoot Start { get; }
    internal bool HasWork { get; }
    internal CrownModelVersion CrownModel { get; }
    internal SenescenceModelVersion SenescenceModel { get; }
    internal Stage4Options? Stage4Options { get; }

    /// <summary>What the ground shape does this year, or null on flat and display-only woodlands (every step is then unchanged).</summary>
    internal WoodlandTerrainEcology? TerrainEcology { get; }
    internal IReadOnlyList<AnnualAreaSpec> Areas { get; }
    internal Func<IReadOnlyList<IReadOnlyList<AnnualTree>>, Stage5AreaInput[]> BuildStage5Inputs { get; }
    internal Action<string>? AfterArea { get; }

    internal int Year { get; }
    internal int Revision { get; }
    internal MultiAreaAreaState[] NextAreas { get; }
    internal MultiAreaAreaYear[] Records { get; }
    internal MultiAreaAreaReport[] Reports { get; }
    internal bool LostCrop { get; set; }
    internal AnnualTree[]? Woodland { get; set; }
    internal IReadOnlyList<MultiAreaAreaState> WorkingAreas { get; set; }
    internal MultiAreaJayWindstormsState? JayWindstorms { get; set; }
    internal MultiAreaStage4State? Stage4 { get; }
    internal List<FallenDeadwoodRecord> Deadwood { get; }
    internal int NextDeadwood { get; set; }
    internal MultiAreaPhase2State? Phase2Start { get; }
    internal List<Phase2DensityRecord> Density { get; }
    internal MultiAreaYearRecord? YearRecord { get; set; }
    internal MultiAreaStage5State? NextStage5 { get; set; }
    internal MultiAreaPhase2State? NextPhase2 { get; set; }
    internal MultiAreaEconomyState? NextEconomy { get; set; }
    internal MultiAreaScotsPineState? ScotsPineStart { get; }
    internal SiteMoistureField? SiteMoisture { get; }
    internal ulong WoodlandSeed { get; }
    internal ScotsPineAdultTally? ScotsPineAdults { get; }
    internal ScotsPineRackContext? ScotsPineRack { get; }
    internal MultiAreaScotsPineState? NextScotsPine { get; set; }
    internal MultiAreaBirchAlderState? BirchAlderStart { get; }
    internal BirchAlderAdultTally? BirchAlderBirchAdults { get; }
    internal BirchAlderAdultTally? BirchAlderAlderAdults { get; }
    internal BirchAlderRackContext? BirchAlderRack { get; }
    internal MultiAreaBirchAlderState? NextBirchAlder { get; set; }
    // Standing deadwood & gradual decay (only when the woodland was started with it; null on every other woodland).
    internal MultiAreaDeadwoodLifecycleState? NextDeadwoodLifecycle { get; set; }
}

/// <summary>
/// Integrator-owned fixed compile-time annual step list (SPEC-multi-2d-s0-seam-extraction-V1 §6.2).
/// No reflection, dynamic loading, DI container, service locator, or runtime registration API exists.
/// </summary>
internal static class AnnualPipeline
{
    internal static readonly IAnnualStep[] Steps =
    {
        WindstormStep.Instance,
        AdultGrowthStep.Instance,
        SenescenceStep.Instance,
        DeadwoodStep.Instance,
        DeadwoodLifecycleStep.Instance,
        RegenerationStep.Instance,
        YearRecordStep.Instance,
        ReservedPhase2BYearEndSummaryStep.Instance,
    };
}

/// <summary>
/// Step 1: per-area adult growth, density mortality, Crop-mark pruning, and the test-only <c>afterArea</c> seam.
/// Stage 4 deadwood capture is hoisted to <see cref="DeadwoodStep"/> (permitted relocation M1).
/// </summary>
internal sealed class AdultGrowthStep : IAnnualStep
{
    internal static readonly AdultGrowthStep Instance = new();
    private AdultGrowthStep() { }

    public string Name => "AdultGrowth";

    public void Run(YearInProgress progress)
    {
        var start = progress.Start;
        var stage4 = progress.Stage4;
        var phase2Start = progress.Phase2Start;
        for (int i = 0; i < start.Areas.Count; i++)
        {
            var area = progress.WorkingAreas[i];
            var original = start.Areas[i];
            var windDeaths = ReferenceEquals(area, original) ? Array.Empty<AnnualDeath>() : area.State.Trees
                .Select(tree => tree.Death).OfType<AnnualDeath>()
                .Where(death => death.Cause == StormAdapter.WindthrowCause && death.EcologicalYear == progress.Year + 1).ToArray();
            var info = progress.Areas[i];
            AnnualState next;
            if (area.State.Trees.Any(tree => tree.IsLiving))
            {
                AnnualReport report;
                AnnualState stepped;
                if (phase2Start is not null)
                {
                    var (mixedReport, mixedNext, record) = Phase2MixedDensity.StepRack(area.AreaId, area.State, info.Seed, info.AreaHa,
                        progress.Woodland!, treeId => stage4!.PruningOf(treeId).Lifts, progress.Stage4Options!, phase2Start.BroadleafOf,
                        progress.ScotsPineRack, progress.BirchAlderRack, progress.SiteMoisture, progress.SenescenceModel);
                    (report, stepped) = (mixedReport, mixedNext);
                    progress.Density.Add(record);
                }
                else
                    (report, stepped) = stage4 is not null
                        ? MultiAreaAnnual.StepStage4(area.State, info.Seed, info.AreaHa, progress.Woodland!,
                            treeId => stage4.PruningOf(treeId).Lifts, progress.Stage4Options!)
                        : progress.CrownModel == CrownModelVersion.LegacyFrozen
                            ? MultiAreaAnnual.Step(area.State, info.Seed, info.AreaHa)
                            : MultiAreaAnnual.Step(area.State, info.Seed, info.AreaHa, progress.CrownModel, progress.Woodland);
                next = stepped;
                if (windDeaths.Length > 0) report = report with
                {
                    Before = WorkRules.Summarize(original.State.Trees, info.AreaHa),
                    Deaths = Array.AsReadOnly(windDeaths.Concat(report.Deaths).ToArray()),
                };
                progress.Records[i] = new MultiAreaAreaYear(area.AreaId, report.Before, report.After,
                    Array.AsReadOnly(report.Deaths.ToArray()), NoLivingStems: false);
                progress.Reports[i] = new MultiAreaAreaReport(area.AreaId, report);
            }
            else
            {
                // Naturally empty (owner D-5): the engine is not run for this area; its dead roster is carried forward.
                next = new AnnualState(checked(progress.Year + 1), area.State.Trees);
                var empty = WorkRules.Summarize(area.State.Trees, info.AreaHa);
                progress.Records[i] = new MultiAreaAreaYear(area.AreaId,
                    windDeaths.Length > 0 ? WorkRules.Summarize(original.State.Trees, info.AreaHa) : empty, empty,
                    Array.AsReadOnly(windDeaths), NoLivingStems: windDeaths.Length == 0);
                progress.Reports[i] = new MultiAreaAreaReport(area.AreaId, null);
            }
            // Crop marks are plan state: a mark on a tree that died this year is cleared in the same publish.
            var livingIds = next.Trees.Where(tree => tree.IsLiving).Select(tree => tree.TreeId).ToHashSet(StringComparer.Ordinal);
            var crops = area.CropTreeIds.Where(livingIds.Contains).ToArray();
            progress.LostCrop |= crops.Length != area.CropTreeIds.Count;
            progress.NextAreas[i] = new MultiAreaAreaState(area.AreaId, next, Array.AsReadOnly(crops));
            progress.AfterArea?.Invoke(area.AreaId);
        }
    }
}

/// <summary>
/// Step 1b (SPEC-multi-2d-senescence-late-growth-v1 Part 2): one natural old-age death evaluation per populated area after this
/// year's growth and density mortality, before deadwood capture. Disabled (the default) returns at once: nothing is evaluated, no
/// roll is drawn and no state changes, so every frozen baseline, legacy save and old-age-free woodland is untouched.
/// <para>
/// Every living post-growth tree is submitted with its own species and persisted age; the Part 1 engine makes exactly one keyed
/// roll per tree under its own versioned prefix and returns at most one death per tree. Each death is applied as a biological
/// death (<see cref="LifeStates.ApplyBiologicalDeath"/>) with cause <c>old-age</c>, never as a Fell: the tree yields no timber,
/// its Crop designation is cleared in the same publish, and <see cref="DeadwoodStep"/> turns it into the same fallen-deadwood
/// record every other natural death uses, which the standing-deadwood lifecycle then treats as a standing snag.
/// </para>
/// </summary>
internal sealed class SenescenceStep : IAnnualStep
{
    internal static readonly SenescenceStep Instance = new();
    private SenescenceStep() { }

    public string Name => "Senescence";

    public void Run(YearInProgress progress)
    {
        if (progress.SenescenceModel == SenescenceModelVersion.Disabled) return;
        int year = checked(progress.Year + 1);
        var phase2 = progress.Phase2Start;
        for (int i = 0; i < progress.Start.Areas.Count; i++)
        {
            var nextArea = progress.NextAreas[i];
            var state = nextArea.State;
            var living = state.Trees.Where(tree => tree.IsLiving).ToArray();
            if (living.Length == 0) continue;
            var inputs = new SenescenceTreeInput[living.Length];
            for (int t = 0; t < living.Length; t++)
            {
                string liveSpecies = phase2?.SpeciesIdOf(living[t].TreeId) ?? SpeciesProfile.Sitka.SpeciesId;
                inputs[t] = new SenescenceTreeInput(living[t].TreeId, DeadwoodLifecycleRules.EngineSpeciesId(liveSpecies),
                    living[t].AgeYears);
            }
            SenescenceResult result = SenescenceEngine.Evaluate(new SenescenceRequest(year, progress.Areas[i].Seed,
                progress.SenescenceModel, inputs));
            if (result.Deaths.Count == 0) continue;

            var dead = result.Deaths.ToDictionary(death => death.TreeId, StringComparer.Ordinal);
            var trees = state.Trees.Select(tree => dead.ContainsKey(tree.TreeId)
                ? LifeStates.ApplyBiologicalDeath(tree,
                    new AnnualDeath(tree.TreeId, year, SenescenceText.CauseOldAge, SenescenceText.CauseOldAge))
                : tree).ToArray();
            nextArea = nextArea with { State = state with { Trees = Array.AsReadOnly(trees) } };

            // Old-age death is a biological death, not a Fell, but it still ends a Crop designation in the same publish.
            var aliveIds = trees.Where(tree => tree.IsLiving).Select(tree => tree.TreeId).ToHashSet(StringComparer.Ordinal);
            var crops = nextArea.CropTreeIds.Where(aliveIds.Contains).ToArray();
            progress.LostCrop |= crops.Length != nextArea.CropTreeIds.Count;
            if (crops.Length != nextArea.CropTreeIds.Count) nextArea = nextArea with { CropTreeIds = Array.AsReadOnly(crops) };
            progress.NextAreas[i] = nextArea;

            // Keep the committed year record and the per-area report truthful: the new stand excludes the old-age deaths and the
            // report carries them beside the density and storm deaths. The growth audit rows are the engine's growth history and
            // are left exactly as the adult step produced them; a death never rewrites what a tree did while alive.
            var oldAgeDeaths = result.Deaths.Select(death =>
                new AnnualDeath(death.TreeId, year, death.Cause, SenescenceText.CauseOldAge)).ToArray();
            var after = WorkRules.Summarize(trees, progress.Areas[i].AreaHa);
            var nowById = trees.ToDictionary(tree => tree.TreeId, StringComparer.Ordinal);
            var record = progress.Records[i];
            progress.Records[i] = record with
            {
                After = after,
                NaturalDeaths = Array.AsReadOnly(record.NaturalDeaths.Concat(oldAgeDeaths).ToArray()),
            };
            if (progress.Reports[i].Report is { } report)
                progress.Reports[i] = progress.Reports[i] with
                {
                    Report = report with
                    {
                        After = after,
                        Deaths = Array.AsReadOnly(report.Deaths.Concat(oldAgeDeaths).ToArray()),
                        // The audit rows keep the year's growth measurements, but a victim's own After row must show the death the
                        // report now lists, or the report would disagree with its death list and the committed roster.
                        Trees = Array.AsReadOnly(report.Trees.Select(row =>
                            nowById.TryGetValue(row.Before.TreeId, out var afterTree) && !afterTree.IsLiving
                                ? row with { After = afterTree }
                                : row).ToArray()),
                    },
                };
        }
    }
}

/// <summary>
/// Step 3 (permitted relocation M1 — deadwood hoist): records Stage 4 fallen-deadwood entries in exact area index order
/// and death report order using each area's post-adult-step roster and <see cref="YearInProgress.NextDeadwood"/>.
/// </summary>
internal sealed class DeadwoodStep : IAnnualStep
{
    internal static readonly DeadwoodStep Instance = new();
    private DeadwoodStep() { }

    public string Name => "Deadwood";

    public void Run(YearInProgress progress)
    {
        if (progress.Stage4 is null) return;
        var phase2Start = progress.Phase2Start;
        for (int i = 0; i < progress.Start.Areas.Count; i++)
        {
            var report = progress.Reports[i].Report;
            if (report is null) continue;
            var area = progress.Start.Areas[i];
            var stepped = progress.NextAreas[i].State;
            var byId = stepped.Trees.ToDictionary(tree => tree.TreeId, StringComparer.Ordinal);
            foreach (var death in report.Deaths)
            {
                if (death.Cause == StormAdapter.WindthrowCause) continue;
                var dead = byId[death.TreeId];
                // Every density death carries its species (Phase 2); the volume form is the same for all three.
                progress.Deadwood.Add(new FallenDeadwoodRecord(FallenDeadwoodRecord.IdFor(progress.NextDeadwood++), dead.TreeId,
                    area.AreaId, phase2Start?.SpeciesIdOf(dead.TreeId) ?? SpeciesProfile.Sitka.SpeciesId, dead.XM, dead.ZM,
                    death.EcologicalYear, death.Cause, dead.DbhCm, dead.HeightM,
                    FallenDeadwoodRecord.StemVolumeM3(dead.DbhCm, dead.HeightM)));
            }
        }
    }
}

/// <summary>
/// Step 3b (SPEC-multi-2d-standing-snags-decay-v1 Part 2): one year of standing-snag fall and gradual decay with the Part 1
/// engine, only when the woodland was started with standing deadwood and decay. Disabled (no state) returns at once: nothing is
/// evaluated, no roll is drawn and no state changes, so every frozen baseline is untouched.
/// <para>
/// Order inside the year (Part 1 FR-3: decay uses the posture held at the start of the year): the start-of-year lifecycle is
/// reconciled with the start-of-year Stage 4 deadwood (a stem felled and left on site since the last step joins; a salvaged
/// stem leaves), then the engine evaluates every stem that was deadwood at the start of the year, then this year's deaths
/// (storm victims from <see cref="WindstormStep"/> and natural deaths from <see cref="DeadwoodStep"/>) join as fresh stems.
/// A falling snag keeps its one record; Stage 5 completions move to the ledger.
/// </para>
/// </summary>
internal sealed class DeadwoodLifecycleStep : IAnnualStep
{
    internal static readonly DeadwoodLifecycleStep Instance = new();
    private DeadwoodLifecycleStep() { }

    public string Name => "DeadwoodLifecycle";

    public void Run(YearInProgress progress)
    {
        var start = DeadwoodLifecycleRules.Reconcile(progress.Start);
        if (start is null) return;
        int year = checked(progress.Year + 1);
        var result = DeadwoodEngine.Evaluate(new DeadwoodYearRequest(year, DeadwoodLifecycleRules.EngineSeed(progress.WoodlandSeed),
            start.Model, start.Active));
        var active = result.Active.Concat(progress.Deadwood.Select(DeadwoodLifecycleRules.FreshStemFor))
            .OrderBy(stem => stem.DeadwoodId, StringComparer.Ordinal).ToArray();
        var completed = start.Completed.Concat(result.Completed.Select(DeadwoodLifecycleRules.CompletionOf)).ToArray();
        progress.NextDeadwoodLifecycle = start with
        {
            Active = Array.AsReadOnly(active),
            Completed = Array.AsReadOnly(completed),
        };
    }
}

/// <summary>
/// Pure wiring rules between the live woodland and the Part 1 deadwood engine. Every Stage 4 <see cref="FallenDeadwoodRecord"/>
/// (the death record that salvage and the economy keep using unchanged) has exactly one lifecycle stem with the same
/// DeadwoodId: active while it stands or lies decaying, then one ledger entry once it has decayed into the forest floor.
/// </summary>
internal static class DeadwoodLifecycleRules
{
    private static readonly IReadOnlySet<string> NoneExtracted = new HashSet<string>(StringComparer.Ordinal);

    /// <summary>
    /// How a recorded death enters the deadwood pool. Biological deaths (overcrowding, the legacy self-thinning cause and old
    /// age) start standing; storm windthrow and a felled stem deliberately left on site start fallen. Any other cause is refused
    /// rather than guessed, so a future death mechanism must choose its own entry kind.
    /// </summary>
    internal static DeadwoodEntryKind EntryKindFor(string cause) => cause switch
    {
        LifeStates.DensitySuppression or AnnualRules.LegacyDeathCause or SenescenceText.CauseOldAge => DeadwoodEntryKind.NaturalDeath,
        StormAdapter.WindthrowCause => DeadwoodEntryKind.Windthrow,
        FelledStemDeadwood.Cause => DeadwoodEntryKind.RetainedFelling,
        _ => throw new P1Refusal("DeadwoodCauseUnmapped",
            "no standing-deadwood entry is defined for the death cause '" + cause + "'"),
    };

    /// <summary>
    /// The engine entry year of a death record: its recorded year, except that the engine counts years from 1, so a stem felled
    /// and left during Year 0 (before the first annual step) enters at year 1, the first step that can evaluate it. Players see
    /// the recorded year from the death record, never this value.
    /// </summary>
    internal static int EntryYearFor(FallenDeadwoodRecord record) => Math.Max(1, record.DeathYear);

    /// <summary>The Part 1 species ID of a live species ID (the live European beech ID is "beech").</summary>
    internal static string EngineSpeciesId(string liveSpeciesId) => SiteMoistureLabels.TableSpeciesId(liveSpeciesId);

    /// <summary>The engine seed of every annual deadwood evaluation: the woodland seed (the experiment's generator seed).</summary>
    internal static int EngineSeed(ulong woodlandSeed) => unchecked((int)woodlandSeed);

    /// <summary>
    /// The same engine seed read from a woodland's Forest Maker recipe. A woodland that records standing deadwood is always the
    /// one its recipe generates (checked when it is created), so its generator seed is the recipe seed.
    /// </summary>
    internal static int EngineSeed(MultiAreaRoot root)
    {
        ArgumentNullException.ThrowIfNull(root);
        var recipe = root.GenesisRecipe?.Recipe
            ?? throw new P1Refusal("DeadwoodRequiresForestMaker", "standing deadwood needs a Forest Maker woodland");
        return EngineSeed(unchecked((ulong)(long)recipe.Seed));
    }

    /// <summary>
    /// The lifecycle the Part 1 engine gives these death records by the end of ecological year <paramref name="year"/>,
    /// replayed from nothing: a stem joins fresh just before the first annual step after its death year (a death during the
    /// step into year y has death year y; a stem felled and left during year y also has death year y; either is first evaluated
    /// in the step into year y + 1), and every step is one <see cref="DeadwoodEngine.Evaluate"/> at that year with the woodland
    /// seed. Stems never interact (each fall roll is keyed by its own species and DeadwoodId), so this is exactly what the live
    /// annual steps produce for each stem, whatever else the woodland held. Completions are in the engine's order (year, then
    /// DeadwoodId). The Save v3 load uses it to refuse any decay, fall or breakdown the engine cannot produce.
    /// </summary>
    internal static (IReadOnlyList<DeadwoodStem> Active, IReadOnlyList<DeadwoodLifecycleCompletion> Completed) Replay(
        DeadwoodModelVersion model, IEnumerable<FallenDeadwoodRecord> records, int seed, int year)
    {
        ArgumentNullException.ThrowIfNull(records);
        var joining = records.OrderBy(record => record.DeathYear).ToArray();
        if (joining.Length > 0 && joining[^1].DeathYear > year)
            throw new P1Refusal("SaveInconsistent", "a deadwood record does not lie after the saved year");
        var active = new List<DeadwoodStem>();
        var completed = new List<DeadwoodLifecycleCompletion>();
        int next = 0;
        for (int y = 1; y <= year; y++)
        {
            while (next < joining.Length && joining[next].DeathYear < y) active.Add(FreshStemFor(joining[next++]));
            if (active.Count == 0) continue;
            var result = DeadwoodEngine.Evaluate(new DeadwoodYearRequest(y, seed, model, active));
            active = new List<DeadwoodStem>(result.Active);
            completed.AddRange(result.Completed.Select(CompletionOf));
        }
        while (next < joining.Length) active.Add(FreshStemFor(joining[next++]));
        return (Array.AsReadOnly(active.OrderBy(stem => stem.DeadwoodId, StringComparer.Ordinal).ToArray()),
            Array.AsReadOnly(completed.ToArray()));
    }

    /// <summary>The fresh lifecycle stem of one death record, through the Part 1 factory for its entry kind.</summary>
    internal static DeadwoodStem FreshStemFor(FallenDeadwoodRecord record)
    {
        ArgumentNullException.ThrowIfNull(record);
        string species = EngineSpeciesId(record.SpeciesId);
        if (!DeadwoodHazard.IsSupportedSpecies(species))
            throw new P1Refusal("DeadwoodSpeciesUnsupported", "standing deadwood has no profile for species '" + record.SpeciesId + "'");
        var kind = EntryKindFor(record.Cause);
        int entryYear = EntryYearFor(record);
        try
        {
            return kind switch
            {
                DeadwoodEntryKind.NaturalDeath => DeadwoodStem.NaturalDeath(record.DeadwoodId, record.TreeId, record.AreaId, species,
                    record.XM, record.ZM, entryYear, record.DbhCm, record.HeightM, record.EstimatedVolumeM3),
                DeadwoodEntryKind.Windthrow => DeadwoodStem.Windthrow(record.DeadwoodId, record.TreeId, record.AreaId, species,
                    record.XM, record.ZM, entryYear, record.DbhCm, record.HeightM, record.EstimatedVolumeM3),
                _ => DeadwoodStem.RetainedFelling(record.DeadwoodId, record.TreeId, record.AreaId, species,
                    record.XM, record.ZM, entryYear, record.DbhCm, record.HeightM, record.EstimatedVolumeM3),
            };
        }
        catch (ArgumentException e)
        {
            throw new P1Refusal("DeadwoodRecordInvalid", "deadwood " + record.DeadwoodId + " cannot enter the lifecycle: " + e.Message);
        }
    }

    /// <summary>The ledger entry of one stem the engine has just completed (Stage 5).</summary>
    internal static DeadwoodLifecycleCompletion CompletionOf(DeadwoodStem stem)
    {
        if (!stem.IsComplete || stem.CompletionYear is not int completionYear)
            throw new InvalidOperationException("only a completed stem has a completion ledger entry");
        return new DeadwoodLifecycleCompletion(stem.DeadwoodId, stem.TreeId, stem.AreaId, stem.SpeciesId, stem.EntryKind,
            stem.EntryYear, stem.Posture, stem.FallYear, completionYear, stem.VolumeReturnedToFloorM3);
    }

    /// <summary>
    /// The lifecycle the Habitat lens, the next annual step and a save all see: a stem salvaged since the last step leaves the
    /// active set, and a death record without a lifecycle stem (a felled stem left on site since the last step) joins as a fresh
    /// stem. Pure and idempotent; returns the same state when nothing changed and null when the woodland has no lifecycle.
    /// </summary>
    internal static MultiAreaDeadwoodLifecycleState? Reconcile(MultiAreaRoot root)
    {
        ArgumentNullException.ThrowIfNull(root);
        var state = root.DeadwoodLifecycle;
        if (state is null) return null;
        var extracted = root.JayWindstorms?.ExtractedDeadwoodIds ?? NoneExtracted;
        var tracked = new HashSet<string>(StringComparer.Ordinal);
        foreach (var stem in state.Active) tracked.Add(stem.DeadwoodId);
        foreach (var done in state.Completed) tracked.Add(done.DeadwoodId);
        List<DeadwoodStem>? joined = null;
        foreach (var record in root.Stage4?.Deadwood ?? Array.Empty<FallenDeadwoodRecord>())
        {
            if (tracked.Contains(record.DeadwoodId) || extracted.Contains(record.DeadwoodId)) continue;
            (joined ??= new List<DeadwoodStem>()).Add(FreshStemFor(record));
        }
        bool salvaged = extracted.Count > 0 && state.Active.Any(stem => extracted.Contains(stem.DeadwoodId));
        if (joined is null && !salvaged) return state;
        var active = state.Active.Where(stem => !extracted.Contains(stem.DeadwoodId))
            .Concat(joined ?? Enumerable.Empty<DeadwoodStem>())
            .OrderBy(stem => stem.DeadwoodId, StringComparer.Ordinal).ToArray();
        return state with { Active = Array.AsReadOnly(active) };
    }
}

/// <summary>
/// Step 4: Stage 5 / Phase 2 regeneration over the start-of-year regeneration state and post-adult-step woodland,
/// merging promoted adults into rosters in ordinal <c>TreeId</c> order and clearing cancelled pending/approved orders.
/// </summary>
internal sealed class RegenerationStep : IAnnualStep
{
    internal static readonly RegenerationStep Instance = new();
    private RegenerationStep() { }

    public string Name => "Regeneration";

    public void Run(YearInProgress progress)
    {
        var start = progress.Start;
        var phase2Start = progress.Phase2Start;
        var nextAreas = progress.NextAreas;
        bool hasWork = progress.HasWork;
        int year = progress.Year;

        // Stage 5 only (spec §3 steps 5a–12): after every area's adult step (an adult-empty area included), one pure step
        // over the start-of-year Stage 5 state and the post-adult-step woodland. Promoted adults join their area's roster
        // in ordinal TreeId order; consented cancellation clears pending and approved ClearUndergrowth orders too.
        if (start.Stage5 is { } phase2Stage5 && phase2Start is not null)
        {
            // Phase 2 (spec §4 steps 3d–5): all three species' regeneration and the planted juveniles in one pure step.
            var stepped = Phase2Annual.Step(phase2Stage5, phase2Start,
                progress.BuildStage5Inputs(nextAreas.Select(area => area.State.Trees).ToArray()),
                checked(year + 1), progress.Density, progress.SiteMoisture,
                start.GenesisRecipe?.Recipe, unchecked((int)progress.WoodlandSeed), progress.TerrainEcology);
            if (stepped.JayMast is { } mast && progress.JayWindstorms is { } natural)
                progress.JayWindstorms = natural with { JayMastYears = Array.AsReadOnly(natural.JayMastYears.Append(mast).ToArray()) };
            MergePromoted(nextAreas, stepped.PromotedTrees, year);
            var nextPhase2 = stepped.NextPhase2;
            // Scots pine (only when the woodland has Scots pine state): planted pine and local recruits grow,
            // die or promote on this year's cell light and covers, then local seed fills eligible gaps.
            if (progress.ScotsPineStart is { } pineStart)
            {
                var pine = ScotsPineAnnual.Step(pineStart, nextPhase2, stepped.NextStage5,
                    progress.BuildStage5Inputs(nextAreas.Select(area => area.State.Trees).ToArray()), progress.SiteMoisture!,
                    progress.WoodlandSeed, checked(year + 1), progress.ScotsPineAdults!, progress.BirchAlderStart?.Recruits);
                MergePromoted(nextAreas, pine.PromotedTrees, year);
                nextPhase2 = pine.NextPhase2;
                progress.NextScotsPine = pine.NextState;
            }
            // Downy birch and Common alder (only when the woodland has that state): planted saplings and local recruits grow,
            // die or promote on this year's light and covers, Downy birch first and then Common alder, then local seed fills
            // eligible gaps.
            if (progress.BirchAlderStart is { } nativeStart)
            {
                var native = BirchAlderAnnual.Step(nativeStart, nextPhase2, stepped.NextStage5,
                    progress.BuildStage5Inputs(nextAreas.Select(area => area.State.Trees).ToArray()), progress.SiteMoisture!,
                    progress.WoodlandSeed, checked(year + 1), progress.BirchAlderBirchAdults!, progress.BirchAlderAlderAdults!,
                    progress.NextScotsPine?.Recruits);
                MergePromoted(nextAreas, native.PromotedTrees, year);
                nextPhase2 = native.NextPhase2;
                progress.NextBirchAlder = native.NextState;
            }
            progress.NextStage5 = stepped.NextStage5 with
            {
                PendingClears = hasWork ? Array.Empty<MultiAreaClearUndergrowthOrder>() : stepped.NextStage5.PendingClears,
                ApprovedClears = hasWork ? Array.Empty<MultiAreaClearUndergrowthOrder>() : stepped.NextStage5.ApprovedClears,
            };
            progress.NextPhase2 = nextPhase2 with
            {
                PendingOrders = hasWork ? Array.Empty<MultiAreaPlantingOrder>() : nextPhase2.PendingOrders,
                ApprovedOrders = hasWork ? Array.Empty<MultiAreaPlantingOrder>() : nextPhase2.ApprovedOrders,
            };
        }
        else if (start.Stage5 is { } stage5Start)
        {
            var stepped = Stage5Annual.Step(stage5Start,
                progress.BuildStage5Inputs(nextAreas.Select(area => area.State.Trees).ToArray()),
                checked(year + 1));
            for (int i = 0; i < nextAreas.Length; i++)
            {
                var promoted = stepped.PromotedTrees[nextAreas[i].AreaId];
                if (promoted.Count == 0) continue;
                var roster = nextAreas[i].State.Trees.Concat(promoted).OrderBy(tree => tree.TreeId, StringComparer.Ordinal).ToArray();
                nextAreas[i] = nextAreas[i] with { State = new AnnualState(checked(year + 1), Array.AsReadOnly(roster)) };
            }
            progress.NextStage5 = stepped.Next with
            {
                PendingClears = hasWork ? Array.Empty<MultiAreaClearUndergrowthOrder>() : stepped.Next.PendingClears,
                ApprovedClears = hasWork ? Array.Empty<MultiAreaClearUndergrowthOrder>() : stepped.Next.ApprovedClears,
            };
        }
    }

    // Promoted adults join their area's roster in ordinal TreeId order (unchanged rule, shared by Phase 2 and Scots pine).
    private static void MergePromoted(MultiAreaAreaState[] nextAreas, IReadOnlyDictionary<string, IReadOnlyList<AnnualTree>> promotedTrees,
        int year)
    {
        for (int i = 0; i < nextAreas.Length; i++)
        {
            var promoted = promotedTrees[nextAreas[i].AreaId];
            if (promoted.Count == 0) continue;
            var roster = nextAreas[i].State.Trees.Concat(promoted).OrderBy(tree => tree.TreeId, StringComparer.Ordinal).ToArray();
            nextAreas[i] = nextAreas[i] with { State = new AnnualState(checked(year + 1), Array.AsReadOnly(roster)) };
        }
    }
}

/// <summary>
/// Step 5 (permitted relocation M2 — year-record placement): constructs <see cref="MultiAreaYearRecord"/> from the
/// adult-step rows (<see cref="YearInProgress.Records"/>), which are unmodified by regeneration.
/// </summary>
internal sealed class YearRecordStep : IAnnualStep
{
    internal static readonly YearRecordStep Instance = new();
    private YearRecordStep() { }

    public string Name => "YearRecord";

    public void Run(YearInProgress progress)
    {
        progress.YearRecord = new MultiAreaYearRecord(progress.Year, checked(progress.Year + 1), progress.Revision,
            progress.Start.WorkRevision, Array.AsReadOnly(progress.Records), progress.HasWork);
    }
}

/// <summary>
/// Step 6 (Phase 2B Economy annual hook): strict no-op when Economy is Off (<c>Start.Economy is null</c>).
/// When Economy is Enabled, records the year-end summary, resets the 40.0 h annual landowner allowance,
/// and clears any cancelled pending/approved economy state on consented work cancellation.
/// </summary>
internal sealed class ReservedPhase2BYearEndSummaryStep : IAnnualStep
{
    internal static readonly ReservedPhase2BYearEndSummaryStep Instance = new();
    private ReservedPhase2BYearEndSummaryStep() { }

    public string Name => "ReservedPhase2BYearEndSummary";

    public void Run(YearInProgress progress)
    {
        if (progress.Start.Economy is null) return;
        progress.NextEconomy = EconomyAnnualSummary.BuildYearEnd(
            progress.Start.Economy, progress.Year, checked(progress.Year + 1), progress.HasWork);
    }
}
