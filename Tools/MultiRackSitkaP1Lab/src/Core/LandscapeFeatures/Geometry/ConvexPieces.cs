namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>
/// Operations on small convex polygons (counter-clockwise rings): containment with a margin, Sutherland–Hodgman
/// clipping, and exact union footprints by inclusion–exclusion. Feature footprints are built from these pieces.
/// </summary>
internal static class ConvexPieces
{
    /// <summary>Smallest clipped footprint, in square metres, treated as a real overlap.</summary>
    private const double EmptyFootprintM2 = 1e-9;

    /// <summary>
    /// Distance from p to a convex counter-clockwise polygon: 0 inside or on the edge, otherwise the distance to
    /// the nearest edge.
    /// </summary>
    public static double DistanceTo(IReadOnlyList<LandPoint> convex, LandPoint p)
    {
        bool inside = true;
        double nearest = double.PositiveInfinity;
        for (int i = 0; i < convex.Count; i++)
        {
            LandPoint a = convex[i];
            LandPoint b = convex[(i + 1) % convex.Count];
            if (LandMath.Cross(a, b, p) < 0.0)
            {
                inside = false;
            }
            nearest = Math.Min(nearest, LandMath.PointSegmentDistance(p, a, b));
        }
        return inside ? 0.0 : nearest;
    }

    /// <summary>
    /// True when p lies inside the convex polygon or within <paramref name="marginM"/> of it (edge-inclusive with the
    /// geometry tolerance). A non-finite point is never inside.
    /// </summary>
    public static bool ContainsWithin(IReadOnlyList<LandPoint> convex, LandPoint p, double marginM) =>
        p.IsFinite && DistanceTo(convex, p) <= marginM + LandscapeTolerances.GeometryEpsilonM;

    /// <summary>
    /// Sutherland–Hodgman: clips <paramref name="subject"/> (any simple ring, concave allowed) by a convex
    /// counter-clockwise <paramref name="clip"/> ring. The returned ring's shoelace value is the exact shared footprint.
    /// </summary>
    public static List<LandPoint> Clip(IReadOnlyList<LandPoint> subject, IReadOnlyList<LandPoint> clip)
    {
        var output = new List<LandPoint>(subject);
        for (int e = 0; e < clip.Count && output.Count > 0; e++)
        {
            LandPoint a = clip[e];
            LandPoint b = clip[(e + 1) % clip.Count];
            var input = output;
            output = new List<LandPoint>(input.Count + 2);
            for (int i = 0; i < input.Count; i++)
            {
                LandPoint current = input[i];
                LandPoint previous = input[(i - 1 + input.Count) % input.Count];
                double cCur = LandMath.Cross(a, b, current);
                double cPrev = LandMath.Cross(a, b, previous);
                bool curIn = cCur >= 0.0;
                bool prevIn = cPrev >= 0.0;
                if (curIn)
                {
                    if (!prevIn)
                    {
                        output.Add(LandMath.Lerp(previous, current, cPrev / (cPrev - cCur)));
                    }
                    output.Add(current);
                }
                else if (prevIn)
                {
                    output.Add(LandMath.Lerp(previous, current, cPrev / (cPrev - cCur)));
                }
            }
        }
        return output;
    }

    public static double FootprintM2(IReadOnlyList<LandPoint> ring) =>
        ring.Count < 3 ? 0.0 : Math.Abs(LandMath.SignedShoelaceM2(ring));

    /// <summary>
    /// Exact footprint, inside the woodland boundary, of the union of convex pieces. Uses inclusion–exclusion:
    /// sum over every non-empty intersection of k pieces, signed (-1)^(k+1), each clipped to the boundary ring.
    /// Branches whose intersection is empty are pruned, so the cost stays small when pieces only overlap at
    /// crossings (stacked features are refused before this is called).
    /// </summary>
    public static double UnionFootprintWithin(IReadOnlyList<LandPoint> boundaryRing, IReadOnlyList<IReadOnlyList<LandPoint>> pieces)
    {
        double total = 0.0;
        for (int i = 0; i < pieces.Count; i++)
        {
            List<LandPoint> start = new(pieces[i]);
            if (FootprintM2(start) <= EmptyFootprintM2)
            {
                continue;
            }
            total += Accumulate(boundaryRing, pieces, start, i, 1);
        }
        return total;
    }

    private static double Accumulate(
        IReadOnlyList<LandPoint> boundaryRing,
        IReadOnlyList<IReadOnlyList<LandPoint>> pieces,
        List<LandPoint> intersection,
        int lastIndex,
        int depth)
    {
        double sign = depth % 2 == 1 ? 1.0 : -1.0;
        double sum = sign * FootprintM2(Clip(boundaryRing, intersection));
        for (int j = lastIndex + 1; j < pieces.Count; j++)
        {
            List<LandPoint> next = Clip(intersection, pieces[j]);
            if (FootprintM2(next) <= EmptyFootprintM2)
            {
                continue;
            }
            sum += Accumulate(boundaryRing, pieces, next, j, depth + 1);
        }
        return sum;
    }

    /// <summary>Counter-clockwise rectangle centred on <paramref name="centre"/> with its long axis along <paramref name="axis"/> (unit vector).</summary>
    public static LandPoint[] Rectangle(LandPoint centre, LandPoint axis, double lengthM, double widthM)
    {
        double hl = lengthM / 2.0;
        double hw = widthM / 2.0;
        var left = new LandPoint(-axis.Z, axis.X);
        return new[]
        {
            new LandPoint(centre.X - axis.X * hl - left.X * hw, centre.Z - axis.Z * hl - left.Z * hw),
            new LandPoint(centre.X + axis.X * hl - left.X * hw, centre.Z + axis.Z * hl - left.Z * hw),
            new LandPoint(centre.X + axis.X * hl + left.X * hw, centre.Z + axis.Z * hl + left.Z * hw),
            new LandPoint(centre.X - axis.X * hl + left.X * hw, centre.Z - axis.Z * hl + left.Z * hw),
        };
    }
}
