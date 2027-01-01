using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using SitkaP1.Core;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.SpeciesWave2;
using SitkaP1.Core.Terrain;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Scenario 2 — Working Mixed Forest, version 2: the hillside woodland with two cleared extraction racks. Version 1 must stay
/// exactly as it was, and everything version 2 claims about its ground, species, racks and systems is checked by numbers.
/// </summary>
internal static class ScenarioTwoHillsideTests
{
    // Version 1 as the base commit ae318617 made it: its recipe, its stand, and its Save v3 text (without the save time, the
    // session ID and the checksum over them) at the start and after one extraction rack at 30 m and four years.
    private const string V1RecipeHash = "a51cf10c690eb92005c3fe3268ea6d79d5d6f2aace19b8201da274494b5e7d12";
    private const string V1ContentHash = "7819503be15e8e62dcd273e717c7fca206f0b2b39d9e7bf919ef38564873fa7d";
    private const string V1StartSaveHash = "2bea5c5da99ddc2da68fac73ebe021851d6f9ed1265a5c3b2d84ce188fa0b9d9";
    private const string V1RackAndFourYearsSaveHash = "3894c5019d3a23bdd18c1b8ba1bf26a46418b46090ca4602ff71cb81cd16706c";

    private const string V2RecipeHash = "cb6a3d254ef19614943b0ef974f49e027a9fc11beb9e3ded28d9ec7766a6aad8";
    private const string V2ContentHash = "6e713b3dd975347ea7ab86d053596b035eb190df4d2884b3c68cb69a5cb2a268";

    private static readonly string[] SpeciesIds = { Phase2Species.SitkaId, ScotsPineLive.SpeciesId, Phase2Species.OakId, Phase2Species.BeechId };

    private static MultiAreaFence Fence(MultiAreaContinuation c)
    {
        var v = c.ReadView();
        return new(v.SessionId, v.Source, v.PlanStateRevision);
    }

    // The save's text without what differs between two identical runs: the save time, the session ID and the checksum.
    internal static string SaveText(MultiAreaContinuation c)
    {
        string json = Encoding.UTF8.GetString(c.CaptureSaveBytes(Fence(c), "probe", 1).Bytes);
        json = json[..json.LastIndexOf(",\"checksum\":{", StringComparison.Ordinal)].Replace(c.ReadView().SessionId, "SID", StringComparison.Ordinal);
        return Regex.Replace(json, "\"savedUtc\":\"[^\"]*\"", "\"savedUtc\":\"T\"");
    }

    private static string Hash(string text) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text))).ToLowerInvariant();

    private static MultiAreaContinuation Start(StormModelVersion storm = StormModelVersion.StormFree) =>
        WorkingMixedForestHillsidePreset.CreateSession(storm).Session;

    private static void ExecutePlan(MultiAreaContinuation c)
    {
        var plan = c.Approve(Fence(c)).View.Approved!;
        c.Execute(Fence(c), plan.PlanId, plan.ExecutionKey);
        T.True(c.ReadView().Approved is null && c.ReadView().Pending.Count == 0, "the plan was carried out");
    }

    private sealed record Stem(string Id, double X, double Z, string Species);

    private static Stem[] Stems(ForestMakerResult generated)
    {
        var pine = generated.ScotsPineTreeIds!.ToHashSet(StringComparer.Ordinal);
        return generated.Experiment.Areas.SelectMany(a => a.Trees).Select(t => new Stem(t.TreeId, t.XMm / 1000.0, t.YMm / 1000.0,
            pine.Contains(t.TreeId) ? ScotsPineLive.SpeciesId : generated.Options.GenesisSpecies.GetValueOrDefault(t.TreeId, Phase2Species.SitkaId))).ToArray();
    }

    private static bool InStrip(double x) => Math.Abs(x - 20) <= 2 || Math.Abs(x - 40) <= 2;

    private static void EveryNumberIsFinite(MultiAreaContinuation c, string when)
    {
        foreach (var t in c.ReadView().Areas.SelectMany(a => a.Trees))
            T.True(float.IsFinite(t.DbhCm) && t.DbhCm > 0 && float.IsFinite(t.HeightM) && t.HeightM > 0 && float.IsFinite(t.CrownRadiusM) &&
                t.CrownRadiusM >= 0 && float.IsFinite(t.XM) && float.IsFinite(t.ZM), when + ": " + t.TreeId);
        // A save writes every value of the woodland and refuses any that is not finite.
        T.True(SaveText(c).Length > 100_000, when + ": the whole woodland can be saved");
    }

    internal static void Register()
    {
        T.Add("Scenario 2 hillside 01: version 1 keeps its recipe, stand and save bytes", () =>
        {
            var (generated, c) = WorkingMixedForestPreset.CreateSession();
            T.Eq(V1RecipeHash, generated.RecipeHash, "recipe hash");
            T.Eq(V1ContentHash, generated.ContentHash, "stand hash");
            T.Eq(720, generated.TotalStems, "stems");
            T.True(c.ReadView().Terrain is null, "flat ground");
            T.Eq(0, c.ReadCreationExtractionRacks().Count, "no racks at creation");
            T.Eq(V1StartSaveHash, Hash(SaveText(c)), "save at the start");
            c.QueueExtractionRack(Fence(c), 30);
            ExecutePlan(c);
            for (int year = 0; year < 4; year++) c.Advance(Fence(c), true);
            T.Eq(V1RackAndFourYearsSaveHash, Hash(SaveText(c)), "save after a rack and four years");
        });

        T.Add("Scenario 2 hillside 02: version 2 has its own identity and is the same every time", () =>
        {
            var recipe = WorkingMixedForestHillsidePreset.Recipe;
            var (a, first) = WorkingMixedForestHillsidePreset.CreateSession();
            var (b, second) = WorkingMixedForestHillsidePreset.CreateSession();
            T.Eq(V2RecipeHash, a.RecipeHash, "recipe hash");
            T.Eq(V2ContentHash, a.ContentHash, "stand hash");
            T.Eq(a.ContentHash, b.ContentHash, "same stand twice");
            T.Eq("mad-fm-working-mixed-forest-v2", a.Experiment.ExperimentId, "experiment");
            T.Eq(recipe, ForestMakerRecipe.Decode(recipe.CanonicalBytes()), "the recipe reads back from its own bytes");
            T.Eq(recipe, ForestMakerPresets.ByPresetId("working-mixed-forest-v2"), "found by its name");
            T.True(!ForestMakerPresets.All.Contains(recipe), "not in the ordinary preset list");
            for (int year = 0; year < 5; year++)
            {
                first.Advance(Fence(first), true);
                second.Advance(Fence(second), true);
            }
            T.True(SaveText(first) == SaveText(second), "same five years twice");

            foreach (string id in new[] { "working-mixed-forest-v1", "working-mixed-forest-v2" }) T.True(ScenarioTwo.IsPreset(id), id);
            foreach (string id in new[] { "mad-fm-working-mixed-forest-v1", "mad-fm-working-mixed-forest-v2" }) T.True(ScenarioTwo.IsExperiment(id), id);
            T.True(!ScenarioTwo.IsPreset(WorkingMixedForestPreset.ThreeSpeciesId) && !ScenarioTwo.IsPreset(null) &&
                !ScenarioTwo.IsExperiment(WorkingMixedForestPreset.ThreeSpeciesExperimentId), "other woodlands are not Scenario 2");
            T.True(first.IsWorkingMixedForest, "the session knows it is Scenario 2");
        });

        T.Add("Scenario 2 hillside 03: the standing woodland is 50 / 20 / 15 / 15 within 2 points, with two clear 4 m strips", () =>
        {
            var stems = Stems(ForestMakerGenerator.Generate(WorkingMixedForestHillsidePreset.Recipe));
            T.Eq(584, stems.Length, "stems after the racks were cleared");
            foreach (var (species, target) in SpeciesIds.Zip(new[] { 50.0, 20.0, 15.0, 15.0 }))
            {
                double share = 100.0 * stems.Count(s => s.Species == species) / stems.Length;
                T.True(Math.Abs(share - target) <= 2.0, $"{species} is {share:0.0} %, wanted {target} %");
            }
            T.True(!stems.Any(s => InStrip(s.X)), "no stem in x 18-22 m or 38-42 m");
            foreach (double centre in new[] { 20.0, 40.0 })
                T.True(stems.Any(s => s.X > centre - 4 && s.X < centre - 2) && stems.Any(s => s.X > centre + 2 && s.X < centre + 4), "trees stand on both sides of " + centre);
            // Clearing only leaves stems out: every other stem stands exactly where version 1 has it.
            var v1 = Stems(ForestMakerGenerator.Generate(WorkingMixedForestPreset.Recipe));
            T.Eq(string.Join("|", v1.Where(s => !InStrip(s.X)).Select(s => (s.X, s.Z)).Order()),
                string.Join("|", stems.Select(s => (s.X, s.Z)).Order()), "same positions outside the strips");
        });

        T.Add("Scenario 2 hillside 04: pine, oak and beech stand in pockets, not scattered", () =>
        {
            var stems = Stems(ForestMakerGenerator.Generate(WorkingMixedForestHillsidePreset.Recipe));
            foreach (string species in SpeciesIds.Skip(1))
            {
                var own = stems.Where(s => s.Species == species).ToArray();
                double sameNeighbours = own.Average(s => stems.Where(o => o.Id != s.Id)
                    .OrderBy(o => (o.X - s.X) * (o.X - s.X) + (o.Z - s.Z) * (o.Z - s.Z)).Take(4).Count(o => o.Species == species) / 4.0);
                double scattered = (double)own.Length / stems.Length;
                T.True(sameNeighbours > 0.5 && sameNeighbours > 2.5 * scattered, $"{species}: {sameNeighbours:0.00} of nearest neighbours match, {scattered:0.00} if scattered");
            }
            T.True(stems.Where(s => s.Species == ScotsPineLive.SpeciesId).All(s => s.X < 15), "pine keeps to the ridge strip");
            T.True(stems.Where(s => s.Species is Phase2Species.OakId or Phase2Species.BeechId).All(s => s.X >= 15), "oak and beech stand below it");
            var map = WorkingMixedForestPockets.MapFor(WorkingMixedForestHillsidePreset.Recipe);
            foreach (string species in SpeciesIds.Skip(1)) T.Eq(3, map.Pockets.Count(p => p.SpeciesId == species), species + " pockets");
        });

        T.Add("Scenario 2 hillside 05: pine stands on drier, more exposed, higher ground than oak and beech", () =>
        {
            var c = Start();
            var ground = c.ReadView().Terrain!.Ecology!;
            var field = c.ReadSiteMoisture();
            var stems = Stems(ForestMakerGenerator.Generate(WorkingMixedForestHillsidePreset.Recipe));
            var pine = stems.Where(s => s.Species == ScotsPineLive.SpeciesId).ToArray();
            double Exposure(IEnumerable<Stem> s) => s.Average(t => ground.ExposureAt(t.X, t.Z));
            double Height(IEnumerable<Stem> s) => s.Average(t => c.ReadView().Terrain!.SampleM(t.X, t.Z));
            double Dry(IEnumerable<Stem> s) => s.Average(t => field.At(t.X, t.Z) == SiteMoistureClass.DryFreeDraining ? 1.0 : 0.0);
            // The hillside alone: what the same terrain rule makes of ground that starts fresh and moist everywhere.
            double DryFromShape(IEnumerable<Stem> s) => s.Average(t =>
                ground.MoistureAt(SiteMoistureClass.FreshMoistMineral, t.X, t.Z) == SiteMoistureClass.DryFreeDraining ? 1.0 : 0.0);
            T.True(Exposure(pine) > 0.35, "pine exposure " + Exposure(pine));
            T.True(Dry(pine) == 1.0, "all pine on dry ground: " + Dry(pine));
            T.True(DryFromShape(pine) > 0.5, "the hillside alone dries most pine ground: " + DryFromShape(pine));
            foreach (string species in new[] { Phase2Species.OakId, Phase2Species.BeechId })
            {
                var own = stems.Where(s => s.Species == species).ToArray();
                T.True(Exposure(own) < 0.0, species + " is on the sheltered side: " + Exposure(own));
                T.True(Height(pine) - Height(own) > 3.0, species + " stands lower: " + Height(own));
                T.Eq(0.0, Dry(own), species + " on dry ground");
                T.Eq(0.0, DryFromShape(own), species + " on ground the hillside would dry");
                T.True(own.All(s => field.At(s.X, s.Z) is SiteMoistureClass.FreshMoistMineral or SiteMoistureClass.SeasonallyWetAerated), species + " on moist ground");
            }
            // The readings do work in the simulation: exposed pine ground grows a little slower and carries more storm load.
            T.True(pine.Average(s => ground.GrowthFactorAt(s.X, s.Z)) < 0.97f, "pine growth factor");
            var root = (MultiAreaRoot)typeof(MultiAreaContinuation).GetField("root", BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(c)!;
            var inputs = typeof(MultiAreaContinuation).GetMethod("Stage5Inputs", BindingFlags.Instance | BindingFlags.NonPublic)!
                .CreateDelegate<Func<IReadOnlyList<IReadOnlyList<AnnualTree>>, Stage5AreaInput[]>>(c)(root.Areas.Select(a => a.State.Trees).ToArray());
            var load = WindstormStep.BuildContexts(root.Stage5!, inputs, new Dictionary<WindOpeningCell, float>(), terrain: ground)
                .ToDictionary(t => t.TreeId, t => t.SiteHazard);
            float Load(string species) => stems.Where(s => s.Species == species).Average(s => load[s.Id]);
            T.True(Load(ScotsPineLive.SpeciesId) > 1.1f && Load(Phase2Species.OakId) < 1f && Load(Phase2Species.BeechId) < 1f, "storm load");
        });

        T.Add("Scenario 2 hillside 06: a workable hillside, high in the west, whose two racks a harvester can use", () =>
        {
            var c = Start();
            var surface = c.ReadView().Terrain!;
            T.True(surface.Display.Summary.ReliefM is > 8 and < 14, "relief " + surface.Display.Summary.ReliefM);
            for (double z = 5; z <= 75; z += 5)
                T.True(surface.SampleM(5, z) - surface.SampleM(55, z) > 4, "falls east at " + z);
            for (double x = 5; x <= 55; x += 5)
                T.True(surface.SampleM(x, 75) - surface.SampleM(x, 5) > 2, "falls south at " + x);
            var bearing = surface.Ecology!.AspectDegreesAt(12.5, 40);
            T.True(bearing is > 45 and < 135, "the ridge slope faces east: " + bearing);
            foreach (var tree in c.ReadView().Areas.SelectMany(a => a.Trees))
                T.True(surface.Ecology.SlopePercentAt(tree.XM, tree.ZM) < 40, "no cliff at " + tree.TreeId);

            var racks = c.ReadCreationExtractionRacks();
            T.Eq("20,40", string.Join(",", racks.Select(r => r.CentreXM)), "rack centres");
            foreach (var rack in racks)
            {
                T.Eq(4.0, rack.WidthM, "rack width");
                T.Eq(80.0, rack.LengthM, "rack length");
                T.Eq(0.0, rack.Access!.DifficultM + rack.Access.SpecialistOnlyM, "no difficult ground on the rack at " + rack.CentreXM);
                T.True(rack.Access.GoodM >= 70, "mostly good going on the rack at " + rack.CentreXM + ": " + rack.Access.GoodM);
            }
        });

        T.Add("Scenario 2 hillside 07: every system is on, and storms are the player's choice", () =>
        {
            foreach (var storm in new[] { StormModelVersion.StormFree, StormModelVersion.WindthrowV1 })
            {
                var s = Start(storm).ReadScenarioTwo()!;
                T.Eq("working-mixed-forest-v2", s.PresetId, "preset");
                T.Eq(2, s.Version, "version");
                T.Eq(new ScenarioTwoSystems(true, true, true, true, 0.25, storm, true), s.Systems, "systems");
                T.Eq(584, s.StartingStems, "starting stems");
                T.Eq(24 * 32, s.Ground!.Moisture.Length, "one moisture letter per cell");
                T.True(s.Ground.Moisture.Contains('D') && s.Ground.Moisture.Contains('F') && s.Ground.Moisture.Contains('W'), "all three classes");
                T.Eq(24 * 32, s.Ground.AspectDegrees.Count, "one aspect per cell");
                var pine = s.Species.Single(p => p.SpeciesId == ScotsPineLive.SpeciesId);
                T.Eq(115, pine.StartingStems, "pine count");
                T.True(pine.Site!.DryPercent == 100 && pine.Site.DryFromGroundShapePercent is > 50 and < 100, "both sources of dry ground are told apart");
            }
            var v1 = WorkingMixedForestPreset.CreateSession().Session.ReadScenarioTwo()!;
            T.True(v1 is { Version: 1, Ground: null, CreationRacks.Count: 0, StartingStems: 720 } && v1.Species.All(p => p.Site is null), "version 1 on flat ground");
            T.True(ForestMakerGenerator.CreateSession(ForestMakerPresets.PureSitka064).Session.ReadScenarioTwo() is null, "no other woodland");
        });

        foreach (var storm in new[] { StormModelVersion.StormFree, StormModelVersion.WindthrowV1 })
            // Forty years, because this seed's first storm comes in year 33.
            T.Add("Scenario 2 hillside 08: four thinning cycles over 40 years, " + storm, () =>
            {
                var c = Start(storm);
                for (int cycle = 0; cycle < 4; cycle++)
                {
                    foreach (var area in c.ReadView().Areas)
                    {
                        var free = area.Trees.Where(t => t.IsLiving && !area.CropTreeIds.Contains(t.TreeId)).OrderByDescending(t => t.DbhCm)
                            .ThenBy(t => t.TreeId, StringComparer.Ordinal).ToArray();
                        T.True(free.Length > 30, "trees to choose from");
                        foreach (var crop in free.Take(2)) c.MarkCrop(Fence(c), area.AreaId, crop.TreeId);
                        foreach (var tree in free.Skip(2).Take(10)) c.AddPending(Fence(c), area.AreaId, tree.TreeId, "Thinning");
                    }
                    ExecutePlan(c);
                    EveryNumberIsFinite(c, "after thinning " + (cycle + 1));
                    for (int year = 0; year < 10; year++) c.Advance(Fence(c), true);
                    EveryNumberIsFinite(c, "year " + (cycle + 1) * 10);
                }
                var view = c.ReadView();
                T.Eq(40, view.Source.EcologicalYear, "forty years");
                T.Eq(4, view.Events.Count(e => e.Areas.Any(a => a.Fells.Count > 0)), "four thinnings");
                // Twenty-four were marked; a few may die in forty years, and a dead tree loses its mark.
                int crops = view.Areas.Sum(a => a.CropTreeIds.Count);
                T.True(crops is >= 16 and <= 24, "crop trees still marked: " + crops);
                T.True(view.Areas.All(a => a.CropTreeIds.All(id => a.Trees.Single(t => t.TreeId == id).IsLiving)), "marked crop trees are alive");
                var living = view.Areas.SelectMany(a => a.Trees).Count(t => t.IsLiving);
                T.True(living is > 150 and < 5000, "a living woodland: " + living);
                var root = (MultiAreaRoot)typeof(MultiAreaContinuation).GetField("root", BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(c)!;
                T.True(root.DeadwoodLifecycle is not null && root.JayWindstorms!.JayMastYears.Count > 0, "deadwood and jays took part");
                T.Eq(storm == StormModelVersion.WindthrowV1 ? "33" : "", string.Join(",", root.JayWindstorms!.Storms.Select(s => s.Year)), "storm years");
                int blownDown = root.Stage4!.Deadwood.Count(d => d.Cause == StormAdapter.WindthrowCause);
                T.True(storm == StormModelVersion.WindthrowV1 ? blownDown > 0 : blownDown == 0, "trees blown down: " + blownDown);
            });

        T.Add("Scenario 2 hillside 09: a new rack keeps its distance from the two that are already there", () =>
        {
            var c = Start();
            foreach (double x in new[] { 10.0, 14, 18, 20, 22, 26, 30, 34, 40, 46, 50 })
                T.Refuses("RackSpacingTooClose", () => c.AssessExtractionRack(Fence(c), x));
            foreach (double x in new[] { 6.0, 54 })
            {
                var cut = c.AssessExtractionRack(Fence(c), x);
                T.Eq(14.0, cut.NearestRackSpacingM!.Value, "distance at " + x);
                T.True(cut.Access is not null && cut.Orders.Count > 0, "assessed at " + x);
            }
            T.Eq(0, c.ReadExecutedExtractionRacks().Count, "the starting racks are not the player's cuts");
            c.QueueExtractionRack(Fence(c), 54);
            ExecutePlan(c);
            T.Eq("54", string.Join(",", c.ReadExecutedExtractionRacks().Select(r => r.CentreXM)), "the player's own rack is recorded");
            T.Eq(2, c.ReadCreationExtractionRacks().Count, "the starting racks stay");
            T.Refuses("RackSpacingTooClose", () => c.AssessExtractionRack(Fence(c), 54));

            var otherCleared = ForestMakerGenerator.CreateSession(Demo1RectangularWoodland.CreateRecipe(60, 80, 3, 0, 0, false, 7),
                MultiAreaModelSelection.Phase2WithEconomy).Session;
            T.Refuses("RackAlreadyCleared", () => otherCleared.AssessExtractionRack(Fence(otherCleared), 6));
        });

        T.Add("Scenario 2 hillside 10: the hillside belongs to version 2 alone and is never offered to a player", () =>
        {
            var v2 = WorkingMixedForestHillsidePreset.Recipe;
            T.True(ForestMakerGenerator.CreateSession(v2).Session.ReadView().Terrain!.Choice == WoodlandTerrainChoice.ScenarioTwoGround, "always on its own ground");
            T.Refuses("TerrainInvalid", () => ForestMakerGenerator.CreateSession(v2 with { Terrain = WoodlandTerrainChoice.ForNewWoodland("RollingHills", 5) }));
            foreach (var other in new[] { WorkingMixedForestPreset.Recipe, ForestMakerPresets.PureSitka064, ForestMakerPresets.PureSitka064 with { PresetId = null } })
                T.Refuses("TerrainInvalid", () => ForestMakerGenerator.Generate(other with { Terrain = WoodlandTerrainChoice.ScenarioTwoGround }));
            T.Refuses("ForestMakerRackClearanceInvalid", () => ForestMakerGenerator.Generate(WorkingMixedForestPreset.Recipe with { ClearExtractionRackCorridors = true }));
            T.Refuses("ForestMakerPresetMismatch", () => ForestMakerGenerator.Generate(v2 with { ClearExtractionRackCorridors = false }));
            T.Refuses("ForestMakerPresetMismatch", () => ForestMakerGenerator.Generate(v2 with { Seed = 5 }));
            T.Refuses("TerrainInvalid", () => WoodlandTerrainChoice.ParsePreset(WoodlandTerrainChoice.ScenarioTwoHillsideWire));
            T.Refuses("TerrainInvalid", () => (WoodlandTerrainChoice.ScenarioTwoGround with { Seed = 5 }).RequireValid());
            T.Refuses("TerrainInvalid", () => (WoodlandTerrainChoice.ScenarioTwoGround with { Ecology = TerrainEcologyVersion.DisplayOnly }).RequireValid());
            T.Eq(5, WoodlandTerrainChoice.Presets.Count, "the selector's shapes");
        });

        T.Add("Scenario 2 hillside 11: the ordinary launch route opens version 2, and version 1 as before", () =>
        {
            string folder = Directory.GetCurrentDirectory();
            Directory.SetCurrentDirectory(Fx.FindP1Root());
            try { LaunchRoute().GetAwaiter().GetResult(); }
            finally { Directory.SetCurrentDirectory(folder); }
        });
    }

    private static async Task LaunchRoute()
    {
        using var page = new Harness();
        JsonNode view = (await page.Call("multi/view"))["view"]!;
        object ViewFence() => new { sessionId = view["sessionId"], source = view["source"], planStateRevision = view["planStateRevision"] };
        async Task<JsonNode> New(string choice, string? presetId, int stormModel, bool systems)
        {
            var reply = await page.Call("multi/woodland/new", new { fence = ViewFence(), choice, presetId, stormModel, economyEnabled = systems,
                standingDeadwood = systems, jayAcornDispersal = systems, confirmDiscardUnsaved = true });
            view = reply["view"]!;
            return reply;
        }
        string Text(JsonNode node, string path) => path.Split('.').Aggregate((JsonNode?)node, (at, key) => at?[key])?.ToString() ?? "(none)";

        await page.Call("multi/scenario-two", null, 409);

        // The page's preset launch sends its own switches; the fixed launch turns every system on itself.
        foreach (var (choice, storm) in new[] { ("preset", 0), ("preset", 1), ("scenario-2", 0), ("scenario-2", 1) })
        {
            var opened = await New(choice, "working-mixed-forest-v2", storm, systems: choice == "preset");
            T.Eq("working-mixed-forest-v2", Text(opened, "recipe.presetId"), choice + " preset");
            T.Eq("ScenarioTwoHillside", Text(opened, "recipe.terrain"), choice + " ground");
            T.Eq("mad-fm-working-mixed-forest-v2", Text(opened, "view.source.experimentId"), choice + " experiment");
            T.Eq(V2ContentHash, Text(opened, "view.source.manifestContentHash"), choice + " stand");
            T.Eq(storm == 1 ? "WindthrowV1" : "StormFree", Text(opened, "recipe.jayWindstorms.stormModel"), choice + " storms");
            var about = await page.Call("multi/scenario-two");
            foreach (string system in new[] { "economyEnabled", "standingDeadwood", "oldAgeDeath", "jayAcornDispersal", "terrainEcology" })
                T.Eq("true", Text(about, "systems." + system), choice + " " + system);
            T.Eq("0.25", Text(about, "systems.backgroundBrowsePressure"), choice + " browse pressure");
            T.Eq(2, about["creationRacks"]!.AsArray().Count, choice + " racks");
            var options = await page.Call("multi/extraction-rack/options", new { fence = ViewFence() });
            var candidates = options["sections"]!.AsArray().SelectMany(s => s!["candidates"]!.AsArray()).ToArray();
            T.Eq("6,54", string.Join(",", candidates.Where(p => (bool)p!["allowed"]!).Select(p => p!["centreXM"]!.ToString())), "racks a player may still cut");
            T.True(candidates.Where(p => !(bool)p!["allowed"]!).All(p => p!["reason"]!.ToString().StartsWith("Too close to the extraction rack", StringComparison.Ordinal)), "plain reasons");
            T.Eq(2, options["racks"]!["atCreation"]!.AsArray().Count, "existing racks are listed");
        }
        // The fixed launch takes storms and nothing else.
        await page.Call("multi/woodland/new", new { fence = ViewFence(), choice = "scenario-2", presetId = "working-mixed-forest-v2",
            economyEnabled = false, jayAcornDispersal = true, confirmDiscardUnsaved = true }, 409);

        foreach (var (choice, preset) in new[] { ("scenario-2", (string?)null), ("preset", "working-mixed-forest-v1") })
        {
            var opened = await New(choice, preset, 0, systems: choice == "preset");
            T.Eq(V1ContentHash, Text(opened, "view.source.manifestContentHash"), choice + " still opens version 1");
            T.Eq("(none)", Text(opened, "recipe.terrain"), choice + " flat");
            var options = await page.Call("multi/extraction-rack/options", new { fence = ViewFence() });
            T.True(options["racks"]!["atCreation"] is null, choice + " lists no starting racks");
            T.True(options["sections"]!.AsArray().SelectMany(s => s!["candidates"]!.AsArray()).All(p => (bool)p!["allowed"]!), choice + " allows every position");
        }
        // The terrain selector never lists the hillside.
        T.True(!(await page.Call("multi/woodland/options")).ToJsonString().Contains("ScenarioTwoHillside", StringComparison.Ordinal), "selector");
    }
}
