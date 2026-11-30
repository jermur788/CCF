using System.Text;
using SitkaP1.Core;
using SitkaP1.Core.CustomWoodlandBuilder;
using SitkaP1.Core.Saves;
using SitkaP1.Core.SpeciesWave2;
using Cwb = SitkaP1.Core.CustomWoodlandBuilder.CustomWoodlandBuilder;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Part 2 integration tests for the full custom woodland builder: a non-convex clipped lane reaches the ordinary
/// multi-area engine, the authoritative 2.5 m grid reaches every area view, and Save v3 recreates the exact recipe and
/// stand after a restart. These are additive; the Part 1 console gate remains the owner of the engine's own invariants.
/// </summary>
internal static class CustomWoodlandPart2Tests
{
    internal static void Register()
    {
        T.Add("CWB-P2-01: a non-convex L-shape lane, six-species stand and painted 2.5 m grid reach the ordinary engine", CustomGeneration);
        T.Add("CWB-P2-02: Save v3 round-trips the custom recipe, non-convex polygons, per-cell classes and stand", CustomSaveRoundTrip);
        T.Add("CWB-P2-03: a prior Version 3 preset save still decodes and restores with no custom payload", PriorV3StillLoads);
        T.Add("CWB-P2-04: tampered custom genesis data fails closed", TamperedCustomRecipeRefused);
        T.Add("CWB-P2-05: a custom woodland advances one real year on its non-rectangular lanes", CustomAdvance);
    }

    private static IReadOnlyList<SpeciesMixEntry> Mix() => Array.AsReadOnly(new[]
    {
        new SpeciesMixEntry(SpeciesMoistureTable.SitkaSpruce, 40.0),
        new SpeciesMixEntry(SpeciesMoistureTable.SessileOak, 20.0),
        new SpeciesMixEntry(SpeciesMoistureTable.EuropeanBeech, 10.0),
        new SpeciesMixEntry(SpeciesMoistureTable.ScotsPine, 10.0),
        new SpeciesMixEntry(SpeciesMoistureTable.DownyBirch, 10.0),
        new SpeciesMixEntry(SpeciesMoistureTable.CommonAlder, 10.0),
    });

    private static CustomWoodlandRecipe CustomRecipe(int laneCount = 5, int stocking = 1200)
    {
        var shape = WoodlandShapeSpec.LShape(100.0, 100.0, armWidthM: 40.0, armDepthM: 30.0);
        CustomWoodlandBuild probe = Cwb.Build(new CustomWoodlandRecipe(
            shape, laneCount, MoisturePatternSpec.WetHollowBogPocket(10.0), Array.Empty<MoisturePaintOverride>(),
            DeerBrowsePreset.Heavy, Mix(), 25, stocking, 8, 20261128UL));

        // Paint one cell that is active in the probe grid, using the probe's own indices. The override is absolute.
        int paintX = probe.Moisture.Columns / 2;
        int paintZ = probe.Moisture.Rows / 2;
        while (!probe.Moisture.IsActive(paintX, paintZ))
            paintX = Math.Max(0, paintX - 1);

        return new CustomWoodlandRecipe(
            shape, laneCount, MoisturePatternSpec.WetHollowBogPocket(10.0),
            new[] { new MoisturePaintOverride(paintX, paintZ, SiteMoistureClass.StagnantPoorBog) },
            DeerBrowsePreset.Heavy, Mix(), 25, stocking, 8, 20261128UL);
    }

    private static ForestMakerRecipe RecipeFor(CustomWoodlandRecipe custom)
    {
        CustomWoodlandBuild build = Cwb.Build(custom);
        return new ForestMakerRecipe(
            ForestMakerBounds.GeneratorId,
            ForestMakerBounds.GeneratorVersion,
            PresetId: null,
            WidthM: (int)Math.Ceiling(build.Boundary.WidthM),
            LengthM: (int)Math.Ceiling(build.Boundary.LengthM),
            LaneCount: custom.LaneCount,
            StartAgeYears: custom.StartAgeYears,
            StemsPerHa: custom.StockingStemsPerHectare,
            Seed: unchecked((int)custom.Seed),
            SpeciesMix: ForestMakerSpeciesMix.CustomWoodland,
            OakPercent: 0,
            BeechPercent: 0)
        {
            CustomWoodland = custom,
        };
    }

    private static void CustomGeneration()
    {
        CustomWoodlandRecipe custom = CustomRecipe();
        ForestMakerRecipe recipe = RecipeFor(custom);
        recipe.RequireValid();

        ForestMakerResult generated = ForestMakerGenerator.Generate(recipe);
        T.True(generated.Custom is not null, "the result carries the custom build");
        T.True(generated.CustomMoisture is not null, "the result carries the authoritative moisture field");
        T.Eq(5, generated.Experiment.Areas.Count, "five clipped lanes become five work areas");
        T.True(generated.Experiment.AllowSimplePolygons, "the custom experiment allows simple lanes");
        T.True(generated.Experiment.AllowEmptyAreas, "a low-stocking lane may start empty");

        bool sawConcaveLane = false;
        foreach (MultiAreaDefinition area in generated.Experiment.Areas)
        {
            T.True(area.PolygonMm.Count >= 4, area.AreaId + " keeps clipped lane geometry");
            T.True(MultiAreaGeometry.TwiceSignedAreaMm2(area.PolygonMm) > 0, area.AreaId + " is counter-clockwise");
            foreach (MultiAreaTreeDefinition tree in area.Trees)
            {
                T.True(MultiAreaGeometry.StrictlyInsideSimple(area.PolygonMm, new MillimetrePoint(tree.XMm, tree.YMm)),
                    area.AreaId + " tree " + tree.TreeId + " is strictly inside its non-rectangular lane");
            }

            // A clipped L-shape lane can be concave: some vertex must be on the right of an earlier edge.
            for (int i = 0; i < area.PolygonMm.Count && !sawConcaveLane; i++)
            {
                MillimetrePoint a = area.PolygonMm[i];
                MillimetrePoint b = area.PolygonMm[(i + 1) % area.PolygonMm.Count];
                for (int j = 0; j < area.PolygonMm.Count; j++)
                {
                    if (j == i || j == (i + 1) % area.PolygonMm.Count) continue;
                    if (MultiAreaGeometry.Cross(a, b, area.PolygonMm[j]) < 0)
                    {
                        sawConcaveLane = true;
                        break;
                    }
                }
            }
        }
        T.True(sawConcaveLane, "at least one clipped lane is genuinely non-convex");

        T.Eq(SiteMoistureMode.CustomGrid, generated.ResolveSiteMoisture(null)!.Mode, "the woodland site is the custom grid");
        T.True(generated.Custom!.HasHabitatProtectionCaution, "the bog hollow/paint raises the habitat caution");

        var session = new MultiAreaContinuation(generated.Experiment, MultiAreaModelSelection.Phase2,
            phase2: generated.Options, genesisRecipe: generated.Recipe, siteMoisture: SiteMoistureSetting.CustomGrid,
            customMoisture: generated.CustomMoisture);
        var view = session.ReadView();
        T.Eq(5, view.Areas.Count, "the live view has every lane");
        T.True(view.Areas.All(area => area.MoistureCells is { Count: > 0 }), "every lane view carries its 2.5 m cells");
        int cellCount = view.Areas.Sum(area => area.MoistureCells!.Count);
        T.Eq(generated.CustomMoisture!.Grid.ActiveCellCount, cellCount, "the view exposes exactly the active cells");
        T.True(view.Areas.SelectMany(area => area.MoistureCells!).Any(cell => cell.MoistureClass == "StagnantPoorBog"),
            "the painted bog class reaches the view");
        T.True(session.ReadSiteMoisture().Custom!.CautionCellCount > 0,
            "the authoritative grid keeps the bog caution after painting");
        T.Eq(generated.CustomMoisture!.Grid.CautionCellCount, session.ReadSiteMoisture().Custom!.CautionCellCount,
            "the session's caution count is the builder's exact count");
    }

    private static void CustomSaveRoundTrip()
    {
        CustomWoodlandRecipe custom = CustomRecipe();
        var (generated, session) = ForestMakerGenerator.CreateSession(RecipeFor(custom));
        var before = session.ReadView();
        var (version, bytes) = session.CaptureSaveBytes(new MultiAreaFence(before.SessionId, before.Source, before.PlanStateRevision),
            "Custom woodland", 1);
        T.Eq(SaveV3Format.SchemaVersionV3, version, "a custom woodland writes Save v3");

        var decoded = SaveV3Codec.Decode(bytes);
        T.True(decoded.GenesisRecipe is not null, "the save carries genesisRecipe");
        T.True(decoded.GenesisRecipe!.Recipe.CustomWoodland is not null, "the decoded recipe carries the custom payload");
        T.Eq(RecipeFor(custom).RecipeHash(), decoded.GenesisRecipe.Recipe.RecipeHash(),
            "the custom recipe round-trips to the same canonical hash");
        T.Eq(custom.LaneCount, decoded.GenesisRecipe.Recipe.CustomWoodland!.LaneCount, "lane count survives");
        T.Eq(custom.PaintOverrides.Count, decoded.GenesisRecipe.Recipe.CustomWoodland.PaintOverrides.Count, "paint count survives");
        T.Eq(custom.PaintOverrides[0], decoded.GenesisRecipe.Recipe.CustomWoodland.PaintOverrides[0], "paint entry survives");
        T.True(custom.SpeciesMix.Select(m => (m.SpeciesId, m.Percent))
                .SequenceEqual(decoded.GenesisRecipe.Recipe.CustomWoodland.SpeciesMix.Select(m => (m.SpeciesId, m.Percent))),
            "six-species mix survives");

        var (restored, experiment, load) = MultiAreaContinuation.RestoreFromV3(decoded);
        T.Eq(generated.Experiment.ContentHash(), experiment.ContentHash(), "the regenerated experiment is byte-identical");
        T.Eq(5, load.View.Areas.Count, "the restored view keeps five lanes");
        T.True(load.View.Areas.All(area => area.MoistureCells is { Count: > 0 }), "cells survive the restart");
        T.Eq(SiteMoistureMode.CustomGrid, restored.ReadSiteMoisture().Setting.Mode, "the restored site is the custom grid");
        T.Eq(generated.CustomMoisture!.Grid.CautionCellCount, restored.ReadSiteMoisture().Custom!.CautionCellCount,
            "the painted bog cells survive");

        for (int a = 0; a < before.Areas.Count; a++)
        {
            T.Eq(before.Areas[a].Polygon.Count, load.View.Areas[a].Polygon.Count, "polygon vertex count survives");
            for (int v = 0; v < before.Areas[a].Polygon.Count; v++)
            {
                T.Eq(before.Areas[a].Polygon[v], load.View.Areas[a].Polygon[v], "polygon vertex survives exactly");
            }
            T.Eq(before.Areas[a].Trees.Count, load.View.Areas[a].Trees.Count, "tree count survives");
            T.Eq(before.Areas[a].MoistureCells!.Count, load.View.Areas[a].MoistureCells!.Count, "cell count survives");
        }
    }

    private static void PriorV3StillLoads()
    {
        var (_, preset) = ForestMakerGenerator.CreateSession(ForestMakerPresets.SitkaEdgeBroadleaves064);
        var view = preset.ReadView();
        var (version, bytes) = preset.CaptureSaveBytes(new MultiAreaFence(view.SessionId, view.Source, view.PlanStateRevision),
            "Preset v3", 1);
        T.Eq(SaveV3Format.SchemaVersionV3, version, "preset writes v3");
        var decoded = SaveV3Codec.Decode(bytes);
        T.True(decoded.GenesisRecipe!.Recipe.CustomWoodland is null, "a prior recipe has no custom payload");
        var (_, _, load) = MultiAreaContinuation.RestoreFromV3(decoded);
        T.True(load.RefusalCode is null, "the prior v3 save still restores");
        T.Eq(5, load.View.Areas.Count, "prior preset geometry is unchanged");
    }

    private static void TamperedCustomRecipeRefused()
    {
        CustomWoodlandRecipe custom = CustomRecipe();
        var (_, session) = ForestMakerGenerator.CreateSession(RecipeFor(custom));
        var view = session.ReadView();
        var (_, bytes) = session.CaptureSaveBytes(new MultiAreaFence(view.SessionId, view.Source, view.PlanStateRevision),
            "Tamper probe", 1);
        string text = Encoding.UTF8.GetString(bytes);

        // Change the nested custom lane count after resealing the outer checksum. Its stored recipeHash no longer matches
        // the canonical custom recipe bytes, so the block codec refuses the save.
        const string marker = "\"customWoodland\":{\"template\":\"LShape\",\"widthM\":";
        int start = text.IndexOf(marker, StringComparison.Ordinal);
        T.True(start >= 0, "the save contains the custom payload");
        int laneMarker = text.IndexOf("\"laneCount\":", start, StringComparison.Ordinal);
        int valueStart = laneMarker + "\"laneCount\":".Length;
        T.True(text[valueStart] == '5', "the fixture lane count is 5");
        string tampered = text[..valueStart] + "6" + text[(valueStart + 1)..];
        T.Refuses("CustomWoodlandInvalid", () => SaveV3Codec.Decode(Encoding.UTF8.GetBytes(ResignV3(tampered))));
    }

    private static string ResignV3(string json)
    {
        int idx = json.LastIndexOf(",\"checksum\":", StringComparison.Ordinal);
        string prefix = json[..idx];
        string sum = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(Encoding.UTF8.GetBytes(prefix)))
            .ToLowerInvariant();
        return prefix + ",\"checksum\":{\"alg\":\"" + SaveV3Format.ChecksumAlgorithm + "\",\"value\":\"" + sum + "\"}}";
    }

    private static void CustomAdvance()
    {
        CustomWoodlandRecipe custom = CustomRecipe(stocking: 1500);
        var (_, session) = ForestMakerGenerator.CreateSession(RecipeFor(custom));
        var v0 = session.ReadView();
        var result = session.Advance(new MultiAreaFence(v0.SessionId, v0.Source, v0.PlanStateRevision), consentToCancelWork: false);
        T.Eq(1, result.View.Source.EcologicalYear, "the custom woodland advanced one ecological year");
        T.Eq(5, result.View.Areas.Count, "all clipped lanes remain");
        T.True(result.View.Areas.SelectMany(area => area.Trees).Any(tree => tree.IsLiving),
            "living trees remain after the annual step");
    }
}
