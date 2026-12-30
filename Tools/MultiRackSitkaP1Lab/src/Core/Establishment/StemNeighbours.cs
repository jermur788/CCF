namespace SitkaP1.Core.Establishment;

/// <summary>Finds stems near a point without checking every pair. It sorts stems into square cells and looks only next door.</summary>
internal sealed class StemNeighbours
{
    private readonly int cellMm;
    private readonly Dictionary<(int, int), List<EstablishmentStem>> cells = new();

    /// <param name="maxReachMm">The largest distance that will ever be asked for.</param>
    internal StemNeighbours(int maxReachMm) => cellMm = maxReachMm;

    internal void Add(EstablishmentStem stem)
    {
        (int, int) key = (Cell(stem.XMm), Cell(stem.ZMm));
        if (!cells.TryGetValue(key, out List<EstablishmentStem>? list)) cells[key] = list = new List<EstablishmentStem>();
        list.Add(stem);
    }

    /// <summary>Stems in the nine cells around a point. Callers still check the distance. The order is fixed by cell, then by Add.</summary>
    internal IEnumerable<EstablishmentStem> Around(int xMm, int zMm)
    {
        int cx = Cell(xMm), cz = Cell(zMm);
        for (int x = cx - 1; x <= cx + 1; x++)
            for (int z = cz - 1; z <= cz + 1; z++)
                if (cells.TryGetValue((x, z), out List<EstablishmentStem>? list))
                    foreach (EstablishmentStem stem in list) yield return stem;
    }

    /// <summary>The nearest stem no further than the limit (ties go to the lower id), or null.</summary>
    internal EstablishmentStem? Nearest(int xMm, int zMm, int limitMm, bool includeLimit)
    {
        long limit = (long)limitMm * limitMm;
        EstablishmentStem? best = null;
        long bestSquared = long.MaxValue;
        foreach (EstablishmentStem stem in Around(xMm, zMm))
        {
            long squared = DistanceSquared(stem, xMm, zMm);
            if (squared > limit || (squared == limit && !includeLimit)) continue;
            if (squared < bestSquared || (squared == bestSquared && string.CompareOrdinal(stem.StemId, best!.StemId) < 0))
            {
                best = stem;
                bestSquared = squared;
            }
        }
        return best;
    }

    internal static long DistanceSquared(EstablishmentStem stem, int xMm, int zMm)
    {
        long dx = stem.XMm - xMm, dz = stem.ZMm - zMm;
        return dx * dx + dz * dz;
    }

    private int Cell(int mm) => (int)Math.Floor(mm / (double)cellMm);
}
