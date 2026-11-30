using System.Collections.ObjectModel;

namespace SitkaP1.Core;

/// <summary>
/// The custom-builder capability carried by a lane polygon itself: a clipped custom lane is simple (possibly concave)
/// rather than strictly convex. Only a custom woodland (<see cref="MultiAreaExperiment.AllowSimplePolygons"/>) wraps its
/// lane polygons in this type. The light evaluator and Stage 5 containment test check for it, so every legacy
/// rectangular or convex stand keeps the exact original strict half-plane rule, while a custom lane uses exact simple
/// polygon containment. A plain array or list is always treated as a legacy convex polygon.
/// </summary>
internal sealed class SimpleLanePolygon<T> : ReadOnlyCollection<T>
{
    public SimpleLanePolygon(IList<T> vertices) : base(vertices)
    {
    }
}

/// <summary>Helpers that keep the <see cref="SimpleLanePolygon{T}"/> capability when a polygon is copied or converted.</summary>
internal static class SimpleLanePolygon
{
    public static bool IsSimple<T>(IReadOnlyList<T> polygon) => polygon is SimpleLanePolygon<T>;

    /// <summary>A read-only polygon in metres; marked as a simple custom lane only when <paramref name="simple"/> is true.</summary>
    public static IReadOnlyList<T> Wrap<T>(T[] vertices, bool simple) =>
        simple ? new SimpleLanePolygon<T>(vertices) : Array.AsReadOnly(vertices);

    /// <summary>A copy of <paramref name="polygon"/> that keeps its custom-lane marker (or its absence).</summary>
    public static IReadOnlyList<MultiAreaVertex> CopyOf(IReadOnlyList<MultiAreaVertex> polygon) =>
        Wrap(polygon.ToArray(), IsSimple(polygon));

    /// <summary>The canopy evaluator's vertex list for a lane polygon, keeping its custom-lane marker (or its absence).</summary>
    public static IReadOnlyList<CanopyVertex> ToCanopy(IReadOnlyList<MultiAreaVertex> polygon) =>
        Wrap(polygon.Select(v => new CanopyVertex(v.XM, v.ZM)).ToArray(), IsSimple(polygon));

    /// <summary>
    /// Checks a lane polygon against the stand origin known by the caller, so a lost marker can never fail open.
    /// <list type="bullet">
    /// <item><c>null</c>: the caller does not know the origin, so the marker alone decides.</item>
    /// <item><c>true</c>: a custom-builder stand. The marker is required, and a missing one is refused with PolygonInvalid
    /// instead of being evaluated as a legacy convex polygon.</item>
    /// <item><c>false</c>: a legacy stand. The polygon always takes the exact original half-plane rule, so any marker is
    /// dropped.</item>
    /// </list>
    /// </summary>
    public static IReadOnlyList<T> ForOrigin<T>(IReadOnlyList<T> polygon, bool? customLane, string areaId)
    {
        if (customLane == true && (polygon is null || !IsSimple(polygon)))
            throw new P1Refusal("PolygonInvalid",
                areaId + " polygon belongs to a custom woodland but has lost its simple-lane marker");
        if (customLane == false && polygon is not null && IsSimple(polygon))
            return Array.AsReadOnly(polygon.ToArray());
        return polygon!;
    }
}
