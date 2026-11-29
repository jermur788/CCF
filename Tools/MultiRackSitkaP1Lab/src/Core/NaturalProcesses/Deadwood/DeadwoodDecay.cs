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
/// </summary>
public static class DeadwoodDecay
{
    /// <summary>Annual loss of remaining volume while the stem is standing: 1% [C].</summary>
    public const double StandingAnnualLossRate = 0.01;

    /// <summary>Annual loss of remaining volume once the stem is on the ground: 6% [C].</summary>
    public const double FallenAnnualLossRate = 0.06;

    /// <summary>Loss fraction at which a stem becomes complete breakdown: 95% lost, 5% remaining [C].</summary>
    public const double CompletionLossFraction = 0.95;

    /// <summary>Lower bound of the Very advanced stage: 75% lost [C].</summary>
    public const double VeryAdvancedLossFraction = 0.75;

    /// <summary>Lower bound of the Advanced stage: 50% lost [C].</summary>
    public const double AdvancedLossFraction = 0.50;

    /// <summary>Lower bound of the Moderate stage: 25% lost [C].</summary>
    public const double ModerateLossFraction = 0.25;

    /// <summary>Lower bound of the Early stage: 10% lost [C].</summary>
    public const double EarlyLossFraction = 0.10;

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

    /// <summary>Remaining volume after one annual step under the posture held at the start of the year.</summary>
    public static double NextRemainingVolume(double remainingVolumeM3, DeadwoodPosture posture)
    {
        DeadwoodNumbers.RequirePositiveFinite(remainingVolumeM3, nameof(remainingVolumeM3));
        return remainingVolumeM3 * (1.0 - AnnualLossRate(posture));
    }

    /// <summary>Loss fraction from original and remaining volume, in [0, 1].</summary>
    public static double LossFraction(double originalVolumeM3, double remainingVolumeM3)
    {
        DeadwoodNumbers.RequirePositiveFinite(originalVolumeM3, nameof(originalVolumeM3));
        DeadwoodNumbers.RequirePositiveFinite(remainingVolumeM3, nameof(remainingVolumeM3));
        if (remainingVolumeM3 > originalVolumeM3)
            throw new ArgumentOutOfRangeException(nameof(remainingVolumeM3), remainingVolumeM3,
                "Remaining volume cannot exceed original volume.");
        return 1.0 - remainingVolumeM3 / originalVolumeM3;
    }

    /// <summary>True when the loss fraction has reached complete breakdown.</summary>
    public static bool IsComplete(double lossFraction) => lossFraction >= CompletionLossFraction;

    /// <summary>Maps a loss fraction to its active stage, or complete breakdown at the locked exit.</summary>
    public static DeadwoodDecayStage StageForLossFraction(double lossFraction)
    {
        DeadwoodNumbers.RequireFinite(lossFraction, nameof(lossFraction));
        if (lossFraction < 0.0 || lossFraction > 1.0)
            throw new ArgumentOutOfRangeException(nameof(lossFraction), lossFraction, "Loss fraction must be in [0, 1].");

        if (lossFraction >= CompletionLossFraction) return DeadwoodDecayStage.CompleteBreakdown;
        if (lossFraction >= VeryAdvancedLossFraction) return DeadwoodDecayStage.VeryAdvanced;
        if (lossFraction >= AdvancedLossFraction) return DeadwoodDecayStage.Advanced;
        if (lossFraction >= ModerateLossFraction) return DeadwoodDecayStage.Moderate;
        if (lossFraction >= EarlyLossFraction) return DeadwoodDecayStage.Early;
        return DeadwoodDecayStage.Fresh;
    }

    /// <summary>Maps original and remaining volume to a stage.</summary>
    public static DeadwoodDecayStage StageForVolumes(double originalVolumeM3, double remainingVolumeM3) =>
        StageForLossFraction(LossFraction(originalVolumeM3, remainingVolumeM3));
}
