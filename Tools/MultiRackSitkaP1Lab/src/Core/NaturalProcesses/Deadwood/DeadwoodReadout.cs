namespace SitkaP1.Core.NaturalProcesses.Deadwood;

/// <summary>
/// Immutable Habitat-lens summary for one deadwood year (SPEC-multi-2d-standing-snags-decay-v1).
/// Completed stems are excluded from every active count and volume; their returned-to-floor volume is reported
/// separately. Stage counts cover only the five active stages (Fresh..Very advanced), so their sum equals TotalCount.
/// </summary>
public sealed record DeadwoodHabitatReadout(
    int TotalCount,
    double TotalVolumeM3,
    int StandingCount,
    double StandingVolumeM3,
    int FallenCount,
    double FallenVolumeM3,
    int LargeDiameterCount,
    double LargeDiameterVolumeM3,
    IReadOnlyList<int> StageCounts,
    int DecayStageCount,
    int CompletedThisYearCount,
    double CompletedThisYearVolumeM3)
{
    public double HabitatPoints => DeadwoodReadout.HabitatPoints(StandingVolumeM3, FallenVolumeM3);

    private readonly IReadOnlyList<int> _stageCounts = ValidateStageCounts(StageCounts);

    public IReadOnlyList<int> StageCounts
    {
        get => _stageCounts;
        init => _stageCounts = ValidateStageCounts(value);
    }

    /// <summary>A zero readout used when the model is disabled and no evaluation is permitted.</summary>
    public static DeadwoodHabitatReadout Empty { get; } = new(
        TotalCount: 0, TotalVolumeM3: 0.0,
        StandingCount: 0, StandingVolumeM3: 0.0,
        FallenCount: 0, FallenVolumeM3: 0.0,
        LargeDiameterCount: 0, LargeDiameterVolumeM3: 0.0,
        StageCounts: new[] { 0, 0, 0, 0, 0 }, DecayStageCount: 0,
        CompletedThisYearCount: 0, CompletedThisYearVolumeM3: 0.0);

    private static IReadOnlyList<int> ValidateStageCounts(IReadOnlyList<int>? counts)
    {
        if (counts is null || counts.Count != 5)
            throw new ArgumentException("Stage counts must cover the five active stages.", nameof(counts));
        var copy = new int[5];
        for (int i = 0; i < 5; i++)
        {
            if (counts[i] < 0)
                throw new ArgumentException("Stage counts cannot be negative.", nameof(counts));
            copy[i] = counts[i];
        }
        return DeadwoodSnapshot.Of(copy);
    }
}

/// <summary>Pure builder for <see cref="DeadwoodHabitatReadout"/>; Part 2 may reuse it without duplicating counting rules.</summary>
public static class DeadwoodReadout
{
    /// <summary>
    /// Gameplay calibration only. Each remaining cubic metre contributes one point, with half a point
    /// extra while upright. This is a current stock, never an annual award or a biodiversity estimate.
    /// </summary>
    public static double HabitatPoints(double standingVolumeM3, double fallenVolumeM3) =>
        1.5 * standingVolumeM3 + fallenVolumeM3;

    public static DeadwoodHabitatReadout From(IReadOnlyList<DeadwoodStem>? active, IReadOnlyList<DeadwoodStem>? completed)
    {
        int totalCount = 0;
        int standingCount = 0;
        int fallenCount = 0;
        int largeDiameterCount = 0;
        double totalVolume = 0.0;
        double standingVolume = 0.0;
        double fallenVolume = 0.0;
        double largeDiameterVolume = 0.0;
        var stageCounts = new int[5];

        if (active is not null)
        {
            foreach (DeadwoodStem stem in active)
            {
                if (stem is null)
                    throw new ArgumentException("Active deadwood contains a null record.", nameof(active));
                if (stem.IsComplete)
                    throw new InvalidOperationException("A completed stem cannot appear in the active deadwood list.");

                totalCount++;
                totalVolume += stem.RemainingVolumeM3;
                if (stem.Posture == DeadwoodPosture.Standing)
                {
                    standingCount++;
                    standingVolume += stem.RemainingVolumeM3;
                }
                else
                {
                    fallenCount++;
                    fallenVolume += stem.RemainingVolumeM3;
                }

                if (stem.DbhCm >= DeadwoodDecay.LargeDiameterThresholdCm)
                {
                    largeDiameterCount++;
                    largeDiameterVolume += stem.RemainingVolumeM3;
                }

                stageCounts[(int)stem.DecayStage]++;
            }
        }

        int completedCount = 0;
        double completedVolume = 0.0;
        if (completed is not null)
        {
            foreach (DeadwoodStem stem in completed)
            {
                if (stem is null)
                    throw new ArgumentException("Completed deadwood contains a null record.", nameof(completed));
                if (!stem.IsComplete)
                    throw new InvalidOperationException("A completed list contains only complete-breakdown records.");
                completedCount++;
                completedVolume += stem.VolumeReturnedToFloorM3;
            }
        }

        int stageCount = 0;
        foreach (int count in stageCounts)
        {
            if (count > 0)
                stageCount++;
        }

        return new DeadwoodHabitatReadout(
            totalCount, totalVolume,
            standingCount, standingVolume,
            fallenCount, fallenVolume,
            largeDiameterCount, largeDiameterVolume,
            stageCounts, stageCount,
            completedCount, completedVolume);
    }
}
