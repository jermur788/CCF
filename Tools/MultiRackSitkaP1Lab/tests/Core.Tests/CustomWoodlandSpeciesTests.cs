using SitkaP1.Core.CustomWoodlandBuilder;
using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.NaturalProcesses.Senescence;
using SitkaP1.Core.Saves;
using static SitkaP1.Core.SpeciesWave2.SpeciesMoistureTable;
using static SitkaP1.Core.Tests.Stage5Support;

namespace SitkaP1.Core.Tests;

internal static class CustomWoodlandSpeciesTests
{
    internal static void Register()
    {
        T.Add("CWB species: pure Scots pine", () => CheckStand(Recipe(pine: 100)));
        T.Add("CWB species: pure Downy birch", () => CheckStand(Recipe(birch: 100)));
        T.Add("CWB species: pure Common alder", () => CheckStand(Recipe(alder: 100)));
        T.Add("CWB species: pine and alder", () => CheckStand(Recipe(pine: 37, alder: 63)));
        T.Add("CWB species: all six species", () => CheckStand(Recipe(30, 15, 10, 20, 15, 10)));
        T.Add("CWB species: old saves retain Sitka including standing deadwood", LegacySave);
        T.Add("CWB species: pure Sitka saves unchanged", () => CheckUnchanged(Recipe(sitka: 100)));
        T.Add("CWB species: Sitka, oak and beech saves unchanged", () => CheckUnchanged(Recipe(60, 25, 15)));
    }

    private static ForestMakerRecipe Recipe(int sitka = 0, int oak = 0, int beech = 0,
        int pine = 0, int birch = 0, int alder = 0, int age = 25, int stocking = 800)
    {
        var custom = CustomWoodlandLabels.DefaultRecipe with
        {
            StartAgeYears = age, StockingStemsPerHectare = stocking, EdgeSeedTreeCount = 13,
            SpeciesMix = new SpeciesMixEntry[]
            {
                new(SitkaSpruce, sitka), new(SessileOak, oak), new(EuropeanBeech, beech),
                new(ScotsPine, pine), new(DownyBirch, birch), new(CommonAlder, alder),
            },
        };
        return new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion,
            null, 80, 60, custom.LaneCount, age, stocking, (int)custom.Seed, ForestMakerSpeciesMix.CustomWoodland, 0, 0)
            { CustomWoodland = custom };
    }

    private static string LiveId(string species) => species == EuropeanBeech ? Phase2Species.BeechId : species;

    // IDs are assigned after sorting each lane. Match the builder's positions to the experiment independently of its species lists.
    private static Dictionary<string, GeneratedTree> Requested(ForestMakerResult generated)
    {
        var build = generated.Custom!;
        var positions = build.Stand.Trees.ToDictionary(t => (
            (long)Math.Round((t.Position.X - build.Boundary.MinX) * 1000),
            (long)Math.Round((t.Position.Z - build.Boundary.MinZ) * 1000)));
        return generated.Experiment.Areas.SelectMany(a => a.Trees)
            .ToDictionary(t => t.TreeId, t => positions[(t.XMm, t.YMm)]);
    }

    private static void CheckStand(ForestMakerRecipe recipe)
    {
        var (generated, session) = ForestMakerGenerator.CreateSession(recipe);
        var requested = Requested(generated);
        var stand = generated.Custom!.Stand;
        var mix = recipe.CustomWoodland!.SpeciesMix;
        var speciesOf = Root(session).Phase2!.SpeciesIdOf;
        var before = session.ReadView();
        var woodland = CrownModel.Woodland(before.Areas.SelectMany(a => a.Trees));
        T.Eq(stand.LivingTreeCount, woodland.Length, "all planted and edge trees are alive");
        foreach (var tree in woodland)
            T.Eq(LiveId(requested[tree.TreeId].SpeciesId), speciesOf(tree.TreeId), tree.TreeId);

        foreach (bool edge in new[] { false, true })
        {
            int[] counts = CustomWoodlandStandGenerator.AllocateCounts(mix, edge ? stand.EdgeSeedTreeCount : stand.PlantedStemCount);
            var actual = woodland.Where(t => requested[t.TreeId].IsEdgeSeedTree == edge).Select(t => speciesOf(t.TreeId)).ToArray();
            for (int i = 0; i < mix.Count; i++)
                T.Eq(counts[i], actual.Count(id => id == LiveId(mix[i].SpeciesId)), $"{mix[i].SpeciesId} edge={edge}");
        }

        bool pine = requested.Values.Any(t => t.SpeciesId == ScotsPine);
        bool native = requested.Values.Any(t => t.SpeciesId is DownyBirch or CommonAlder);
        RoundTrip(session, pine, native);
        Advance(session);
        var after = Root(session);
        T.Eq(1, after.EcologicalYear, "advanced one year");
        var next = after.Areas.SelectMany(a => a.State.Trees).ToDictionary(t => t.TreeId);
        var field = session.ReadSiteMoisture();
        var grew = new HashSet<string>();
        foreach (var area in before.Areas)
        {
            var rack = WorkRules.Summarize(area.Trees, area.AreaHa);
            double top = area.Trees.Max(t => (double)t.HeightM);
            foreach (var tree in area.Trees)
            {
                string id = tree.TreeId;
                string species = LiveId(requested[id].SpeciesId);
                T.Eq(species, after.Phase2!.SpeciesIdOf(id), id + " after one year");
                if (species is not (ScotsPine or DownyBirch or CommonAlder)) continue;
                float ci = CrownModel.WoodlandCompetition(tree, woodland).Ci;
                float radius = species == ScotsPine ? ScotsPineAdult.TargetRadiusM(tree.DbhCm, ci)
                    : BirchAlderAdult.TargetRadiusM(species, tree.DbhCm, ci);
                T.Eq(radius, tree.CrownRadiusM, id + " initial crown");
                double? increment = species == ScotsPine
                    ? ScotsPineAdult.Evaluate(tree, rack, top, field).SiteAdjustedDbhIncrementCm
                    : BirchAlderAdult.Evaluate(tree, species, rack, top, field).SiteAdjustedDbhIncrementCm;
                if (!next[id].IsLiving || increment is not > 0) continue;
                T.Eq(tree.DbhCm + (float)increment.Value, next[id].DbhCm, id + " species growth");
                grew.Add(species);
            }
        }
        foreach (string species in new[] { ScotsPine, DownyBirch, CommonAlder })
            if (requested.Values.Any(t => t.SpeciesId == species))
                T.True(grew.Contains(species), species + " has an in-domain survivor");
        RoundTrip(session, pine, native);
    }

    // Reproduce the old builder path, which omitted both species arguments even when the recipe requested them.
    private static MultiAreaContinuation Legacy(ForestMakerResult generated, bool deadwood = false) =>
        new(generated.Experiment, MultiAreaModelSelection.Phase2,
            stage5: ForestMakerGenerator.Stage5For(generated.Recipe, null), phase2: generated.Options,
            genesisRecipe: generated.Recipe, siteMoisture: generated.ResolveSiteMoisture(null),
            customMoisture: generated.CustomMoisture,
            deadwoodModel: deadwood ? DeadwoodModelVersion.SnagDecayV1 : DeadwoodModelVersion.Disabled,
            senescenceModel: deadwood ? SenescenceModelVersion.OldAgeV1 : SenescenceModelVersion.Disabled);

    private static void LegacySave()
    {
        var generated = ForestMakerGenerator.Generate(Recipe(25, pine: 25, birch: 25, alder: 25, age: 45, stocking: 1500));
        var requested = Requested(generated);
        var session = Legacy(generated, deadwood: true);
        T.True(requested.Keys.All(id => Root(session).Phase2!.SpeciesIdOf(id) == SitkaSpruce), "old session used Sitka");
        RoundTrip(session, false, false);
        Advance(session);
        T.True(Root(session).DeadwoodLifecycle!.Active.Any(d =>
            d.SpeciesId == SitkaSpruce && requested[d.TreeId].SpeciesId != SitkaSpruce),
            "the old save records a requested non-Sitka tree as dead Sitka");
        RoundTrip(session, false, false);
    }

    private static void CheckUnchanged(ForestMakerRecipe recipe)
    {
        var (generated, session) = ForestMakerGenerator.CreateSession(recipe);
        var legacy = Legacy(generated);
        T.True(Capture(legacy).SequenceEqual(Capture(session)), "same initial bytes");
        Advance(legacy);
        Advance(session);
        T.True(Capture(legacy).SequenceEqual(Capture(session)), "same bytes after one year");
        RoundTrip(session, false, false);
    }

    private static byte[] Capture(MultiAreaContinuation session, string savedUtc = "2026-01-01T00:00:00Z")
    {
        // Hold the wall clock fixed when comparing otherwise identical saves.
        var save = session.CaptureSave(Fence(session.ReadView()), "Woodland", 1);
        return SaveV3Codec.Encode(save with { Header = save.Header with { SavedUtc = savedUtc } }, Root(session));
    }

    private static void RoundTrip(MultiAreaContinuation session, bool pine, bool native)
    {
        var root = Root(session);
        T.Eq(pine, root.ScotsPine is not null, "pine state");
        T.Eq(native, root.BirchAlder is not null, "birch/alder state");
        var (version, bytes) = session.CaptureSaveBytes(Fence(session.ReadView()), "Woodland", 1);
        T.Eq(SaveV3Format.SchemaVersionV3, version, "save version");
        var decoded = SaveV3Codec.Decode(bytes);
        T.Eq(pine, decoded.Envelope.Blocks.ContainsKey(SaveV3Format.ScotsPineBlockKey), "pine block");
        T.Eq(native, decoded.Envelope.Blocks.ContainsKey(SaveV3Format.BirchAlderBlockKey), "birch/alder block");
        var (restored, _, load) = MultiAreaContinuation.RestoreFromV3(decoded);
        T.True(load.RefusalCode is null, "restore succeeded");
        var loaded = Root(restored).Phase2!;
        foreach (var tree in root.Areas.SelectMany(a => a.State.Trees))
            T.Eq(root.Phase2!.SpeciesIdOf(tree.TreeId), loaded.SpeciesIdOf(tree.TreeId), tree.TreeId + " restored");
        T.True(bytes.SequenceEqual(Capture(restored, decoded.Envelope.Header.SavedUtc)), "stable save bytes at year " + root.EcologicalYear);
    }
}
