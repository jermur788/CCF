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
            // 14.0 m minimum management rack (owner decision, 11 December 2026): 8 racks need at least 112 m. 120 x 120 m is
            // over the 3,000-stem recipe cap, so the large size is 112 x 120 m (every rack exactly 14.0 m).
            new("Large", 112, 120, 8),
            // The floor rack boundaries of these two land on cell centres, so they rely on the Demo 1 ownership rule. They are
            // 8-rack widths that keep every rack at the 14.0 m minimum (8 racks need >= 112 m) and still hit each kind of
            // centre: 113 m / 8 puts boundary 1 on a micro-cell centre (14,125 mm); 114 m / 8 puts boundary 5 on a light-cell
            // centre (71,250 mm). The earlier 33/30 m and 57/58 m / 8 sizes are now refused for every Demo 1 recipe, new or
            // saved (CheckRecipeValidation, CheckBoundaryOwnershipRule).
            new("Micro-centre boundary", 113, 40, 8),
            new("Light-centre boundary", 114, 30, 8),
        ];

        foreach (var size in sizes)
        {
            runner.Add($"{size.Name}: deterministic genesis, rack membership and composition", () => CheckGenesis(size));
            runner.Add($"{size.Name}: surround and no gateway overlap", () => CheckSurround(size));
            runner.Add($"{size.Name}: pure-forestry defaults and ten deterministic years", () => CheckSimulation(size));
        }

        runner.Add("Ten years without mature edge trees", () => CheckSimulation(sizes[0], edges: false));
        runner.Add("Typed recipe refusals and the near-cap boundary", CheckRecipeValidation);
        runner.Add("Universal matrix: N = 2..8 over 30-120 m (14 m rule, N - 1 tree-free corridors, entrance on a corridor)",
            CheckUniversalRackMatrix);
        runner.Add("A Demo 1 save made under the earlier 7.0 m rule is refused with a clear message; a 14.0 m save still loads",
            CheckSevenMetreEraSaveRefused);
        runner.Add("Mature-edge opt-in is refused for custom woodlands, other mixes and presets", CheckMatureEdgeValidation);
        runner.Add("Boundary ownership: every 14 m-valid width and rack count generates with each cell in one rack; the rest refuse",
            CheckBoundaryOwnershipAcrossRange);
        runner.Add("Boundary ownership is deterministic, western, and absent from legacy recipes", CheckBoundaryOwnershipRule);
        runner.Add("Mature-edge key is append-only and canonical in both decoders", CheckCanonicalRecipe);
        runner.Add("Save v3 restores advanced woodland with mature edge trees", () => CheckSaveRestore(edges: true));
        runner.Add("Save v3 restores advanced woodland without mature edge trees", () => CheckSaveRestore(edges: false));
        runner.Add("Surround derives across every in-range rectangle and rack count", SurroundTests.CheckAllSizes);
        runner.Add("Surround fits custom setback and gateway widths", SurroundTests.CheckCustomGeometry);
        runner.Add("Surround refuses invalid bounds, setbacks and gateway widths", SurroundTests.CheckInvalidInputs);

        return runner.Run();
    }

    private static ForestMakerRecipe Recipe(Size size, bool edges, int seed = Seed) =>
        Demo1RectangularWoodland.CreateRecipe(size.Width, size.Length, size.Racks, OakPercent, BeechPercent, edges, seed);

    /// <summary>
    /// A Demo 1 recipe as saved before the extraction-corridor opt-in existed: the same fields as
    /// <see cref="Demo1RectangularWoodland.CreateRecipe"/> but without <c>ClearExtractionRackCorridors</c>, so it plants the
    /// full nominal stocking. It is still a Demo 1 recipe, so racks under 14.0 m are refused (the 14.0 m save-load rule).
    /// </summary>
    private static ForestMakerRecipe LegacyRecipe(Size size, bool edges, int seed = Seed) =>
        new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null,
            size.Width, size.Length, size.Racks, Demo1RectangularWoodland.StartAgeYears, Demo1RectangularWoodland.StemsPerHa,
            seed, ForestMakerSpeciesMix.CustomSplit, OakPercent, BeechPercent)
        {
            IncludeMatureEdgeBroadleaves = edges,
            RectangularBoundaryCellOwnership = true,
        }.RequireValid();

    /// <summary>Nominal (gross) stocking, rounded half up, as the recipe quota uses.</summary>
    private static int GrossStems(int width, int length) => (width * length * 2_100 + 5_000) / 10_000;

    /// <summary>
    /// Living stems the engine actually plants after the 4.0 m extraction corridors drop their stems (seed 20261210, 25 % oak,
    /// 15 % beech). Keyed by width, length, racks and the mature-edge option. Gross stocking is in the comment.
    /// </summary>
    private static readonly Dictionary<(int Width, int Length, int Racks, bool Edges), int> ClearedStems = new()
    {
        [(40, 40, 2, false)] = 299, [(40, 40, 2, true)] = 298,        // gross 336
        [(60, 80, 3, false)] = 860, [(60, 80, 3, true)] = 858,        // gross 1,008
        [(80, 80, 5, false)] = 1_035, [(80, 80, 5, true)] = 1_034,    // gross 1,344
        [(112, 120, 8, false)] = 2_001, [(112, 120, 8, true)] = 2_001, // gross 2,822
        [(113, 40, 8, false)] = 674, [(113, 40, 8, true)] = 672,      // gross 949
        [(114, 30, 8, false)] = 508, [(114, 30, 8, true)] = 507,      // gross 718
    };

    /// <summary>
    /// Checks a corridor stand against the same recipe without corridors: the racks are identical, no stem stands inside
    /// any 4.0 m corridor centred on an interior owned rack boundary, and the stems that remain are exactly the legacy
    /// stems outside the corridors (dropped stems are not replaced elsewhere). Every rack keeps at least one stem.
    /// The corridor is closed: the engine documents a stem exactly 2.0 m from the centre line as inside
    /// (Year0RackLayoutResult.IsInsideUnplantedRack), e.g. 52 m / 6 racks drops a stem at x = 19,333 mm beside 17,333 mm.
    /// </summary>
    private static void CheckCorridorClearing(ForestMakerResult cleared, ForestMakerResult legacy, ForestMakerRecipe recipe,
        string where)
    {
        long widthMm = recipe.WidthM * 1_000L;
        int racks = recipe.LaneCount;
        long halfCorridorMm = (long)Math.Round(Year0RackClearance.Demo1CorridorWidthM * 1_000.0 / 2.0);
        Equal(2_000L, halfCorridorMm, $"{where}: corridors are 4.0 m wide");
        var centres = Enumerable.Range(1, racks - 1)
            .Select(i => ForestMakerGenerator.LaneBoundaryMm(widthMm, racks, i, westernRackOwnsCentredCells: true)).ToArray();
        var layout = Year0RackClearance.LayoutFor(recipe);
        Check(layout is not null, $"{where}: the corridor recipe has a corridor layout");
        Equal(racks - 1, layout!.Records.Count, $"{where}: one corridor per shared rack boundary");

        Equal(legacy.Experiment.Areas.Count, cleared.Experiment.Areas.Count, $"{where}: same rack count as the legacy recipe");
        for (int i = 0; i < racks; i++)
        {
            Check(cleared.Experiment.Areas[i].PolygonMm.SequenceEqual(legacy.Experiment.Areas[i].PolygonMm),
                $"{where}: rack {i} polygon matches the legacy recipe");
            Check(cleared.Experiment.Areas[i].Trees.Count > 0, $"{where}: rack {i} keeps stems beside its corridors");
        }

        var clearedTrees = cleared.Experiment.Areas.SelectMany(area => area.Trees).ToArray();
        foreach (var tree in clearedTrees)
        {
            Check(centres.All(centre => Math.Abs(tree.XMm - centre) > halfCorridorMm),
                $"{where}: stem {tree.TreeId} at x={tree.XMm} mm is outside every corridor");
            Check(!layout.IsInsideUnplantedRack(tree.XMm / 1_000.0, tree.YMm / 1_000.0, 0.0),
                $"{where}: stem {tree.TreeId} is outside the engine's corridor layout");
        }

        var expected = legacy.Experiment.Areas.SelectMany(area => area.Trees)
            .Where(tree => centres.All(centre => Math.Abs(tree.XMm - centre) > halfCorridorMm))
            .Select(tree => (tree.XMm, tree.YMm, tree.AgeYears)).ToHashSet();
        Check(expected.SetEquals(clearedTrees.Select(tree => (tree.XMm, tree.YMm, tree.AgeYears))),
            $"{where}: remaining stems are exactly the legacy stems outside the corridors");
        Check(clearedTrees.Length < legacy.TotalStems, $"{where}: corridors drop stems");
    }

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
            Check(recipe.ClearExtractionRackCorridors, "New Demo 1 recipes carry the extraction-corridor opt-in");
            Equal(GrossStems(size.Width, size.Length), recipe.TotalStems(), "Gross stocking quota at matrix size");
            Equal(ClearedStems[(size.Width, size.Length, size.Racks, edges)], generated.TotalStems,
                "Exact living stocking at matrix size after corridor clearing");
            var legacy = ForestMakerGenerator.Generate(LegacyRecipe(size, edges));
            Equal(GrossStems(size.Width, size.Length), legacy.TotalStems, "Exact gross stocking on the legacy no-corridor recipe");
            CheckCorridorClearing(generated, legacy, recipe, $"{size.Name}, edges {edges}");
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
        // 14.0 m minimum management rack (owner decision, 11 December 2026): width / racks below 14.0 m is refused for every
        // new recipe, including the earlier 7.0 m-valid 100 m / 8 and 60 m / 5 layouts and the old 33 m and 30 m / 8 fixtures.
        Refuses("ForestMakerRackCorridorsTooNarrow", () => Make(width: 100, length: 120, lanes: 8));
        Refuses("ForestMakerRackCorridorsTooNarrow", () => Make(width: 60, length: 80, lanes: 5));
        Refuses("ForestMakerRackCorridorsTooNarrow", () => Make(width: 33, lanes: 8));
        Refuses("ForestMakerRackCorridorsTooNarrow", () => Make(width: 30, length: 30, lanes: 8));
        // The bounds keep their own refusal codes ahead of the rack-width rule.
        Refuses("ForestMakerLaneCountOutOfRange", () => Make(width: 60, lanes: 9));
        Refuses("ForestMakerWidthOutOfRange", () => Make(width: 29, lanes: 8));
        // Exactly at the threshold: 3 racks need 42 m, 4 need 56 m, ..., 8 need 112 m (every rack exactly 14,000 mm); one metre
        // narrower is refused. Two racks are never refused inside the 30-120 m range (30 / 2 = 15 m).
        foreach (var (racks, minWidth) in new[] { (3, 42), (4, 56), (5, 70), (6, 84), (7, 98), (8, 112) })
        {
            var atLimit = Make(width: minWidth, lanes: racks);
            for (int i = 0; i < racks; i++)
                Equal(14_000L, ForestMakerGenerator.LaneBoundaryMm(minWidth * 1_000L, racks, i + 1, westernRackOwnsCentredCells: true)
                    - ForestMakerGenerator.LaneBoundaryMm(minWidth * 1_000L, racks, i, westernRackOwnsCentredCells: true),
                    $"{minWidth} m / {racks}: rack {i} is exactly the 14.0 m minimum");
            var generatedAtLimit = ForestMakerGenerator.Generate(atLimit);
            Check(generatedAtLimit.Experiment.Areas.All(area => area.Trees.Count > 0), $"{minWidth} m / {racks}: every rack keeps stems");
            Refuses("ForestMakerRackCorridorsTooNarrow", () => Make(width: minWidth - 1, lanes: racks));
            Equal(racks, Year0RackClearance.MaxValidRacks(minWidth), $"{minWidth} m: the rack cap is {racks}");
            Equal(racks - 1, Year0RackClearance.MaxValidRacks(minWidth - 1), $"{minWidth - 1} m: the rack cap is {racks - 1}");
        }
        Check(Make(width: ForestMakerBounds.MinSideM, lanes: 2).ClearExtractionRackCorridors, "2 racks fit corridors at the minimum width");
        // The rack cap examples from the owner packet.
        foreach (var (width, cap) in new[] { (30, 2), (40, 2), (41, 2), (42, 3), (60, 4), (80, 5), (100, 7), (111, 7), (112, 8), (120, 8) })
            Equal(cap, Year0RackClearance.MaxValidRacks(width), $"{width} m: MaxValidRacks");

        // The 14.0 m rule covers every Demo 1 recipe, including one saved before the corridor opt-in (33 m / 8 is refused).
        // The Demo 1 ownership rule still accepts layouts the legacy grid rule refuses: on the no-corridor recipe and on a
        // new corridor recipe (113 m / 8, boundary 1 on a micro-cell centre).
        Refuses("ForestMakerRackCorridorsTooNarrow", () => LegacyRecipe(new Size("33 m / 8", 33, 40, 8), edges: true));
        var legacyMicro = LegacyRecipe(new Size("113 m / 8", 113, 40, 8), edges: true);
        Refuses("ForestMakerLaneGridAlignment", () => (legacyMicro with { RectangularBoundaryCellOwnership = false }).RequireValid());
        var micro = Make(width: 113, lanes: 8);
        Refuses("ForestMakerLaneGridAlignment",
            () => (micro with { RectangularBoundaryCellOwnership = false, ClearExtractionRackCorridors = false }).RequireValid());
        // The corridor opt-in needs the ownership rule.
        Refuses("ForestMakerRackClearanceInvalid", () => (micro with { RectangularBoundaryCellOwnership = false }).RequireValid());
        Refuses("ForestMakerStemCapExceeded", () => Make(width: 120, length: 120));

        // The cap is checked on the gross quota (mature stems included); corridor clearing then lowers the living count.
        var nearCapRecipe = Make(width: 120, length: 119, lanes: 8);
        Equal(2_999, nearCapRecipe.TotalStems(), "Mature stems are included in the near-cap stocking quota");
        var nearCap = ForestMakerGenerator.Generate(nearCapRecipe);
        Equal(2_124, nearCap.TotalStems, "Living near-cap stocking after corridor clearing");
        Equal(2_124, nearCap.Experiment.Areas.Sum(area => area.Trees.Count), "Exact near-cap tree count");
        var nearCapLegacy = ForestMakerGenerator.Generate(LegacyRecipe(new Size("Near cap", 120, 119, 8), edges: true));
        Equal(2_999, nearCapLegacy.TotalStems, "Mature stems are included in legacy near-cap stocking");
        Equal(2_999, nearCapLegacy.Experiment.Areas.Sum(area => area.Trees.Count), "Exact legacy near-cap tree count");
        CheckCorridorClearing(nearCap, nearCapLegacy, nearCapRecipe, "Near cap");
        var onlyOak = ForestMakerGenerator.Generate(Make(oak: 100, beech: 0));
        foreach (var tree in onlyOak.Experiment.Areas.SelectMany(area => area.Trees).Where(tree => tree.AgeYears == 25))
            Equal(Phase2Species.OakId, onlyOak.Options.GenesisSpecies.GetValueOrDefault(tree.TreeId), "100% oak cohort");
    }

    /// <summary>
    /// The universal Demo 1 rack matrix: every rack count 2-8 against every whole-metre width 30-120 m. A layout whose mean
    /// management rack (width / racks) is below 14.0 m is refused; every other layout generates exactly racks - 1 corridors on
    /// the interior rack boundaries, with zero living stems inside any corridor footprint, every rack keeping stems, and the
    /// entrance gateway centred on corridors[(count - 1) / 2] within 1e-6 m, with no stem inside the gateway span. The rack
    /// cap Year0RackClearance.MaxValidRacks agrees with the refusal for every width.
    /// </summary>
    private static void CheckUniversalRackMatrix()
    {
        const int length = 40;
        int refused = 0, generatedStands = 0;
        for (int width = ForestMakerBounds.MinSideM; width <= ForestMakerBounds.MaxSideM; width++)
        {
            int cap = Year0RackClearance.MaxValidRacks(width);
            Equal(Math.Clamp(width / 14, 2, 8), cap, $"{width} m: rack cap is Clamp(Floor(width / 14), 2, 8)");
            for (int racks = ForestMakerBounds.MinLanes; racks <= ForestMakerBounds.MaxLanes; racks++)
            {
                string where = $"{width} x {length} m, {racks} racks";
                // Independent restatement of the rule in floating point: width / racks >= 14.0.
                bool valid = (double)width / racks >= 14.0;
                Equal(valid, racks <= cap, $"{where}: the rack cap agrees with the 14 m rule");
                if (!valid)
                {
                    Refuses("ForestMakerRackCorridorsTooNarrow",
                        () => Demo1RectangularWoodland.CreateRecipe(width, length, racks, OakPercent, BeechPercent, true, Seed));
                    refused++;
                    continue;
                }

                var recipe = Demo1RectangularWoodland.CreateRecipe(width, length, racks, OakPercent, BeechPercent, true, Seed);
                var layout = Year0RackClearance.LayoutFor(recipe)!;
                Equal(racks - 1, layout.Records.Count, $"{where}: corridor count is racks - 1");
                var corridors = ExtractionCorridorReadouts.For(recipe)!;
                Equal(racks - 1, corridors.Count, $"{where}: the read-out lists every corridor");
                long[] boundaries = Enumerable.Range(1, racks - 1)
                    .Select(i => ForestMakerGenerator.LaneBoundaryMm(width * 1_000L, racks, i, westernRackOwnsCentredCells: true))
                    .ToArray();
                for (int i = 0; i < corridors.Count; i++)
                {
                    var c = corridors[i];
                    Equal(i, c.CorridorIndex, $"{where}: corridors are listed west to east");
                    Check(Math.Abs(c.CentreXM - boundaries[i] / 1_000.0) <= 1e-9, $"{where}: corridor {i} is on rack boundary {i + 1}");
                    Equal(4.0, c.WidthM, $"{where}: corridor {i} is 4.0 m wide");
                    Equal(0.0, c.SouthZM, $"{where}: corridor {i} starts on the south edge");
                    Equal((double)length, c.NorthZM, $"{where}: corridor {i} runs the full length");
                    if (i > 0)
                        Check(c.WestXM > corridors[i - 1].EastXM, $"{where}: corridors {i - 1} and {i} do not overlap");
                }

                var generated = ForestMakerGenerator.Generate(recipe);
                var trees = generated.Experiment.Areas.SelectMany(area => area.Trees).ToArray();
                foreach (var c in corridors)
                    Equal(0, trees.Count(t => t.XMm / 1_000.0 >= c.WestXM && t.XMm / 1_000.0 <= c.EastXM),
                        $"{where}: no living stem in corridor {c.CorridorId}");
                Check(generated.Experiment.Areas.All(area => area.Trees.Count > 0), $"{where}: every rack keeps stems");

                var anchors = RectangularSurroundAnchors.CreateForRecipe(recipe);
                var gate = anchors.MainEntrance;
                int expected = (corridors.Count - 1) / 2;
                Equal((int?)expected, gate.CorridorIndex, $"{where}: entrance on corridors[(count - 1) / 2]");
                Check(Math.Abs(gate.Centre.X - corridors[expected].CentreXM) <= 1e-6,
                    $"{where}: entrance centre line {gate.Centre.X} is the corridor centre line {corridors[expected].CentreXM}");
                Equal(0.0, gate.Centre.Y, $"{where}: gateway on the south edge");
                Check(gate.Centre.X - gate.WidthMetres / 2 >= corridors[expected].WestXM
                    && gate.Centre.X + gate.WidthMetres / 2 <= corridors[expected].EastXM, $"{where}: gateway fits inside its corridor");
                double west = gate.Centre.X - gate.WidthMetres / 2, east = gate.Centre.X + gate.WidthMetres / 2;
                Equal(0, trees.Count(t => t.XMm / 1_000.0 >= west && t.XMm / 1_000.0 <= east),
                    $"{where}: no stem inside the gateway span along the whole entry corridor");
                if (racks % 2 == 0)
                    Check(Math.Abs(2 * corridors[expected].CentreXM - width) <= 0.002,
                        $"{where}: an even rack count opens onto the centre corridor");
                generatedStands++;
            }
        }

        Equal(282, refused, "Refused width/rack pairs (width / racks < 14 m)");
        Equal(91 * 7 - 282, generatedStands, "Generated width/rack pairs");
    }

    /// <summary>
    /// The 14.0 m floor also guards save load (owner decision, 11 December 2026). A Demo 1 recipe made while the floor was
    /// 7.0 m (here 100 m / 8 racks, 12.5 m each), with or without the corridor opt-in, is refused by the recipe validator, by
    /// the canonical recipe decoder and by the Save v3 decoder, with a message that names the 14.0 m rule and the rack cap.
    /// The control save (112 m / 8 racks, every rack exactly 14.0 m) still saves, decodes and restores exactly.
    /// </summary>
    private static void CheckSevenMetreEraSaveRefused()
    {
        Refuses("ForestMakerRackCorridorsTooNarrow",
            () => Demo1RectangularWoodland.CreateRecipe(100, 60, 8, OakPercent, BeechPercent, true, Seed));
        var sevenMetreEra = Demo1RectangularWoodland.Unvalidated(100, 60, 8, OakPercent, BeechPercent, true, Seed);
        var preOptIn = sevenMetreEra with { ClearExtractionRackCorridors = false };
        foreach (var (recipe, what) in new[] { (sevenMetreEra, "corridor"), (preOptIn, "pre-corridor") })
        {
            string message = RefusalMessage("ForestMakerRackCorridorsTooNarrow", () => recipe.RequireValid());
            Check(message.Contains("8 racks across 100 m (12.5 m each)", StringComparison.Ordinal) &&
                  message.Contains("at least 14.0 m", StringComparison.Ordinal) &&
                  message.Contains("cannot be loaded", StringComparison.Ordinal) &&
                  message.Contains("at most 7 racks", StringComparison.Ordinal),
                $"The {what} refusal explains the 14.0 m rule and the cap: {message}");
            Refuses("ForestMakerRackCorridorsTooNarrow", () => ForestMakerRecipe.Decode(recipe.CanonicalBytes()));
            Refuses("ForestMakerRackCorridorsTooNarrow", () => ForestMakerGenerator.Generate(recipe));
        }

        // Control: a real Demo 1 Save v3 at exactly 14.0 m per rack.
        var (generated, session) = Demo1RectangularWoodland.CreateSession(112, 60, 8, OakPercent, BeechPercent, true, Seed);
        var view = session.ReadView();
        var (_, bytes) = session.CaptureSaveBytes(Fence(view), "14 m control", 1);
        var decoded = SaveV3Codec.Decode(bytes);
        Equal(generated.Recipe, decoded.GenesisRecipe?.Recipe, "The control save carries its recipe");
        var (restored, experiment, load) = MultiAreaContinuation.RestoreFromV3(decoded);
        Check(load.RefusalCode is null, "The control save restores without a refusal");
        Equal(generated.ContentHash, experiment.ContentHash(), "The control save regenerates the same genesis");
        Check(view.Areas.SelectMany(area => area.Trees).SequenceEqual(restored.ReadView().Areas.SelectMany(area => area.Trees)),
            "The control roster is identical");

        // A 7.0 m-era save file: the control save with the 100 m / 8 recipe written in, its recipe hash and file checksum
        // recomputed, so the file is well formed and only the recipe is narrower than 14.0 m. Decoding refuses at the recipe.
        foreach (var (recipe, what) in new[] { (sevenMetreEra, "corridor"), (preOptIn, "pre-corridor") })
        {
            byte[] forged = ForgeSaveRecipe(bytes, generated.Recipe, recipe);
            string message = RefusalMessage("ForestMakerRackCorridorsTooNarrow", () => SaveV3Codec.Decode(forged));
            Check(message.Contains("at least 14.0 m", StringComparison.Ordinal), $"The {what} save refusal names the 14.0 m rule");
        }
    }

    /// <summary>Runs the action, checks it throws a refusal with the given code, and returns the refusal message.</summary>
    private static string RefusalMessage(string code, Action action)
    {
        try
        {
            action();
        }
        catch (P1Refusal refusal)
        {
            Equal(code, refusal.Code, "Refusal code");
            return refusal.Message;
        }
        throw new InvalidOperationException($"Expected refusal {code}, but the action succeeded.");
    }

    /// <summary>
    /// Replaces the genesis recipe of a Save v3 file with another recipe's canonical bytes and hash, then recomputes the
    /// file checksum (SHA-256 of everything before the checksum member).
    /// </summary>
    private static byte[] ForgeSaveRecipe(byte[] saveBytes, ForestMakerRecipe saved, ForestMakerRecipe replacement)
    {
        string text = Encoding.UTF8.GetString(saveBytes);
        string oldRecipe = Encoding.UTF8.GetString(saved.CanonicalBytes());
        string newRecipe = Encoding.UTF8.GetString(replacement.CanonicalBytes());
        Equal(1, CountOf(text, oldRecipe), "The save holds the recipe bytes once");
        Equal(1, CountOf(text, saved.RecipeHash()), "The save holds the recipe hash once");
        text = text.Replace(oldRecipe, newRecipe, StringComparison.Ordinal)
            .Replace(saved.RecipeHash(), replacement.RecipeHash(), StringComparison.Ordinal);
        int checksumAt = text.LastIndexOf(",\"checksum\":", StringComparison.Ordinal);
        string prefix = text[..checksumAt];
        string checksum = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(Encoding.UTF8.GetBytes(prefix)))
            .ToLowerInvariant();
        int valueAt = text.LastIndexOf("\"value\":\"", StringComparison.Ordinal) + "\"value\":\"".Length;
        return Encoding.UTF8.GetBytes(text[..valueAt] + checksum + text[(valueAt + 64)..]);
    }

    private static int CountOf(string text, string part)
    {
        int count = 0;
        for (int at = text.IndexOf(part, StringComparison.Ordinal); at >= 0; at = text.IndexOf(part, at + part.Length, StringComparison.Ordinal))
            count++;
        return count;
    }

    private static void CheckMatureEdgeValidation()
    {
        // The non-Demo-1 recipes are built without the Demo 1 ownership rule and without the corridor opt-in that needs it.
        var plain = Recipe(new Size("Small", 40, 40, 2), edges: false)
            with { RectangularBoundaryCellOwnership = false, ClearExtractionRackCorridors = false };
        var customMix = SpeciesMoistureTable.SpeciesIds
            .Select(id => new SpeciesMixEntry(id, id == SpeciesMoistureTable.SitkaSpruce ? 100 : 0)).ToArray();
        var customWoodland = new CustomWoodlandRecipe(
            WoodlandShapeSpec.Rectangle(40, 40), 2, MoisturePatternSpec.Uniform(SiteMoistureClass.FreshMoistMineral),
            Array.Empty<MoisturePaintOverride>(), DeerBrowsePreset.Standard, customMix, 25, 2_100, 0, Seed);
        var custom = plain with
        {
            CustomWoodland = customWoodland, SpeciesMix = ForestMakerSpeciesMix.CustomWoodland, OakPercent = 0, BeechPercent = 0,
        };
        Func<ForestMakerRecipe, ForestMakerRecipe>[] optIns =
        [
            recipe => recipe with { IncludeMatureEdgeBroadleaves = true },
            recipe => recipe with { RectangularBoundaryCellOwnership = true },
        ];
        foreach (var optIn in optIns)
        {
            CheckOptInRefusal(custom, optIn, "CustomWoodlandInvalid");

            foreach (var speciesMix in new[] { ForestMakerSpeciesMix.PureSitka, ForestMakerSpeciesMix.SitkaPlusEdgeBroadleaves })
                CheckOptInRefusal(plain with { SpeciesMix = speciesMix, OakPercent = 0, BeechPercent = 0 }, optIn,
                    "ForestMakerSpeciesMixInvalid");

            CheckOptInRefusal(ForestMakerPresets.PureSitka064, optIn, "ForestMakerPresetMismatch");
        }

        // The builder now accepts this rectangle with two 20 m racks. Three racks in the same depth
        // fall below the 14 m minimum and must still fail validation and canonical decoding.
        Func<ForestMakerRecipe, ForestMakerRecipe> corridors = recipe => recipe with { ClearExtractionRackCorridors = true };
        var eligible = corridors(custom).RequireValid();
        Check(ForestMakerRecipe.Decode(eligible.CanonicalBytes()).ClearExtractionRackCorridors, "Eligible custom racks round-trip");
        var tooNarrow = custom with { LaneCount = 3, CustomWoodland = customWoodland with { LaneCount = 3 } };
        foreach (var recipe in new[]
                 {
                     tooNarrow, plain,
                     plain with { SpeciesMix = ForestMakerSpeciesMix.PureSitka, OakPercent = 0, BeechPercent = 0 },
                     plain with { SpeciesMix = ForestMakerSpeciesMix.SitkaPlusEdgeBroadleaves, OakPercent = 0, BeechPercent = 0 },
                     ForestMakerPresets.PureSitka064,
                 })
            CheckOptInRefusal(recipe, corridors, "ForestMakerRackClearanceInvalid");
    }

    private static void CheckOptInRefusal(ForestMakerRecipe unmodified, Func<ForestMakerRecipe, ForestMakerRecipe> optIn,
        string code)
    {
        unmodified.RequireValid();
        var withOptIn = optIn(unmodified);
        Refuses(code, () => withOptIn.RequireValid());
        Refuses(code, () => ForestMakerRecipe.Decode(withOptIn.CanonicalBytes()));
    }

    private static void CheckBoundaryOwnershipAcrossRange()
    {
        const int length = 40;
        int ruleUsed = 0;
        int corridorRefusals = 0;
        int corridorStands = 0;
        for (int width = ForestMakerBounds.MinSideM; width <= ForestMakerBounds.MaxSideM; width++)
        for (int racks = ForestMakerBounds.MinLanes; racks <= ForestMakerBounds.MaxLanes; racks++)
        {
            long widthMm = width * 1_000L;
            bool legacyGridValid = true;
            try
            {
                ForestMakerGenerator.RequireGridAlignment(widthMm, racks);
            }
            catch (P1Refusal refusal) when (refusal.Code == "ForestMakerLaneGridAlignment")
            {
                legacyGridValid = false;
                ruleUsed++;
            }

            var legacyLanes = ForestMakerGenerator.LaneRectangles(widthMm, length * 1_000L, racks);
            // Independent closed form of the 14.0 m minimum management rack: every combination is either refused or generated.
            bool corridorsFit = width >= 14 * racks;
            foreach (bool edges in new[] { false, true })
            {
                string where = $"{width} x {length} m, {racks} racks, edges {edges}";
                var size = new Size(where, width, length, racks);
                if (!corridorsFit)
                {
                    // Under 14.0 m per rack every Demo 1 recipe is refused: new, and saved with or without corridors.
                    Refuses("ForestMakerRackCorridorsTooNarrow", () => Recipe(size, edges));
                    Refuses("ForestMakerRackCorridorsTooNarrow", () => LegacyRecipe(size, edges));
                    corridorRefusals++;
                    continue;
                }

                // The ownership geometry and exact gross stocking are checked on the no-corridor recipe.
                var generated = ForestMakerGenerator.Generate(LegacyRecipe(size, edges));
                var corridorRecipe = Recipe(size, edges);
                var cleared = ForestMakerGenerator.Generate(corridorRecipe);
                CheckCorridorClearing(cleared, generated, corridorRecipe, where);
                var clearedTrees = cleared.Experiment.Areas.SelectMany(area => area.Trees).ToArray();
                Equal(cleared.TotalStems, clearedTrees.Length, $"{where}: corridor stand summary matches its roster");
                Equal(clearedTrees.Length, clearedTrees.Select(tree => tree.TreeId).Distinct(StringComparer.Ordinal).Count(),
                    $"{where}: corridor stand has no duplicated tree IDs");
                foreach (var area in cleared.Experiment.Areas)
                    Check(area.Trees.All(tree => MultiAreaGeometry.StrictlyInside(area.PolygonMm, new(tree.XMm, tree.YMm))),
                        $"{where}: every corridor-stand stem of {area.AreaId} is strictly inside its rack");
                corridorStands++;

                var areas = generated.Experiment.Areas;
                Equal(racks, areas.Count, $"{where}: rack count");
                Equal((width * length * 2_100 + 5_000) / 10_000, generated.TotalStems, $"{where}: exact stocking (rounded half up)");
                Equal(generated.TotalStems, areas.Sum(area => area.Trees.Count), $"{where}: no dropped stems");
                Equal(generated.TotalStems, areas.SelectMany(area => area.Trees).Select(tree => tree.TreeId)
                    .Distinct(StringComparer.Ordinal).Count(), $"{where}: no duplicated tree IDs");
                Equal(generated.TotalStems, areas.SelectMany(area => area.Trees)
                    .Select(tree => (tree.XMm, tree.YMm)).Distinct().Count(), $"{where}: no duplicated stem positions");
                foreach (var area in areas)
                    Check(area.Trees.All(tree => MultiAreaGeometry.StrictlyInside(area.PolygonMm, new(tree.XMm, tree.YMm))),
                        $"{where}: every stem of {area.AreaId} is strictly inside its rack");

                // Racks tile the plot edge to edge; boundaries that already avoided cell centres are not moved.
                Equal(0L, areas[0].PolygonMm.Min(point => point.XMm), $"{where}: west edge");
                Equal(widthMm, areas[^1].PolygonMm.Max(point => point.XMm), $"{where}: east edge");
                for (int i = 0; i < racks; i++)
                {
                    long west = areas[i].PolygonMm.Min(point => point.XMm);
                    long east = areas[i].PolygonMm.Max(point => point.XMm);
                    if (i > 0)
                        Equal(areas[i - 1].PolygonMm.Max(point => point.XMm), west, $"{where}: racks {i - 1} and {i} share a boundary");
                    Check(legacyLanes[i].X0Mm <= west && west <= legacyLanes[i].X0Mm + 1, $"{where}: rack {i} west edge moves at most 1 mm east");
                    Check(legacyLanes[i].X1Mm <= east && east <= legacyLanes[i].X1Mm + 1, $"{where}: rack {i} east edge moves at most 1 mm east");
                    if (legacyGridValid)
                        Check(areas[i].PolygonMm.SequenceEqual(legacyLanes[i].Polygon), $"{where}: aligned rack {i} keeps the legacy polygon");
                }

                CheckEveryGridColumnHasOneOwner(areas, widthMm, ForestMakerBounds.MicroCellSizeMm, $"{where}: micro-cell");
                CheckEveryGridColumnHasOneOwner(areas, widthMm, ForestMakerBounds.LightCellSizeMm, $"{where}: light-cell");
            }
        }

        Check(ruleUsed > 0, "The range includes combinations the legacy grid rule refuses");
        // 3 racks: 30-41 m, 4: 30-55 m, 5: 30-69 m, 6: 30-83 m, 7: 30-97 m, 8: 30-111 m -> 12 + 26 + 40 + 54 + 68 + 82 = 282
        // width/rack pairs, each with and without mature edge trees.
        Equal(282 * 2, corridorRefusals, "Refused corridor combinations");
        Equal(91 * 7 * 2 - 282 * 2, corridorStands, "Generated corridor combinations");
    }

    /// <summary>Each cell-centre column inside the plot lies strictly inside exactly one rack polygon (racks span the full length).</summary>
    private static void CheckEveryGridColumnHasOneOwner(IReadOnlyList<MultiAreaDefinition> areas, long widthMm, long cellMm, string what)
    {
        long y = areas[0].PolygonMm.Max(point => point.YMm) / 2;
        for (long x = cellMm / 2; x < widthMm; x += cellMm)
        {
            var centre = new MillimetrePoint(x, y);
            int owners = areas.Count(area => MultiAreaGeometry.StrictlyInside(area.PolygonMm, centre));
            Equal(1, owners, $"{what} centre at x={x} mm has one owning rack");
        }
    }

    private static void CheckBoundaryOwnershipRule()
    {
        // 33 m / 8: floor boundary 1 is at 4,125 mm, a micro-cell centre. 30 m / 8: floor boundary 1 is at 3,750 mm,
        // a light-cell centre. Both are now refused for every Demo 1 recipe (racks under 14.0 m, new or saved, with or without
        // corridors), so only the pure boundary arithmetic is checked for them. 113 m / 8 (boundary 1 at 14,125 mm,
        // micro-cell centre) and 114 m / 8 (boundary 5 at 71,250 mm, light-cell centre) are corridor-valid 8-rack widths
        // that hit each kind of centre. In every case the western rack owns the cell and the boundary sits 1 mm east of it.
        foreach (var (width, racks, boundary, centreMm, corridors) in new[]
                 {
                     (33, 8, 1, 4_125L, false), (30, 8, 1, 3_750L, false), (113, 8, 1, 14_125L, true), (114, 8, 5, 71_250L, true),
                 })
        {
            long widthMm = width * 1_000L;
            Equal(centreMm, ForestMakerGenerator.LaneBoundaryMm(widthMm, racks, boundary, westernRackOwnsCentredCells: false),
                "Legacy floor boundary");
            Equal(centreMm + 1, ForestMakerGenerator.LaneBoundaryMm(widthMm, racks, boundary, westernRackOwnsCentredCells: true),
                "Owned boundary sits 1 mm east");
            Equal(0L, ForestMakerGenerator.LaneBoundaryMm(widthMm, racks, 0, westernRackOwnsCentredCells: true), "West edge fixed");
            Equal(widthMm, ForestMakerGenerator.LaneBoundaryMm(widthMm, racks, racks, westernRackOwnsCentredCells: true),
                "East edge fixed");

            var size = new Size($"{width} m / {racks}", width, 40, racks);
            if (!corridors)
            {
                Refuses("ForestMakerRackCorridorsTooNarrow", () => Recipe(size, edges: true));
                Refuses("ForestMakerRackCorridorsTooNarrow", () => LegacyRecipe(size, edges: true));
                Refuses("ForestMakerLaneGridAlignment", () => ForestMakerGenerator.RequireGridAlignment(widthMm, racks));
                continue;
            }
            ForestMakerRecipe Owned() => Recipe(size, edges: true);
            Equal(corridors, Owned().ClearExtractionRackCorridors, "Corridor opt-in matches the fixture");
            var first = ForestMakerGenerator.Generate(Owned());
            var second = ForestMakerGenerator.Generate(Owned());
            var centre = new MillimetrePoint(centreMm, 20_000);
            Check(MultiAreaGeometry.StrictlyInside(first.Experiment.Areas[boundary - 1].PolygonMm, centre),
                "The western rack owns the centred cell");
            Check(!MultiAreaGeometry.StrictlyInside(first.Experiment.Areas[boundary].PolygonMm, centre), "The eastern rack does not own it");
            Equal(first.ContentHash, second.ContentHash, "Owned layout repeats exactly");
            for (int i = 0; i < racks; i++)
                Check(first.Experiment.Areas[i].PolygonMm.SequenceEqual(second.Experiment.Areas[i].PolygonMm),
                    $"Rack {i} polygon repeats exactly");

            var anchors = RectangularSurroundAnchors.Create(width, 40, racks,
                gatewayWidthMetres: SurroundTests.DefaultGatewayThatFits(width, racks));
            for (int i = 0; i < racks; i++)
            {
                var polygon = first.Experiment.Areas[i].PolygonMm;
                double midpoint = (polygon.Min(point => point.XMm) + polygon.Max(point => point.XMm)) / 2_000.0;
                Equal(midpoint, (anchors.RackEndAlignmentPoints[i].South ?? throw new InvalidOperationException("Missing south rack end")).X, $"Rack {i} anchor matches the owned layout");
            }

            // Legacy recipes never use the rule: the same plot without the flag is still refused, and the flag is
            // recorded in the recipe so a save regenerates the owned layout.
            var legacy = Owned() with { RectangularBoundaryCellOwnership = false, ClearExtractionRackCorridors = false };
            Refuses("ForestMakerLaneGridAlignment", () => legacy.RequireValid());
            Refuses("ForestMakerLaneGridAlignment", () => ForestMakerGenerator.Generate(legacy));
            Refuses("ForestMakerLaneGridAlignment", () => ForestMakerGenerator.RequireGridAlignment(widthMm, racks));
            Equal(Owned(), ForestMakerRecipe.Decode(Owned().CanonicalBytes()), "The ownership flag round trips");
        }

        // Unflagged lane geometry and quotas are byte-for-byte the original floor arithmetic.
        for (int racks = ForestMakerBounds.MinLanes; racks <= ForestMakerBounds.MaxLanes; racks++)
        {
            var lanes = ForestMakerGenerator.LaneRectangles(40_000, 40_000, racks);
            for (int i = 0; i < racks; i++)
            {
                Equal(i * 40_000L / racks, lanes[i].X0Mm, "Legacy west edge");
                Equal((i + 1) * 40_000L / racks, lanes[i].X1Mm, "Legacy east edge");
            }
        }
    }

    private static void CheckSurround(Size size)
    {
        double gateway = SurroundTests.DefaultGatewayThatFits(size.Width, size.Racks);
        var anchors = RectangularSurroundAnchors.Create(size.Width, size.Length, size.Racks, gatewayWidthMetres: gateway);
        SurroundTests.CheckGeometry(anchors, size.Width, size.Length, size.Racks, 2, gateway);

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
                double centreX = (anchors.RackEndAlignmentPoints[i].South ?? throw new InvalidOperationException("Missing south rack end")).X;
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

        // Every 2.5 m ground cell whose centre is inside the plot belongs to exactly one rack.
        var stage5Cells = first.ReadStage5View().Areas.SelectMany(area => area.Cells).Select(cell => (cell.Column, cell.Row)).ToArray();
        int columns = (int)((size.Width * 1_000L - 1_250 + 2_499) / 2_500);
        int rows = (int)((size.Length * 1_000L - 1_250 + 2_499) / 2_500);
        Equal(columns * rows, stage5Cells.Length, "No ground cell is dropped at a rack boundary");
        Equal(stage5Cells.Length, stage5Cells.Distinct().Count(), "No ground cell is owned by two racks");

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
        // New Demo 1 recipes carry the ownership rule and the corridor opt-in. "owned" is a Demo 1 recipe saved before the
        // corridor opt-in existed; "legacy" has neither flag.
        var plain = Recipe(size, false);
        var withEdges = Recipe(size, true);
        var owned = plain with { ClearExtractionRackCorridors = false };
        var ownedEdges = withEdges with { ClearExtractionRackCorridors = false };
        var legacy = owned with { RectangularBoundaryCellOwnership = false };
        var legacyEdges = ownedEdges with { RectangularBoundaryCellOwnership = false };
        string plainJson = Encoding.UTF8.GetString(plain.CanonicalBytes());
        string edgeJson = Encoding.UTF8.GetString(withEdges.CanonicalBytes());
        string ownedJson = Encoding.UTF8.GetString(owned.CanonicalBytes());
        string ownedEdgeJson = Encoding.UTF8.GetString(ownedEdges.CanonicalBytes());
        string legacyJson = Encoding.UTF8.GetString(legacy.CanonicalBytes());
        string legacyEdgeJson = Encoding.UTF8.GetString(legacyEdges.CanonicalBytes());
        const string trueFlag = "\"includeMatureEdgeBroadleaves\":true";
        const string ownershipFlag = "\"rectangularBoundaryCellOwnership\":true";
        const string corridorFlag = "\"clearExtractionRackCorridors\":true";
        // Engine canonical order of the optional keys: mature edge, ownership, extraction corridors (each only when true).
        Equal(legacyJson[..^1] + "," + trueFlag + "}", legacyEdgeJson, "Only the true mature-edge key is appended");
        Equal(legacyJson[..^1] + "," + ownershipFlag + "}", ownedJson, "Only the true ownership key is appended");
        Equal(legacyJson[..^1] + "," + trueFlag + "," + ownershipFlag + "}", ownedEdgeJson,
            "The ownership key follows the mature-edge key");
        Equal(legacyJson[..^1] + "," + ownershipFlag + "," + corridorFlag + "}", plainJson,
            "The corridor key is appended after the ownership key");
        Equal(legacyJson[..^1] + "," + trueFlag + "," + ownershipFlag + "," + corridorFlag + "}", edgeJson,
            "The corridor key is appended last, after the mature-edge and ownership keys");
        foreach (var recipe in new[] { plain, withEdges, owned, ownedEdges, legacy, legacyEdges })
            Equal(recipe, ForestMakerRecipe.Decode(recipe.CanonicalBytes()), "Absent flags decode as false and true flags round trip");
        Check(legacy.RecipeHash() != legacyEdges.RecipeHash(), "The mature-edge opt-in participates in the recipe hash");
        Check(legacy.RecipeHash() != owned.RecipeHash(), "The ownership flag participates in the recipe hash");
        Check(owned.RecipeHash() != plain.RecipeHash(), "The corridor opt-in participates in the recipe hash");

        CheckDecodeRefusal("ForestMakerRecipeNotCanonical", ownedJson[..^1] + ",\"clearExtractionRackCorridors\":false}");
        CheckDecodeRefusal("SchemaInvalid", ownedJson[..^1] + ",\"clearExtractionRackCorridors\":1}");
        CheckDecodeRefusal("ForestMakerRecipeNotCanonical", legacyJson[..^1] + "," + corridorFlag + "," + ownershipFlag + "}");
        CheckDecodeRefusal("ForestMakerRackClearanceInvalid", legacyJson[..^1] + "," + corridorFlag + "}");

        CheckDecodeRefusal("ForestMakerRecipeNotCanonical", legacyJson[..^1] + ",\"includeMatureEdgeBroadleaves\":false}");
        CheckDecodeRefusal("SchemaInvalid", legacyJson[..^1] + ",\"includeMatureEdgeBroadleaves\":1}");
        CheckDecodeRefusal("ForestMakerRecipeNotCanonical", "{" + trueFlag + "," + legacyJson[1..]);
        CheckDecodeRefusal("ForestMakerRecipeNotCanonical", legacyJson[..^1] + ",\"rectangularBoundaryCellOwnership\":false}");
        CheckDecodeRefusal("SchemaInvalid", legacyJson[..^1] + ",\"rectangularBoundaryCellOwnership\":1}");
        CheckDecodeRefusal("ForestMakerRecipeNotCanonical", legacyJson[..^1] + "," + ownershipFlag + "," + trueFlag + "}");

        byte[] legacyFalse = Encoding.UTF8.GetBytes(legacyJson[..^1] + ",\"clearYear0RackCorridor\":false}");
        Equal(legacy, ForestMakerRecipe.Decode(StrictJson.Parse(legacyFalse)), "Parsed legacy false clearance is still accepted");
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
