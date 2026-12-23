using static SitkaP1.Core.Terrain.Tests.TestRunner;

namespace SitkaP1.Core.Terrain.Tests;

/// <summary>Contour interval choice, the map display payload (clipping, rounding, thinning, labels) and flat omission.</summary>
internal static class DisplayTests
{
    private const string Suite = "display";

    private static TerrainContourPoint[] Rect(double x0, double z0, double x1, double z1) =>
        new[] { new TerrainContourPoint(x0, z0), new TerrainContourPoint(x1, z0), new TerrainContourPoint(x1, z1), new TerrainContourPoint(x0, z1) };

    private static bool Inside(TerrainContourPoint p, TerrainContourPoint[] r, double tol) =>
        p.X >= r[0].X - tol && p.X <= r[1].X + tol && p.Z >= r[0].Z - tol && p.Z <= r[2].Z + tol;

    private static bool OnCentimetre(double v) => Math.Abs(v * 100.0 - Math.Round(v * 100.0)) < 1e-6;

    internal static void Register()
    {
        Add(Suite, "D-01 interval rule: <=15 m relief 1/5 m, <=60 m 2/10 m, <=150 m 5/25 m, above 10/50 m", () =>
        {
            (double relief, double minor, double major)[] cases =
            {
                (0, 1, 5), (0.001, 1, 5), (12, 1, 5), (15, 1, 5), (15.0001, 2, 10), (32, 2, 10), (60, 2, 10),
                (60.01, 5, 25), (150, 5, 25), (150.5, 10, 50), (900, 10, 50),
            };
            foreach (var (relief, minor, major) in cases)
            {
                var s = TerrainContourIntervals.ForRelief(relief);
                BitEq(minor, s.MinorIntervalM, "minor at " + relief);
                BitEq(major, s.MajorIntervalM, "major at " + relief);
                Eq(5, s.MajorEvery, "every fifth line is major at " + relief);
            }
            Throws<ArgumentOutOfRangeException>(() => TerrainContourIntervals.ForRelief(-0.5), "negative relief");
            Throws<ArgumentOutOfRangeException>(() => TerrainContourIntervals.ForRelief(double.NaN), "NaN relief");
            Throws<ArgumentOutOfRangeException>(() => TerrainContourIntervals.ForRelief(double.PositiveInfinity), "infinite relief");
        });

        Add(Suite, "D-02 flat ground: no display set at all (the map payload omits terrain)", () =>
        {
            True(TerrainDisplay.Build(TerrainElevationGrid.CreateFlat(80, 60), null) is null, "flat grid");
            True(TerrainDisplay.Build(TerrainGenerator.Generate(TerrainPreset.Flat, 80, 60, 7), new[] { Rect(0, 0, 80, 60) }) is null, "Flat preset");
            Throws<ArgumentNullException>(() => TerrainDisplay.Build(null!, null), "null grid");
        });

        Add(Suite, "D-03 every preset with relief: grid heights in whole mm, spacing from the relief, lines on their levels", () =>
        {
            foreach (var preset in new[] { TerrainPreset.GentleSlope, TerrainPreset.RollingHills, TerrainPreset.ValleyAndRidge, TerrainPreset.SteepMountainSide })
            {
                var grid = TerrainGenerator.Generate(preset, 80, 60, 20261223);
                var built = TerrainDisplay.Build(grid, null);
                True(built is not null, preset + " has a display set");
                var set = built!;
                Eq(grid.Cols * grid.Rows, set.ElevationsMm.Count, preset + " one height per node");
                for (int i = 0; i < set.ElevationsMm.Count; i++)
                    Eq((int)Math.Round(grid.ElevationsM[i] * 1000.0, MidpointRounding.AwayFromZero), set.ElevationsMm[i], preset + " node " + i + " in mm");
                Eq(TerrainContourIntervals.ForRelief(grid.Summarize().ReliefM), set.Spacing, preset + " spacing follows relief");
                True(set.Contours.Count > 0, preset + " has contour lines");
                foreach (var line in set.Contours)
                {
                    double steps = line.ElevationM / set.Spacing.MinorIntervalM;
                    ApproxEq(Math.Round(steps), steps, 1e-9, preset + " level is a whole number of intervals");
                    double majors = line.ElevationM / set.Spacing.MajorIntervalM;
                    Eq(Math.Abs(majors - Math.Round(majors)) < 1e-9, line.IsMajor, preset + " major flag at " + line.ElevationM);
                    True(line.Points.Count >= 2, preset + " piece has two points or more");
                    foreach (var p in line.Points)
                    {
                        True(OnCentimetre(p.X) && OnCentimetre(p.Z), preset + " points rounded to whole cm");
                        // Thinning keeps each point within 5 cm of the true line, rounding adds at most 0.71 cm: the engine
                        // height there stays within the slope times that distance of the level.
                        var g = grid.GetGradient(p.X, p.Z);
                        double slope = Math.Sqrt(g.DzDx * g.DzDx + g.DzDz * g.DzDz);
                        ApproxEq(line.ElevationM, grid.GetElevationM(p.X, p.Z), (TerrainDisplay.SimplifyToleranceM + 0.0071) * (slope + 0.05) + 1e-6, preset + " point lies on its level");
                    }
                }
            }
        });

        Add(Suite, "D-04 clipping: every point lies inside the woodland outline, and an outline drops what lies outside", () =>
        {
            var grid = TerrainGenerator.Generate(TerrainPreset.RollingHills, 80, 60, 11);
            var whole = TerrainDisplay.Build(grid, null)!;
            var west = Rect(0, 0, 40, 60);
            var east = Rect(52, 10, 80, 50);
            var clipped = TerrainDisplay.Build(grid, new[] { west, east })!;
            True(clipped.Contours.Count > 0, "pieces remain inside");
            double wholeLength = whole.Contours.Sum(Length), clippedLength = clipped.Contours.Sum(Length);
            True(clippedLength < wholeLength - 1.0, "clipping removes the length outside the outlines");
            foreach (var line in clipped.Contours)
                foreach (var p in line.Points)
                    True(Inside(p, west, 0.011) || Inside(p, east, 0.011), "point inside an outline: " + p);
            foreach (var l in clipped.Labels)
                True(Inside(new TerrainContourPoint(l.X, l.Z), west, 0.011) || Inside(new TerrainContourPoint(l.X, l.Z), east, 0.011), "label inside an outline");
            // The grid itself is never clipped: the map still has the heights for the whole bounding box.
            Eq(whole.ElevationsMm.Count, clipped.ElevationsMm.Count, "full grid kept");
        });

        Add(Suite, "D-05 thinning: fewer points than the raw marching-squares lines; a straight contour keeps only its two ends", () =>
        {
            var grid = TerrainGenerator.Generate(TerrainPreset.GentleSlope, 80, 60, 5);
            int raw = TerrainContours.ExtractContours(grid, 1.0, 5).Sum(l => l.Points.Count);
            var set = TerrainDisplay.Build(grid, null)!;
            int thinned = set.Contours.Sum(l => l.Points.Count);
            True(thinned < raw, "points dropped on a gentle slope (" + thinned + " of " + raw + ")");
            foreach (var line in set.Contours) True(Length(line) > 0, "non-empty piece");

            // A tilted plane (h = 0.1 x): every contour is a straight north-south line, so thinning leaves two points.
            const int cols = 33, rows = 25;
            var heights = new double[cols * rows];
            for (int r = 0; r < rows; r++) for (int c = 0; c < cols; c++) heights[r * cols + c] = 0.1 * (c * 2.5) + 0.013;
            var plane = TerrainDisplay.Build(TerrainElevationGrid.Create(0, 0, 2.5, cols, rows, heights), null)!;
            True(plane.Contours.Count == 8, "eight levels 1..8 m on the plane");
            foreach (var line in plane.Contours) Eq(2, line.Points.Count, "straight line at " + line.ElevationM + " m keeps its two ends");
        });

        Add(Suite, "D-06 labels: only on major lines, uncrowded, capped, plain text, and deterministic", () =>
        {
            var grid = TerrainGenerator.Generate(TerrainPreset.ValleyAndRidge, 120, 120, 99);
            var set = TerrainDisplay.Build(grid, null)!;
            var again = TerrainDisplay.Build(grid, null)!;
            True(set.Labels.Count > 0 && set.Labels.Count <= TerrainDisplay.MaxLabels, "some labels, at most the cap");
            foreach (var l in set.Labels)
            {
                double majors = l.ElevationM / set.Spacing.MajorIntervalM;
                ApproxEq(Math.Round(majors), majors, 1e-9, "label on a major level");
                Eq(TerrainDisplay.LabelText(l.ElevationM), l.Text, "text from the level");
                True(set.Contours.Any(c => c.IsMajor && c.ElevationM == l.ElevationM), "a major line at the label's level");
            }
            for (int i = 0; i < set.Labels.Count; i++)
                for (int j = i + 1; j < set.Labels.Count; j++)
                    True(Hypot(set.Labels[i].X - set.Labels[j].X, set.Labels[i].Z - set.Labels[j].Z) >= TerrainDisplay.MinLabelGapM - 1e-9, "labels kept apart");
            Eq(set.Labels.Count, again.Labels.Count, "same label count");
            for (int i = 0; i < set.Labels.Count; i++) Eq(set.Labels[i], again.Labels[i], "same label " + i);
            Eq(set.Contours.Count, again.Contours.Count, "same contour count");
            Eq("+5 m", TerrainDisplay.LabelText(5), "positive");
            Eq("0 m", TerrainDisplay.LabelText(0), "zero");
            Eq("-2 m", TerrainDisplay.LabelText(-2), "negative");
            Eq("+12.5 m", TerrainDisplay.LabelText(12.5), "half metre");
        });
    }

    private static double Hypot(double dx, double dz) => Math.Sqrt(dx * dx + dz * dz);

    private static double Length(TerrainContourLine line)
    {
        double sum = 0;
        for (int i = 1; i < line.Points.Count; i++) sum += Hypot(line.Points[i].X - line.Points[i - 1].X, line.Points[i].Z - line.Points[i - 1].Z);
        return sum;
    }
}
