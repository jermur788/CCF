namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>A ground position in flat local metres: +X east, +Z north (the 2D simulator's ground plane).</summary>
public readonly record struct LandPoint(double X, double Z)
{
    public bool IsFinite => double.IsFinite(X) && double.IsFinite(Z);
}

/// <summary>Tolerances shared by every geometric comparison in the landscape-features module.</summary>
public static class LandscapeTolerances
{
    /// <summary>
    /// Distance tolerance in metres for inclusive tests ("on the edge counts as inside", "touching is not
    /// overlapping"). It only absorbs floating-point rounding and is far below any landscape-relevant distance.
    /// </summary>
    public const double GeometryEpsilonM = 1e-9;

    /// <summary>
    /// Length tolerance in metres used when comparing a measured overlap length with the length a crossing explains.
    /// Larger than <see cref="GeometryEpsilonM"/> because it compares sums of several square roots.
    /// </summary>
    public const double LengthToleranceM = 1e-6;

    /// <summary>Angle tolerance in degrees for threshold tests such as "crossing angle at least 45 degrees".</summary>
    public const double AngleToleranceDeg = 1e-7;
}
