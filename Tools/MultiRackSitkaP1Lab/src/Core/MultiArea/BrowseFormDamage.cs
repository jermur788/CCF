namespace SitkaP1.Core;

// Deer stem-form damage (pure engine, part 1). When deer bite off a young tree's leading shoot, a side shoot takes over. One
// bitten year usually grows out; the leader bitten again and again leaves a lasting fork low in the stem, and that fork lowers
// the timber grade of the butt log decades later.
//
// This file only RECORDS what the existing annual browse step already decided. It never draws a random number and never
// changes growth, browse, survival or promotion, so a run's trees, juveniles and accounts are unchanged by it.
//
// Where "browsed this year" comes from (no new browse rule is invented here):
//   * Sessile oak and European beech planted juveniles: the existing per-juvenile browse event in Phase2Annual (the Unity
//     AssessBrowse product of pressure, species palatability, the species height vulnerability V(h) and shelter access,
//     compared with the existing JuvenileBrowseKey roll). Oak palatability 1.0, beech 0.5; full vulnerability to 1.2 m,
//     escape at 1.8 m (Phase2Species, Gameplay Calibration / Transfer from Unity).
//   * Scots pine, Downy birch and Common alder (planted saplings and natural recruits): the existing deterministic live-loop
//     rule, browsed whenever unsheltered, below the 1.5 m escape height and the browse pressure is above zero (LiveLoopGlue).
//     No per-species palatability exists for these three, so none is invented. Common alder remains an evidence gap: no
//     alder-specific browse palatability or height vulnerability has been sourced; it shares the generic glue rule.
//   * Sitka spruce and every natural broadleaf ABUNDANCE BAND (Stage 5 / Phase 2 cohorts): browse is an expected fraction of a
//     band, not an outcome for one stem, so these paths carry no history yet (see the build handoff, "Deferred paths").

/// <summary>Lasting stem-form damage left by deer browsing a juvenile's leading shoot.</summary>
internal enum StemFormDamage
{
    /// <summary>No lasting damage.</summary>
    None = 0,

    /// <summary>Browsed once: the leader is set back, but it grows out after two clean (unbrowsed) years.</summary>
    MinorRecoverable = 1,

    /// <summary>The leader was browsed repeatedly: a fork is embedded in the stem and never grows out.</summary>
    PersistentFork = 2,
}

/// <summary>
/// The browse history of one individual juvenile (a planted sapling or a natural recruit). <see cref="Unbrowsed"/> is the
/// default: every juvenile from before this feature, and every juvenile in a woodland without deer, carries it.
/// </summary>
/// <param name="YearsBrowsed">How many years the leader has been browsed in total.</param>
/// <param name="ConsecutiveBrowseYears">How many years in a row, up to the latest assessed year, the leader was browsed.</param>
/// <param name="LastBrowseYear">The ecological year of the latest browse, or null if never browsed.</param>
/// <param name="FormDamage">The lasting damage so far.</param>
/// <param name="FormDamageHeightM">The height (m) at which the fork became embedded; only set for a persistent fork.</param>
internal sealed record JuvenileBrowseHistory(int YearsBrowsed, int ConsecutiveBrowseYears, int? LastBrowseYear,
    StemFormDamage FormDamage, float? FormDamageHeightM)
{
    /// <summary>Never browsed: the default history.</summary>
    public static JuvenileBrowseHistory Unbrowsed { get; } = new(0, 0, null, StemFormDamage.None, null);

    /// <summary>True when this history is exactly the default (nothing to save).</summary>
    public bool IsUnbrowsed => Equals(Unbrowsed);

    /// <summary>True when the juvenile carries an embedded fork that it will pass on to the adult tree.</summary>
    public bool HasPersistentFork => FormDamage == StemFormDamage.PersistentFork;
}

/// <summary>The yearly browse-history step and the one timber-grading hook an adult inherits.</summary>
internal static class BrowseFormDamageRules
{
    /// <summary>[Calibration] Clean (unbrowsed) years in a row after which a single-browse setback has grown out.</summary>
    public const int RecoveryCleanYears = 2;

    /// <summary>[Calibration] The leader browsed in this many years in a row embeds a fork.</summary>
    public const int ForkConsecutiveBrowseYears = 2;

    /// <summary>[Calibration] The leader browsed in this many years in total embeds a fork, even with gaps between them.</summary>
    public const int ForkTotalBrowseYears = 3;

    /// <summary>
    /// Top of the butt-log zone (m): the 4.9 m nominal Sitka sawlog length of the D-062 price book. A fork embedded at or below
    /// this height lies in the most valuable log, so the grader receives <see cref="StemQualityFlags.BrowseFormDamage"/>.
    /// </summary>
    public const float ButtLogZoneTopM = 4.9f;

    /// <summary>
    /// One assessed year of a juvenile's browse history. <paramref name="browsed"/> is the outcome the existing browse step
    /// already decided (false for a sheltered juvenile, one above its escape height, or one in a woodland without deer);
    /// <paramref name="preGrowthHeightM"/> is the height at which the leader was exposed this year.
    /// </summary>
    public static JuvenileBrowseHistory Advance(JuvenileBrowseHistory history, bool browsed, int year, float preGrowthHeightM)
    {
        ArgumentNullException.ThrowIfNull(history);
        if (!browsed)
        {
            // A clean year breaks the run of browsed years. A single-browse setback grows out after two clean years in a row;
            // a persistent fork never does.
            var clean = history.ConsecutiveBrowseYears == 0 ? history : history with { ConsecutiveBrowseYears = 0 };
            bool grownOut = clean.FormDamage == StemFormDamage.MinorRecoverable && clean.LastBrowseYear is int last &&
                year - last >= RecoveryCleanYears;
            return grownOut ? clean with { FormDamage = StemFormDamage.None } : clean;
        }

        int yearsBrowsed = checked(history.YearsBrowsed + 1);
        int consecutive = checked(history.ConsecutiveBrowseYears + 1);
        var damage = history.FormDamage;
        float? forkHeight = history.FormDamageHeightM;
        if (consecutive >= ForkConsecutiveBrowseYears || yearsBrowsed >= ForkTotalBrowseYears)
        {
            // The fork height is recorded at the first transition and only ever kept at its lowest value afterwards.
            damage = StemFormDamage.PersistentFork;
            forkHeight = forkHeight is float earlier ? MathF.Min(earlier, preGrowthHeightM) : preGrowthHeightM;
        }
        else if (damage == StemFormDamage.None)
        {
            damage = StemFormDamage.MinorRecoverable;
        }
        return new JuvenileBrowseHistory(yearsBrowsed, consecutive, year, damage, forkHeight);
    }

    /// <summary>
    /// The quality flag a felled adult carries into the existing D-062 grader: <see cref="StemQualityFlags.BrowseFormDamage"/>
    /// when it inherited a persistent fork embedded within the butt-log zone, otherwise none. The grader's own exclusion rules
    /// decide what that flag costs; nothing here sets a price.
    /// </summary>
    public static StemQualityFlags GradingFlags(float? embeddedForkHeightM) =>
        embeddedForkHeightM is float height && height <= ButtLogZoneTopM ? StemQualityFlags.BrowseFormDamage : StemQualityFlags.None;

    /// <summary>
    /// Records an adult that was just promoted from a juvenile carrying a persistent fork. Juveniles without one add nothing,
    /// so an adult is marked only when it really inherited a fork.
    /// </summary>
    public static void Inherit(IDictionary<string, float> forkedTrees, string treeId, JuvenileBrowseHistory history)
    {
        if (history.HasPersistentFork && history.FormDamageHeightM is float height) forkedTrees[treeId] = height;
    }
}
