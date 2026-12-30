namespace SitkaP1.Core.Establishment;

/// <summary>
/// Natural woody seedlings arriving on open ground, racks included. Only species the scenario names can arrive.
/// Each 5 m cell gets at most one chance a year, at one random point.
/// </summary>
internal static class NaturalRegrowth
{
    internal static List<EstablishmentStem> Arrivals(BareGroundSite site, IReadOnlyList<EstablishmentStem> stems,
        IReadOnlyDictionary<string, SpeciesSiteReport> fit, int year, int seed)
    {
        var arrivals = new List<EstablishmentStem>();
        if (site.RegrowthChancePermille == 0) return arrivals; // no draw at all

        const int cellMm = EstablishmentRules.RegrowthCellMm;
        var standing = new StemNeighbours(cellMm);
        foreach (EstablishmentStem stem in stems)
            if (stem.IsLiving) standing.Add(stem);

        int minX = site.Boundary.Min(p => p.XMm), maxX = site.Boundary.Max(p => p.XMm);
        int minZ = site.Boundary.Min(p => p.ZMm), maxZ = site.Boundary.Max(p => p.ZMm);
        for (int column = 0; minX + column * cellMm < maxX; column++)
        {
            for (int row = 0; minZ + row * cellMm < maxZ; row++)
            {
                string cell = FormattableString.Invariant($"{column:D3}-{row:D3}");
                string species = site.RegrowthSpeciesIds[
                    EstablishmentRandom.Regrowth(cell, "species", year, seed, site.RegrowthSpeciesIds.Count)];
                int chance = site.RegrowthChancePermille * SiteCompatibility.TierPermille(fit[species].WorstEstablishmentTier) / 1000;
                if (EstablishmentRandom.Regrowth(cell, "arrives", year, seed, 1000) >= chance) continue;

                int x = minX + column * cellMm + EstablishmentRandom.Regrowth(cell, "east", year, seed, cellMm);
                int z = minZ + row * cellMm + EstablishmentRandom.Regrowth(cell, "north", year, seed, cellMm);
                if (!site.Contains(x, z)) continue;
                if (standing.Nearest(x, z, EstablishmentRules.RegrowthClearSpaceMm, includeLimit: true) is not null) continue;

                var seedling = new EstablishmentStem
                {
                    StemId = FormattableString.Invariant($"S3-N-{year:D2}-{cell}"),
                    SpeciesId = species,
                    Origin = StemOrigin.NaturalRegrowth,
                    XMm = x,
                    ZMm = z,
                    InRack = site.IsInRack(x, z),
                    StartYear = year,
                    HeightMm = EstablishmentRules.RegrowthArrivalHeightMm,
                };
                arrivals.Add(seedling);
                standing.Add(seedling);
            }
        }
        return arrivals;
    }
}
