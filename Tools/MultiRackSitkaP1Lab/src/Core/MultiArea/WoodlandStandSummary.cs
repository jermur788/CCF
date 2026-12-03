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
/// <param name="HabitatTreeCount">Sum of each area's Habitat Tree set (session-only, MULTI-2D-ENGINE-FOUNDATION-V1 R2).</param>
/// <param name="StemsPerHa">Living stems over the total area. 0 when nothing is living.</param>
/// <param name="TimberVolumeM3">Sum of <see cref="FallenDeadwoodRecord.StemVolumeM3"/> over living stems, total m³ for the woodland.</param>
/// <param name="TimberVolumeM3PerHa"><paramref name="TimberVolumeM3"/> over the total area, m³/ha.</param>
/// <param name="HasThinningBaseline">True once a thinning has executed in this session (R5).</param>
/// <param name="LastThinningBaseline">The most recent pre-thinning baseline, or null when there is none.</param>
/// <param name="DeltaDbhSinceLastThin">Current average DBH minus the baseline's, in cm; null (never 0) with no baseline.</param>
/// <param name="DeltaBaSinceLastThin">Current basal area minus the baseline's, in m²/ha; null with no baseline.</param>
/// <param name="DeltaVolumeSinceLastThin">Current total timber volume minus the baseline's, in m³ (whole woodland); null with no baseline.</param>
internal sealed record WoodlandStandSummary(int LivingCount, double AreaHa, double AverageDbhCm,
    double BasalAreaM2PerHa, int CropTreeCount, int HabitatTreeCount = 0, double StemsPerHa = 0.0,
    double TimberVolumeM3 = 0.0, double TimberVolumeM3PerHa = 0.0, bool HasThinningBaseline = false,
    PreThinningBaseline? LastThinningBaseline = null, double? DeltaDbhSinceLastThin = null,
    double? DeltaBaSinceLastThin = null, double? DeltaVolumeSinceLastThin = null);

/// <summary>One area's input to the whole-woodland summary.</summary>
internal sealed record WoodlandStandArea(IEnumerable<AnnualTree> Trees, float AreaHa, int CropTreeCount, int HabitatTreeCount);

internal static class WoodlandStandSummaries
{
    /// <summary>
    /// Pools every area. The living-tree population and the basal-area formula match <see cref="WorkRules.Summarize"/>, so a
    /// single-area woodland shows the same basal area here as in its per-area stand. "Average DBH" is the plain arithmetic
    /// mean (owner ruling DR-02: the copy says "average trunk width"); the per-area quadratic mean DBH is a separate figure.
    /// Pure: no RNG, no state, no I/O. No habitat marks and no thinning baseline are known to this overload.
    /// </summary>
    internal static WoodlandStandSummary Compute(
        IReadOnlyList<(IEnumerable<AnnualTree> Trees, float AreaHa, int CropTreeCount)> areas) =>
        Compute(areas.Select(area => new WoodlandStandArea(area.Trees, area.AreaHa, area.CropTreeCount, 0)).ToArray(), null);

    /// <summary>
    /// The same pooled figures plus the Habitat Tree count and, when <paramref name="lastBaseline"/> is given, the three R5
    /// deltas (current minus baseline). Each delta therefore includes the immediate effect of the thinning itself (the removed
    /// stems) as well as the growth since. With no baseline every delta is null.
    /// </summary>
    internal static WoodlandStandSummary Compute(IReadOnlyList<WoodlandStandArea> areas, PreThinningBaseline? lastBaseline)
    {
        int cropTreeCount = 0, habitatTreeCount = 0;
        foreach (var area in areas)
        {
            cropTreeCount += area.CropTreeCount;
            habitatTreeCount += area.HabitatTreeCount;
        }
        var figures = StandFigures.Of(areas.Select(area => (area.Trees, area.AreaHa)));
        return new WoodlandStandSummary(figures.LivingCount, figures.AreaHa, figures.AverageDbhCm, figures.BasalAreaM2PerHa,
            cropTreeCount, habitatTreeCount, figures.StemsPerHa, figures.TimberVolumeM3, figures.TimberVolumeM3PerHa,
            HasThinningBaseline: lastBaseline is not null,
            LastThinningBaseline: lastBaseline,
            DeltaDbhSinceLastThin: lastBaseline is null ? null : figures.AverageDbhCm - lastBaseline.AverageDbhCm,
            DeltaBaSinceLastThin: lastBaseline is null ? null : figures.BasalAreaM2PerHa - lastBaseline.BasalAreaM2PerHa,
            DeltaVolumeSinceLastThin: lastBaseline is null ? null : figures.TimberVolumeM3 - lastBaseline.TimberVolumeM3);
    }
}
