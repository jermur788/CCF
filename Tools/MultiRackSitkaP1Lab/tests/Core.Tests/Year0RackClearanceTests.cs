using SitkaP1.Core;
using SitkaP1.Core.Saves;

namespace SitkaP1.Core.Tests;

/// <summary>
/// The Scenario 1 starter stand (40 x 40 m, 2 lanes, pure Sitka, age 25, 1800 stems/ha, seed 20261130) leaves the Year-0
/// extraction rack strip X 18-22 m without stems when it is newly created. The clearance is a persisted recipe opt-in
/// (ClearYear0RackCorridor), so a save made before the opt-in existed still regenerates its original 288-tree genesis.
/// Stems outside the strip must be exactly the stems the uncleared generator makes.
/// </summary>
internal static class Year0RackClearanceTests
{
    private const long StripFromMm = 18_000;
    private const long StripToMm = 22_000;

    private const string LegacyStarterRecipeHash = "04a4936e32b69e519449b2964606009433caae19b5cb0b4e73784a3e5619ce04";
    private const string LegacyStarterContentHash = "5aece0857ee5fe342ad76d2cc9a6c3d05f13fa0ac5c6345c19b2f042901e55f5";
    private const string ClearedStarterContentHash = "a5fd5dc11da6a6d5bcd8bcd4033d6f09d52a4002e40ec437de64ac3aea24ab85";
    private const string FlaggedStarterContentHash = "a26e7517d3f28e4503bff2c5c0d9317dc7da85b64d45236d48d789f118f052d2";
    private const string OtherSeedContentHash = "36cb19e0c4985f2c573fcb558c3233abf2569b195d1059bac8f433b28d3f3af5";

    // The exact recipe from the tutorial lesson 01-reading-releasing.js, without the persisted opt-in (an old recipe).
    private static ForestMakerRecipe Starter(int seed = 20261130) => new(
        GeneratorId: ForestMakerBounds.GeneratorId,
        GeneratorVersion: ForestMakerBounds.GeneratorVersion,
        PresetId: null,
        WidthM: 40,
        LengthM: 40,
        LaneCount: 2,
        StartAgeYears: 25,
        StemsPerHa: 1_800,
        Seed: seed,
        SpeciesMix: ForestMakerSpeciesMix.PureSitka,
        OakPercent: 0,
        BeechPercent: 0);

    private static IReadOnlyList<(long X, long Y, int Age, long Dbh, long Height, string Species)> Stems(ForestMakerResult result) =>
        result.Experiment.Areas
            .SelectMany(a => a.Trees)
            .Select(t => (t.XMm, t.YMm, t.AgeYears, t.DbhMm, t.HeightMm,
                result.Options.GenesisSpecies.TryGetValue(t.TreeId, out string? species) ? species : "sitka"))
            .ToArray();

    private static int StemsInStrip(ForestMakerResult result) =>
        result.Experiment.Areas.SelectMany(a => a.Trees).Count(t => t.XMm >= StripFromMm && t.XMm <= StripToMm);

    /// <summary>
    /// Builds a session straight from a generated result, the way a pre-opt-in build did (no CreateSession), so the
    /// genesis recipe is exactly what <paramref name="generated"/> carries.
    /// </summary>
    private static MultiAreaContinuation SessionFrom(ForestMakerResult generated)
    {
        var models = MultiAreaModelSelection.Phase2;
        return new MultiAreaContinuation(
            generated.Experiment,
            models,
            stage4: null,
            stage5: ForestMakerGenerator.Stage5For(generated.Recipe, null),
            phase2: generated.Options,
            economy: null,
            genesisRecipe: generated.Recipe,
            scotsPine: generated.ScotsPineGenesis(),
            birchAlder: generated.BirchAlderGenesis(),
            siteMoisture: generated.ResolveSiteMoisture(null),
            customMoisture: generated.CustomMoisture);
    }

    private static (SaveV3Decoded Decoded, int RestoredTrees, string? Refusal) SaveAndRestore(MultiAreaContinuation session)
    {
        var view = session.ReadView();
        var (_, bytes) = session.CaptureSaveBytes(new MultiAreaFence(view.SessionId, view.Source, view.PlanStateRevision),
            "Year-0 rack clearance", 1);
        var decoded = SaveV3Codec.Decode(bytes);
        var (_, _, load) = MultiAreaContinuation.RestoreFromV3(decoded);
        return (decoded, load.View.Areas.Sum(a => a.Trees.Count), load.RefusalCode);
    }

    internal static void Register()
    {
        T.Add("year0 rack: only the exact starter (shape and seed) is recognised", () =>
        {
            T.True(Year0RackClearance.AppliesTo(Starter()), "starter recognised");
            T.True(!Year0RackClearance.AppliesTo(Starter() with { Seed = 1_234 }), "another seed is not the starter");
            T.True(!Year0RackClearance.AppliesTo(Starter() with { StartAgeYears = 30 }), "age 30");
            T.True(!Year0RackClearance.AppliesTo(Starter() with { StartAgeYears = 50, StemsPerHa = 900 }), "age 50 / 900");
            T.True(!Year0RackClearance.AppliesTo(Starter() with { StemsPerHa = 2_500 }), "stocking");
            T.True(!Year0RackClearance.AppliesTo(Starter() with { LaneCount = 4 }), "lane count");
            T.True(!Year0RackClearance.AppliesTo(Starter() with { WidthM = 60 }), "width");
            T.True(!Year0RackClearance.AppliesTo(Starter() with { LengthM = 60 }), "length");
            T.True(!Year0RackClearance.AppliesTo(Starter() with { SpeciesMix = ForestMakerSpeciesMix.SitkaPlusEdgeBroadleaves }), "mix");
            T.True(!Year0RackClearance.AppliesTo(ForestMakerPresets.SitkaEdgeBroadleaves064), "primary preset");
            T.True(!Year0RackClearance.AppliesTo(ForestMakerPresets.PureSitka064), "pure Sitka preset");
        });

        T.Add("year0 rack: legacy starter recipe keeps its hash and regenerates the original 288 trees", () =>
        {
            var legacy = Starter().RequireValid();
            T.True(!legacy.ClearYear0RackCorridor, "an old recipe has the opt-in off");
            T.Eq(LegacyStarterRecipeHash, legacy.RecipeHash(), "legacy starter recipe hash is unchanged");

            var result = ForestMakerGenerator.Generate(legacy);
            T.Eq(288, result.TotalStems, "legacy genesis keeps the nominal count");
            T.Eq(LegacyStarterContentHash, result.ContentHash, "legacy genesis content hash");
            T.True(StemsInStrip(result) > 0, "legacy genesis still has stems in X 18-22 m");
        });

        T.Add("year0 rack: a new starter session opts in, is cleared and carries the flag", () =>
        {
            var (generated, session) = ForestMakerGenerator.CreateSession(Starter());
            T.True(generated.Recipe.ClearYear0RackCorridor, "the session recipe carries the opt-in");
            T.True(session.ReadView().Areas.Count == 2, "two racks in the session");
            T.Eq(252, generated.TotalStems, "starter living count after clearing (288 - 36)");
            T.Eq(0, StemsInStrip(generated), "no stems in X 18-22 m");
            T.Eq(126, generated.Experiment.Areas[0].Trees.Count, "rack A living count");
            T.Eq(126, generated.Experiment.Areas[1].Trees.Count, "rack B living count");
            // The experiment id is derived from the recipe hash, so the flagged recipe has its own id and content hash even
            // though the stems are identical to the unflagged clearing (same stems => the "stems only" hash below).
            T.Eq(ClearedStarterContentHash, ForestMakerGenerator.Generate(Starter(), clearYear0RackCorridor: true).ContentHash,
                "stem-for-stem cleared genesis under the unflagged recipe id");
            T.Eq(FlaggedStarterContentHash, generated.ContentHash, "flagged cleared starter content hash");
            T.True(generated.Recipe.RecipeHash() != LegacyStarterRecipeHash, "cleared recipe has its own hash");
            foreach (var area in generated.Experiment.Areas)
                T.True(area.Trees.Any(t => t.XMm < StripFromMm) || area.Trees.Any(t => t.XMm > StripToMm), area.AreaId + " still has trees");
            var all = generated.Experiment.Areas.SelectMany(a => a.Trees).ToArray();
            T.True(all.Any(t => t.XMm < StripFromMm), "stems west of the strip");
            T.True(all.Any(t => t.XMm > StripToMm), "stems east of the strip");
            T.Eq(generated.TotalStems, generated.Lanes.Sum(l => l.TotalStems), "lane summaries add up");
        });

        T.Add("year0 rack: cleared stems are exactly the control stems inside the strip; the rest are unmoved", () =>
        {
            var recipe = Starter().RequireValid();
            var control = ForestMakerGenerator.Generate(recipe, clearYear0RackCorridor: false);
            var cleared = ForestMakerGenerator.Generate(recipe, clearYear0RackCorridor: true);

            T.Eq(recipe.TotalStems(), control.TotalStems, "control keeps the nominal count");

            var controlStems = Stems(control);
            var clearedStems = Stems(cleared);
            var expectedKept = controlStems.Where(s => s.X < StripFromMm || s.X > StripToMm).ToArray();
            var expectedRemoved = controlStems.Where(s => s.X >= StripFromMm && s.X <= StripToMm).ToArray();

            T.True(expectedRemoved.Length > 0, "the control has stems in the strip to remove");
            T.Eq(controlStems.Count, clearedStems.Count + expectedRemoved.Length, "cleared + removed == control");
            T.Eq(expectedKept.Length, clearedStems.Count, "cleared count equals control stems outside the strip");

            // Same multiset of (position, age, size, species): nothing shifted, re-selected or re-sized.
            var keptSorted = expectedKept.OrderBy(s => s.Y).ThenBy(s => s.X).ToArray();
            var clearedSorted = clearedStems.OrderBy(s => s.Y).ThenBy(s => s.X).ToArray();
            for (int i = 0; i < keptSorted.Length; i++)
                T.Eq(keptSorted[i], clearedSorted[i], "retained stem " + i);

            T.Eq(288, control.TotalStems, "starter nominal count");
            T.Eq(36, expectedRemoved.Length, "stems removed from the strip");
            T.Eq(252, cleared.TotalStems, "starter living count after clearing (288 - 36)");
        });

        T.Add("year0 rack: an old-equivalent starter save (opt-in absent, 288 trees) still restores", () =>
        {
            var generated = ForestMakerGenerator.Generate(Starter());
            T.Eq(288, generated.TotalStems, "old-equivalent genesis has 288 trees");
            var (decoded, restoredTrees, refusal) = SaveAndRestore(SessionFrom(generated));
            T.True(refusal is null, "no refusal restoring the old-equivalent save, got " + refusal);
            T.True(!decoded.GenesisRecipe!.Recipe.ClearYear0RackCorridor, "the saved recipe has no opt-in");
            T.Eq(LegacyStarterRecipeHash, decoded.GenesisRecipe.Recipe.RecipeHash(), "the saved recipe hash is the legacy hash");
            T.Eq(288, restoredTrees, "restored tree count");
        });

        T.Add("year0 rack: a new cleared starter save restores with the opt-in and 252 trees", () =>
        {
            var (_, session) = ForestMakerGenerator.CreateSession(Starter());
            var (decoded, restoredTrees, refusal) = SaveAndRestore(session);
            T.True(refusal is null, "no refusal restoring the cleared save, got " + refusal);
            T.True(decoded.GenesisRecipe!.Recipe.ClearYear0RackCorridor, "the restored recipe still carries the opt-in");
            T.Eq(252, restoredTrees, "restored tree count");
        });

        T.Add("year0 rack: other seeds of the same shape are untouched", () =>
        {
            var other = Starter(1_234).RequireValid();
            T.True(!Year0RackClearance.AppliesTo(other), "seed 1234 is not the starter");
            var generated = ForestMakerGenerator.Generate(other);
            var (sessionResult, _) = ForestMakerGenerator.CreateSession(other);
            T.Eq(288, generated.TotalStems, "Generate keeps all 288 trees");
            T.Eq(288, sessionResult.TotalStems, "CreateSession keeps all 288 trees");
            T.True(!sessionResult.Recipe.ClearYear0RackCorridor, "CreateSession does not opt in");
            T.Eq(OtherSeedContentHash, generated.ContentHash, "seed 1234 content hash");
            T.Eq(OtherSeedContentHash, sessionResult.ContentHash, "seed 1234 session content hash");
            T.Refuses("ForestMakerRackClearanceInvalid", () => (other with { ClearYear0RackCorridor = true }).RequireValid());
        });

        T.Add("year0 rack: the opt-in round-trips through canonical bytes and old bytes still decode", () =>
        {
            var legacy = Starter().RequireValid();
            var legacyBytes = legacy.CanonicalBytes();
            T.True(!System.Text.Encoding.UTF8.GetString(legacyBytes).Contains("clearYear0RackCorridor"), "legacy bytes have no flag key");
            T.Eq(legacy, ForestMakerRecipe.Decode(legacyBytes), "old canonical bytes still decode");

            var cleared = (legacy with { ClearYear0RackCorridor = true }).RequireValid();
            var clearedBytes = cleared.CanonicalBytes();
            T.True(System.Text.Encoding.UTF8.GetString(clearedBytes).EndsWith(",\"clearYear0RackCorridor\":true}", StringComparison.Ordinal),
                "the flag is appended last");
            var decoded = ForestMakerRecipe.Decode(clearedBytes);
            T.Eq(cleared, decoded, "cleared recipe round-trips");
            T.True(decoded.ClearYear0RackCorridor, "decoded flag is true");

            // The opt-in is only legal on the exact starter, and a false value is not canonical.
            T.Refuses("ForestMakerRackClearanceInvalid", () =>
                (ForestMakerPresets.PureSitka064 with { ClearYear0RackCorridor = true }).RequireValid());
            string falseText = System.Text.Encoding.UTF8.GetString(clearedBytes).Replace("\"clearYear0RackCorridor\":true", "\"clearYear0RackCorridor\":false");
            T.Refuses("ForestMakerRecipeNotCanonical", () => ForestMakerRecipe.Decode(System.Text.Encoding.UTF8.GetBytes(falseText)));
        });

        T.Add("year0 rack: zero drift for presets and non-starter recipes", () =>
        {
            T.Eq("d79fabccf3a9447666c436a08c04895c58934fde19c5b5aaf072103612ae4fde",
                ForestMakerGenerator.Generate(ForestMakerPresets.SitkaEdgeBroadleaves064).ContentHash, "primary preset hash");
            T.Eq("de0eb3f63d13423336348d3cd4f398b9c4f6ce23d77578e902c25960265a5945",
                ForestMakerGenerator.Generate(ForestMakerPresets.PureSitka064).ContentHash, "pure Sitka preset hash");
            T.Eq(ForestMakerTests.PinnedPrimaryPresetContentHash,
                ForestMakerGenerator.Generate(ForestMakerPresets.SitkaEdgeBroadleaves064).ContentHash, "primary preset pinned");
            T.Eq(ForestMakerTests.PinnedPureSitkaPresetContentHash,
                ForestMakerGenerator.Generate(ForestMakerPresets.PureSitka064).ContentHash, "pure Sitka preset pinned");

            foreach (var other in new[]
            {
                Starter() with { StartAgeYears = 30, StemsPerHa = 2_500 },
                Starter() with { StartAgeYears = 50, StemsPerHa = 900 },
            })
            {
                other.RequireValid();
                var normal = ForestMakerGenerator.Generate(other);
                var control = ForestMakerGenerator.Generate(other, clearYear0RackCorridor: false);
                T.Eq(control.ContentHash, normal.ContentHash, "non-starter content hash");
                T.Eq(other.TotalStems(), normal.TotalStems, "non-starter keeps the nominal count");
                T.True(Stems(normal).Any(s => s.X >= StripFromMm && s.X <= StripToMm), "non-starter keeps stems at X 18-22 m");
            }
        });
    }
}
