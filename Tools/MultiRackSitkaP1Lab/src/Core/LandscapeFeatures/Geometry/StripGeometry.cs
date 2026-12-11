namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>Why a centreline/width pair cannot form a strip.</summary>
internal enum StripGeometryProblem
{
    None = 0,
    TooFewPoints,
    NonFiniteCoordinate,
    ZeroLengthSegment,
    NonPositiveWidth,
    BendTooSharp,
    SegmentTooShortForBend,
    SelfOverlapping,
}

/// <summary>
/// Shared, feature-agnostic strip geometry: an ordered (X, Z) centreline with a constant width.
/// <para>
/// Each centreline segment owns one convex quadrilateral of half-width W/2. Ends are flat (perpendicular) and
/// neighbouring pieces meet on the bend bisector (mitre join), so pieces share an edge and never overlap.
/// Bends sharper than 90 degrees are refused. Domain rules (widths, exclusion, crossings) live in the feature
/// planners, not here.
/// </para>
/// </summary>
internal sealed class StripGeometry
{
    /// <summary>Largest direction change at a centreline vertex, in degrees.</summary>
    public const double MaxTurnDegrees = 90.0;

    private readonly LandPoint[] points;
    private readonly LandPoint[][] pieces;

    private StripGeometry(LandPoint[] points, double widthM, LandPoint[][] pieces)
    {
        this.points = points;
        this.pieces = pieces;
        WidthM = widthM;
        LengthM = LandMath.PolylineLength(points);
    }

    public IReadOnlyList<LandPoint> Points => points;
    public double WidthM { get; }
    public double HalfWidthM => WidthM / 2.0;
    public double LengthM { get; }
    public IReadOnlyList<IReadOnlyList<LandPoint>> Pieces => pieces;

    /// <summary>Validates the centreline itself (point count, finiteness, zero-length segments) without a width.</summary>
    public static StripGeometryProblem ValidateCentreline(IReadOnlyList<LandPoint>? centreline)
    {
        if (centreline is null || centreline.Count < 2)
        {
            return StripGeometryProblem.TooFewPoints;
        }
        for (int i = 0; i < centreline.Count; i++)
        {
            if (!centreline[i].IsFinite)
            {
                return StripGeometryProblem.NonFiniteCoordinate;
            }
        }
        for (int i = 0; i + 1 < centreline.Count; i++)
        {
            if (LandMath.Distance(centreline[i], centreline[i + 1]) <= LandscapeTolerances.GeometryEpsilonM)
            {
                return StripGeometryProblem.ZeroLengthSegment;
            }
        }
        return StripGeometryProblem.None;
    }

    public static StripGeometryProblem TryCreate(IReadOnlyList<LandPoint>? centreline, double widthM, out StripGeometry? strip)
    {
        strip = null;
        StripGeometryProblem problem = ValidateCentreline(centreline);
        if (problem != StripGeometryProblem.None)
        {
            return problem;
        }
        if (!double.IsFinite(widthM) || widthM <= 0.0)
        {
            return StripGeometryProblem.NonPositiveWidth;
        }
        LandPoint[] pts = centreline!.ToArray();
        int n = pts.Length;
        double h = widthM / 2.0;

        // Turn angle and mitre set-back at each interior vertex.
        var setBack = new double[n];
        for (int i = 1; i < n - 1; i++)
        {
            double turn = TurnDegrees(pts[i - 1], pts[i], pts[i + 1]);
            if (Math.Abs(turn) > MaxTurnDegrees + LandscapeTolerances.AngleToleranceDeg)
            {
                return StripGeometryProblem.BendTooSharp;
            }
            setBack[i] = h * Math.Tan(Math.Abs(turn) * Math.PI / 360.0);
        }
        for (int i = 0; i + 1 < n; i++)
        {
            if (setBack[i] + setBack[i + 1] > LandMath.Distance(pts[i], pts[i + 1]) + LandscapeTolerances.GeometryEpsilonM)
            {
                return StripGeometryProblem.SegmentTooShortForBend;
            }
        }
        // Non-adjacent segments closer than the width would make the footprint overlap itself.
        for (int i = 0; i + 1 < n; i++)
        {
            for (int j = i + 2; j + 1 < n; j++)
            {
                if (LandMath.SegmentSegmentDistance(pts[i], pts[i + 1], pts[j], pts[j + 1]) < widthM - LandscapeTolerances.GeometryEpsilonM)
                {
                    return StripGeometryProblem.SelfOverlapping;
                }
            }
        }

        var corners = new (LandPoint Left, LandPoint Right)[n];
        for (int i = 0; i < n; i++)
        {
            corners[i] = CornerPair(pts, i, h);
        }
        var built = new LandPoint[n - 1][];
        for (int i = 0; i + 1 < n; i++)
        {
            built[i] = new[] { corners[i].Right, corners[i + 1].Right, corners[i + 1].Left, corners[i].Left };
        }
        strip = new StripGeometry(pts, widthM, built);
        return StripGeometryProblem.None;
    }

    /// <summary>Signed direction change at b in degrees: positive turns left (counter-clockwise).</summary>
    public static double TurnDegrees(LandPoint a, LandPoint b, LandPoint c)
    {
        LandPoint d1 = LandMath.Direction(a, b);
        LandPoint d2 = LandMath.Direction(b, c);
        double cross = d1.X * d2.Z - d1.Z * d2.X;
        double dot = d1.X * d2.X + d1.Z * d2.Z;
        return Math.Atan2(cross, dot) * 180.0 / Math.PI;
    }

    private static (LandPoint Left, LandPoint Right) CornerPair(LandPoint[] pts, int i, double h)
    {
        int n = pts.Length;
        if (i == 0 || i == n - 1)
        {
            LandPoint d = i == 0 ? LandMath.Direction(pts[0], pts[1]) : LandMath.Direction(pts[n - 2], pts[n - 1]);
            var left = new LandPoint(-d.Z, d.X);
            return (new LandPoint(pts[i].X + left.X * h, pts[i].Z + left.Z * h),
                    new LandPoint(pts[i].X - left.X * h, pts[i].Z - left.Z * h));
        }
        LandPoint d1 = LandMath.Direction(pts[i - 1], pts[i]);
        LandPoint d2 = LandMath.Direction(pts[i], pts[i + 1]);
        var n1 = new LandPoint(-d1.Z, d1.X);
        var n2 = new LandPoint(-d2.Z, d2.X);
        double mx = n1.X + n2.X;
        double mz = n1.Z + n2.Z;
        double ml = Math.Sqrt(mx * mx + mz * mz);
        var m = new LandPoint(mx / ml, mz / ml);
        double reach = h / (m.X * n1.X + m.Z * n1.Z);
        return (new LandPoint(pts[i].X + m.X * reach, pts[i].Z + m.Z * reach),
                new LandPoint(pts[i].X - m.X * reach, pts[i].Z - m.Z * reach));
    }

    /// <summary>Inside the footprint or within <paramref name="marginM"/> of it (edge-inclusive).</summary>
    public bool ContainsWithin(LandPoint p, double marginM)
    {
        for (int i = 0; i < pieces.Length; i++)
        {
            if (ConvexPieces.ContainsWithin(pieces[i], p, marginM))
            {
                return true;
            }
        }
        return false;
    }

    /// <summary>Distance from p to the centreline polyline.</summary>
    public double CentrelineDistance(LandPoint p)
    {
        double best = double.PositiveInfinity;
        for (int i = 0; i + 1 < points.Length; i++)
        {
            best = Math.Min(best, LandMath.PointSegmentDistance(p, points[i], points[i + 1]));
        }
        return best;
    }

    /// <summary>Exact footprint inside the boundary (pieces never overlap, so per-piece clipped values add up).</summary>
    public double FootprintWithinM2(LandscapeBoundary boundary)
    {
        double total = 0.0;
        for (int i = 0; i < pieces.Length; i++)
        {
            total += ConvexPieces.FootprintM2(ConvexPieces.Clip(boundary.Vertices, pieces[i]));
        }
        return total;
    }

    /// <summary>
    /// Clips the centreline to the boundary: each segment is cut wherever it meets a boundary edge, sub-intervals
    /// whose midpoint is inside (edge-inclusive) are kept, and pieces continuing across a vertex are joined.
    /// A concave boundary can yield several pieces. Deterministic: depends only on the geometry.
    /// </summary>
    public static List<List<LandPoint>> ClipPolyline(IReadOnlyList<LandPoint> polyline, LandscapeBoundary boundary)
    {
        var result = new List<List<LandPoint>>();
        List<LandPoint>? current = null;
        IReadOnlyList<LandPoint> ring = boundary.Vertices;
        for (int s = 0; s + 1 < polyline.Count; s++)
        {
            LandPoint a = polyline[s];
            LandPoint b = polyline[s + 1];
            var cuts = new List<double> { 0.0, 1.0 };
            for (int e = 0; e < ring.Count; e++)
            {
                LandPoint c = ring[e];
                LandPoint d = ring[(e + 1) % ring.Count];
                if (LandMath.TrySegmentIntersection(a, b, c, d, out double t, out _))
                {
                    cuts.Add(t);
                }
                else
                {
                    // Collinear overlap: cut at the projections of the edge's endpoints.
                    AddCollinearCuts(a, b, c, d, cuts);
                }
            }
            cuts.Sort();
            for (int k = 0; k + 1 < cuts.Count; k++)
            {
                double t0 = cuts[k];
                double t1 = cuts[k + 1];
                if ((t1 - t0) * LandMath.Distance(a, b) <= LandscapeTolerances.GeometryEpsilonM)
                {
                    continue;
                }
                LandPoint mid = LandMath.Lerp(a, b, (t0 + t1) / 2.0);
                LandPoint p0 = LandMath.Lerp(a, b, t0);
                LandPoint p1 = LandMath.Lerp(a, b, t1);
                if (boundary.Contains(mid))
                {
                    if (current is not null && LandMath.Distance(current[^1], p0) <= LandscapeTolerances.GeometryEpsilonM)
                    {
                        current.Add(p1);
                    }
                    else
                    {
                        current = new List<LandPoint> { p0, p1 };
                        result.Add(current);
                    }
                }
                else
                {
                    current = null;
                }
            }
        }
        return result;
    }

    private static void AddCollinearCuts(LandPoint a, LandPoint b, LandPoint c, LandPoint d, List<double> cuts)
    {
        double length = LandMath.Distance(a, b);
        if (Math.Abs(LandMath.Cross(a, b, c)) > LandscapeTolerances.GeometryEpsilonM * length
            || Math.Abs(LandMath.Cross(a, b, d)) > LandscapeTolerances.GeometryEpsilonM * length)
        {
            return;
        }
        double abx = b.X - a.X;
        double abz = b.Z - a.Z;
        double ll = abx * abx + abz * abz;
        foreach (LandPoint p in new[] { c, d })
        {
            double t = ((p.X - a.X) * abx + (p.Z - a.Z) * abz) / ll;
            if (t > 0.0 && t < 1.0)
            {
                cuts.Add(t);
            }
        }
    }

    /// <summary>
    /// Length of segment ab lying within <paramref name="radiusM"/> of this strip's centreline (a union of
    /// capsules). Each capsule is convex, so its intersection with ab is one interval; the intervals are merged.
    /// </summary>
    public double SegmentLengthWithinCentrelineDistance(LandPoint a, LandPoint b, double radiusM)
    {
        var intervals = new List<(double T0, double T1)>();
        for (int i = 0; i + 1 < points.Length; i++)
        {
            if (TryCapsuleInterval(a, b, points[i], points[i + 1], radiusM, out double t0, out double t1))
            {
                intervals.Add((t0, t1));
            }
        }
        if (intervals.Count == 0)
        {
            return 0.0;
        }
        intervals.Sort((x, y) => x.T0 != y.T0 ? x.T0.CompareTo(y.T0) : x.T1.CompareTo(y.T1));
        double covered = 0.0;
        double s = intervals[0].T0;
        double e = intervals[0].T1;
        for (int k = 1; k < intervals.Count; k++)
        {
            if (intervals[k].T0 <= e)
            {
                e = Math.Max(e, intervals[k].T1);
            }
            else
            {
                covered += e - s;
                s = intervals[k].T0;
                e = intervals[k].T1;
            }
        }
        covered += e - s;
        return covered * LandMath.Distance(a, b);
    }

    /// <summary>
    /// Parameter interval of segment ab inside the capsule of radius r around segment cd. The capsule is the
    /// union of a rectangle and two discs; it is convex, so the union of the three intervals is a single interval.
    /// </summary>
    private static bool TryCapsuleInterval(LandPoint a, LandPoint b, LandPoint c, LandPoint d, double r, out double t0, out double t1)
    {
        t0 = double.PositiveInfinity;
        t1 = double.NegativeInfinity;
        Extend(DiscInterval(a, b, c, r), ref t0, ref t1);
        Extend(DiscInterval(a, b, d, r), ref t0, ref t1);
        Extend(RectangleInterval(a, b, c, d, r), ref t0, ref t1);
        return t1 > t0;
    }

    private static void Extend((double T0, double T1)? interval, ref double t0, ref double t1)
    {
        if (interval is { } iv && iv.T1 > iv.T0)
        {
            t0 = Math.Min(t0, iv.T0);
            t1 = Math.Max(t1, iv.T1);
        }
    }

    private static (double T0, double T1)? DiscInterval(LandPoint a, LandPoint b, LandPoint centre, double r)
    {
        double dx = b.X - a.X;
        double dz = b.Z - a.Z;
        double fx = a.X - centre.X;
        double fz = a.Z - centre.Z;
        double qa = dx * dx + dz * dz;
        double qb = 2.0 * (fx * dx + fz * dz);
        double qc = fx * fx + fz * fz - r * r;
        double disc = qb * qb - 4.0 * qa * qc;
        if (disc <= 0.0)
        {
            return null;
        }
        double root = Math.Sqrt(disc);
        double lo = Math.Max(0.0, (-qb - root) / (2.0 * qa));
        double hi = Math.Min(1.0, (-qb + root) / (2.0 * qa));
        return hi > lo ? (lo, hi) : null;
    }

    private static (double T0, double T1)? RectangleInterval(LandPoint a, LandPoint b, LandPoint c, LandPoint d, double r)
    {
        LandPoint u = LandMath.Direction(c, d);
        var v = new LandPoint(-u.Z, u.X);
        double length = LandMath.Distance(c, d);
        // Slab clipping (Liang–Barsky) in the rectangle's local frame: 0 <= along <= length, -r <= across <= r.
        double lo = 0.0;
        double hi = 1.0;
        double ax = a.X - c.X;
        double az = a.Z - c.Z;
        double dx = b.X - a.X;
        double dz = b.Z - a.Z;
        if (!Slab(ax * u.X + az * u.Z, dx * u.X + dz * u.Z, 0.0, length, ref lo, ref hi)
            || !Slab(ax * v.X + az * v.Z, dx * v.X + dz * v.Z, -r, r, ref lo, ref hi))
        {
            return null;
        }
        return hi > lo ? (lo, hi) : null;
    }

    private static bool Slab(double start, double delta, double min, double max, ref double lo, ref double hi)
    {
        if (delta == 0.0)
        {
            return start >= min && start <= max;
        }
        double ta = (min - start) / delta;
        double tb = (max - start) / delta;
        if (ta > tb)
        {
            (ta, tb) = (tb, ta);
        }
        lo = Math.Max(lo, ta);
        hi = Math.Min(hi, tb);
        return hi > lo;
    }
}
