using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.NaturalProcesses.Deadwood;

/// <summary>
/// Gradual decay rules for standing and fallen deadwood (SPEC-multi-2d-standing-snags-decay-v1).
///
/// All rates and stage boundaries are gameplay calibration ([C]). No fitted Irish decomposition dataset was supplied, so
/// none is claimed. Standing decay is deliberately slow; once a stem is on the ground, ground-contact decay is clearly
/// faster.
///
/// Stage 5 is complete breakdown into the forest floor. The old 3D permanent 12% floor is deliberately not carried over:
/// a stem continues through Very advanced below 12% remaining and exits at the locked 5% remaining threshold.
///
/// Stage classification compares the remaining-volume ratio directly with the locked remaining fractions. It never
/// classifies through <c>1 - remaining/original</c>, because that subtraction can round a stem sitting exactly on a
/// boundary (for example 0.90 remaining at 1.0 original) into the lower stage.
/// </summary>
public static class DeadwoodDecay
{
    /// <summary>Annual loss of remaining volume while the stem is standing: 1% [C].</summary>
    public const double StandingAnnualLossRate = 0.01;

    /// <summary>Annual loss of remaining volume once the stem is on the ground: 6% [C].</summary>
    public const double FallenAnnualLossRate = 0.06;

    /// <summary>Remaining fraction at which a stem becomes complete breakdown: 5% remaining [C].</summary>
    public const double CompletionRemainingFraction = 0.05;

    /// <summary>Remaining fraction at or below which a stem is Very advanced: 25% remaining (75% lost) [C].</summary>
    public const double VeryAdvancedRemainingFraction = 0.25;

    /// <summary>Remaining fraction at or below which a stem is Advanced: 50% remaining (50% lost) [C].</summary>
    public const double AdvancedRemainingFraction = 0.50;

    /// <summary>Remaining fraction at or below which a stem is Moderate: 75% remaining (25% lost) [C].</summary>
    public const double ModerateRemainingFraction = 0.75;

    /// <summary>Remaining fraction at or below which a stem is Early: 90% remaining (10% lost) [C].</summary>
    public const double EarlyRemainingFraction = 0.90;

    /// <summary>Large-diameter deadwood threshold used by the Habitat readout: 20 cm [C].</summary>
    public const double LargeDiameterThresholdCm = 20.0;

    /// <summary>Evidence label for every numeric decay value in this class.</summary>
    public static EvidenceTag Evidence { get; } = EvidenceTag.Of(EvidenceClass.Calibration);

    /// <summary>The annual loss rate for a posture.</summary>
    public static double AnnualLossRate(DeadwoodPosture posture) => posture switch
    {
        DeadwoodPosture.Standing => StandingAnnualLossRate,
        DeadwoodPosture.Fallen => FallenAnnualLossRate,
        _ => throw new ArgumentOutOfRangeException(nameof(posture), posture, "Unknown deadwood posture."),
    };

    /// <summary>
    /// Remaining volume after one annual step under the posture held at the start of the year. If IEEE-754
    /// multiplication would round back to the same volume (possible only for subnormal-scale volumes), the result is
    /// moved down by one representable step so decay always makes progress. The result may be zero, which is complete
    /// breakdown.
    /// </summary>
    public static double NextRemainingVolume(double remainingVolumeM3, DeadwoodPosture posture)
    {
        DeadwoodNumbers.RequirePositiveFinite(remainingVolumeM3, nameof(remainingVolumeM3));
        double next = remainingVolumeM3 * (1.0 - AnnualLossRate(posture));
        if (next >= remainingVolumeM3)
            next = Math.BitDecrement(remainingVolumeM3);
        if (next < 0.0)
            next = 0.0;
        return next;
    }

    /// <summary>Remaining fraction in [0, 1].</summary>
    public static double RemainingFraction(double originalVolumeM3, double remainingVolumeM3)
    {
        DeadwoodNumbers.RequirePositiveFinite(originalVolumeM3, nameof(originalVolumeM3));
        DeadwoodNumbers.RequireNonNegativeFinite(remainingVolumeM3, nameof(remainingVolumeM3));
        if (remainingVolumeM3 > originalVolumeM3)
            throw new ArgumentOutOfRangeException(nameof(remainingVolumeM3), remainingVolumeM3,
                "Remaining volume cannot exceed original volume.");
        return remainingVolumeM3 / originalVolumeM3;
    }

    /// <summary>
    /// Loss fraction in [0, 1]. This is a display and test helper; stage classification never uses it.
    /// </summary>
    public static double LossFraction(double originalVolumeM3, double remainingVolumeM3) =>
        1.0 - RemainingFraction(originalVolumeM3, remainingVolumeM3);

    /// <summary>True when the remaining fraction has reached complete breakdown.</summary>
    public static bool IsCompleteRemainingFraction(double remainingFraction) =>
        remainingFraction <= CompletionRemainingFraction;

    /// <summary>True when original and remaining volume have reached complete breakdown.</summary>
    public static bool IsComplete(double originalVolumeM3, double remainingVolumeM3) =>
        IsCompleteRemainingFraction(RemainingFraction(originalVolumeM3, remainingVolumeM3));

    /// <summary>
    /// Maps a remaining fraction to its active stage, or complete breakdown at the locked exit. Comparisons are
    /// inclusive at the locked fraction, so 0.90 remaining is Early, 0.75 is Moderate, 0.50 is Advanced, 0.25 is Very
    /// advanced and 0.05 is complete breakdown.
    /// </summary>
    public static DeadwoodDecayStage StageForRemainingFraction(double remainingFraction)
    {
        DeadwoodNumbers.RequireFinite(remainingFraction, nameof(remainingFraction));
        if (remainingFraction < 0.0 || remainingFraction > 1.0)
            throw new ArgumentOutOfRangeException(nameof(remainingFraction), remainingFraction,
                "Remaining fraction must be in [0, 1].");

        if (remainingFraction <= CompletionRemainingFraction) return DeadwoodDecayStage.CompleteBreakdown;
        if (remainingFraction <= VeryAdvancedRemainingFraction) return DeadwoodDecayStage.VeryAdvanced;
        if (remainingFraction <= AdvancedRemainingFraction) return DeadwoodDecayStage.Advanced;
        if (remainingFraction <= ModerateRemainingFraction) return DeadwoodDecayStage.Moderate;
        if (remainingFraction <= EarlyRemainingFraction) return DeadwoodDecayStage.Early;
        return DeadwoodDecayStage.Fresh;
    }

    /// <summary>Maps original and remaining volume to a stage.</summary>
    public static DeadwoodDecayStage StageForVolumes(double originalVolumeM3, double remainingVolumeM3) =>
        StageForRemainingFraction(RemainingFraction(originalVolumeM3, remainingVolumeM3));
}
