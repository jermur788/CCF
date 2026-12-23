using System.Text.Json.Serialization;
using SitkaP1.Core;

namespace SitkaP1.Ui;

internal sealed partial class PlayerApi
{
    // Demo 1 Woodland Builder (packet multi-2d-demo1-builder-unified-woodland-v1). The page posts the player's rectangle,
    // rack count, oak / beech share, mature-edge choice and seed; Core builds the recipe (Demo1RectangularWoodland), validates
    // it and generates the woodland. This file only passes Core's answers back: the area, the living-tree count, the per-rack
    // counts and the RectangularSurroundAnchors (hedgerow setback, gateway and rack ends). No forestry, bounds or geometry is
    // computed here or in JavaScript (D-020).

    // A gentle "getting large" note starts here; Create stays enabled until Core's hard cap (ForestMakerBounds.MaxLivingStems).
    private const int Demo1NearCapFromTrees = 2_500;

    // The three ready-made rectangular woodlands. They are only builder starting values: each is posted back through the same
    // preview / create path as a custom rectangle, so Core validates it exactly like any other choice.
    private static readonly MultiDemo1PresetDto[] Demo1Presets =
    {
        new("mixed-showcase-3", "3-Rack Mixed Showcase",
            "60/20/20 Sitka spruce, sessile oak and beech, with mature oak & beech on the outer edges",
            new MultiDemo1Input(60, 80, 3, 20, 20, true, 418203)),
        new("sitka-plantation-5", "5-Rack Sitka Plantation",
            "Pure Sitka spruce, with mature oak & beech on the outer edges",
            new MultiDemo1Input(80, 80, 5, 0, 0, true, 520731)),
        new("practice-wood-2", "2-Rack Practice Wood",
            "Pure Sitka spruce on the same small footprint as Scenario 1",
            new MultiDemo1Input(40, 40, 2, 0, 0, false, 204015)),
    };

    // ---- Scenario 1 Replica (free-play copy of the guided Scenario 1 starter stand) ------------------------------------------
    // The exact recipe the guided tutorial posts for its starter woodland (tutorial/lessons/01-reading-releasing.js STARTER,
    // sent on the 'custom' choice as a legacy Forest Maker rectangle): 40 x 40 m, 2 racks, Age 25, 1,800 stems/ha, pure Sitka
    // spruce, seed 20261130, Money off. Core's ForFreshStart selects version 2 and the central cleared extraction rack
    // (Year0RackClearance), so the replica is built by the same code as the tutorial starter and its trees are identical. Only
    // the badge says "Scenario 1 Replica", so the page shows free play instead of the tutorial woodland. The badge is
    // presentation only: the host keeps it for the live session (so a page reload still sees it, GET api/multi/view), and a
    // replica save carries a short marker at the end of its save label (ScenarioOneReplicaSaveMarker) so Load can put the
    // badge back. No save schema or Core change: the label is the page server's own free-text field in the save header.
    internal const string ScenarioOneReplicaChoice = "scenario-1-replica";
    // Scenario 2 — Working Mixed Forest from the Starting Menu (MultiApi.Woodland.cs builds it with the preset's own settings).
    internal const string ScenarioTwoChoice = "scenario-2";
    internal const string ScenarioOneReplicaBadgePrefix = "Scenario 1 Replica";
    internal const string ScenarioOneReplicaSaveMarker = " [Scenario 1 Replica]";

    private static bool IsScenarioOneReplicaState(MultiSessionState state) =>
        state.Badge.StartsWith(ScenarioOneReplicaBadgePrefix + " · ", StringComparison.Ordinal);

    // The save label of a replica: the player's label (or slot name) with the marker appended, shortened if needed so the
    // whole label stays within Core's label limit. Printable ASCII in, printable ASCII out.
    internal static string ScenarioOneReplicaSaveLabel(string label)
    {
        if (label.EndsWith(ScenarioOneReplicaSaveMarker, StringComparison.Ordinal)) return label;
        int room = SitkaP1.Core.Phase1.Phase1SaveFormat.MaxLabelLength - ScenarioOneReplicaSaveMarker.Length;
        string head = label.Length > room ? label[..room].TrimEnd() : label;
        return head + ScenarioOneReplicaSaveMarker;
    }

    // The save label of any other woodland: a trailing replica marker is removed (repeatedly), falling back to the slot name
    // if nothing is left, so only a real replica's save can carry it (Repair 1, REV-04; defensive, the page sends no label).
    internal static string WithoutScenarioOneReplicaSaveMarker(string label, string slot)
    {
        string head = label;
        while (head.EndsWith(ScenarioOneReplicaSaveMarker, StringComparison.Ordinal))
            head = head[..^ScenarioOneReplicaSaveMarker.Length].TrimEnd();
        return head.Length > 0 ? head : slot;
    }

    // A loaded save is a replica again only when its label carries the marker AND Core still says its stand is the
    // Scenario 1 starter recipe with Money off; anything else keeps the badge Core restored.
    internal static MultiSessionState WithScenarioOneReplicaBadgeIfSaved(MultiSessionState restored, string? savedLabel)
    {
        if (savedLabel is null || !savedLabel.EndsWith(ScenarioOneReplicaSaveMarker, StringComparison.Ordinal)) return restored;
        if (restored.Recipe is not { } recipe || !Year0RackClearance.AppliesTo(recipe)) return restored;
        if (restored.Session.SelectedModels.IsEconomyEnabled || IsScenarioOneReplicaState(restored)) return restored;
        return restored with { Badge = ScenarioOneReplicaBadgePrefix + " · " + restored.Badge };
    }
    private static readonly MultiDemo1Input ScenarioOneReplicaValues = new(40, 40, 2, 0, 0, false, Year0RackClearance.StarterSeed);

    private static ForestMakerRecipe ScenarioOneReplicaRecipe()
    {
        var recipe = BuildRecipeFromInput(new MultiWoodlandRecipeInput(null, null, null, 40, 40, 2, 25, 1_800,
            Year0RackClearance.StarterSeed, "PureSitka", 0, 0), forceCustomPresetNull: true);
        // Core decides what the Scenario 1 starter is; refuse rather than build a look-alike if the two ever disagree.
        if (!Year0RackClearance.AppliesTo(recipe))
            throw new P1Refusal("ScenarioOneReplicaUnavailable", "the Scenario 1 starter stand could not be rebuilt");
        return recipe;
    }

    private static MultiSessionState BuildScenarioOneReplica()
    {
        var built = MultiSessionHost.BuildForestMaker(ScenarioOneReplicaRecipe(), economyEnabled: false);
        return built with { Badge = ScenarioOneReplicaBadgePrefix + " · " + built.Badge };
    }

    // The builder card and its preview: Core's own stand (a real session built and read once, never published), so the
    // living-tree count, the racks and the cleared extraction rack are exactly what Create will give.
    private static readonly Lazy<MultiDemo1PreviewDto> ScenarioOneReplicaPreviewCache = new(BuildScenarioOneReplicaPreview);

    private static MultiDemo1PreviewDto BuildScenarioOneReplicaPreview()
    {
        var session = BuildScenarioOneReplica().Session;
        var view = session.ReadView();
        var recipe = session.GenesisRecipe!.Recipe;
        var racks = view.Areas.Select((area, i) => new MultiDemo1RackDto(i, area.AreaId, area.Label, area.Polygon,
            area.Trees.Count(t => t.IsLiving))).ToArray();
        int living = racks.Sum(r => r.TotalStems);
        double areaHa = view.Areas.Sum(a => (double)a.AreaHa);
        return new MultiDemo1PreviewDto(recipe.WidthM, recipe.LengthM, recipe.LaneCount, Math.Round(areaHa, 4), living, living, 0, 0,
            ForestMakerBounds.MaxLivingStems, NearCap: false, OverCap: false, recipe.StartAgeYears, Array.AsReadOnly(racks),
            SurroundAnchors: null, SurroundNote: null, CapMessage: null, MaxRackCount: null,
            ExtractionCorridors: StarterCorridorReadout(recipe), ScenarioOneReplica: true);
    }

    // The starter's one cleared extraction rack in the same read-out shape as Demo 1 corridors (Core's Year-0 layout record,
    // passed through unchanged), so the builder plan can draw it.
    private static IReadOnlyList<MultiAreaExtractionCorridor>? StarterCorridorReadout(ForestMakerRecipe recipe)
    {
        if (Year0RackClearance.LayoutFor(recipe) is not { } layout) return null;
        return Array.AsReadOnly(layout.Records.Select((record, i) =>
        {
            var line = record.Geometry.Centreline;
            double centreX = line[0].X, half = record.Geometry.HalfWidthM;
            return new MultiAreaExtractionCorridor(i, record.Id, "MA-" + (char)('A' + i), "MA-" + (char)('A' + i + 1), centreX,
                centreX - half, centreX + half, Math.Min(line[0].Z, line[^1].Z), Math.Max(line[0].Z, line[^1].Z), record.Geometry.WidthM);
        }).ToArray());
    }

    private static MultiDemo1ReplicaDto ScenarioOneReplicaCard()
    {
        var p = ScenarioOneReplicaPreviewCache.Value;
        return new MultiDemo1ReplicaDto(ScenarioOneReplicaChoice, ScenarioOneReplicaBadgePrefix,
            "The exact Scenario 1 starter stand: pure Sitka spruce with a central cleared extraction rack. Free play, no tutorial.",
            ScenarioOneReplicaValues, p.LivingTrees, p.AreaHa);
    }

    private static ForestMakerRecipe BuildDemo1Recipe(MultiDemo1Input input)
    {
        ArgumentNullException.ThrowIfNull(input);
        var recipe = Demo1RectangularWoodland.CreateRecipe(
            input.WidthM ?? throw new P1Refusal("Demo1BuilderIncomplete", "choose a width"),
            input.LengthM ?? throw new P1Refusal("Demo1BuilderIncomplete", "choose a length"),
            input.RackCount ?? throw new P1Refusal("Demo1BuilderIncomplete", "choose a rack count"),
            input.OakPercent ?? 0,
            input.BeechPercent ?? 0,
            input.MatureEdge ?? false,
            input.Seed ?? throw new P1Refusal("Demo1BuilderIncomplete", "choose a seed"));
        // Ground shape (display only; Flat or absent keeps the recipe exactly as before).
        var terrain = WoodlandTerrainChoice.ForNewWoodland(input.Terrain, recipe.Seed);
        return terrain is null ? recipe : recipe with { Terrain = terrain };
    }

    private static MultiDemo1OptionsDto Demo1Options() => new(
        ForestMakerBounds.MinSideM,
        ForestMakerBounds.MaxSideM,
        ForestMakerBounds.MinLanes,
        ForestMakerBounds.MaxLanes,
        Demo1RectangularWoodland.StartAgeYears,
        ForestMakerBounds.MaxLivingStems,
        Demo1NearCapFromTrees,
        ForestMakerBounds.MinSeed,
        ForestMakerBounds.MaxSeed,
        new[]
        {
            new MultiDemo1SpeciesDto("sitka-spruce", "Sitka spruce"),
            new MultiDemo1SpeciesDto("sessile-oak", "Sessile oak"),
            new MultiDemo1SpeciesDto("beech", "European beech"),
        },
        Demo1Presets,
        Demo1Presets[0].PresetId,
        Year0RackClearance.Demo1MinManagementRackWidthM,
        Demo1RackLimits(),
        ScenarioOneReplicaCard(),
        TerrainOptions());

    // Core's rack cap for every whole-metre width the builder offers (Year0RackClearance.MaxValidRacks), so the page can cap its
    // Racks slider the moment the width changes without computing the 14 m rule itself.
    private static IReadOnlyList<MultiDemo1RackLimitDto> Demo1RackLimits() =>
        Array.AsReadOnly(Enumerable.Range(ForestMakerBounds.MinSideM, ForestMakerBounds.MaxSideM - ForestMakerBounds.MinSideM + 1)
            .Select(width => new MultiDemo1RackLimitDto(width, Year0RackClearance.MaxValidRacks(width))).ToArray());

    // Core's rack cap for the width the player asked for, or null when that width is missing or outside Core's bounds.
    private static int? Demo1MaxRackCountFor(MultiDemo1Input input) =>
        input.WidthM is int width && width >= ForestMakerBounds.MinSideM && width <= ForestMakerBounds.MaxSideM
            ? Year0RackClearance.MaxValidRacks(width) : null;

    // POST api/multi/woodland/preview with { demo1: {...} }. A recipe above the living-tree cap is still described (its
    // Core stem count and area) so the page can say why Create is disabled; every other refusal is returned as-is.
    private static MultiDemo1PreviewDto BuildDemo1Preview(MultiDemo1Input input)
    {
        int livingCap = ForestMakerBounds.MaxLivingStems;
        ForestMakerRecipe recipe;
        try
        {
            recipe = BuildDemo1Recipe(input);
        }
        catch (P1Refusal refusal) when (refusal.Code == "ForestMakerStemCapExceeded")
        {
            // Same Core recipe without the final validation, used only to read Core's own stem count for the message. It carries
            // the same flags as Demo1RectangularWoodland.CreateRecipe (including the extraction-rack corridors), so its anchors and
            // corridors match what Create would build. CreateRecipe has already passed the bounds and 14 m rack checks here.
            var overCap = Demo1RectangularWoodland.Unvalidated(input.WidthM!.Value, input.LengthM!.Value, input.RackCount!.Value,
                input.OakPercent ?? 0, input.BeechPercent ?? 0, input.MatureEdge ?? false, input.Seed!.Value);
            return new MultiDemo1PreviewDto(overCap.WidthM, overCap.LengthM, overCap.LaneCount,
                overCap.WidthMm * (double)overCap.LengthMm / 10_000_000_000.0, overCap.TotalStems(), 0, 0, 0,
                livingCap, NearCap: true, OverCap: true, Demo1RectangularWoodland.StartAgeYears,
                Array.Empty<MultiDemo1RackDto>(), SurroundAnchorsFor(overCap, out string? overCapNote), overCapNote,
                refusal.Message, Demo1MaxRackCountFor(input));
        }

        ForestMakerResult generated = ForestMakerGenerator.Generate(recipe);
        var racks = new MultiDemo1RackDto[generated.Experiment.Areas.Count];
        for (int i = 0; i < racks.Length; i++)
        {
            MultiAreaDefinition area = generated.Experiment.Areas[i];
            ForestMakerLaneSummary lane = generated.Lanes[i];
            racks[i] = new MultiDemo1RackDto(i, area.AreaId, area.Label,
                Array.AsReadOnly(area.PolygonMm.Select(point => new MultiAreaVertex(point.XMm / 1000.0, point.YMm / 1000.0)).ToArray()),
                lane.TotalStems);
        }

        int total = generated.TotalStems;
        return new MultiDemo1PreviewDto(recipe.WidthM, recipe.LengthM, recipe.LaneCount, generated.TotalAreaHa, total,
            generated.Lanes.Sum(l => l.SitkaCount), generated.Lanes.Sum(l => l.OakCount), generated.Lanes.Sum(l => l.BeechCount),
            livingCap, NearCap: total >= Demo1NearCapFromTrees, OverCap: total > livingCap, recipe.StartAgeYears,
            Array.AsReadOnly(racks), SurroundAnchorsFor(recipe, out string? note), note, null, Demo1MaxRackCountFor(input));
    }

    // Gateway widths offered to Core, widest first: Core's default 4 m, then narrower openings tried only when Core refuses the
    // default because the gateway rack is narrower than 4 m (for example 30 m split into 8 racks). Core validates every value;
    // this layer measures nothing and picks the first width Core accepts.
    private static readonly double[] Demo1GatewayWidthLadderMetres =
        { RectangularSurroundAnchors.DefaultGatewayWidthMetres, 3.5, 3.0, 2.5, 2.0 };

    // Read-only projection of Core's RectangularSurroundAnchors for a Demo 1 or cleared custom rectangle (null for every other
    // woodland, which keeps its existing surround). When a narrower gateway was needed, the note says so in player words;
    // when Core refuses every width, the anchors are omitted and the note says the plan has no gateway.
    // CreateForRecipe puts the gateway on Core's chosen extraction corridor when the recipe clears racks, so the
    // entrance and its track line up with a cleared rack instead of a planted rack centre. The anchors also carry Core's own
    // extraction corridor read-out (ExtractionCorridorReadouts.For, the same values as stage4.extractionCorridors) so the 2.5D
    // view can draw the cleared racks without computing any rack geometry.
    private static MultiSurroundAnchorsDto? SurroundAnchorsFor(ForestMakerRecipe recipe, out string? note)
    {
        note = null;
        if (!recipe.RectangularBoundaryCellOwnership && !recipe.ClearExtractionRackCorridors) return null;
        RectangularSurroundAnchors? anchors = null;
        foreach (double gatewayWidth in Demo1GatewayWidthLadderMetres)
        {
            try
            {
                anchors = RectangularSurroundAnchors.CreateForRecipe(recipe,
                    RectangularSurroundAnchors.DefaultSetbackMetres, gatewayWidth);
                break;
            }
            catch (P1Refusal refusal) when (refusal.Code == "RectangularSurroundGatewayWidthOutOfRange")
            {
                // Racks narrower than this gateway: try the next, narrower one.
            }
        }

        if (anchors is null)
        {
            note = "These racks are too narrow for a field gateway, so the plan shows the hedgerow without one.";
            return null;
        }

        if (anchors.MainEntrance.WidthMetres < RectangularSurroundAnchors.DefaultGatewayWidthMetres)
            note = string.Create(System.Globalization.CultureInfo.InvariantCulture,
                $"The racks are narrower than the usual 4 m gateway, so the gateway is {anchors.MainEntrance.WidthMetres:0.#} m wide.");

        static MultiSurroundPointDto P(RectangularSurroundPoint p) => new(p.X, p.Y);
        RectangularEntrance entrance = anchors.MainEntrance;
        return new MultiSurroundAnchorsDto(
            "engine:RectangularSurroundAnchors",
            anchors.WidthMetres,
            anchors.LengthMetres,
            anchors.RackCount,
            anchors.SetbackMetres,
            Array.AsReadOnly(anchors.OuterBoundary.Select(P).ToArray()),
            Array.AsReadOnly(anchors.HedgerowSetbackOutline.Select(P).ToArray()),
            new MultiSurroundGatewayDto(entrance.RackIndex, P(entrance.Centre), entrance.WidthMetres, entrance.DepthMetres,
                entrance.OutwardDirection, P(entrance.OutwardUnitNormal), entrance.CorridorIndex),
            Array.AsReadOnly(anchors.RackEndAlignmentPoints
                .Select(r => new MultiSurroundRackEndsDto(r.RackIndex,
                    r.South is { } south ? P(south) : null, r.North is { } north ? P(north) : null,
                    r.West is { } west ? P(west) : null, r.East is { } east ? P(east) : null)).ToArray()),
            ExtractionCorridorsFor(recipe));
    }

    // Core's extraction corridor read-out for the recipe, passed through unchanged (null when the recipe clears no corridors).
    // A layout Core refuses (racks too narrow for corridors) has no corridors to draw; the preview already reports that refusal.
    private static IReadOnlyList<MultiAreaExtractionCorridor>? ExtractionCorridorsFor(ForestMakerRecipe recipe)
    {
        try
        {
            return ExtractionCorridorReadouts.For(recipe);
        }
        catch (P1Refusal refusal) when (refusal.Code == "ForestMakerRackCorridorsTooNarrow")
        {
            return null;
        }
    }

    private static MultiSurroundAnchorsDto? SurroundAnchorsFor(ForestMakerRecipe recipe) => SurroundAnchorsFor(recipe, out _);

    private sealed record MultiDemo1Input(
        int? WidthM,
        int? LengthM,
        int? RackCount,
        int? OakPercent,
        int? BeechPercent,
        bool? MatureEdge,
        int? Seed,
        // Ground shape preset (TerrainPreset name); absent or "Flat" means flat ground. Never written when null, so the
        // presets' values read exactly as before.
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Terrain = null);

    private sealed record MultiDemo1PresetDto(string PresetId, string Title, string Description, MultiDemo1Input Values);

    private sealed record MultiDemo1SpeciesDto(string SpeciesId, string Label);

    private sealed record MultiDemo1OptionsDto(
        int MinSideM,
        int MaxSideM,
        int MinRackCount,
        int MaxRackCount,
        int StartAgeYears,
        int LivingTreeCap,
        int NearCapFromTrees,
        int MinSeed,
        int MaxSeed,
        IReadOnlyList<MultiDemo1SpeciesDto> Species,
        IReadOnlyList<MultiDemo1PresetDto> Presets,
        string DefaultPresetId,
        // Core's 14 m minimum management rack and its rack cap per whole-metre width (Year0RackClearance.MaxValidRacks).
        double MinManagementRackWidthM,
        IReadOnlyList<MultiDemo1RackLimitDto> RackLimits,
        // The Scenario 1 Replica card (shown with the presets; kept out of Presets so the three builder presets are unchanged).
        MultiDemo1ReplicaDto? ScenarioOneReplica = null,
        // Ground shape choices (plain-English names, Flat ground first and default) and the display-only note.
        MultiTerrainOptionsDto? Terrain = null);

    private sealed record MultiDemo1ReplicaDto(string PresetId, string Title, string Description, MultiDemo1Input Values,
        int LivingTrees, double AreaHa);

    private sealed record MultiDemo1RackLimitDto(int WidthM, int MaxRackCount);

    private sealed record MultiDemo1RackDto(int RackIndex, string AreaId, string Label, IReadOnlyList<MultiAreaVertex> Polygon,
        int TotalStems);

    private sealed record MultiDemo1PreviewDto(
        int WidthM,
        int LengthM,
        int RackCount,
        double AreaHa,
        int LivingTrees,
        int SitkaTrees,
        int OakTrees,
        int BeechTrees,
        int LivingTreeCap,
        bool NearCap,
        bool OverCap,
        int StartAgeYears,
        IReadOnlyList<MultiDemo1RackDto> Racks,
        MultiSurroundAnchorsDto? SurroundAnchors,
        string? SurroundNote,
        string? CapMessage,
        // Core's rack cap for this width (Year0RackClearance.MaxValidRacks).
        int? MaxRackCount = null,
        // Scenario 1 Replica only: the starter's cleared extraction rack (Demo 1 previews carry theirs in SurroundAnchors).
        [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<MultiAreaExtractionCorridor>? ExtractionCorridors = null,
        [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingDefault)] bool ScenarioOneReplica = false);

    private sealed record MultiSurroundPointDto(double X, double Y);

    // CorridorIndex: the extraction corridor the gateway opens onto (zero-based, in rack order); omitted when it opens onto a rack.
    private sealed record MultiSurroundGatewayDto(int RackIndex, MultiSurroundPointDto Centre, double WidthM, double DepthM,
        string OutwardDirection, MultiSurroundPointDto OutwardUnitNormal,
        [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] int? CorridorIndex = null);

    private sealed record MultiSurroundRackEndsDto(int RackIndex,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiSurroundPointDto? South,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiSurroundPointDto? North,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiSurroundPointDto? West,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiSurroundPointDto? East);

    private sealed record MultiSurroundAnchorsDto(
        string Source,
        double WidthM,
        double LengthM,
        int RackCount,
        double SetbackM,
        IReadOnlyList<MultiSurroundPointDto> OuterBoundary,
        IReadOnlyList<MultiSurroundPointDto> HedgerowSetbackOutline,
        MultiSurroundGatewayDto Gateway,
        IReadOnlyList<MultiSurroundRackEndsDto> RackEnds,
        // Core's extraction corridors (ExtractionCorridorReadouts.For); omitted for a recipe without corridors.
        [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<MultiAreaExtractionCorridor>? ExtractionCorridors = null);
}
