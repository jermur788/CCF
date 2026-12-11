namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>
/// Small deterministic plane-geometry helpers. Plain IEEE double arithmetic in a fixed evaluation order,
/// with no randomness, hashing or culture-dependent behaviour.
/// </summary>
internal static class LandMath
{
    /// <summary>Z-component of (a - origin) x (b - origin). Positive when origin -> a -> b turns counter-clockwise.</summary>
    public static double Cross(LandPoint origin, LandPoint a, LandPoint b) =>
        (a.X - origin.X) * (b.Z - origin.Z) - (a.Z - origin.Z) * (b.X - origin.X);

    public static double Distance(LandPoint a, LandPoint b)
    {
        double dx = b.X - a.X;
        double dz = b.Z - a.Z;
        return Math.Sqrt(dx * dx + dz * dz);
    }

    public static LandPoint Lerp(LandPoint a, LandPoint b, double t)
    {
        // Exact endpoints for t = 0 and t = 1 so joined pieces share bit-identical vertices.
        if (t == 0.0)
        {
            return a;
        }
        if (t == 1.0)
        {
            return b;
        }
        return new LandPoint(a.X + t * (b.X - a.X), a.Z + t * (b.Z - a.Z));
    }

    /// <summary>Unit direction from a to b. Callers guarantee a != b.</summary>
    public static LandPoint Direction(LandPoint a, LandPoint b)
    {
        double length = Distance(a, b);
        return new LandPoint((b.X - a.X) / length, (b.Z - a.Z) / length);
    }

    /// <summary>Parameter of the closest point to p on segment ab, clamped to [0, 1].</summary>
    public static double ClosestParameter(LandPoint p, LandPoint a, LandPoint b)
    {
        double abx = b.X - a.X;
        double abz = b.Z - a.Z;
        double lengthSquared = abx * abx + abz * abz;
        if (lengthSquared == 0.0)
        {
            return 0.0;
        }
        double t = ((p.X - a.X) * abx + (p.Z - a.Z) * abz) / lengthSquared;
        return Math.Clamp(t, 0.0, 1.0);
    }

    public static double PointSegmentDistance(LandPoint p, LandPoint a, LandPoint b) =>
        Distance(p, Lerp(a, b, ClosestParameter(p, a, b)));

    /// <summary>True when the two closed segments share at least one point (within the geometry tolerance).</summary>
    public static bool SegmentsTouch(LandPoint a, LandPoint b, LandPoint c, LandPoint d) =>
        SegmentSegmentDistance(a, b, c, d) <= LandscapeTolerances.GeometryEpsilonM;

    /// <summary>Exact minimum distance between two closed segments (zero when they cross).</summary>
    public static double SegmentSegmentDistance(LandPoint a, LandPoint b, LandPoint c, LandPoint d)
    {
        if (SegmentsProperlyCross(a, b, c, d))
        {
            return 0.0;
        }
        double ab = Math.Min(PointSegmentDistance(a, c, d), PointSegmentDistance(b, c, d));
        double cd = Math.Min(PointSegmentDistance(c, a, b), PointSegmentDistance(d, a, b));
        return Math.Min(ab, cd);
    }

    /// <summary>Strict crossing: each segment has its endpoints on opposite sides of the other's line.</summary>
    public static bool SegmentsProperlyCross(LandPoint a, LandPoint b, LandPoint c, LandPoint d)
    {
        double d1 = Cross(a, b, c);
        double d2 = Cross(a, b, d);
        double d3 = Cross(c, d, a);
        double d4 = Cross(c, d, b);
        return ((d1 > 0.0 && d2 < 0.0) || (d1 < 0.0 && d2 > 0.0))
            && ((d3 > 0.0 && d4 < 0.0) || (d3 < 0.0 && d4 > 0.0));
    }

    /// <summary>
    /// Intersection of two non-parallel segments, including touching at an endpoint (within tolerance).
    /// Returns false for parallel or collinear segments: collinear overlaps are not point crossings.
    /// <paramref name="t"/> and <paramref name="u"/> are the parameters along ab and cd.
    /// </summary>
    public static bool TrySegmentIntersection(LandPoint a, LandPoint b, LandPoint c, LandPoint d, out double t, out double u)
    {
        t = 0.0;
        u = 0.0;
        double rx = b.X - a.X;
        double rz = b.Z - a.Z;
        double sx = d.X - c.X;
        double sz = d.Z - c.Z;
        double denominator = rx * sz - rz * sx;
        double scale = Math.Sqrt(rx * rx + rz * rz) * Math.Sqrt(sx * sx + sz * sz);
        if (scale == 0.0 || Math.Abs(denominator) <= 1e-12 * scale)
        {
            return false;
        }
        double qx = c.X - a.X;
        double qz = c.Z - a.Z;
        t = (qx * sz - qz * sx) / denominator;
        u = (qx * rz - qz * rx) / denominator;
        double tTol = LandscapeTolerances.GeometryEpsilonM / Math.Sqrt(rx * rx + rz * rz);
        double uTol = LandscapeTolerances.GeometryEpsilonM / Math.Sqrt(sx * sx + sz * sz);
        if (t < -tTol || t > 1.0 + tTol || u < -uTol || u > 1.0 + uTol)
        {
            return false;
        }
        t = Math.Clamp(t, 0.0, 1.0);
        u = Math.Clamp(u, 0.0, 1.0);
        return true;
    }

    /// <summary>Shoelace formula: signed enclosed size of a ring in square metres (positive when counter-clockwise).</summary>
    public static double SignedShoelaceM2(IReadOnlyList<LandPoint> ring)
    {
        double sum = 0.0;
        for (int i = 0; i < ring.Count; i++)
        {
            LandPoint a = ring[i];
            LandPoint b = ring[(i + 1) % ring.Count];
            sum += a.X * b.Z - b.X * a.Z;
        }
        return sum / 2.0;
    }

    public static double PolylineLength(IReadOnlyList<LandPoint> points)
    {
        double total = 0.0;
        for (int i = 0; i + 1 < points.Count; i++)
        {
            total += Distance(points[i], points[i + 1]);
        }
        return total;
    }

    /// <summary>
    /// Edge-inclusive even-odd point-in-ring test: within the geometry tolerance of an edge counts as inside.
    /// A non-finite point is never inside.
    /// </summary>
    public static bool RingContains(IReadOnlyList<LandPoint> ring, LandPoint p)
    {
        if (!p.IsFinite)
        {
            return false;
        }
        for (int i = 0; i < ring.Count; i++)
        {
            if (PointSegmentDistance(p, ring[i], ring[(i + 1) % ring.Count]) <= LandscapeTolerances.GeometryEpsilonM)
            {
                return true;
            }
        }
        bool inside = false;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
        {
            LandPoint a = ring[i];
            LandPoint b = ring[j];
            if ((a.Z > p.Z) != (b.Z > p.Z))
            {
                double xAtZ = (b.X - a.X) * (p.Z - a.Z) / (b.Z - a.Z) + a.X;
                if (p.X < xAtZ)
                {
                    inside = !inside;
                }
            }
        }
        return inside;
    }

    /// <summary>
    /// True when a closed ring crosses or touches itself: two non-adjacent edges come within the geometry
    /// tolerance, or two adjacent edges fold back onto each other.
    /// </summary>
    public static bool RingSelfIntersects(IReadOnlyList<LandPoint> ring)
    {
        int n = ring.Count;
        for (int i = 0; i < n; i++)
        {
            LandPoint a = ring[i];
            LandPoint b = ring[(i + 1) % n];
            LandPoint c = ring[(i + 2) % n];
            double cross = Cross(a, b, c);
            double dot = (b.X - a.X) * (c.X - b.X) + (b.Z - a.Z) * (c.Z - b.Z);
            if (Math.Abs(cross) <= LandscapeTolerances.GeometryEpsilonM * Distance(a, b) && dot < 0.0)
            {
                return true; // adjacent edges fold back
            }
            for (int j = i + 2; j < n; j++)
            {
                if (i == 0 && j == n - 1)
                {
                    continue; // adjacent through the closing edge
                }
                if (SegmentsTouch(a, b, ring[j], ring[(j + 1) % n]))
                {
                    return true;
                }
            }
        }
        return false;
    }

    /// <summary>Acute angle in degrees (0..90) between two direction vectors.</summary>
    public static double AcuteAngleDegrees(LandPoint u, LandPoint v)
    {
        double cross = Math.Abs(u.X * v.Z - u.Z * v.X);
        double dot = Math.Abs(u.X * v.X + u.Z * v.Z);
        return Math.Atan2(cross, dot) * 180.0 / Math.PI;
    }

    /// <summary>
    /// Compass yaw of a direction in radians: 0 faces +Z (north), positive turns towards +X (east), the same
    /// sense as a rotation about the up axis in a Y-up renderer. Normalised to [0, 2*pi).
    /// </summary>
    public static double YawRadians(LandPoint direction)
    {
        double yaw = Math.Atan2(direction.X, direction.Z);
        if (yaw < 0.0)
        {
            yaw += 2.0 * Math.PI;
        }
        if (yaw >= 2.0 * Math.PI)
        {
            yaw -= 2.0 * Math.PI;
        }
        return yaw;
    }
}
