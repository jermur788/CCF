namespace SitkaP1.Core;

// Crop Tree candidate spacing (R3 refinement): turns the base-eligible stems (top-20 % DBH, Dominant/CoDominant, ClassA) into
// the decluttered candidate set the player sees. Two rules, both of which can only REMOVE a flag, never add one:
//   1. Spacing-zone clearing: a stem inside the zone of an already-designated (marked) Crop Tree is not offered again.
//   2. Pocket capping: a tight bunch of candidates keeps only its leader and up to two closely matched contenders.
// These are decision-support declutter rules for the map and candidate list. They are [GAMEPLAY CALIBRATION], not measured
// silvicultural or timber-grading rules, and nothing here touches growth, mortality, saves or any other simulation state.
// Pure: positions, DBH, vigor and IDs in; candidate IDs out. No RNG, clock, I/O, area order or hash order; ties by ordinal ID.

/// <summary>The calibration of <see cref="CropCandidateSpacing"/>. Every value is a [GAMEPLAY CALIBRATION].</summary>
internal static class CropCandidateSpacingCalibration
{
    /// <summary>[GAMEPLAY CALIBRATION] Candidates within 5 m (inclusive) of a pocket leader count as one bunched pocket.</summary>
    internal const double PocketRadiusM = 5.0;

    /// <summary>[GAMEPLAY CALIBRATION] A pocket keeps at most its leader plus two closely matched contenders.</summary>
    internal const int MaxContendersPerPocket = 3;

    /// <summary>[GAMEPLAY CALIBRATION] "Closely matched": DBH at least 90 % of the leader's (inclusive) and vigor no worse.</summary>
    internal const double CloseMatchMinDbhRatio = 0.90;

    /// <summary>
    /// [GAMEPLAY CALIBRATION] No new candidate within 8 m (inclusive) of a designated Crop Tree: a declutter radius chosen to sit
    /// just inside a 10–12 m mature Crop Tree spacing target, so the player is not offered stems that would crowd a chosen one.
    /// </summary>
    internal const double MarkedCropExclusionRadiusM = 8.0;
}

/// <summary>One living assessed stem as the spacing rules see it.</summary>
/// <param name="IsBaseEligible">Meets the unchanged base rule (DBH cut, Dominant/CoDominant, ClassA).</param>
/// <param name="IsDesignated">Already marked as a Crop Tree in its area.</param>
internal sealed record CropCandidateStem(string TreeId, float XM, float ZM, float DbhCm, CrownVigor Vigor, bool IsBaseEligible,
    bool IsDesignated);

/// <summary>One capped pocket: its leader, the stems it kept (leader first, then score order) and the stems it dropped.</summary>
internal sealed record CropCandidatePocket(string LeaderId, IReadOnlyList<string> KeptIds, IReadOnlyList<string> DroppedIds);

/// <summary>
/// The result of <see cref="CropCandidateSpacing.Select"/> (diagnostics for tests and hand-offs; never saved).
/// <see cref="CandidateIds"/> is the final candidate set, ordinal.
/// </summary>
internal sealed record CropCandidateSelection(
    IReadOnlyList<string> BaseEligibleIds,
    IReadOnlyList<string> ZoneExcludedIds,
    IReadOnlyList<CropCandidatePocket> Pockets,
    IReadOnlyList<string> CandidateIds)
{
    private HashSet<string>? candidateSet;

    /// <summary>True when <paramref name="treeId"/> is a final crop candidate.</summary>
    internal bool IsCandidate(string treeId)
    {
        candidateSet ??= CandidateIds.ToHashSet(StringComparer.Ordinal);
        return candidateSet.Contains(treeId);
    }
}

/// <summary>The crop-candidate spacing rules (see the file header). Pure and order-independent.</summary>
internal static class CropCandidateSpacing
{
    /// <summary>
    /// Final crop candidates = base eligibility → designated-zone exclusion → pocket capping.
    /// <list type="bullet">
    /// <item>A designated Crop Tree keeps its own base flag and takes no part in the other two steps.</item>
    /// <item>Zone exclusion: a base-eligible, undesignated stem within <see cref="CropCandidateSpacingCalibration.MarkedCropExclusionRadiusM"/>
    /// (horizontal, inclusive) of any other designated stem in <paramref name="stems"/> (any area) is not a candidate.</item>
    /// <item>Pocket capping over the remaining pool, in score order (DBH descending, then ordinal ID): the first unassigned stem
    /// leads a pocket of every unassigned pool stem within <see cref="CropCandidateSpacingCalibration.PocketRadiusM"/> of it
    /// (inclusive). The leader is kept, then the first <c>MaxContendersPerPocket − 1</c> other members (score order) whose DBH is
    /// ≥ <see cref="CropCandidateSpacingCalibration.CloseMatchMinDbhRatio"/> × the leader's and whose vigor is the same or
    /// better. Every member is then assigned; the rest lose the flag.</item>
    /// </list>
    /// <paramref name="stems"/> must be the living stems only (a designated ID that is not living is simply absent).
    /// </summary>
    internal static CropCandidateSelection Select(IReadOnlyList<CropCandidateStem> stems)
    {
        ArgumentNullException.ThrowIfNull(stems);
        // Score order makes the result independent of the caller's order: DBH descending, ties by ordinal tree ID.
        var ordered = stems.OrderByDescending(s => s.DbhCm).ThenBy(s => s.TreeId, StringComparer.Ordinal).ToArray();
        var designated = ordered.Where(s => s.IsDesignated).ToArray();

        var final = new List<string>();
        var excluded = new List<string>();
        var pool = new List<CropCandidateStem>();
        foreach (var stem in ordered)
        {
            if (!stem.IsBaseEligible) continue;
            if (stem.IsDesignated)
            {
                final.Add(stem.TreeId);
                continue;
            }
            bool inZone = designated.Any(d => d.TreeId != stem.TreeId &&
                DistanceM(stem, d) <= CropCandidateSpacingCalibration.MarkedCropExclusionRadiusM);
            if (inZone) excluded.Add(stem.TreeId);
            else pool.Add(stem);
        }

        var pockets = new List<CropCandidatePocket>();
        var assigned = new bool[pool.Count];
        for (int leaderIndex = 0; leaderIndex < pool.Count; leaderIndex++)
        {
            if (assigned[leaderIndex]) continue;
            var leader = pool[leaderIndex];
            assigned[leaderIndex] = true;
            var kept = new List<string> { leader.TreeId };
            var dropped = new List<string>();
            // Later pool stems are already in score order, so the first matched ones found are the best ones.
            for (int i = leaderIndex + 1; i < pool.Count; i++)
            {
                if (assigned[i] || DistanceM(pool[i], leader) > CropCandidateSpacingCalibration.PocketRadiusM) continue;
                assigned[i] = true;
                if (kept.Count < CropCandidateSpacingCalibration.MaxContendersPerPocket && IsCloseMatch(pool[i], leader))
                    kept.Add(pool[i].TreeId);
                else
                    dropped.Add(pool[i].TreeId);
            }
            pockets.Add(new CropCandidatePocket(leader.TreeId, kept.AsReadOnly(), dropped.AsReadOnly()));
            final.AddRange(kept);
        }

        return new CropCandidateSelection(
            Ordinal(ordered.Where(s => s.IsBaseEligible).Select(s => s.TreeId)),
            Ordinal(excluded),
            pockets.AsReadOnly(),
            Ordinal(final));
    }

    /// <summary>Horizontal distance in metres between two stems (X east, Z north; one shared woodland frame).</summary>
    internal static double DistanceM(CropCandidateStem a, CropCandidateStem b)
    {
        double dx = (double)a.XM - b.XM;
        double dz = (double)a.ZM - b.ZM;
        return Math.Sqrt(dx * dx + dz * dz);
    }

    /// <summary>
    /// A contender is closely matched to the leader when its DBH is at least the ratio × the leader's (inclusive) and its
    /// crown vigor is the same or better (Dominant is better than CoDominant; a lower enum value is better).
    /// </summary>
    internal static bool IsCloseMatch(CropCandidateStem contender, CropCandidateStem leader) =>
        contender.DbhCm >= CropCandidateSpacingCalibration.CloseMatchMinDbhRatio * leader.DbhCm &&
        contender.Vigor <= leader.Vigor;

    private static IReadOnlyList<string> Ordinal(IEnumerable<string> ids) =>
        Array.AsReadOnly(ids.Order(StringComparer.Ordinal).ToArray());
}
