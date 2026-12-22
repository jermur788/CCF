using static SitkaP1.Core.Terrain.Tests.TestRunner;

namespace SitkaP1.Core.Terrain.Tests;

internal static class ContourTests
{
    private const string Suite = "contours";

    internal static void Register()
    {
        Add(Suite, "C-01 flat and level grids produce no contours", () =>
        {
            Eq(0, TerrainContours.ExtractContours(TerrainElevationGrid.CreateFlat(50, 30), 1.0).Count, "flat");
            Eq(0, TerrainContours.ExtractContours(TerrainElevationGrid.Create(0, 0, 2.5, 3, 3, Enumerable.Repeat(5.0, 9).ToArray()), 1.0).Count, "level plateau at 5 m");
        });

        Add(Suite, "C-02 tilted planes give straight, correctly spaced lines at the expected elevations, with correct major flags", () =>
        {
            // h = 0.1 x + 0.013 over x 0..50: levels 0.5 .. 5.0, each a straight north-south line 5 m apart.
            var plane = Build(21, 11, 2.5, (x, z) => 0.1 * x + 0.013);
            var lines = TerrainContours.ExtractContours(plane, 0.5, majorEvery: 5);
            Eq(10, lines.Count, "ten levels between 0.013 and 5.013");
            for (int i = 0; i < lines.Count; i++)
            {
                var line = lines[i];
                double level = (i + 1) * 0.5;
                BitEq(level, line.ElevationM, "level " + i);
                Eq((i + 1) % 5 == 0, line.IsMajor, "major flag at " + level);
                True(!line.IsClosed, "open line");
                Eq(11, line.Points.Count, "one point per node row");
                double expectedX = (level - 0.013) / 0.1;
                foreach (var p in line.Points) ApproxEq(expectedX, p.X, 1e-9, "straight north-south line at " + level);
                BitEq(0.0, line.Points[0].Z, "starts on the south edge");
                BitEq(25.0, line.Points[^1].Z, "ends on the north edge");
                if (i > 0) ApproxEq(5.0, line.Points[0].X - lines[i - 1].Points[0].X, 1e-9, "5 m spacing");
            }
            AssertWellFormed(plane, lines);

            // A diagonal plane: every point must lie exactly on its level.
            var diagonal = Build(11, 11, 2.5, (x, z) => 0.05 * x + 0.05 * z + 0.01);
            var diag = TerrainContours.ExtractContours(diagonal, 0.25);
            Eq(10, diag.Count, "levels 0.25 .. 2.5");
            foreach (var line in diag)
                foreach (var p in line.Points)
                    ApproxEq(line.ElevationM, 0.05 * p.X + 0.05 * p.Z + 0.01, 1e-9, "point on the plane level");
            AssertWellFormed(diagonal, diag);
        });

        Add(Suite, "C-03 nodes exactly on a level: no duplicate points, zero-length segments, broken or doubled lines", () =>
        {
            // h = x / 5 puts node column k exactly on level 0.5 k.
            var exact = Build(11, 5, 2.5, (x, z) => x / 5.0);
            var lines = TerrainContours.ExtractContours(exact, 0.5);
            Eq(10, lines.Count, "levels 0.5 .. 5.0; the minimum level 0 produces nothing");
            for (int i = 0; i < lines.Count; i++)
            {
                Eq(5, lines[i].Points.Count, "one point per node, unbroken");
                foreach (var p in lines[i].Points) BitEq(2.5 * (i + 1), p.X, "line runs exactly through node column " + (i + 1));
            }
            AssertWellFormed(exact, lines);

            // A single peak node exactly on a level collapses to a point and is dropped; a lower level is a closed diamond.
            var peak = TerrainElevationGrid.Create(0, 0, 2.5, 3, 3, new double[] { 0, 0, 0, 0, 1, 0, 0, 0, 0 });
            Eq(0, TerrainContours.ExtractContours(peak, 1.0).Count, "contour exactly at the peak height is a point, so none");
            var diamond = TerrainContours.ExtractContours(peak, 0.5).Single();
            True(diamond.IsClosed, "diamond is closed");
            Eq(5, diamond.Points.Count, "four corners plus the repeated start");
            Eq(diamond.Points[0], diamond.Points[^1], "closed loop repeats its first point");

            // A one-node-wide ridge exactly on the level gives one line, not two identical ones.
            var ridge = TerrainElevationGrid.Create(0, 0, 2.5, 5, 3, new double[] { 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0 });
            var ridgeLines = TerrainContours.ExtractContours(ridge, 1.0);
            Eq(1, ridgeLines.Count, "ridge at the level gives a single line");
            Eq(5, ridgeLines[0].Points.Count, "along the five ridge nodes");
            // Part of a ridge on the level, surrounded by lower ground: a there-and-back loop that collapses away.
            var stub = TerrainElevationGrid.Create(0, 0, 2.5, 5, 3, new double[] { 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0 });
            Eq(0, TerrainContours.ExtractContours(stub, 1.0).Count, "an isolated ridge exactly at the level has zero area, so no line");
            AssertWellFormed(stub, TerrainContours.ExtractContours(stub, 0.5));
        });

        Add(Suite, "C-04 a round hill gives closed loops at the right radius; slopes at the edge give open lines", () =>
        {
            // h = 10 - r^2 / 50 around (25, 25): the 8 m contour is the circle r = 10.
            var hill = Build(21, 21, 2.5, (x, z) => 10.0 - ((x - 25.0) * (x - 25.0) + (z - 25.0) * (z - 25.0)) / 50.0);
            var lines = TerrainContours.ExtractContours(hill, 2.0, majorEvery: 5);
            var eight = lines.Where(l => l.ElevationM == 8.0).ToList();
            Eq(1, eight.Count, "one 8 m line");
            True(eight[0].IsClosed, "8 m line is a closed loop");
            Eq(eight[0].Points[0], eight[0].Points[^1], "closed loop repeats its first point");
            True(eight[0].Points.Count >= 16, "loop has a reasonable number of points");
            foreach (var p in eight[0].Points)
                ApproxEq(10.0, Math.Sqrt((p.X - 25.0) * (p.X - 25.0) + (p.Z - 25.0) * (p.Z - 25.0)), 0.15, "radius of the 8 m loop");
            True(!lines.Any(l => l.ElevationM == 10.0), "the summit level (a single node) produces no line");
            True(lines.Where(l => l.ElevationM < -5.0).All(l => !l.IsClosed), "low contours are cut by the grid edge");
            True(lines.Where(l => l.ElevationM is 0.0 or -10.0).All(l => l.IsMajor), "multiples of 10 m are major");
            True(!lines.Single(l => l.ElevationM == 4.0).IsMajor, "4 m is minor");
            AssertWellFormed(hill, lines);
        });

        Add(Suite, "C-05 saddle cells are resolved consistently by the cell-centre value", () =>
        {
            // SW and NE high (1), SE and NW low (0). Centre = 0.5.
            var saddle = TerrainElevationGrid.Create(0, 0, 2.5, 2, 2, new double[] { 1, 0, 0, 1 });
            var joined = TerrainContours.ExtractContours(saddle, 0.5);   // centre on the level counts as high: high corners joined
            Eq(2, joined.Count, "two lines");
            True(HasLine(joined, (1.25, 0.0), (2.5, 1.25)), "line cutting off the low south-east corner");
            True(HasLine(joined, (0.0, 1.25), (1.25, 2.5)), "line cutting off the low north-west corner");

            var separated = TerrainContours.ExtractContours(saddle, 0.6); // centre 0.5 is below 0.6: low corners joined
            Eq(2, separated.Count, "two lines");
            True(HasLine(separated, (1.0, 0.0), (0.0, 1.0)), "line cutting off the high south-west corner");
            True(HasLine(separated, (1.5, 2.5), (2.5, 1.5)), "line cutting off the high north-east corner");

            var mirrored = TerrainElevationGrid.Create(0, 0, 2.5, 2, 2, new double[] { 0, 1, 1, 0 });
            var m = TerrainContours.ExtractContours(mirrored, 0.5);
            True(HasLine(m, (1.25, 0.0), (0.0, 1.25)) && HasLine(m, (2.5, 1.25), (1.25, 2.5)), "mirrored saddle cuts off the low SW and NE corners");

            // A checkerboard of saddles still yields well-formed, non-branching lines.
            var board = Build(6, 6, 1.0, (x, z) => ((int)x + (int)z) % 2 == 0 ? 1.0 : 0.0);
            AssertWellFormed(board, TerrainContours.ExtractContours(board, 0.5));
        });

        Add(Suite, "C-06 negative elevations: exact levels, +0.0 at zero and major flags on negative multiples", () =>
        {
            var g = Build(11, 3, 2.5, (x, z) => x / 5.0 - 3.0);   // nodes -3.0 .. 2.0 in 0.5 m steps
            var lines = TerrainContours.ExtractContours(g, 0.5, majorEvery: 4);
            var levels = lines.Select(l => l.ElevationM).ToArray();
            Eq("-2.5,-2,-1.5,-1,-0.5,0,0.5,1,1.5,2", string.Join(",", levels.Select(v => v.ToString(System.Globalization.CultureInfo.InvariantCulture))), "levels");
            BitEq(0.0, lines.Single(l => l.ElevationM == 0.0).ElevationM, "zero level is +0.0");
            Eq("-2,0,2", string.Join(",", lines.Where(l => l.IsMajor).Select(l => l.ElevationM.ToString(System.Globalization.CultureInfo.InvariantCulture))), "majors every 4th level");
            AssertWellFormed(g, lines);
        });

        Add(Suite, "C-07 generated terrain: deterministic, every point finite, inside the grid and exactly on its level", () =>
        {
            foreach (var preset in new[] { TerrainPreset.RollingHills, TerrainPreset.ValleyAndRidge, TerrainPreset.SteepMountainSide, TerrainPreset.GentleSlope })
            {
                var g = TerrainGenerator.Generate(preset, 120.0, 90.0, seed: 77);
                var a = TerrainContours.ExtractContours(g, 1.0);
                var b = TerrainContours.ExtractContours(g, 1.0);
                True(a.Count > 0, preset + " has contours");
                Eq(a.Count, b.Count, preset + " repeat count");
                for (int i = 0; i < a.Count; i++)
                {
                    Eq(a[i].Points.Count, b[i].Points.Count, preset + " repeat points");
                    for (int j = 0; j < a[i].Points.Count; j++) Eq(a[i].Points[j], b[i].Points[j], preset + " repeat point");
                }
                AssertWellFormed(g, a);
            }
        });

        Add(Suite, "C-08 absurd requests are refused up front instead of exhausting memory", () =>
        {
            var hills = TerrainGenerator.RollingHills(60, 60, seed: 1, reliefM: 300.0);
            Throws<ArgumentOutOfRangeException>(() => TerrainContours.ExtractContours(hills, 0.0), "zero interval");
            Throws<ArgumentOutOfRangeException>(() => TerrainContours.ExtractContours(hills, -1.0), "negative interval");
            Throws<ArgumentOutOfRangeException>(() => TerrainContours.ExtractContours(hills, double.NaN), "NaN interval");
            Throws<ArgumentOutOfRangeException>(() => TerrainContours.ExtractContours(hills, double.PositiveInfinity), "infinite interval");
            Throws<ArgumentOutOfRangeException>(() => TerrainContours.ExtractContours(hills, 0.009), "interval under 1 cm");
            Throws<ArgumentOutOfRangeException>(() => TerrainContours.ExtractContours(hills, 0.1), "300 m relief at 0.1 m needs 3000 levels");
            Throws<ArgumentOutOfRangeException>(() => TerrainContours.ExtractContours(hills, 1.0, majorEvery: 0), "majorEvery 0");
            Throws<ArgumentNullException>(() => TerrainContours.ExtractContours(null!, 1.0), "null grid");

            // 1000 x 1000 checkerboard of 0 / 100 m with 0.1 m contours: ~2 billion crossing points, refused by the estimate.
            double[] board = new double[1000 * 1000];
            for (int i = 0; i < board.Length; i++) board[i] = ((i / 1000) + (i % 1000)) % 2 == 0 ? 0.0 : 100.0;
            var spiky = TerrainElevationGrid.Create(0, 0, 0.5, 1000, 1000, board);
            var started = DateTime.UtcNow;
            Throws<ArgumentOutOfRangeException>(() => TerrainContours.ExtractContours(spiky, 0.1), "point budget");
            True((DateTime.UtcNow - started).TotalSeconds < 10.0, "refusal is quick");
        });
    }

    internal static TerrainElevationGrid Build(int cols, int rows, double cell, Func<double, double, double> height)
    {
        double[] v = new double[cols * rows];
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                v[r * cols + c] = height(c * cell, r * cell);
        return TerrainElevationGrid.Create(0, 0, cell, cols, rows, v);
    }

    private static bool HasLine(IReadOnlyList<TerrainContourLine> lines, (double X, double Z) a, (double X, double Z) b) =>
        lines.Any(l => l.Points.Count == 2 &&
            ((Near(l.Points[0], a) && Near(l.Points[1], b)) || (Near(l.Points[0], b) && Near(l.Points[1], a))));

    private static bool Near(TerrainContourPoint p, (double X, double Z) q) => Math.Abs(p.X - q.X) < 1e-9 && Math.Abs(p.Z - q.Z) < 1e-9;

    /// <summary>Shared structural checks for any contour output.</summary>
    internal static void AssertWellFormed(TerrainElevationGrid grid, IReadOnlyList<TerrainContourLine> lines)
    {
        double previous = double.NegativeInfinity;
        foreach (var line in lines)
        {
            True(line.ElevationM >= previous, "lines are ordered by level");
            previous = line.ElevationM;
            True(line.Points.Count >= 2, "at least two points");
            for (int i = 0; i < line.Points.Count; i++)
            {
                var p = line.Points[i];
                True(double.IsFinite(p.X) && double.IsFinite(p.Z), "finite point (no NaN)");
                True(grid.IsInsideBounds(p.X, p.Z), $"point ({p.X},{p.Z}) inside the grid");
                ApproxEq(line.ElevationM, grid.GetElevationM(p.X, p.Z), 1e-9, "point lies on its level");
                if (i > 0) True(line.Points[i - 1] != p, "no zero-length segment / repeated point");
                if (i > 1) True(line.Points[i - 2] != p, "no there-and-back spike");
            }
            if (line.IsClosed)
            {
                Eq(line.Points[0], line.Points[^1], "closed loop repeats its first point");
                True(line.Points.Count >= 4, "closed loop has at least three distinct points");
            }
            else
            {
                True(OnBoundary(grid, line.Points[0]) && OnBoundary(grid, line.Points[^1]), "open lines end on the grid boundary");
            }
        }
    }

    private static bool OnBoundary(TerrainElevationGrid g, TerrainContourPoint p) =>
        p.X == g.OriginX || p.X == g.MaxX || p.Z == g.OriginZ || p.Z == g.MaxZ;
}
