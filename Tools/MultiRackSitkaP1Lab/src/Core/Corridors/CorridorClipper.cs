namespace SitkaP1.Core.Corridors;

/// <summary>
/// Deterministic clipping of a centreline polyline against a (possibly concave) boundary ring.
/// <para>
/// Method: every segment is cut at each parameter t where it meets a boundary edge (including collinear
/// overlaps). The cuts are sorted, near-duplicates (within 1e-12 of t) are dropped, and each sub-interval is kept
/// when its midpoint is inside the boundary (edge-inclusive). Kept intervals that continue across a centreline
/// vertex are joined into one piece. Everything depends only on the canonical boundary order and the input
/// coordinates, so the result is identical on every run.
/// </para>
/// </summary>
internal static class CorridorClipper
{
    private const double ParameterTolerance = 1e-12;

    public static IReadOnlyList<IReadOnlyList<CorridorPoint2D>> ClipPolyline(IReadOnlyList<CorridorPoint2D> line, CorridorBoundaryPolygon boundary)
    {
        var pieces = new List<IReadOnlyList<CorridorPoint2D>>();
        List<CorridorPoint2D>? current = null;
        for (int i = 0; i + 1 < line.Count; i++)
        {
            CorridorPoint2D p = line[i];
            CorridorPoint2D q = line[i + 1];
            List<double> cuts = SegmentCuts(p, q, boundary);
            for (int k = 0; k + 1 < cuts.Count; k++)
            {
                double t0 = cuts[k];
                double t1 = cuts[k + 1];
                CorridorPoint2D mid = CorridorMath.Lerp(p, q, (t0 + t1) / 2.0);
                if (boundary.Contains(mid))
                {
                    CorridorPoint2D a = CorridorMath.Lerp(p, q, t0);
                    CorridorPoint2D b = CorridorMath.Lerp(p, q, t1);
                    if (current is not null && current[^1] == a)
                    {
                        current.Add(b);
                    }
                    else
                    {
                        if (current is not null)
                        {
                            pieces.Add(current.AsReadOnly());
                        }
                        current = [a, b];
                    }
                }
                else if (current is not null)
                {
                    pieces.Add(current.AsReadOnly());
                    current = null;
                }
            }
        }
        if (current is not null)
        {
            pieces.Add(current.AsReadOnly());
        }
        return pieces.AsReadOnly();
    }

    public static double PolylinesLengthM(IReadOnlyList<IReadOnlyList<CorridorPoint2D>> polylines)
    {
        double total = 0.0;
        foreach (IReadOnlyList<CorridorPoint2D> polyline in polylines)
        {
            for (int i = 0; i + 1 < polyline.Count; i++)
            {
                total += CorridorMath.Distance(polyline[i], polyline[i + 1]);
            }
        }
        return total;
    }

    /// <summary>Minimum distance between two sets of clipped centreline pieces (infinity when either is empty).</summary>
    public static double MinDistanceM(IReadOnlyList<IReadOnlyList<CorridorPoint2D>> a, IReadOnlyList<IReadOnlyList<CorridorPoint2D>> b)
    {
        double best = double.PositiveInfinity;
        foreach (IReadOnlyList<CorridorPoint2D> pa in a)
        {
            for (int i = 0; i + 1 < pa.Count; i++)
            {
                foreach (IReadOnlyList<CorridorPoint2D> pb in b)
                {
                    for (int j = 0; j + 1 < pb.Count; j++)
                    {
                        best = Math.Min(best, CorridorMath.SegmentSegmentDistance(pa[i], pa[i + 1], pb[j], pb[j + 1]));
                    }
                }
            }
        }
        return best;
    }

    private static List<double> SegmentCuts(CorridorPoint2D p, CorridorPoint2D q, CorridorBoundaryPolygon boundary)
    {
        var raw = new List<double> { 0.0, 1.0 };
        double rx = q.X - p.X;
        double rz = q.Z - p.Z;
        double rLength = Math.Sqrt(rx * rx + rz * rz);
        IReadOnlyList<CorridorPoint2D> v = boundary.Vertices;
        for (int e = 0; e < v.Count; e++)
        {
            CorridorPoint2D a = v[e];
            CorridorPoint2D b = v[(e + 1) % v.Count];
            double sx = b.X - a.X;
            double sz = b.Z - a.Z;
            double sLength = Math.Sqrt(sx * sx + sz * sz);
            double denominator = rx * sz - rz * sx;
            double apx = a.X - p.X;
            double apz = a.Z - p.Z;
            if (Math.Abs(denominator) > 1e-12 * rLength * sLength)
            {
                double t = (apx * sz - apz * sx) / denominator;
                double u = (apx * rz - apz * rx) / denominator;
                if (u >= -ParameterTolerance && u <= 1.0 + ParameterTolerance && t > 0.0 && t < 1.0)
                {
                    raw.Add(t);
                }
            }
            else if (Math.Abs(apx * rz - apz * rx) <= CorridorTolerances.GeometryEpsilonM * rLength)
            {
                // Collinear edge: cut at the projections of its endpoints onto the segment.
                double rr = rx * rx + rz * rz;
                double ta = (apx * rx + apz * rz) / rr;
                double tb = ((b.X - p.X) * rx + (b.Z - p.Z) * rz) / rr;
                if (ta > 0.0 && ta < 1.0)
                {
                    raw.Add(ta);
                }
                if (tb > 0.0 && tb < 1.0)
                {
                    raw.Add(tb);
                }
            }
        }
        raw.Sort();
        var cuts = new List<double>(raw.Count);
        foreach (double t in raw)
        {
            if (cuts.Count == 0 || t - cuts[^1] > ParameterTolerance)
            {
                cuts.Add(t);
            }
        }
        if (cuts[^1] != 1.0)
        {
            cuts[^1] = 1.0; // a cut within tolerance of the far end collapses onto it
        }
        return cuts;
    }
}
