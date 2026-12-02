namespace SitkaP1.Core.Corridors;

/// <summary>
/// Honest spacing feedback. Advisory only: no value of this enum ever blocks generation or confirmation.
/// </summary>
public enum SpacingAdvisory
{
    WithinRecommendedBand = 0,
    BelowRecommendedBand = 1,
    AboveRecommendedBand = 2,
}

/// <summary>
/// The recommended extraction-rack spacing band. 16-20 m is conditional early-transformation guidance from the
/// CCF book (p. 40), used here as a recommended band, never as a universal rule and never as a hard limit.
/// The 18 m default target is gameplay calibration inside that band.
/// </summary>
public static class RecommendedRackSpacing
{
    public const double MinM = 16.0;
    public const double MaxM = 20.0;
    public const double DefaultTargetM = 18.0;

    /// <summary>
    /// Classifies a centreline-to-centreline spacing. Both band ends are inclusive (within the shared tolerance).
    /// A non-finite spacing is a caller error and throws, rather than silently reading as inside the band.
    /// </summary>
    public static SpacingAdvisory Classify(double spacingM)
    {
        if (!double.IsFinite(spacingM))
        {
            throw new ArgumentOutOfRangeException(nameof(spacingM), spacingM, "Spacing must be a finite number of metres.");
        }
        if (spacingM < MinM - CorridorTolerances.GeometryEpsilonM)
        {
            return SpacingAdvisory.BelowRecommendedBand;
        }
        if (spacingM > MaxM + CorridorTolerances.GeometryEpsilonM)
        {
            return SpacingAdvisory.AboveRecommendedBand;
        }
        return SpacingAdvisory.WithinRecommendedBand;
    }
}
