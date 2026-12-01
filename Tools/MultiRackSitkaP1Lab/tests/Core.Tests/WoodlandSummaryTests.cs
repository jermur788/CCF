namespace SitkaP1.Core.Tests;

/// <summary>
/// TUT-P1-R17 (Core part): the whole-woodland header summary. Areas use hectare values that are exact in float (0.25, 0.5),
/// so every expected value below is a hand-computed constant.
/// </summary>
internal static class WoodlandSummaryTests
{
    private const double Tolerance = 1e-12;

    private static AnnualTree Living(string id, float dbhCm) => new(id, 0f, 0f, 25, dbhCm, 15f, 2f);

    private static AnnualTree Dead(string id, float dbhCm) =>
        new(id, 0f, 0f, 25, dbhCm, 15f, 2f, new AnnualDeath(id, 1, "test", "test"));

    private static void Near(double expected, double actual, string what) =>
        T.True(Math.Abs(expected - actual) <= Tolerance, $"{what}: expected {expected:R}, got {actual:R}");

    internal static void Register()
    {
        T.Add("TUT-P1 summary: no areas gives all zeros", () =>
        {
            var s = WoodlandStandSummaries.Compute(Array.Empty<(IEnumerable<AnnualTree>, float, int)>());
            T.Eq(0, s.LivingCount, "living");
            T.Eq(0.0, s.AreaHa, "area");
            T.Eq(0.0, s.AverageDbhCm, "average DBH");
            T.Eq(0.0, s.BasalAreaM2PerHa, "basal area");
            T.Eq(0, s.CropTreeCount, "crop trees");
        });

        T.Add("TUT-P1 summary: an area with only dead trees has zero DBH and basal area but keeps its area", () =>
        {
            var s = WoodlandStandSummaries.Compute(new (IEnumerable<AnnualTree>, float, int)[]
            {
                (new[] { Dead("d1", 30f), Dead("d2", 40f) }, 0.25f, 0),
            });
            T.Eq(0, s.LivingCount, "living");
            T.Eq(0.25, s.AreaHa, "area");
            T.Eq(0.0, s.AverageDbhCm, "average DBH");
            T.Eq(0.0, s.BasalAreaM2PerHa, "basal area");
        });

        T.Add("TUT-P1 summary: one area excludes dead trees (mean 15 cm, BA 0.05·π m²/ha)", () =>
        {
            var s = WoodlandStandSummaries.Compute(new (IEnumerable<AnnualTree>, float, int)[]
            {
                (new[] { Living("a", 10f), Living("b", 20f), Dead("c", 30f) }, 0.25f, 1),
            });
            T.Eq(2, s.LivingCount, "living");
            T.Eq(0.25, s.AreaHa, "area");
            Near(15.0, s.AverageDbhCm, "average DBH = (10 + 20) / 2");
            // (10² + 20²)·π / 40000 / 0.25 = 0.05·π
            Near(0.15707963267948966, s.BasalAreaM2PerHa, "basal area");
            T.Eq(1, s.CropTreeCount, "crop trees");
        });

        T.Add("TUT-P1 summary: two unequal areas pool trees and weight basal area by hectares", () =>
        {
            var s = WoodlandStandSummaries.Compute(new (IEnumerable<AnnualTree>, float, int)[]
            {
                (new[] { Living("a1", 10f), Living("a2", 20f) }, 0.25f, 2),
                (new[] { Living("b1", 30f), Dead("b2", 40f) }, 0.5f, 1),
            });
            T.Eq(3, s.LivingCount, "living");
            T.Eq(0.75, s.AreaHa, "area");
            // Pooled arithmetic mean (10 + 20 + 30) / 3, not the quadratic mean √(1400 / 3) ≈ 21.6.
            Near(20.0, s.AverageDbhCm, "pooled arithmetic mean DBH");
            // (100 + 400 + 900)·π / 40000 / 0.75 = 0.035·π / 0.75. A plain mean of the two per-area BAs would be ≈ 0.1492.
            Near(0.14660765716752368, s.BasalAreaM2PerHa, "hectare-weighted basal area");
            T.Eq(3, s.CropTreeCount, "crop trees summed");
        });

        T.Add("TUT-P1 summary: one area's basal area equals WorkRules.Summarize", () =>
        {
            var trees = new[] { Living("a", 12.5f), Living("b", 31f), Dead("c", 44f), Living("d", 7.25f) };
            var s = WoodlandStandSummaries.Compute(new (IEnumerable<AnnualTree>, float, int)[] { (trees, 0.5f, 0) });
            var stand = WorkRules.Summarize(trees, 0.5f);
            T.Eq(stand.LivingCount, s.LivingCount, "living");
            Near(stand.BasalAreaM2PerHa, s.BasalAreaM2PerHa, "basal area");
        });
    }
}
