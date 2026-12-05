using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Extrapolation;

/// <summary>
/// Plain stand arithmetic over one rack's reconstructed pre-cut stems: the observable figures the comparability check reads,
/// the conifer/broadleaf grouping, and DBH percentiles. Pure functions; no state.
/// </summary>
internal static class RackMeasures
{
    /// <summary>The species the engine recognises as conifers. Every other known live species is a broadleaf.</summary>
    private static readonly string[] Conifers = { Phase2Species.SitkaId, ScotsPineLive.SpeciesId };

    private static readonly string[] Broadleaves =
    {
        Phase2Species.OakId, Phase2Species.BeechId, BirchAlderLive.BirchSpeciesId, BirchAlderLive.AlderSpeciesId,
    };

    /// <summary>True for a conifer, false for a broadleaf; an unknown species ID is refused rather than guessed.</summary>
    internal static bool IsConifer(string speciesId)
    {
        if (Conifers.Contains(speciesId, StringComparer.Ordinal)) return true;
        if (Broadleaves.Contains(speciesId, StringComparer.Ordinal)) return false;
        throw new P1Refusal("ExtrapolationSpeciesUnknown", "the extrapolation engine does not know the species " + speciesId);
    }

    /// <summary>The pre-cut figures of one rack (living stems plus stems felled this year).</summary>
    internal static RackStandFigures Figures(ExtrapolationAreaSnapshot area)
    {
        var stems = area.Stems;
        int n = stems.Count;
        double totalBa = stems.Sum(stem => stem.BasalAreaM2);
        double coniferBa = stems.Where(stem => IsConifer(stem.SpeciesId)).Sum(stem => stem.BasalAreaM2);
        // Dominant species: largest basal-area share; a tie goes to the ordinal-first species ID.
        string dominantSpecies = stems.GroupBy(stem => stem.SpeciesId, StringComparer.Ordinal)
            .Select(group => (Species: group.Key, Ba: group.Sum(stem => stem.BasalAreaM2)))
            .OrderByDescending(entry => entry.Ba).ThenBy(entry => entry.Species, StringComparer.Ordinal)
            .Select(entry => entry.Species).FirstOrDefault() ?? "";
        // Dominant moisture: the class most stems stand on; a tie goes to the drier class (lower enum value).
        var dominantMoisture = stems.GroupBy(stem => stem.Moisture)
            .OrderByDescending(group => group.Count()).ThenBy(group => (int)group.Key)
            .Select(group => group.Key).FirstOrDefault();
        return new RackStandFigures(area.AreaId, area.AreaHa, n,
            area.AreaHa > 0 ? n / area.AreaHa : 0.0,
            n > 0 ? stems.Sum(stem => stem.DbhCm) / n : 0.0,
            area.AreaHa > 0 ? totalBa / area.AreaHa : 0.0,
            totalBa > 0 ? coniferBa / totalBa : 0.0,
            dominantSpecies, dominantMoisture);
    }

    /// <summary>
    /// Each stem's DBH percentile in its rack's pre-cut population: the share of the OTHER stems with a strictly smaller DBH
    /// (0 = smallest, 1 = largest). A one-stem rack gives 0.5. Keyed by TreeId (lookups only; never iterated for ordering).
    /// </summary>
    internal static IReadOnlyDictionary<string, double> DbhPercentiles(IReadOnlyList<ExtrapolationStem> stems)
    {
        var sorted = stems.Select(stem => stem.DbhCm).Order().ToArray();
        var result = new Dictionary<string, double>(StringComparer.Ordinal);
        foreach (var stem in stems)
        {
            if (sorted.Length <= 1) { result[stem.TreeId] = 0.5; continue; }
            int smaller = LowerBound(sorted, stem.DbhCm);
            result[stem.TreeId] = smaller / (double)(sorted.Length - 1);
        }
        return result;
    }

    /// <summary>Plane distance between two stems in metres.</summary>
    internal static double Distance(ExtrapolationStem a, ExtrapolationStem b)
    {
        double dx = a.XM - b.XM, dz = a.ZM - b.ZM;
        return Math.Sqrt(dx * dx + dz * dz);
    }

    // Index of the first value not smaller than the probe (= number of values strictly smaller).
    private static int LowerBound(double[] sorted, double probe)
    {
        int lo = 0, hi = sorted.Length;
        while (lo < hi)
        {
            int mid = (lo + hi) / 2;
            if (sorted[mid] < probe) lo = mid + 1; else hi = mid;
        }
        return lo;
    }
}
