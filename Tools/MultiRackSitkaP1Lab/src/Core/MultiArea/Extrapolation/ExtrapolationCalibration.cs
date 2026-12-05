namespace SitkaP1.Core.Extrapolation;

// Sample-Rack Treatment Extrapolation, Part 1 (pure engine). Every number the engine compares against lives here, with its
// evidence label. Unless a line says otherwise, a value is GAMEPLAY CALIBRATION chosen for this Part 1 engine: it is a
// transparent game rule, NOT a measured Irish or UK forestry threshold, and it can be re-tuned after review without touching
// the algorithm.

/// <summary>Named constants of the extrapolation engine, each with its evidence label.</summary>
internal static class ExtrapolationCalibration
{
    // ------------------------------------------------------------------------------------------------ safeguards

    /// <summary>
    /// Hard maximum share of a target rack's pre-cut basal area that may be removed (scheduled player work plus proposals).
    /// Protected value from D-065 ("the 40% basal-area safeguard"). The 2D lab had no named constant for it, so it is defined
    /// once here. Evidence: owner decision D-065 (gameplay safeguard), not a measured silvicultural limit.
    /// </summary>
    internal const double BasalAreaRemovalCap = 0.40;

    /// <summary>
    /// How far above the sample's own (capped) basal-area removal share a target proposal may go before it is trimmed, so a
    /// proposal follows the sample's intensity instead of only the 40% cap. Gameplay calibration (5 percentage points).
    /// </summary>
    internal const double SampleIntensityAllowance = 0.05;

    // ------------------------------------------------------------------------------------------------ pattern extraction

    /// <summary>
    /// A removed source stem counts as a competitor released for a Crop Tree only when its nearest Crop Tree is at most this
    /// far away. Gameplay calibration, set equal to the lab's existing 8 m Hegyi competition neighbourhood so "competitor"
    /// means the same radius the growth model already uses; it is not the separate 8 m teaching Crop Tree spacing.
    /// </summary>
    internal const double CompetitorAssociationMaxM = 8.0;

    /// <summary>
    /// B-ratio band treated as neither crown thinning nor thinning from below: B in [1 - band, 1 + band] is Neutral.
    /// Gameplay calibration.
    /// </summary>
    internal const double BRatioNeutralBand = 0.05;

    // ------------------------------------------------------------------------------------------------ proposal generation

    /// <summary>
    /// A proposed Crop Tree must be at least (source mean nearest-neighbour Crop Tree spacing x this factor) from every other
    /// Crop Tree, existing or proposed. Greedy selection with a minimum distance gives a mean spacing above the minimum, so a
    /// factor below 1 keeps the target's mean spacing close to the source's. Gameplay calibration.
    /// </summary>
    internal const double CropSpacingMinimumFactor = 0.85;

    /// <summary>
    /// A proposed Crop Tree's DBH percentile in its own rack may be at most this far below the weakest source Crop Tree's
    /// percentile in the source rack (the vigour/dominance match). Gameplay calibration.
    /// </summary>
    internal const double CropPercentileTolerance = 0.10;

    // ------------------------------------------------------------------------------------------------ comparability bands

    /// <summary>Stocking (stems/ha) ratio within +/- this band is comparable. Gameplay calibration.</summary>
    internal const double StockingComparableBand = 0.20;

    /// <summary>Stocking ratio within +/- this band (but outside the comparable band) is Partially Comparable; beyond it, Not Comparable. Gameplay calibration.</summary>
    internal const double StockingPartialBand = 0.40;

    /// <summary>Mean DBH ratio within +/- this band is comparable. Gameplay calibration.</summary>
    internal const double MeanDbhComparableBand = 0.15;

    /// <summary>Mean DBH ratio within +/- this band (but outside the comparable band) is Partially Comparable; beyond it, Not Comparable. Gameplay calibration.</summary>
    internal const double MeanDbhPartialBand = 0.30;

    /// <summary>
    /// A difference in conifer basal-area share larger than this, with the same dominant group, is a species-mix warning.
    /// A different dominant group (conifer vs broadleaf) is always Not Comparable. Gameplay calibration.
    /// </summary>
    internal const double SpeciesMixWarningDifference = 0.20;

    /// <summary>
    /// Moisture classes this many wetness steps apart (or more) are a major wet/dry mismatch and Not Comparable; one step
    /// apart is a warning. Gameplay calibration over the ordinal wetness order of the existing site-moisture classes.
    /// </summary>
    internal const int MoistureMajorMismatchSteps = 2;
}
