using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Http;
using SitkaP1.Core;

namespace SitkaP1.Ui;

internal sealed partial class PlayerApi
{
    // GET api/multi/woodland/options — returns Core-authoritative built-in stands, presets, display-only bounds,
    // and current active session state so the New Woodland dialog invents zero forestry constants or bounds (D-020).
    private Task ReadMultiWoodlandOptionsAsync(HttpContext context)
    {
        if (context.Request.Query.Count > 0)
            return WriteErrorAsync(context, StatusCodes.Status400BadRequest, "BadRequest",
                "woodland options does not accept query parameters; nothing changed");

        MultiWoodlandCurrentDto currentDto;
        lock (multiHost.SyncLock)
        {
            var active = multiHost.Current;
            var view = active.Adapter.Read();
            currentDto = new MultiWoodlandCurrentDto(
                active.ExperimentKey,
                view.Experiment.ExperimentId,
                active.Badge,
                view.Areas.Count,
                active.Recipe is not null,
                active.Session.SelectedModels.IsEconomyEnabled,
                active.HasUnsavedProgress,
                active.Recipe is null ? null : ProjectRecipeDto(active.Recipe));
        }

        var builtIns = new[]
        {
            new MultiWoodlandBuiltInDto(MultiAreaDemoExperiments.Ma1Key, "MA-1 (2-area pure Sitka)", MultiAreaDemoExperiments.Ma1Badge),
            new MultiWoodlandBuiltInDto(MultiAreaDemoExperiments.Ma1MixedKey, "MA-1 Mixed (2-area Sitka + Oak/Beech)", MultiAreaDemoExperiments.Ma1MixedBadge),
        };

        var presets = ForestMakerPresets.All.Select(preset =>
        {
            var generated = ForestMakerGenerator.Generate(preset);
            string title = preset.PresetId switch
            {
                ForestMakerPresets.PrimaryPresetId => "0.64 ha Sitka + edge broadleaves (5 lanes)",
                ForestMakerPresets.ScotsPineTwoZonePresetId => ForestMakerPresets.ScotsPineTwoZoneTitle,
                ForestMakerPresets.WetValleyBirchAlderPresetId => ForestMakerPresets.WetValleyBirchAlderTitle,
                _ => "0.64 ha pure Sitka control (5 lanes)",
            };
            return new MultiWoodlandPresetDto(
                preset.PresetId!,
                title,
                generated.Experiment.BadgeOverride ?? ForestMakerPresets.BadgeFor(preset, generated.TotalAreaHa),
                generated.Experiment.ExperimentId,
                generated.TotalStems,
                generated.TotalAreaHa,
                ComputeGroundCellCount(preset),
                ProjectRecipeDto(preset),
                SiteFixed: generated.IsTwoZone || generated.IsWetValley,
                SiteLabel: generated.IsTwoZone ? SiteMoistureLabels.TwoZoneLabel
                    : generated.IsWetValley ? SiteMoistureLabels.WetValleyTwoZoneLabel : null);
        }).ToArray();

        // Site moisture choices (Core labels and the bog caution; the dialog renders them and computes nothing).
        var siteMoistureOptions = SitkaP1.Core.SpeciesWave2.SpeciesMoistureTable.MoistureClasses.Select(moisture =>
        {
            var setting = SiteMoistureSetting.Whole(moisture);
            bool caution = SiteMoistureLabels.HabitatCaution(setting);
            return new MultiWoodlandSiteMoistureOptionDto(SiteMoistureSetting.ClassWire(moisture), SiteMoistureLabels.ClassLabel(moisture),
                moisture == SitkaP1.Core.SpeciesWave2.SiteMoistureClass.NeutralLegacy, caution,
                caution ? SiteMoistureLabels.HabitatCautionText : null);
        }).ToArray();

        var bounds = new MultiWoodlandBoundsDto(
            ForestMakerBounds.GeneratorId,
            ForestMakerBounds.GeneratorVersion,
            ForestMakerBounds.MinSideM,
            ForestMakerBounds.MaxSideM,
            ForestMakerBounds.MinSideM,
            ForestMakerBounds.MaxSideM,
            ForestMakerBounds.MinLanes,
            ForestMakerBounds.MaxLanes,
            ForestMakerBounds.MinAgeYears,
            ForestMakerBounds.MaxAgeYears,
            ForestMakerBounds.MinStemsPerHa,
            ForestMakerBounds.MaxStemsPerHa,
            ForestMakerBounds.MaxLivingStems,
            new[]
            {
                new MultiWoodlandSpeciesMixOptionDto("SitkaPlusEdgeBroadleaves", "Sitka + edge broadleaves"),
                new MultiWoodlandSpeciesMixOptionDto("PureSitka", "Pure Sitka"),
                new MultiWoodlandSpeciesMixOptionDto("CustomSplit", "Custom species split"),
                new MultiWoodlandSpeciesMixOptionDto("ScotsPineSitkaTwoZone", "Scots pine + Sitka (Dry Ridge & Moist Slope)"),
                new MultiWoodlandSpeciesMixOptionDto("WetValleyBirchAlder", "Downy birch + Common alder (Wet Valley & Slope)"),
            });

        return WriteJsonAsync(context, StatusCodes.Status200OK, new MultiWoodlandOptionsPayload(
            builtIns,
            presets,
            bounds,
            ForestMakerBounds.Disclosure,
            currentDto,
            siteMoistureOptions,
            SiteMoistureLabels.Evidence,
            CustomBuilderOptions(),
            Demo1Options()));
    }

    // POST api/multi/woodland/preview — pure read-only Core validation & generation preview. Zero JS math, zero state mutation.
    private async Task PreviewMultiWoodlandAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiWoodlandPreviewRequest>(context, MultiWoodlandPreviewMembers);
        if (request is null) return;
        try
        {
            // Scenario 1 Replica card in the Demo 1 builder: Core's own starter stand, read once (nothing is published).
            if (request.ScenarioOneReplica == true)
            {
                await WriteJsonAsync(context, StatusCodes.Status200OK,
                    new MultiWoodlandPreviewPayload(true, null, null, Demo1: ScenarioOneReplicaPreviewCache.Value));
                return;
            }

            if (request.Demo1 is not null)
            {
                await WriteJsonAsync(context, StatusCodes.Status200OK,
                    new MultiWoodlandPreviewPayload(true, null, null, Demo1: BuildDemo1Preview(request.Demo1)));
                return;
            }

            if (request.Builder is not null)
            {
                var builderRecipe = BuildRecipeFromBuilder(request.Builder);
                await WriteJsonAsync(context, StatusCodes.Status200OK,
                    new MultiWoodlandPreviewPayload(true, null, null, BuildCustomPreview(builderRecipe)));
                return;
            }

            if (request.Recipe is null)
                throw new P1Refusal("ForestMakerRecipeRequired", "a preview needs a preset recipe or a custom builder recipe");

            var recipe = BuildRecipeFromInput(request.Recipe, forceCustomPresetNull: false);
            var generated = ForestMakerGenerator.Generate(recipe);
            var lanes = generated.Lanes.Select(l => new MultiWoodlandPreviewLaneDto(
                l.AreaId, l.Label, l.AreaHa, l.TotalStems, l.SitkaCount, l.OakCount, l.BeechCount, l.ScotsPineCount, l.BirchCount,
                l.AlderCount)).ToArray();
            var preview = new MultiWoodlandPreviewDto(
                generated.Experiment.ExperimentId,
                generated.RecipeHash,
                generated.ContentHash,
                generated.Experiment.BadgeOverride ?? ForestMakerPresets.BadgeFor(generated.Recipe, generated.TotalAreaHa),
                generated.TotalStems,
                generated.TotalAreaHa,
                ComputeGroundCellCount(generated.Recipe),
                generated.Recipe.WidthM,
                generated.Recipe.LengthM,
                generated.Recipe.LaneCount,
                ForestMakerRecipe.SpeciesMixWire(generated.Recipe.SpeciesMix),
                lanes,
                ForestMakerBounds.Disclosure,
                ForestMakerBounds.GeneratorNote,
                ProjectRecipeDto(generated.Recipe),
                generated.IsTwoZone ? SiteMoistureLabels.TwoZoneLabel
                    : generated.IsWetValley ? SiteMoistureLabels.WetValleyTwoZoneLabel : null,
                generated.Lanes.Sum(l => l.ScotsPineCount),
                generated.Lanes.Sum(l => l.BirchCount),
                generated.Lanes.Sum(l => l.AlderCount));
            await WriteJsonAsync(context, StatusCodes.Status200OK, new MultiWoodlandPreviewPayload(true, preview, null));
        }
        catch (P1Refusal refusal)
        {
            await WriteJsonAsync(context, StatusCodes.Status409Conflict,
                new MultiWoodlandPreviewPayload(false, null, new Notice(refusal.Code, refusal.Message)));
        }
    }

    // POST api/multi/woodland/new — fenced, unsaved-progress-guarded atomic host replacement.
    // On any refusal (stale fence, unconfirmed unsaved work, invalid custom recipe), old session stays untouched.
    private async Task NewMultiWoodlandAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiWoodlandNewRequest>(context, MultiWoodlandNewMembers);
        if (request is null) return;

        Notice? refusal = null;
        MultiAreaCompositeUiSnapshot outSnap;
        MultiSessionState activeState;
        int totalRecordedYears;
        MultiReviewPreviewDto? reviewPreview;
        bool economyEnabled;
        MultiEconomySnapshotDto? economy;
        bool hasUnsavedProgress;
        string experimentBadge;
        MultiWoodlandRecipeDto? activeRecipe;
        int genesisStems;

        try
        {
            multiHost.AtomicReplace(request.Fence!, request.ConfirmDiscardUnsaved, _ =>
            {
                string choice = (request.Choice ?? "").Trim();
                // Whole-woodland site moisture (Part 2): absent or NeutralLegacy keeps every woodland exactly as before;
                // built-in MA-1 stands (Save v2) take no moisture class.
                SiteMoistureSetting? site = string.IsNullOrWhiteSpace(request.SiteMoisture)
                    ? null
                    : SiteMoistureSetting.Whole(SiteMoistureSetting.ParseClass(request.SiteMoisture.Trim()));
                if (site is { IsNeutral: false } && choice is "ma-1" or "ma-1-mixed")
                    throw new P1Refusal("ScotsPineRequiresForestMaker", "site moisture classes need a Forest Maker woodland (Save v3)");
                var natural = new JayWindstormsOptions(request.JayAcornDispersal, request.NearbyOakWoodland,
                    request.NearbyOakWoodlandEdge ?? SitkaP1.Core.NaturalProcesses.OuterEdge.West,
                    request.StormModel).RequireValid();
                if (natural != JayWindstormsOptions.Off && choice is "ma-1" or "ma-1-mixed")
                    throw new P1Refusal("ForestMakerRequired", "Jay dispersal and windstorms need a Forest Maker woodland (Save v3).");
                // Standing deadwood & gradual decay (opt-in, Off by default): only a Forest Maker woodland can record it.
                var deadwood = request.StandingDeadwood
                    ? SitkaP1.Core.NaturalProcesses.Deadwood.DeadwoodModelVersion.SnagDecayV1
                    : SitkaP1.Core.NaturalProcesses.Deadwood.DeadwoodModelVersion.Disabled;
                if (request.StandingDeadwood && choice is "ma-1" or "ma-1-mixed")
                    throw new P1Refusal("DeadwoodRequiresForestMaker",
                        "Standing deadwood and gradual decay need a Forest Maker woodland (Save v3).");
                ForestMakerRecipe WithNaturalOptions(ForestMakerRecipe recipe) =>
                    natural == JayWindstormsOptions.Off ? recipe : recipe with { JayWindstorms = natural };
                // Demo 1 Woodland Builder: pure forestry, so Money, site moisture and the natural-process options stay off.
                if (choice is "demo1" or ScenarioOneReplicaChoice && (request.EconomyEnabled || site is { IsNeutral: false } || natural != JayWindstormsOptions.Off
                    || request.StandingDeadwood))
                    throw new P1Refusal("Demo1BuilderScope",
                        "the Demo 1 Woodland Builder creates pure-forestry woodlands: Money, soil moisture, jays, storms and deadwood stay off");
                // Scenario 2 — Working Mixed Forest (Starting Menu): the engine preset with the scenario's own settings
                // (Money on, standing deadwood and decay, jays, storm-free, its fixed site). The page sends no options for it.
                // Naming the hillside version (presetId working-mixed-forest-v2) also allows one choice: storms on or off.
                bool hillside = string.Equals(request.PresetId, WorkingMixedForestHillsidePreset.PresetId, StringComparison.Ordinal);
                var allowedOptions = hillside ? JayWindstormsOptions.Off with { StormModel = natural.StormModel } : JayWindstormsOptions.Off;
                if (choice == ScenarioTwoChoice && (request.EconomyEnabled || site is not null || natural != allowedOptions
                    || request.StandingDeadwood))
                    throw new P1Refusal("ScenarioTwoFixedSettings", hillside
                        ? "Scenario 2 starts with its own settings; storms are the only choice"
                        : "Scenario 2 starts with its own settings; send no woodland options");
                var candidate = choice switch
                {
                    ScenarioTwoChoice => MultiSessionHost.BuildForestMaker(
                        hillside ? WorkingMixedForestHillsidePreset.RecipeWithFeatureSwitches(natural.StormModel) : WorkingMixedForestPreset.RecipeWithFeatureSwitches,
                        economyEnabled: true, deadwoodModel: SitkaP1.Core.NaturalProcesses.Deadwood.DeadwoodModelVersion.SnagDecayV1),
                    "demo1" => MultiSessionHost.BuildForestMaker(
                        BuildDemo1Recipe(request.Demo1 ?? throw new P1Refusal("Demo1BuilderIncomplete",
                            "the Demo 1 Woodland Builder needs its rectangle, racks, mix and seed")),
                        economyEnabled: false),
                    // Scenario 1 Replica: the tutorial's own starter recipe and creation path, in free play.
                    ScenarioOneReplicaChoice => BuildScenarioOneReplica(),
                    "ma-1" => MultiSessionHost.BuildBuiltIn(MultiAreaDemoExperiments.Ma1Key, request.EconomyEnabled),
                    "ma-1-mixed" => MultiSessionHost.BuildBuiltIn(MultiAreaDemoExperiments.Ma1MixedKey, request.EconomyEnabled),
                    "preset" => MultiSessionHost.BuildForestMaker(
                        WithNaturalOptions(ForestMakerPresets.ByPresetId(request.PresetId ?? "")),
                        request.EconomyEnabled, site, deadwood),
                    "custom" => MultiSessionHost.BuildForestMaker(
                        WithNaturalOptions(request.Builder is not null
                            ? BuildRecipeFromBuilder(request.Builder)
                            : BuildRecipeFromInput(request.Recipe ?? throw new P1Refusal("ForestMakerRecipeRequired",
                                "custom woodland requires a recipe or builder values"), forceCustomPresetNull: true)),
                        request.EconomyEnabled, site, deadwood),
                    _ => throw new P1Refusal("WoodlandChoiceInvalid", "unsupported woodland choice: " + choice),
                };
                // The candidate is complete and AtomicReplace swaps it in next, still under the host lock: a new woodland
                // always ends any survey inspection, so no inspection state outlives the woodland it was opened over.
                ClearInspectionLocked();
                return candidate;
            });
        }
        catch (P1Refusal r)
        {
            refusal = new Notice(r.Code, r.Message);
        }

        lock (multiHost.SyncLock)
        {
            activeState = multiHost.Current;
            if (refusal is not null) activeState.InvalidateAssessmentCache();
            outSnap = activeState.Adapter.ReadCompositeUiSnapshot();
            totalRecordedYears = activeState.Session.ReadHistoryIndex(pageSize: 1).TotalRecordedYears;
            reviewPreview = TryPreviewForView(activeState, outSnap.View);
            economyEnabled = activeState.Session.SelectedModels.IsEconomyEnabled;
            economy = TryBuildEconomySnapshot(activeState.Session, outSnap.View);
            hasUnsavedProgress = activeState.HasUnsavedProgress;
            experimentBadge = activeState.Badge;
            activeRecipe = activeState.Recipe is null ? null : ProjectRecipeDto(activeState.Recipe);
            genesisStems = activeState.Session.GenesisStemCount;
        }

        var budget = ActiveStandBudget(outSnap.View.Areas.Count, genesisStems);
        var bounded = SerializeBoundedMultiView(outSnap, totalRecordedYears, reviewPreview, out byte[] rawViewBytes,
            economyEnabled, economy, budget, hasUnsavedProgress, activeRecipe,
            envelopeSerializer: frame => JsonSerializer.SerializeToUtf8Bytes(new MultiWoodlandNewPayload(
                frame.View, frame.Scenes, MultiLabels, frame.Stage4, frame.Ecology,
                refusal, frame.HistoryTruncated, totalRecordedYears, reviewPreview,
                frame.ProjectionCompacted, frame.Stage4Compacted, frame.PayloadBudgetExceeded,
                economyEnabled, economy, hasUnsavedProgress, experimentBadge, activeRecipe,
                frame.PruneLogTruncated), ResponseJson),
            sessionState: activeState);
        await WriteBoundedBytesAsync(context, StatusOf(refusal?.Code), rawViewBytes, budget, bounded.PayloadBudgetExceeded);
    }

    private static ForestMakerRecipe BuildRecipeFromInput(MultiWoodlandRecipeInput input, bool forceCustomPresetNull)
    {
        if (input.WidthM is not int widthM || input.LengthM is not int lengthM ||
            input.LaneCount is not int laneCount || input.StartAgeYears is not int startAgeYears ||
            input.StemsPerHa is not int stemsPerHa || input.Seed is not int seed ||
            string.IsNullOrWhiteSpace(input.SpeciesMix))
        {
            throw new P1Refusal("ForestMakerRecipeIncomplete",
                "recipe requires integer widthM, lengthM, laneCount, startAgeYears, stemsPerHa, seed and speciesMix");
        }
        string generatorId = string.IsNullOrWhiteSpace(input.GeneratorId) ? ForestMakerBounds.GeneratorId : input.GeneratorId;
        int generatorVersion = input.GeneratorVersion ?? ForestMakerBounds.GeneratorVersion;
        string? presetId = forceCustomPresetNull ? null : (string.IsNullOrWhiteSpace(input.PresetId) ? null : input.PresetId);
        var mix = ForestMakerRecipe.ParseSpeciesMix(input.SpeciesMix);
        int oakPct = input.OakPercent ?? 0;
        int beechPct = input.BeechPercent ?? 0;
        var recipe = new ForestMakerRecipe(generatorId, generatorVersion, presetId, widthM, lengthM, laneCount,
            startAgeYears, stemsPerHa, seed, mix, oakPct, beechPct);
        if (input.StartingStandVersion is int version)
            recipe = recipe with { StartingStandVersion = version, ClearYear0RackCorridor = true };
        // The page's recipe has no field for cleared racks or this ground; both belong to the preset it names.
        if (ScenarioTwo.IsHillside(recipe))
            recipe = recipe with { ClearExtractionRackCorridors = true, Terrain = WoodlandTerrainChoice.ScenarioTwoGround };
        return ScenarioOneStand.ForFreshStart(recipe.RequireValid());
    }

    private static int ComputeGroundCellCount(ForestMakerRecipe recipe)
    {
        long cols = (recipe.WidthMm + 2_499L) / 2_500L;
        long rows = (recipe.LengthMm + 2_499L) / 2_500L;
        return checked((int)(cols * rows));
    }

    private static MultiWoodlandRecipeDto ProjectRecipeDto(ForestMakerRecipe r) => new(
        r.GeneratorId,
        r.GeneratorVersion,
        r.PresetId,
        r.WidthM,
        r.LengthM,
        r.LaneCount,
        r.StartAgeYears,
        r.StemsPerHa,
        r.Seed,
        ForestMakerRecipe.SpeciesMixWire(r.SpeciesMix),
        r.OakPercent,
        r.BeechPercent, r.JayWindstorms,
        r.RectangularBoundaryCellOwnership ? true : null,
        r.RectangularBoundaryCellOwnership ? r.IncludeMatureEdgeBroadleaves : null,
        SurroundAnchorsFor(r), r.StartingStandVersion, r.Terrain?.Wire);

    private sealed record MultiWoodlandRecipeInput(
        string? GeneratorId,
        int? GeneratorVersion,
        string? PresetId,
        int? WidthM,
        int? LengthM,
        int? LaneCount,
        int? StartAgeYears,
        int? StemsPerHa,
        int? Seed,
        string? SpeciesMix,
        int? OakPercent,
        int? BeechPercent, int? StartingStandVersion = null);

    private sealed record MultiWoodlandRecipeDto(
        string GeneratorId,
        int GeneratorVersion,
        string? PresetId,
        int WidthM,
        int LengthM,
        int LaneCount,
        int StartAgeYears,
        int StemsPerHa,
        int Seed,
        string SpeciesMix,
        int OakPercent,
        int BeechPercent,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] JayWindstormsOptions? JayWindstorms,
        // Demo 1 rectangular woodlands only (absent for every other recipe, so older payloads are unchanged).
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] bool? Demo1Rectangular = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] bool? MatureEdge = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiSurroundAnchorsDto? SurroundAnchors = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? StartingStandVersion = null,
        // A hilly woodland's terrain preset; absent for flat ground, so every flat recipe is unchanged.
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Terrain = null);

    private sealed record MultiWoodlandPreviewRequest(MultiWoodlandRecipeInput? Recipe, MultiCustomWoodlandInput? Builder,
        MultiDemo1Input? Demo1 = null, bool? ScenarioOneReplica = null);

    private sealed record MultiWoodlandNewRequest(
        MultiAreaFence? Fence,
        string? Choice,
        string? PresetId,
        MultiWoodlandRecipeInput? Recipe,
        MultiCustomWoodlandInput? Builder,
        bool EconomyEnabled,
        bool ConfirmDiscardUnsaved,
        string? SiteMoisture = null,
        bool JayAcornDispersal = false,
        bool NearbyOakWoodland = false,
        SitkaP1.Core.NaturalProcesses.OuterEdge? NearbyOakWoodlandEdge = null,
        SitkaP1.Core.NaturalProcesses.StormModelVersion StormModel = SitkaP1.Core.NaturalProcesses.StormModelVersion.StormFree,
        bool StandingDeadwood = false,
        MultiDemo1Input? Demo1 = null);

    private sealed record MultiWoodlandBuiltInDto(string Key, string Title, string Badge);

    private sealed record MultiWoodlandPresetDto(
        string PresetId,
        string Title,
        string Badge,
        string ExperimentId,
        int TotalStems,
        double TotalAreaHa,
        int CellCount,
        MultiWoodlandRecipeDto Recipe,
        bool SiteFixed = false,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? SiteLabel = null);

    private sealed record MultiWoodlandSpeciesMixOptionDto(string Value, string Label);

    private sealed record MultiWoodlandSiteMoistureOptionDto(string Value, string Label, bool IsDefault, bool HabitatCaution,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? CautionText);

    private sealed record MultiWoodlandBoundsDto(
        string GeneratorId,
        int GeneratorVersion,
        int MinWidthM,
        int MaxWidthM,
        int MinLengthM,
        int MaxLengthM,
        int MinLaneCount,
        int MaxLaneCount,
        int MinStartAgeYears,
        int MaxStartAgeYears,
        int MinStemsPerHa,
        int MaxStemsPerHa,
        int MaxLivingStems,
        IReadOnlyList<MultiWoodlandSpeciesMixOptionDto> SpeciesMixes);

    private sealed record MultiWoodlandCurrentDto(
        string ExperimentKey,
        string ExperimentId,
        string ExperimentBadge,
        int AreaCount,
        bool IsForestMaker,
        bool EconomyEnabled,
        bool HasUnsavedProgress,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiWoodlandRecipeDto? Recipe);

    private sealed record MultiWoodlandOptionsPayload(
        IReadOnlyList<MultiWoodlandBuiltInDto> BuiltIns,
        IReadOnlyList<MultiWoodlandPresetDto> Presets,
        MultiWoodlandBoundsDto Bounds,
        string Disclosure,
        MultiWoodlandCurrentDto Current,
        IReadOnlyList<MultiWoodlandSiteMoistureOptionDto> SiteMoistureOptions,
        string SiteMoistureEvidence,
        MultiCustomBuilderOptionsDto Builder,
        MultiDemo1OptionsDto Demo1);

    private sealed record MultiWoodlandPreviewLaneDto(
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

    private sealed record MultiWoodlandPreviewDto(
        string ExperimentId,
        string RecipeHash,
        string ContentHash,
        string Badge,
        int TotalStems,
        double TotalAreaHa,
        int CellCount,
        int WidthM,
        int LengthM,
        int LaneCount,
        string SpeciesMix,
        IReadOnlyList<MultiWoodlandPreviewLaneDto> Lanes,
        string Disclosure,
        string GeneratorNote,
        MultiWoodlandRecipeDto Recipe,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? SiteLabel = null,
        int ScotsPineStems = 0,
        int BirchStems = 0,
        int AlderStems = 0);

    private sealed record MultiWoodlandPreviewPayload(
        bool Valid,
        MultiWoodlandPreviewDto? Preview,
        Notice? Refusal,
        MultiCustomWoodlandPreviewDto? Custom = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiDemo1PreviewDto? Demo1 = null);

    private sealed record MultiWoodlandNewPayload(
        object View,
        object Scenes,
        IReadOnlyDictionary<string, string> Labels,
        object? Stage4,
        MultiAreaEcologyDto? Ecology,
        Notice? Refusal,
        bool HistoryTruncated = false,
        int TotalRecordedYears = 0,
        MultiReviewPreviewDto? ReviewPreview = null,
        bool ProjectionCompacted = false,
        bool Stage4Compacted = false,
        bool PayloadBudgetExceeded = false,
        bool EconomyEnabled = false,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiEconomySnapshotDto? Economy = null,
        bool HasUnsavedProgress = false,
        string? ExperimentBadge = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiWoodlandRecipeDto? Recipe = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool PruneLogTruncated = false);
}
