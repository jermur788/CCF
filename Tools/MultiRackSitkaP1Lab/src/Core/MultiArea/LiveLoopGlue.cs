namespace SitkaP1.Core;

/// <summary>
/// The live-loop glue that Part 1 deliberately leaves to the wiring lane, declared once for every species family that uses it
/// (Scots pine in the pine lane, Downy birch and Common alder here). Keeping one copy is what stops the two lanes' identical
/// [Calibration] values drifting apart. Every value is a provisional gameplay teaching estimate, not an ecological measurement
/// (D-059): the Part 1 modules own the biology, the gates and the prices.
/// </summary>
internal static class LiveLoopGlue
{
    /// <summary>A mature on-map stem of the same species within this distance of a gap cell centre counts as local seed.</summary>
    public const double SeedTreeSearchRadiusM = 30.0;

    /// <summary>Chance that one eligible gap cell gains one recruit in a good seed year, before the site establishment modifier.</summary>
    public const float BaseRecruitProbability = 0.25f;

    public const float RecruitInitialHeightM = 0.10f;

    public const float JuvenileHeightGrowthMPerYear = 0.40f;

    /// <summary>A light-demanding juvenile dies in a cell darker than this.</summary>
    public const float JuvenileMinimumLight = 0.20f;

    /// <summary>The light at which a juvenile reaches full height growth (light / this, capped at 1).</summary>
    public const float JuvenileLightHalfSaturation = 0.60f;

    /// <summary>Unsheltered juveniles below this height lose growth to browsing in proportion to the browse pressure.</summary>
    public const float BrowseEscapeHeightM = 1.5f;

    /// <summary>Juveniles shorter than this die when bramble/bracken exposure at their point reaches <see cref="SmotheringExposure"/>.</summary>
    public const float SmotheringHeightM = 1.0f;

    public const float SmotheringExposure = 0.70f;

    public const float PromotionHeightM = 3.0f;

    /// <summary>
    /// Generic-occupancy growing-space weight. No pine, birch or alder ordinal class has been researched, so the Sitka reference
    /// weight is used for all three; Oak and Beech keep their own Phase 2 weights.
    /// </summary>
    public const double GrowingSpaceWeight = 1.0;
}
