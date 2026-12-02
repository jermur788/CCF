namespace SitkaP1.Core.Corridors;

/// <summary>Why a candidate woodland boundary ring was refused.</summary>
public enum BoundaryRejectionReason
{
    None = 0,
    TooFewVertices = 1,
    NonFiniteVertex = 2,
    RepeatedVertex = 3,
    ZeroSize = 4,
    SelfIntersecting = 5,
}

public sealed record CorridorBoundaryResult(bool Succeeded, CorridorBoundaryPolygon? Boundary, BoundaryRejectionReason Reason);

/// <summary>
/// The woodland boundary that corridors are clipped against, in flat local metres (+X east, +Z north).
/// <para>
/// Why this is not <c>WoodlandImport.WoodlandBoundary</c>: the corridor module must compile on its own, with no
/// other Core source, so that its standalone test executable stays isolated. The importer's type also carries
/// import provenance and import-issue reporting that corridor maths does not need. Part 2 adapts an imported
/// boundary by passing its vertices to <see cref="TryCreate"/>.
/// </para>
/// <para>
/// Vertices are stored in one canonical order: counter-clockwise, starting at the vertex with the smallest X
/// (then the smallest Z). Every rotation or reversal of the same ring therefore yields bit-identical results.
/// Concave (irregular) rings are supported; self-intersecting rings are refused.
/// </para>
/// </summary>
public sealed class CorridorBoundaryPolygon
{
    /// <summary>Smallest enclosed size, in square metres, accepted as a non-degenerate ring.</summary>
    public const double MinFootprintM2 = 1e-9;

    private readonly CorridorPoint2D[] vertices;

    private CorridorBoundaryPolygon(CorridorPoint2D[] vertices, double footprintM2)
    {
        this.vertices = vertices;
        Vertices = Array.AsReadOnly(vertices);
        FootprintM2 = footprintM2;
        MinX = vertices.Min(v => v.X);
        MaxX = vertices.Max(v => v.X);
        MinZ = vertices.Min(v => v.Z);
        MaxZ = vertices.Max(v => v.Z);
    }

    public IReadOnlyList<CorridorPoint2D> Vertices { get; }

    /// <summary>Enclosed ground in square metres (exact shoelace formula).</summary>
    public double FootprintM2 { get; }

    public double MinX { get; }
    public double MaxX { get; }
    public double MinZ { get; }
    public double MaxZ { get; }

    public static CorridorBoundaryResult TryCreate(IReadOnlyList<CorridorPoint2D>? candidate)
    {
        if (candidate is null || candidate.Count < 3)
        {
            return Fail(BoundaryRejectionReason.TooFewVertices);
        }
        for (int i = 0; i < candidate.Count; i++)
        {
            if (!candidate[i].IsFinite)
            {
                return Fail(BoundaryRejectionReason.NonFiniteVertex);
            }
        }

        var ring = new List<CorridorPoint2D>(candidate);
        if (ring[0] == ring[^1])
        {
            ring.RemoveAt(ring.Count - 1); // an explicit closing vertex is accepted and stripped
        }
        if (ring.Count < 3)
        {
            return Fail(BoundaryRejectionReason.TooFewVertices);
        }
        for (int i = 0; i < ring.Count; i++)
        {
            if (ring[i] == ring[(i + 1) % ring.Count])
            {
                return Fail(BoundaryRejectionReason.RepeatedVertex);
            }
        }

        double signed = CorridorMath.SignedShoelaceM2(ring);
        if (Math.Abs(signed) <= MinFootprintM2)
        {
            return Fail(BoundaryRejectionReason.ZeroSize);
        }
        if (IsSelfIntersecting(ring))
        {
            return Fail(BoundaryRejectionReason.SelfIntersecting);
        }

        if (signed < 0.0)
        {
            ring.Reverse();
        }
        int start = 0;
        for (int i = 1; i < ring.Count; i++)
        {
            if (ring[i].X < ring[start].X || (ring[i].X == ring[start].X && ring[i].Z < ring[start].Z))
            {
                start = i;
            }
        }
        var canonical = new CorridorPoint2D[ring.Count];
        for (int i = 0; i < ring.Count; i++)
        {
            canonical[i] = ring[(start + i) % ring.Count];
        }
        return new CorridorBoundaryResult(true, new CorridorBoundaryPolygon(canonical, Math.Abs(signed)), BoundaryRejectionReason.None);
    }

    /// <summary>
    /// Edge-inclusive containment: a point within <see cref="CorridorTolerances.GeometryEpsilonM"/> of any boundary
    /// edge counts as inside; otherwise the even-odd crossing rule decides. A non-finite point is never inside.
    /// </summary>
    public bool Contains(CorridorPoint2D p)
    {
        if (!p.IsFinite)
        {
            return false;
        }
        const double eps = CorridorTolerances.GeometryEpsilonM;
        if (p.X < MinX - eps || p.X > MaxX + eps || p.Z < MinZ - eps || p.Z > MaxZ + eps)
        {
            return false;
        }
        for (int i = 0; i < vertices.Length; i++)
        {
            if (CorridorMath.PointSegmentDistance(p, vertices[i], vertices[(i + 1) % vertices.Length]) <= eps)
            {
                return true;
            }
        }

        bool inside = false;
        for (int i = 0, j = vertices.Length - 1; i < vertices.Length; j = i++)
        {
            CorridorPoint2D a = vertices[i];
            CorridorPoint2D b = vertices[j];
            if ((a.Z > p.Z) != (b.Z > p.Z))
            {
                double crossingX = (b.X - a.X) * (p.Z - a.Z) / (b.Z - a.Z) + a.X;
                if (p.X < crossingX)
                {
                    inside = !inside;
                }
            }
        }
        return inside;
    }

    private static bool IsSelfIntersecting(List<CorridorPoint2D> ring)
    {
        int n = ring.Count;
        for (int i = 0; i < n; i++)
        {
            CorridorPoint2D a = ring[i];
            CorridorPoint2D b = ring[(i + 1) % n];
            for (int j = i + 1; j < n; j++)
            {
                CorridorPoint2D c = ring[j];
                CorridorPoint2D d = ring[(j + 1) % n];
                bool adjacent = j == i + 1 || (i == 0 && j == n - 1);
                if (adjacent)
                {
                    // Adjacent edges share one vertex; they are only invalid when they fold back over each other.
                    CorridorPoint2D shared = j == i + 1 ? b : a;
                    CorridorPoint2D before = j == i + 1 ? a : c;
                    CorridorPoint2D after = j == i + 1 ? d : b;
                    double cross = CorridorMath.Cross(before, shared, after);
                    double scale = CorridorMath.Distance(before, shared) * CorridorMath.Distance(shared, after);
                    double dot = (shared.X - before.X) * (after.X - shared.X) + (shared.Z - before.Z) * (after.Z - shared.Z);
                    if (Math.Abs(cross) <= 1e-12 * scale && dot < 0.0)
                    {
                        return true;
                    }
                    continue;
                }
                if (CorridorMath.SegmentSegmentDistance(a, b, c, d) <= CorridorTolerances.GeometryEpsilonM)
                {
                    return true;
                }
            }
        }
        return false;
    }

    private static CorridorBoundaryResult Fail(BoundaryRejectionReason reason) => new(false, null, reason);
}
