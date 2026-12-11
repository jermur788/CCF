namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>
/// Plans walking paths, gravel forest roads and streams inside one woodland boundary.
/// <para>
/// Geometry (strips, clipping, footprints) comes from the shared strip layer; this class applies the domain
/// rules: per-kind widths, tree exclusion, and refusal of stacked built infrastructure. Features are accepted in
/// call order and given per-kind ids (WP-001, FR-001, ST-001, ...). A refused request never consumes an id.
/// No RNG, hashing or dictionary order is involved, so the same calls always give the same plan.
/// </para>
/// </summary>
public sealed class LandscapeCorridorPlanner
{
    private readonly List<LinearFeature> features = new();
    private readonly Dictionary<LinearFeatureKind, int> counters = new();
    private int sequence;

    public LandscapeCorridorPlanner(LandscapeBoundary boundary)
    {
        Boundary = boundary ?? throw new ArgumentNullException(nameof(boundary));
    }

    public LandscapeBoundary Boundary { get; }

    /// <summary>Accepted features in canonical (acceptance) order.</summary>
    public IReadOnlyList<LinearFeature> Features => features;

    public LinearFeatureResult TryAdd(LinearFeatureRequest? request)
    {
        if (request is null)
        {
            return Refuse(LandscapeRefusalCode.NullRequest);
        }
        if (!LinearFeatureRules.IsKnown(request.Kind))
        {
            return Refuse(LandscapeRefusalCode.UnknownFeatureKind);
        }
        LandscapeRefusalCode centrelineProblem = Map(StripGeometry.ValidateCentreline(request.Centreline));
        if (centrelineProblem != LandscapeRefusalCode.None)
        {
            return Refuse(centrelineProblem);
        }
        LinearFeatureProfile profile = LinearFeatureRules.For(request.Kind);
        double width = request.WidthM ?? profile.DefaultWidthM;
        if (!LinearFeatureRules.IsWidthAllowed(request.Kind, width))
        {
            return Refuse(LandscapeRefusalCode.WidthOutOfRange);
        }
        LandscapeRefusalCode stripProblem = Map(StripGeometry.TryCreate(request.Centreline, width, out StripGeometry? corridor));
        if (stripProblem != LandscapeRefusalCode.None)
        {
            return Refuse(stripProblem);
        }
        double exclusionWidth = 2.0 * LinearFeatureRules.ExclusionHalfWidthM(request.Kind, width);
        StripGeometry.TryCreate(request.Centreline, exclusionWidth, out StripGeometry? exclusion);

        List<List<LandPoint>> clipped = StripGeometry.ClipPolyline(corridor!.Points, Boundary);
        double clippedLength = clipped.Sum(LandMath.PolylineLength);
        if (clippedLength <= LandscapeTolerances.GeometryEpsilonM)
        {
            return Refuse(LandscapeRefusalCode.OutsideBoundary);
        }

        foreach (LinearFeature existing in features)
        {
            if (Stacks(request.Kind, corridor, clipped, existing))
            {
                return new LinearFeatureResult(false, null, LandscapeRefusalCode.OverlapsBuiltInfrastructure, existing.Id);
            }
        }

        counters.TryGetValue(request.Kind, out int n);
        n++;
        counters[request.Kind] = n;
        sequence++;
        var feature = new LinearFeature(
            LinearFeatureRules.FormatId(request.Kind, n),
            sequence,
            request.Kind,
            corridor,
            exclusion!,
            clipped.Select(p => (IReadOnlyList<LandPoint>)p.AsReadOnly()).ToList().AsReadOnly(),
            corridor.FootprintWithinM2(Boundary),
            exclusion!.FootprintWithinM2(Boundary),
            Boundary.FootprintM2);
        features.Add(feature);
        return new LinearFeatureResult(true, feature, LandscapeRefusalCode.None, null);
    }

    /// <summary>
    /// Stacking rule (simplified simulation rule). Within the woodland, each centreline is measured against the
    /// other's centreline "clearance capsules" of radius (W1 + W2) / 2. A transverse crossing at angle theta
    /// explains a clearance run of 2r / sin(theta); any measured run beyond what the crossings explain means the
    /// corridors run alongside or on top of each other, and the candidate is refused. Strips that only touch
    /// (centrelines exactly (W1 + W2) / 2 apart) are accepted. Limitation: a feature that ends inside another's
    /// clearance without crossing it (a T-junction) is refused for the checked pairs.
    /// </summary>
    private static bool Stacks(LinearFeatureKind kind, StripGeometry candidate, List<List<LandPoint>> candidateClipped, LinearFeature existing)
    {
        if (!LinearFeatureRules.IsStackingChecked(kind, existing.Kind))
        {
            return false;
        }
        double r = (candidate.WidthM + existing.WidthM) / 2.0;
        List<LandPoint> crossings = CrossingPoints(candidateClipped, existing.ClippedPieces);
        if (crossings.Count > 0 && !LinearFeatureRules.IsCrossingAllowed(kind, existing.Kind))
        {
            return true;
        }
        double allowance = 0.0;
        foreach (LandPoint x in crossings)
        {
            allowance += 2.0 * r / MinSinNear(x, r, candidate.Points, existing.Centreline);
        }
        // Runs are measured strictly inside the clearance so corridors that exactly touch measure zero.
        double inner = r - LandscapeTolerances.GeometryEpsilonM;
        double candidateRun = RunWithin(candidateClipped, existing.Corridor, inner);
        double existingRun = RunWithin(existing.ClippedPieces, candidate, inner);
        return candidateRun > allowance + LandscapeTolerances.LengthToleranceM
            || existingRun > allowance + LandscapeTolerances.LengthToleranceM;
    }

    private static double RunWithin(IEnumerable<IReadOnlyList<LandPoint>> pieces, StripGeometry other, double r)
    {
        double run = 0.0;
        foreach (IReadOnlyList<LandPoint> piece in pieces)
        {
            for (int i = 0; i + 1 < piece.Count; i++)
            {
                run += other.SegmentLengthWithinCentrelineDistance(piece[i], piece[i + 1], r);
            }
        }
        return run;
    }

    /// <summary>
    /// Smallest sine of the crossing angle between any pair of segments (one from each centreline) lying within r of
    /// the crossing point. Near a bend this is the most generous (largest) allowance. Clamped away from zero.
    /// </summary>
    private static double MinSinNear(LandPoint x, double r, IReadOnlyList<LandPoint> a, IReadOnlyList<LandPoint> b)
    {
        double best = 1.0;
        for (int i = 0; i + 1 < a.Count; i++)
        {
            if (LandMath.PointSegmentDistance(x, a[i], a[i + 1]) > r)
            {
                continue;
            }
            LandPoint da = LandMath.Direction(a[i], a[i + 1]);
            for (int j = 0; j + 1 < b.Count; j++)
            {
                if (LandMath.PointSegmentDistance(x, b[j], b[j + 1]) > r)
                {
                    continue;
                }
                LandPoint db = LandMath.Direction(b[j], b[j + 1]);
                best = Math.Min(best, Math.Abs(da.X * db.Z - da.Z * db.X));
            }
        }
        return Math.Max(best, 1e-6);
    }

    /// <summary>Distinct point crossings (proper or touching, non-collinear) between two sets of polylines, in scan order.</summary>
    internal static List<LandPoint> CrossingPoints(IEnumerable<IReadOnlyList<LandPoint>> a, IEnumerable<IReadOnlyList<LandPoint>> b)
    {
        var points = new List<LandPoint>();
        List<IReadOnlyList<LandPoint>> bList = b.ToList();
        foreach (IReadOnlyList<LandPoint> pa in a)
        {
            for (int i = 0; i + 1 < pa.Count; i++)
            {
                foreach (IReadOnlyList<LandPoint> pb in bList)
                {
                    for (int j = 0; j + 1 < pb.Count; j++)
                    {
                        if (LandMath.TrySegmentIntersection(pa[i], pa[i + 1], pb[j], pb[j + 1], out double t, out _))
                        {
                            LandPoint x = LandMath.Lerp(pa[i], pa[i + 1], t);
                            if (!points.Any(q => LandMath.Distance(q, x) <= 1e-7))
                            {
                                points.Add(x);
                            }
                        }
                    }
                }
            }
        }
        return points;
    }

    private static LandscapeRefusalCode Map(StripGeometryProblem problem) => problem switch
    {
        StripGeometryProblem.None => LandscapeRefusalCode.None,
        StripGeometryProblem.TooFewPoints => LandscapeRefusalCode.TooFewPoints,
        StripGeometryProblem.NonFiniteCoordinate => LandscapeRefusalCode.NonFiniteCoordinate,
        StripGeometryProblem.ZeroLengthSegment => LandscapeRefusalCode.ZeroLengthSegment,
        StripGeometryProblem.NonPositiveWidth => LandscapeRefusalCode.WidthOutOfRange,
        StripGeometryProblem.BendTooSharp => LandscapeRefusalCode.BendTooSharp,
        StripGeometryProblem.SegmentTooShortForBend => LandscapeRefusalCode.SegmentTooShortForBend,
        StripGeometryProblem.SelfOverlapping => LandscapeRefusalCode.SelfOverlappingFootprint,
        _ => throw new ArgumentOutOfRangeException(nameof(problem), problem, null),
    };

    private static LinearFeatureResult Refuse(LandscapeRefusalCode code) => new(false, null, code, null);
}
