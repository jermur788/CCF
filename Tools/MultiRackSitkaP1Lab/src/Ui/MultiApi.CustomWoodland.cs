using System.Text.Json.Serialization;
using SitkaP1.Core;
using SitkaP1.Core.CustomWoodlandBuilder;
using SitkaP1.Core.SpeciesWave2;
using Cwb = SitkaP1.Core.CustomWoodlandBuilder.CustomWoodlandBuilder;

namespace SitkaP1.Ui;

internal sealed partial class PlayerApi
{
    // The builder form is server-authoritative: the page posts these values and renders the Core validation, lane
    // polygons, 2.5 m cells and counts. No forestry, bounds or geometry is computed in JavaScript (D-020).

    private static ForestMakerRecipe BuildRecipeFromBuilder(MultiCustomWoodlandInput input)
    {
        CustomWoodlandRecipe custom = CustomRecipeFromInput(input);
        CustomWoodlandBuild build;
        try
        {
            build = Cwb.Build(custom);
        }
        catch (ArgumentException exception)
        {
            throw new P1Refusal("CustomWoodlandInvalid", exception.Message);
        }

        var recipe = new ForestMakerRecipe(
            ForestMakerBounds.GeneratorId,
            ForestMakerBounds.GeneratorVersion,
            PresetId: null,
            WidthM: (int)Math.Ceiling(build.Boundary.WidthM),
            LengthM: (int)Math.Ceiling(build.Boundary.LengthM),
            LaneCount: custom.LaneCount,
            StartAgeYears: custom.StartAgeYears,
            StemsPerHa: custom.StockingStemsPerHectare,
            Seed: checked((int)custom.Seed),
            SpeciesMix: ForestMakerSpeciesMix.CustomWoodland,
            OakPercent: 0,
            BeechPercent: 0)
        {
            CustomWoodland = custom,
        };
        // Only new requests from the full builder opt in. Older clients and saves keep their original stand.
        if (input.ClearRacks && recipe.CanClearCustomRacks)
            recipe = recipe with { ClearExtractionRackCorridors = true };
        // Terrain changes only how the ground looks; it is not in the recipe hash, so the stand generates exactly as on flat ground.
        if (WoodlandTerrainChoice.ForNewWoodland(input.Terrain, recipe.Seed) is { } terrain)
            recipe = recipe with { Terrain = terrain };
        return recipe.RequireValid();
    }

    private static CustomWoodlandRecipe CustomRecipeFromInput(MultiCustomWoodlandInput input)
    {
        ArgumentNullException.ThrowIfNull(input);
        string template = input.Template ?? throw new P1Refusal("CustomWoodlandInvalid", "choose a field shape");
        var corners = new CornerAdjustments(
            input.SouthWest ?? 0.0, input.SouthEast ?? 0.0, input.NorthEast ?? 0.0, input.NorthWest ?? 0.0);
        WoodlandShapeSpec shape = template switch
        {
            nameof(WoodlandBoundaryTemplate.Rectangle) => WoodlandShapeSpec.Rectangle(
                Required(input.WidthM, "widthM"), Required(input.DepthM, "depthM"), corners),
            nameof(WoodlandBoundaryTemplate.LShape) => WoodlandShapeSpec.LShape(
                Required(input.WidthM, "widthM"), Required(input.DepthM, "depthM"),
                Required(input.ArmWidthM, "armWidthM"), Required(input.ArmDepthM, "armDepthM"), corners),
            nameof(WoodlandBoundaryTemplate.TaperedWedge) => WoodlandShapeSpec.TaperedWedge(
                Required(input.SouthWidthM, "southWidthM"), Required(input.NorthWidthM, "northWidthM"),
                Required(input.DepthM, "depthM"), corners),
            nameof(WoodlandBoundaryTemplate.AngledStreamEdge) => WoodlandShapeSpec.AngledStreamEdge(
                Required(input.WidthM, "widthM"), Required(input.DepthM, "depthM"),
                Required(input.StreamSlantM, "streamSlantM"), corners),
            _ => throw new P1Refusal("CustomWoodlandInvalid", "unknown field shape: " + template),
        };

        int laneCount = input.LaneCount ?? throw new P1Refusal("CustomWoodlandInvalid", "choose a lane count");
        var patternKind = ParseEnum<MoisturePatternKind>(input.MoisturePattern, "moisturePattern");
        SiteMoistureClass uniform = input.UniformClass is null
            ? SiteMoistureClass.NeutralLegacy
            : ParseEnum<SiteMoistureClass>(input.UniformClass, "uniformClass");
        MoisturePatternSpec pattern = patternKind switch
        {
            MoisturePatternKind.Uniform => MoisturePatternSpec.Uniform(uniform),
            MoisturePatternKind.RidgeAndSlope => MoisturePatternSpec.RidgeAndSlope(),
            MoisturePatternKind.StreamCorridor => MoisturePatternSpec.StreamCorridor(Required(input.CorridorWidthM, "corridorWidthM")),
            MoisturePatternKind.WetHollowBogPocket => MoisturePatternSpec.WetHollowBogPocket(Required(input.HollowRadiusM, "hollowRadiusM")),
            _ => throw new P1Refusal("CustomWoodlandInvalid", "unknown moisture pattern"),
        };

        var overrides = new List<MoisturePaintOverride>();
        foreach (MultiCustomPaintInput painted in input.PaintOverrides ?? Array.Empty<MultiCustomPaintInput>())
        {
            if (painted is null) throw new P1Refusal("CustomWoodlandInvalid", "a paint override is null");
            overrides.Add(new MoisturePaintOverride(
                painted.CellX ?? throw new P1Refusal("CustomWoodlandInvalid", "paint override needs cellX"),
                painted.CellZ ?? throw new P1Refusal("CustomWoodlandInvalid", "paint override needs cellZ"),
                ParseEnum<SiteMoistureClass>(painted.Moisture, "paint moisture")));
        }

        var deer = ParseEnum<DeerBrowsePreset>(input.DeerBrowsing, "deerBrowsing");
        if (input.SpeciesMix is null || input.SpeciesMix.Count == 0)
            throw new P1Refusal("CustomWoodlandInvalid", "the six-species mix is required");
        var mix = new List<SpeciesMixEntry>(input.SpeciesMix.Count);
        foreach (MultiCustomMixInput entry in input.SpeciesMix)
        {
            if (entry is null) throw new P1Refusal("CustomWoodlandInvalid", "a species mix entry is null");
            mix.Add(new SpeciesMixEntry(
                entry.SpeciesId ?? throw new P1Refusal("CustomWoodlandInvalid", "a species mix entry needs speciesId"),
                entry.Percent ?? 0.0));
        }

        long seed = input.Seed ?? throw new P1Refusal("CustomWoodlandInvalid", "choose a seed");
        if (seed < ForestMakerBounds.MinSeed || seed > ForestMakerBounds.MaxSeed)
            throw new P1Refusal("CustomWoodlandInvalid",
                $"the seed must be {ForestMakerBounds.MinSeed}-{ForestMakerBounds.MaxSeed}");

        return new CustomWoodlandRecipe(
            shape,
            laneCount,
            pattern,
            overrides.AsReadOnly(),
            deer,
            mix.AsReadOnly(),
            input.StartAgeYears ?? throw new P1Refusal("CustomWoodlandInvalid", "choose a start age"),
            input.StockingStemsPerHectare ?? throw new P1Refusal("CustomWoodlandInvalid", "choose a stocking"),
            input.EdgeSeedTreeCount ?? 0,
            (ulong)seed);
    }

    private static double Required(double? value, string name) =>
        value ?? throw new P1Refusal("CustomWoodlandInvalid", "the field shape needs " + name);

    private static T ParseEnum<T>(string? text, string name) where T : struct, Enum
    {
        if (text is not null && Enum.TryParse(text, ignoreCase: false, out T value) && Enum.IsDefined(value))
            return value;
        throw new P1Refusal("CustomWoodlandInvalid", name + " is missing or not supported");
    }

    private static MultiCustomWoodlandPreviewDto BuildCustomPreview(ForestMakerRecipe recipe)
    {
        ForestMakerResult generated = ForestMakerGenerator.Generate(recipe);
        CustomWoodlandBuild build = generated.Custom
            ?? throw new P1Refusal("CustomWoodlandInvalid", "the recipe did not generate a custom woodland");

        var lanes = new MultiCustomPreviewLaneDto[generated.Experiment.Areas.Count];
        for (int i = 0; i < lanes.Length; i++)
        {
            MultiAreaDefinition area = generated.Experiment.Areas[i];
            ForestMakerLaneSummary summary = generated.Lanes[i];
            lanes[i] = new MultiCustomPreviewLaneDto(
                area.AreaId, area.Label,
                Array.AsReadOnly(area.PolygonMm.Select(point => new MultiAreaVertex(point.XMm / 1000.0, point.YMm / 1000.0)).ToArray()),
                area.AreaHa, build.Lanes.Lanes[i].MeanWidthM, summary.TotalStems, summary.SitkaCount, summary.OakCount,
                summary.BeechCount, summary.ScotsPineCount, summary.BirchCount, summary.AlderCount);
        }

        var cells = new List<MultiCustomPreviewCellDto>();
        for (int laneIndex = 0; laneIndex < build.Lanes.LaneCount; laneIndex++)
        {
            foreach (MultiAreaMoistureCell cell in generated.CustomMoisture!.CellsForLane(laneIndex))
            {
                cells.Add(new MultiCustomPreviewCellDto(
                    laneIndex, cell.CellX, cell.CellZ, cell.XM, cell.ZM, cell.SizeM, cell.MoistureClass));
            }
        }

        double minX = lanes.SelectMany(lane => lane.Polygon).Min(point => point.XM);
        double maxX = lanes.SelectMany(lane => lane.Polygon).Max(point => point.XM);
        double minZ = lanes.SelectMany(lane => lane.Polygon).Min(point => point.ZM);
        double maxZ = lanes.SelectMany(lane => lane.Polygon).Max(point => point.ZM);

        return new MultiCustomWoodlandPreviewDto(
            generated.Experiment.ExperimentId,
            generated.RecipeHash,
            generated.Experiment.BadgeOverride ?? "Custom woodland",
            generated.TotalStems,
            build.Stand.PlantedStemCount,
            build.Stand.EdgeSeedTreeCount,
            build.Stand.LivingTreeCount,
            build.Stand.LivingTreeSafetyCap,
            build.Stand.NearSafetyCap,
            generated.TotalAreaHa,
            build.Moisture.ActiveCellCount,
            build.Lanes.LaneCount,
            build.Moisture.HasHabitatProtectionCaution,
            build.Moisture.CautionCellCount,
            SiteMoistureLabels.CustomGridLabel,
            build.Deer.DisplayName,
            build.Deer.PlayerDescription,
            CustomWoodlandLabels.DeerNote,
            CustomWoodlandLabels.Disclosure,
            new MultiCustomBoundsDto(minX, minZ, maxX, maxZ),
            Array.AsReadOnly(lanes),
            Array.AsReadOnly(cells.ToArray()), ExtractionCorridorsFor(recipe));
    }

    private static MultiCustomWoodlandInput ProjectCustomRecipe(CustomWoodlandRecipe recipe)
    {
        WoodlandShapeSpec shape = recipe.Boundary;
        MoisturePatternSpec pattern = recipe.MoisturePattern;
        return new MultiCustomWoodlandInput(
            shape.Template.ToString(),
            shape.WidthM, shape.DepthM, shape.ArmWidthM, shape.ArmDepthM, shape.SouthWidthM, shape.NorthWidthM,
            shape.StreamSlantM,
            shape.Corners.SouthWest, shape.Corners.SouthEast, shape.Corners.NorthEast, shape.Corners.NorthWest,
            recipe.LaneCount,
            pattern.Kind.ToString(), pattern.UniformClass.ToString(), pattern.CorridorWidthM, pattern.HollowRadiusM,
            Array.AsReadOnly(recipe.PaintOverrides.Select(p => new MultiCustomPaintInput(p.CellX, p.CellZ, p.Moisture.ToString())).ToArray()),
            recipe.DeerBrowsing.ToString(),
            Array.AsReadOnly(recipe.SpeciesMix.Select(m => new MultiCustomMixInput(m.SpeciesId, m.Percent)).ToArray()),
            recipe.StartAgeYears, recipe.StockingStemsPerHectare, recipe.EdgeSeedTreeCount, checked((long)recipe.Seed));
    }

    private static MultiCustomBuilderOptionsDto CustomBuilderOptions()
    {
        var templates = Enum.GetValues<WoodlandBoundaryTemplate>().Select(template => new MultiCustomTemplateOptionDto(
            template.ToString(),
            CustomWoodlandLabels.TemplateLabel(template),
            template switch
            {
                WoodlandBoundaryTemplate.Rectangle => new[] { "widthM", "depthM" },
                WoodlandBoundaryTemplate.LShape => new[] { "widthM", "depthM", "armWidthM", "armDepthM" },
                WoodlandBoundaryTemplate.TaperedWedge => new[] { "southWidthM", "northWidthM", "depthM" },
                WoodlandBoundaryTemplate.AngledStreamEdge => new[] { "widthM", "depthM", "streamSlantM" },
                _ => Array.Empty<string>(),
            })).ToArray();

        var patterns = Enum.GetValues<MoisturePatternKind>().Select(pattern => new MultiCustomPatternOptionDto(
            pattern.ToString(),
            CustomWoodlandLabels.PatternLabel(pattern),
            ShowsUniformClass: pattern == MoisturePatternKind.Uniform,
            ShowsCorridorWidth: pattern == MoisturePatternKind.StreamCorridor,
            ShowsHollowRadius: pattern == MoisturePatternKind.WetHollowBogPocket)).ToArray();

        var classes = SpeciesMoistureTable.MoistureClasses
            .Where(moisture => MoistureGrid.IsRealMoistureClass(moisture))
            .Select(moisture => new MultiCustomClassOptionDto(
                moisture.ToString(),
                CustomWoodlandLabels.ClassLabel(moisture),
                SpeciesMoistureTable.HabitatProtectionCaution(moisture))).ToArray();

        var deer = DeerBrowsePresets.All.Select(setting => new MultiCustomDeerOptionDto(
            setting.Preset.ToString(), setting.DisplayName, setting.PlayerDescription)).ToArray();

        var species = SpeciesMoistureTable.SpeciesIds.Select(id => new MultiCustomSpeciesOptionDto(
            id, CustomWoodlandLabels.SpeciesLabel(id))).ToArray();

        return new MultiCustomBuilderOptionsDto(
            WoodlandPolygon.MinimumFootprintM, WoodlandPolygon.MaximumFootprintM,
            LaneClipper.MinimumLaneCount, LaneClipper.MaximumLaneCount,
            CustomWoodlandStandGenerator.MinimumStartAgeYears, CustomWoodlandStandGenerator.MaximumStartAgeYears,
            CustomWoodlandStandGenerator.MinimumStockingStemsPerHectare,
            CustomWoodlandStandGenerator.MaximumStockingStemsPerHectare,
            CustomWoodlandStandGenerator.LivingTreeSafetyCap,
            CustomWoodlandStandGenerator.NearSafetyCapThreshold,
            CustomWoodlandStandGenerator.MaximumEdgeSeedTreeCount,
            MoistureGrid.CellSizeM,
            MoistureGrid.DefaultStreamCorridorWidthM,
            MoistureGrid.DefaultBogHollowRadiusM,
            templates, patterns, classes, deer, species,
            ProjectCustomRecipe(CustomWoodlandLabels.DefaultRecipe),
            CustomWoodlandLabels.Disclosure, CustomWoodlandLabels.PaintNote, CustomWoodlandLabels.CapNote,
            CustomWoodlandLabels.DeerNote, TerrainOptions());
    }

    private sealed record MultiCustomWoodlandInput(
        string? Template,
        double? WidthM,
        double? DepthM,
        double? ArmWidthM,
        double? ArmDepthM,
        double? SouthWidthM,
        double? NorthWidthM,
        double? StreamSlantM,
        double? SouthWest,
        double? SouthEast,
        double? NorthEast,
        double? NorthWest,
        int? LaneCount,
        string? MoisturePattern,
        string? UniformClass,
        double? CorridorWidthM,
        double? HollowRadiusM,
        IReadOnlyList<MultiCustomPaintInput>? PaintOverrides,
        string? DeerBrowsing,
        IReadOnlyList<MultiCustomMixInput>? SpeciesMix,
        int? StartAgeYears,
        int? StockingStemsPerHectare,
        int? EdgeSeedTreeCount,
        long? Seed,
        bool ClearRacks = false,
        // Terrain (presentation only): an engine preset name; absent, null or blank is Flat, anything else unknown is refused.
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Terrain = null);

    private sealed record MultiCustomPaintInput(int? CellX, int? CellZ, string? Moisture);

    private sealed record MultiCustomMixInput(string? SpeciesId, double? Percent);

    private sealed record MultiCustomPreviewLaneDto(
        string AreaId,
        string Label,
        IReadOnlyList<MultiAreaVertex> Polygon,
        float AreaHa,
        double MeanWidthM,
        int TotalStems,
        int SitkaCount,
        int OakCount,
        int BeechCount,
        int ScotsPineCount,
        int BirchCount,
        int AlderCount);

    private sealed record MultiCustomPreviewCellDto(
        int LaneIndex,
        int CellX,
        int CellZ,
        double XM,
        double ZM,
        double SizeM,
        string MoistureClass);

    private sealed record MultiCustomWoodlandPreviewDto(
        string ExperimentId,
        string RecipeHash,
        string Badge,
        int TotalStems,
        int PlantedStems,
        int EdgeSeedTrees,
        int LivingStems,
        int LivingTreeCap,
        bool NearSafetyCap,
        double TotalAreaHa,
        int CellCount,
        int LaneCount,
        bool HabitatCaution,
        int CautionCellCount,
        string SiteLabel,
        string DeerLabel,
        string DeerDescription,
        string DeerNote,
        string Disclosure,
        MultiCustomBoundsDto Bounds,
        IReadOnlyList<MultiCustomPreviewLaneDto> Lanes,
        IReadOnlyList<MultiCustomPreviewCellDto> Cells,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        IReadOnlyList<MultiAreaExtractionCorridor>? ExtractionCorridors);

    private sealed record MultiCustomBoundsDto(double MinX, double MinZ, double MaxX, double MaxZ);

    private sealed record MultiCustomTemplateOptionDto(string Value, string Label, IReadOnlyList<string> Fields);

    private sealed record MultiCustomPatternOptionDto(string Value, string Label, bool ShowsUniformClass,
        bool ShowsCorridorWidth, bool ShowsHollowRadius);

    private sealed record MultiCustomClassOptionDto(string Value, string Label, bool HabitatCaution);

    private sealed record MultiCustomDeerOptionDto(string Value, string Label, string Description);

    private sealed record MultiCustomSpeciesOptionDto(string Value, string Label);

    private sealed record MultiCustomBuilderOptionsDto(
        double MinSideM,
        double MaxSideM,
        int MinLaneCount,
        int MaxLaneCount,
        int MinStartAgeYears,
        int MaxStartAgeYears,
        int MinStemsPerHa,
        int MaxStemsPerHa,
        int LivingTreeCap,
        int NearCapThreshold,
        int MaxEdgeSeedTrees,
        double CellSizeM,
        double DefaultCorridorWidthM,
        double DefaultHollowRadiusM,
        IReadOnlyList<MultiCustomTemplateOptionDto> Templates,
        IReadOnlyList<MultiCustomPatternOptionDto> Patterns,
        IReadOnlyList<MultiCustomClassOptionDto> MoistureClasses,
        IReadOnlyList<MultiCustomDeerOptionDto> DeerPresets,
        IReadOnlyList<MultiCustomSpeciesOptionDto> Species,
        MultiCustomWoodlandInput DefaultRecipe,
        string Disclosure,
        string PaintNote,
        string CapNote,
        string DeerNote,
        MultiTerrainOptionsDto? Terrain = null);
}
