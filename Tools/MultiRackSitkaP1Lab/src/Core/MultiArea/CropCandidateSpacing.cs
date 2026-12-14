namespace SitkaP1.Core;

// Crop Tree candidate spacing (R3 refinement): turns the base-eligible stems (top-20 % DBH, Dominant/CoDominant, ClassA) into
// the candidate set the player sees. Four steps, in this order:
//   1. Queued-for-felling stems are never offered (a tree already in the Fell plan cannot also be a Crop Tree).
//   2. Hard spacing floor: a stem inside the small floor radius of an already-designated (marked) Crop Tree is not offered.
//   3. Pocket capping: a tight bunch of candidates keeps only its leader and up to two closely matched contenders.
//   4. Coverage fallback: any living stem still left with no designated Crop Tree or candidate within the coverage radius
//      promotes the best available stem near it ("best of a bad bunch"), so no patch of the stand is left without a choice.
//      Pass 1 promotes uncovered eligible stems, best first; pass 2 closes any gap left beside an already-covered stem.
// Steps 1–3 can only REMOVE a base flag; step 4 is the only one that ADDS a flag, and only to a stem that passes the
// fallback safety minimums (see CropCandidateSpacing.IsFallbackEligible).
// These are decision-support rules for the map and candidate list. They are [GAMEPLAY CALIBRATION], not measured
// silvicultural or timber-grading rules, and nothing here touches growth, mortality, saves or any other simulation state.
// Pure: positions, DBH, vigor, quality, marks and IDs in; candidate IDs out. No RNG, clock, I/O, area order or hash order;
// ties by ordinal ID.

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
    /// [GAMEPLAY CALIBRATION] Hard spacing floor: no other candidate within 5.5 m (inclusive) of a designated Crop Tree. This
    /// sits near the lower end of a 5–7 m young Crop Tree framework spacing, so marking one tree only hides stems that would
    /// share its crown space; good neighbours a little further away stay on offer. (It was 8 m, which hid a 16 m wide
    /// neighbourhood.) 5.5 m rather than 5 m keeps a full first-thinning sweep on the Scenario 1 starter near the 20 % basal-area
    /// guardrail instead of well past it.
    /// </summary>
    internal const double MarkedCropExclusionRadiusM = 5.5;

    /// <summary>
    /// [GAMEPLAY CALIBRATION] Coverage radius: every living stem that is not queued for felling should have a designated Crop
    /// Tree or a candidate within 7 m (inclusive), the upper end of the 5–7 m framework spacing. Where it has none, the coverage
    /// fallback promotes the best eligible stem of that patch.
    /// </summary>
    internal const double CoverageRadiusM = 7.0;
}

/// <summary>One living assessed stem as the spacing rules see it.</summary>
/// <param name="IsBaseEligible">Meets the unchanged base rule (DBH cut, Dominant/CoDominant, ClassA).</param>
/// <param name="IsDesignated">Already marked as a Crop Tree in its area.</param>
/// <param name="Quality">The stem's timber quality class (used only to rank coverage-fallback stems).</param>
/// <param name="IsQueuedForFell">In the pending or approved Fell plan: never a candidate and never needs covering.</param>
/// <param name="IsHabitat">Marked as a Habitat Tree or on the Habitat candidate shortlist: never promoted by the fallback.</param>
internal sealed record CropCandidateStem(string TreeId, float XM, float ZM, float DbhCm, CrownVigor Vigor, bool IsBaseEligible,
    bool IsDesignated, TimberQualityClass Quality = TimberQualityClass.ClassA, bool IsQueuedForFell = false,
    bool IsHabitat = false);

/// <summary>One capped pocket: its leader, the stems it kept (leader first, then score order) and the stems it dropped.</summary>
internal sealed record CropCandidatePocket(string LeaderId, IReadOnlyList<string> KeptIds, IReadOnlyList<string> DroppedIds);

/// <summary>
/// The result of <see cref="CropCandidateSpacing.Select"/> (diagnostics for tests and hand-offs; never saved).
/// <see cref="CandidateIds"/> is the final candidate set, ordinal. <see cref="FellQueuedIds"/> are base-eligible stems dropped
/// because they are queued for felling; <see cref="CoveragePromotedIds"/> are the stems the coverage fallback added.
/// </summary>
internal sealed record CropCandidateSelection(
    IReadOnlyList<string> BaseEligibleIds,
    IReadOnlyList<string> ZoneExcludedIds,
    IReadOnlyList<CropCandidatePocket> Pockets,
    IReadOnlyList<string> CandidateIds)
{
    private HashSet<string>? candidateSet;

    /// <summary>Base-eligible stems that are not candidates because they are queued for felling (ordinal).</summary>
    internal IReadOnlyList<string> FellQueuedIds { get; init; } = Array.Empty<string>();

    /// <summary>Stems promoted by the coverage fallback, in the order they were promoted (pass 1, then pass 2).</summary>
    internal IReadOnlyList<string> CoveragePromotedIds { get; init; } = Array.Empty<string>();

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
    /// Final crop candidates = base eligibility → fell-queue and hard-floor exclusion → pocket capping → coverage fallback.
    /// <list type="bullet">
    /// <item>A designated Crop Tree keeps its own base flag and takes no part in exclusion or pockets. It always counts as
    /// cover, base-eligible or not.</item>
    /// <item>A base-eligible stem queued for felling is not a candidate.</item>
    /// <item>Hard floor: a base-eligible, undesignated stem within <see cref="CropCandidateSpacingCalibration.MarkedCropExclusionRadiusM"/>
    /// (horizontal, inclusive) of any other designated stem in <paramref name="stems"/> (any area) is not a candidate.</item>
    /// <item>Pocket capping over the remaining pool, in score order (DBH descending, then ordinal ID): the first unassigned stem
    /// leads a pocket of every unassigned pool stem within <see cref="CropCandidateSpacingCalibration.PocketRadiusM"/> of it
    /// (inclusive). The leader is kept, then the first <c>MaxContendersPerPocket − 1</c> other members (score order) whose DBH is
    /// ≥ <see cref="CropCandidateSpacingCalibration.CloseMatchMinDbhRatio"/> × the leader's and whose vigor is the same or
    /// better. Every member is then assigned; the rest lose the flag.</item>
    /// <item>Coverage fallback, pass 1: the fallback-eligible stems (<see cref="IsFallbackEligible"/>) are taken in fallback
    /// order (quality class, then vigor, then DBH descending, then ordinal ID). Each one with no designated stem or candidate
    /// within <see cref="CropCandidateSpacingCalibration.CoverageRadiusM"/> (inclusive) is promoted, and then covers its own
    /// neighbourhood. So the best stem of every uncovered patch is offered.</item>
    /// <item>Coverage fallback, pass 2: each stem (score order, not queued) still uncovered promotes the first stem in fallback
    /// order that is within the coverage radius of it and more than
    /// <see cref="CropCandidateSpacingCalibration.MarkedCropExclusionRadiusM"/> from every designated stem and candidate. A stem
    /// whose whole neighbourhood fails the safety minimums stays uncovered.</item>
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
        var queued = new List<string>();
        var pool = new List<CropCandidateStem>();
        foreach (var stem in ordered)
        {
            if (!stem.IsBaseEligible) continue;
            if (stem.IsDesignated)
            {
                final.Add(stem.TreeId);
                continue;
            }
            if (stem.IsQueuedForFell)
            {
                queued.Add(stem.TreeId);
                continue;
            }
            bool inZone = designated.Any(d => d.TreeId != stem.TreeId &&
                WithinMarkedFloor(stem.XM, stem.ZM, d.XM, d.ZM));
            if (inZone) excluded.Add(stem.TreeId);
            else pool.Add(stem);
        }

        var pockets = new List<CropCandidatePocket>();
        var cover = new List<CropCandidateStem>(designated);
        var assigned = new bool[pool.Count];
        for (int leaderIndex = 0; leaderIndex < pool.Count; leaderIndex++)
        {
            if (assigned[leaderIndex]) continue;
            var leader = pool[leaderIndex];
            assigned[leaderIndex] = true;
            var kept = new List<CropCandidateStem> { leader };
            var dropped = new List<string>();
            // Later pool stems are already in score order, so the first matched ones found are the best ones.
            for (int i = leaderIndex + 1; i < pool.Count; i++)
            {
                if (assigned[i] || DistanceM(pool[i], leader) > CropCandidateSpacingCalibration.PocketRadiusM) continue;
                assigned[i] = true;
                if (kept.Count < CropCandidateSpacingCalibration.MaxContendersPerPocket && IsCloseMatch(pool[i], leader))
                    kept.Add(pool[i]);
                else
                    dropped.Add(pool[i].TreeId);
            }
            pockets.Add(new CropCandidatePocket(leader.TreeId, kept.Select(s => s.TreeId).ToArray(), dropped.AsReadOnly()));
            final.AddRange(kept.Select(s => s.TreeId));
            cover.AddRange(kept);
        }

        // Coverage fallback, pass 1: best eligible stem first, so each uncovered patch is claimed by the best stem it has.
        var eligible = ordered.Where(IsFallbackEligible).OrderBy(s => s, FallbackOrder).ToArray();
        var promoted = new List<string>();
        foreach (var stem in eligible)
        {
            if (IsCovered(stem, cover)) continue;
            promoted.Add(stem.TreeId);
            final.Add(stem.TreeId);
            cover.Add(stem);
        }

        // Pass 2: a stem can still be uncovered when every eligible stem near it was itself already covered. Promote the best
        // eligible stem within the coverage radius of it that keeps the hard floor from every Crop Tree and candidate.
        foreach (var stem in ordered)
        {
            if (stem.IsQueuedForFell || IsCovered(stem, cover)) continue;
            var best = eligible.FirstOrDefault(e =>
                DistanceM(e, stem) <= CropCandidateSpacingCalibration.CoverageRadiusM &&
                !cover.Any(c => WithinMarkedFloor(e.XM, e.ZM, c.XM, c.ZM)));
            if (best is null) continue;
            promoted.Add(best.TreeId);
            final.Add(best.TreeId);
            cover.Add(best);
        }

        return new CropCandidateSelection(
            Ordinal(ordered.Where(s => s.IsBaseEligible).Select(s => s.TreeId)),
            Ordinal(excluded),
            pockets.AsReadOnly(),
            Ordinal(final))
        {
            FellQueuedIds = Ordinal(queued),
            CoveragePromotedIds = promoted.AsReadOnly(),
        };
    }

    /// <summary>
    /// The coverage-fallback safety minimums: a living stem (the input holds living stems only) that is not designated, not
    /// queued for felling, not a Habitat Tree or Habitat candidate, not ClassC and not Suppressed. A Suppressed crown barely
    /// responds to release, and a ClassC stem belongs on the Habitat shortlist, so neither is offered even in a poor patch.
    /// </summary>
    internal static bool IsFallbackEligible(CropCandidateStem stem) =>
        !stem.IsDesignated && !stem.IsQueuedForFell && !stem.IsHabitat &&
        stem.Quality != TimberQualityClass.ClassC && stem.Vigor != CrownVigor.Suppressed;

    /// <summary>True when a designated stem or candidate in <paramref name="cover"/> is within the coverage radius (inclusive).</summary>
    internal static bool IsCovered(CropCandidateStem stem, IEnumerable<CropCandidateStem> cover) =>
        cover.Any(c => DistanceM(stem, c) <= CropCandidateSpacingCalibration.CoverageRadiusM);

    /// <summary>"Best of a bad bunch" order: better quality class, then better vigor, then larger DBH, then ordinal tree ID.</summary>
    internal static readonly IComparer<CropCandidateStem> FallbackOrder = Comparer<CropCandidateStem>.Create((a, b) =>
    {
        int byQuality = a.Quality.CompareTo(b.Quality);
        if (byQuality != 0) return byQuality;
        int byVigor = a.Vigor.CompareTo(b.Vigor);
        if (byVigor != 0) return byVigor;
        int byDbh = b.DbhCm.CompareTo(a.DbhCm);
        return byDbh != 0 ? byDbh : string.CompareOrdinal(a.TreeId, b.TreeId);
    });

    /// <summary>Horizontal distance in metres between two stems (X east, Z north; one shared woodland frame).</summary>
    internal static double DistanceM(CropCandidateStem a, CropCandidateStem b) =>
        DistanceM(a.XM, a.ZM, b.XM, b.ZM);

    internal static bool WithinMarkedFloor(double x, double z, double markedX, double markedZ) =>
        DistanceM(x, z, markedX, markedZ) <= CropCandidateSpacingCalibration.MarkedCropExclusionRadiusM;

    private static double DistanceM(double x, double z, double otherX, double otherZ)
    {
        double dx = x - otherX;
        double dz = z - otherZ;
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
