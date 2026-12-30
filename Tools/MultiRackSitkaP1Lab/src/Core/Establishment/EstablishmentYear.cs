using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Establishment;

/// <summary>Everything that happened in one simulated year.</summary>
public sealed record EstablishmentYearResult(
    EstablishmentState State,
    IReadOnlyList<StemRemoval> Removals,
    IReadOnlyList<EstablishmentStem> Deaths,
    IReadOnlyList<EstablishmentStem> Arrivals,
    int StemsWeeded);

/// <summary>
/// One growing season. The result depends only on the state, the year's work and the seed. The order is fixed:
/// check the work, clear racks, clean or thin, weed, losses, growth, weeds grow back, natural seedlings arrive.
/// </summary>
public static class EstablishmentYear
{
    public static EstablishmentYearResult Advance(EstablishmentState state, EstablishmentActions actions, int seed)
    {
        ArgumentNullException.ThrowIfNull(state);
        ArgumentNullException.ThrowIfNull(actions);
        int year = state.Year + 1;
        if (year > EstablishmentRules.LastEstablishmentYear)
            throw new P1Refusal(EstablishmentRefusals.PeriodOver,
                $"the establishment stage ends after Year {EstablishmentRules.LastEstablishmentYear}");

        // Every request is checked against the state at the start of the year, before anything is worked out.
        var removals = new List<StemRemoval>();
        if (actions.ClearRacks) removals.AddRange(EstablishmentOperations.SelectRackClearance(state));
        if (actions.Cleaning is not null) removals.AddRange(EstablishmentOperations.SelectCleaning(state, actions.Cleaning));
        if (actions.Thinning is not null) removals.AddRange(EstablishmentOperations.SelectThinning(state, actions.Thinning));
        removals.Sort((a, b) => string.CompareOrdinal(a.StemId, b.StemId));
        HashSet<string> weeded = StemsToWeed(state, actions.Weeding);

        BareGroundSite site = state.Site;
        var jobs = removals.ToDictionary(r => r.StemId, r => r.Job, StringComparer.Ordinal);
        EstablishmentStem[] standing = state.LivingStems.Where(s => !jobs.ContainsKey(s.StemId)).ToArray();
        var neighbours = new StemNeighbours(EstablishmentRules.CrowdingReachMaxMm);
        foreach (EstablishmentStem stem in standing) neighbours.Add(stem);

        Dictionary<string, SpeciesSiteReport> fit = SpeciesMoistureTable.SpeciesIds
            .ToDictionary(id => id, site.Evaluate, StringComparer.Ordinal);
        var next = new List<EstablishmentStem>(state.Stems.Count);
        var deaths = new List<EstablishmentStem>();
        int weededCount = 0;
        foreach (EstablishmentStem stem in state.Stems)
        {
            if (!stem.IsLiving)
            {
                next.Add(stem);
                continue;
            }
            if (jobs.TryGetValue(stem.StemId, out StemFate job))
            {
                next.Add(stem with { Fate = job, EndYear = year });
                continue;
            }

            EstablishmentStem now = stem;
            if (weeded.Contains(stem.StemId))
            {
                weededCount++;
                now = now with
                {
                    GrassPermille = now.GrassPermille * EstablishmentRules.WeedingLeavesPermille / 1000,
                    BramblePermille = now.BramblePermille * EstablishmentRules.WeedingLeavesPermille / 1000,
                };
            }
            int weedEffect = WeedEffectPermille(now);
            StemFate fate = YearlyLoss(now, weedEffect, fit[now.SpeciesId], year, seed);
            if (fate != StemFate.Living)
            {
                EstablishmentStem dead = now with { Fate = fate, EndYear = year };
                deaths.Add(dead);
                next.Add(dead);
                continue;
            }
            now = now with { HeightMm = now.HeightMm + HeightGrowthMm(now, weedEffect, fit[now.SpeciesId], neighbours, year, seed) };
            next.Add(now.Origin == StemOrigin.Planted ? WithWeedRegrowth(now, site.Soil) : now);
        }

        List<EstablishmentStem> arrivals = NaturalRegrowth.Arrivals(site, next, fit, year, seed);
        next.AddRange(arrivals);
        return new EstablishmentYearResult(new EstablishmentState(site, year, next),
            removals.AsReadOnly(), deaths.AsReadOnly(), arrivals.AsReadOnly(), weededCount);
    }

    /// <summary>
    /// How strongly weeds hold a planted tree back, 0-1000. Each weed has its full effect on a tree up to 0.3 m tall and fades to
    /// nothing at its own escape height: 1.0 m for grass, 1.5 m for bramble. The stronger effect counts; they are not added.
    /// The shape follows the project's bramble/bracken trial (Model2Trial.md).
    /// </summary>
    internal static int WeedEffectPermille(EstablishmentStem stem) => stem.Origin != StemOrigin.Planted ? 0 : Math.Max(
        FadedPressure(stem.GrassPermille, stem.HeightMm, EstablishmentRules.GrassEscapeHeightMm),
        FadedPressure(stem.BramblePermille, stem.HeightMm, EstablishmentRules.BrambleEscapeHeightMm));

    private static int FadedPressure(int pressure, int heightMm, int escapeHeightMm)
    {
        int fadeMm = escapeHeightMm - EstablishmentRules.WeedFullEffectHeightMm;
        return pressure * Math.Clamp(escapeHeightMm - heightMm, 0, fadeMm) / fadeMm;
    }

    /// <summary>
    /// Losses from the site (first three years) and from weeds (while the tree is short) are added, then settled by one roll.
    /// The larger part is recorded as the cause. Losses of natural regrowth are not modelled.
    /// </summary>
    private static StemFate YearlyLoss(EstablishmentStem stem, int weedEffect, SpeciesSiteReport fit, int year, int seed)
    {
        if (stem.Origin != StemOrigin.Planted) return StemFate.Living;
        int weedLoss = EstablishmentRules.WeedLossStrengthPermille * weedEffect / 1000;
        int siteLoss = year > EstablishmentRules.SiteLossYears ? 0
            : EstablishmentRules.SiteBackgroundLossPermille
              + EstablishmentRules.SiteLossStrengthPermille * (1000 - SiteCompatibility.TierPermille(fit.WorstEstablishmentTier)) / 1000;
        int loss = weedLoss + siteLoss;
        if (loss == 0 || EstablishmentRandom.SurvivalPermille(stem.StemId, year, seed) >= loss) return StemFate.Living;
        return weedLoss > siteLoss ? StemFate.DiedFromWeeds : StemFate.DiedFromSite;
    }

    private static int HeightGrowthMm(EstablishmentStem stem, int weedEffect, SpeciesSiteReport fit, StemNeighbours neighbours, int year, int seed)
    {
        long growth = EstablishmentRules.PotentialHeightGrowthMmPerYear(stem.SpeciesId);
        growth = growth * SiteCompatibility.TierPermille(fit.WorstGrowthTier) / 1000;
        growth = growth * (1000 - EstablishmentRules.WeedGrowthPenaltyPermille * weedEffect / 1000) / 1000;
        growth = growth * CrowdingPermille(stem, neighbours) / 1000;
        return (int)(growth * EstablishmentRandom.GrowthPermille(stem.StemId, year, seed) / 1000);
    }

    /// <summary>
    /// Room to grow, 1000 = free. Each taller neighbour within reach costs a tenth, down to a floor. A neighbour reaches half
    /// its own height, but at least 1 m and at most 3 m.
    /// </summary>
    internal static int CrowdingPermille(EstablishmentStem stem, StemNeighbours neighbours)
    {
        int taller = 0;
        foreach (EstablishmentStem other in neighbours.Around(stem.XMm, stem.ZMm))
        {
            if (other.HeightMm <= stem.HeightMm) continue; // also skips the stem itself
            long reach = Math.Clamp(other.HeightMm * EstablishmentRules.CrowdingReachPerHeightPermille / 1000,
                EstablishmentRules.CrowdingReachMinMm, EstablishmentRules.CrowdingReachMaxMm);
            if (StemNeighbours.DistanceSquared(other, stem.XMm, stem.ZMm) <= reach * reach) taller++;
        }
        return Math.Max(EstablishmentRules.CrowdingFloorPermille, 1000 - taller * EstablishmentRules.CrowdingPenaltyPermille);
    }

    /// <summary>Each weed closes part of the gap to the soil's full cover. Grass is quicker than bramble.</summary>
    private static EstablishmentStem WithWeedRegrowth(EstablishmentStem stem, SiteSoilClass soil) => stem with
    {
        GrassPermille = Towards(stem.GrassPermille, EstablishmentRules.GrassTargetPermille(soil), EstablishmentRules.GrassGainPermille),
        BramblePermille = Towards(stem.BramblePermille, EstablishmentRules.BrambleTargetPermille(soil), EstablishmentRules.BrambleGainPermille),
    };

    private static int Towards(int current, int target, int gainPermille) => current + (target - current) * gainPermille / 1000;

    private static HashSet<string> StemsToWeed(EstablishmentState state, WeedingRequest? request)
    {
        var ids = new HashSet<string>(StringComparer.Ordinal);
        if (request is null) return ids;
        IEnumerable<EstablishmentStem> chosen = request.StemIds is null
            ? state.LivingStems.Where(s => s.Origin == StemOrigin.Planted)
            : EstablishmentOperations.FindLiving(state, request.StemIds);
        foreach (EstablishmentStem stem in chosen)
        {
            if (stem.Origin != StemOrigin.Planted)
                throw new P1Refusal(EstablishmentRefusals.StemNotPlanted, $"{stem.StemId} is natural regrowth; weeding is for planted trees");
            ids.Add(stem.StemId);
        }
        return ids;
    }
}
