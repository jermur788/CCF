using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;

namespace SitkaP1.Core;

/// <summary>Scenario 1 starting stand v2. These dimensions and defects are gameplay calibration.</summary>
internal static class ScenarioOneStand
{
    internal const int Version = 2;

    // The tutorial and its Replica use the same exact recipe. Legacy regeneration never opts in.
    internal static ForestMakerRecipe ForFreshStart(ForestMakerRecipe recipe) =>
        Year0RackClearance.AppliesTo(recipe) && recipe.StartingStandVersion is null && !recipe.ClearYear0RackCorridor
            ? recipe with { ClearYear0RackCorridor = true, StartingStandVersion = Version }
            : recipe;

    private static uint Draw(string label, string treeId) =>
        BinaryPrimitives.ReadUInt32BigEndian(SHA256.HashData(Encoding.ASCII.GetBytes($"2B|20261130|923|{label}|{treeId}")));

    // Run after assigning the cleared starter IDs. A miss leaves a permanent gap in that numbering.
    internal static IReadOnlyList<MultiAreaTreeDefinition> BuildRack(ForestMakerGenerator.LaneBounds rack,
        IReadOnlyList<MultiAreaTreeDefinition> trees, Dictionary<string, string> forms)
    {
        static long DistanceSquared(MultiAreaTreeDefinition a, MultiAreaTreeDefinition b)
        {
            long x = a.XMm - b.XMm, z = a.YMm - b.YMm;
            return x * x + z * z;
        }

        var candidates = trees.Where(t => t.DbhMm is >= 200 and <= 225)
            .OrderBy(t => Draw("broad", t.TreeId)).ThenBy(t => t.TreeId, StringComparer.Ordinal);
        var broad = new List<MultiAreaTreeDefinition>();
        var misses = new List<MultiAreaTreeDefinition>();
        foreach (var tree in candidates)
        {
            if (misses.Contains(tree)) continue;
            var miss = trees.Where(t => t != tree && !broad.Contains(t) && DistanceSquared(t, tree) <= 2850L * 2850 &&
                    t.XMm > rack.X0Mm + 3000 && t.XMm < rack.X1Mm - 3000 &&
                    t.YMm > 3000 && t.YMm < rack.LengthMm - 3000 &&
                    misses.All(m => DistanceSquared(t, m) > 6000L * 6000))
                .OrderBy(t => Draw("miss", t.TreeId)).ThenBy(t => t.TreeId, StringComparer.Ordinal).FirstOrDefault();
            if (miss is null) continue;
            broad.Add(tree);
            misses.Add(miss);
            forms.Add(tree.TreeId, DefectNotes.CoarseBranching);
            if (broad.Count == 3) break;
        }
        if (broad.Count != 3)
            throw new P1Refusal("StartingStandInvalid", "could not place three planting misses in " + rack.AreaId);

        var survivors = trees.Where(t => !misses.Contains(t)).ToArray();
        foreach (var fork in survivors.Where(t => t.DbhMm >= 180 && !broad.Contains(t))
                     .OrderBy(t => Draw("fork", t.TreeId)).ThenBy(t => t.TreeId, StringComparer.Ordinal).Take(3))
            forms.Add(fork.TreeId, DefectNotes.ForkedStem);

        return Array.AsReadOnly(survivors.Select(tree =>
        {
            string? form = forms.GetValueOrDefault(tree.TreeId);
            long dbh = form == DefectNotes.CoarseBranching ? (11 * tree.DbhMm + 5) / 10 : tree.DbhMm;
            int damage = form switch { DefectNotes.CoarseBranching => 300, DefectNotes.ForkedStem => 1500, _ => 0 };
            long height = 14400 + 50 * (dbh - 200) + Draw("h1", tree.TreeId) % 1201 + Draw("h2", tree.TreeId) % 1201 - 1200 - damage;
            return tree with { DbhMm = dbh, HeightMm = Math.Clamp(height, DerivedManifest.MinHeightMm, DerivedManifest.MaxHeightMm) };
        }).ToArray());
    }

    // Only on the initial equilibrium crowns. Restoring a saved root replaces these with the saved radii.
    internal static IReadOnlyList<AnnualTree> InitialCrowns(IReadOnlyList<AnnualTree> rack,
        IReadOnlyDictionary<string, string> forms) =>
        Array.AsReadOnly(rack.Select(tree =>
        {
            int bonus = forms.GetValueOrDefault(tree.TreeId) switch
            {
                DefectNotes.CoarseBranching => 220,
                DefectNotes.ForkedStem => 100,
                _ => 0,
            };
            int scale = 970 + (int)(Draw("r", tree.TreeId) % 61) + bonus;
            return tree with { CrownRadiusM = tree.CrownRadiusM * scale / 1000f };
        }).ToArray());
}
