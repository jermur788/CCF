namespace SitkaP1.Core.Establishment;

/// <summary>
/// The only random draws in this module. Each is a stateless keyed roll under its own salt, so a draw for one stem or cell can
/// never move another's, and woodlands that do not use this module draw nothing.
/// </summary>
internal static class EstablishmentRandom
{
    /// <summary>Whether a planted stem dies this year.</summary>
    internal static int SurvivalPermille(string stemId, int year, int seed) => Roll(RngSalts.EstablishmentSurvival + stemId, year, seed, 1000);

    /// <summary>How well one stem grows this year: from 900 to 1100 permille.</summary>
    internal static int GrowthPermille(string stemId, int year, int seed)
    {
        const int spread = EstablishmentRules.GrowthVariationPermille;
        return 1000 - spread + Roll(RngSalts.EstablishmentGrowth + stemId, year, seed, 2 * spread + 1);
    }

    /// <summary>One of the draws for a natural-regrowth cell; <paramref name="what"/> names the draw.</summary>
    internal static int Regrowth(string cellId, string what, int year, int seed, int exclusiveMax) =>
        Roll(RngSalts.EstablishmentRegrowth + cellId + "/" + what, year, seed, exclusiveMax);

    /// <summary>A whole number from 0 to exclusiveMax - 1. The roll has 24 random bits, so this double product is exact.</summary>
    private static int Roll(string key, int year, int seed, int exclusiveMax) =>
        (int)(SimulationRandom.Roll(DerivedManifest.RngModelVersion, key, year, seed) * (double)exclusiveMax);
}
