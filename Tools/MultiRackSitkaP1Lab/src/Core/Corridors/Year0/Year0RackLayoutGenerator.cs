namespace SitkaP1.Core.Corridors.Year0;

/// <summary>Why a Year-0 layout request was refused (hard input errors only; spacing advice is never an error).</summary>
public enum Year0LayoutError
{
    None = 0,
    MissingBoundary = 1,
    OrientationNotFinite = 2,
    WidthOutOfRange = 3,
    SpacingNotFinite = 4,
    SpacingBelowWidth = 5,
    EdgeOffsetInvalid = 6,
    YearInvalid = 7,
    CentrelineOffsetsInvalid = 8,
}

/// <summary>Inputs for <see cref="Year0RackLayoutGenerator.Generate"/>.</summary>
public sealed record Year0RackLayoutRequest
{
    public CorridorBoundaryPolygon? Boundary { get; init; }

    /// <summary>Rack direction as a compass bearing: 0 = racks run north-south, 90 = east-west. Clockwise positive.</summary>
    public double OrientationDegrees { get; init; }

    /// <summary>Rack width, metres. Generator range 3.5-4.5 m inclusive.</summary>
    public double WidthM { get; init; } = Year0RackLayoutGenerator.DefaultWidthM;

    /// <summary>Centreline-to-centreline spacing, metres. Default 18 m; 16-20 m is the advisory band.</summary>
    public double SpacingM { get; init; } = RecommendedRackSpacing.DefaultTargetM;

    /// <summary>
    /// Distance from the boundary's outermost extent (measured across the racks) to the first rack centreline.
    /// Null means half the spacing, so the first rack serves a band as wide as every other rack.
    /// </summary>
    public double? EdgeOffsetM { get; init; }

    /// <summary>
    /// Optional explicit rack centreline positions, metres, measured across the racks from the boundary's outermost extent
    /// (the same measure as <see cref="EdgeOffsetM"/>). Null (the default) keeps the regular edge offset + k x spacing
    /// placement exactly. When set, these positions replace that placement: each must be finite and non-negative, and they
    /// must rise by at least <see cref="WidthM"/> from one to the next so racks never overlap (otherwise
    /// <see cref="Year0LayoutError.SpacingBelowWidth"/>). <see cref="SpacingM"/> is then used only for the spacing advisory.
    /// Used where racks must follow an existing layout, such as the Demo 1 rack boundaries.
    /// </summary>
    public IReadOnlyList<double>? CentrelineOffsetsM { get; init; }

    /// <summary>Simulation year recorded as CreatedYear and ConfirmedYear. Year 0 for new woodland creation.</summary>
    public int Year { get; init; }
}

/// <summary>Outcome of a Year-0 layout: clipped racks, excluded ground and the spacing advisory.</summary>
public sealed class Year0RackLayoutResult
{
    private readonly CorridorBoundaryPolygon? boundary;

    internal Year0RackLayoutResult(
        Year0LayoutError error,
        CorridorBoundaryPolygon? boundary,
        IReadOnlyList<CorridorRecord> records,
        double excludedGroundM2,
        double woodlandM2,
        SpacingAdvisory spacingAdvisory,
        double effectiveEdgeOffsetM)
    {
        Error = error;
        this.boundary = boundary;
        Records = records;
        ExcludedGroundM2 = excludedGroundM2;
        WoodlandM2 = woodlandM2;
        SpacingAdvisory = spacingAdvisory;
        EffectiveEdgeOffsetM = effectiveEdgeOffsetM;
    }

    public bool Succeeded => Error == Year0LayoutError.None;

    public Year0LayoutError Error { get; }

    /// <summary>Racks marked <see cref="CorridorStatus.ActiveUnplanted"/>, ordered by rack line then along the line.</summary>
    public IReadOnlyList<CorridorRecord> Records { get; }

    /// <summary>Ground inside the woodland covered by rack footprints, square metres.</summary>
    public double ExcludedGroundM2 { get; }

    /// <summary>Whole woodland ground inside the boundary, square metres.</summary>
    public double WoodlandM2 { get; }

    /// <summary>Excluded ground as a percentage of the woodland (0-100).</summary>
    public double ExcludedGroundPercent => WoodlandM2 > 0.0 ? 100.0 * ExcludedGroundM2 / WoodlandM2 : 0.0;

    public SpacingAdvisory SpacingAdvisory { get; }

    public double EffectiveEdgeOffsetM { get; }

    /// <summary>
    /// True when (x, z) is inside the woodland and within (rack half-width + clearance margin) of a rack
    /// centreline, measured perpendicular to the rack and only between the rack's two ends. Inclusive: a point at
    /// exactly half-width + margin (within <see cref="CorridorTolerances.GeometryEpsilonM"/>) is inside.
    /// Year-0 planting generators use this to leave rack strips tree-free.
    /// </summary>
    public bool IsInsideUnplantedRack(double x, double z, double clearanceMarginM)
    {
        if (!double.IsFinite(clearanceMarginM) || clearanceMarginM < 0.0)
        {
            throw new ArgumentOutOfRangeException(nameof(clearanceMarginM), clearanceMarginM, "Clearance margin must be finite and non-negative.");
        }
        if (boundary is null || !double.IsFinite(x) || !double.IsFinite(z))
        {
            return false;
        }
        var p = new CorridorPoint2D(x, z);
        if (!boundary.Contains(p))
        {
            return false;
        }
        const double eps = CorridorTolerances.GeometryEpsilonM;
        foreach (CorridorRecord record in Records)
        {
            // Year-0 racks are always straight two-point centrelines.
            CorridorPoint2D a = record.Geometry.Centreline[0];
            CorridorPoint2D b = record.Geometry.Centreline[1];
            double length = record.Geometry.LengthM;
            double ux = (b.X - a.X) / length;
            double uz = (b.Z - a.Z) / length;
            double along = (p.X - a.X) * ux + (p.Z - a.Z) * uz;
            if (along < -eps || along > length + eps)
            {
                continue;
            }
            double across = Math.Abs(ux * (p.Z - a.Z) - uz * (p.X - a.X));
            if (across <= record.Geometry.HalfWidthM + clearanceMarginM + eps)
            {
                return true;
            }
        }
        return false;
    }
}

/// <summary>
/// Mode A: deterministic straight, parallel extraction racks for bare land and new woodland creation.
/// <para>
/// Racks run along the orientation bearing. Rack centrelines are placed across the woodland at
/// (outermost extent + edge offset + k x spacing) for k = 0, 1, 2, ... while the line is still inside the
/// boundary's extent. Each line is clipped to the boundary; a concave boundary can split one line into several
/// racks. At each rack mouth the centreline is extended outward by half-width x cot(crossing angle) (capped at
/// <see cref="MaxMouthExtensionHalfWidths"/> half-widths) so that the full rack width reaches an oblique boundary
/// instead of leaving a planted wedge beside the rack mouth; boundary edges parallel to the rack, or running back
/// beside it, never extend a mouth. Intervals that would overlap on the same line are merged to their exact union.
/// </para>
/// </summary>
public static class Year0RackLayoutGenerator
{
    public const double MinWidthM = 3.5;
    public const double MaxWidthM = 4.5;
    public const double DefaultWidthM = 4.0;

    /// <summary>Cap on mouth extension, in half-widths (gameplay calibration; covers crossings down to about 18 degrees).</summary>
    public const double MaxMouthExtensionHalfWidths = 3.0;

    /// <summary>Tolerance used only to find which boundary edge a clipped rack end lies on.</summary>
    private const double EdgeMatchToleranceM = 1e-6;

    /// <summary>A boundary half-edge whose sine against the rack direction is at most this runs alongside the rack.</summary>
    private const double ParallelSinTolerance = 1e-9;

    public static Year0RackLayoutResult Generate(Year0RackLayoutRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        CorridorBoundaryPolygon? boundary = request.Boundary;
        Year0LayoutError error = Validate(request);
        if (error != Year0LayoutError.None || boundary is null)
        {
            return new Year0RackLayoutResult(
                error == Year0LayoutError.None ? Year0LayoutError.MissingBoundary : error,
                null, Array.Empty<CorridorRecord>(), 0.0, 0.0, SpacingAdvisory.WithinRecommendedBand, 0.0);
        }

        double spacing = request.SpacingM;
        double width = request.WidthM;
        double halfWidth = width / 2.0;
        double edgeOffset = request.EdgeOffsetM ?? spacing / 2.0;
        (double sin, double cos) = CorridorMath.SinCosDegrees(request.OrientationDegrees);
        var along = (X: sin, Z: cos);    // rack direction
        var across = (X: cos, Z: -sin);  // perpendicular, to the right of the rack direction

        double acrossMin = double.PositiveInfinity, acrossMax = double.NegativeInfinity;
        double alongMin = double.PositiveInfinity, alongMax = double.NegativeInfinity;
        foreach (CorridorPoint2D v in boundary.Vertices)
        {
            double o = v.X * across.X + v.Z * across.Z;
            double t = v.X * along.X + v.Z * along.Z;
            acrossMin = Math.Min(acrossMin, o);
            acrossMax = Math.Max(acrossMax, o);
            alongMin = Math.Min(alongMin, t);
            alongMax = Math.Max(alongMax, t);
        }

        IReadOnlyList<double>? explicitOffsets = request.CentrelineOffsetsM;
        var records = new List<CorridorRecord>();
        int sequence = 1;
        for (int k = 0; ; k++)
        {
            if (explicitOffsets is not null && k >= explicitOffsets.Count)
            {
                break;
            }
            double offset = explicitOffsets is null
                ? acrossMin + edgeOffset + k * spacing
                : acrossMin + explicitOffsets[k];
            if (offset >= acrossMax)
            {
                break;
            }
            CorridorPoint2D PointAt(double t) => new(offset * across.X + t * along.X, offset * across.Z + t * along.Z);

            var chord = new[] { PointAt(alongMin), PointAt(alongMax) };
            IReadOnlyList<IReadOnlyList<CorridorPoint2D>> pieces = CorridorClipper.ClipPolyline(chord, boundary);

            var intervals = new List<(double Lo, double Hi)>();
            foreach (IReadOnlyList<CorridorPoint2D> piece in pieces)
            {
                CorridorPoint2D first = piece[0];
                CorridorPoint2D last = piece[^1];
                double t0 = first.X * along.X + first.Z * along.Z;
                double t1 = last.X * along.X + last.Z * along.Z;
                if (t1 - t0 <= CorridorTolerances.GeometryEpsilonM)
                {
                    continue; // a line that only touches the boundary yields no rack
                }
                double extendStart = MouthExtension(first, (-along.X, -along.Z), halfWidth, boundary);
                double extendEnd = MouthExtension(last, along, halfWidth, boundary);
                intervals.Add((t0 - extendStart, t1 + extendEnd));
            }

            // A mouth extension can reach back past an earlier piece's start, so sort by (Lo, Hi) before the
            // sweep-line merge; overlapping intervals then merge to their exact union [min Lo, max Hi].
            intervals.Sort((x, y) => x.Lo != y.Lo ? x.Lo.CompareTo(y.Lo) : x.Hi.CompareTo(y.Hi));
            var merged = new List<(double Lo, double Hi)>();
            foreach ((double lo, double hi) in intervals)
            {
                if (merged.Count > 0 && lo <= merged[^1].Hi + CorridorTolerances.GeometryEpsilonM)
                {
                    merged[^1] = (Math.Min(merged[^1].Lo, lo), Math.Max(merged[^1].Hi, hi));
                }
                else
                {
                    merged.Add((lo, hi));
                }
            }

            foreach ((double lo, double hi) in merged)
            {
                CorridorGeometryResult geometry = CorridorGeometry.TryCreate(new[] { PointAt(lo), PointAt(hi) }, width);
                if (!geometry.Succeeded)
                {
                    continue;
                }
                CorridorRecordResult record = CorridorRecord.TryCreate(
                    CorridorIdSequence.Format(CorridorKind.ExtractionRack, sequence),
                    CorridorKind.ExtractionRack,
                    CorridorStatus.ActiveUnplanted,
                    geometry.Geometry,
                    request.Year,
                    request.Year);
                if (record.Succeeded)
                {
                    records.Add(record.Record!);
                    sequence++;
                }
            }
        }

        double excluded = 0.0;
        foreach (CorridorRecord record in records)
        {
            excluded += record.Geometry.FootprintWithinM2(boundary);
        }
        return new Year0RackLayoutResult(
            Year0LayoutError.None,
            boundary,
            records.AsReadOnly(),
            excluded,
            boundary.FootprintM2,
            RecommendedRackSpacing.Classify(spacing),
            edgeOffset);
    }

    private static Year0LayoutError Validate(Year0RackLayoutRequest request)
    {
        if (request.Boundary is null)
        {
            return Year0LayoutError.MissingBoundary;
        }
        if (!double.IsFinite(request.OrientationDegrees))
        {
            return Year0LayoutError.OrientationNotFinite;
        }
        if (!double.IsFinite(request.WidthM) || request.WidthM < MinWidthM || request.WidthM > MaxWidthM)
        {
            return Year0LayoutError.WidthOutOfRange;
        }
        if (!double.IsFinite(request.SpacingM))
        {
            return Year0LayoutError.SpacingNotFinite;
        }
        if (request.SpacingM < request.WidthM)
        {
            // Not spacing advice: racks closer than their own width would physically overlap.
            return Year0LayoutError.SpacingBelowWidth;
        }
        if (request.EdgeOffsetM is double edge && (!double.IsFinite(edge) || edge < 0.0))
        {
            return Year0LayoutError.EdgeOffsetInvalid;
        }
        if (request.Year < 0)
        {
            return Year0LayoutError.YearInvalid;
        }
        if (request.CentrelineOffsetsM is { } offsets)
        {
            for (int i = 0; i < offsets.Count; i++)
            {
                if (!double.IsFinite(offsets[i]) || offsets[i] < 0.0)
                {
                    return Year0LayoutError.CentrelineOffsetsInvalid;
                }
                if (i > 0 && offsets[i] - offsets[i - 1] < request.WidthM)
                {
                    // Explicit racks closer than their own width would physically overlap, exactly as with SpacingM.
                    return Year0LayoutError.SpacingBelowWidth;
                }
            }
        }
        return Year0LayoutError.None;
    }

    /// <summary>
    /// How far to extend a rack end beyond the boundary crossing so the whole rack width reaches the boundary.
    /// <para>
    /// Each boundary edge through the end point is split into its half-edges leaving that point (one half-edge
    /// when the end sits on a vertex of the edge, two when it sits inside the edge). Only a half-edge that runs
    /// ACROSS the rack and FORWARD (outward, away from the rack) bounds the mouth; it needs
    /// half-width x forward / across = half-width x |cot(crossing angle)|, capped. A half-edge parallel to the rack
    /// runs alongside it, not across its mouth, and a half-edge running back beside the rack needs no extension;
    /// both contribute nothing. So a perpendicular exit, including one at a vertex shared with an edge the rack runs
    /// along, is never extended.
    /// </para>
    /// </summary>
    private static double MouthExtension(CorridorPoint2D end, (double X, double Z) outward, double halfWidth, CorridorBoundaryPolygon boundary)
    {
        double cap = MaxMouthExtensionHalfWidths * halfWidth;
        double best = 0.0;
        IReadOnlyList<CorridorPoint2D> v = boundary.Vertices;
        for (int e = 0; e < v.Count; e++)
        {
            CorridorPoint2D a = v[e];
            CorridorPoint2D b = v[(e + 1) % v.Count];
            if (CorridorMath.PointSegmentDistance(end, a, b) > EdgeMatchToleranceM)
            {
                continue;
            }
            double length = CorridorMath.Distance(a, b);
            double tx = (b.X - a.X) / length;
            double tz = (b.Z - a.Z) / length;
            if (CorridorMath.Distance(end, b) > EdgeMatchToleranceM)
            {
                best = Math.Max(best, HalfEdgeExtension(tx, tz, outward, halfWidth, cap)); // half-edge towards b
            }
            if (CorridorMath.Distance(end, a) > EdgeMatchToleranceM)
            {
                best = Math.Max(best, HalfEdgeExtension(-tx, -tz, outward, halfWidth, cap)); // half-edge towards a
            }
        }
        return best;
    }

    /// <summary>Extension demanded by one half-edge leaving the rack end in unit direction (dx, dz).</summary>
    private static double HalfEdgeExtension(double dx, double dz, (double X, double Z) outward, double halfWidth, double cap)
    {
        double across = Math.Abs(dx * outward.Z - dz * outward.X);
        double forward = dx * outward.X + dz * outward.Z;
        if (across <= ParallelSinTolerance || forward <= 0.0)
        {
            return 0.0;
        }
        return Math.Min(cap, halfWidth * forward / across);
    }
}
