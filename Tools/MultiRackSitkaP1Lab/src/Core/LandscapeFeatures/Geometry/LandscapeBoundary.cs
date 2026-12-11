namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>Why a candidate woodland boundary ring was refused.</summary>
public enum BoundaryRefusalCode
{
    None = 0,
    TooFewVertices = 1,
    NonFiniteVertex = 2,
    RepeatedVertex = 3,
    ZeroSize = 4,
    SelfIntersecting = 5,
}

public sealed record LandscapeBoundaryResult(bool Succeeded, LandscapeBoundary? Boundary, BoundaryRefusalCode Refusal);

/// <summary>
/// The woodland outer boundary that landscape features are clipped against, in flat local metres.
/// <para>
/// This module defines its own boundary type (rather than reusing the corridor or importer types) so that it
/// compiles on its own with no other Core source. An adapter passes another boundary's vertices to
/// <see cref="TryCreate"/>. Rectangular and irregular (concave) rings are supported; self-intersecting rings are refused.
/// </para>
/// <para>
/// Vertices are stored counter-clockwise, starting at the vertex with the smallest X (then smallest Z), so any
/// rotation or reversal of the same ring gives bit-identical results.
/// </para>
/// </summary>
public sealed class LandscapeBoundary
{
    /// <summary>Smallest enclosed size in square metres accepted as non-degenerate.</summary>
    public const double MinFootprintM2 = 1e-9;

    private readonly LandPoint[] vertices;

    private LandscapeBoundary(LandPoint[] vertices, double footprintM2)
    {
        this.vertices = vertices;
        Vertices = Array.AsReadOnly(vertices);
        FootprintM2 = footprintM2;
        MinX = vertices.Min(v => v.X);
        MaxX = vertices.Max(v => v.X);
        MinZ = vertices.Min(v => v.Z);
        MaxZ = vertices.Max(v => v.Z);
    }

    public IReadOnlyList<LandPoint> Vertices { get; }

    /// <summary>Enclosed woodland ground in square metres (exact shoelace value).</summary>
    public double FootprintM2 { get; }

    public double MinX { get; }
    public double MaxX { get; }
    public double MinZ { get; }
    public double MaxZ { get; }

    public static LandscapeBoundaryResult TryCreate(IReadOnlyList<LandPoint>? candidate)
    {
        if (candidate is null || candidate.Count < 3)
        {
            return Fail(BoundaryRefusalCode.TooFewVertices);
        }
        for (int i = 0; i < candidate.Count; i++)
        {
            if (!candidate[i].IsFinite)
            {
                return Fail(BoundaryRefusalCode.NonFiniteVertex);
            }
        }
        var ring = new List<LandPoint>(candidate);
        if (ring[0] == ring[^1])
        {
            ring.RemoveAt(ring.Count - 1); // an explicit closing vertex is accepted and stripped
        }
        if (ring.Count < 3)
        {
            return Fail(BoundaryRefusalCode.TooFewVertices);
        }
        for (int i = 0; i < ring.Count; i++)
        {
            if (ring[i] == ring[(i + 1) % ring.Count])
            {
                return Fail(BoundaryRefusalCode.RepeatedVertex);
            }
        }
        double signed = LandMath.SignedShoelaceM2(ring);
        if (Math.Abs(signed) <= MinFootprintM2)
        {
            return Fail(BoundaryRefusalCode.ZeroSize);
        }
        if (LandMath.RingSelfIntersects(ring))
        {
            return Fail(BoundaryRefusalCode.SelfIntersecting);
        }
        LandPoint[] canonical = CanonicalRing(ring, signed);
        return new LandscapeBoundaryResult(true, new LandscapeBoundary(canonical, Math.Abs(signed)), BoundaryRefusalCode.None);
    }

    /// <summary>Counter-clockwise ring starting at the smallest-X (then smallest-Z) vertex.</summary>
    internal static LandPoint[] CanonicalRing(List<LandPoint> ring, double signedArea)
    {
        var work = new List<LandPoint>(ring);
        if (signedArea < 0.0)
        {
            work.Reverse();
        }
        int start = 0;
        for (int i = 1; i < work.Count; i++)
        {
            if (work[i].X < work[start].X || (work[i].X == work[start].X && work[i].Z < work[start].Z))
            {
                start = i;
            }
        }
        var canonical = new LandPoint[work.Count];
        for (int i = 0; i < work.Count; i++)
        {
            canonical[i] = work[(start + i) % work.Count];
        }
        return canonical;
    }

    /// <summary>Edge-inclusive containment (within 1e-9 m of an edge counts as inside). Non-finite points are outside.</summary>
    public bool Contains(LandPoint p)
    {
        if (!p.IsFinite)
        {
            return false;
        }
        const double eps = LandscapeTolerances.GeometryEpsilonM;
        if (p.X < MinX - eps || p.X > MaxX + eps || p.Z < MinZ - eps || p.Z > MaxZ + eps)
        {
            return false;
        }
        return LandMath.RingContains(vertices, p);
    }

    /// <summary>
    /// Outward unit normal of the boundary at a point lying on it. On an edge interior it is that edge's outward
    /// normal; at a vertex it is the normalised sum of both adjacent edges' outward normals. Returns false when the
    /// point is not on the boundary.
    /// </summary>
    public bool TryOutwardNormalAt(LandPoint p, out LandPoint normal)
    {
        normal = default;
        const double eps = LandscapeTolerances.GeometryEpsilonM;
        int n = vertices.Length;
        for (int i = 0; i < n; i++)
        {
            if (LandMath.Distance(p, vertices[i]) <= eps)
            {
                LandPoint a = EdgeOutwardNormal((i - 1 + n) % n);
                LandPoint b = EdgeOutwardNormal(i);
                double sx = a.X + b.X;
                double sz = a.Z + b.Z;
                double length = Math.Sqrt(sx * sx + sz * sz);
                normal = length <= eps ? b : new LandPoint(sx / length, sz / length);
                return true;
            }
        }
        for (int i = 0; i < n; i++)
        {
            if (LandMath.PointSegmentDistance(p, vertices[i], vertices[(i + 1) % n]) <= eps)
            {
                normal = EdgeOutwardNormal(i);
                return true;
            }
        }
        return false;
    }

    /// <summary>Outward unit normal of edge i (from vertex i to vertex i+1). The ring is counter-clockwise, so outward is to the right.</summary>
    public LandPoint EdgeOutwardNormal(int edgeIndex)
    {
        LandPoint a = vertices[edgeIndex];
        LandPoint b = vertices[(edgeIndex + 1) % vertices.Length];
        LandPoint d = LandMath.Direction(a, b);
        return new LandPoint(d.Z, -d.X);
    }

    private static LandscapeBoundaryResult Fail(BoundaryRefusalCode code) => new(false, null, code);
}
