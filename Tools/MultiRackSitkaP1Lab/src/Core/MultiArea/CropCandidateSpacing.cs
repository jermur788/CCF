namespace SitkaP1.Core;

// Read-only advice for living stems. Stage A caps pockets of strong base candidates. Stage B fills radial gaps
// and long runs along each rack. Both stages protect marks and prefer stronger local stems across rack boundaries.
// All thresholds are [GAMEPLAY CALIBRATION]. No simulation state, randomness or input ordering affects tie breaks.

/// <summary>The calibration of <see cref="CropCandidateSpacing"/>. Every value is a [GAMEPLAY CALIBRATION].</summary>
internal static class CropCandidateSpacingCalibration
{
    /// <summary>[GAMEPLAY CALIBRATION] Stop at 3.2 m inclusive to favour stronger neighbours without losing rack coverage.</summary>
    internal const double LocalRadiusM = 3.2;

    /// <summary>[GAMEPLAY CALIBRATION] At least 15% smaller in diameter than a clean, healthy neighbour.</summary>
    internal const double WeakerDbhRatio = 0.85;

    /// <summary>[GAMEPLAY CALIBRATION] Eight living, non-Fell stems in Z order on one rack need a choice.</summary>
    internal const int EmptyRunLength = 8;

    // [GAMEPLAY CALIBRATION] Prefer gap choices clear of larger stems.
    // Spacing deliberately counts all stems here, even defects the display guide ignores.
    internal const double GuideRadiusM = CropCandidateDisplay.RadiusM;
    internal const float GuideDbhFactor = CropCandidateDisplay.DbhFactor;

    /// <summary>[GAMEPLAY CALIBRATION] Prefer the central three or four positions of a run, then expand outwards.</summary>
    internal const double MiddleBandHalfWidth = 1.5;

    /// <summary>
    /// [GAMEPLAY CALIBRATION] Extra rack suggestions alone need 8 m from marks. Repeatedly refilling beside marks
    /// at 5.5 m drove the starter's unguarded two-competitor sweep above 25% basal area. Base and radial choices
    /// retain the 5.5 m hard floor.
    /// </summary>
    internal const double RackGapClearanceM = 8.0;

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
/// <param name="Quality">The stem's timber quality class.</param>
/// <param name="IsQueuedForFell">In the pending or approved Fell plan: never a candidate and never needs covering.</param>
/// <param name="IsHabitat">Marked as a Habitat Tree or on the Habitat candidate shortlist: excluded from both stages.</param>
/// <param name="RackId">The source area for the rack sequence. Synthetic single-rack inputs can omit it.</param>
internal sealed record CropCandidateStem(string TreeId, float XM, float ZM, float DbhCm, CrownVigor Vigor, bool IsBaseEligible,
    bool IsDesignated, TimberQualityClass Quality = TimberQualityClass.ClassA, bool IsQueuedForFell = false,
    bool IsHabitat = false, string RackId = "");

/// <summary>One capped pocket: its leader, the stems it kept (leader first, then score order) and the stems it dropped.</summary>
internal sealed record CropCandidatePocket(string LeaderId, IReadOnlyList<string> KeptIds, IReadOnlyList<string> DroppedIds);

/// <summary>Read-only diagnostic (Calibration Workbench): why Stage A dropped a pocket contender.</summary>
internal enum CropPocketDropReason
{
    /// <summary>It has a stronger, clean, vigorous neighbour within the local radius.</summary>
    StrongerNeighbour,
    /// <summary>The pocket had already kept its maximum number of stems.</summary>
    PocketFull,
    /// <summary>It is not closely matched to the leader (DBH ratio or crown vigour).</summary>
    NotCloseMatch,
}

/// <summary>Read-only diagnostic (Calibration Workbench): which Stage B step promoted a stem.</summary>
internal enum CropPromotionStage
{
    /// <summary>Radial step: the stem itself was uncovered and had no stronger neighbour.</summary>
    RadialCover,
    /// <summary>Radial step: an uncovered weaker stem's stronger neighbour was offered in its place.</summary>
    RadialStrongerNeighbour,
    /// <summary>Unsafe-stem step: an uncovered stem that cannot be offered itself got the best eligible stem within reach.</summary>
    UnsafeStemCover,
    /// <summary>Rack-gap step: picked to split a long unrepresented run along its rack.</summary>
    RackGap,
}

/// <summary>Read-only diagnostic: one Stage B promotion, the step that made it and the stem whose gap triggered it.</summary>
/// <param name="TriggerId">The uncovered stem (radial and unsafe steps) or null (rack-gap step).</param>
internal sealed record CropPromotion(string TreeId, CropPromotionStage Stage, string? TriggerId);

/// <summary>
/// Read-only diagnostic: one run the rack-gap step examined, as the IDs of its stems in rack order (Z, then ID), with the
/// stem it picked (null when the run was too short or held no choice). Recursive splits are listed after their parent.
/// </summary>
internal sealed record CropRackGapRun(string RackId, IReadOnlyList<string> StemIds, string? PickedId);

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

    /// <summary>Stems promoted by the coverage fallback, in the order they were promoted.</summary>
    internal IReadOnlyList<string> CoveragePromotedIds { get; init; } = Array.Empty<string>();

    /// <summary>
    /// Read-only diagnostic (Calibration Workbench): each available stem that has a stronger, clean, vigorous neighbour
    /// within the local radius, mapped to that neighbour's ID (the map <see cref="CropCandidateSpacing.Select"/> used).
    /// </summary>
    internal IReadOnlyDictionary<string, string> StrongerNeighbourIds { get; init; } =
        new Dictionary<string, string>(StringComparer.Ordinal);

    /// <summary>Read-only diagnostic (Calibration Workbench): why each dropped pocket contender was dropped.</summary>
    internal IReadOnlyDictionary<string, CropPocketDropReason> PocketDropReasons { get; init; } =
        new Dictionary<string, CropPocketDropReason>(StringComparer.Ordinal);

    /// <summary>Read-only diagnostic (Calibration Workbench): every Stage B promotion with its step, in promotion order.</summary>
    internal IReadOnlyList<CropPromotion> Promotions { get; init; } = Array.Empty<CropPromotion>();

    /// <summary>Read-only diagnostic (Calibration Workbench): every non-empty run the rack-gap step examined, in order.</summary>
    internal IReadOnlyList<CropRackGapRun> RackGapRuns { get; init; } = Array.Empty<CropRackGapRun>();

    /// <summary>Read-only diagnostic (Calibration Workbench): the stems the rack-gap step could pick (ordinal).</summary>
    internal IReadOnlyList<string> RackGapChoiceIds { get; init; } = Array.Empty<string>();

    /// <summary>
    /// Read-only diagnostic (Calibration Workbench): eligible Class A stems kept out of the rack-gap choices, each mapped to
    /// the designated Crop Trees within the rack-gap clearance (nearest first).
    /// </summary>
    internal IReadOnlyDictionary<string, IReadOnlyList<string>> RackGapClearanceBlockers { get; init; } =
        new Dictionary<string, IReadOnlyList<string>>(StringComparer.Ordinal);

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
    /// 1. Rank living stems by diameter and ID, then find stronger eligible neighbours across racks.
    /// 2. Protect designated Crop Trees, exclude Habitat and pending Fell choices and cap each pocket.
    /// 3. Fill radial gaps, preferring stronger neighbours. Designated trees always count as cover.
    /// 4. Split long unrepresented runs along each rack and return the selected IDs in ordinal order.
    /// <paramref name="tuning"/> is for the Calibration Workbench only: the live game passes none, and null (or
    /// <see cref="CandidateRuleTuning.Live"/>) uses the constants of <see cref="CropCandidateSpacingCalibration"/> unchanged.
    /// </summary>
    internal static CropCandidateSelection Select(IReadOnlyList<CropCandidateStem> stems, CandidateRuleTuning? tuning = null)
    {
        ArgumentNullException.ThrowIfNull(stems);
        var rules = tuning ?? CandidateRuleTuning.Live;
        // Score order makes the result independent of the caller's order: DBH descending, ties by ordinal tree ID.
        var ordered = stems.OrderByDescending(s => s.DbhCm).ThenBy(s => s.TreeId, StringComparer.Ordinal).ToArray();
        var designated = ordered.Where(s => s.IsDesignated).ToArray();

        // The global cut and pocket cap can hide the strongest neighbour. Compare against all available healthy
        // stems, including those just below the cut. Only IDs are looked up, never iterated in hash order.
        var available = ordered.Where(s => IsFallbackEligible(s) &&
            !designated.Any(d => WithinMarkedFloor(s.XM, s.ZM, d.XM, d.ZM))).ToArray();
        var stronger = StrongestNeighbours(available, rules.StrongerNeighbourRadiusM);

        // Stage A. Keep the highest-ranked leader and up to two close alternatives per pocket.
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
            if (stem.IsHabitat) continue;
            bool inZone = designated.Any(d => d.TreeId != stem.TreeId &&
                WithinMarkedFloor(stem.XM, stem.ZM, d.XM, d.ZM));
            if (inZone) excluded.Add(stem.TreeId);
            else pool.Add(stem);
        }

        var pockets = new List<CropCandidatePocket>();
        var dropReasons = new Dictionary<string, CropPocketDropReason>(StringComparer.Ordinal);
        var cover = new List<CropCandidateStem>(designated);
        var assigned = new bool[pool.Count];
        for (int leaderIndex = 0; leaderIndex < pool.Count; leaderIndex++)
        {
            if (assigned[leaderIndex]) continue;
            var leader = pool[leaderIndex];
            if (stronger.ContainsKey(leader.TreeId)) continue;
            assigned[leaderIndex] = true;
            var kept = new List<CropCandidateStem> { leader };
            var dropped = new List<string>();
            // Later pool stems are already in score order, so the first matched ones found are the best ones.
            for (int i = leaderIndex + 1; i < pool.Count; i++)
            {
                if (assigned[i] || DistanceM(pool[i], leader) > CropCandidateSpacingCalibration.PocketRadiusM) continue;
                assigned[i] = true;
                if (!stronger.ContainsKey(pool[i].TreeId) &&
                    kept.Count < CropCandidateSpacingCalibration.MaxContendersPerPocket && IsCloseMatch(pool[i], leader))
                    kept.Add(pool[i]);
                else
                {
                    dropped.Add(pool[i].TreeId);
                    dropReasons[pool[i].TreeId] = stronger.ContainsKey(pool[i].TreeId) ? CropPocketDropReason.StrongerNeighbour
                        : kept.Count >= CropCandidateSpacingCalibration.MaxContendersPerPocket ? CropPocketDropReason.PocketFull
                        : CropPocketDropReason.NotCloseMatch;
                }
            }
            pockets.Add(new CropCandidatePocket(leader.TreeId, kept.Select(s => s.TreeId).ToArray(), dropped.AsReadOnly()));
            final.AddRange(kept.Select(s => s.TreeId));
            cover.AddRange(kept);
        }

        // Stage B. Cover radial holes first. If the uncovered stem is weaker, offer its strongest neighbour
        // even when that neighbour already has cover. A marked tree's exclusion remains absolute.
        var promoted = new List<string>();
        var promotions = new List<CropPromotion>();
        void Promote(CropCandidateStem stem, CropPromotionStage stage, string? trigger)
        {
            promotions.Add(new CropPromotion(stem.TreeId, stage, trigger));
            promoted.Add(stem.TreeId);
            final.Add(stem.TreeId);
            cover.Add(stem);
        }

        var ranked = available.OrderBy(s => s, FallbackOrder).ToArray();
        foreach (var stem in ranked)
        {
            if (IsCovered(stem, cover, rules.CoverageRadiusM)) continue;
            var best = stronger.GetValueOrDefault(stem.TreeId, stem);
            if (!stronger.ContainsKey(best.TreeId))
                Promote(best, best.TreeId == stem.TreeId ? CropPromotionStage.RadialCover : CropPromotionStage.RadialStrongerNeighbour, stem.TreeId);
        }

        // An unsafe stem can still be uncovered even when every safe stem nearby has cover.
        var eligible = ranked.Where(s => !stronger.ContainsKey(s.TreeId)).ToArray();
        foreach (var stem in ordered)
        {
            if (stem.IsQueuedForFell || IsCovered(stem, cover, rules.CoverageRadiusM)) continue;
            var best = eligible.FirstOrDefault(e =>
                DistanceM(e, stem) <= rules.CoverageRadiusM &&
                !cover.Any(c => WithinMarkedFloor(e.XM, e.ZM, c.XM, c.ZM)));
            if (best is not null) Promote(best, CropPromotionStage.UnsafeStemCover, stem.TreeId);
        }

        var gap = FillRackGaps(ordered, designated, eligible, cover, stem => Promote(stem, CropPromotionStage.RackGap, null));

        return new CropCandidateSelection(
            Ordinal(ordered.Where(s => s.IsBaseEligible).Select(s => s.TreeId)),
            Ordinal(excluded),
            pockets.AsReadOnly(),
            Ordinal(final))
        {
            FellQueuedIds = Ordinal(queued),
            CoveragePromotedIds = promoted.AsReadOnly(),
            StrongerNeighbourIds = stronger.ToDictionary(pair => pair.Key, pair => pair.Value.TreeId, StringComparer.Ordinal),
            PocketDropReasons = dropReasons,
            Promotions = promotions.AsReadOnly(),
            RackGapRuns = gap.Runs,
            RackGapChoiceIds = gap.Choices,
            RackGapClearanceBlockers = gap.Blockers,
        };
    }

    private static Dictionary<string, CropCandidateStem> StrongestNeighbours(CropCandidateStem[] available, double localRadiusM)
    {
        // Both arrays are in descending DBH and ordinal ID order. The first qualifying neighbour wins.
        var healthy = available.Where(s => s.Quality == TimberQualityClass.ClassA &&
            s.Vigor is CrownVigor.Dominant or CrownVigor.CoDominant).ToArray();
        var stronger = new Dictionary<string, CropCandidateStem>(StringComparer.Ordinal);
        foreach (var stem in available)
        {
            foreach (var neighbour in healthy)
            {
                if (stem.DbhCm > CropCandidateSpacingCalibration.WeakerDbhRatio * neighbour.DbhCm) break;
                if (DistanceM(stem, neighbour) > localRadiusM) continue;
                stronger.Add(stem.TreeId, neighbour);
                break;
            }
        }
        return stronger;
    }

    // Returns read-only diagnostics only (the runs examined, the choices and the clearance blockers); the promotions
    // themselves go through promote, exactly as before.
    private static (IReadOnlyList<CropRackGapRun> Runs, IReadOnlyList<string> Choices,
        IReadOnlyDictionary<string, IReadOnlyList<string>> Blockers) FillRackGaps(CropCandidateStem[] ordered,
        CropCandidateStem[] designated, CropCandidateStem[] eligible, List<CropCandidateStem> cover,
        Action<CropCandidateStem> promote)
    {
        // A disc can reach across a rack boundary and still leave a long run empty in navigation order.
        // Split each empty run at the best available straight stem near its middle, then check both remaining runs.
        var represented = cover.Select(s => s.TreeId).ToHashSet(StringComparer.Ordinal);
        var choices = eligible.Where(s => s.Quality == TimberQualityClass.ClassA &&
            !designated.Any(d => DistanceM(s, d) <= CropCandidateSpacingCalibration.RackGapClearanceM))
            .Select(s => s.TreeId).ToHashSet(StringComparer.Ordinal);
        var runs = new List<CropRackGapRun>();
        var blockers = new Dictionary<string, IReadOnlyList<string>>(StringComparer.Ordinal);
        foreach (var stem in eligible.Where(s => s.Quality == TimberQualityClass.ClassA && !choices.Contains(s.TreeId)))
            blockers[stem.TreeId] = designated.Where(d => DistanceM(stem, d) <= CropCandidateSpacingCalibration.RackGapClearanceM)
                .OrderBy(d => DistanceM(stem, d)).ThenBy(d => d.TreeId, StringComparer.Ordinal).Select(d => d.TreeId).ToArray();
        bool HiddenByGuide(CropCandidateStem stem) => ordered.Any(n =>
            n.DbhCm >= CropCandidateSpacingCalibration.GuideDbhFactor * stem.DbhCm &&
            DistanceM(n, stem) <= CropCandidateSpacingCalibration.GuideRadiusM);

        foreach (var rack in ordered.Where(s => !s.IsQueuedForFell).GroupBy(s => s.RackId, StringComparer.Ordinal)
            .OrderBy(g => g.Key, StringComparer.Ordinal))
        {
            var line = rack.OrderBy(s => s.ZM).ThenBy(s => s.TreeId, StringComparer.Ordinal).ToArray();
            int start = 0;
            for (int i = 0; i <= line.Length; i++)
            {
                if (i < line.Length && !represented.Contains(line[i].TreeId)) continue;
                FillRun(start, i);
                start = i + 1;
            }

            void FillRun(int first, int end)
            {
                var runIds = line.Skip(first).Take(end - first).Select(s => s.TreeId).ToArray();
                if (end - first < CropCandidateSpacingCalibration.EmptyRunLength)
                {
                    if (runIds.Length > 0) runs.Add(new CropRackGapRun(rack.Key, runIds, null));
                    return;
                }
                double middle = (first + end - 1) / 2.0;
                int pick = Enumerable.Range(first, end - first).Where(i => choices.Contains(line[i].TreeId))
                    .OrderBy(i => HiddenByGuide(line[i]))
                    .ThenBy(i => Math.Max(0, Math.Abs(i - middle) - CropCandidateSpacingCalibration.MiddleBandHalfWidth))
                    .ThenBy(i => line[i], FallbackOrder).FirstOrDefault(-1);
                runs.Add(new CropRackGapRun(rack.Key, runIds, pick < 0 ? null : line[pick].TreeId));
                if (pick < 0) return;
                promote(line[pick]);
                FillRun(first, pick);
                FillRun(pick + 1, end);
            }
        }
        return (runs.AsReadOnly(), Ordinal(choices), blockers);
    }

    /// <summary>
    /// The coverage-fallback safety minimums: a living stem (the input holds living stems only) that is not designated, not
    /// queued for felling, not a Habitat Tree or Habitat candidate, not ClassC and not Suppressed. A Suppressed crown barely
    /// responds to release, and a ClassC stem belongs on the Habitat shortlist, so neither is offered even in a poor patch.
    /// </summary>
    internal static bool IsFallbackEligible(CropCandidateStem stem) =>
        !stem.IsDesignated && !stem.IsQueuedForFell && !stem.IsHabitat &&
        stem.Quality != TimberQualityClass.ClassC && stem.Vigor != CrownVigor.Suppressed;

    /// <summary>
    /// True when a designated stem or candidate in <paramref name="cover"/> is within the coverage radius (inclusive). The
    /// radius defaults to the live constant; only the Calibration Workbench passes another (its What-If value).
    /// </summary>
    internal static bool IsCovered(CropCandidateStem stem, IEnumerable<CropCandidateStem> cover,
        double radiusM = CropCandidateSpacingCalibration.CoverageRadiusM) =>
        cover.Any(c => DistanceM(stem, c) <= radiusM);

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
