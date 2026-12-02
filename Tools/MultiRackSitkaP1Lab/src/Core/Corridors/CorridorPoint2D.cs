namespace SitkaP1.Core.Corridors;

/// <summary>
/// A ground position in flat local metres: +X east, +Z north (the 2D simulator's ground plane).
/// </summary>
public readonly record struct CorridorPoint2D(double X, double Z)
{
    public bool IsFinite => double.IsFinite(X) && double.IsFinite(Z);
}

/// <summary>Tolerances shared by every geometric comparison in the corridor module.</summary>
public static class CorridorTolerances
{
    /// <summary>
    /// Distance tolerance in metres. Inclusive tests ("on the edge counts as inside", "touching is not
    /// overlapping", "exactly 16 m is inside the recommended band") accept values within this distance so that
    /// exact-looking inputs are not lost to floating-point rounding. It is far below any forestry-relevant distance.
    /// </summary>
    public const double GeometryEpsilonM = 1e-9;
}
