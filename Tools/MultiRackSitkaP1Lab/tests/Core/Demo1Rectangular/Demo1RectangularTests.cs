using System.Text;
using SitkaP1.Core;
using SitkaP1.Core.CustomWoodlandBuilder;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.NaturalProcesses.Senescence;
using SitkaP1.Core.Saves;
using SitkaP1.Core.SpeciesWave2;
using static SitkaP1.Demo1Rectangular.Tests.TestRunner;

namespace SitkaP1.Demo1Rectangular.Tests;

internal static class Demo1RectangularTests
{
    private const int Seed = 20261210;
    private const int OakPercent = 25;
    private const int BeechPercent = 15;

    private static readonly HashSet<string> AllowedSpecies = new(StringComparer.Ordinal)
    {
        Phase2Species.SitkaId, Phase2Species.OakId, Phase2Species.BeechId,
    };

    private sealed record Size(string Name, int Width, int Length, int Racks);

    internal static int Run()
    {
        var runner = new TestRunner();
        Size[] sizes =
        [
            new("Small", 40, 40, 2),
            new("Medium", 60, 80, 3),
            new("Standard", 80, 80, 5),
            new("Large", 100, 120, 8),
        ];

        foreach (var size in sizes)
        {
            runner.Add($"{size.Name}: deterministic genesis, rack membership and composition", () => CheckGenesis(size));
            runner.Add($"{size.Name}: surround and no gateway overlap", () => CheckSurround(size));
            runner.Add($"{size.Name}: pure-forestry defaults and ten deterministic years", () => CheckSimulation(size));
        }

        runner.Add("Ten years without mature edge trees", () => CheckSimulation(sizes[0], edges: false));
        runner.Add("Typed recipe refusals and the near-cap boundary", CheckRecipeValidation);
        runner.Add("Mature-edge opt-in is refused for custom woodlands, other mixes and presets", CheckMatureEdgeValidation);
        runner.Add("Mature-edge key is append-only and canonical in both decoders", CheckCanonicalRecipe);
        runner.Add("Save v3 restores advanced woodland with mature edge trees", () => CheckSaveRestore(edges: true));
        runner.Add("Save v3 restores advanced woodland without mature edge trees", () => CheckSaveRestore(edges: false));
        runner.Add("Surround derives across the grid-aligned rectangle and rack envelope", SurroundTests.CheckAllSizes);
        runner.Add("Surround fits custom setback and gateway widths", SurroundTests.CheckCustomGeometry);
        runner.Add("Surround refuses invalid bounds, lane grids, setbacks and gateway widths", SurroundTests.CheckInvalidInputs);

        return runner.Run();
    }

    private static ForestMakerRecipe Recipe(Size size, bool edges, int seed = Seed) =>
        Demo1RectangularWoodland.CreateRecipe(size.Width, size.Length, size.Racks, OakPercent, BeechPercent, edges, seed);

    private static void CheckGenesis(Size size)
    {
        foreach (bool edges in new[] { false, true })
        {
            var recipe = Recipe(size, edges);
            Equal(25, recipe.StartAgeYears, "Fixed starting age");
            Equal(2_100, recipe.StemsPerHa, "Fixed stocking density");
            Equal(ForestMakerSpeciesMix.CustomSplit, recipe.SpeciesMix, "Cohort species mix");
            Equal(25, recipe.OakPercent, "Oak target");
            Equal(15, recipe.BeechPercent, "Beech target");

            var generated = ForestMakerGenerator.Generate(recipe);
            var repeat = ForestMakerGenerator.Generate(Recipe(size, edges));
            var changedSeed = ForestMakerGenerator.Generate(Recipe(size, edges, Seed + 1));
            Equal(generated.ContentHash, repeat.ContentHash, "Repeat content hash");
            Check(!string.Equals(generated.ContentHash, changedSeed.ContentHash, StringComparison.Ordinal), "Seed changes the hash");
            Check(generated.Options.GenesisSpecies.OrderBy(pair => pair.Key, StringComparer.Ordinal).SequenceEqual(
                repeat.Options.GenesisSpecies.OrderBy(pair => pair.Key, StringComparer.Ordinal)), "Repeat species assignment");

            var areas = generated.Experiment.Areas;
            Equal(size.Racks, areas.Count, "Generated rack count");
            Equal(size.Width * size.Length * 2_100 / 10_000, generated.TotalStems, "Exact stocking at matrix size");
            Equal(generated.TotalStems, generated.Lanes.Sum(lane => lane.TotalStems), "Rack summary total");
            Equal(generated.TotalStems, areas.Sum(area => area.Trees.Count), "Rack roster total");
            Check(generated.TotalStems <= 3_000, "Living stem cap");
            var ids = new HashSet<string>(StringComparer.Ordinal);
            var positions = new HashSet<MillimetrePoint>();
            var matureTrees = new List<(MultiAreaTreeDefinition Tree, string Species)>();
            var cohortCounts = new Dictionary<string, int>(StringComparer.Ordinal);
            for (int i = 0; i < areas.Count; i++)
            {
                var area = areas[i];
                Check(area.Trees.Count > 0, $"Rack {area.AreaId} is non-empty");
                Equal(area.Trees.Count, generated.Lanes[i].TotalStems, $"Rack {area.AreaId} summary count");
                Check(area.Trees.SequenceEqual(repeat.Experiment.Areas[i].Trees), $"Rack {area.AreaId} repeats exactly");
                foreach (var tree in area.Trees)
                {
                    var position = new MillimetrePoint(tree.XMm, tree.YMm);
                    Check(ids.Add(tree.TreeId), $"Duplicate tree ID {tree.TreeId}");
                    Check(positions.Add(position), $"Duplicate tree position {position}");
                    Check(MultiAreaGeometry.StrictlyInside(area.PolygonMm, position), $"Tree {tree.TreeId} is in its rack");
                    string species = generated.Options.GenesisSpecies.GetValueOrDefault(tree.TreeId, Phase2Species.SitkaId);
                    Check(AllowedSpecies.Contains(species), $"Unexpected Demo 1 species {species}");
                    if (tree.AgeYears == 60)
                    {
                        matureTrees.Add((tree, species));
                        long expectedX = i == 0 ? 1_250 : size.Width * 1_000L - 1_250;
                        Check(i == 0 || i == areas.Count - 1, $"Mature stem {tree.TreeId} belongs on an outer rack");
                        Equal(expectedX, tree.XMm, $"Mature stem {tree.TreeId} uses the engine's edge inset");
                    }
                    else
                    {
                        Equal(25, tree.AgeYears, $"Cohort age of {tree.TreeId}");
                        cohortCounts[species] = cohortCounts.GetValueOrDefault(species) + 1;
                    }
                }
            }

            Check(!positions.SetEquals(changedSeed.Experiment.Areas.SelectMany(area => area.Trees)
                .Select(tree => new MillimetrePoint(tree.XMm, tree.YMm))), "Seed changes the planted positions");
            Check(AllowedSpecies.SetEquals(cohortCounts.Keys), "The chosen cohort mix produces each of its three species");
            Equal(edges ? 4 : 0, matureTrees.Count(tree => tree.Species == Phase2Species.OakId), "Mature oak count");
            Equal(edges ? 4 : 0, matureTrees.Count(tree => tree.Species == Phase2Species.BeechId), "Mature beech count");
            Equal(edges ? 8 : 0, matureTrees.Count, "Mature edge stem count");
            if (edges)
            {
                foreach (long x in new[] { 1_250L, size.Width * 1_000L - 1_250 })
                {
                    var y = matureTrees.Where(tree => tree.Tree.XMm == x).Select(tree => tree.Tree.YMm).Order();
                    Check(y.SequenceEqual(Enumerable.Range(0, 4).Select(k => size.Length * 1_000L * (2 * k + 1) / 8)),
                        "Four evenly spaced mature stems on each outer edge");
                }
            }
        }
    }

    private static void CheckRecipeValidation()
    {
        static ForestMakerRecipe Make(int width = 40, int length = 40, int lanes = 2, int oak = 25, int beech = 15,
            int seed = Seed) => Demo1RectangularWoodland.CreateRecipe(width, length, lanes, oak, beech, true, seed);

        Refuses("ForestMakerWidthOutOfRange", () => Make(width: 29));
        Refuses("ForestMakerWidthOutOfRange", () => Make(width: 121));
        Refuses("ForestMakerLengthOutOfRange", () => Make(length: 29));
        Refuses("ForestMakerLengthOutOfRange", () => Make(length: 121));
        Refuses("ForestMakerLaneCountOutOfRange", () => Make(lanes: 1));
        Refuses("ForestMakerLaneCountOutOfRange", () => Make(lanes: 9));
        Refuses("ForestMakerSeedOutOfRange", () => Make(seed: 0));
        Refuses("ForestMakerSeedOutOfRange", () => Make(seed: 100_000_001));
        Refuses("ForestMakerSpeciesMixInvalid", () => Make(oak: 51, beech: 50));
        Refuses("ForestMakerSpeciesMixInvalid", () => Make(oak: -1));
        Refuses("ForestMakerSpeciesMixInvalid", () => Make(beech: -1));
        Refuses("ForestMakerLaneGridAlignment", () => Make(width: 33, lanes: 8));
        Refuses("ForestMakerStemCapExceeded", () => Make(width: 120, length: 120));

        var nearCap = ForestMakerGenerator.Generate(Make(width: 120, length: 119, lanes: 8));
        Equal(2_999, nearCap.TotalStems, "Mature stems are included in near-cap stocking");
        Equal(2_999, nearCap.Experiment.Areas.Sum(area => area.Trees.Count), "Exact near-cap tree count");
        var onlyOak = ForestMakerGenerator.Generate(Make(oak: 100, beech: 0));
        foreach (var tree in onlyOak.Experiment.Areas.SelectMany(area => area.Trees).Where(tree => tree.AgeYears == 25))
            Equal(Phase2Species.OakId, onlyOak.Options.GenesisSpecies.GetValueOrDefault(tree.TreeId), "100% oak cohort");
    }

    private static void CheckMatureEdgeValidation()
    {
        var plain = Recipe(new Size("Small", 40, 40, 2), edges: false);
        var customMix = SpeciesMoistureTable.SpeciesIds
            .Select(id => new SpeciesMixEntry(id, id == SpeciesMoistureTable.SitkaSpruce ? 100 : 0)).ToArray();
        var customWoodland = new CustomWoodlandRecipe(
            WoodlandShapeSpec.Rectangle(40, 40), 2, MoisturePatternSpec.Uniform(SiteMoistureClass.FreshMoistMineral),
            Array.Empty<MoisturePaintOverride>(), DeerBrowsePreset.Standard, customMix, 25, 2_100, 0, Seed);
        var custom = plain with
        {
            CustomWoodland = customWoodland, SpeciesMix = ForestMakerSpeciesMix.CustomWoodland, OakPercent = 0, BeechPercent = 0,
        };
        CheckMatureEdgeRefusal(custom, "CustomWoodlandInvalid");

        foreach (var speciesMix in new[] { ForestMakerSpeciesMix.PureSitka, ForestMakerSpeciesMix.SitkaPlusEdgeBroadleaves })
            CheckMatureEdgeRefusal(plain with { SpeciesMix = speciesMix, OakPercent = 0, BeechPercent = 0 },
                "ForestMakerSpeciesMixInvalid");

        CheckMatureEdgeRefusal(ForestMakerPresets.PureSitka064, "ForestMakerPresetMismatch");
    }

    private static void CheckMatureEdgeRefusal(ForestMakerRecipe unmodified, string code)
    {
        unmodified.RequireValid();
        var withEdges = unmodified with { IncludeMatureEdgeBroadleaves = true };
        Refuses(code, () => withEdges.RequireValid());
        Refuses(code, () => ForestMakerRecipe.Decode(withEdges.CanonicalBytes()));
    }

    private static void CheckSurround(Size size)
    {
        var anchors = RectangularSurroundAnchors.Create(size.Width, size.Length, size.Racks);
        SurroundTests.CheckGeometry(anchors, size.Width, size.Length, size.Racks, 2, 4);

        foreach (bool edges in new[] { false, true })
        {
            var generated = ForestMakerGenerator.Generate(Recipe(size, edges));
            var entrance = anchors.MainEntrance;
            double minX = entrance.Centre.X - entrance.WidthMetres / 2;
            double maxX = entrance.Centre.X + entrance.WidthMetres / 2;
            double minY = entrance.Centre.Y + entrance.OutwardUnitNormal.Y * entrance.DepthMetres;
            for (int i = 0; i < size.Racks; i++)
            {
                var area = generated.Experiment.Areas[i];
                double west = area.PolygonMm.Min(point => point.XMm) / 1_000.0;
                double east = area.PolygonMm.Max(point => point.XMm) / 1_000.0;
                double centreX = anchors.RackEndAlignmentPoints[i].South.X;
                Check(Math.Abs((centreX - west) - (east - centreX)) < 1e-12, $"Rack {i} is centred in the generated polygon");
                if (i == entrance.RackIndex)
                    Check(minX >= west && maxX <= east, "Entrance width stays inside its generated rack");
                foreach (var tree in area.Trees)
                {
                    double x = tree.XMm / 1_000.0;
                    double y = tree.YMm / 1_000.0;
                    Check(SurroundTests.StrictlyEncloses(anchors.HedgerowSetbackOutline, new(x, y)),
                        $"Tree {tree.TreeId} is inside the hedge");
                    Check(y >= 0.5, $"Tree {tree.TreeId} respects the south planting margin");
                    Check(x < minX || x > maxX || y < minY || y > entrance.Centre.Y,
                        $"Tree {tree.TreeId} does not overlap the closed entrance rectangle");
                }
            }
        }
    }

    private static void CheckSimulation(Size size, bool edges = true)
    {
        var (generated, first) = Demo1RectangularWoodland.CreateSession(
            size.Width, size.Length, size.Racks, OakPercent, BeechPercent, edges, Seed);
        var (_, repeat) = Demo1RectangularWoodland.CreateSession(
            size.Width, size.Length, size.Racks, OakPercent, BeechPercent, edges, Seed);

        Equal(MultiAreaModelSelection.Phase2, first.SelectedModels, "Live model selection");
        Check(!first.SelectedModels.IsEconomyEnabled, "Economy disabled");
        Refuses("EconomyModelRequired", () => first.ReadEconomyView());
        Equal(DeadwoodModelVersion.Disabled, first.DeadwoodModel, "Standing deadwood disabled");
        Equal(SenescenceModelVersion.Disabled, first.SenescenceModel, "Senescence disabled");
        Equal(SiteMoistureSetting.Neutral, first.ReadSiteMoisture().Setting, "NeutralLegacy site");
        Equal(0.2f, first.ReadStage5View().Options.BackgroundBrowsePressure, "Standard deer browsing");
        Check(generated.Recipe.JayWindstorms is null, "The generated recipe has no jay or windstorm options");
        Equal(edges, generated.Recipe.IncludeMatureEdgeBroadleaves, "The session uses the requested mature-edge option");

        var previous = first.ReadView();
        Equal(edges ? 8 : 0, previous.Areas.SelectMany(area => area.Trees).Count(tree => tree.AgeYears == 60),
            "Mature trees in the starting session");
        var repeatedView = repeat.ReadView();
        for (int year = 1; year <= 10; year++)
        {
            var result = first.Advance(Fence(previous), consentToCancelWork: false);
            var repeatedResult = repeat.Advance(Fence(repeatedView), consentToCancelWork: false);
            Check(result.RefusalCode is null && result.Annual is not null, $"Year {year} committed");
            Check(repeatedResult.RefusalCode is null && repeatedResult.Annual is not null, $"Repeated year {year} committed");
            var current = result.View;
            repeatedView = repeatedResult.View;
            Equal(year, current.Source.EcologicalYear, "Advanced year");
            Equal(year, repeatedView.Source.EcologicalYear, "Repeated advanced year");
            Equal(size.Racks, current.Areas.Count, "Stable rack count");
            var ids = new HashSet<string>(StringComparer.Ordinal);
            var positions = new HashSet<MillimetrePoint>();
            for (int i = 0; i < size.Racks; i++)
            {
                var rack = current.Areas[i];
                var definition = generated.Experiment.Areas[i];
                Equal(definition.AreaId, rack.AreaId, "Stable rack identity");
                Check(rack.Trees.SequenceEqual(repeatedView.Areas[i].Trees), $"Deterministic roster in {rack.AreaId}, year {year}");
                Equal(rack.Stand, repeatedView.Areas[i].Stand, $"Deterministic stand in {rack.AreaId}, year {year}");
                Equal(rack.Trees.Count(tree => tree.IsLiving), rack.Stand.LivingCount, "Living count matches the roster");

                var byId = rack.Trees.ToDictionary(tree => tree.TreeId, StringComparer.Ordinal);
                foreach (var before in previous.Areas[i].Trees)
                {
                    Check(byId.TryGetValue(before.TreeId, out var after), $"Tree {before.TreeId} stays in its rack");
                    Equal((before.XM, before.ZM), (after!.XM, after.ZM), $"Tree {before.TreeId} stays at its position");
                    if (!before.IsLiving)
                        Equal(before, after, $"Dead tree {before.TreeId} remains unchanged");
                    else if (after.IsLiving)
                        Equal(before.AgeYears + 1, after.AgeYears, $"Living tree {before.TreeId} ages one year");
                }

                foreach (var tree in rack.Trees)
                {
                    var point = new MillimetrePoint((long)Math.Round(tree.XM * 1_000.0), (long)Math.Round(tree.ZM * 1_000.0));
                    Check(ids.Add(tree.TreeId), $"Year {year} duplicate tree ID {tree.TreeId}");
                    Check(positions.Add(point), $"Year {year} duplicate tree position {point}");
                    Check(MultiAreaGeometry.StrictlyInside(definition.PolygonMm, point), $"Year {year} tree {tree.TreeId} is in its rack");
                    if (tree.IsLiving)
                        Check(tree.AgeYears > 0 && float.IsFinite(tree.DbhCm) && tree.DbhCm > 0
                            && float.IsFinite(tree.HeightM) && tree.HeightM > 0
                            && float.IsFinite(tree.CrownRadiusM) && tree.CrownRadiusM >= 0, $"Living dimensions of {tree.TreeId}");
                }
            }

            var species = first.ReadPhase2View().TreeSpecies;
            Check(species.Values.All(AllowedSpecies.Contains), $"Year {year} has only Demo 1 species");
            Check(species.OrderBy(pair => pair.Key, StringComparer.Ordinal).SequenceEqual(
                repeat.ReadPhase2View().TreeSpecies.OrderBy(pair => pair.Key, StringComparer.Ordinal)), $"Year {year} species repeat");
            Check(current.Areas.Sum(rack => rack.Stand.LivingCount) > 0, "Stand remains living");
            previous = current;
        }

        Check(first.ReadStage4View().Areas.All(area =>
                area.Trees.All(tree => tree.DeathCause != StormAdapter.WindthrowCause)
                && area.Deadwood.All(wood => wood.Cause != StormAdapter.WindthrowCause)),
            "No windthrow deaths or fallen windthrow stems after ten years");
        Check(first.ReadDeadwoodLifecycle()?.Active.Any(stem => stem.Posture == DeadwoodPosture.Standing) != true,
            "No standing snags after ten years");
        for (int year = 1; year <= 10; year++)
        {
            var annual = first.ReadHistoryYear(year).AnnualRecordEndingInYear;
            Check(annual is not null, $"Year {year} has a recorded annual outcome");
            Check(annual!.NaturalProcesses?.Storm is null, $"Year {year} has no windstorm");
            Check(annual.NaturalProcesses?.OakMast is null, $"Year {year} has no jay-dispersed acorn delivery");
        }
    }

    private static void CheckCanonicalRecipe()
    {
        var size = new Size("Small", 40, 40, 2);
        var plain = Recipe(size, false);
        var withEdges = Recipe(size, true);
        string plainJson = Encoding.UTF8.GetString(plain.CanonicalBytes());
        string edgeJson = Encoding.UTF8.GetString(withEdges.CanonicalBytes());
        const string trueFlag = "\"includeMatureEdgeBroadleaves\":true";
        Equal(plainJson[..^1] + "," + trueFlag + "}", edgeJson, "Only the true key is appended");
        Equal(plain, ForestMakerRecipe.Decode(plain.CanonicalBytes()), "An absent flag decodes as false");
        Equal(withEdges, ForestMakerRecipe.Decode(withEdges.CanonicalBytes()), "The true flag round trips");
        Check(plain.RecipeHash() != withEdges.RecipeHash(), "The opt-in participates in the recipe hash");

        CheckDecodeRefusal("ForestMakerRecipeNotCanonical", plainJson[..^1] + ",\"includeMatureEdgeBroadleaves\":false}");
        CheckDecodeRefusal("SchemaInvalid", plainJson[..^1] + ",\"includeMatureEdgeBroadleaves\":1}");
        CheckDecodeRefusal("ForestMakerRecipeNotCanonical", "{" + trueFlag + "," + plainJson[1..]);

        byte[] legacyFalse = Encoding.UTF8.GetBytes(plainJson[..^1] + ",\"clearYear0RackCorridor\":false}");
        Equal(plain, ForestMakerRecipe.Decode(StrictJson.Parse(legacyFalse)), "Parsed legacy false clearance is still accepted");
        Refuses("ForestMakerRecipeNotCanonical", () => ForestMakerRecipe.Decode(legacyFalse));
    }

    private static void CheckDecodeRefusal(string code, string json)
    {
        byte[] bytes = Encoding.UTF8.GetBytes(json);
        Refuses(code, () => ForestMakerRecipe.Decode(StrictJson.Parse(bytes)));
        Refuses(code, () => ForestMakerRecipe.Decode(bytes));
    }

    private static void CheckSaveRestore(bool edges)
    {
        var size = new Size("Small", 40, 40, 2);
        var (generated, session) = Demo1RectangularWoodland.CreateSession(
            size.Width, size.Length, size.Racks, OakPercent, BeechPercent, edges, Seed);
        for (int year = 1; year <= 3; year++)
        {
            var result = session.Advance(Fence(session.ReadView()), consentToCancelWork: false);
            Check(result.RefusalCode is null && result.Annual is not null, $"Year {year} committed before saving");
        }

        var beforeSave = session.ReadView();
        Equal(3, beforeSave.Source.EcologicalYear, "Save is captured after advancing time");
        var (version, bytes) = session.CaptureSaveBytes(Fence(beforeSave), "Demo 1 Rectangular", 1);
        Equal(3, version, "Demo 1 uses Save v3");
        var save = SaveV3Codec.Decode(bytes);
        Equal(generated.Recipe, save.GenesisRecipe?.Recipe, "Saved genesis carries the recipe");
        Check(!save.Envelope.Blocks.ContainsKey(SaveV3Format.EconomyBlockKey), "No economy state in the save");
        var (restored, experiment, _) = MultiAreaContinuation.RestoreFromV3(save);
        Equal(generated.ContentHash, experiment.ContentHash(), "Save regenerates the same genesis");
        var restoredView = restored.ReadView();
        Equal(beforeSave.Source.EcologicalYear, restoredView.Source.EcologicalYear, "Save restores the advanced year");
        Check(beforeSave.Areas.SelectMany(area => area.Trees).SequenceEqual(restoredView.Areas.SelectMany(area => area.Trees)),
            "Save restores the advanced tree roster exactly");
    }

    private static MultiAreaFence Fence(MultiAreaSessionView view) => new(view.SessionId, view.Source, view.PlanStateRevision);
}
