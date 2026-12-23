using static SitkaP1.Core.Terrain.Tests.TestRunner;

namespace SitkaP1.Core.Terrain.Tests;

internal static class SnapshotTests
{
    private const string Suite = "snapshot";

    internal static void Register()
    {
        Add(Suite, "S-01 flat snapshot: IsFlat, zero summary, contours only when requested, flat grounding", () =>
        {
            var grid = TerrainElevationGrid.CreateFlat(40, 25);
            var plain = TerrainSnapshot.FromGrid(grid);
            True(plain.IsFlat, "IsFlat");
            True(plain.Contours is null && plain.ContourIntervalM is null, "no contours unless requested");
            BitEq(0.0, plain.Summary.ReliefM, "zero relief");
            var withContours = TerrainSnapshot.FromGrid(grid, contourIntervalM: 1.0);
            Eq(0, withContours.Contours!.Count, "requested contours on flat ground: empty list");
            var t = plain.SampleTreeGrounding(12.3, 4.5);
            BitEq(0.0, t.ElevationM, "elevation");
            BitEq(0.0, t.SlopeDegrees, "slope");
            BitEq(0.0, t.NormalX, "normal x");
            BitEq(1.0, t.NormalY, "normal y");
            BitEq(0.0, t.NormalZ, "normal z");
            Eq(grid.Cols, plain.Cols, "cols");
            Eq(grid.Rows, plain.Rows, "rows");
            BitEq(grid.CellSizeM, plain.CellSizeM, "cell size");
            BitEq(grid.OriginX, plain.OriginX, "origin x");
            BitEq(grid.OriginZ, plain.OriginZ, "origin z");
        });

        Add(Suite, "S-02 SampleTreeGrounding is bit-identical to the grid's own answers, inside and outside the grid", () =>
        {
            foreach (var preset in Enum.GetValues<TerrainPreset>())
            {
                var grid = TerrainGenerator.Generate(preset, 90.0, 70.0, seed: 5);
                var snap = TerrainSnapshot.FromGrid(grid, contourIntervalM: 2.0);
                for (int i = 0; i < 400; i++)
                {
                    // A fixed, irregular spread of points including some well outside the grid.
                    double x = -20.0 + (i * 37 % 131) * 0.97;
                    double z = -15.0 + (i * 53 % 103) * 0.93;
                    var t = snap.SampleTreeGrounding(x, z);
                    var n = grid.GetSurfaceNormal(x, z);
                    BitEq(grid.GetElevationM(x, z), t.ElevationM, $"{preset} elevation at ({x},{z})");
                    BitEq(grid.GetSlopeDegrees(x, z), t.SlopeDegrees, $"{preset} slope at ({x},{z})");
                    BitEq(n.X, t.NormalX, preset + " normal x");
                    BitEq(n.Y, t.NormalY, preset + " normal y");
                    BitEq(n.Z, t.NormalZ, preset + " normal z");
                }
                Eq(grid.Summarize(), snap.Summary, preset + " summary");
                Eq(TerrainContours.ExtractContours(grid, 2.0).Count, snap.Contours!.Count, preset + " contour count");
                Throws<ArgumentException>(() => snap.SampleTreeGrounding(double.NaN, 1.0), "non-finite query");
            }
        });

        Add(Suite, "S-03 snapshot is immutable and renderer-neutral", () =>
        {
            var snap = TerrainSnapshot.FromGrid(TerrainGenerator.Generate(TerrainPreset.RollingHills, 30, 30, 1), contourIntervalM: 1.0);
            True((object)snap.ElevationsM is not IList<double> && (object)snap.ElevationsM is not System.Collections.ICollection, "elevations read-only");
            True(snap.Contours!.Count > 0 && (object)snap.Contours is not IList<TerrainContourLine> && (object)snap.Contours is not System.Collections.ICollection, "contour list is not a mutable collection");
            True((object)snap.Contours[0].Points is not IList<TerrainContourPoint> && (object)snap.Contours[0].Points is not System.Collections.ICollection, "contour points read-only");
            True(typeof(TerrainSnapshot).GetProperties().All(p => p.SetMethod is null || !p.SetMethod.IsPublic), "no public setters");
            True(typeof(TerrainSnapshot).GetProperties().All(p => p.PropertyType.Namespace is "System" or "System.Collections.Generic" or "System.Collections.ObjectModel" or "SitkaP1.Core.Terrain"),
                "only BCL and terrain types are exposed (no renderer types)");
            Eq(13, snap.Cols, "30 m at 2.5 m needs 13 nodes");
        });
    }
}
