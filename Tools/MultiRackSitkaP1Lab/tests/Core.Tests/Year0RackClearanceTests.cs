using SitkaP1.Core;

namespace SitkaP1.Core.Tests;

/// <summary>
/// The Scenario 1 starter stand (40 x 40 m, 2 lanes, pure Sitka, age 25, 1800 stems/ha) leaves the Year-0 extraction
/// rack strip X 18-22 m without stems. Stems outside the strip must be exactly the stems the uncleared generator makes.
/// </summary>
internal static class Year0RackClearanceTests
{
    private const long StripFromMm = 18_000;
    private const long StripToMm = 22_000;

    // The exact recipe from the tutorial lesson 01-reading-releasing.js.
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

    internal static void Register()
    {
        T.Add("year0 rack: only the exact starter shape is recognised", () =>
        {
            T.True(Year0RackClearance.AppliesTo(Starter()), "starter recognised");
            T.True(Year0RackClearance.AppliesTo(Starter() with { Seed = 1_234 }), "seed is not part of the shape");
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

        T.Add("year0 rack: starter has no stem in X 18-22 m and keeps trees on both sides", () =>
        {
            var recipe = Starter().RequireValid();
            var result = ForestMakerGenerator.Generate(recipe);
            T.Eq(2, result.Experiment.Areas.Count, "area count");

            var all = result.Experiment.Areas.SelectMany(a => a.Trees).ToArray();
            T.Eq(0, all.Count(t => t.XMm >= StripFromMm && t.XMm <= StripToMm), "stems inside the strip (both edges inclusive)");
            T.True(all.Any(t => t.XMm < StripFromMm), "stems west of the strip");
            T.True(all.Any(t => t.XMm > StripToMm), "stems east of the strip");
            foreach (var area in result.Experiment.Areas)
                T.True(area.Trees.Count > 0, area.AreaId + " still has trees");

            int living = all.Length;
            T.Eq(living, result.TotalStems, "TotalStems is the actual living count");
            T.True(living < recipe.TotalStems(), "living count below the nominal " + recipe.TotalStems());
            T.Eq(living, result.Lanes.Sum(l => l.TotalStems), "lane summaries add up");
        });

        T.Add("year0 rack: cleared stems are exactly the control stems inside the strip; the rest are unmoved", () =>
        {
            var recipe = Starter().RequireValid();
            var control = ForestMakerGenerator.Generate(recipe, clearYear0RackCorridor: false);
            var cleared = ForestMakerGenerator.Generate(recipe, clearYear0RackCorridor: true);
            var normal = ForestMakerGenerator.Generate(recipe);

            T.Eq(cleared.ContentHash, normal.ContentHash, "Generate(recipe) applies the clearance to the starter");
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
            T.Eq(126, cleared.Experiment.Areas[0].Trees.Count, "rack A living count");
            T.Eq(126, cleared.Experiment.Areas[1].Trees.Count, "rack B living count");
        });

        T.Add("year0 rack: zero drift for presets and non-starter recipes", () =>
        {
            T.Eq(ForestMakerTests.PinnedPrimaryPresetContentHash,
                ForestMakerGenerator.Generate(ForestMakerPresets.SitkaEdgeBroadleaves064).ContentHash, "primary preset hash");
            T.Eq(ForestMakerTests.PinnedPureSitkaPresetContentHash,
                ForestMakerGenerator.Generate(ForestMakerPresets.PureSitka064).ContentHash, "pure Sitka preset hash");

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
