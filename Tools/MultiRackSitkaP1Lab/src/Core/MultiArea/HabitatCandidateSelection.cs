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
    internal static IReadOnlyList<string> Select(IReadOnlyList<HabitatCandidateStem> stems)
    {
        ArgumentNullException.ThrowIfNull(stems);
        var anchors = stems.Where(s => s.IsDesignatedHabitat).ToList();
        var perRack = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var designated in anchors)
            perRack[designated.AreaId] = perRack.GetValueOrDefault(designated.AreaId) + 1;

        var ordered = stems
            .Where(s => !s.IsDesignatedHabitat && !s.IsDesignatedCrop && !s.IsQueuedForFell && !s.IsReleaseRival &&
                HasStrongFeatures(s))
            .OrderByDescending(FeaturePoints).ThenBy(s => s.DbhRank).ThenBy(s => s.TreeId, StringComparer.Ordinal);
        var selected = new List<string>();
        foreach (var stem in ordered)
        {
            if (perRack.GetValueOrDefault(stem.AreaId) >= HabitatCandidateCalibration.MaxPerRack) continue;
            if (anchors.Any(a => DistanceM(a, stem) < HabitatCandidateCalibration.MinSeparationM)) continue;
            selected.Add(stem.TreeId);
            anchors.Add(stem);
            perRack[stem.AreaId] = perRack.GetValueOrDefault(stem.AreaId) + 1;
        }
        return Array.AsReadOnly(selected.Order(StringComparer.Ordinal).ToArray());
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
