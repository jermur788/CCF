using System.Globalization;
using SitkaP1.Core.CustomWoodlandBuilder;
using Cwb = SitkaP1.Core.CustomWoodlandBuilder.CustomWoodlandBuilder;

namespace SitkaP1.Core;

/// <summary>Species composition mode for a deterministic forest-maker stand (SPEC-multi-2d-phase2a-forest-maker-V1 §5.1).</summary>
internal enum ForestMakerSpeciesMix
{
    PureSitka = 0,
    SitkaPlusEdgeBroadleaves = 1,
    CustomSplit = 2,
    /// <summary>Scots pine + Sitka on the Dry Ridge &amp; Moist Slope two-zone site (SPEC-multi-2d-scots-pine-moisture-V1 Part 2).</summary>
    ScotsPineSitkaTwoZone = 3,

    /// <summary>Downy birch + Common alder on the Wet Valley &amp; Slope two-zone site (SPEC-multi-2d-birch-alder-v1, T-07).</summary>
    WetValleyBirchAlder = 4,

    /// <summary>A validated custom polygon, clipped lanes, moisture grid and six-species mix (Part 2).</summary>
    CustomWoodland = 5,

    /// <summary>
    /// Scenario 2 working mixed forest: a Sitka matrix with Scots pine pockets on the dry ridge strip and sessile oak and European
    /// beech pockets on the moist slope. Only available as preset <see cref="WorkingMixedForestPreset.PresetId"/>.
    /// </summary>
    WorkingMixedForest = 6,
}

/// <summary>Core-enforced bounds and constants for the CCF 2D rectangular forest maker v1.</summary>
internal static class ForestMakerBounds
{
    internal const string GeneratorId = "ccf-2d-forest-maker";
    internal const int GeneratorVersion = 1;

    internal const int MinSideM = 30;
    internal const int MaxSideM = 120;
    internal const int MinLanes = 2;
    internal const int MaxLanes = 8;
    internal const int MinAgeYears = 10;
    internal const int MaxAgeYears = 60;
    internal const int MinStemsPerHa = 500;
    internal const int MaxStemsPerHa = 3_000;
    internal const int MaxLivingStems = 3_000;
    internal const int MinSeed = 1;
    internal const int MaxSeed = 100_000_000;

    internal const long EdgeInsetMm = 1_250;
    internal const long ExclusionRadiusMm = 2_000;
    internal const long EdgeMarginMm = 500;
    internal const int EdgeBroadleafAgeYears = 60;
    internal const int EdgeBroadleavesPerOuterEdge = 4;

    internal const long LightCellSizeMm = 2_500;
    internal const long LightCellHalfMm = 1_250;
    internal const long MicroCellSizeMm = 250;
    internal const long MicroCellHalfMm = 125;

    internal static void RequireRectangleBounds(int widthM, int lengthM, int laneCount)
    {
        if (widthM is < MinSideM or > MaxSideM)
            throw new P1Refusal("ForestMakerWidthOutOfRange",
                $"widthM {widthM} is outside [{MinSideM}, {MaxSideM}] m");

        if (lengthM is < MinSideM or > MaxSideM)
            throw new P1Refusal("ForestMakerLengthOutOfRange",
                $"lengthM {lengthM} is outside [{MinSideM}, {MaxSideM}] m");

        if (laneCount is < MinLanes or > MaxLanes)
            throw new P1Refusal("ForestMakerLaneCountOutOfRange",
                $"laneCount {laneCount} is outside [{MinLanes}, {MaxLanes}]");
    }

    internal const string Disclosure =
        "SYNTHETIC FOREST-MAKER STAND. NOT A SURVEYED IRISH FOREST. SITE UNKNOWN. STARTING SIZES ARE TRANSFERRED/CALIBRATED " +
        "GAMEPLAY VALUES, NOT A YIELD TABLE. CONNECTED WOODLAND: GROWTH, CROWNS AND SEED RAIN USE ALL LANES; DENSITY MORTALITY, " +
        "WORK PLANS AND SUMMARIES STAY PER LANE. NOT UNITY NUMERICAL OR GEOMETRY PARITY.";

    internal const string GeneratorNote =
        "Designed in code by the CCF 2D forest maker v1 from a validated recipe. " +
        "Not derived from the P1 30 m fixture, any P0 fixture or the Unity Enlarged80 lattice.";
}

/// <summary>
/// Immutable, validated input recipe for <see cref="ForestMakerGenerator"/> (SPEC-multi-2d-phase2a-forest-maker-V1 §5.1).
/// Canonical bytes are produced with <see cref="CanonicalWriter"/> in exact table order; any non-canonical encoding or
/// out-of-range value is refused with its own typed <see cref="P1Refusal"/>.
/// </summary>
internal sealed record ForestMakerRecipe(
    string GeneratorId,
    int GeneratorVersion,
    string? PresetId,
    int WidthM,
    int LengthM,
    int LaneCount,
    int StartAgeYears,
    int StemsPerHa,
    int Seed,
    ForestMakerSpeciesMix SpeciesMix,
    int OakPercent,
    int BeechPercent)
{
    // Simulation options travel in the v3 feature block. The generator recipe hash identifies geometry and planting only.
    internal JayWindstormsOptions? JayWindstorms { get; init; }

    /// <summary>
    /// The woodland's ground shape and terrain rules, or null for flat ground. Like <see cref="JayWindstorms"/> it is not
    /// part of the canonical recipe bytes or hash, so the generated stand is the same on any terrain; it is saved in its own
    /// Save v3 <c>terrain</c> block, written only when this is set.
    /// </summary>
    internal WoodlandTerrainChoice? Terrain { get; init; }

    /// <summary>
    /// A custom builder recipe when this is a custom woodland; null on every preset and rectangular recipe, so every
    /// existing canonical recipe byte and hash is unchanged. Only the custom shape is appended to the canonical object.
    /// </summary>
    internal CustomWoodlandRecipe? CustomWoodland { get; init; }

    /// <summary>
    /// Persisted opt-in for the Scenario 1 tutorial starter only: leave the Year-0 rack strip (X 18-22 m) without stems.
    /// False on every existing recipe, so their canonical bytes, hashes and regenerated genesis are unchanged; the key is
    /// appended to the canonical object only when true. Because it is saved with the recipe, a save made before this flag
    /// existed (flag absent) regenerates its original stand, and a save made after it regenerates the cleared stand.
    /// </summary>
    internal bool ClearYear0RackCorridor { get; init; }

    /// <summary>
    /// Opt in to the existing mature outer-edge oak and beech placement for a rectangular CustomSplit recipe.
    /// These eight trees count toward the stocking quota. The canonical key is present only when true.
    /// </summary>
    internal bool IncludeMatureEdgeBroadleaves { get; init; }

    /// <summary>
    /// Demo 1 rectangular rack layout: an interior rack boundary that would fall exactly on a 2.5 m light-cell or
    /// 0.25 m micro-cell centre moves 1 mm east, so the western rack owns that cell (see
    /// <see cref="ForestMakerGenerator.LaneBoundaryMm"/>). This lets every in-range rectangle and rack count generate.
    /// Valid only on a rectangular CustomSplit recipe; false keeps the original boundaries and grid refusal exactly.
    /// The canonical key is present only when true.
    /// </summary>
    internal bool RectangularBoundaryCellOwnership { get; init; }

    /// <summary>
    /// Persisted rectangular woodland opt-in: leave a 4.0 m Year-0 extraction corridor without stems on every shared boundary between two
    /// adjacent racks (<see cref="Year0RackClearance.LayoutFor"/>). A gameplay and management representation of
    /// extraction racks, not an ecological claim. Valid for eligible custom rectangles, Scenario 2 version 2 and
    /// Demo 1 rectangular recipes; <see cref="Demo1RectangularWoodland.CreateRecipe"/> sets it for every new recipe. False on
    /// every existing recipe, including a Demo 1 recipe saved before the opt-in existed, so their canonical bytes, hashes and
    /// regenerated genesis are unchanged. The canonical key appears only when true.
    /// </summary>
    internal bool ClearExtractionRackCorridors { get; init; }

    // Absent on both historical starter recipes and all other woodlands.
    internal int? StartingStandVersion { get; init; }
    private const string StartingStandKey = "startingStandVersion";

    // The existing rectangular layout uses whole metres and straight, full-length racks. Never
    // project that layout onto a clipped field or infer an opt-in when restoring an older recipe.
    internal bool CanClearCustomRacks =>
        CustomWoodland?.Boundary is { Template: WoodlandBoundaryTemplate.Rectangle } shape &&
        !shape.Corners.IsAny && shape.WidthM == WidthM && shape.DepthM == LengthM &&
        LengthM >= LaneCount * Year0RackClearance.Demo1MinManagementRackWidthM;

    private static readonly string[] LegacyCanonicalKeys =
    {
        "generatorId",
        "generatorVersion",
        "presetId",
        "widthM",
        "lengthM",
        "laneCount",
        "startAgeYears",
        "stemsPerHa",
        "seed",
        "speciesMix",
        "oakPercent",
        "beechPercent",
    };

    private const string ClearYear0RackCorridorKey = "clearYear0RackCorridor";

    private const string MatureEdgeBroadleavesKey = "includeMatureEdgeBroadleaves";

    private const string BoundaryCellOwnershipKey = "rectangularBoundaryCellOwnership";

    private const string ExtractionRackCorridorsKey = "clearExtractionRackCorridors";

    internal long WidthMm => WidthM * 1_000L;
    internal long LengthMm => LengthM * 1_000L;

    /// <summary>Integer round-half-up total stem count: (StemsPerHa * W_mm * L_mm + 5e9) / 1e10.</summary>
    internal int TotalStems()
    {
        if (CustomWoodland is { } custom)
        {
            var build = Cwb.Build(custom);
            return build.Stand.LivingTreeCount;
        }

        Int128 numerator = (Int128)StemsPerHa * WidthMm * LengthMm + 5_000_000_000;
        return checked((int)(numerator / 10_000_000_000));
    }

    /// <summary>
    /// Validates every field and invariant in the exact refusal order of spec §5.1.
    /// Nothing is coerced; every defect throws its own typed <see cref="P1Refusal"/>.
    /// </summary>
    internal ForestMakerRecipe RequireValid()
    {
        if (!string.Equals(GeneratorId, ForestMakerBounds.GeneratorId, StringComparison.Ordinal) ||
            GeneratorVersion != ForestMakerBounds.GeneratorVersion)
        {
            throw new P1Refusal("ForestMakerGeneratorUnsupported",
                $"unsupported forest-maker generator '{GeneratorId}' v{GeneratorVersion}; only {ForestMakerBounds.GeneratorId} v{ForestMakerBounds.GeneratorVersion} is supported");
        }

        JayWindstorms?.RequireValid();
        if (StartingStandVersion is not null && (StartingStandVersion != ScenarioOneStand.Version || !ClearYear0RackCorridor))
            throw new P1Refusal("StartingStandUnsupported", "only starting stand version 2 on the cleared Scenario 1 starter is supported");

        // The opt-in is only valid on the exact tutorial starter (including its seed), never on a preset or custom woodland.
        if (ClearYear0RackCorridor && !Year0RackClearance.AppliesTo(this))
            throw new P1Refusal("ForestMakerRackClearanceInvalid",
                "clearYear0RackCorridor is only valid on the exact Scenario 1 tutorial starter recipe");

        if (ClearExtractionRackCorridors && !RectangularBoundaryCellOwnership && !CanClearCustomRacks && !ScenarioTwo.IsHillside(this))
            throw new P1Refusal("ForestMakerRackClearanceInvalid",
                "cleared extraction racks require an eligible rectangular woodland");

        // Scenario 2's hillside belongs to its version 2 recipe and to no other woodland, and that recipe takes no other ground.
        // A recipe on its own has no ground yet; a new session adds it and a save must bring it (RequireScenarioGround).
        if (Terrain is not null && Terrain.IsScenarioTwoHillside != ScenarioTwo.IsHillside(this))
            throw new P1Refusal("TerrainInvalid", ScenarioTwo.IsHillside(this)
                ? "Scenario 2 keeps its own hillside; choose a custom woodland for another ground shape"
                : "the Scenario 2 hillside belongs only to Scenario 2");

        if (CustomWoodland is { } custom)
        {
            if (IncludeMatureEdgeBroadleaves)
                throw new P1Refusal("CustomWoodlandInvalid",
                    "includeMatureEdgeBroadleaves applies only to rectangular CustomSplit recipes");
            if (RectangularBoundaryCellOwnership)
                throw new P1Refusal("CustomWoodlandInvalid",
                    "rectangularBoundaryCellOwnership applies only to rectangular CustomSplit recipes");
            if (PresetId is not null)
                throw new P1Refusal("CustomWoodlandInvalid", "a custom woodland cannot also name a preset");
            if (SpeciesMix != ForestMakerSpeciesMix.CustomWoodland || OakPercent != 0 || BeechPercent != 0)
                throw new P1Refusal("CustomWoodlandInvalid", "a custom woodland uses the six-species mix and no oak/beech split fields");

            IReadOnlyList<string> errors = Cwb.Validate(custom);
            if (errors.Count > 0)
                throw new P1Refusal("CustomWoodlandInvalid", string.Join(" ", errors));

            CustomWoodlandBuild build;
            try
            {
                build = Cwb.Build(custom);
            }
            catch (ArgumentException exception)
            {
                throw new P1Refusal("CustomWoodlandInvalid", exception.Message);
            }

            int expectedWidth = (int)Math.Ceiling(build.Boundary.WidthM);
            int expectedLength = (int)Math.Ceiling(build.Boundary.LengthM);
            if (WidthM != expectedWidth || LengthM != expectedLength || LaneCount != custom.LaneCount ||
                StartAgeYears != custom.StartAgeYears || StemsPerHa != custom.StockingStemsPerHectare ||
                Seed != unchecked((int)custom.Seed))
                throw new P1Refusal("CustomWoodlandInvalid",
                    "the recipe bounds, age, stocking or seed do not match the custom woodland payload");

            if (build.Stand.LivingTreeCount > ForestMakerBounds.MaxLivingStems)
                throw new P1Refusal("CustomWoodlandInvalid",
                    $"the custom woodland has {build.Stand.LivingTreeCount} living trees, above the {ForestMakerBounds.MaxLivingStems} cap");
            return this;
        }

        if (SpeciesMix == ForestMakerSpeciesMix.CustomWoodland)
            throw new P1Refusal("CustomWoodlandInvalid", "the custom species mix requires a customWoodland payload");

        if (PresetId is not null)
        {
            var canonicalPreset = ForestMakerPresets.FindByPresetId(PresetId)
                ?? throw new P1Refusal("ForestMakerPresetUnknown", "unknown forest-maker presetId: " + PresetId);
            // Simulation options and the ground shape are not preset fields.
            if (this with { JayWindstorms = null, ClearYear0RackCorridor = false, Terrain = null } != canonicalPreset)
                throw new P1Refusal("ForestMakerPresetMismatch", "recipe fields do not match canonical preset " + PresetId);
        }

        // The mature-edge opt-in extends the rectangular CustomSplit path only.
        if (IncludeMatureEdgeBroadleaves && SpeciesMix != ForestMakerSpeciesMix.CustomSplit)
            throw new P1Refusal("ForestMakerSpeciesMixInvalid",
                "includeMatureEdgeBroadleaves requires the rectangular CustomSplit species mix");

        // So does the Demo 1 boundary ownership rule.
        if (RectangularBoundaryCellOwnership && SpeciesMix != ForestMakerSpeciesMix.CustomSplit)
            throw new P1Refusal("ForestMakerSpeciesMixInvalid",
                "rectangularBoundaryCellOwnership requires the rectangular CustomSplit species mix");

        // The Scenario 2 pocket layout is designed for its own stand, so the mix is never offered as a custom recipe.
        if (SpeciesMix == ForestMakerSpeciesMix.WorkingMixedForest &&
            !ScenarioTwo.IsPreset(PresetId))
            throw new P1Refusal("ForestMakerSpeciesMixInvalid",
                "the WorkingMixedForest species mix is only available as preset " + WorkingMixedForestPreset.PresetId);

        ForestMakerBounds.RequireRectangleBounds(WidthM, LengthM, LaneCount);

        if (StartAgeYears is < ForestMakerBounds.MinAgeYears or > ForestMakerBounds.MaxAgeYears)
            throw new P1Refusal("ForestMakerAgeOutOfRange",
                $"startAgeYears {StartAgeYears} is outside [{ForestMakerBounds.MinAgeYears}, {ForestMakerBounds.MaxAgeYears}]");

        if (StemsPerHa is < ForestMakerBounds.MinStemsPerHa or > ForestMakerBounds.MaxStemsPerHa)
            throw new P1Refusal("ForestMakerDensityOutOfRange",
                $"stemsPerHa {StemsPerHa} is outside [{ForestMakerBounds.MinStemsPerHa}, {ForestMakerBounds.MaxStemsPerHa}]");

        if (Seed is < ForestMakerBounds.MinSeed or > ForestMakerBounds.MaxSeed)
            throw new P1Refusal("ForestMakerSeedOutOfRange",
                $"seed {Seed} is outside [{ForestMakerBounds.MinSeed}, {ForestMakerBounds.MaxSeed}]");

        if (!Enum.IsDefined(SpeciesMix))
            throw new P1Refusal("ForestMakerSpeciesMixInvalid", "unknown speciesMix value: " + SpeciesMix);

        if (SpeciesMix == ForestMakerSpeciesMix.CustomSplit)
        {
            if (OakPercent is < 0 or > 100 || BeechPercent is < 0 or > 100 || OakPercent + BeechPercent > 100)
                throw new P1Refusal("ForestMakerSpeciesMixInvalid",
                    $"CustomSplit requires oakPercent ({OakPercent}) and beechPercent ({BeechPercent}) in [0, 100] with sum <= 100");
        }
        else if (OakPercent != 0 || BeechPercent != 0)
        {
            throw new P1Refusal("ForestMakerSpeciesMixInvalid",
                $"oakPercent and beechPercent must be 0 unless speciesMix is CustomSplit (got oak={OakPercent}, beech={BeechPercent})");
        }

        int totalStems = TotalStems();
        if (totalStems > ForestMakerBounds.MaxLivingStems)
            throw new P1Refusal("ForestMakerStemCapExceeded",
                string.Create(CultureInfo.InvariantCulture,
                    $"derived total stems {totalStems} exceeds the hard cap of {ForestMakerBounds.MaxLivingStems} living stems"));

        // Without the Demo 1 rule the original refusal applies unchanged. With it, the same rule is checked on the
        // boundaries the rule actually produces.
        if (RectangularBoundaryCellOwnership)
            ForestMakerGenerator.RequireOwnedBoundariesOffCellCentres(WidthMm, LaneCount);
        else
            ForestMakerGenerator.RequireGridAlignment(WidthMm, LaneCount);
        int[] quotas = ForestMakerGenerator.ComputeLaneQuotas(totalStems, WidthMm, LaneCount, RectangularBoundaryCellOwnership);
        ForestMakerGenerator.RequireNonEmptyQuotas(quotas);

        // Every Demo 1 rectangular recipe, new or decoded from a save, keeps each management rack at least 14.0 m wide on
        // average, and its corridor layout must build. Recipes without the Demo 1 marker never reach either check.
        if (RectangularBoundaryCellOwnership)
            Year0RackClearance.RequireDemo1SavedRacksWideEnough(WidthM, LaneCount);
        if (ClearExtractionRackCorridors)
            Year0RackClearance.BuildDemo1Layout(WidthM, LengthM, LaneCount);

        return this;
    }

    internal static string SpeciesMixWire(ForestMakerSpeciesMix mix) => mix switch
    {
        ForestMakerSpeciesMix.PureSitka => "PureSitka",
        ForestMakerSpeciesMix.SitkaPlusEdgeBroadleaves => "SitkaPlusEdgeBroadleaves",
        ForestMakerSpeciesMix.CustomSplit => "CustomSplit",
        ForestMakerSpeciesMix.ScotsPineSitkaTwoZone => "ScotsPineSitkaTwoZone",
        ForestMakerSpeciesMix.WetValleyBirchAlder => "WetValleyBirchAlder",
        ForestMakerSpeciesMix.CustomWoodland => "CustomWoodland",
        ForestMakerSpeciesMix.WorkingMixedForest => "WorkingMixedForest",
        _ => throw new P1Refusal("ForestMakerSpeciesMixInvalid", "unknown speciesMix value: " + mix),
    };

    internal static ForestMakerSpeciesMix ParseSpeciesMix(string value) => value switch
    {
        "PureSitka" => ForestMakerSpeciesMix.PureSitka,
        "SitkaPlusEdgeBroadleaves" => ForestMakerSpeciesMix.SitkaPlusEdgeBroadleaves,
        "CustomSplit" => ForestMakerSpeciesMix.CustomSplit,
        "ScotsPineSitkaTwoZone" => ForestMakerSpeciesMix.ScotsPineSitkaTwoZone,
        "WetValleyBirchAlder" => ForestMakerSpeciesMix.WetValleyBirchAlder,
        "CustomWoodland" => ForestMakerSpeciesMix.CustomWoodland,
        "WorkingMixedForest" => ForestMakerSpeciesMix.WorkingMixedForest,
        _ => throw new P1Refusal("ForestMakerSpeciesMixInvalid", "unknown speciesMix: " + value),
    };

    /// <summary>Writes the canonical JSON object representation into <paramref name="writer"/>.</summary>
    internal void WriteTo(CanonicalWriter writer)
    {
        writer
            .BeginObject()
            .Str("generatorId", GeneratorId)
            .Int("generatorVersion", GeneratorVersion)
            .StrOrNull("presetId", PresetId)
            .Int("widthM", WidthM)
            .Int("lengthM", LengthM)
            .Int("laneCount", LaneCount)
            .Int("startAgeYears", StartAgeYears)
            .Int("stemsPerHa", StemsPerHa)
            .Int("seed", Seed)
            .Str("speciesMix", SpeciesMixWire(SpeciesMix))
            .Int("oakPercent", OakPercent)
            .Int("beechPercent", BeechPercent);

        if (CustomWoodland is not null)
            CustomWoodlandRecipeCodec.Write(writer, "customWoodland", CustomWoodland);

        // Appended only when true so every existing recipe keeps byte-identical canonical bytes and hashes.
        if (ClearYear0RackCorridor)
            writer.Bool(ClearYear0RackCorridorKey, true);

        if (IncludeMatureEdgeBroadleaves)
            writer.Bool(MatureEdgeBroadleavesKey, true);

        if (RectangularBoundaryCellOwnership)
            writer.Bool(BoundaryCellOwnershipKey, true);

        if (ClearExtractionRackCorridors)
            writer.Bool(ExtractionRackCorridorsKey, true);
        if (StartingStandVersion is int version)
            writer.Int(StartingStandKey, version);

        writer.EndObject();
    }

    /// <summary>Canonical UTF-8 bytes in spec §5.1 field order (no whitespace, no trailing newline).</summary>
    internal byte[] CanonicalBytes()
    {
        var writer = new CanonicalWriter();
        WriteTo(writer);
        return writer.ToBytes();
    }

    /// <summary>Lowercase hex SHA-256 of <see cref="CanonicalBytes"/>.</summary>
    internal string RecipeHash() => DerivedManifest.Sha256Hex(CanonicalBytes());

    /// <summary>
    /// Strict canonical decode from UTF-8 bytes. Refuses non-canonical encodings (extra whitespace, reordered keys,
    /// trailing newline) with <c>ForestMakerRecipeNotCanonical</c>, and field defects with their own typed refusal.
    /// </summary>
    internal static ForestMakerRecipe Decode(byte[] bytes)
    {
        ArgumentNullException.ThrowIfNull(bytes);
        var node = StrictJson.Parse(bytes);
        var recipe = Decode(node);
        if (!recipe.CanonicalBytes().AsSpan().SequenceEqual(bytes))
            throw new P1Refusal("ForestMakerRecipeNotCanonical", "forest-maker recipe bytes are not in canonical form");
        return recipe;
    }

    /// <summary>
    /// Strict decode from a parsed <see cref="JNode"/>, enforcing key set, key order, and full validation.
    /// The mature-edge, boundary-ownership and extraction-corridor keys may appear only with a true value. For compatibility, this overload still accepts an
    /// explicit false clearance key when the recipe is otherwise valid. The byte overload refuses that encoding.
    /// </summary>
    internal static ForestMakerRecipe Decode(JNode node)
    {
        bool hasCustom = node is JObj probe && probe.Props.Any(pair =>
            string.Equals(pair.Key, "customWoodland", StringComparison.Ordinal));
        bool hasClearance = node is JObj clearProbe && clearProbe.Props.Any(pair =>
            string.Equals(pair.Key, ClearYear0RackCorridorKey, StringComparison.Ordinal));
        bool hasMatureEdgeBroadleaves = node is JObj edgeProbe && edgeProbe.Props.Any(pair =>
            string.Equals(pair.Key, MatureEdgeBroadleavesKey, StringComparison.Ordinal));
        bool hasBoundaryOwnership = node is JObj ownershipProbe && ownershipProbe.Props.Any(pair =>
            string.Equals(pair.Key, BoundaryCellOwnershipKey, StringComparison.Ordinal));
        bool hasExtractionCorridors = node is JObj corridorProbe && corridorProbe.Props.Any(pair =>
            string.Equals(pair.Key, ExtractionRackCorridorsKey, StringComparison.Ordinal));
        var keyList = new List<string>(LegacyCanonicalKeys);
        if (hasCustom)
            keyList.Add("customWoodland");
        if (hasClearance)
            keyList.Add(ClearYear0RackCorridorKey);
        if (hasMatureEdgeBroadleaves)
            keyList.Add(MatureEdgeBroadleavesKey);
        if (hasBoundaryOwnership)
            keyList.Add(BoundaryCellOwnershipKey);
        if (hasExtractionCorridors)
            keyList.Add(ExtractionRackCorridorsKey);
        bool hasStand = node is JObj stand && stand.Props.Any(pair => pair.Key == StartingStandKey);
        if (hasStand) keyList.Add(StartingStandKey);
        string[] keys = keyList.ToArray();
        var map = J.Keys(node, "recipe", keys);
        var obj = (JObj)node;

        string generatorId = J.Str(map["generatorId"], "recipe.generatorId");
        long generatorVersionRaw = J.Int(map["generatorVersion"], "recipe.generatorVersion");
        if (!string.Equals(generatorId, ForestMakerBounds.GeneratorId, StringComparison.Ordinal) ||
            generatorVersionRaw != ForestMakerBounds.GeneratorVersion)
        {
            throw new P1Refusal("ForestMakerGeneratorUnsupported",
                $"unsupported forest-maker generator '{generatorId}' v{generatorVersionRaw}");
        }

        string? presetId = J.StrOrNull(map["presetId"], "recipe.presetId");
        if (presetId is not null && ForestMakerPresets.FindByPresetId(presetId) is null)
            throw new P1Refusal("ForestMakerPresetUnknown", "unknown forest-maker presetId: " + presetId);

        int widthM = ReadBoundedInt(map["widthM"], "recipe.widthM", ForestMakerBounds.MinSideM, ForestMakerBounds.MaxSideM,
            "ForestMakerWidthOutOfRange", presetId is not null);
        int lengthM = ReadBoundedInt(map["lengthM"], "recipe.lengthM", ForestMakerBounds.MinSideM, ForestMakerBounds.MaxSideM,
            "ForestMakerLengthOutOfRange", presetId is not null);
        int laneCount = ReadBoundedInt(map["laneCount"], "recipe.laneCount", ForestMakerBounds.MinLanes, ForestMakerBounds.MaxLanes,
            "ForestMakerLaneCountOutOfRange", presetId is not null);
        int startAgeYears = ReadBoundedInt(map["startAgeYears"], "recipe.startAgeYears", ForestMakerBounds.MinAgeYears, ForestMakerBounds.MaxAgeYears,
            "ForestMakerAgeOutOfRange", presetId is not null);
        int stemsPerHa = ReadBoundedInt(map["stemsPerHa"], "recipe.stemsPerHa", ForestMakerBounds.MinStemsPerHa, ForestMakerBounds.MaxStemsPerHa,
            "ForestMakerDensityOutOfRange", presetId is not null);
        int seed = ReadBoundedInt(map["seed"], "recipe.seed", ForestMakerBounds.MinSeed, ForestMakerBounds.MaxSeed,
            "ForestMakerSeedOutOfRange", presetId is not null);
        var speciesMix = ParseSpeciesMix(J.Str(map["speciesMix"], "recipe.speciesMix"));
        int oakPercent = ReadInt32(map["oakPercent"], "recipe.oakPercent", presetId is not null ? "ForestMakerPresetMismatch" : "ForestMakerSpeciesMixInvalid");
        int beechPercent = ReadInt32(map["beechPercent"], "recipe.beechPercent", presetId is not null ? "ForestMakerPresetMismatch" : "ForestMakerSpeciesMixInvalid");

        CustomWoodlandRecipe? custom = hasCustom
            ? CustomWoodlandRecipeCodec.Read(map["customWoodland"], "recipe.customWoodland")
            : null;

        bool clearYear0RackCorridor = hasClearance
            && (map[ClearYear0RackCorridorKey] is JBool clearFlag
                ? clearFlag.Value
                : throw new P1Refusal("SchemaInvalid", "recipe.clearYear0RackCorridor must be a boolean"));

        bool includeMatureEdgeBroadleaves = hasMatureEdgeBroadleaves
            && (map[MatureEdgeBroadleavesKey] is JBool edgeFlag
                ? edgeFlag.Value
                : throw new P1Refusal("SchemaInvalid", "recipe.includeMatureEdgeBroadleaves must be a boolean"));
        if (hasMatureEdgeBroadleaves && !includeMatureEdgeBroadleaves)
            throw new P1Refusal("ForestMakerRecipeNotCanonical", "forest-maker recipe bytes are not in canonical form");

        bool boundaryCellOwnership = hasBoundaryOwnership
            && (map[BoundaryCellOwnershipKey] is JBool ownershipFlag
                ? ownershipFlag.Value
                : throw new P1Refusal("SchemaInvalid", "recipe.rectangularBoundaryCellOwnership must be a boolean"));
        if (hasBoundaryOwnership && !boundaryCellOwnership)
            throw new P1Refusal("ForestMakerRecipeNotCanonical", "forest-maker recipe bytes are not in canonical form");

        bool extractionCorridors = hasExtractionCorridors
            && (map[ExtractionRackCorridorsKey] is JBool corridorFlag
                ? corridorFlag.Value
                : throw new P1Refusal("SchemaInvalid", "recipe.clearExtractionRackCorridors must be a boolean"));
        if (hasExtractionCorridors && !extractionCorridors)
            throw new P1Refusal("ForestMakerRecipeNotCanonical", "forest-maker recipe bytes are not in canonical form");

        if (hasStand && J.Int(map[StartingStandKey], "recipe.startingStandVersion") != ScenarioOneStand.Version)
            throw new P1Refusal("StartingStandUnsupported", "unsupported Scenario 1 starting stand version");
        var recipe = new ForestMakerRecipe(
            generatorId,
            (int)generatorVersionRaw,
            presetId,
            widthM,
            lengthM,
            laneCount,
            startAgeYears,
            stemsPerHa,
            seed,
            speciesMix,
            oakPercent,
            beechPercent)
        {
            CustomWoodland = custom,
            ClearYear0RackCorridor = clearYear0RackCorridor,
            IncludeMatureEdgeBroadleaves = includeMatureEdgeBroadleaves,
            RectangularBoundaryCellOwnership = boundaryCellOwnership,
            ClearExtractionRackCorridors = extractionCorridors,
            StartingStandVersion = hasStand ? ScenarioOneStand.Version : null,
        };

        recipe.RequireValid();

        for (int i = 0; i < keys.Length; i++)
        {
            if (!string.Equals(obj.Props[i].Key, keys[i], StringComparison.Ordinal))
                throw new P1Refusal("ForestMakerRecipeNotCanonical", "forest-maker recipe keys are not in canonical order");
        }

        return recipe;
    }

    private static int ReadBoundedInt(JNode node, string what, int min, int max, string outOfRangeCode, bool deferRangeForPreset)
    {
        long value = J.Int(node, what);
        if (value is < int.MinValue or > int.MaxValue)
            throw new P1Refusal(deferRangeForPreset ? "ForestMakerPresetMismatch" : outOfRangeCode, $"{what} ({value}) is outside [{min}, {max}]");
        if (!deferRangeForPreset && (value < min || value > max))
            throw new P1Refusal(outOfRangeCode, $"{what} ({value}) is outside [{min}, {max}]");
        return (int)value;
    }

    private static int ReadInt32(JNode node, string what, string refusalCode)
    {
        long value = J.Int(node, what);
        if (value is < int.MinValue or > int.MaxValue)
            throw new P1Refusal(refusalCode, $"{what} ({value}) is out of range");
        return (int)value;
    }
}

/// <summary>Canonical 0.64 ha five-lane benchmark presets (SPEC-multi-2d-phase2a-forest-maker-V1 §5.4).</summary>
internal static class ForestMakerPresets
{
    internal const string PrimaryPresetId = "fm-064-sitka-edge-broadleaves-v1";
    internal const string PrimaryExperimentId = "mad-fm-064-sitka-edge-broadleaves-v1";
    internal const int PrimarySeed = 6_400_101;
    internal const string PrimaryBadge =
        "Forest maker \u2014 0.64 ha, 5 lanes, Sitka + edge broadleaves (synthetic, not a surveyed Irish forecast)";

    internal const string PureSitkaPresetId = "fm-064-pure-sitka-v1";
    internal const string PureSitkaExperimentId = "mad-fm-064-pure-sitka-v1";
    internal const int PureSitkaSeed = 6_400_202;
    internal const string PureSitkaBadge =
        "Forest maker \u2014 0.64 ha, 5 lanes, pure Sitka (synthetic, not a surveyed Irish forecast)";

    /// <summary>Primary 0.64 ha preset: 80 x 80 m, 5 lanes, age 20 Sitka + 8 age-60 edge broadleaves (4 Oak + 4 Beech).</summary>
    internal static readonly ForestMakerRecipe SitkaEdgeBroadleaves064 = new(
        GeneratorId: ForestMakerBounds.GeneratorId,
        GeneratorVersion: ForestMakerBounds.GeneratorVersion,
        PresetId: PrimaryPresetId,
        WidthM: 80,
        LengthM: 80,
        LaneCount: 5,
        StartAgeYears: 20,
        StemsPerHa: 2_100,
        Seed: PrimarySeed,
        SpeciesMix: ForestMakerSpeciesMix.SitkaPlusEdgeBroadleaves,
        OakPercent: 0,
        BeechPercent: 0);

    /// <summary>Secondary 0.64 ha control preset: 80 x 80 m, 5 lanes, pure age 20 Sitka (1,344 stems).</summary>
    internal static readonly ForestMakerRecipe PureSitka064 = new(
        GeneratorId: ForestMakerBounds.GeneratorId,
        GeneratorVersion: ForestMakerBounds.GeneratorVersion,
        PresetId: PureSitkaPresetId,
        WidthM: 80,
        LengthM: 80,
        LaneCount: 5,
        StartAgeYears: 20,
        StemsPerHa: 2_100,
        Seed: PureSitkaSeed,
        SpeciesMix: ForestMakerSpeciesMix.PureSitka,
        OakPercent: 0,
        BeechPercent: 0);

    internal const string ScotsPineTwoZonePresetId = "fm-064-scots-pine-sitka-two-zone-v1";
    internal const string ScotsPineTwoZoneExperimentId = "mad-fm-064-scots-pine-sitka-two-zone-v1";
    internal const int ScotsPineTwoZoneSeed = 6_400_303;
    internal const string ScotsPineTwoZoneTitle = "0.64 ha Mixed Scots Pine & Sitka (Dry Ridge & Moist Slope)";
    internal const string ScotsPineTwoZoneBadge =
        "Forest maker — 0.64 ha, 5 lanes, mixed Scots pine & Sitka, Dry Ridge & Moist Slope (synthetic, not a surveyed Irish forecast)";

    /// <summary>
    /// Scots pine Part 2 preset: 80 x 80 m, 5 equal 16 x 80 m lanes, age 20 Scots pine + Sitka at 2,100 stems/ha (1,344 stems,
    /// as the other 0.64 ha presets). The x-low half is DryFreeDraining and the x-high half FreshMoistMineral (Part 1 midpoint
    /// rule). [Calibration] Scots pine is 75 % of cohort stems on the dry ridge and 25 % on the moist slope.
    /// </summary>
    internal static readonly ForestMakerRecipe ScotsPineTwoZone064 = new(
        GeneratorId: ForestMakerBounds.GeneratorId,
        GeneratorVersion: ForestMakerBounds.GeneratorVersion,
        PresetId: ScotsPineTwoZonePresetId,
        WidthM: 80,
        LengthM: 80,
        LaneCount: 5,
        StartAgeYears: 20,
        StemsPerHa: 2_100,
        Seed: ScotsPineTwoZoneSeed,
        SpeciesMix: ForestMakerSpeciesMix.ScotsPineSitkaTwoZone,
        OakPercent: 0,
        BeechPercent: 0);

    internal const string WetValleyBirchAlderPresetId = "fm-064-wet-valley-birch-alder-v1";
    internal const string WetValleyBirchAlderExperimentId = "mad-fm-064-wet-valley-birch-alder-v1";
    internal const int WetValleyBirchAlderSeed = 6_400_404;
    internal const string WetValleyBirchAlderTitle = "0.64 ha Mixed Downy Birch, Common Alder & Sitka (Wet Valley & Slope)";
    internal const string WetValleyBirchAlderBadge =
        "Forest maker — 0.64 ha, 5 lanes, mixed Downy birch, Common alder & Sitka, Wet Valley & Slope (synthetic, not a surveyed Irish forecast)";

    /// <summary>
    /// Downy birch / Common alder Part 2 preset: 80 x 80 m, 5 equal 16 x 80 m lanes, age 20 at 2,100 stems/ha (1,344 stems, as the
    /// other 0.64 ha presets). The y-low half is the WetMovingAlluvial valley and the y-high half the FreshMoistMineral slope
    /// (Part 1 midpoint rule). [Calibration] Common alder leads the valley and Downy birch leads the slope; Sitka spruce keeps a
    /// share of the slope so the wet-site choice is visible against the reference crop.
    /// </summary>
    internal static readonly ForestMakerRecipe WetValleyBirchAlder064 = new(
        GeneratorId: ForestMakerBounds.GeneratorId,
        GeneratorVersion: ForestMakerBounds.GeneratorVersion,
        PresetId: WetValleyBirchAlderPresetId,
        WidthM: 80,
        LengthM: 80,
        LaneCount: 5,
        StartAgeYears: 20,
        StemsPerHa: 2_100,
        Seed: WetValleyBirchAlderSeed,
        SpeciesMix: ForestMakerSpeciesMix.WetValleyBirchAlder,
        OakPercent: 0,
        BeechPercent: 0);

    internal static readonly IReadOnlyList<ForestMakerRecipe> All = Array.AsReadOnly(new[]
    {
        SitkaEdgeBroadleaves064,
        PureSitka064,
        ScotsPineTwoZone064,
        WetValleyBirchAlder064,
    });

    // Scenario 2 (working-mixed-forest-v1 and -v2) is registered for lookup, validation and save/restore, but is deliberately
    // not in All: All feeds the New Woodland dialog's list, which offers the scenario separately.
    internal static ForestMakerRecipe? FindByPresetId(string? presetId) => presetId switch
    {
        PrimaryPresetId => SitkaEdgeBroadleaves064,
        PureSitkaPresetId => PureSitka064,
        ScotsPineTwoZonePresetId => ScotsPineTwoZone064,
        WetValleyBirchAlderPresetId => WetValleyBirchAlder064,
        WorkingMixedForestPreset.PresetId => WorkingMixedForestPreset.Recipe,
        WorkingMixedForestHillsidePreset.PresetId => WorkingMixedForestHillsidePreset.Recipe,
        WorkingMixedForestPreset.ThreeSpeciesId => WorkingMixedForestPreset.ThreeSpeciesRecipe,
        _ => null,
    };

    internal static ForestMakerRecipe ByPresetId(string presetId) =>
        FindByPresetId(presetId) ?? throw new P1Refusal("ForestMakerPresetUnknown", "unknown forest-maker presetId: " + presetId);

    internal static string ExperimentIdFor(ForestMakerRecipe recipe, string recipeHash) => recipe.PresetId switch
    {
        PrimaryPresetId => PrimaryExperimentId,
        PureSitkaPresetId => PureSitkaExperimentId,
        ScotsPineTwoZonePresetId => ScotsPineTwoZoneExperimentId,
        WetValleyBirchAlderPresetId => WetValleyBirchAlderExperimentId,
        WorkingMixedForestPreset.PresetId => WorkingMixedForestPreset.ExperimentId,
        WorkingMixedForestHillsidePreset.PresetId => WorkingMixedForestHillsidePreset.ExperimentId,
        WorkingMixedForestPreset.ThreeSpeciesId => WorkingMixedForestPreset.ThreeSpeciesExperimentId,
        null => "mad-fm-custom-" + recipeHash[..16],
        _ => throw new P1Refusal("ForestMakerPresetUnknown", "unknown forest-maker presetId: " + recipe.PresetId),
    };

    internal static string BadgeFor(ForestMakerRecipe recipe, double totalAreaHa) => recipe.PresetId switch
    {
        PrimaryPresetId => PrimaryBadge,
        PureSitkaPresetId => PureSitkaBadge,
        ScotsPineTwoZonePresetId => ScotsPineTwoZoneBadge,
        WetValleyBirchAlderPresetId => WetValleyBirchAlderBadge,
        WorkingMixedForestPreset.PresetId => WorkingMixedForestPreset.Badge,
        WorkingMixedForestHillsidePreset.PresetId => WorkingMixedForestHillsidePreset.Badge,
        WorkingMixedForestPreset.ThreeSpeciesId => WorkingMixedForestPreset.ThreeSpeciesBadge,
        null => string.Create(CultureInfo.InvariantCulture,
            $"Forest maker \u2014 {totalAreaHa:0.00} ha, {recipe.LaneCount} lanes, {MixBadgeLabel(recipe)} (synthetic, not a surveyed Irish forecast)"),
        _ => throw new P1Refusal("ForestMakerPresetUnknown", "unknown forest-maker presetId: " + recipe.PresetId),
    };

    private static string MixBadgeLabel(ForestMakerRecipe recipe) => recipe.SpeciesMix switch
    {
        ForestMakerSpeciesMix.PureSitka => "pure Sitka",
        ForestMakerSpeciesMix.SitkaPlusEdgeBroadleaves => "Sitka + edge broadleaves",
        ForestMakerSpeciesMix.CustomSplit => string.Create(CultureInfo.InvariantCulture,
            $"custom {100 - recipe.OakPercent - recipe.BeechPercent}% Sitka / {recipe.OakPercent}% Oak / {recipe.BeechPercent}% Beech"),
        ForestMakerSpeciesMix.ScotsPineSitkaTwoZone => "mixed Scots pine & Sitka, Dry Ridge & Moist Slope",
        ForestMakerSpeciesMix.WetValleyBirchAlder => "mixed Downy birch, Common alder & Sitka, Wet Valley & Slope",
        ForestMakerSpeciesMix.CustomWoodland => "custom six-species mix",
        _ => recipe.SpeciesMix.ToString(),
    };
}
