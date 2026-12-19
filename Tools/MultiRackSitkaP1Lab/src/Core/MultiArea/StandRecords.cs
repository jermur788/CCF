namespace SitkaP1.Core;

// MULTI-2D-ENGINE-FOUNDATION-V1 R2/R5: stand records. They live in the one commit root (so a reader never sees a thinning
// without its baseline), but they are never hashed, put in a source token or read by the annual pipeline. Baselines and
// growth checkpoints are session-only: a Load starts a fresh set from the loaded forest (see MultiAreaStandRecordsState.Start).
// Habitat Tree marks are the one saved part: Save v3 carries them in its habitatTrees block (Save v2 cannot carry them).

/// <summary>Which moment a per-tree growth checkpoint describes.</summary>
public enum TreeGrowthCheckpointKind
{
    /// <summary>The forest this in-memory session started from (genesis, or the loaded forest after a Load).</summary>
    SimulationStart = 0,

    /// <summary>Immediately before an executed thinning (a plan with at least one Fell order).</summary>
    PreThinning = 1,

    /// <summary>The current committed year (computed on read, never stored).</summary>
    Current = 2,
}

/// <summary>DBH and height of one tree at one checkpoint.</summary>
internal readonly record struct TreeSize(float DbhCm, float HeightM);

/// <summary>One stored checkpoint: every tree living at that moment, by ID. Immutable; appended, never rewritten.</summary>
internal sealed record TreeGrowthCheckpointSet(TreeGrowthCheckpointKind Kind, int EcologicalYear, int WorkRevision, string? PlanId,
    IReadOnlyDictionary<string, TreeSize> Trees);

/// <summary>One row of a tree's growth history.</summary>
internal sealed record TreeGrowthCheckpoint(string TreeId, TreeGrowthCheckpointKind Kind, int EcologicalYear, int WorkRevision,
    string? PlanId, float DbhCm, float HeightM, bool IsLiving);

/// <summary>
/// The whole-woodland stand immediately BEFORE one executed thinning (R5). Pooled over every area, living stems only:
/// arithmetic mean DBH (cm), basal area (m²/ha over the total area), stems per hectare, and timber volume as the sum of
/// <see cref="FallenDeadwoodRecord.StemVolumeM3"/> over living stems — total m³ for the whole woodland, with the per-hectare
/// figure beside it. The volume expression is the existing Unity BiologicalStemVolumeM3 (form-height ratio 0.5 for every
/// species); no second volume formula is introduced.
/// </summary>
internal sealed record PreThinningBaseline(
    int EcologicalYear,
    int WorkRevision,
    string PlanId,
    string ExecutionKey,
    int FellOrderCount,
    int LivingCount,
    double AreaHa,
    double AverageDbhCm,
    double BasalAreaM2PerHa,
    double StemsPerHa,
    double TimberVolumeM3,
    double TimberVolumeM3PerHa);

/// <summary>Pooled whole-woodland figures used by both the baseline and the current stand summary.</summary>
internal readonly record struct StandFigures(int LivingCount, double AreaHa, double AverageDbhCm, double BasalAreaM2PerHa,
    double StemsPerHa, double TimberVolumeM3, double TimberVolumeM3PerHa)
{
    /// <summary>
    /// Pools living stems over every area. Average DBH and basal area use exactly the <see cref="WoodlandStandSummaries"/>
    /// formulas; every figure is 0 when nothing is living or the area is 0.
    /// </summary>
    internal static StandFigures Of(IEnumerable<(IEnumerable<AnnualTree> Trees, float AreaHa)> areas)
    {
        int living = 0;
        double areaHa = 0.0, dbhSum = 0.0, squaredDbhSum = 0.0, volume = 0.0;
        foreach (var (trees, area) in areas)
        {
            areaHa += area;
            foreach (var tree in trees)
            {
                if (!tree.IsLiving) continue;
                living++;
                dbhSum += tree.DbhCm;
                squaredDbhSum += (double)tree.DbhCm * tree.DbhCm;
                volume += FallenDeadwoodRecord.StemVolumeM3(tree.DbhCm, tree.HeightM);
            }
        }
        if (living == 0 || areaHa <= 0.0) return new StandFigures(living, areaHa, 0.0, 0.0, 0.0, 0.0, 0.0);
        return new StandFigures(living, areaHa, dbhSum / living, squaredDbhSum * (Math.PI / 40000.0) / areaHa,
            living / areaHa, volume, volume / areaHa);
    }
}

/// <summary>
/// The session-only stand records of one root: the per-area Habitat Tree sets (ordinal, mirroring the Crop sets), every
/// pre-thinning baseline in execution order, and the stored growth checkpoints (the simulation start first, then one per
/// executed thinning). Everything is immutable and additive.
/// </summary>
internal sealed record MultiAreaStandRecordsState(
    IReadOnlyDictionary<string, IReadOnlyList<string>> HabitatTreeIdsByArea,
    IReadOnlyList<PreThinningBaseline> ThinningBaselines,
    IReadOnlyList<TreeGrowthCheckpointSet> GrowthCheckpoints)
{
    internal static readonly MultiAreaStandRecordsState Empty = new(
        new Dictionary<string, IReadOnlyList<string>>(StringComparer.Ordinal),
        Array.Empty<PreThinningBaseline>(), Array.Empty<TreeGrowthCheckpointSet>());

    /// <summary>A fresh record set whose only checkpoint is the given root's forest (no habitat marks, no baselines).</summary>
    internal static MultiAreaStandRecordsState Start(MultiAreaRoot at) => Empty with
    {
        GrowthCheckpoints = Array.AsReadOnly(new[]
        {
            Checkpoint(TreeGrowthCheckpointKind.SimulationStart, at, planId: null),
        }),
    };

    internal IReadOnlyList<string> HabitatOf(string areaId) =>
        HabitatTreeIdsByArea.TryGetValue(areaId, out var ids) ? ids : Array.Empty<string>();

    internal bool IsHabitat(string areaId, string treeId) => HabitatOf(areaId).Contains(treeId, StringComparer.Ordinal);

    internal bool IsHabitatAnywhere(string treeId) =>
        HabitatTreeIdsByArea.Values.Any(ids => ids.Contains(treeId, StringComparer.Ordinal));

    internal int HabitatCount => HabitatTreeIdsByArea.Values.Sum(ids => ids.Count);

    internal PreThinningBaseline? LastBaseline => ThinningBaselines.Count == 0 ? null : ThinningBaselines[^1];

    internal MultiAreaStandRecordsState WithHabitat(string areaId, IEnumerable<string> ids)
    {
        var map = new Dictionary<string, IReadOnlyList<string>>(HabitatTreeIdsByArea, StringComparer.Ordinal)
        {
            [areaId] = Array.AsReadOnly(ids.Distinct(StringComparer.Ordinal).Order(StringComparer.Ordinal).ToArray()),
        };
        return this with { HabitatTreeIdsByArea = map };
    }

    /// <summary>Keeps only habitat marks on trees that are living in <paramref name="areas"/>; returns whether any was dropped.</summary>
    internal (MultiAreaStandRecordsState Next, bool Lost) KeepLivingHabitat(IReadOnlyList<MultiAreaAreaState> areas)
    {
        if (HabitatCount == 0) return (this, false);
        bool lost = false;
        var map = new Dictionary<string, IReadOnlyList<string>>(StringComparer.Ordinal);
        foreach (var area in areas)
        {
            var current = HabitatOf(area.AreaId);
            if (current.Count == 0) continue;
            var living = area.State.Trees.Where(tree => tree.IsLiving).Select(tree => tree.TreeId).ToHashSet(StringComparer.Ordinal);
            var kept = current.Where(living.Contains).ToArray();
            lost |= kept.Length != current.Count;
            if (kept.Length > 0) map[area.AreaId] = Array.AsReadOnly(kept);
        }
        return lost ? (this with { HabitatTreeIdsByArea = map }, true) : (this, false);
    }

    /// <summary>Appends the baseline and the pre-thinning checkpoint of one executed thinning, taken from the root BEFORE it.</summary>
    internal MultiAreaStandRecordsState WithThinning(MultiAreaRoot before, IReadOnlyList<float> areaHa, int workRevision,
        string planId, string executionKey, int fellOrderCount)
    {
        var figures = StandFigures.Of(before.Areas.Select((area, i) => ((IEnumerable<AnnualTree>)area.State.Trees, areaHa[i])));
        var baseline = new PreThinningBaseline(before.EcologicalYear, workRevision, planId, executionKey, fellOrderCount,
            figures.LivingCount, figures.AreaHa, figures.AverageDbhCm, figures.BasalAreaM2PerHa, figures.StemsPerHa,
            figures.TimberVolumeM3, figures.TimberVolumeM3PerHa);
        var checkpoint = Checkpoint(TreeGrowthCheckpointKind.PreThinning, before, planId) with { WorkRevision = workRevision };
        return this with
        {
            ThinningBaselines = Array.AsReadOnly(ThinningBaselines.Append(baseline).ToArray()),
            GrowthCheckpoints = Array.AsReadOnly(GrowthCheckpoints.Append(checkpoint).ToArray()),
        };
    }

    /// <summary>
    /// One tree's growth history: every stored checkpoint that recorded it (in the order they were stored), then the current
    /// year from <paramref name="current"/> when the tree exists there (living, or with its size at death).
    /// </summary>
    internal IReadOnlyList<TreeGrowthCheckpoint> HistoryOf(string treeId, MultiAreaRoot current)
    {
        var rows = new List<TreeGrowthCheckpoint>();
        foreach (var set in GrowthCheckpoints)
            if (set.Trees.TryGetValue(treeId, out var size))
                rows.Add(new TreeGrowthCheckpoint(treeId, set.Kind, set.EcologicalYear, set.WorkRevision, set.PlanId,
                    size.DbhCm, size.HeightM, IsLiving: true));
        foreach (var area in current.Areas)
            foreach (var tree in area.State.Trees)
                if (string.Equals(tree.TreeId, treeId, StringComparison.Ordinal))
                    rows.Add(new TreeGrowthCheckpoint(treeId, TreeGrowthCheckpointKind.Current, current.EcologicalYear,
                        current.WorkRevision, null, tree.DbhCm, tree.HeightM, tree.IsLiving));
        return Array.AsReadOnly(rows.ToArray());
    }

    private static TreeGrowthCheckpointSet Checkpoint(TreeGrowthCheckpointKind kind, MultiAreaRoot at, string? planId)
    {
        var trees = new SortedDictionary<string, TreeSize>(StringComparer.Ordinal);
        foreach (var area in at.Areas)
            foreach (var tree in area.State.Trees)
                if (tree.IsLiving) trees[tree.TreeId] = new TreeSize(tree.DbhCm, tree.HeightM);
        return new TreeGrowthCheckpointSet(kind, at.EcologicalYear, at.WorkRevision, planId,
            new Dictionary<string, TreeSize>(trees, StringComparer.Ordinal));
    }
}
