namespace SitkaP1.Core.Corridors;

/// <summary>Why a candidate centreline / width pair was refused as corridor geometry.</summary>
public enum CorridorGeometryReason
{
    None = 0,
    TooFewPoints = 1,
    NonFiniteCoordinate = 2,
    WidthNotPositive = 3,
    ZeroLengthSegment = 4,
    BendTooSharp = 5,
    SegmentTooShortForBend = 6,
    SelfOverlappingFootprint = 7,
}

public sealed record CorridorGeometryResult(bool Succeeded, CorridorGeometry? Geometry, CorridorGeometryReason Reason);

/// <summary>
/// Immutable corridor shape: an ordered centreline polyline (two or more points) plus a full width.
/// <para>
/// Footprint contract: each centreline segment owns one convex footprint piece of half-width W/2. Ends of the
/// corridor are flat (butt ends, perpendicular to the end segment). Where two segments meet, both pieces end on
/// the bisector of the bend (a mitre join), so neighbouring pieces share one edge and never overlap. The
/// footprint of a mitred strip equals width x centreline length exactly. Bends sharper than
/// <see cref="MaxTurnDegrees"/>, segments too short for their mitres, and centrelines whose pieces overlap are
/// refused, so the pieces always tile the footprint exactly once.
/// </para>
/// </summary>
public sealed class CorridorGeometry
{
    /// <summary>Largest allowed change of direction at a centreline vertex (simplified simulation rule).</summary>
    public const double MaxTurnDegrees = 90.0;

    private readonly CorridorPoint2D[] centreline;
    private readonly CorridorPoint2D[][] pieces;
    private readonly double minX;
    private readonly double maxX;
    private readonly double minZ;
    private readonly double maxZ;

    private CorridorGeometry(CorridorPoint2D[] centreline, double widthM, double lengthM, CorridorPoint2D[][] pieces)
    {
        this.centreline = centreline;
        this.pieces = pieces;
        Centreline = Array.AsReadOnly(centreline);
        WidthM = widthM;
        LengthM = lengthM;
        minX = pieces.SelectMany(p => p).Min(v => v.X);
        maxX = pieces.SelectMany(p => p).Max(v => v.X);
        minZ = pieces.SelectMany(p => p).Min(v => v.Z);
        maxZ = pieces.SelectMany(p => p).Max(v => v.Z);
    }

    public IReadOnlyList<CorridorPoint2D> Centreline { get; }

    public double WidthM { get; }

    public double HalfWidthM => WidthM / 2.0;

    /// <summary>Full centreline length in metres (sum of segment lengths, ignoring any boundary).</summary>
    public double LengthM { get; }

    public bool IsStraight => centreline.Length == 2;

    public int FootprintPieceCount => pieces.Length;

    /// <summary>Default rotation pivot: midpoint of the first and last centreline points.</summary>
    public CorridorPoint2D DefaultPivot => new(
        (centreline[0].X + centreline[^1].X) / 2.0,
        (centreline[0].Z + centreline[^1].Z) / 2.0);

    /// <summary>Corners of one convex footprint piece, counter-clockwise.</summary>
    public IReadOnlyList<CorridorPoint2D> GetFootprintPiece(int index) => Array.AsReadOnly(pieces[index]);

    public static CorridorGeometryResult TryCreate(IReadOnlyList<CorridorPoint2D>? points, double widthM)
    {
        if (points is null || points.Count < 2)
        {
            return Fail(CorridorGeometryReason.TooFewPoints);
        }
        if (!double.IsFinite(widthM) || widthM <= 0.0)
        {
            return Fail(CorridorGeometryReason.WidthNotPositive);
        }
        var line = new CorridorPoint2D[points.Count];
        for (int i = 0; i < points.Count; i++)
        {
            if (!points[i].IsFinite)
            {
                return Fail(CorridorGeometryReason.NonFiniteCoordinate);
            }
            line[i] = points[i];
        }

        int segmentCount = line.Length - 1;
        var directions = new (double X, double Z)[segmentCount];
        double length = 0.0;
        for (int i = 0; i < segmentCount; i++)
        {
            double dx = line[i + 1].X - line[i].X;
            double dz = line[i + 1].Z - line[i].Z;
            double segmentLength = Math.Sqrt(dx * dx + dz * dz);
            if (segmentLength <= CorridorTolerances.GeometryEpsilonM)
            {
                return Fail(CorridorGeometryReason.ZeroLengthSegment);
            }
            directions[i] = (dx / segmentLength, dz / segmentLength);
            length += segmentLength;
        }
        for (int i = 1; i < segmentCount; i++)
        {
            // A turn of at most 90 degrees means the two unit directions have a non-negative dot product.
            double dot = directions[i - 1].X * directions[i].X + directions[i - 1].Z * directions[i].Z;
            if (dot < -1e-12)
            {
                return Fail(CorridorGeometryReason.BendTooSharp);
            }
        }

        double halfWidth = widthM / 2.0;
        var pieces = new CorridorPoint2D[segmentCount][];
        for (int i = 0; i < segmentCount; i++)
        {
            (double X, double Z) startOffset = i == 0
                ? Scale(Left(directions[i]), halfWidth)
                : MitreOffset(directions[i - 1], directions[i], halfWidth);
            (double X, double Z) endOffset = i == segmentCount - 1
                ? Scale(Left(directions[i]), halfWidth)
                : MitreOffset(directions[i], directions[i + 1], halfWidth);

            CorridorPoint2D start = line[i];
            CorridorPoint2D end = line[i + 1];
            pieces[i] =
            [
                new(start.X - startOffset.X, start.Z - startOffset.Z), // start, right side
                new(end.X - endOffset.X, end.Z - endOffset.Z),         // end, right side
                new(end.X + endOffset.X, end.Z + endOffset.Z),         // end, left side
                new(start.X + startOffset.X, start.Z + startOffset.Z), // start, left side
            ];
            if (!IsConvexCounterClockwise(pieces[i]))
            {
                return Fail(CorridorGeometryReason.SegmentTooShortForBend);
            }
        }

        for (int i = 0; i < segmentCount; i++)
        {
            for (int j = i + 2; j < segmentCount; j++)
            {
                if (CorridorMath.ConvexOverlapM2(pieces[i], pieces[j]) > CorridorTolerances.GeometryEpsilonM)
                {
                    return Fail(CorridorGeometryReason.SelfOverlappingFootprint);
                }
            }
        }

        return new CorridorGeometryResult(true, new CorridorGeometry(line, widthM, length, pieces), CorridorGeometryReason.None);
    }

    /// <summary>
    /// Exact point-in-corridor test against the full (unclipped) footprint. Edge policy: a point within
    /// <see cref="CorridorTolerances.GeometryEpsilonM"/> of the footprint edge, including the flat ends, is inside.
    /// A non-finite point is never inside (every comparison against NaN is false, so it must fail closed here).
    /// </summary>
    public bool ContainsPoint(CorridorPoint2D p)
    {
        if (!p.IsFinite)
        {
            return false;
        }
        const double eps = CorridorTolerances.GeometryEpsilonM;
        if (p.X < minX - eps || p.X > maxX + eps || p.Z < minZ - eps || p.Z > maxZ + eps)
        {
            return false;
        }
        foreach (CorridorPoint2D[] piece in pieces)
        {
            if (CorridorMath.ConvexContains(piece, p))
            {
                return true;
            }
        }
        return false;
    }

    /// <summary>Shortest distance from a point to the centreline polyline, in metres.</summary>
    public double DistanceToCentreline(CorridorPoint2D p)
    {
        double best = double.PositiveInfinity;
        for (int i = 0; i + 1 < centreline.Length; i++)
        {
            best = Math.Min(best, CorridorMath.PointSegmentDistance(p, centreline[i], centreline[i + 1]));
        }
        return best;
    }

    /// <summary>The parts of the centreline inside the boundary (edge-inclusive), in centreline order.</summary>
    public IReadOnlyList<IReadOnlyList<CorridorPoint2D>> ClipCentreline(CorridorBoundaryPolygon boundary)
    {
        ArgumentNullException.ThrowIfNull(boundary);
        return CorridorClipper.ClipPolyline(centreline, boundary);
    }

    /// <summary>Length in metres of the centreline inside the boundary.</summary>
    public double ClippedLengthM(CorridorBoundaryPolygon boundary)
    {
        ArgumentNullException.ThrowIfNull(boundary);
        return CorridorClipper.PolylinesLengthM(ClipCentreline(boundary));
    }

    /// <summary>
    /// Footprint inside the boundary, in square metres: each convex piece is intersected with the boundary ring
    /// (Sutherland-Hodgman, exact for concave rings) and the results are summed. Pieces never overlap.
    /// </summary>
    public double FootprintWithinM2(CorridorBoundaryPolygon boundary)
    {
        ArgumentNullException.ThrowIfNull(boundary);
        double total = 0.0;
        foreach (CorridorPoint2D[] piece in pieces)
        {
            List<CorridorPoint2D> clipped = CorridorMath.ClipByConvex(boundary.Vertices, piece);
            if (clipped.Count >= 3)
            {
                total += Math.Max(0.0, CorridorMath.SignedShoelaceM2(clipped));
            }
        }
        return total;
    }

    public CorridorGeometryResult Translate(double dxM, double dzM)
    {
        if (!double.IsFinite(dxM) || !double.IsFinite(dzM))
        {
            return Fail(CorridorGeometryReason.NonFiniteCoordinate);
        }
        return TryCreate(centreline.Select(p => new CorridorPoint2D(p.X + dxM, p.Z + dzM)).ToArray(), WidthM);
    }

    /// <summary>Rotates clockwise (compass sense) by <paramref name="degrees"/> about <paramref name="pivot"/>.</summary>
    public CorridorGeometryResult Rotate(double degrees, CorridorPoint2D pivot)
    {
        if (!double.IsFinite(degrees) || !pivot.IsFinite)
        {
            return Fail(CorridorGeometryReason.NonFiniteCoordinate);
        }
        (double sin, double cos) = CorridorMath.SinCosDegrees(degrees);
        return TryCreate(centreline.Select(p => CorridorMath.RotateClockwise(p, pivot, sin, cos)).ToArray(), WidthM);
    }

    public CorridorGeometryResult WithWidth(double widthM) => TryCreate(centreline, widthM);

    private static (double X, double Z) Left((double X, double Z) d) => (-d.Z, d.X);

    private static (double X, double Z) Scale((double X, double Z) v, double s) => (v.X * s, v.Z * s);

    /// <summary>Offset from a joint vertex to the left mitre corner, for half-width h.</summary>
    private static (double X, double Z) MitreOffset((double X, double Z) incoming, (double X, double Z) outgoing, double halfWidth)
    {
        (double X, double Z) a = Left(incoming);
        (double X, double Z) b = Left(outgoing);
        double mx = a.X + b.X;
        double mz = a.Z + b.Z;
        double m = Math.Sqrt(mx * mx + mz * mz);
        mx /= m;
        mz /= m;
        // The mitre corner lies on the bisector at perpendicular distance h from both offset lines.
        double scale = halfWidth / (mx * b.X + mz * b.Z);
        return (mx * scale, mz * scale);
    }

    private static bool IsConvexCounterClockwise(CorridorPoint2D[] ring)
    {
        for (int k = 0; k < ring.Length; k++)
        {
            if (CorridorMath.Cross(ring[k], ring[(k + 1) % ring.Length], ring[(k + 2) % ring.Length]) < -CorridorTolerances.GeometryEpsilonM)
            {
                return false;
            }
        }
        return CorridorMath.SignedShoelaceM2(ring) > CorridorTolerances.GeometryEpsilonM;
    }

    private static CorridorGeometryResult Fail(CorridorGeometryReason reason) => new(false, null, reason);
}
