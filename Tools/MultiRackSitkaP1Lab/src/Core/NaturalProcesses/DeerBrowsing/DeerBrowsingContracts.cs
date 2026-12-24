using SitkaP1.Core.LandscapeFeatures.Authoring;

namespace SitkaP1.Core.NaturalProcesses.DeerBrowsing;

// Deer stem-form evaluator: what deer biting a young tree's leading shoot means for the stem and for future timber.
//
// How it relates to the live yearly run. BrowseFormDamage.cs already records bites and decides when a fork is embedded.
// That rule stays the only authority on forks. This folder only adds the parts it does not have:
//   * protection by a deer fence around the whole woodland, next to the existing shelters and browse escape heights;
//   * a species-sensitive chance that a bitten leader which has not grown out yet is kinked;
//   * a forecast of the fork chance over the coming years, found by running the existing rule over every bite pattern;
//   * a plain statement of which timber grades the existing price book would close to a forked stem.
// Nothing in the yearly run, the saves or the UI calls it, it stores nothing and it draws no random number.

/// <summary>Why deer could, or could not, bite a young tree's leading shoot this year.</summary>
internal enum LeaderExposure
{
    Exposed = 0,

    /// <summary>A closed, intact deer fence surrounds the whole woodland.</summary>
    ProtectedByEnclosure = 1,

    /// <summary>The tree has its own effective shelter.</summary>
    ProtectedByShelter = 2,

    /// <summary>The leading shoot is at or above the existing browse escape height of its species.</summary>
    AboveBrowseReach = 3,
}

/// <summary>
/// How likely each stem form is: a straight leader, a kinked leader that can still grow out, or a permanent fork.
/// The three always add up to 1.
/// </summary>
internal readonly record struct StemFormChances(double Straight, double Kinked, double Forked)
{
    /// <summary>The chance that the leader is kinked or forked.</summary>
    public double KinkedOrForked => Kinked + Forked;
}

/// <summary>One young tree in one year.</summary>
/// <param name="HeightM">Height before this year's growth: the height at which deer meet the leading shoot.</param>
/// <param name="ShelterEffective">True when the tree has a shelter that still works this year.</param>
/// <param name="LeaderBitten">
/// The outcome of the existing browse step, which does not know about deer fences. It is not counted when the tree is
/// protected or out of reach.
/// </param>
/// <param name="History">The tree's existing browse history up to and including last year.</param>
internal sealed record YoungTreeYear(string TreeId, string SpeciesId, float HeightM, bool ShelterEffective, bool LeaderBitten,
    JuvenileBrowseHistory History);

/// <summary>One year of a woodland's young trees. The order of the trees does not matter.</summary>
internal sealed record StemFormYearRequest(int Year, DeerEnclosureStatus Enclosure, IReadOnlyList<YoungTreeYear> Trees)
{
    private readonly IReadOnlyList<YoungTreeYear> _trees = ContractSnapshot.Of(Trees);
    public IReadOnlyList<YoungTreeYear> Trees { get => _trees; init => _trees = ContractSnapshot.Of(value); }
}

/// <summary>The outcome for one young tree after the year.</summary>
/// <param name="BiteCounted">True when the leader was bitten while exposed, so the bite entered the history.</param>
/// <param name="History">The history after this year, always produced by the existing yearly rule.</param>
internal sealed record YoungTreeStemForm(string TreeId, string SpeciesId, LeaderExposure Exposure, bool BiteCounted,
    JuvenileBrowseHistory History, StemFormChances Chances, StemFormTimberOutlook Timber);

/// <summary>What a coming year is expected to look like for one young tree.</summary>
internal sealed record ForecastYear(int Year, float HeightM, bool ShelterEffective, DeerEnclosureStatus Enclosure);

/// <summary>
/// A forecast question for one young tree. <paramref name="Years"/> must cover consecutive years; their order does not
/// matter. <paramref name="BrowsePressure"/> is the existing background browse pressure, from 0 to 1.
/// </summary>
internal sealed record StemFormForecastRequest(string SpeciesId, JuvenileBrowseHistory History, float BrowsePressure,
    IReadOnlyList<ForecastYear> Years)
{
    private readonly IReadOnlyList<ForecastYear> _years = ContractSnapshot.Of(Years);
    public IReadOnlyList<ForecastYear> Years { get => _years; init => _years = ContractSnapshot.Of(value); }
}

/// <summary>Exposure and bite chance in one forecast year. The bite chance comes from the existing browse rules.</summary>
internal sealed record ForecastYearExposure(int Year, LeaderExposure Exposure, double BiteChance);

/// <summary>The stem form expected at the end of the forecast years.</summary>
/// <param name="TimberIfForked">What the existing grader would do with this species if the fork happens.</param>
/// <param name="GradeLossChance">The chance of a fork that closes at least one timber grade in the existing price book. Whether the
/// stem would have reached that grade still depends on its size and pruning.</param>
/// <param name="Explanation">The result in plain English.</param>
internal sealed record StemFormForecast(string SpeciesId, IReadOnlyList<ForecastYearExposure> Years, StemFormChances Chances,
    StemFormTimberOutlook TimberIfForked, double GradeLossChance, string Explanation)
{
    private readonly IReadOnlyList<ForecastYearExposure> _years = ContractSnapshot.Of(Years);
    public IReadOnlyList<ForecastYearExposure> Years { get => _years; init => _years = ContractSnapshot.Of(value); }
}
