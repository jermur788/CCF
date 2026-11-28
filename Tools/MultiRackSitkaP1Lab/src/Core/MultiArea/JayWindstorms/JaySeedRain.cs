using SitkaP1.Core.NaturalProcesses;

namespace SitkaP1.Core;

internal sealed record JaySeedRainResult(IReadOnlyList<Stage5SeedSource> OrdinarySources,
    IReadOnlyDictionary<(int Area, int Cell), float> DeliveredSeed, JayMastYear Account);

internal static class JaySeedRain
{
    internal static JaySeedRainResult Disperse(MultiAreaStage5State ground, IEnumerable<AnnualTree> oakTrees,
        Stage5MastState mast, ForestMakerRecipe recipe, int year, int woodlandSeed)
    {
        var options = recipe.JayWindstorms!;
        var species = Phase2Species.Oak;
        var trees = oakTrees.Where(tree => tree.IsLiving && Phase2SeedRain.SeedPotential(tree, species, mast.Multiplier) > 0f)
            .ToArray();
        var candidates = trees.Select(tree => new OnMapOakSeedCandidate("OAK-" + tree.TreeId, tree.TreeId,
            species.SpeciesId, new LocalPoint(tree.XM, tree.ZM))).ToArray();
        var sources = trees.Select(tree => new Stage5SeedSource(tree.XM, tree.ZM,
            Phase2SeedRain.SeedPotential(tree, species, mast.Multiplier))).ToArray();
        var result = JayAcornDispersal.Disperse(new JayDispersalRequest(year, woodlandSeed,
            new JayAcornDispersalSettings(options.JayAcornDispersal, options.NearbyOakWoodland, options.NearbyOakWoodlandEdge),
            new OakMastYearOutcome(mast.Label == "good", mast.Label), options.Footprint(recipe), candidates));
        if (result.Refusal is { } refusal)
            throw new P1Refusal(refusal.Code.ToString(), refusal.Detail);

        var diverted = result.DivertedOnMapCandidateIds.ToHashSet(StringComparer.Ordinal);
        var ordinary = new List<Stage5SeedSource>();
        var sourceByCandidate = new Dictionary<string, Stage5SeedSource>(StringComparer.Ordinal);
        for (int i = 0; i < candidates.Length; i++)
        {
            if (diverted.Contains(candidates[i].CandidateId))
                sourceByCandidate.Add(candidates[i].CandidateId, sources[i]);
            else
                ordinary.Add(sources[i]);
        }

        var cells = ground.Areas.SelectMany((area, a) => area.Cells.Select((cell, c) => (Area: a, Cell: c, Ground: cell))).ToArray();
        var locate = Phase2Annual.Locator(ground);
        var delivered = new Dictionary<(int Area, int Cell), float>();
        foreach (var candidate in result.Delivered)
        {
            float x = (float)candidate.Destination.X;
            float z = (float)candidate.Destination.Y;
            var target = locate(x, z);
            if (target is null)
            {
                // Clipped outer strips can have no sampled centre. Use the nearest modelled ground cell for evaluation.
                var nearest = cells.MinBy(cell => DistanceSquared(cell.Ground, x, z));
                target = (nearest.Area, nearest.Cell);
            }
            float seed = Stage5Constants.SeedPotentialPerMatureTree * mast.Multiplier;
            if (sourceByCandidate.TryGetValue(candidate.CandidateId, out var source))
            {
                // Debit the whole ordinary footprint of the diverted source. Deliver one source-strength packet,
                // bounded by its ordinary input over the ground lattice, so transport cannot increase on-map input.
                var withdrawn = new[] { source };
                double budget = cells.Sum(cell => (double)Phase2SeedRain.SeedRainAt(species,
                    cell.Ground.CentreXM, cell.Ground.CentreZM, withdrawn));
                seed = MathF.Min(source.Potential, (float)budget);
                if (seed > budget) seed = MathF.BitDecrement(seed);
            }
            delivered[target.Value] = delivered.GetValueOrDefault(target.Value) + seed;
        }
        int onMapDelivered = result.Delivered.Count(candidate => candidate.Origin == JayCandidateOrigin.OnMapOakTree);
        return new JaySeedRainResult(ordinary.AsReadOnly(), delivered,
            new JayMastYear(year, diverted.Count, onMapDelivered, result.Delivered.Count - onMapDelivered,
                result.Exported.Count(candidate => candidate.Origin == JayCandidateOrigin.NearbyOakWoodland)));
    }

    private static double DistanceSquared(Stage5Cell cell, float x, float z)
    {
        double dx = cell.CentreXM - x;
        double dz = cell.CentreZM - z;
        return dx * dx + dz * dz;
    }
}
