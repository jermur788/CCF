namespace SitkaP1.Core.Corridors;

/// <summary>
/// Small, deterministic plane-geometry helpers. Everything is plain IEEE double arithmetic in a fixed
/// evaluation order, with no randomness, hashing or culture-dependent behaviour.
/// </summary>
internal static class CorridorMath
{
    /// <summary>Z-component of (a - origin) x (b - origin). Positive when origin -> a -> b turns counter-clockwise.</summary>
    public static double Cross(CorridorPoint2D origin, CorridorPoint2D a, CorridorPoint2D b) =>
        (a.X - origin.X) * (b.Z - origin.Z) - (a.Z - origin.Z) * (b.X - origin.X);

    public static double Distance(CorridorPoint2D a, CorridorPoint2D b)
    {
        double dx = b.X - a.X;
        double dz = b.Z - a.Z;
        return Math.Sqrt(dx * dx + dz * dz);
    }

    public static CorridorPoint2D Lerp(CorridorPoint2D a, CorridorPoint2D b, double t)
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
        return new CorridorPoint2D(a.X + t * (b.X - a.X), a.Z + t * (b.Z - a.Z));
    }

    public static double PointSegmentDistance(CorridorPoint2D p, CorridorPoint2D a, CorridorPoint2D b)
    {
        double abx = b.X - a.X;
        double abz = b.Z - a.Z;
        double lengthSquared = abx * abx + abz * abz;
        if (lengthSquared == 0.0)
        {
            return Distance(p, a);
        }
        double t = ((p.X - a.X) * abx + (p.Z - a.Z) * abz) / lengthSquared;
        t = Math.Clamp(t, 0.0, 1.0);
        return Distance(p, new CorridorPoint2D(a.X + t * abx, a.Z + t * abz));
    }

    /// <summary>Exact minimum distance between two closed segments (zero when they cross or touch).</summary>
    public static double SegmentSegmentDistance(CorridorPoint2D a, CorridorPoint2D b, CorridorPoint2D c, CorridorPoint2D d)
    {
        if (SegmentsProperlyCross(a, b, c, d))
        {
            return 0.0;
        }
        double ab = Math.Min(PointSegmentDistance(a, c, d), PointSegmentDistance(b, c, d));
        double cd = Math.Min(PointSegmentDistance(c, a, b), PointSegmentDistance(d, a, b));
        return Math.Min(ab, cd);
    }

    private static bool SegmentsProperlyCross(CorridorPoint2D a, CorridorPoint2D b, CorridorPoint2D c, CorridorPoint2D d)
    {
        double d1 = Cross(a, b, c);
        double d2 = Cross(a, b, d);
        double d3 = Cross(c, d, a);
        double d4 = Cross(c, d, b);
        return ((d1 > 0.0 && d2 < 0.0) || (d1 < 0.0 && d2 > 0.0))
            && ((d3 > 0.0 && d4 < 0.0) || (d3 < 0.0 && d4 > 0.0));
    }

    /// <summary>Shoelace formula: signed enclosed size of a ring in square metres (positive when counter-clockwise).</summary>
    public static double SignedShoelaceM2(IReadOnlyList<CorridorPoint2D> ring)
    {
        double sum = 0.0;
        for (int i = 0; i < ring.Count; i++)
        {
            CorridorPoint2D a = ring[i];
            CorridorPoint2D b = ring[(i + 1) % ring.Count];
            sum += a.X * b.Z - b.X * a.Z;
        }
        return sum / 2.0;
    }

    /// <summary>
    /// Sutherland-Hodgman clipping of <paramref name="subject"/> (any simple ring, convex or concave) against a
    /// CONVEX counter-clockwise clip ring. With a convex clip ring the output's signed shoelace size equals the size
    /// of the true intersection even when the subject is concave: the only artefacts are zero-width bridging edges
    /// along the clip boundary, which contribute nothing to the shoelace sum.
    /// </summary>
    public static List<CorridorPoint2D> ClipByConvex(IReadOnlyList<CorridorPoint2D> subject, IReadOnlyList<CorridorPoint2D> convexCcw)
    {
        var output = new List<CorridorPoint2D>(subject);
        for (int e = 0; e < convexCcw.Count && output.Count > 0; e++)
        {
            CorridorPoint2D a = convexCcw[e];
            CorridorPoint2D b = convexCcw[(e + 1) % convexCcw.Count];
            if (a == b)
            {
                continue; // a zero-length clip edge adds no constraint
            }

            List<CorridorPoint2D> input = output;
            output = new List<CorridorPoint2D>(input.Count + 4);
            for (int i = 0; i < input.Count; i++)
            {
                CorridorPoint2D current = input[i];
                CorridorPoint2D previous = input[(i + input.Count - 1) % input.Count];
                double crossCurrent = Cross(a, b, current);
                double crossPrevious = Cross(a, b, previous);
                bool currentInside = crossCurrent >= 0.0;
                bool previousInside = crossPrevious >= 0.0;
                if (currentInside)
                {
                    if (!previousInside)
                    {
                        output.Add(IntersectAtCrossZero(previous, current, crossPrevious, crossCurrent));
                    }
                    output.Add(current);
                }
                else if (previousInside)
                {
                    output.Add(IntersectAtCrossZero(previous, current, crossPrevious, crossCurrent));
                }
            }
        }
        return output;
    }

    private static CorridorPoint2D IntersectAtCrossZero(CorridorPoint2D p, CorridorPoint2D q, double crossP, double crossQ)
    {
        // crossP and crossQ have different inside/outside signs, so the denominator is never zero.
        double t = crossP / (crossP - crossQ);
        return new CorridorPoint2D(p.X + t * (q.X - p.X), p.Z + t * (q.Z - p.Z));
    }

    /// <summary>Size of the overlap between two convex counter-clockwise rings, in square metres.</summary>
    public static double ConvexOverlapM2(IReadOnlyList<CorridorPoint2D> a, IReadOnlyList<CorridorPoint2D> b)
    {
        List<CorridorPoint2D> clipped = ClipByConvex(a, b);
        return clipped.Count < 3 ? 0.0 : Math.Max(0.0, SignedShoelaceM2(clipped));
    }

    /// <summary>
    /// Inclusive point test for a convex counter-clockwise ring: a point within
    /// <see cref="CorridorTolerances.GeometryEpsilonM"/> of an edge counts as inside.
    /// </summary>
    public static bool ConvexContains(IReadOnlyList<CorridorPoint2D> convexCcw, CorridorPoint2D p)
    {
        for (int k = 0; k < convexCcw.Count; k++)
        {
            CorridorPoint2D a = convexCcw[k];
            CorridorPoint2D b = convexCcw[(k + 1) % convexCcw.Count];
            double length = Distance(a, b);
            if (length == 0.0)
            {
                continue;
            }
            // Cross / length is the signed perpendicular distance from the edge (positive = inside).
            if (Cross(a, b, p) / length < -CorridorTolerances.GeometryEpsilonM)
            {
                return false;
            }
        }
        return true;
    }

    /// <summary>
    /// Sine and cosine of an angle in degrees. Multiples of 90 degrees return exact values (0, 1, -1) so that
    /// axis-aligned layouts are bit-exact and do not pick up 6e-17 rounding residue from Math.Sin/Math.Cos.
    /// </summary>
    public static (double Sin, double Cos) SinCosDegrees(double degrees)
    {
        double d = degrees % 360.0;
        if (d < 0.0)
        {
            d += 360.0;
        }
        if (d >= 360.0)
        {
            d -= 360.0;
        }
        if (d == 0.0)
        {
            return (0.0, 1.0);
        }
        if (d == 90.0)
        {
            return (1.0, 0.0);
        }
        if (d == 180.0)
        {
            return (0.0, -1.0);
        }
        if (d == 270.0)
        {
            return (-1.0, 0.0);
        }
        double radians = d * (Math.PI / 180.0);
        return (Math.Sin(radians), Math.Cos(radians));
    }

    /// <summary>
    /// Compass-sense (clockwise) rotation about a pivot: rotating due north by +90 degrees gives due east.
    /// </summary>
    public static CorridorPoint2D RotateClockwise(CorridorPoint2D p, CorridorPoint2D pivot, double sin, double cos)
    {
        double x = p.X - pivot.X;
        double z = p.Z - pivot.Z;
        return new CorridorPoint2D(pivot.X + x * cos + z * sin, pivot.Z - x * sin + z * cos);
    }
}
