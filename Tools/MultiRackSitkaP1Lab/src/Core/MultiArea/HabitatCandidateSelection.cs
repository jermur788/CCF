namespace SitkaP1.Core;

// Read-only Habitat Tree advice: a short, spread-out shortlist of the stems with the strongest habitat features in each rack.
// Pure and deterministic: no RNG, clock or I/O, and the result does not depend on input order (score order, ties by ordinal
// tree ID). It changes no growth, mortality, save, event, token or fingerprint. Every threshold is a [GAMEPLAY CALIBRATION].

/// <summary>The calibration of <see cref="HabitatCandidateSelection"/>. Every value is a [GAMEPLAY CALIBRATION].</summary>
internal static class HabitatCandidateCalibration
{
    /// <summary>
    /// [GAMEPLAY CALIBRATION] At most three Habitat candidates per rack, counting the rack's designated Habitat Trees. The
    /// shortlist is meant to offer a few clear choices, not every stem with a defect.
    /// </summary>
    internal const int MaxPerRack = 3;

    /// <summary>
    /// [GAMEPLAY CALIBRATION] No automatic candidate closer than 8 m to another candidate or a designated Habitat Tree, in any
    /// rack. 8 m is the Hegyi competition cut-off and the inspector's neighbour report radius, so no shortlisted tree sits in
    /// another's neighbourhood and the shortlist reads as separate choices rather than one clump. (Real retention practice can
    /// also keep habitat trees in groups; this spacing is for clear advice, not an ecological claim.)
    /// </summary>
    internal const double MinSeparationM = 8.0;

    /// <summary>[GAMEPLAY CALIBRATION] Feature points for a trunk cavity (the veteran large-old-tree proxy of the defect rule).</summary>
    internal const int CavityPoints = 3;

    /// <summary>[GAMEPLAY CALIBRATION] Feature points for a forked stem or coarse (wolf-tree) branching.</summary>
    internal const int ForkOrCoarsePoints = 2;

    /// <summary>[GAMEPLAY CALIBRATION] Extra points for a broadleaf (oak, beech, birch or alder) in a conifer-led stand.</summary>
    internal const int BroadleafPoints = 1;

    /// <summary>
    /// [GAMEPLAY CALIBRATION] A stem with only fork or coarse-branching points must not be among the smallest quarter of the
    /// woodland's living stems by DBH (its 0-based DBH rank / living count must be below 0.75). Cavity and broadleaf stems are
    /// exempt. Larger stems generally carry more habitat features; the exact cut is calibration.
    /// </summary>
    internal const double SmallStemRankFraction = 0.75;

    /// <summary>[GAMEPLAY CALIBRATION] Feature points at or above this need no size check.</summary>
    internal const int StrongPoints = 3;
}

/// <summary>One living assessed stem as the Habitat shortlist sees it.</summary>
/// <param name="DbhRank">1-based woodland DBH rank (1 = largest; ties by ordinal tree ID).</param>
/// <param name="LivingCount">Living stems in the whole woodland.</param>
/// <param name="IsReleaseRival">A level fork or wolf-tree rival right beside a Crop Tree or Crop candidate (never shortlisted).</param>
internal sealed record HabitatCandidateStem(string TreeId, string AreaId, float XM, float ZM, string DefectNote,
    int DbhRank, int LivingCount, bool IsBroadleaf, bool IsDesignatedHabitat = false, bool IsDesignatedCrop = false,
    bool IsQueuedForFell = false, bool IsReleaseRival = false);

/// <summary>Read-only diagnostic (Calibration Workbench): what the shortlist did with one eligible stem on its turn.</summary>
internal enum HabitatDecisionKind
{
    Accepted,
    /// <summary>Its rack already held the per-rack maximum (checked first).</summary>
    RackFull,
    /// <summary>An accepted candidate or designated Habitat Tree was closer than the minimum separation.</summary>
    TooClose,
}

/// <summary>
/// Read-only diagnostic: one eligible stem's turn, in the shortlist's own order. <paramref name="RackMemberIds"/> are the
/// designated Habitat Trees and accepted candidates of its rack at that moment; <paramref name="NearAnchorIds"/> are the
/// accepted candidates and designated Habitat Trees (any rack) closer than the minimum separation at that moment, nearest
/// first. Both are reported whatever the decision, so a full rack and a near tree can be told apart.
/// </summary>
internal sealed record HabitatCandidateDecision(string TreeId, string AreaId, HabitatDecisionKind Kind,
    IReadOnlyList<string> RackMemberIds, IReadOnlyList<string> NearAnchorIds);

/// <summary>The Habitat shortlist rules (see the file header).</summary>
internal static class HabitatCandidateSelection
{
    /// <summary>
    /// Feature points of one stem: trunk cavity 3, forked stem or coarse branching 2, otherwise 0 (minor sweep, straight bole,
    /// or a Class C grade with no habitat structure); a broadleaf with a feature gets 1 more.
    /// </summary>
    internal static int FeaturePoints(HabitatCandidateStem stem)
    {
        int points = stem.DefectNote switch
        {
            DefectNotes.TrunkCavity => HabitatCandidateCalibration.CavityPoints,
            DefectNotes.ForkedStem or DefectNotes.CoarseBranching => HabitatCandidateCalibration.ForkOrCoarsePoints,
            _ => 0,
        };
        return points > 0 && stem.IsBroadleaf ? points + HabitatCandidateCalibration.BroadleafPoints : points;
    }

    /// <summary>
    /// True when the stem's own features are strong enough to be offered: it has a habitat structure, and either 3+ feature
    /// points or a DBH outside the smallest quarter of the woodland. Player state is checked separately.
    /// </summary>
    internal static bool HasStrongFeatures(HabitatCandidateStem stem)
    {
        int points = FeaturePoints(stem);
        if (points <= 0) return false;
        if (points >= HabitatCandidateCalibration.StrongPoints) return true;
        return (double)(stem.DbhRank - 1) / Math.Max(1, stem.LivingCount) < HabitatCandidateCalibration.SmallStemRankFraction;
    }

    /// <summary>
    /// The automatic Habitat candidates of the whole woodland, ordinal by tree ID.
    /// <list type="number">
    /// <item>Eligible: strong features (<see cref="HasStrongFeatures"/>), not a designated Habitat or Crop Tree, not queued
    /// for felling and not a release rival of a Crop Tree or Crop candidate.</item>
    /// <item>Order: feature points descending, then DBH rank (larger first), then ordinal tree ID.</item>
    /// <item>Accept in that order while the stem's rack holds fewer than 3 candidates plus designated Habitat Trees, and no
    /// accepted candidate or designated Habitat Tree (in any rack) is closer than 8 m.</item>
    /// </list>
    /// </summary>
    internal static IReadOnlyList<string> Select(IReadOnlyList<HabitatCandidateStem> stems, CandidateRuleTuning? tuning = null) =>
        Array.AsReadOnly(Decide(stems, tuning).Where(d => d.Kind == HabitatDecisionKind.Accepted).Select(d => d.TreeId)
            .Order(StringComparer.Ordinal).ToArray());

    /// <summary>
    /// The decisions behind <see cref="Select"/>, one per eligible stem in the order the rule takes them (read-only
    /// diagnostic for the Calibration Workbench; <see cref="Select"/> is exactly the accepted IDs of this list).
    /// <paramref name="tuning"/> is for the Calibration Workbench only: the live game passes none, and null (or
    /// <see cref="CandidateRuleTuning.Live"/>) uses <see cref="HabitatCandidateCalibration.MaxPerRack"/> unchanged.
    /// </summary>
    internal static IReadOnlyList<HabitatCandidateDecision> Decide(IReadOnlyList<HabitatCandidateStem> stems,
        CandidateRuleTuning? tuning = null)
    {
        ArgumentNullException.ThrowIfNull(stems);
        int maxPerRack = (tuning ?? CandidateRuleTuning.Live).HabitatMaxPerRack;
        var anchors = stems.Where(s => s.IsDesignatedHabitat).ToList();
        var perRack = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var designated in anchors)
            perRack[designated.AreaId] = perRack.GetValueOrDefault(designated.AreaId) + 1;

        var ordered = stems
            .Where(s => !s.IsDesignatedHabitat && !s.IsDesignatedCrop && !s.IsQueuedForFell && !s.IsReleaseRival &&
                HasStrongFeatures(s))
            .OrderByDescending(FeaturePoints).ThenBy(s => s.DbhRank).ThenBy(s => s.TreeId, StringComparer.Ordinal);
        var decisions = new List<HabitatCandidateDecision>();
        foreach (var stem in ordered)
        {
            var members = anchors.Where(a => a.AreaId == stem.AreaId).Select(a => a.TreeId).ToArray();
            var near = anchors.Where(a => DistanceM(a, stem) < HabitatCandidateCalibration.MinSeparationM)
                .OrderBy(a => DistanceM(a, stem)).ThenBy(a => a.TreeId, StringComparer.Ordinal).Select(a => a.TreeId).ToArray();
            var kind = perRack.GetValueOrDefault(stem.AreaId) >= maxPerRack ? HabitatDecisionKind.RackFull
                : anchors.Any(a => DistanceM(a, stem) < HabitatCandidateCalibration.MinSeparationM) ? HabitatDecisionKind.TooClose
                : HabitatDecisionKind.Accepted;
            decisions.Add(new HabitatCandidateDecision(stem.TreeId, stem.AreaId, kind, members, near));
            if (kind != HabitatDecisionKind.Accepted) continue;
            anchors.Add(stem);
            perRack[stem.AreaId] = perRack.GetValueOrDefault(stem.AreaId) + 1;
        }
        return decisions.AsReadOnly();
    }

    /// <summary>True for the broadleaf species IDs (sessile oak, beech, downy birch, common alder).</summary>
    internal static bool IsBroadleafSpecies(string? speciesId) =>
        Phase2Species.BroadleafOrNull(speciesId) is not null || BirchAlderLive.IsBirchAlder(speciesId);

    private static double DistanceM(HabitatCandidateStem a, HabitatCandidateStem b)
    {
        double dx = a.XM - b.XM;
        double dz = a.ZM - b.ZM;
        return Math.Sqrt(dx * dx + dz * dz);
    }
}
