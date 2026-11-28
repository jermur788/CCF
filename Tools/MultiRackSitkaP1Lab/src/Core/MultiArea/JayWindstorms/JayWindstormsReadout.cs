using SitkaP1.Core.NaturalProcesses;

namespace SitkaP1.Core;

internal sealed record WindstormSummary(int Year, int SeverityLevel, float DirectionDegrees, int FallenStems);
internal sealed record NaturalProcessYearSummary(WindstormSummary? Storm, JayMastYear? OakMast)
{
    internal static NaturalProcessYearSummary? ForYear(MultiAreaRoot root, int year)
    {
        var state = root.JayWindstorms;
        var storm = state?.Storms.FirstOrDefault(record => record.Year == year);
        var mast = state?.JayMastYears.FirstOrDefault(record => record.Year == year);
        if (storm is null && mast is null) return null;
        return new NaturalProcessYearSummary(storm is null ? null : Summarize(root, storm), mast);
    }

    internal static WindstormSummary Summarize(MultiAreaRoot root, ResolvedWindstorm storm) => new(storm.Year,
        storm.SeverityLevel, storm.DirectionDegrees, root.Stage4!.Deadwood.Count(wood =>
            wood.Cause == StormAdapter.WindthrowCause && wood.DeathYear == storm.Year));
}

internal sealed record WindExposureSummary(int Stable, int Watch, int Exposed);
internal sealed record JayWindstormsReadout(JayWindstormsOptions Options, WindstormSummary? LatestStorm, JayMastYear? LatestOakMast,
    WindExposureSummary? Exposure, IReadOnlyDictionary<int, float> FallenStemBearings, int FallenWindthrowStems, int ExtractedStems, string TeachingNote,
    IReadOnlyList<WindthrowSalvageOrder> PendingSalvage, IReadOnlyList<WindthrowSalvageOrder> ApprovedSalvage);
