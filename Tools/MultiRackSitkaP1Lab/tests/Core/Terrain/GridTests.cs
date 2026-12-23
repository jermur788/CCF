using static SitkaP1.Core.Terrain.Tests.TestRunner;

namespace SitkaP1.Core.Terrain.Tests;

internal static class GridTests
{
    private const string Suite = "grid";

    // Tolerances for the analytic plane checks: bilinear blending of exact plane values only adds rounding error.
    private const double ElevationTolM = 1e-9;
    private const double GradientTol = 1e-12;
    private const double AngleTolDeg = 1e-9;

    internal static void Register()
    {
        Add(Suite, "G-01 flat grid is exactly 0.0 m, 0.0 degrees, normal (0,1,0), aspect null everywhere", () =>
        {
            var flat = TerrainElevationGrid.CreateFlat(30.0, 20.0);
            True(flat.IsFlat, "IsFlat");
            Eq(13, flat.Cols, "cols for 30 m at 2.5 m");
            Eq(9, flat.Rows, "rows for 20 m at 2.5 m");
            foreach (var (x, z) in SamplePoints(flat))
            {
                BitEq(0.0, flat.GetElevationM(x, z), "elevation");
                BitEq(0.0, flat.GetSlopeDegrees(x, z), "slope degrees");
                BitEq(0.0, flat.GetSlopePercent(x, z), "slope percent");
                True(flat.GetAspectDegrees(x, z) is null, "aspect is null on flat ground");
                var n = flat.GetSurfaceNormal(x, z);
                BitEq(0.0, n.X, "normal x");
                BitEq(1.0, n.Y, "normal y");
                BitEq(0.0, n.Z, "normal z");
                var g = flat.GetGradient(x, z);
                BitEq(0.0, g.DzDx, "dz/dx");
                BitEq(0.0, g.DzDz, "dz/dz");
            }
            var s = flat.Summarize();
            BitEq(0.0, s.MinElevationM, "min");
            BitEq(0.0, s.MaxElevationM, "max");
            BitEq(0.0, s.ReliefM, "relief");
            BitEq(0.0, s.MeanElevationM, "mean");
            BitEq(0.0, s.MeanSlopeDegrees, "mean slope");
            BitEq(0.0, s.MaxSlopeDegrees, "max slope");
            BitEq(0.0, s.SteepAreaFraction, "steep fraction");
            Eq(12 * 8, s.CellCount, "cell count");
            var fit = flat.FitPlane();
            BitEq(0.0, fit.SlopeDegrees, "plane slope");
            True(fit.AspectDegrees is null, "plane aspect null");
        });

        Add(Suite, "G-02 coverage rule: the fewest cells that reach the stand edge, never trimmed; exact multiples get no extra cell", () =>
        {
            Eq((13, 9), TerrainElevationGrid.NodeCountsCovering(30.0, 20.0, 2.5), "exact multiples get no extra cell");
            var odd = TerrainElevationGrid.CreateFlat(31.0, 20.1, 2.5);
            Eq(14, odd.Cols, "31 m needs 13 cells (32.5 m)");
            Eq(10, odd.Rows, "20.1 m needs 9 cells (22.5 m)");
            True(odd.MaxX >= 31.0 && odd.MaxX - 31.0 < 2.5, "east overhang is under one cell");
            True(odd.MaxZ >= 20.1 && odd.MaxZ - 20.1 < 2.5, "north overhang is under one cell");
            Eq((2, 2), TerrainElevationGrid.NodeCountsCovering(0.3, 0.3, 2.5), "a tiny stand still gets one cell");
            Eq((4, 4), TerrainElevationGrid.NodeCountsCovering(0.3 * 10, 0.1 * 30, 1.0), "0.3*10 and 0.1*30 do not round up an extra cell");
            var shifted = TerrainElevationGrid.CreateFlat(10.0, 10.0, 2.0, originX: -5.0, originZ: 100.0);
            True(shifted.IsInsideBounds(-5.0, 100.0) && shifted.IsInsideBounds(5.0, 110.0), "origin offset is honoured");
            Throws<ArgumentOutOfRangeException>(() => TerrainElevationGrid.CreateFlat(0.0, 10.0), "zero width");
            Throws<ArgumentOutOfRangeException>(() => TerrainElevationGrid.CreateFlat(double.NaN, 10.0), "NaN width");
            Throws<ArgumentOutOfRangeException>(() => TerrainElevationGrid.CreateFlat(2047 * 2.5 + 1.0, 10.0), "over 2048 nodes");
            Throws<ArgumentOutOfRangeException>(() => TerrainElevationGrid.CreateFlat(10.0, 10.0, 0.49), "cell below 0.5 m");
            Throws<ArgumentOutOfRangeException>(() => TerrainElevationGrid.CreateFlat(10.0, 10.0, 25.01), "cell above 25 m");
            Eq(2048, TerrainElevationGrid.CreateFlat(2047 * 2.5, 2.5).Cols, "exactly 2048 nodes is allowed");
        });

        Add(Suite, "G-03 construction validates shape, finiteness and range, and stores -0.0 as +0.0", () =>
        {
            double[] four = { 0, 1, 2, 3 };
            True(TerrainElevationGrid.TryCreate(0, 0, 2.5, 2, 2, four, out _, out _), "valid 2x2");
            Throws<ArgumentException>(() => TerrainElevationGrid.Create(0, 0, 2.5, 2, 2, new double[] { 0, 1, double.NaN, 3 }), "NaN sample");
            Throws<ArgumentException>(() => TerrainElevationGrid.Create(0, 0, 2.5, 2, 2, new double[] { 0, double.PositiveInfinity, 2, 3 }), "infinite sample");
            Throws<ArgumentException>(() => TerrainElevationGrid.Create(0, 0, 2.5, 2, 2, new double[] { 0, 1, 2 }), "too few samples");
            Throws<ArgumentException>(() => TerrainElevationGrid.Create(0, 0, 2.5, 1, 4, four), "one column");
            Throws<ArgumentException>(() => TerrainElevationGrid.Create(0, 0, 0.4, 2, 2, four), "cell too small");
            Throws<ArgumentException>(() => TerrainElevationGrid.Create(0, 0, 26, 2, 2, four), "cell too large");
            Throws<ArgumentException>(() => TerrainElevationGrid.Create(double.NaN, 0, 2.5, 2, 2, four), "NaN origin");
            Throws<ArgumentException>(() => TerrainElevationGrid.Create(2e8, 0, 2.5, 2, 2, four), "absurd origin");
            Throws<ArgumentException>(() => TerrainElevationGrid.Create(0, 0, 2.5, 2, 2, new double[] { 0, 0, 0, 20_000.5 }), "elevation beyond 20 km");
            Throws<ArgumentException>(() => TerrainElevationGrid.Create(0, 0, 2.5, 2049, 2, new double[2049 * 2]), "too many columns");
            True(!TerrainElevationGrid.TryCreate(0, 0, 2.5, 2, 2, new double[] { 0, 1, 2 }, out var none, out string? why) && none is null && why!.Contains("expected 4"), "TryCreate explains");

            var negZero = TerrainElevationGrid.Create(-0.0, -0.0, 2.5, 2, 2, new[] { -0.0, -0.0, -0.0, -0.0 });
            BitEq(0.0, negZero.GetNodeElevationM(0, 0), "-0.0 sample stored as +0.0");
            BitEq(0.0, negZero.OriginX, "-0.0 origin stored as +0.0");
            True(negZero.IsFlat, "-0.0 everywhere is flat");
            Eq(TerrainElevationGrid.CreateFlat(2.5, 2.5).ComputeDeterministicHash(), negZero.ComputeDeterministicHash(), "-0.0 hashes like +0.0");
        });

        Add(Suite, "G-04 grid is immutable: defensive copy in, read-only view and fresh copies out", () =>
        {
            double[] source = { 1, 2, 3, 4, 5, 6 };
            var grid = TerrainElevationGrid.Create(0, 0, 1.0, 3, 2, source);
            source[0] = 999;
            BitEq(1.0, grid.GetNodeElevationM(0, 0), "changing the caller's array has no effect");
            double[] copy = grid.CopyElevations();
            copy[1] = 999;
            BitEq(2.0, grid.GetNodeElevationM(1, 0), "changing a copy has no effect");
            object view = grid.ElevationsM;
            True(view is IReadOnlyList<double> && view is not IList<double> && view is not System.Collections.ICollection, "read-only list with no writable interface or SyncRoot");
            True(view is not double[], "the view is not the backing array");
            double[] fromView = grid.ElevationsM.ToArray();
            fromView[2] = 999;
            BitEq(3.0, grid.GetNodeElevationM(2, 0), "changing ToArray's copy has no effect");
            Eq(6, grid.ElevationsM.Count, "count");
            Eq("1,2,3,4,5,6", string.Join(",", grid.ElevationsM), "enumeration order is row-major");
            True(typeof(TerrainElevationGrid).GetProperties().All(p => p.SetMethod is null || !p.SetMethod.IsPublic), "no public setters");
            Throws<ArgumentOutOfRangeException>(() => grid.GetNodeElevationM(3, 0), "node column out of range");
            Throws<ArgumentOutOfRangeException>(() => grid.GetNodeElevationM(0, -1), "node row out of range");
        });

        Add(Suite, "G-05 analytic plane y = ax + bz + c: elevation, slope, aspect and normal at interior, edge and corner points, all compass directions", () =>
        {
            var cases = new (double A, double B, double Aspect)[]
            {
                (-0.1, 0.0, 90.0),   // falls to the east
                (0.1, 0.0, 270.0),   // falls to the west
                (0.0, -0.1, 0.0),    // falls to the north
                (0.0, 0.1, 180.0),   // falls to the south
                (-0.2, -0.2, 45.0),  // north-east
                (0.3, 0.3, 225.0),   // south-west
                (0.05, -0.12, Bearing(0.05, -0.12)),
            };
            foreach (var (a, b, aspect) in cases)
            {
                var grid = Plane(a, b, 7.0, originX: 100.0, originZ: -50.0, cell: 2.5, cols: 9, rows: 7);
                double slope = Math.Atan(Math.Sqrt(a * a + b * b)) * 180.0 / Math.PI;
                double len = Math.Sqrt(a * a + b * b + 1.0);
                foreach (var (x, z) in SamplePoints(grid))
                {
                    double cx = Math.Clamp(x, grid.OriginX, grid.MaxX), cz = Math.Clamp(z, grid.OriginZ, grid.MaxZ);
                    string at = $"a={a} b={b} at ({x},{z})";
                    ApproxEq(a * cx + b * cz + 7.0, grid.GetElevationM(x, z), ElevationTolM, "elevation " + at);
                    var g = grid.GetGradient(x, z);
                    ApproxEq(a, g.DzDx, GradientTol, "dz/dx " + at);
                    ApproxEq(b, g.DzDz, GradientTol, "dz/dz " + at);
                    ApproxEq(slope, grid.GetSlopeDegrees(x, z), AngleTolDeg, "slope " + at);
                    ApproxEq(100.0 * Math.Sqrt(a * a + b * b), grid.GetSlopePercent(x, z), 1e-9, "percent " + at);
                    double got = grid.GetAspectDegrees(x, z) ?? double.NaN;
                    ApproxEq(0.0, AngleDiff(aspect, got), AngleTolDeg, "aspect " + at + " got " + got);
                    True(got >= 0.0 && got < 360.0, "aspect in [0, 360)");
                    var n = grid.GetSurfaceNormal(x, z);
                    ApproxEq(1.0, Math.Sqrt(n.X * n.X + n.Y * n.Y + n.Z * n.Z), 1e-12, "unit normal " + at);
                    True(n.Y > 0.0, "normal points up");
                    ApproxEq(-a / len, n.X, 1e-12, "normal x " + at);
                    ApproxEq(1.0 / len, n.Y, 1e-12, "normal y " + at);
                    ApproxEq(-b / len, n.Z, 1e-12, "normal z " + at);
                }
                var fit = grid.FitPlane();
                ApproxEq(slope, fit.SlopeDegrees, AngleTolDeg, "plane fit slope");
                ApproxEq(0.0, AngleDiff(aspect, fit.AspectDegrees!.Value), AngleTolDeg, "plane fit aspect");
            }
        });

        Add(Suite, "G-06 clamping, bounds and non-finite query coordinates", () =>
        {
            var grid = Plane(0.2, -0.1, 3.0, originX: 10.0, originZ: 20.0, cell: 2.0, cols: 6, rows: 5);
            BitEq(grid.GetElevationM(10.0, 20.0), grid.GetElevationM(-1e6, -1e6), "far south-west clamps to the corner");
            BitEq(grid.GetElevationM(grid.MaxX, 24.0), grid.GetElevationM(1e9, 24.0), "far east clamps to the east edge");
            BitEq(grid.GetNodeElevationM(5, 4), grid.GetElevationM(grid.MaxX, grid.MaxZ), "north-east corner is the last node");
            True(grid.IsInsideBounds(10.0, 20.0) && grid.IsInsideBounds(grid.MaxX, grid.MaxZ), "corners are inside");
            True(!grid.IsInsideBounds(9.999, 21.0) && !grid.IsInsideBounds(12.0, grid.MaxZ + 1e-9), "just outside");
            True(!grid.IsInsideBounds(double.NaN, 21.0) && !grid.IsInsideBounds(12.0, double.PositiveInfinity), "non-finite is outside");
            foreach (var bad in new[] { double.NaN, double.PositiveInfinity, double.NegativeInfinity })
            {
                Throws<ArgumentException>(() => grid.GetElevationM(bad, 21.0), "elevation x " + bad);
                Throws<ArgumentException>(() => grid.GetGradient(12.0, bad), "gradient z " + bad);
                Throws<ArgumentException>(() => grid.GetSlopeDegrees(bad, bad), "slope");
                Throws<ArgumentException>(() => grid.GetAspectDegrees(bad, 21.0), "aspect");
                Throws<ArgumentException>(() => grid.GetSurfaceNormal(12.0, bad), "normal");
            }
            // Exactly at a node, elevation is the stored node value itself.
            BitEq(grid.GetNodeElevationM(2, 3), grid.GetElevationM(grid.NodeX(2), grid.NodeZ(3)), "node value returned exactly");
        });

        Add(Suite, "G-07 deterministic hash: repeatable, sensitive to every input, pinned golden value", () =>
        {
            var grid = NationalGridSample();
            string h = grid.ComputeDeterministicHash();
            Eq(h, grid.ComputeDeterministicHash(), "same grid, same hash");
            Eq(h, NationalGridSample().ComputeDeterministicHash(), "rebuilt grid, same hash");
            Eq(64, h.Length, "SHA-256 hex length");
            True(h == h.ToLowerInvariant(), "lowercase hex");

            double[] v = grid.CopyElevations();
            v[7] = BitConverter.Int64BitsToDouble(BitConverter.DoubleToInt64Bits(v[7]) + 1);
            True(TerrainElevationGrid.Create(grid.OriginX, grid.OriginZ, 2.5, 5, 4, v).ComputeDeterministicHash() != h, "one-ulp sample change");
            True(TerrainElevationGrid.Create(grid.OriginX + 1, grid.OriginZ, 2.5, 5, 4, grid.CopyElevations()).ComputeDeterministicHash() != h, "origin x");
            True(TerrainElevationGrid.Create(grid.OriginX, grid.OriginZ + 1, 2.5, 5, 4, grid.CopyElevations()).ComputeDeterministicHash() != h, "origin z");
            True(TerrainElevationGrid.Create(grid.OriginX, grid.OriginZ, 2.0, 5, 4, grid.CopyElevations()).ComputeDeterministicHash() != h, "cell size");
            True(TerrainElevationGrid.Create(grid.OriginX, grid.OriginZ, 2.5, 4, 5, grid.CopyElevations()).ComputeDeterministicHash() != h, "shape (same samples, cols and rows swapped)");

            // Independent re-implementation of the documented byte layout gives the same digest.
            var bytes = new List<byte>(System.Text.Encoding.ASCII.GetBytes("CCF-TERRAIN-ELEVATION-GRID-V1"));
            void Int(int value) { var b = new byte[4]; System.Buffers.Binary.BinaryPrimitives.WriteInt32LittleEndian(b, value); bytes.AddRange(b); }
            void Dbl(double value) { var b = new byte[8]; System.Buffers.Binary.BinaryPrimitives.WriteInt64LittleEndian(b, BitConverter.DoubleToInt64Bits(value)); bytes.AddRange(b); }
            Int(5); Int(4); Dbl(712345.5); Dbl(734567.25); Dbl(2.5);
            foreach (double s in grid.ElevationsM) Dbl(s);
            Eq(Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(bytes.ToArray())).ToLowerInvariant(), h, "documented layout");

            // Pinned: the byte layout is fixed (little-endian int32/IEEE-754 bits), so this value is the same on every machine.
            Eq(Golden.SmallPlaneHash, h, "golden hash of the fixed small plane");
        });

        Add(Suite, "G-08 summary: elevation stats over nodes, slope stats over cell centres, configurable steep threshold", () =>
        {
            double a = -Math.Tan(25.0 * Math.PI / 180.0);
            var steep = Plane(a, 0.0, 100.0, originX: 0.0, originZ: 0.0, cell: 2.5, cols: 11, rows: 5);
            var s = steep.Summarize();
            ApproxEq(25.0, s.MeanSlopeDegrees, AngleTolDeg, "mean slope");
            ApproxEq(25.0, s.MaxSlopeDegrees, AngleTolDeg, "max slope");
            BitEq(1.0, s.SteepAreaFraction, "every cell is above 20 degrees");
            BitEq(20.0, s.SteepThresholdDegrees, "default threshold");
            BitEq(0.0, steep.Summarize(30.0).SteepAreaFraction, "no cell above 30 degrees");
            ApproxEq(100.0 + a * 25.0, s.MinElevationM, 1e-9, "min at the east edge");
            BitEq(100.0, s.MaxElevationM, "max at the west edge");
            ApproxEq(-a * 25.0, s.ReliefM, 1e-9, "relief");
            ApproxEq(100.0 + a * 12.5, s.MeanElevationM, 1e-9, "mean");
            Eq(40, s.CellCount, "cells");

            // Half the stand steep: west cells level, east cells on a 30 degree ramp.
            double ramp = Math.Tan(30.0 * Math.PI / 180.0);
            double[] v = new double[21 * 3];
            for (int r = 0; r < 3; r++)
                for (int c = 0; c < 21; c++)
                    v[r * 21 + c] = c <= 10 ? 0.0 : (c - 10) * 2.5 * ramp;
            var half = TerrainElevationGrid.Create(0, 0, 2.5, 21, 3, v).Summarize();
            // Cells 0-8 are level; cell 9 blends into the ramp (about 8.2 degrees, not steep); cell 10 (about 23.4) and
            // cells 11-19 (30) are steep: 10 of 20 cells.
            ApproxEq(10.0 / 20.0, half.SteepAreaFraction, 1e-12, "steep fraction for half a ramp");
            Throws<ArgumentOutOfRangeException>(() => steep.Summarize(0.0), "zero threshold");
            Throws<ArgumentOutOfRangeException>(() => steep.Summarize(90.0), "90 degree threshold");
            Throws<ArgumentOutOfRangeException>(() => steep.Summarize(double.NaN), "NaN threshold");
        });
    }

    internal static void RegisterLargeOrigin()
    {
        Add(Suite, "G-09 at real map origins, interpolation between nodes follows the node positions: a plane is reproduced and heights rise steadily", () =>
        {
            foreach (var (ox, oz, cell) in new[] { (100000000.0, -100000000.0, 0.6), (712345.5, 734567.25, 2.5), (-99999999.3, 12345678.9, 0.7) })
            {
                const int cols = 30, rows = 20;
                double[] v = new double[cols * rows];
                for (int r = 0; r < rows; r++)
                    for (int c = 0; c < cols; c++)
                        v[r * cols + c] = 0.3 * (c * cell) - 0.2 * (r * cell);
                var g = TerrainElevationGrid.Create(ox, oz, cell, cols, rows, v);
                double previous = double.NegativeInfinity;
                for (int c = 0; c < cols - 1; c++)
                {
                    foreach (double f in new[] { 0.0, 0.25, 0.5, 0.75, 0.999999 })
                    {
                        double x = g.NodeX(c) + f * (g.NodeX(c + 1) - g.NodeX(c));
                        double z = g.NodeZ(7);
                        double h = g.GetElevationM(x, z);
                        ApproxEq(0.3 * (c + f) * cell - 0.2 * (7 * cell), h, 1e-6, $"plane at origin ({ox},{oz}) col {c} + {f}");
                        True(h >= previous, "heights never step backwards along the row");
                        previous = h;
                        ApproxEq(0.3, g.GetGradient(x, z).DzDx, 1e-9, "east gradient");
                    }
                }
            }
        });
    }

    /// <summary>A small 5 x 4 tilted grid at national-grid coordinates, heights measured from its own origin.</summary>
    private static TerrainElevationGrid NationalGridSample()
    {
        double[] v = new double[5 * 4];
        for (int r = 0; r < 4; r++)
            for (int c = 0; c < 5; c++)
                v[r * 5 + c] = 41.25 + 0.13 * (c * 2.5) - 0.07 * (r * 2.5);
        return TerrainElevationGrid.Create(712345.5, 734567.25, 2.5, 5, 4, v);
    }

    internal static TerrainElevationGrid Plane(double a, double b, double c, double originX, double originZ, double cell, int cols, int rows)
    {
        double[] v = new double[cols * rows];
        for (int r = 0; r < rows; r++)
            for (int col = 0; col < cols; col++)
                v[r * cols + col] = a * (originX + col * cell) + b * (originZ + r * cell) + c;
        return TerrainElevationGrid.Create(originX, originZ, cell, cols, rows, v);
    }

    /// <summary>Interior, node, edge, corner and outside points for a grid.</summary>
    internal static IEnumerable<(double X, double Z)> SamplePoints(TerrainElevationGrid g)
    {
        double x0 = g.OriginX, z0 = g.OriginZ, x1 = g.MaxX, z1 = g.MaxZ, cell = g.CellSizeM;
        yield return (x0 + 0.37 * cell, z0 + 0.81 * cell);     // interior, off-node
        yield return (x0 + 2.5 * cell, z0 + 1.25 * cell);      // interior, mid-edge
        yield return (x0 + cell, z0 + cell);                    // interior node
        yield return ((x0 + x1) / 2.0, (z0 + z1) / 2.0);        // centre
        yield return (x0, z0 + 0.4 * cell);                     // west edge
        yield return (x1, z0 + 1.6 * cell);                     // east edge
        yield return (x0 + 0.7 * cell, z0);                     // south edge
        yield return (x0 + 1.3 * cell, z1);                     // north edge
        yield return (x0, z0);                                  // corners
        yield return (x1, z1);
        yield return (x0, z1);
        yield return (x1, z0);
        yield return (x1 - 0.01 * cell, z1 - 0.01 * cell);      // just inside the north-east corner
        yield return (x0 - 50.0, z0 + 0.5 * cell);              // outside: clamped
        yield return (x1 + 3.0, z1 + 1000.0);
    }

    /// <summary>Downhill compass bearing of the plane y = ax + bz + c.</summary>
    internal static double Bearing(double a, double b)
    {
        double d = Math.Atan2(-a, -b) * 180.0 / Math.PI;
        return d < 0 ? d + 360.0 : d;
    }

    internal static double AngleDiff(double expected, double actual)
    {
        double d = Math.Abs(expected - actual) % 360.0;
        return d > 180.0 ? 360.0 - d : d;
    }
}
