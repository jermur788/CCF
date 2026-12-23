namespace SitkaP1.Core.Terrain;

/// <summary>The minor contour interval and how many minor steps make one major (labelled) contour.</summary>
public readonly record struct TerrainContourSpacing(double MinorIntervalM, int MajorEvery)
{
    public double MajorIntervalM => MinorIntervalM * MajorEvery;
}

/// <summary>
/// Chooses the contour interval from a stand's actual relief (max minus min node height), so a map never shows more than
/// about 30 minor lines between the lowest and highest ground:
/// <list type="bullet">
/// <item>relief up to and including 15 m: 1 m minor, 5 m major;</item>
/// <item>more than 15 m, up to and including 60 m: 2 m minor, 10 m major;</item>
/// <item>more than 60 m, up to and including 150 m: 5 m minor, 25 m major;</item>
/// <item>more than 150 m: 10 m minor, 50 m major.</item>
/// </list>
/// The rule is a display choice only; it does not change any height.
/// </summary>
public static class TerrainContourIntervals
{
    public const double FineReliefLimitM = 15.0;
    public const double MediumReliefLimitM = 60.0;
    public const double CoarseReliefLimitM = 150.0;

    public static TerrainContourSpacing ForRelief(double reliefM)
    {
        if (!double.IsFinite(reliefM) || reliefM < 0)
            throw new ArgumentOutOfRangeException(nameof(reliefM), "relief must be a finite, non-negative number of metres");
        if (reliefM <= FineReliefLimitM) return new TerrainContourSpacing(1.0, 5);
        if (reliefM <= MediumReliefLimitM) return new TerrainContourSpacing(2.0, 5);
        if (reliefM <= CoarseReliefLimitM) return new TerrainContourSpacing(5.0, 5);
        return new TerrainContourSpacing(10.0, 5);
    }
}

/// <summary>One label for a major contour: where it sits (local metres, on the line), its height and its text.</summary>
public readonly record struct TerrainContourLabel(double X, double Z, double ElevationM, string Text);

/// <summary>
/// What a map needs to draw a hilly stand: the node heights in whole millimetres, the chosen contour spacing, the contour
/// polylines clipped to the woodland and rounded to whole centimetres, and a few uncrowded labels on the major lines.
/// Built only for a grid with relief (<see cref="TerrainDisplay.Build"/> returns null for flat ground).
/// </summary>
public sealed class TerrainDisplaySet
{
    internal TerrainDisplaySet(TerrainElevationGrid grid, TerrainSummary summary, TerrainContourSpacing spacing,
        int[] elevationsMm, TerrainContourLine[] contours, TerrainContourLabel[] labels)
    {
        OriginX = grid.OriginX;
        OriginZ = grid.OriginZ;
        CellSizeM = grid.CellSizeM;
        Cols = grid.Cols;
        Rows = grid.Rows;
        Summary = summary;
        Spacing = spacing;
        ElevationsMm = new TerrainReadOnlyList<int>(elevationsMm);
        Contours = new TerrainReadOnlyList<TerrainContourLine>(contours);
        Labels = new TerrainReadOnlyList<TerrainContourLabel>(labels);
    }

    public double OriginX { get; }
    public double OriginZ { get; }
    public double CellSizeM { get; }
    public int Cols { get; }
    public int Rows { get; }
    public TerrainSummary Summary { get; }
    public TerrainContourSpacing Spacing { get; }

    /// <summary>Node heights rounded to whole millimetres, row-major, row 0 = south (same layout as the grid).</summary>
    public TerrainReadOnlyList<int> ElevationsMm { get; }

    /// <summary>Contour pieces inside the woodland, points rounded to whole centimetres.</summary>
    public TerrainReadOnlyList<TerrainContourLine> Contours { get; }

    public TerrainReadOnlyList<TerrainContourLabel> Labels { get; }
}

/// <summary>
/// Builds a <see cref="TerrainDisplaySet"/>: contour interval from relief, contours clipped to the woodland outline,
/// point rounding and label placement. Pure and deterministic.
/// </summary>
public static class TerrainDisplay
{
    /// <summary>Labels sit at most this often along one major line (metres along the line).</summary>
    public const double LabelSpacingM = 45.0;

    /// <summary>A major piece shorter than this gets no label.</summary>
    public const double MinLabelledLengthM = 14.0;

    /// <summary>No two labels (any level) closer than this, so they never crowd.</summary>
    public const double MinLabelGapM = 14.0;

    /// <summary>At most this many labels on one stand.</summary>
    public const int MaxLabels = 32;

    /// <summary>
    /// Contour pieces are thinned (Douglas-Peucker) to within this many metres of the extracted line before rounding, which
    /// drops the near-collinear points marching squares leaves on smooth ground. 5 cm is far below what the map can show.
    /// </summary>
    public const double SimplifyToleranceM = 0.05;

    /// <summary>
    /// Null for flat ground (every node exactly 0.0 m). Otherwise the display set, with contours kept only where they lie
    /// inside at least one of <paramref name="clipPolygons"/> (the rack outlines; pass null or empty to keep the whole grid).
    /// </summary>
    public static TerrainDisplaySet? Build(TerrainElevationGrid grid, IReadOnlyList<IReadOnlyList<TerrainContourPoint>>? clipPolygons)
    {
        ArgumentNullException.ThrowIfNull(grid);
        if (grid.IsFlat) return null;
        var summary = grid.Summarize();
        var spacing = TerrainContourIntervals.ForRelief(summary.ReliefM);

        var heights = grid.ElevationsM;
        var mm = new int[heights.Count];
        for (int i = 0; i < mm.Length; i++) mm[i] = checked((int)Math.Round(heights[i] * 1000.0, MidpointRounding.AwayFromZero));

        var polygons = clipPolygons is null
            ? Array.Empty<TerrainContourPoint[]>()
            : clipPolygons.Where(p => p is not null && p.Count >= 3).Select(p => p.ToArray()).ToArray();
        var pieces = new List<TerrainContourLine>();
        foreach (var line in TerrainContours.ExtractContours(grid, spacing.MinorIntervalM, spacing.MajorEvery))
        {
            foreach (var piece in polygons.Length == 0 ? new List<List<TerrainContourPoint>> { line.Points.ToList() } : Clip(line.Points, polygons))
            {
                var rounded = RoundPoints(Simplify(piece, SimplifyToleranceM));
                if (rounded.Length < 2) continue;
                bool closed = rounded.Length > 2 && rounded[0] == rounded[^1];
                pieces.Add(new TerrainContourLine(line.ElevationM, line.IsMajor, closed, rounded));
            }
        }
        var contours = pieces.ToArray();
        return new TerrainDisplaySet(grid, summary, spacing, mm, contours, PlaceLabels(contours));
    }

    /// <summary>The text of a contour label: "+5 m", "0 m", "-2 m" (invariant culture).</summary>
    public static string LabelText(double elevationM)
    {
        double rounded = Math.Round(elevationM, 2, MidpointRounding.AwayFromZero);
        string number = Math.Abs(rounded).ToString("0.##", System.Globalization.CultureInfo.InvariantCulture);
        if (rounded == 0) return "0 m";
        return (rounded > 0 ? "+" : "-") + number + " m";
    }

    // ------------------------------------------------------------------ clipping

    /// <summary>
    /// The parts of a polyline inside the union of the polygons. Each segment is cut at every polygon edge it crosses; a
    /// sub-segment is kept when its midpoint is inside (or on the edge of) any polygon. Consecutive kept sub-segments join
    /// into one piece, so a line crossing the shared edge of two racks stays one piece.
    /// </summary>
    internal static List<List<TerrainContourPoint>> Clip(TerrainReadOnlyList<TerrainContourPoint> points, TerrainContourPoint[][] polygons)
    {
        var pieces = new List<List<TerrainContourPoint>>();
        List<TerrainContourPoint>? current = null;
        var cuts = new List<double>();
        for (int i = 0; i + 1 < points.Count; i++)
        {
            var a = points[i];
            var b = points[i + 1];
            cuts.Clear();
            cuts.Add(0.0);
            cuts.Add(1.0);
            foreach (var poly in polygons)
            {
                for (int e = 0; e < poly.Length; e++)
                {
                    if (SegmentParameter(a, b, poly[e], poly[(e + 1) % poly.Length]) is double t && t > 0.0 && t < 1.0) cuts.Add(t);
                }
            }
            cuts.Sort();
            for (int c = 0; c + 1 < cuts.Count; c++)
            {
                double t0 = cuts[c], t1 = cuts[c + 1];
                if (t1 - t0 <= 1e-12) continue;
                var mid = Lerp(a, b, (t0 + t1) * 0.5);
                if (InsideAny(polygons, mid.X, mid.Z))
                {
                    var p0 = Lerp(a, b, t0);
                    if (current is null)
                    {
                        current = new List<TerrainContourPoint> { p0 };
                    }
                    current.Add(Lerp(a, b, t1));
                }
                else if (current is not null)
                {
                    pieces.Add(current);
                    current = null;
                }
            }
        }
        if (current is not null) pieces.Add(current);
        return pieces;
    }

    private static TerrainContourPoint Lerp(TerrainContourPoint a, TerrainContourPoint b, double t) =>
        t == 0.0 ? a : t == 1.0 ? b : new TerrainContourPoint(a.X + (b.X - a.X) * t, a.Z + (b.Z - a.Z) * t);

    // Parameter along a-b where it crosses the segment p-q, or null when they do not cross (parallel segments never count).
    private static double? SegmentParameter(TerrainContourPoint a, TerrainContourPoint b, TerrainContourPoint p, TerrainContourPoint q)
    {
        double rx = b.X - a.X, rz = b.Z - a.Z, sx = q.X - p.X, sz = q.Z - p.Z;
        double denom = rx * sz - rz * sx;
        if (Math.Abs(denom) < 1e-15) return null;
        double qpx = p.X - a.X, qpz = p.Z - a.Z;
        double t = (qpx * sz - qpz * sx) / denom;
        double u = (qpx * rz - qpz * rx) / denom;
        if (u < -1e-12 || u > 1 + 1e-12) return null;
        return t;
    }

    internal static bool InsideAny(TerrainContourPoint[][] polygons, double x, double z)
    {
        foreach (var poly in polygons)
        {
            if (Inside(poly, x, z)) return true;
        }
        return false;
    }

    // Even-odd point in polygon, counting a point within 1 mm of an edge as inside.
    private static bool Inside(TerrainContourPoint[] poly, double x, double z)
    {
        bool inside = false;
        for (int i = 0, j = poly.Length - 1; i < poly.Length; j = i++)
        {
            var pi = poly[i];
            var pj = poly[j];
            if (DistanceToSegment(x, z, pj, pi) <= 1e-3) return true;
            if ((pi.Z > z) != (pj.Z > z) && x < (pj.X - pi.X) * (z - pi.Z) / (pj.Z - pi.Z) + pi.X) inside = !inside;
        }
        return inside;
    }

    private static double DistanceToSegment(double x, double z, TerrainContourPoint a, TerrainContourPoint b)
    {
        double dx = b.X - a.X, dz = b.Z - a.Z;
        double len2 = dx * dx + dz * dz;
        double t = len2 <= 0 ? 0 : Math.Clamp(((x - a.X) * dx + (z - a.Z) * dz) / len2, 0, 1);
        double px = a.X + dx * t - x, pz = a.Z + dz * t - z;
        return Math.Sqrt(px * px + pz * pz);
    }

    /// <summary>
    /// Douglas-Peucker thinning: keeps the two ends (so a closed loop stays closed) and every point farther than
    /// <paramref name="toleranceM"/> from the chord of its span. Deterministic (iterative, first farthest point wins).
    /// </summary>
    internal static List<TerrainContourPoint> Simplify(IReadOnlyList<TerrainContourPoint> points, double toleranceM)
    {
        if (points.Count <= 2) return points.ToList();
        var keep = new bool[points.Count];
        keep[0] = keep[^1] = true;
        var spans = new Stack<(int From, int To)>();
        spans.Push((0, points.Count - 1));
        while (spans.Count > 0)
        {
            var (from, to) = spans.Pop();
            double worst = -1;
            int at = -1;
            for (int i = from + 1; i < to; i++)
            {
                double d = DistanceToSegment(points[i].X, points[i].Z, points[from], points[to]);
                if (d > worst) { worst = d; at = i; }
            }
            if (at >= 0 && worst > toleranceM)
            {
                keep[at] = true;
                spans.Push((at, to));
                spans.Push((from, at));
            }
        }
        var output = new List<TerrainContourPoint>();
        for (int i = 0; i < points.Count; i++) if (keep[i]) output.Add(points[i]);
        return output;
    }

    // Whole centimetres; consecutive points that round to the same place are merged.
    private static TerrainContourPoint[] RoundPoints(IReadOnlyList<TerrainContourPoint> points)
    {
        var output = new List<TerrainContourPoint>(points.Count);
        foreach (var p in points)
        {
            var r = new TerrainContourPoint(Round2(p.X), Round2(p.Z));
            if (output.Count == 0 || output[^1] != r) output.Add(r);
        }
        return output.ToArray();
    }

    private static double Round2(double v) => Math.Round(v, 2, MidpointRounding.AwayFromZero) + 0.0;

    // ------------------------------------------------------------------ labels

    // Walk each major piece (in output order) and propose a label half a spacing in (or at the middle of a short piece),
    // then every LabelSpacingM along it. A proposal closer than MinLabelGapM to an accepted label is skipped.
    private static TerrainContourLabel[] PlaceLabels(TerrainContourLine[] contours)
    {
        var labels = new List<TerrainContourLabel>();
        foreach (var line in contours)
        {
            if (!line.IsMajor) continue;
            var pts = line.Points;
            double length = 0;
            for (int i = 0; i + 1 < pts.Count; i++) length += Distance(pts[i], pts[i + 1]);
            if (length < MinLabelledLengthM) continue;
            double first = Math.Min(LabelSpacingM * 0.5, length * 0.5);
            for (double at = first; at <= length - 1e-9 && labels.Count < MaxLabels; at += LabelSpacingM)
            {
                var p = PointAt(pts, at);
                if (labels.Any(l => Math.Sqrt((l.X - p.X) * (l.X - p.X) + (l.Z - p.Z) * (l.Z - p.Z)) < MinLabelGapM)) continue;
                labels.Add(new TerrainContourLabel(Round2(p.X), Round2(p.Z), line.ElevationM, LabelText(line.ElevationM)));
            }
            if (labels.Count >= MaxLabels) break;
        }
        return labels.ToArray();
    }

    private static double Distance(TerrainContourPoint a, TerrainContourPoint b) =>
        Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Z - a.Z) * (b.Z - a.Z));

    private static TerrainContourPoint PointAt(TerrainReadOnlyList<TerrainContourPoint> pts, double along)
    {
        double walked = 0;
        for (int i = 0; i + 1 < pts.Count; i++)
        {
            double d = Distance(pts[i], pts[i + 1]);
            if (walked + d >= along && d > 0) return Lerp(pts[i], pts[i + 1], (along - walked) / d);
            walked += d;
        }
        return pts[pts.Count - 1];
    }
}
