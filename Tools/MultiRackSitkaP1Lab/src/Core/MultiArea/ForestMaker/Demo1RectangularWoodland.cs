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
    /// a corridor are not planted and are not replaced elsewhere): N racks give N - 1 corridors. A Demo 1 save made before the
    /// opt-in existed keeps its recipe without it and regenerates its original stand.
    /// A new woodland must keep every management rack at least 14.0 m wide on average (width / racks &gt;= 14.0,
    /// <see cref="Year0RackClearance.RequireDemo1ManagementRacksWideEnough"/>); the builder caps its rack choice at
    /// <see cref="Year0RackClearance.MaxValidRacks"/>. Width, length and rack-count bounds are checked first so their own
    /// refusal codes win; every other input is checked by the ordinary Forest Maker recipe validator.
    /// </summary>
    internal static ForestMakerRecipe CreateRecipe(int widthM, int lengthM, int laneCount, int oakPercent,
        int beechPercent, bool includeMatureEdgeBroadleaves, int seed)
    {
        ForestMakerBounds.RequireRectangleBounds(widthM, lengthM, laneCount);
        Year0RackClearance.RequireDemo1ManagementRacksWideEnough(widthM, laneCount);
        return Unvalidated(widthM, lengthM, laneCount, oakPercent, beechPercent, includeMatureEdgeBroadleaves, seed).RequireValid();
    }

    /// <summary>
    /// The same recipe fields as <see cref="CreateRecipe"/> without any validation. Only for reading Core's own figures (stem
    /// count, anchors, corridors) of a choice that <see cref="CreateRecipe"/> refused for being over the living-tree cap.
    /// </summary>
    internal static ForestMakerRecipe Unvalidated(int widthM, int lengthM, int laneCount, int oakPercent,
        int beechPercent, bool includeMatureEdgeBroadleaves, int seed) =>
        new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null,
            widthM, lengthM, laneCount, StartAgeYears, StemsPerHa, seed, ForestMakerSpeciesMix.CustomSplit,
            oakPercent, beechPercent)
        {
            IncludeMatureEdgeBroadleaves = includeMatureEdgeBroadleaves,
            RectangularBoundaryCellOwnership = true,
            ClearExtractionRackCorridors = true,
        };

    /// <summary>Starts the validated recipe with the Phase 2 defaults, including standard background deer browsing.</summary>
    internal static (ForestMakerResult Generated, MultiAreaContinuation Session) CreateSession(
        int widthM, int lengthM, int laneCount, int oakPercent, int beechPercent, bool includeMatureEdgeBroadleaves, int seed) =>
        ForestMakerGenerator.CreateSession(
            CreateRecipe(widthM, lengthM, laneCount, oakPercent, beechPercent, includeMatureEdgeBroadleaves, seed),
            models: MultiAreaModelSelection.Phase2);
}
