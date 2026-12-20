using SitkaP1.Core.CustomWoodlandBuilder;
using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Opt-in matrix/fuzz probe for custom builder recipes (run with <c>--builder-seat-fuzz [count] [start]</c>). Every
/// recipe it tries is one the builder form accepts: it passes the same Core validation the server applies before it
/// generates a stand. It prints each refusal from <see cref="ForestMakerGenerator.Generate(ForestMakerRecipe)"/> with
/// the exact recipe, so a failing case can be pinned as an ordinary regression test.
/// </summary>
internal static class BuilderSeatFuzz
{
    private static readonly string[] Species =
    {
        SpeciesMoistureTable.SitkaSpruce, SpeciesMoistureTable.SessileOak, SpeciesMoistureTable.EuropeanBeech,
        SpeciesMoistureTable.ScotsPine, SpeciesMoistureTable.DownyBirch, SpeciesMoistureTable.CommonAlder,
    };

    private static readonly List<string> Rejections = new();

    // Steps per metre for drawn dimensions: 2 (0.5 m, the corner inputs' step) by default; BUILDER_FUZZ_RESOLUTION=10 draws 0.1 m.
    private static readonly double Resolution =
        double.TryParse(Environment.GetEnvironmentVariable("BUILDER_FUZZ_RESOLUTION"), out double r) && r > 0 ? r : 2;

    internal static int Run(int count, int start)
    {
        int tried = 0, invalid = 0, generated = 0;
        var refusals = new List<string>();
        for (int caseIndex = start; caseIndex < start + count; caseIndex++)
        {
            var rng = new Random(caseIndex);
            ForestMakerRecipe? recipe = Draw(rng, out string description);
            tried++;
            if (recipe is null) { invalid++; continue; }
            try
            {
                var result = ForestMakerGenerator.Generate(recipe);
                generated++;
                if (result.TotalStems <= 0) refusals.Add($"case {caseIndex}: zero stems — {description}");
            }
            catch (P1Refusal refusal)
            {
                refusals.Add($"case {caseIndex}: {refusal.Code}: {refusal.Message} — {description}");
            }
        }
        foreach (string line in refusals) Console.WriteLine("REFUSED " + line);
        if (Environment.GetEnvironmentVariable("FUZZ_VERBOSE") == "1")
            foreach (var g in Rejections.GroupBy(r => r.Length > 60 ? r[..60] : r).OrderByDescending(g => g.Count()).Take(12))
                Console.WriteLine($"rejected x{g.Count()}: {g.Key}");
        Console.WriteLine($"builder seat fuzz: {tried} drawn, {invalid} rejected by builder validation, {generated} generated, {refusals.Count} refused");
        return refusals.Count == 0 ? 0 : 1;
    }

    /// <summary>One random recipe that the builder accepts, or null when builder validation rejects the draw.</summary>
    internal static ForestMakerRecipe? Draw(Random rng, out string description)
    {
        double Half(double min, double max) => Math.Round((min + rng.NextDouble() * (max - min)) * Resolution) / Resolution;
        int racks = rng.Next(2, 9);
        int template = rng.Next(4);
        double width = Half(30, 120), depth = Half(30, 120);
        bool corners = rng.Next(4) == 0;
        var cornerSet = corners ? new CornerAdjustments(Half(0, 8), Half(0, 8), Half(0, 8), Half(0, 8)) : default;
        WoodlandShapeSpec shape = template switch
        {
            0 => WoodlandShapeSpec.Rectangle(width, depth, cornerSet),
            1 => WoodlandShapeSpec.LShape(width, depth, Half(width * 0.3, width * 0.9), Half(depth * 0.2, depth * 0.8), cornerSet),
            2 => WoodlandShapeSpec.TaperedWedge(width, Half(30, width), depth, cornerSet),
            _ => WoodlandShapeSpec.AngledStreamEdge(width, depth, Half(-20, 20), cornerSet),
        };
        int stocking = rng.Next(3) switch { 0 => 500 + 50 * rng.Next(10), 1 => 2500 + 50 * rng.Next(11), _ => 500 + 50 * rng.Next(51) };
        int mixSize = rng.Next(1, 7);
        var chosen = Species.OrderBy(_ => rng.Next()).Take(mixSize).ToArray();
        var weights = chosen.Select(_ => rng.Next(1, 10)).ToArray();
        int sum = weights.Sum();
        var percents = weights.Select(w => (double)(w * 100 / sum)).ToArray();
        percents[0] += 100 - percents.Sum();
        var mix = Species.Select(id => new SpeciesMixEntry(id, Array.IndexOf(chosen, id) is int at and >= 0 ? percents[at] : 0.0)).ToArray();
        var pattern = rng.Next(4) switch
        {
            0 => MoisturePatternSpec.Uniform(SiteMoistureClass.FreshMoistMineral),
            1 => MoisturePatternSpec.RidgeAndSlope(),
            2 => MoisturePatternSpec.StreamCorridor(),
            _ => MoisturePatternSpec.WetHollowBogPocket(),
        };
        int edge = rng.Next(3) == 0 ? rng.Next(0, 201) : 0;
        int age = 10 + rng.Next(51);
        int seed = 1 + rng.Next(100_000_000);
        bool clear = rng.Next(2) == 0;
        var custom = new CustomWoodlandRecipe(shape, racks, pattern, Array.Empty<MoisturePaintOverride>(),
            DeerBrowsePreset.Standard, mix, age, stocking, edge, (ulong)seed);
        description = $"template {shape.Template} w {width} d {depth} arm/south {shape.ArmWidthM}/{shape.SouthWidthM}/{shape.NorthWidthM} " +
            $"armDepth {shape.ArmDepthM} slant {shape.StreamSlantM} corners {cornerSet} racks {racks} stocking {stocking} " +
            $"edge {edge} age {age} seed {seed} pattern {pattern.Kind} clear {clear} mix [{string.Join(",", mix.Select(m => m.SpeciesId + ":" + m.Percent))}]";
        var errors = CustomWoodlandBuilder.CustomWoodlandBuilder.Validate(custom);
        if (errors.Count > 0) { Rejections.Add(errors[0]); return null; }
        CustomWoodlandBuild build;
        try { build = CustomWoodlandBuilder.CustomWoodlandBuilder.Build(custom); }
        catch (ArgumentException) { return null; }
        var recipe = new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null,
            (int)Math.Ceiling(build.Boundary.WidthM), (int)Math.Ceiling(build.Boundary.LengthM), racks, age, stocking, seed,
            ForestMakerSpeciesMix.CustomWoodland, 0, 0) { CustomWoodland = custom };
        if (clear && recipe.CanClearCustomRacks) recipe = recipe with { ClearExtractionRackCorridors = true };
        try { recipe.RequireValid(); }
        catch (P1Refusal) { return null; }
        return recipe;
    }
}
