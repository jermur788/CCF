using System.Collections.ObjectModel;
using System.Globalization;
using SitkaP1.Core.CustomWoodlandBuilder;
using SitkaP1.Core.SpeciesWave2;
using Cwb = SitkaP1.Core.CustomWoodlandBuilder.CustomWoodlandBuilder;

namespace SitkaP1.Core;

/// <summary>Per-lane stem and species summary returned alongside a generated forest-maker stand.</summary>
internal sealed record ForestMakerLaneSummary(
    string AreaId,
    string Label,
    float AreaHa,
    int TotalStems,
    int SitkaCount,
    int OakCount,
    int BeechCount,
    int ScotsPineCount = 0,
    int BirchCount = 0,
    int AlderCount = 0);

/// <summary>Complete output of <see cref="ForestMakerGenerator.Generate"/>.</summary>
internal sealed record ForestMakerResult(
    ForestMakerRecipe Recipe,
    string RecipeHash,
    string ContentHash,
    MultiAreaExperiment Experiment,
    Phase2Options Options,
    int TotalStems,
    double TotalAreaHa,
    IReadOnlyList<ForestMakerLaneSummary> Lanes,
    IReadOnlyList<string>? ScotsPineTreeIds = null,
    IReadOnlyList<string>? BirchTreeIds = null,
    IReadOnlyList<string>? AlderTreeIds = null,
    CustomWoodlandBuild? Custom = null,
    CustomMoistureField? CustomMoisture = null)
{
    /// <summary>True for a recipe whose site is the Dry Ridge &amp; Moist Slope two-zone map.</summary>
    internal bool IsTwoZone => Recipe.SpeciesMix == ForestMakerSpeciesMix.ScotsPineSitkaTwoZone;

    /// <summary>True for a recipe whose site is the Wet Valley &amp; Slope two-zone map (Downy birch / Common alder Part 2).</summary>
    internal bool IsWetValley => Recipe.SpeciesMix == ForestMakerSpeciesMix.WetValleyBirchAlder;

    /// <summary>True for the Scenario 2 working mixed forest (Sitka matrix, pine/oak/beech pockets, 25/75 dry-ridge site).</summary>
    internal bool IsWorkingMixedForest => Recipe.SpeciesMix == ForestMakerSpeciesMix.WorkingMixedForest;

    // Only new custom woodlands take species from the builder. Restore reads the saved blocks.
    // Older builder saves lack those blocks and must keep the Sitka identities their trees grew with.
    internal ScotsPineGenesis? ScotsPineGenesis(bool forNewSession = false) =>
        IsTwoZone || IsWorkingMixedForest || (forNewSession && Custom is not null && ScotsPineTreeIds is { Count: > 0 })
        ? new ScotsPineGenesis(ScotsPineTreeIds ?? Array.Empty<string>())
        : null;

    internal BirchAlderGenesis? BirchAlderGenesis(bool forNewSession = false) =>
        IsWetValley || (forNewSession && Custom is not null && (BirchTreeIds is { Count: > 0 } || AlderTreeIds is { Count: > 0 }))
        ? new BirchAlderGenesis(BirchTreeIds ?? Array.Empty<string>(), AlderTreeIds ?? Array.Empty<string>())
        : null;

    internal SiteMoistureSetting? ResolveSiteMoisture(SiteMoistureSetting? chosen)
    {
        if (Custom is not null)
        {
            chosen?.RequireValid();
            if (chosen is not null && !chosen.IsNeutral && chosen.Mode != SiteMoistureMode.CustomGrid)
                throw new P1Refusal("SiteMoistureInvalid", "a custom woodland uses its own 2.5 m moisture grid");
            return SiteMoistureSetting.CustomGrid;
        }

        chosen?.RequireValid();
        var presetSite = PresetSiteMoisture(Recipe);
        if (chosen is null || chosen.IsNeutral) return presetSite;
        if (presetSite is not null && chosen != presetSite)
            throw new P1Refusal("SiteMoistureFixedByPreset",
                "the " + SiteMoistureLabels.WholeStandLabel(presetSite) + " woodland has its own two-zone site");
        if (presetSite is null && chosen.IsTwoZone)
            throw new P1Refusal("SiteMoistureInvalid", "a two-zone site requires its Forest Maker preset");
        return chosen;
    }

    internal static SiteMoistureSetting? PresetSiteMoisture(ForestMakerRecipe recipe) => recipe.SpeciesMix switch
    {
        ForestMakerSpeciesMix.ScotsPineSitkaTwoZone => SiteMoistureSetting.DryRidgeMoistSlope,
        ForestMakerSpeciesMix.WetValleyBirchAlder => SiteMoistureSetting.WetValleyAndSlope,
        ForestMakerSpeciesMix.WorkingMixedForest => SiteMoistureSetting.DryRidgeQuarterMoistSlope,
        _ => null,
    };
}

/// <summary>
/// Deterministic, integer-only rectangular forest maker (SPEC-multi-2d-phase2a-forest-maker-V1 §5.2–§5.3).
/// Produces an ordinary validated <see cref="MultiAreaExperiment"/> and <see cref="Phase2Options"/> that run unchanged
/// on <see cref="MultiAreaContinuation"/>. Randomness uses integer SplitMix64 seeded from <see cref="ForestMakerRecipe.Seed"/>
/// and is independent of the engine's mortality RNG; its namespace prefix is registered in <see cref="RngSalts.ForestMaker"/>.
/// </summary>
internal static class ForestMakerGenerator
{
    // Accepted default Q1 (spec §5.3): species-neutral piecewise-linear mean DBH (mm) by cohort age.
    // Anchors at 20 (Enlarged80) and 47 (MA-1 Area B) are TRANSFER; other anchors are GAMEPLAY CALIBRATION — RESEARCH REQUIRED.
    private static readonly (int Age, long MeanDbhMm)[] CohortMeanDbhAnchors =
    {
        (10, 70L),
        (20, 160L),
        (30, 240L),
        (40, 300L),
        (47, 345L),
        (60, 400L),
    };

    // Accepted default Q2 (spec §5.3): MA-1 Area B older cohort parameters reused for age-60 edge broadleaves.
    private const long EdgeBroadleafMeanDbhMm = 345L;
    private const long EdgeBroadleafSpreadPer1000 = 80L;
    private const long EdgeBroadleafMinDbhMm = 220L;
    private const long EdgeBroadleafMaxDbhMm = 480L;
    private const long EdgeBroadleafHeightAtMeanMm = 27_200L;
    private const long EdgeBroadleafHeightSlopePerDbhMm = 20L;

    private const long CohortMinHeightMm = 3_500L;
    private const long CohortHeightInterceptMm = 2_000L;
    private const long CohortHeightPerDbhMm = 62L;

    internal sealed record LaneBounds(int Index, string AreaId, string Label, long X0Mm, long X1Mm, long LengthMm,
        IReadOnlyList<MillimetrePoint> Polygon)
    {
        internal long WidthMm => X1Mm - X0Mm;
    }

    internal sealed record PlacedStem(long XMm, long YMm, int AgeYears, long DbhMm, long HeightMm, string SpeciesId);

    internal sealed record LatticeCandidate(long XMm, long YMm, int CellIndex, ulong SelectionKey);

    /// <summary>Registered namespace key helper for Forest Maker deterministic streams (references <see cref="RngSalts.ForestMaker"/>).</summary>
    internal static string StreamNamespaceKey(string label) => RngSalts.ForestMaker + label;

    /// <summary>Generates a validated deterministic multi-area woodland from <paramref name="recipe"/>.</summary>
    internal static ForestMakerResult Generate(ForestMakerRecipe recipe)
    {
        ArgumentNullException.ThrowIfNull(recipe);
        // Decided by the persisted recipe flags, never by the stand shape: a save made before a flag existed has it
        // false and must regenerate its original genesis (SaveV3Codec.VerifyRecipeGenesis calls this method).
        return Generate(recipe, recipe.ClearYear0RackCorridor);
    }

    /// <summary>
    /// Generates the stand, optionally leaving the Scenario 1 Year-0 rack strip (X 18-22 m) without stems. Stems outside
    /// the strip keep their exact positions and traits: removed stems are not replaced or re-selected, so the living count
    /// falls below the nominal stocking. With <paramref name="clearYear0RackCorridor"/> false the output is unchanged.
    /// A Demo 1 recipe with <see cref="ForestMakerRecipe.ClearExtractionRackCorridors"/> drops its corridor stems the same
    /// way (including any mature edge broadleaf that falls inside a corridor); without that flag its output is unchanged.
    /// </summary>
    internal static ForestMakerResult Generate(ForestMakerRecipe recipe, bool clearYear0RackCorridor)
    {
        ArgumentNullException.ThrowIfNull(recipe);
        recipe.RequireValid();

        if (recipe.CustomWoodland is { } custom)
            return GenerateCustom(recipe, custom);

        var forms = recipe.StartingStandVersion == ScenarioOneStand.Version ? new Dictionary<string, string>(StringComparer.Ordinal) : null;
        if (forms is not null && !clearYear0RackCorridor)
            throw new P1Refusal("StartingStandUnsupported", "starting stand version 2 requires the cleared rack");
        var rackLayout = clearYear0RackCorridor ? Year0RackClearance.BuildLayout(recipe)
            : recipe.ClearExtractionRackCorridors ? Year0RackClearance.BuildDemo1Layout(recipe.WidthM, recipe.LengthM, recipe.LaneCount)
            : null;

        string recipeHash = recipe.RecipeHash();
        string experimentId = ForestMakerPresets.ExperimentIdFor(recipe, recipeHash);

        int totalStems = recipe.TotalStems();
        bool ownsCentredCells = recipe.RectangularBoundaryCellOwnership;
        LaneBounds[] lanes = LaneRectangles(recipe.WidthMm, recipe.LengthMm, recipe.LaneCount, ownsCentredCells);
        int[] quotas = ComputeLaneQuotas(totalStems, recipe.WidthMm, recipe.LaneCount, ownsCentredCells);
        RequireNonEmptyQuotas(quotas);
        int[] laneSeeds = LaneSeeds(recipe.Seed, recipe.LaneCount);

        PlacedStem[][] edgeBroadleavesByLane = EdgeBroadleaves(recipe, lanes);
        PlacedStem[] allEdgeBroadleaves = edgeBroadleavesByLane.SelectMany(list => list).ToArray();

        var areas = new MultiAreaDefinition[recipe.LaneCount];
        var laneSummaries = new ForestMakerLaneSummary[recipe.LaneCount];
        var genesisSpecies = new Dictionary<string, string>(StringComparer.Ordinal);
        var scotsPineIds = new List<string>();
        var birchIds = new List<string>();
        var alderIds = new List<string>();

        for (int i = 0; i < recipe.LaneCount; i++)
        {
            LaneBounds lane = lanes[i];
            PlacedStem[] edgeBroadleaves = edgeBroadleavesByLane[i];
            int sitkaNeeded = quotas[i] - edgeBroadleaves.Length;
            if (sitkaNeeded < 0)
            {
                throw new P1Refusal("ForestMakerInfeasibleStocking",
                    $"{lane.AreaId} quota ({quotas[i]}) is smaller than required edge broadleaves ({edgeBroadleaves.Length})");
            }

            IReadOnlyList<LatticeCandidate> selected = SelectExact(recipe.Seed, lane, quotas[i], sitkaNeeded, allEdgeBroadleaves);
            var stems = new List<PlacedStem>(quotas[i]);
            stems.AddRange(edgeBroadleaves);

            foreach (var candidate in selected)
            {
                string speciesId = PickCohortSpecies(recipe, i, candidate.CellIndex, candidate.XMm, candidate.YMm);
                var (dbhMm, heightMm) = CohortStartingSize(recipe.Seed, i, candidate.CellIndex, recipe.StartAgeYears);
                stems.Add(new PlacedStem(candidate.XMm, candidate.YMm, recipe.StartAgeYears, dbhMm, heightMm, speciesId));
            }

            // Drop (never replace) stems inside the unplanted rack strip, before ids are assigned.
            if (rackLayout is not null)
            {
                stems.RemoveAll(stem => Year0RackClearance.IsCleared(rackLayout, stem));
                // Backstop only: the recipe's minimum rack width already keeps trees in every Demo 1 rack.
                if (stems.Count == 0)
                    throw new P1Refusal("ForestMakerRackCorridorsTooNarrow",
                        $"{lane.AreaId} has no trees left outside its extraction corridors; choose fewer racks or a wider woodland");
            }

            var (trees, sitkaCount, oakCount, beechCount, pineCount, birchCount, alderCount) =
                AssignIds(lane.AreaId, stems, genesisSpecies, scotsPineIds, birchIds, alderIds);
            if (forms is not null)
            {
                trees = ScenarioOneStand.BuildRack(lane, trees, forms);
                sitkaCount = trees.Count;
            }
            string stockingNote = BuildStockingNote(recipe, lane, sitkaCount, oakCount, beechCount, pineCount, birchCount, alderCount);

            var areaDef = new MultiAreaDefinition(lane.AreaId, lane.Label, stockingNote, lane.Polygon, laneSeeds[i], trees);
            areas[i] = areaDef;
            laneSummaries[i] = new ForestMakerLaneSummary(lane.AreaId, lane.Label, areaDef.AreaHa, trees.Count, sitkaCount, oakCount, beechCount,
                pineCount, birchCount, alderCount);
        }

        double totalAreaHa = areas.Sum(a => (double)a.AreaHa);
        var experiment = new MultiAreaExperiment(
            experimentId,
            recipe.GeneratorId,
            recipe.GeneratorVersion,
            recipe.Seed,
            Array.AsReadOnly(areas))
        {
            StartingForms = forms?.AsReadOnly(),
            DisclosureOverride = ForestMakerBounds.Disclosure,
            GeneratorNoteOverride = ForestMakerBounds.GeneratorNote,
            BadgeOverride = ForestMakerPresets.BadgeFor(recipe, totalAreaHa),
        };
        experiment.Validate();

        var options = (Phase2Options.Default with
        {
            GenesisSpecies = new ReadOnlyDictionary<string, string>(genesisSpecies),
        }).RequireValid();

        string contentHash = experiment.ContentHash();

        return new ForestMakerResult(
            recipe,
            recipeHash,
            contentHash,
            experiment,
            options,
            areas.Sum(a => a.Trees.Count), // the actual living count; equals the nominal totalStems unless a rack strip was cleared
            totalAreaHa,
            Array.AsReadOnly(laneSummaries),
            scotsPineIds.Count == 0 ? null : Array.AsReadOnly(scotsPineIds.Order(StringComparer.Ordinal).ToArray()),
            birchIds.Count == 0 ? null : Array.AsReadOnly(birchIds.Order(StringComparer.Ordinal).ToArray()),
            alderIds.Count == 0 ? null : Array.AsReadOnly(alderIds.Order(StringComparer.Ordinal).ToArray()));
    }

    /// <summary>
    /// Convenience entry helper to open a <see cref="MultiAreaContinuation"/> from a validated recipe. <paramref name="siteMoisture"/>
    /// is the New Woodland whole-woodland class; null or NeutralLegacy keeps every existing woodland exactly as before.
    /// <paramref name="deadwoodModel"/> is the New Woodland standing deadwood &amp; gradual decay opt-in; the default (Disabled)
    /// keeps every existing woodland exactly as before. <paramref name="senescenceModel"/> null (the default) follows that
    /// opt-in: a woodland that records standing deadwood also records natural old-age tree death, so the two Part 2 natural
    /// processes share the same explicit, persisted New Woodland choice. Pass Disabled or OldAgeV1 to override it explicitly.
    /// </summary>
    internal static (ForestMakerResult Generated, MultiAreaContinuation Session) CreateSession(
        ForestMakerRecipe recipe,
        MultiAreaModelSelection? models = null,
        Stage4Options? stage4 = null,
        Stage5Options? stage5 = null,
        EconomyOptions? economy = null,
        SiteMoistureSetting? siteMoisture = null,
        NaturalProcesses.Deadwood.DeadwoodModelVersion deadwoodModel = NaturalProcesses.Deadwood.DeadwoodModelVersion.Disabled,
        NaturalProcesses.Senescence.SenescenceModelVersion? senescenceModel = null)
    {
        // A new creation of the exact tutorial starter opts into the cleared rack strip; the flag then travels in the
        // session recipe and the save header. Restoring a save never comes through here.
        var sessionRecipe = Year0RackClearance.AppliesTo(recipe) && !recipe.ClearYear0RackCorridor
            ? recipe with { ClearYear0RackCorridor = true }
            : recipe;
        // Scenario 2 version 2 always stands on its own hillside, however it was started.
        if (ScenarioTwo.IsHillside(sessionRecipe) && sessionRecipe.Terrain is null)
            sessionRecipe = sessionRecipe with { Terrain = WoodlandTerrainChoice.ScenarioTwoGround };
        var generated = Generate(sessionRecipe);
        var selected = models ?? MultiAreaModelSelection.Phase2;
        var session = new MultiAreaContinuation(
            generated.Experiment,
            selected,
            stage4,
            Stage5For(recipe, stage5),
            selected.IsPhase2 ? generated.Options : null,
            economy,
            genesisRecipe: generated.Recipe,
            scotsPine: selected.IsPhase2 ? generated.ScotsPineGenesis(forNewSession: true) : null,
            birchAlder: selected.IsPhase2 ? generated.BirchAlderGenesis(forNewSession: true) : null,
            siteMoisture: selected.IsPhase2 ? generated.ResolveSiteMoisture(siteMoisture) : null,
            customMoisture: selected.IsPhase2 ? generated.CustomMoisture : null,
            deadwoodModel: deadwoodModel,
            senescenceModel: senescenceModel ??
                (deadwoodModel == NaturalProcesses.Deadwood.DeadwoodModelVersion.SnagDecayV1
                    ? NaturalProcesses.Senescence.SenescenceModelVersion.OldAgeV1
                    : NaturalProcesses.Senescence.SenescenceModelVersion.Disabled));
        return (generated, session);
    }

    /// <summary>
    /// The Stage 5 options a woodland actually runs with. A custom woodland's deer browsing preset is authoritative: its
    /// pressure (None 0.0, Low 0.1, Standard 0.2, Heavy 0.4) replaces the background browse pressure, both when the session
    /// is created and when a Version 3 save is restored, so the saved and live values always agree. Every other woodland
    /// (built-in, preset, no custom recipe) gets <paramref name="stage5"/> back unchanged, so it keeps exactly 0.2.
    /// </summary>
    internal static Stage5Options? Stage5For(ForestMakerRecipe recipe, Stage5Options? stage5)
    {
        ArgumentNullException.ThrowIfNull(recipe);
        // Scenario 2 fixes its own browse pressure the same way, so a restored save always agrees with the live session.
        if (ScenarioTwo.IsPreset(recipe.PresetId))
            return (stage5 ?? Stage5Options.Default) with { BackgroundBrowsePressure = WorkingMixedForestPreset.BackgroundBrowsePressure };
        if (recipe.CustomWoodland is not { } custom)
            return stage5;
        float pressure = DeerBrowsePresets.Get(custom.DeerBrowsing).BackgroundBrowsePressure;
        return (stage5 ?? Stage5Options.Default) with { BackgroundBrowsePressure = pressure };
    }

    // ---------------------------------------------------------------- custom builder Part 2

    /// <summary>
    /// One validated custom builder result mapped into the ordinary multi-area experiment. The clipped lanes stay
    /// non-rectangular; every tree keeps its builder lane, species, age and moisture class; the shared border remains a
    /// touching edge, so competition, shade and seed rain still see one connected woodland.
    /// </summary>
    private static ForestMakerResult GenerateCustom(ForestMakerRecipe recipe, CustomWoodlandRecipe custom)
    {
        string recipeHash = recipe.RecipeHash();
        CustomWoodlandBuild build = Cwb.Build(custom);
        double shiftX = -build.Boundary.MinX;
        double shiftZ = -build.Boundary.MinZ;

        var layout = Year0RackClearance.LayoutFor(recipe);
        var retained = layout is null ? null : new List<GeneratedTree>();
        var areas = new MultiAreaDefinition[build.Lanes.LaneCount];
        var laneSummaries = new ForestMakerLaneSummary[build.Lanes.LaneCount];
        var genesisSpecies = new Dictionary<string, string>(StringComparer.Ordinal);
        var scotsPineIds = new List<string>();
        var birchIds = new List<string>();
        var alderIds = new List<string>();

        for (int laneIndex = 0; laneIndex < build.Lanes.LaneCount; laneIndex++)
        {
            WorkLane lane = build.Lanes.Lanes[laneIndex];
            char letter = (char)('A' + laneIndex);
            string areaId = "MA-" + letter;
            string label = "Lane " + letter;

            IReadOnlyList<MillimetrePoint> polygon = SimplifyCollinear(lane.Boundary
                .Select(point => new MillimetrePoint(
                    (long)Math.Round((point.X + shiftX) * 1000.0),
                    (long)Math.Round((point.Z + shiftZ) * 1000.0)))
                .ToArray());
            if (MultiAreaGeometry.TwiceSignedAreaMm2(polygon) < 0)
                polygon = polygon.Reverse().ToArray();

            var stems = new List<PlacedStem>();
            var used = new HashSet<(long, long)>();
            foreach (GeneratedTree tree in build.Stand.Trees)
            {
                if (tree.LaneIndex != laneIndex) continue;
                string speciesId = string.Equals(tree.SpeciesId, SpeciesMoistureTable.EuropeanBeech, StringComparison.Ordinal)
                    ? Phase2Species.BeechId
                    : tree.SpeciesId;
                var (dbhMm, heightMm) = CohortStartingSize(recipe.Seed, laneIndex, tree.Index, tree.AgeYears);
                (long xMm, long yMm) = Seat(polygon, used, tree.Position, shiftX, shiftZ, areaId, tree.Index);
                var stem = new PlacedStem(xMm, yMm, tree.AgeYears, dbhMm, heightMm, speciesId);
                // Apply the same Year 0 rule to the final millimetre positions, including edge seed trees.
                if (layout is not null && Year0RackClearance.IsCleared(layout, stem)) continue;
                retained?.Add(tree);
                stems.Add(stem);
            }

            var (trees, sitka, oak, beech, pine, birch, alder) =
                AssignIds(areaId, stems, genesisSpecies, scotsPineIds, birchIds, alderIds);
            string stockingNote = string.Create(CultureInfo.InvariantCulture,
                $"custom builder lane {areaId} ({lane.MeanWidthM:0.0} m mean width): " +
                $"{sitka} sitka, {oak} oak, {beech} beech, {pine} scots pine, {birch} downy birch, {alder} common alder");

            areas[laneIndex] = new MultiAreaDefinition(areaId, label, stockingNote, polygon,
                LaneSeeds(recipe.Seed, build.Lanes.LaneCount)[laneIndex], trees);
            laneSummaries[laneIndex] = new ForestMakerLaneSummary(areaId, label, areas[laneIndex].AreaHa, trees.Count,
                sitka, oak, beech, pine, birch, alder);
        }

        if (retained is not null)
        {
            // Keep the original indices used for sizing and report the actual planted and edge counts in previews.
            retained.Sort((a, b) => a.Index.CompareTo(b.Index));
            int edges = retained.Count(tree => tree.IsEdgeSeedTree);
            int planted = retained.Count - edges;
            var stand = build.Stand with
            {
                Trees = retained.AsReadOnly(), PlantedStemCount = planted, EdgeSeedTreeCount = edges,
                StemsPerHectareAchieved = planted / build.Boundary.AreaHectares,
                NearSafetyCap = retained.Count >= CustomWoodlandStandGenerator.NearSafetyCapThreshold,
            };
            build = new CustomWoodlandBuild(custom, build.Boundary, build.Lanes, build.Moisture, build.Deer, stand);
        }

        double totalAreaHa = areas.Sum(area => (double)area.AreaHa);
        string experimentId = ForestMakerPresets.ExperimentIdFor(recipe, recipeHash);
        var experiment = new MultiAreaExperiment(experimentId, recipe.GeneratorId, recipe.GeneratorVersion,
            unchecked((long)custom.Seed), Array.AsReadOnly(areas))
        {
            DisclosureOverride = ForestMakerBounds.Disclosure,
            GeneratorNoteOverride = ForestMakerBounds.GeneratorNote,
            BadgeOverride = ForestMakerPresets.BadgeFor(recipe, totalAreaHa),
            AllowSimplePolygons = true,
            AllowEmptyAreas = true,
        };
        experiment.Validate();

        var options = (Phase2Options.Default with
        {
            GenesisSpecies = new ReadOnlyDictionary<string, string>(genesisSpecies),
        }).RequireValid();

        return new ForestMakerResult(recipe, recipeHash, experiment.ContentHash(), experiment, options,
            build.Stand.LivingTreeCount, totalAreaHa, Array.AsReadOnly(laneSummaries),
            scotsPineIds.Count == 0 ? null : Array.AsReadOnly(scotsPineIds.Order(StringComparer.Ordinal).ToArray()),
            birchIds.Count == 0 ? null : Array.AsReadOnly(birchIds.Order(StringComparer.Ordinal).ToArray()),
            alderIds.Count == 0 ? null : Array.AsReadOnly(alderIds.Order(StringComparer.Ordinal).ToArray()),
            Custom: build,
            CustomMoisture: new CustomMoistureField(build, shiftX, shiftZ));
    }

    private static (long XMm, long YMm) Seat(IReadOnlyList<MillimetrePoint> polygon, HashSet<(long, long)> used,
        PlanPoint builderPoint, double shiftX, double shiftZ, string areaId, int treeIndex)
    {
        long x = (long)Math.Round((builderPoint.X + shiftX) * 1000.0);
        long y = (long)Math.Round((builderPoint.Z + shiftZ) * 1000.0);
        for (int attempt = 0; attempt < 64; attempt++)
        {
            long candidateX = x + attempt;
            long candidateY = y;
            var candidate = new MillimetrePoint(candidateX, candidateY);
            if (MultiAreaGeometry.StrictlyInsideSimple(polygon, candidate) && used.Add((candidateX, candidateY)))
                return (candidateX, candidateY);
        }

        // Preserve every previously successful seat. Rounding can put a point on any edge, including
        // one where moving east never enters the polygon. Try the nearest millimetre rings in fixed order.
        for (int radius = 1; radius <= 63; radius++)
        for (int dx = -radius; dx <= radius; dx++)
        for (int dy = -radius; dy <= radius; dy++)
        {
            if (Math.Max(Math.Abs(dx), Math.Abs(dy)) != radius) continue;
            var candidate = new MillimetrePoint(x + dx, y + dy);
            if (MultiAreaGeometry.StrictlyInsideSimple(polygon, candidate) && used.Add((candidate.XMm, candidate.YMm)))
                return (candidate.XMm, candidate.YMm);
        }

        throw new P1Refusal("CustomWoodlandInvalid",
            $"{areaId} cannot seat tree {treeIndex} strictly inside its clipped lane without a duplicate position");
    }

    /// <summary>Removes collinear intermediate vertices left by exact clipping, so the engine ring is compact and simple.</summary>
    private static IReadOnlyList<MillimetrePoint> SimplifyCollinear(MillimetrePoint[] ring)
    {
        bool changed = true;
        var current = ring.ToList();
        while (changed && current.Count > 3)
        {
            changed = false;
            for (int i = 0; i < current.Count; i++)
            {
                MillimetrePoint previous = current[(i - 1 + current.Count) % current.Count];
                MillimetrePoint point = current[i];
                MillimetrePoint next = current[(i + 1) % current.Count];
                if (MultiAreaGeometry.Cross(previous, point, next) == 0)
                {
                    current.RemoveAt(i);
                    changed = true;
                    break;
                }
            }
        }
        return current.ToArray();
    }

    // ---------------------------------------------------------------- algorithm steps (spec §5.2 rules 1-9 & §5.3)

    /// <summary>
    /// Rule 1 (§4): N equal parallel edge-to-edge lanes split along X with integer floor boundaries.
    /// <paramref name="westernRackOwnsCentredCells"/> is the Demo 1 rectangular rule (see <see cref="LaneBoundaryMm"/>);
    /// false keeps the original floor boundaries exactly.
    /// </summary>
    internal static LaneBounds[] LaneRectangles(long widthMm, long lengthMm, int laneCount,
        bool westernRackOwnsCentredCells = false)
    {
        var lanes = new LaneBounds[laneCount];
        for (int i = 0; i < laneCount; i++)
        {
            long x0 = LaneBoundaryMm(widthMm, laneCount, i, westernRackOwnsCentredCells);
            long x1 = LaneBoundaryMm(widthMm, laneCount, i + 1, westernRackOwnsCentredCells);
            char letter = (char)('A' + i);
            string areaId = "MA-" + letter;
            string label = "Lane " + letter;
            var polygon = Array.AsReadOnly(new[]
            {
                new MillimetrePoint(x0, 0L),
                new MillimetrePoint(x1, 0L),
                new MillimetrePoint(x1, lengthMm),
                new MillimetrePoint(x0, lengthMm),
            });
            lanes[i] = new LaneBounds(i, areaId, label, x0, x1, lengthMm, polygon);
        }
        return lanes;
    }

    /// <summary>Rule 7: refuse any interior lane boundary falling on a 2.5 m light-cell or 0.25 m micro-cell centre line.</summary>
    internal static void RequireGridAlignment(long widthMm, int laneCount)
    {
        for (int i = 1; i < laneCount; i++)
        {
            long x = i * widthMm / laneCount;
            bool hitsLightCentre = x % ForestMakerBounds.LightCellSizeMm == ForestMakerBounds.LightCellHalfMm;
            bool hitsMicroCentre = x % ForestMakerBounds.MicroCellSizeMm == ForestMakerBounds.MicroCellHalfMm;
            if (hitsLightCentre || hitsMicroCentre)
            {
                throw new P1Refusal("ForestMakerLaneGridAlignment",
                    string.Create(CultureInfo.InvariantCulture,
                        $"interior lane boundary {i} at x={x} mm aligns with a light/micro cell centre line (widthMm={widthMm}, lanes={laneCount})"));
            }
        }
    }

    /// <summary>
    /// The X position in millimetres of lane boundary <paramref name="boundaryIndex"/> (0 = west edge, laneCount = east edge).
    /// Without the Demo 1 rule this is the original floor position i * widthMm / laneCount.
    /// <para>
    /// Demo 1 rectangular rule: the engine assigns a grid cell to the rack whose polygon strictly contains the cell centre,
    /// so a boundary exactly on a 2.5 m light-cell or 0.25 m micro-cell centre would leave that cell in no rack. Such an
    /// interior boundary is placed 1 mm east instead, so the western rack owns the cell. A 1 mm step never lands on another
    /// centre of either grid (light centres are multiples of 250 mm; micro centres are 125 mm past one). The outer edges never move.
    /// </para>
    /// </summary>
    internal static long LaneBoundaryMm(long widthMm, int laneCount, int boundaryIndex, bool westernRackOwnsCentredCells)
    {
        long x = boundaryIndex * widthMm / laneCount;
        bool interior = boundaryIndex > 0 && boundaryIndex < laneCount;
        return westernRackOwnsCentredCells && interior && IsOnCellCentre(x) ? x + 1 : x;
    }

    /// <summary>
    /// The Demo 1 counterpart of <see cref="RequireGridAlignment"/>: applies the same rule 7 test to the boundaries that
    /// <see cref="LaneBoundaryMm"/> actually produces under the Demo 1 rule. It cannot fail for a supported width, and is
    /// kept so the invariant is checked rather than assumed.
    /// </summary>
    internal static void RequireOwnedBoundariesOffCellCentres(long widthMm, int laneCount)
    {
        for (int i = 1; i < laneCount; i++)
        {
            long x = LaneBoundaryMm(widthMm, laneCount, i, westernRackOwnsCentredCells: true);
            if (IsOnCellCentre(x))
                throw new P1Refusal("ForestMakerLaneGridAlignment",
                    string.Create(CultureInfo.InvariantCulture,
                        $"owned interior lane boundary {i} at x={x} mm still aligns with a light/micro cell centre line (widthMm={widthMm}, lanes={laneCount})"));
        }
    }

    private static bool IsOnCellCentre(long xMm) =>
        xMm % ForestMakerBounds.LightCellSizeMm == ForestMakerBounds.LightCellHalfMm
        || xMm % ForestMakerBounds.MicroCellSizeMm == ForestMakerBounds.MicroCellHalfMm;

    /// <summary>
    /// Rule 2: split TotalStems across lanes by largest remainder on lane width; ties go to lower lane index.
    /// Lane widths follow <see cref="LaneBoundaryMm"/>, so the Demo 1 rule shares stems by the actual rack widths.
    /// </summary>
    internal static int[] ComputeLaneQuotas(int totalStems, long widthMm, int laneCount, bool westernRackOwnsCentredCells = false)
    {
        var floors = new int[laneCount];
        var remainders = new long[laneCount];
        int allocated = 0;

        for (int i = 0; i < laneCount; i++)
        {
            long x0 = LaneBoundaryMm(widthMm, laneCount, i, westernRackOwnsCentredCells);
            long x1 = LaneBoundaryMm(widthMm, laneCount, i + 1, westernRackOwnsCentredCells);
            long w = x1 - x0;
            long numerator = (long)totalStems * w;
            floors[i] = checked((int)(numerator / widthMm));
            remainders[i] = numerator % widthMm;
            allocated += floors[i];
        }

        int leftover = totalStems - allocated;
        if (leftover > 0)
        {
            int[] order = Enumerable.Range(0, laneCount)
                .OrderByDescending(i => remainders[i])
                .ThenBy(i => i)
                .ToArray();
            for (int k = 0; k < leftover; k++)
                floors[order[k]]++;
        }

        return floors;
    }

    internal static void RequireNonEmptyQuotas(int[] quotas)
    {
        for (int i = 0; i < quotas.Length; i++)
        {
            if (quotas[i] <= 0)
                throw new P1Refusal("ForestMakerLaneEmpty", $"lane MA-{(char)('A' + i)} has a zero stem quota");
        }
    }

    /// <summary>Rule 3: 4 age-60 edge broadleaves on west and east outer edges, alternating Oak/Beech.</summary>
    private static PlacedStem[][] EdgeBroadleaves(ForestMakerRecipe recipe, LaneBounds[] lanes)
    {
        var byLane = new PlacedStem[lanes.Length][];
        for (int i = 0; i < lanes.Length; i++) byLane[i] = Array.Empty<PlacedStem>();
        if (recipe.SpeciesMix != ForestMakerSpeciesMix.SitkaPlusEdgeBroadleaves && !recipe.IncludeMatureEdgeBroadleaves)
            return byLane;

        const int perEdge = ForestMakerBounds.EdgeBroadleavesPerOuterEdge;
        long lengthMm = recipe.LengthMm;
        long westX = ForestMakerBounds.EdgeInsetMm;
        long eastX = recipe.WidthMm - ForestMakerBounds.EdgeInsetMm;

        var west = new PlacedStem[perEdge];
        var east = new PlacedStem[perEdge];
        int lastLane = lanes.Length - 1;

        for (int k = 0; k < perEdge; k++)
        {
            long yMm = lengthMm * (2L * k + 1L) / 8L;

            string westSpecies = k % 2 == 0 ? Phase2Species.OakId : Phase2Species.BeechId;
            var (westDbh, westHeight) = EdgeBroadleafStartingSize(recipe.Seed, 0, k);
            west[k] = new PlacedStem(westX, yMm, ForestMakerBounds.EdgeBroadleafAgeYears, westDbh, westHeight, westSpecies);

            string eastSpecies = k % 2 == 0 ? Phase2Species.BeechId : Phase2Species.OakId;
            var (eastDbh, eastHeight) = EdgeBroadleafStartingSize(recipe.Seed, lastLane, k);
            east[k] = new PlacedStem(eastX, yMm, ForestMakerBounds.EdgeBroadleafAgeYears, eastDbh, eastHeight, eastSpecies);
        }

        byLane[0] = west;
        byLane[lastLane] = east;
        return byLane;
    }

    /// <summary>Rules 4 &amp; 5: jittered lattice candidates inside lane margin and outside broadleaf exclusion, keeping smallest SplitMix keys.</summary>
    internal static IReadOnlyList<LatticeCandidate> SelectExact(int seed, LaneBounds lane, int quota, int needed,
        PlacedStem[] allEdgeBroadleaves)
    {
        if (needed == 0) return Array.Empty<LatticeCandidate>();

        int cols = Math.Max(1, ISqrt((long)quota * lane.WidthMm / lane.LengthMm));
        int baseRows = (quota + cols - 1) / cols;
        int maxRows = baseRows * 2;

        for (int rows = baseRows; rows <= maxRows; rows++)
        {
            List<LatticeCandidate> candidates = SitkaCandidates(seed, lane, cols, rows, allEdgeBroadleaves);
            if (candidates.Count >= needed)
            {
                return candidates
                    .OrderBy(c => c.SelectionKey)
                    .ThenBy(c => c.YMm)
                    .ThenBy(c => c.XMm)
                    .Take(needed)
                    .ToArray();
            }
        }

        throw new P1Refusal("ForestMakerInfeasibleStocking",
            $"{lane.AreaId} could not place {needed} stems inside lane margins and broadleaf exclusion up to {maxRows} rows");
    }

    private static List<LatticeCandidate> SitkaCandidates(int seed, LaneBounds lane, int cols, int rows,
        PlacedStem[] allEdgeBroadleaves)
    {
        var candidates = new List<LatticeCandidate>(cols * rows);
        long pX = lane.WidthMm / cols;
        long pY = lane.LengthMm / rows;
        if (pX <= 0 || pY <= 0) return candidates;

        long jX = pX / 5;
        long jY = pY / 5;
        long exclusionSq = ForestMakerBounds.ExclusionRadiusMm * ForestMakerBounds.ExclusionRadiusMm;
        var seen = new HashSet<(long, long)>();

        for (int row = 0; row < rows; row++)
        {
            long baseY = pY / 2 + row * pY;
            for (int col = 0; col < cols; col++)
            {
                int cell = row * cols + col;
                long baseX = lane.X0Mm + pX / 2 + col * pX;
                long x = baseX + Jitter(seed, lane.Index, cell, 1, jX);
                long y = baseY + Jitter(seed, lane.Index, cell, 2, jY);

                if (!MultiAreaGeometry.InsideWithMargin(lane.Polygon, new MillimetrePoint(x, y), ForestMakerBounds.EdgeMarginMm))
                    continue;
                if (!IsOutsideBroadleafExclusion(x, y, allEdgeBroadleaves, exclusionSq))
                    continue;
                if (!seen.Add((x, y)))
                    continue;

                ulong key = Next(seed, lane.Index, cell, 90);
                candidates.Add(new LatticeCandidate(x, y, cell, key));
            }
        }

        return candidates;
    }

    private static bool IsOutsideBroadleafExclusion(long xMm, long yMm, PlacedStem[] broadleaves, long exclusionSq)
    {
        foreach (var b in broadleaves)
        {
            long dx = xMm - b.XMm;
            long dy = yMm - b.YMm;
            if (dx * dx + dy * dy < exclusionSq) return false;
        }
        return true;
    }

    // [Calibration] Scots pine share of cohort stems on the dry ridge (x below the stand midpoint) and on the moist slope.
    internal const int ScotsPineDryRidgePercent = 75;
    internal const int ScotsPineMoistSlopePercent = 25;

    // [Calibration] Wet-valley mix shares. The valley bottom leads with Common alder; the slope leads with Downy birch and keeps
    // a Sitka spruce share, so the wet-site choice has a reference crop beside it. No pine, Oak or Beech in this mix.
    internal const int AlderValleyPercent = 70;
    internal const int BirchSlopePercent = 55;

    private static string PickCohortSpecies(ForestMakerRecipe recipe, int laneIndex, int cellIndex, long xMm, long yMm)
    {
        // Scenario 2: the species of the stand-wide pocket patch under the stem (WorkingMixedForestPockets).
        if (recipe.SpeciesMix == ForestMakerSpeciesMix.WorkingMixedForest)
            return WorkingMixedForestPockets.SpeciesAt(recipe, xMm, yMm);
        if (recipe.SpeciesMix == ForestMakerSpeciesMix.ScotsPineSitkaTwoZone)
        {
            // Same midpoint rule as the Part 1 Dry Ridge & Moist Slope map: x below W/2 is dry, the midpoint and above is moist.
            int pinePercent = 2 * xMm < recipe.WidthMm ? ScotsPineDryRidgePercent : ScotsPineMoistSlopePercent;
            int draw = (int)(Next(recipe.Seed, laneIndex, cellIndex, 30) % 100UL);
            return draw < pinePercent ? ScotsPineLive.SpeciesId : Phase2Species.SitkaId;
        }
        if (recipe.SpeciesMix == ForestMakerSpeciesMix.WetValleyBirchAlder)
        {
            // Same midpoint rule as the Part 1 Wet Valley & Slope map: y below L/2 is the alluvial valley, the midpoint and
            // above is the fresh moist mineral slope.
            int draw = (int)(Next(recipe.Seed, laneIndex, cellIndex, 30) % 100UL);
            if (2 * yMm < recipe.LengthMm)
                return draw < AlderValleyPercent ? BirchAlderLive.AlderSpeciesId : BirchAlderLive.BirchSpeciesId;
            return draw < BirchSlopePercent ? BirchAlderLive.BirchSpeciesId : Phase2Species.SitkaId;
        }
        if (recipe.SpeciesMix != ForestMakerSpeciesMix.CustomSplit)
            return Phase2Species.SitkaId;

        int percentile = (int)(Next(recipe.Seed, laneIndex, cellIndex, 30) % 100UL);
        if (percentile < recipe.OakPercent) return Phase2Species.OakId;
        if (percentile < recipe.OakPercent + recipe.BeechPercent) return Phase2Species.BeechId;
        return Phase2Species.SitkaId;
    }

    /// <summary>Starting DBH and height for cohort stems (spec §5.3, age 20 Enlarged80 transfer &amp; Q1 piecewise-linear table).</summary>
    internal static (long DbhMm, long HeightMm) CohortStartingSize(int seed, int laneIndex, int cellIndex, int ageYears)
    {
        long meanDbhMm = MeanDbhForAgeMm(ageYears);
        long spreadPer1000 = meanDbhMm / 4L;
        long minDbhMm = meanDbhMm / 2L;
        long maxDbhMm = 3L * meanDbhMm / 2L;

        long sum = IrwinHall4Sum(seed, laneIndex, cellIndex, 10);
        long dbhMm = Math.Clamp(meanDbhMm + (sum - 2_000L) * spreadPer1000 / 1_000L, minDbhMm, maxDbhMm);
        long heightMm = Math.Clamp(
            Math.Max(CohortMinHeightMm, CohortHeightInterceptMm + CohortHeightPerDbhMm * dbhMm),
            DerivedManifest.MinHeightMm,
            DerivedManifest.MaxHeightMm);
        return (dbhMm, heightMm);
    }

    /// <summary>Starting DBH and height for age-60 edge broadleaves (spec §5.3 Q2 accepted default: MA-1 Area B older cohort).</summary>
    internal static (long DbhMm, long HeightMm) EdgeBroadleafStartingSize(int seed, int laneIndex, int edgeIndex)
    {
        long sum = IrwinHall4Sum(seed, laneIndex, edgeIndex, 50);
        long dbhMm = Math.Clamp(
            EdgeBroadleafMeanDbhMm + (sum - 2_000L) * EdgeBroadleafSpreadPer1000 / 1_000L,
            EdgeBroadleafMinDbhMm,
            EdgeBroadleafMaxDbhMm);
        long heightMm = Math.Clamp(
            EdgeBroadleafHeightAtMeanMm + EdgeBroadleafHeightSlopePerDbhMm * (dbhMm - EdgeBroadleafMeanDbhMm),
            DerivedManifest.MinHeightMm,
            DerivedManifest.MaxHeightMm);
        return (dbhMm, heightMm);
    }

    /// <summary>Accepted default Q1 piecewise-linear mean DBH (mm) by cohort age (10..60).</summary>
    internal static long MeanDbhForAgeMm(int ageYears)
    {
        for (int i = 0; i < CohortMeanDbhAnchors.Length - 1; i++)
        {
            var (a0, d0) = CohortMeanDbhAnchors[i];
            var (a1, d1) = CohortMeanDbhAnchors[i + 1];
            if (ageYears <= a1)
                return d0 + (d1 - d0) * (ageYears - a0) / (a1 - a0);
        }
        return CohortMeanDbhAnchors[^1].MeanDbhMm;
    }

    /// <summary>Rule 6: sort stems by (yMm, xMm) ascending and assign 4-digit ordinal IDs (<c>MA-A-0001</c>).</summary>
    internal static (IReadOnlyList<MultiAreaTreeDefinition> Trees, int Sitka, int Oak, int Beech, int Pine, int Birch, int Alder) AssignIds(
        string areaId, List<PlacedStem> stems, Dictionary<string, string> genesisSpecies, List<string> scotsPineIds,
        List<string> birchIds, List<string> alderIds)
    {
        stems.Sort((a, b) =>
        {
            int cmpY = a.YMm.CompareTo(b.YMm);
            return cmpY != 0 ? cmpY : a.XMm.CompareTo(b.XMm);
        });

        var trees = new MultiAreaTreeDefinition[stems.Count];
        int sitka = 0, oak = 0, beech = 0, pine = 0, birch = 0, alder = 0;

        for (int i = 0; i < stems.Count; i++)
        {
            PlacedStem stem = stems[i];
            string treeId = areaId + "-" + (i + 1).ToString("D4", CultureInfo.InvariantCulture);
            trees[i] = new MultiAreaTreeDefinition(treeId, stem.XMm, stem.YMm, stem.AgeYears, stem.DbhMm, stem.HeightMm);

            if (string.Equals(stem.SpeciesId, Phase2Species.OakId, StringComparison.Ordinal))
            {
                oak++;
                genesisSpecies[treeId] = Phase2Species.OakId;
            }
            else if (string.Equals(stem.SpeciesId, Phase2Species.BeechId, StringComparison.Ordinal))
            {
                beech++;
                genesisSpecies[treeId] = Phase2Species.BeechId;
            }
            else if (ScotsPineLive.IsPine(stem.SpeciesId))
            {
                // Genesis Scots pine never enter Phase2Options.GenesisSpecies (frozen Oak/Beech contract); they are listed apart.
                pine++;
                scotsPineIds.Add(treeId);
            }
            else if (BirchAlderLive.IsBirch(stem.SpeciesId))
            {
                // Genesis native broadleaves are listed apart on the same rule as pine.
                birch++;
                birchIds.Add(treeId);
            }
            else if (BirchAlderLive.IsAlder(stem.SpeciesId))
            {
                alder++;
                alderIds.Add(treeId);
            }
            else
            {
                sitka++;
            }
        }

        return (Array.AsReadOnly(trees), sitka, oak, beech, pine, birch, alder);
    }

    /// <summary>Rule 8: unique per-lane simulation seeds never equal to recipe.Seed.</summary>
    internal static int[] LaneSeeds(int seed, int laneCount)
    {
        var seeds = new int[laneCount];
        for (int i = 0; i < laneCount; i++)
            seeds[i] = checked(seed * 10 + i + 1);
        return seeds;
    }

    // The Scots pine and native broadleaf counts are appended only on their own mixes, so every existing stocking note and
    // content hash is unchanged.
    private static string BuildStockingNote(ForestMakerRecipe recipe, LaneBounds lane, int sitka, int oak, int beech, int pine,
        int birch, int alder) =>
        string.Create(CultureInfo.InvariantCulture,
            $"forest-maker v{recipe.GeneratorVersion} lane {lane.AreaId} ({lane.WidthMm}x{lane.LengthMm} mm): " +
            $"target {recipe.StemsPerHa}/ha, age {recipe.StartAgeYears}, {sitka} sitka, {oak} oak, {beech} beech") +
        (recipe.SpeciesMix is ForestMakerSpeciesMix.ScotsPineSitkaTwoZone or ForestMakerSpeciesMix.WorkingMixedForest
            ? string.Create(CultureInfo.InvariantCulture, $", {pine} scots pine")
            : recipe.SpeciesMix == ForestMakerSpeciesMix.WetValleyBirchAlder
                ? string.Create(CultureInfo.InvariantCulture, $", {birch} downy birch, {alder} common alder")
                : "");

    // ---------------------------------------------------------------- pure integer math and SplitMix64

    internal static int ISqrt(long value)
    {
        if (value <= 0) return 0;
        long r = (long)Math.Sqrt(value);
        while ((r + 1) * (r + 1) <= value) r++;
        while (r * r > value) r--;
        return checked((int)r);
    }

    private static long IrwinHall4Sum(int seed, int laneIndex, int cellIndex, int baseSalt)
    {
        long sum = 0;
        for (int k = 0; k < 4; k++)
            sum += (long)(Next(seed, laneIndex, cellIndex, baseSalt + k) % 1_001UL);
        return sum;
    }

    private static long Jitter(int seed, int laneIndex, int cellIndex, int salt, long maxAbsMm) =>
        maxAbsMm <= 0 ? 0L : (long)(Next(seed, laneIndex, cellIndex, salt) % (ulong)(2L * maxAbsMm + 1L)) - maxAbsMm;

    private static ulong Next(int seed, int laneIndex, int cellIndex, int salt)
    {
        ulong z = unchecked((ulong)(long)seed * 0x9E3779B97F4A7C15UL);
        z = SplitMix(z ^ (ulong)(uint)laneIndex);
        z = SplitMix(z ^ ((ulong)(uint)cellIndex << 16));
        return SplitMix(z ^ ((ulong)(uint)salt << 40));
    }

    private static ulong SplitMix(ulong z)
    {
        unchecked
        {
            z += 0x9E3779B97F4A7C15UL;
            z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9UL;
            z = (z ^ (z >> 27)) * 0x94D049BB133111EBUL;
            return z ^ (z >> 31);
        }
    }
}
