using System.Globalization;

namespace SitkaP1.Core.LandscapeFeatures.Authoring;

/// <summary>
/// Id format for authored features: a kind prefix, a dash and a number of at least three digits, e.g. STR-001,
/// STR-1000. Ids are canonical (no extra leading zeros), so one number has exactly one spelling.
/// </summary>
internal static class AuthoringIds
{
    public const string Stream = "STR";
    public const string Path = "PTH";
    public const string Footbridge = "BRG";
    public const string Fence = "FEN";
    public const string Gate = "GAT";
    public const string Opening = "OPN";
    public const string Stile = "STL";

    public static string Format(string prefix, int number) =>
        prefix + "-" + number.ToString("D3", CultureInfo.InvariantCulture);

    /// <summary>The number in a canonical id of any known prefix, or -1 when the id is not canonical.</summary>
    public static int NumberOf(string? id)
    {
        if (id is null || id.Length < 5 || id[3] != '-')
        {
            return -1;
        }
        string prefix = id[..3];
        return IsValid(id, prefix, out int number) ? number : -1;
    }

    public static bool IsValid(string? id, string prefix, out int number)
    {
        number = -1;
        if (id is null || !id.StartsWith(prefix + "-", StringComparison.Ordinal))
        {
            return false;
        }
        string digits = id[(prefix.Length + 1)..];
        if (digits.Length < 3 || digits.Length > 10 || !digits.All(c => c is >= '0' and <= '9'))
        {
            return false;
        }
        if (!int.TryParse(digits, NumberStyles.None, CultureInfo.InvariantCulture, out int value) || value < 1)
        {
            return false;
        }
        if (Format(prefix, value) != id)
        {
            return false;
        }
        number = value;
        return true;
    }
}

/// <summary>Small geometry helpers for the authoring layer, built on P1's <see cref="LandMath"/> and <see cref="ConvexPieces"/>.</summary>
internal static class AuthoringGeometry
{
    /// <summary>Folds a compass bearing into [0, 180). Returns NaN for a non-finite input.</summary>
    public static double Fold180(double bearingDeg)
    {
        if (!double.IsFinite(bearingDeg))
        {
            return double.NaN;
        }
        double folded = bearingDeg % 180.0;
        if (folded < 0.0)
        {
            folded += 180.0;
        }
        if (folded >= 180.0 || folded == 0.0)
        {
            folded = 0.0; // also drops negative zero
        }
        return folded;
    }

    /// <summary>Unit vector for a compass bearing: 0 = +Z (north), 90 = +X (east).</summary>
    public static LandPoint BearingToAxis(double bearingDeg)
    {
        double r = bearingDeg * Math.PI / 180.0;
        return new LandPoint(Math.Sin(r), Math.Cos(r));
    }

    /// <summary>Compass bearing of a direction, folded into [0, 180).</summary>
    public static double AxisToBearing(LandPoint direction) =>
        Fold180(Math.Atan2(direction.X, direction.Z) * 180.0 / Math.PI);

    /// <summary>Angle in degrees (0..90) between a deck or gate axis and square-on to a direction.</summary>
    public static double SkewFromPerpendicularDeg(LandPoint axis, LandPoint direction) =>
        90.0 - LandMath.AcuteAngleDegrees(axis, direction);

    public static List<(LandPoint A, LandPoint B)> Segments(IReadOnlyList<LandPoint> points, bool closed)
    {
        var segments = new List<(LandPoint, LandPoint)>();
        for (int i = 0; i + 1 < points.Count; i++)
        {
            segments.Add((points[i], points[i + 1]));
        }
        if (closed && points.Count >= 3)
        {
            segments.Add((points[^1], points[0]));
        }
        return segments;
    }

    /// <summary>
    /// True when an open polyline crosses or touches itself: two non-adjacent segments meet, or two adjacent
    /// segments fold straight back onto each other.
    /// </summary>
    public static bool PolylineSelfIntersects(IReadOnlyList<LandPoint> points)
    {
        int n = points.Count;
        for (int i = 0; i + 1 < n; i++)
        {
            if (i + 2 < n)
            {
                LandPoint a = points[i];
                LandPoint b = points[i + 1];
                LandPoint c = points[i + 2];
                double cross = LandMath.Cross(a, b, c);
                double dot = (b.X - a.X) * (c.X - b.X) + (b.Z - a.Z) * (c.Z - b.Z);
                if (Math.Abs(cross) <= LandscapeTolerances.GeometryEpsilonM * LandMath.Distance(a, b) && dot < 0.0)
                {
                    return true;
                }
            }
            for (int j = i + 2; j + 1 < n; j++)
            {
                if (LandMath.SegmentsTouch(points[i], points[i + 1], points[j], points[j + 1]))
                {
                    return true;
                }
            }
        }
        return false;
    }

    /// <summary>Total length of the polyline inside the woodland (edge-inclusive).</summary>
    public static double LengthInside(IReadOnlyList<LandPoint> polyline, LandscapeBoundary boundary) =>
        StripGeometry.ClipPolyline(polyline, boundary).Sum(LandMath.PolylineLength);

    /// <summary>True when the whole segment lies inside the woodland (on the edge counts as inside).</summary>
    public static bool SegmentInside(LandPoint a, LandPoint b, LandscapeBoundary boundary)
    {
        if (!boundary.Contains(a) || !boundary.Contains(b))
        {
            return false;
        }
        double length = LandMath.Distance(a, b);
        return LengthInside(new[] { a, b }, boundary) >= length - LandscapeTolerances.LengthToleranceM;
    }

    /// <summary>True when every edge of every convex piece lies inside the woodland.</summary>
    public static bool PiecesInside(IEnumerable<IReadOnlyList<LandPoint>> pieces, LandscapeBoundary boundary)
    {
        foreach (IReadOnlyList<LandPoint> piece in pieces)
        {
            for (int i = 0; i < piece.Count; i++)
            {
                if (!SegmentInside(piece[i], piece[(i + 1) % piece.Count], boundary))
                {
                    return false;
                }
            }
        }
        return true;
    }

    /// <summary>Shared footprint of two convex counter-clockwise polygons, square metres.</summary>
    public static double OverlapM2(IReadOnlyList<LandPoint> a, IReadOnlyList<LandPoint> b) =>
        ConvexPieces.FootprintM2(ConvexPieces.Clip(a, b));

    /// <summary>Distance from a point to a polyline (closing segment included when <paramref name="closed"/>).</summary>
    public static double DistanceToPolyline(LandPoint p, IReadOnlyList<LandPoint> points, bool closed)
    {
        double best = double.PositiveInfinity;
        foreach ((LandPoint a, LandPoint b) in Segments(points, closed))
        {
            best = Math.Min(best, LandMath.PointSegmentDistance(p, a, b));
        }
        return best;
    }

    /// <summary>Smallest distance between a convex polygon and an open polyline (zero when they touch or overlap).</summary>
    public static double ConvexToPolylineDistance(IReadOnlyList<LandPoint> convex, IReadOnlyList<LandPoint> polyline)
    {
        foreach (LandPoint p in polyline)
        {
            if (ConvexPieces.DistanceTo(convex, p) == 0.0)
            {
                return 0.0;
            }
        }
        double best = double.PositiveInfinity;
        for (int i = 0; i < convex.Count; i++)
        {
            LandPoint a = convex[i];
            LandPoint b = convex[(i + 1) % convex.Count];
            for (int j = 0; j + 1 < polyline.Count; j++)
            {
                best = Math.Min(best, LandMath.SegmentSegmentDistance(a, b, polyline[j], polyline[j + 1]));
            }
        }
        return best;
    }

    /// <summary>
    /// Nearest segment of a polyline to p (lowest index wins a tie), with the clamped parameter along it and the
    /// distance.
    /// </summary>
    public static (int Index, double T, double Distance) NearestSegment(IReadOnlyList<LandPoint> points, bool closed, LandPoint p)
    {
        List<(LandPoint A, LandPoint B)> segments = Segments(points, closed);
        int bestIndex = -1;
        double bestT = 0.0;
        double bestDistance = double.PositiveInfinity;
        for (int i = 0; i < segments.Count; i++)
        {
            double t = LandMath.ClosestParameter(p, segments[i].A, segments[i].B);
            double d = LandMath.Distance(p, LandMath.Lerp(segments[i].A, segments[i].B, t));
            if (d < bestDistance)
            {
                bestIndex = i;
                bestT = t;
                bestDistance = d;
            }
        }
        return (bestIndex, bestT, bestDistance);
    }

    /// <summary>
    /// Parameter interval of segment ab inside a convex counter-clockwise polygon (edge-inclusive), clipping against
    /// each edge's inside half-plane. Returns false when ab misses the polygon.
    /// </summary>
    public static bool SegmentIntervalInConvex(LandPoint a, LandPoint b, IReadOnlyList<LandPoint> convex, out double t0, out double t1)
    {
        t0 = 0.0;
        t1 = 1.0;
        for (int i = 0; i < convex.Count; i++)
        {
            LandPoint e0 = convex[i];
            LandPoint e1 = convex[(i + 1) % convex.Count];
            double ca = LandMath.Cross(e0, e1, a);
            double cb = LandMath.Cross(e0, e1, b);
            if (ca < 0.0 && cb < 0.0)
            {
                return false;
            }
            if (ca >= 0.0 && cb >= 0.0)
            {
                continue;
            }
            double t = ca / (ca - cb);
            if (ca < 0.0)
            {
                t0 = Math.Max(t0, t);
            }
            else
            {
                t1 = Math.Min(t1, t);
            }
            if (t0 > t1)
            {
                return false;
            }
        }
        return true;
    }

    /// <summary>True when p is inside the convex polygon and more than the tolerance away from every edge.</summary>
    public static bool StrictlyInsideConvex(IReadOnlyList<LandPoint> convex, LandPoint p)
    {
        for (int i = 0; i < convex.Count; i++)
        {
            LandPoint a = convex[i];
            LandPoint b = convex[(i + 1) % convex.Count];
            if (LandMath.Cross(a, b, p) < 0.0 || LandMath.PointSegmentDistance(p, a, b) <= AuthoringRules.StoredPositionToleranceM)
            {
                return false;
            }
        }
        return true;
    }

    /// <summary>
    /// Stations (distance along the polyline from its first point) where the straight line from p to q passes from
    /// one side of the polyline to the other, strictly between p and q. A polyline vertex lying exactly on the line
    /// counts as being on the left of it. That tie-break makes a line that only touches a bend corner give no
    /// crossing, while a line through the vertex of a gentle bend (one reach on each side) gives exactly one.
    /// </summary>
    public static List<double> SideChangeStations(LandPoint p, LandPoint q, IReadOnlyList<LandPoint> line)
    {
        var stations = new List<double>();
        double dx = q.X - p.X;
        double dz = q.Z - p.Z;
        double lengthSquared = dx * dx + dz * dz;
        double before = 0.0;
        for (int i = 0; i + 1 < line.Count; i++)
        {
            LandPoint a = line[i];
            LandPoint b = line[i + 1];
            double sideA = LandMath.Cross(p, q, a);
            double sideB = LandMath.Cross(p, q, b);
            double segmentLength = LandMath.Distance(a, b);
            if ((sideA >= 0.0) != (sideB >= 0.0))
            {
                double u = sideA / (sideA - sideB);
                LandPoint x = LandMath.Lerp(a, b, u);
                double t = ((x.X - p.X) * dx + (x.Z - p.Z) * dz) / lengthSquared;
                if (t > 0.0 && t < 1.0)
                {
                    stations.Add(before + u * segmentLength);
                }
            }
            before += segmentLength;
        }
        return stations;
    }

    /// <summary>Crossing points of two polylines with each one's segment index, parameter and direction there.</summary>
    public static List<(LandPoint Point, int SegA, double TA, int SegB, double TB)> Crossings(IReadOnlyList<LandPoint> a, IReadOnlyList<LandPoint> b)
    {
        var hits = new List<(LandPoint, int, double, int, double)>();
        for (int i = 0; i + 1 < a.Count; i++)
        {
            for (int j = 0; j + 1 < b.Count; j++)
            {
                if (!LandMath.TrySegmentIntersection(a[i], a[i + 1], b[j], b[j + 1], out double t, out double u))
                {
                    continue;
                }
                LandPoint x = LandMath.Lerp(a[i], a[i + 1], t);
                if (hits.Any(h => LandMath.Distance(h.Item1, x) <= 1e-7))
                {
                    continue; // the same crossing found again at a shared vertex
                }
                hits.Add((x, i, t, j, u));
            }
        }
        return hits;
    }

    /// <summary>Per-segment rectangles covering a rack (its width along every centreline segment).</summary>
    public static List<LandPoint[]> RackPieces(RackCentrelineInput rack)
    {
        var pieces = new List<LandPoint[]>();
        for (int i = 0; i + 1 < rack.Centreline.Count; i++)
        {
            LandPoint a = rack.Centreline[i];
            LandPoint b = rack.Centreline[i + 1];
            var mid = new LandPoint((a.X + b.X) / 2.0, (a.Z + b.Z) / 2.0);
            pieces.Add(ConvexPieces.Rectangle(mid, LandMath.Direction(a, b), LandMath.Distance(a, b), rack.WidthM));
        }
        return pieces;
    }
}
