using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Extrapolation;

// The immutable output DTOs of the extrapolation engine. Nothing here is saved, hashed or applied: a result is a read-only
// proposal for the player to review. Every list is ordinal-stable (see each type) and never built from hash iteration order.

/// <summary>The overall outcome of one extrapolation request.</summary>
internal enum ExtrapolationStatus
{
    /// <summary>A current-year sample treatment was found; every target rack has a comparability verdict (and a proposal when allowed).</summary>
    Ready = 0,

    /// <summary>
    /// The source rack has no pending or approved Fell order and no stem felled by the Work Plan in the current year, so there
    /// is no current-year treatment to extrapolate. The engine never falls back to earlier years.
    /// </summary>
    NoCurrentYearTreatment = 1,
}

/// <summary>Which evidence the source rack's current-year treatment was read from.</summary>
internal enum SampleTreatmentWindow
{
    /// <summary>Only pending/approved Fell orders: the sample is read before felling.</summary>
    BeforeFelling = 0,

    /// <summary>Only stems already felled this year: the sample is read from the reconstructed pre-cut stand.</summary>
    AfterFelling = 1,

    /// <summary>Both scheduled and already-felled stems this year.</summary>
    Mixed = 2,
}

/// <summary>The thinning tendency read from the B-ratio.</summary>
internal enum ThinningTendency
{
    /// <summary>B &lt; 1: removals take a larger share of basal area than of stems (crown thinning; larger canopy rivals).</summary>
    Crown = 0,

    /// <summary>B exactly 1 (removals take the same share of stems as of basal area).</summary>
    Neutral = 1,

    /// <summary>B &gt; 1: removals take a larger share of stems than of basal area (thinning from below).</summary>
    Below = 2,
}

/// <summary>A target rack's comparability with the source rack's reconstructed pre-cut stand.</summary>
internal enum ComparabilityClass
{
    Comparable = 0,
    PartiallyComparable = 1,
    NotComparable = 2,
}

/// <summary>One coded finding of the comparability check. <see cref="Code"/> is stable; <see cref="Message"/> is plain English.</summary>
internal sealed record ComparabilityFinding(string Code, string Message);

/// <summary>Observable pre-cut figures of one rack, the basis of every comparison.</summary>
internal sealed record RackStandFigures(
    string AreaId,
    double AreaHa,
    int PreCutStemCount,
    double StemsPerHa,
    double MeanDbhCm,
    double BasalAreaM2PerHa,
    double ConiferBasalAreaShare,
    string DominantSpeciesId,
    SiteMoistureClass DominantMoisture);

/// <summary>
/// The source rack's current-year management intent, read from marks and removals, never from coordinates. Per-hectare
/// figures use the source rack's area. Shares are fractions (0.25 = 25 %).
/// </summary>
internal sealed record SampleTreatmentProfile(
    string SourceAreaId,
    int EcologicalYear,
    SampleTreatmentWindow Window,
    RackStandFigures PreCut,
    int CropTreeCount,
    IReadOnlyList<string> CropSpeciesIds,
    double CropTreesPerHa,
    double MeanCropSpacingM,
    double WeakestCropDbhPercentile,
    int HabitatTreeCount,
    double HabitatRetentionRate,
    double MeanHabitatDbhPercentile,
    int RemovedStemCount,
    int CompetitorRemovalCount,
    int GeneralRemovalCount,
    double MeanCompetitorsRemovedPerCrop,
    double ReleaseRadiusM,
    double GeneralRemovalRate,
    double MeanGeneralRemovalDbhPercentile,
    double RemovedStemShare,
    double RemovedBasalAreaShare,
    double BRatio,
    ThinningTendency Tendency,
    double TargetBasalAreaRemovalShare,
    bool SourceExceededCap);

/// <summary>The comparability verdict of one target rack, with every warning or reason that produced it.</summary>
internal sealed record ExtrapolationComparability(
    string TargetAreaId,
    ComparabilityClass Classification,
    RackStandFigures TargetPreCut,
    IReadOnlyList<ComparabilityFinding> Warnings,
    IReadOnlyList<ComparabilityFinding> Reasons);

/// <summary>Why a stem in a target rack is not available to the proposal.</summary>
internal enum ProtectedReason
{
    PlayerCropMark = 0,
    PlayerHabitatMark = 1,
    PendingFell = 2,
    ApprovedFell = 3,
    FelledThisYear = 4,
    ExtractionCorridor = 5,
    PendingPrune = 6,
    ApprovedPrune = 7,
}

/// <summary>A target stem the player already marked or scheduled (or that sits in a corridor). The proposal never touches it.</summary>
internal sealed record ProtectedStem(string TreeId, ProtectedReason Reason);

/// <summary>Why a removal the proposal selected was dropped again.</summary>
internal enum SkippedReason
{
    /// <summary>Dropped to keep the projected removal within the 40% basal-area safeguard.</summary>
    BasalAreaCap = 0,

    /// <summary>Dropped to keep the projected removal within the sample's own intensity plus the allowance.</summary>
    SampleIntensityCeiling = 1,

    /// <summary>Dropped so the rack keeps at least one living tree.</summary>
    NoClearfellGuard = 2,
}

/// <summary>A selected removal that was dropped, in the order it was dropped.</summary>
internal sealed record SkippedStem(string TreeId, SkippedReason Reason);

/// <summary>A proposed Crop Tree: a vigorous stem matching the source spacing.</summary>
internal sealed record ProposedCropTree(string TreeId, double DbhCm, double HeightM, double DbhPercentile);

/// <summary>A proposed Habitat Tree, chosen to match the source's retained habitat stems.</summary>
internal sealed record ProposedHabitatTree(string TreeId, double DbhCm, double DbhPercentile, string Reason);

/// <summary>What a proposed removal is for.</summary>
internal enum RemovalKind
{
    /// <summary>A competitor removed within the release radius of an existing or proposed Crop Tree.</summary>
    CompetitorRelease = 0,

    /// <summary>A removal away from Crop Trees, matching the source's general thinning.</summary>
    GeneralThinning = 1,
}

/// <summary>
/// A proposed removal. <see cref="Priority"/> is the stable selection order (0 first); when a ceiling binds, removals are
/// dropped from the highest priority number down. <see cref="ReleasedCropTreeId"/> and <see cref="DistanceM"/> are set only
/// for competitor releases.
/// </summary>
internal sealed record ProposedRemoval(string TreeId, RemovalKind Kind, int Priority, double DbhCm, double BasalAreaM2,
    string? ReleasedCropTreeId, double? DistanceM);

/// <summary>Summary metrics of one target proposal. Basal areas are m^2/ha over the target rack's area; shares are fractions.</summary>
internal sealed record ProposalSummary(
    int ProposedCropTreeCount,
    int ProposedHabitatTreeCount,
    int ProposedRemovalCount,
    int ProtectedStemCount,
    int SkippedStemCount,
    int DeduplicatedNeighbourCount,
    int CropShortfall,
    int HabitatShortfall,
    double PreCutBasalAreaM2PerHa,
    double AlreadyScheduledBasalAreaM2PerHa,
    double ProposedRemovalBasalAreaM2PerHa,
    double ProjectedBasalAreaRemovalShare,
    double ResidualBasalAreaM2PerHa,
    double RemovalCeilingShare,
    bool BasalAreaCapBound,
    int CapReducedRemovalCount,
    double? ProjectedBRatio);

/// <summary>
/// The read-only proposal for one target rack, ready for player review and Work Plan staging in Part 2. Every list is in
/// selection order (Crop Trees by vigour rank, removals by priority) except <see cref="Protected"/>, which is ordinal by TreeId.
/// </summary>
internal sealed record ExtrapolationProposal(
    string TargetAreaId,
    IReadOnlyList<ComparabilityFinding> CarriedWarnings,
    IReadOnlyList<ProposedCropTree> CropTrees,
    IReadOnlyList<ProposedHabitatTree> HabitatTrees,
    IReadOnlyList<ProposedRemoval> Removals,
    IReadOnlyList<ProtectedStem> Protected,
    IReadOnlyList<SkippedStem> Skipped,
    ProposalSummary Summary);

/// <summary>One target rack's verdict and, when it is Comparable or Partially Comparable, its proposal (null when Not Comparable).</summary>
internal sealed record ExtrapolationTargetResult(ExtrapolationComparability Comparability, ExtrapolationProposal? Proposal)
{
    /// <summary>Number of proposed cuts (0 when there is no proposal).</summary>
    internal int ProposedCutCount => Proposal?.Removals.Count ?? 0;
}

/// <summary>
/// The whole engine result. With <see cref="ExtrapolationStatus.NoCurrentYearTreatment"/>, <see cref="Profile"/> is null and
/// <see cref="Targets"/> is empty. <see cref="Targets"/> is in ordinal target AreaId order.
/// </summary>
internal sealed record ExtrapolationResult(
    ExtrapolationStatus Status,
    string StatusMessage,
    string SourceAreaId,
    int EcologicalYear,
    SampleTreatmentProfile? Profile,
    IReadOnlyList<ExtrapolationTargetResult> Targets)
{
    internal const string NoCurrentYearTreatmentMessage = "No current-year treatment in source rack to extrapolate";
    internal const string ReadyMessage = "Current-year sample treatment read; proposals are read-only and need player review";
}
