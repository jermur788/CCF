namespace SitkaP1.Core;

/// <summary>
/// Deterministic clustering measure for the Scenario 2 pockets: for every stem, how many of its k nearest neighbours share
/// its species. Pockets score far above the same labels shuffled at random over the same positions (salt-and-pepper). All
/// distances are integer squared millimetres; ties go to the lower stem index, so the result never depends on float rounding.
/// </summary>
internal static class WorkingMixedForestClustering
{
    internal const int NeighbourCount = 6;
    internal const int ControlShuffles = 8;
    private const ulong ShuffleSalt = 0x5332_5348_5546UL;

    internal readonly record struct Stem(long XMm, long YMm, string SpeciesId);

    /// <summary>Same-species neighbour links out of all links, for all stems and for each species' own stems.</summary>
    internal sealed record Score(long SameLinks, long TotalLinks, IReadOnlyDictionary<string, (long Same, long Total)> BySpecies)
    {
        internal double Fraction => TotalLinks == 0 ? 0.0 : (double)SameLinks / TotalLinks;

        internal double FractionOf(string speciesId) =>
            BySpecies.TryGetValue(speciesId, out var s) && s.Total > 0 ? (double)s.Same / s.Total : 0.0;
    }

    /// <summary>The observed score and the shuffled-label controls (same positions, same label multiset).</summary>
    internal sealed record Result(Score Observed, IReadOnlyList<Score> Controls)
    {
        internal long MaxControlSameLinks => Controls.Max(c => c.SameLinks);

        internal double MaxControlFractionOf(string speciesId) => Controls.Max(c => c.FractionOf(speciesId));
    }

    internal static Result Measure(IReadOnlyList<Stem> stems, int seed)
    {
        ArgumentNullException.ThrowIfNull(stems);
        int[][] neighbours = NearestNeighbours(stems, NeighbourCount);
        string[] labels = stems.Select(s => s.SpeciesId).ToArray();
        var observed = ScoreOf(neighbours, labels);
        var controls = new Score[ControlShuffles];
        for (int shuffle = 0; shuffle < ControlShuffles; shuffle++)
            controls[shuffle] = ScoreOf(neighbours, Shuffled(labels, seed, shuffle));
        return new Result(observed, Array.AsReadOnly(controls));
    }

    internal static int[][] NearestNeighbours(IReadOnlyList<Stem> stems, int k)
    {
        int n = stems.Count;
        var result = new int[n][];
        var order = new (long D2, int Index)[Math.Max(0, n - 1)];
        for (int i = 0; i < n; i++)
        {
            int m = 0;
            for (int j = 0; j < n; j++)
            {
                if (j == i) continue;
                long dx = stems[i].XMm - stems[j].XMm, dy = stems[i].YMm - stems[j].YMm;
                order[m++] = (dx * dx + dy * dy, j);
            }
            Array.Sort(order, 0, m);
            result[i] = order.Take(Math.Min(k, m)).Select(o => o.Index).ToArray();
        }
        return result;
    }

    private static Score ScoreOf(int[][] neighbours, string[] labels)
    {
        long same = 0, total = 0;
        var bySpecies = new SortedDictionary<string, (long Same, long Total)>(StringComparer.Ordinal);
        for (int i = 0; i < labels.Length; i++)
        {
            int s = neighbours[i].Count(j => string.Equals(labels[j], labels[i], StringComparison.Ordinal));
            same += s;
            total += neighbours[i].Length;
            bySpecies.TryGetValue(labels[i], out var current);
            bySpecies[labels[i]] = (current.Same + s, current.Total + neighbours[i].Length);
        }
        return new Score(same, total, bySpecies);
    }

    /// <summary>Fisher-Yates shuffle with SplitMix64 keys from the recipe seed.</summary>
    private static string[] Shuffled(string[] labels, int seed, int shuffle)
    {
        var copy = (string[])labels.Clone();
        for (int i = copy.Length - 1; i > 0; i--)
        {
            int j = (int)(WorkingMixedForestPockets.Key(seed, ShuffleSalt, shuffle, i) % (ulong)(i + 1));
            (copy[i], copy[j]) = (copy[j], copy[i]);
        }
        return copy;
    }
}
