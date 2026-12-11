namespace SitkaP1.Core;

/// <summary>The Demo 1 rectangular woodland profile for the pure-forestry simulation.</summary>
internal static class Demo1RectangularWoodland
{
    internal const int StartAgeYears = 25;
    internal const int StemsPerHa = 2_100;

    /// <summary>
    /// Creates a validated, seeded three-species recipe in whole metres. The cohort has a target Sitka share of
    /// 100 minus the oak and beech percentages. The mature-edge option reserves eight stems within the stocking quota.
    /// Rack boundaries use the Demo 1 cell-ownership rule, so every in-range width and rack count has a valid grid.
    /// Every new recipe also carries the persisted extraction-corridor opt-in, so each shared rack boundary gets a 4.0 m
    /// unplanted extraction corridor (a gameplay and management representation of extraction racks; stems that would stand in
    /// a corridor are not planted and are not replaced elsewhere). A Demo 1 save made before the opt-in existed keeps its
    /// recipe without it and regenerates its original stand. Racks too narrow for non-overlapping corridors are refused.
    /// Invalid inputs are rejected by the ordinary Forest Maker recipe validator.
    /// </summary>
    internal static ForestMakerRecipe CreateRecipe(int widthM, int lengthM, int laneCount, int oakPercent,
        int beechPercent, bool includeMatureEdgeBroadleaves, int seed) =>
        new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null,
            widthM, lengthM, laneCount, StartAgeYears, StemsPerHa, seed, ForestMakerSpeciesMix.CustomSplit,
            oakPercent, beechPercent)
        {
            IncludeMatureEdgeBroadleaves = includeMatureEdgeBroadleaves,
            RectangularBoundaryCellOwnership = true,
            ClearExtractionRackCorridors = true,
        }.RequireValid();

    /// <summary>Starts the validated recipe with the Phase 2 defaults, including standard background deer browsing.</summary>
    internal static (ForestMakerResult Generated, MultiAreaContinuation Session) CreateSession(
        int widthM, int lengthM, int laneCount, int oakPercent, int beechPercent, bool includeMatureEdgeBroadleaves, int seed) =>
        ForestMakerGenerator.CreateSession(
            CreateRecipe(widthM, lengthM, laneCount, oakPercent, beechPercent, includeMatureEdgeBroadleaves, seed),
            models: MultiAreaModelSelection.Phase2);
}
