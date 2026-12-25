using static SitkaP1.Core.Terrain.Tests.TestRunner;

namespace SitkaP1.Core.Terrain.Tests;

/// <summary>Drainage, water position, exposure, sun-facing slope and rack trafficability read from the ground shape alone.</summary>
internal static class SiteTests
{
    private const string Suite = "site";
    private static readonly TerrainPreset[] Hilly =
        { TerrainPreset.GentleSlope, TerrainPreset.RollingHills, TerrainPreset.ValleyAndRidge, TerrainPreset.SteepMountainSide };

    // A grid of cols x rows nodes, 2.5 m apart, with heights from a formula of (x, z).
    internal static TerrainElevationGrid Shape(int cols, int rows, Func<double, double, double> height)
    {
        var h = new double[cols * rows];
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++) h[r * cols + c] = height(c * 2.5, r * 2.5);
        return TerrainElevationGrid.Create(0, 0, 2.5, cols, rows, h);
    }

    internal static void Register()
    {
        Add(Suite, "SI-01 level ground: typical water, no exposure and exactly unchanged light everywhere", () =>
        {
            var a = TerrainSiteAnalysis.Analyse(TerrainElevationGrid.CreateFlat(40, 60));
            Eq(16, a.Cols, "cells east-west");
            Eq(24, a.Rows, "cells south-north");
            for (int c = 0; c < a.Count; c++)
            {
                Eq(TerrainWaterPosition.Typical, a.WaterPosition(c), "water " + c);
                BitEq(0.0, a.Exposure(c), "exposure " + c);
                BitEq(1.0, a.SunFactor(c), "sun " + c);
            }
        });

        Add(Suite, "SI-02 every route ends at the edge without a loop, and all the water leaves the grid once", () =>
        {
            foreach (var grid in Hilly.Select(p => TerrainGenerator.Generate(p, 60, 80, 20261)).Append(TerrainElevationGrid.CreateFlat(30, 30)))
            {
                var d = TerrainDrainage.Analyse(grid);
                for (int start = 0; start < d.Count; start++)
                {
                    int cell = start, steps = 0;
                    while (cell != TerrainDrainage.LeavesGrid && steps++ <= d.Count) cell = d.MainReceiver(cell);
                    Eq(TerrainDrainage.LeavesGrid, cell, "route from cell " + start + " leaves the grid");
                    True(d.UpslopeAreaM2(start) >= 6.25 - 1e-9 && d.UpslopeAreaM2(start) <= d.Count * 6.25 + 1e-6, "area within the grid, no catchment beyond it");
                }
            }
        });

        Add(Suite, "SI-03 a pit fills to its spill level and drains out; its floor gathers water", () =>
        {
            // A bowl 3 m deep in ground that is otherwise level.
            var grid = Shape(25, 25, (x, z) => Math.Min(0.0, -3.0 + ((x - 30) * (x - 30) + (z - 30) * (z - 30)) / 80.0));
            var a = TerrainSiteAnalysis.Analyse(grid);
            int floor = a.CellAt(30, 30);
            True(a.Drainage.IsInPit(floor), "floor is in the pit");
            Eq(TerrainWaterPosition.Gathering, a.WaterPosition(floor), "floor gathers");
            True(!a.Drainage.IsInPit(a.CellAt(1, 1)), "corner is not");
            True(a.Exposure(floor) < -0.3, "floor is sheltered");
        });

        Add(Suite, "SI-04 ties are symmetrical: a mirror-image valley gives mirror-image readings", () =>
        {
            var a = TerrainSiteAnalysis.Analyse(Shape(25, 33, (x, z) => Math.Abs(x - 30) * 0.2 + z * 0.03));
            for (int r = 0; r < a.Rows; r++)
                for (int c = 0; c < a.Cols; c++)
                {
                    int here = r * a.Cols + c, mirror = r * a.Cols + (a.Cols - 1 - c);
                    ApproxEq(a.Drainage.UpslopeAreaM2(here), a.Drainage.UpslopeAreaM2(mirror), 1e-6, "area");
                    Eq(a.WaterPosition(here), a.WaterPosition(mirror), "water");
                }
        });

        Add(Suite, "SI-05 two runs over the same grid agree bit for bit", () =>
        {
            foreach (var preset in Hilly)
            {
                var a = TerrainSiteAnalysis.Analyse(TerrainGenerator.Generate(preset, 60, 80, 7));
                var b = TerrainSiteAnalysis.Analyse(TerrainGenerator.Generate(preset, 60, 80, 7));
                for (int c = 0; c < a.Count; c++)
                {
                    BitEq(a.Drainage.WetnessRatio(c), b.Drainage.WetnessRatio(c), "wetness");
                    BitEq(a.Exposure(c), b.Exposure(c), "exposure");
                    BitEq(a.SunFactor(c), b.SunFactor(c), "sun");
                    Eq(a.WaterPosition(c), b.WaterPosition(c), "water");
                    Eq(a.Drainage.MainReceiver(c), b.Drainage.MainReceiver(c), "receiver");
                }
            }
        });

        Add(Suite, "SI-06 shedding ground stands higher and drains drier than gathering ground on every hilly preset", () =>
        {
            foreach (var preset in Hilly)
                foreach (var (w, l) in new[] { (60, 80), (100, 100) })
                    foreach (int seed in new[] { 1, 7, 20261 })
                    {
                        string at = preset + " " + w + "x" + l + " seed " + seed;
                        var a = TerrainSiteAnalysis.Analyse(TerrainGenerator.Generate(preset, w, l, seed));
                        var cells = Enumerable.Range(0, a.Count).ToArray();
                        var shed = cells.Where(c => a.WaterPosition(c) == TerrainWaterPosition.Shedding).ToArray();
                        var gather = cells.Where(c => a.WaterPosition(c) == TerrainWaterPosition.Gathering).ToArray();
                        True(shed.All(c => a.Exposure(c) > 0), "shedding ground is high ground: " + at);
                        // Ridges and valleys exist on these two; a straight slope need not have a hollow.
                        if (preset == TerrainPreset.ValleyAndRidge) True(shed.Length > 0 && gather.Length > 0, "ridge and valley floor found: " + at);
                        if (preset == TerrainPreset.RollingHills) True(gather.Length > 0, "a hollow found: " + at);
                        if (preset == TerrainPreset.SteepMountainSide) True(shed.Length > 0, "a dry upper slope found: " + at);
                        // The highest and lowest tenth of the ground, whatever the preset.
                        var byHeight = cells.OrderBy(a.PositionM).ThenBy(c => c).ToArray();
                        int tenth = byHeight.Length / 10;
                        double low = byHeight.Take(tenth).Average(a.Drainage.WetnessRatio), high = byHeight.TakeLast(tenth).Average(a.Drainage.WetnessRatio);
                        True(high < low, "high ground drains drier (" + high + " < " + low + "): " + at);
                    }
        });

        Add(Suite, "SI-07 a plain slope makes no hollow at its foot; its top is exposed and its foot sheltered", () =>
        {
            var a = TerrainSiteAnalysis.Analyse(Shape(25, 33, (x, z) => (60 - x) * 0.12)); // falls to the east
            for (int c = 0; c < a.Count; c++) True(a.WaterPosition(c) != TerrainWaterPosition.Gathering, "no invented hollow at cell " + c);
            True(a.Exposure(a.CellAt(2, 40)) > 0.2, "top");
            True(a.Exposure(a.CellAt(58, 40)) < -0.2, "foot");
            ApproxEq(0, a.Exposure(a.CellAt(30, 40)), 1e-9, "middle");
        });

        Add(Suite, "SI-08 +Z is north: south-facing ground is sunnier than level, north-facing shadier, east and west alike", () =>
        {
            // Falling to the south means rising with z.
            double Sun(Func<double, double, double> h) { var a = TerrainSiteAnalysis.Analyse(Shape(17, 17, h)); return a.SunFactor(a.CellAt(20, 20)); }
            var south = Shape(17, 17, (x, z) => z * 0.3);
            ApproxEq(180, south.GetAspectDegrees(20, 20)!.Value, 1e-6, "rising with +Z faces south (180)");
            double s = Sun((x, z) => z * 0.3), n = Sun((x, z) => -z * 0.3), e = Sun((x, z) => -x * 0.3), w = Sun((x, z) => x * 0.3);
            True(s > 1.05, "south " + s);
            True(n < 0.90, "north " + n);
            ApproxEq(e, w, 1e-12, "east = west");
            True(n < e && e < s && e < 1.0, "east and west in between " + e);
        });

        Add(Suite, "SI-09 trafficability: each slope limit, the harder of two slopes, and one class worse where water gathers", () =>
        {
            TerrainAccessClass C(double along, double across, bool wet = false) => TerrainTrafficability.Classify(along, across, wet);
            Eq(TerrainAccessClass.Good, C(0, 0), "level");
            Eq(TerrainAccessClass.Good, C(20, 8), "on both good limits");
            Eq(TerrainAccessClass.Slow, C(20.1, 0), "just over along");
            Eq(TerrainAccessClass.Slow, C(0, 8.1), "just over across");
            Eq(TerrainAccessClass.Difficult, C(-41, 0), "downhill counts the same");
            Eq(TerrainAccessClass.Difficult, C(5, 16), "across decides");
            Eq(TerrainAccessClass.SpecialistOnly, C(56, 0), "beyond along");
            Eq(TerrainAccessClass.SpecialistOnly, C(0, 26), "beyond across");
            Eq(TerrainAccessClass.Slow, C(0, 0, wet: true), "wet level ground");
            Eq(TerrainAccessClass.SpecialistOnly, C(41, 0, wet: true), "wet and difficult");
            Eq(TerrainAccessClass.SpecialistOnly, C(90, 90, wet: true), "never beyond the last class");
            Throws<ArgumentException>(() => C(double.NaN, 0), "NaN");
        });

        Add(Suite, "SI-10 a strip splits slope into along and across, covers its whole length and refuses bad ends", () =>
        {
            var grid = Shape(25, 33, (x, z) => z * 0.3); // 30 % rising north
            var a = TerrainSiteAnalysis.Analyse(grid);
            var up = TerrainTrafficability.AlongStrip(grid, a, 30, 0, 30, 80);
            ApproxEq(30, up.SteepestAlongPercent, 1e-9, "along");
            ApproxEq(0, up.SteepestAcrossPercent, 1e-9, "across");
            Eq(TerrainAccessClass.Slow, up.Hardest, "slow up the slope");
            ApproxEq(80, up.LengthM, 1e-12, "length");
            ApproxEq(80, up.GoodM + up.SlowM + up.DifficultM + up.SpecialistOnlyM, 1e-9, "classes add up to the length");
            var side = TerrainTrafficability.AlongStrip(grid, a, 0, 40, 60, 40);
            Eq(TerrainAccessClass.SpecialistOnly, side.Hardest, "the same slope sideways is far harder");
            var level = TerrainElevationGrid.CreateFlat(40, 40);
            var flat = TerrainTrafficability.AlongStrip(level, TerrainSiteAnalysis.Analyse(level), 20, 0, 20, 40);
            Eq(TerrainAccessClass.Good, flat.Hardest, "level is good");
            BitEq(40, flat.GoodM, "all of it");
            Throws<ArgumentException>(() => TerrainTrafficability.AlongStrip(level, TerrainSiteAnalysis.Analyse(level), 5, 5, 5, 5), "no length");
        });

        Add(Suite, "SI-11 the smallest grid and points outside the grid are answered, never thrown", () =>
        {
            var a = TerrainSiteAnalysis.Analyse(TerrainElevationGrid.Create(0, 0, 2.5, 2, 2, new double[] { 0, 1, 2, 3 }));
            Eq(1, a.Count, "one cell");
            Eq(0, a.CellAt(-100, 500), "clamped");
            Eq(TerrainDrainage.LeavesGrid, a.Drainage.MainReceiver(0), "drains off the grid");
            Throws<ArgumentException>(() => a.CellAt(double.NaN, 0), "NaN");
        });
    }
}
