namespace SitkaP1.Core;

/// <summary>
/// Whole-woodland figures for the page header (SPEC-multi-2d-tutorial-part1-v1, TUT-P1-R17). Read-only and display-only:
/// it is never saved, never hashed and never read by the annual pipeline.
/// </summary>
/// <param name="LivingCount">Living trees across every area.</param>
/// <param name="AreaHa">Total area of every area, in hectares.</param>
/// <param name="AverageDbhCm">Arithmetic mean DBH of living trees, in cm (DR-02). 0 when nothing is living.</param>
/// <param name="BasalAreaM2PerHa">Living-tree basal area over the total area, in m²/ha. 0 when nothing is living.</param>
/// <param name="CropTreeCount">Sum of each area's Crop Tree set.</param>
internal sealed record WoodlandStandSummary(int LivingCount, double AreaHa, double AverageDbhCm,
    double BasalAreaM2PerHa, int CropTreeCount);

internal static class WoodlandStandSummaries
{
    /// <summary>
    /// Pools every area. The living-tree population and the basal-area formula match <see cref="WorkRules.Summarize"/>, so a
    /// single-area woodland shows the same basal area here as in its per-area stand. "Average DBH" is the plain arithmetic
    /// mean (owner ruling DR-02: the copy says "average trunk width"); the per-area quadratic mean DBH is a separate figure.
    /// Pure: no RNG, no state, no I/O.
    /// </summary>
    internal static WoodlandStandSummary Compute(
        IReadOnlyList<(IEnumerable<AnnualTree> Trees, float AreaHa, int CropTreeCount)> areas)
    {
        int livingCount = 0;
        double areaHa = 0.0;
        double dbhSum = 0.0;
        double squaredDbhSum = 0.0;
        int cropTreeCount = 0;
        foreach (var (trees, area, crops) in areas)
        {
            areaHa += area;
            cropTreeCount += crops;
            foreach (var tree in trees)
            {
                if (!tree.IsLiving) continue;
                livingCount++;
                dbhSum += tree.DbhCm;
                squaredDbhSum += (double)tree.DbhCm * tree.DbhCm;
            }
        }
        if (livingCount == 0 || areaHa <= 0.0)
            return new WoodlandStandSummary(livingCount, areaHa, 0.0, 0.0, cropTreeCount);

        double averageDbhCm = dbhSum / livingCount;
        double basalAreaPerHa = squaredDbhSum * (Math.PI / 40000.0) / areaHa;
        return new WoodlandStandSummary(livingCount, areaHa, averageDbhCm, basalAreaPerHa, cropTreeCount);
    }
}
