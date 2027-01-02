namespace SitkaP1.Core;

// MULTI-2D-ENGINE-FOUNDATION-V1 R4: "Prune All Eligible Crop Trees". A quote (pure) and ONE atomic queue command that adds
// Prune orders to the pending Work Plan; the existing Approve → Execute flow is what actually lifts crowns. No cost, hour or
// eligibility state is stored anywhere: the quote is recomputed from the committed root on every call.

/// <summary>One eligible Crop Tree and the scheduled lift the batch would order for it.</summary>
internal sealed record BatchPruneCandidate(string AreaId, string TreeId, float DbhCm, float HeightM, int LiftsBefore,
    float CrownBaseHeightM, float TargetCrownBaseHeightM, bool LandownerEligible);

/// <summary>One Crop Tree the batch leaves out, with the first failed rule as a stable code.</summary>
internal sealed record BatchPruneExclusion(string AreaId, string TreeId, string ReasonCode);

/// <summary>
/// The batch-prune quote of one committed root. Money is integer euro cents (ex VAT) and time is integer minutes, using the
/// locked Economy calibration: <see cref="EconomyDefaults.PruneMinutesPerReference"/> / <see cref="EconomyDefaults.PruneReferenceItems"/>
/// (60 min / 15 trees = 4 min per tree, ceiling per tree exactly as <see cref="EconomyQuoteCalculator"/>), and the contractor
/// rate (the session's Economy option, else <see cref="EconomyDefaults.ContractorHourlyRateCents"/> €45.00/h). Contractor
/// cost is rounded per tree with <see cref="EconomyDefaults.RoundRatio"/> (half away from zero) and then summed — the same
/// per-line rounding the Work Plan quote uses, so queuing the batch on an Economy session produces the same Prune labour cents.
/// Landowner minutes count only trees whose target lift is landowner-eligible (≤ 6.5 m), as the Work Plan quote would allow.
/// <see cref="BlockedCode"/> is the refusal the queue command would give now, or null when it would succeed.
/// </summary>
internal sealed record BatchPruneQuote(
    int EcologicalYear,
    int PlanStateRevision,
    IReadOnlyList<BatchPruneCandidate> Eligible,
    IReadOnlyList<BatchPruneExclusion> Excluded,
    int EligibleCount,
    int MinutesPerTree,
    int TotalPersonMinutes,
    long ContractorHourlyRateCents,
    long ContractorCostCentsPerTree,
    long ContractorCostCents,
    int LandownerEligibleCount,
    int LandownerMinutes,
    double LandownerHours,
    string? BlockedCode);

/// <summary>The R4 eligibility window. [GAMEPLAY CALIBRATION] fixed by the MULTI-2D-ENGINE-FOUNDATION-V1 directive.</summary>
internal static class BatchPruneRules
{
    /// <summary>Inclusive lower DBH bound, cm.</summary>
    internal const float MinDbhCm = 12f;
    /// <summary>Inclusive upper DBH bound, cm.</summary>
    internal const float MaxDbhCm = 22f;
    /// <summary>Inclusive minimum height, m.</summary>
    internal const float MinHeightM = 6.0f;

    /// <summary>4 minutes: ceil(1 × 60 / 15), the Work Plan quote's own per-tree Prune minutes.</summary>
    internal static int MinutesPerTree =>
        (int)EconomyDefaults.CeilRatio(1L, EconomyDefaults.PruneMinutesPerReference, EconomyDefaults.PruneReferenceItems);

    /// <summary>Contractor labour of one tree in cents: round(4 × rate / 60) half away from zero (€3.00 at €45.00/h).</summary>
    internal static long ContractorCentsPerTree(long hourlyRateCents) =>
        EconomyDefaults.RoundRatio(MinutesPerTree, hourlyRateCents, 60L);
}

internal sealed partial class MultiAreaContinuation
{
    /// <summary>
    /// R4 quote over the committed root (pure; one lock acquisition). Requires a Stage 4 session (pruning exists only there).
    /// A Crop Tree is eligible when, in this order: it is not a Habitat Tree; it is living; its derived timber quality is not
    /// ClassC (a forked, wolf or cavity stem is not pruned for timber); 12 ≤ DBH ≤ 22 cm; height ≥ 6.0 m;
    /// it has no order in the pending or approved Work Plan; a next lift is scheduled for it (not NaN, so its maximum lifts
    /// are not reached); its crown base is below that scheduled target; and the existing pruning guards for its species
    /// pass in the current year. Eligible and excluded trees are listed by area then ordinal tree ID.
    /// </summary>
    internal BatchPruneQuote QuoteBatchPrune()
    {
        lock (sync)
        {
            RequireStage4();
            return BatchPruneQuoteOf(root);
        }
    }

    /// <summary>
    /// R4 atomic queue: add a Prune order (the scheduled target) for EVERY eligible Crop Tree to the pending Work Plan in one
    /// publish with one PlanStateRevision increment per order, or refuse and change nothing. Refused with
    /// <c>WorkPlanAlreadyApproved</c> while an approved plan awaits execution and <c>BatchPruneNothingEligible</c> when no
    /// Crop Tree is eligible. Nothing is pruned here: the player still approves and executes the Work Plan.
    /// </summary>
    internal MultiAreaCommandResult QueueBatchPrune(MultiAreaFence fence)
    {
        lock (sync)
        {
            RequireFence(fence);
            var stage4 = RequireStage4();
            var quote = BatchPruneQuoteOf(root);
            if (quote.BlockedCode is string code)
                throw new P1Refusal(code, code == "WorkPlanAlreadyApproved"
                    ? "an approved plan is awaiting execution; cancel it before editing"
                    : "no retained Crop Tree is eligible for a scheduled pruning lift now");
            // Every order is checked again with the single-order guards before anything is published (all or nothing).
            var orders = new List<MultiAreaPruneOrder>(quote.Eligible.Count);
            foreach (var candidate in quote.Eligible)
            {
                int index = AreaIndex(candidate.AreaId);
                var tree = FindTree(index, candidate.TreeId)
                    ?? throw new P1Refusal("UnknownTreeId", "a batch tree is not in its area");
                RequirePrunable(tree, stage4.PruningOf(candidate.TreeId), candidate.TargetCrownBaseHeightM);
                orders.Add(new MultiAreaPruneOrder(candidate.AreaId, candidate.TreeId, candidate.TargetCrownBaseHeightM));
            }
            root = root with
            {
                Stage4 = stage4 with { PendingPrunes = Array.AsReadOnly(stage4.PendingPrunes.Concat(orders).ToArray()) },
                PlanStateRevision = checked(root.PlanStateRevision + orders.Count),
            };
            return WithView(null, null);
        }
    }

    // Caller holds sync. Pure over the root passed in.
    private BatchPruneQuote BatchPruneQuoteOf(MultiAreaRoot at)
    {
        var stage4 = at.Stage4 ?? MultiAreaStage4State.Empty;
        var planned = new HashSet<string>(StringComparer.Ordinal);
        foreach (var order in at.Pending) planned.Add(order.TreeId);
        foreach (var order in at.Approved?.Orders ?? Array.Empty<MultiAreaWorkOrder>()) planned.Add(order.TreeId);
        foreach (var order in stage4.PendingPrunes) planned.Add(order.TreeId);
        foreach (var order in stage4.ApprovedPrunes) planned.Add(order.TreeId);

        var marteloscope = MarteloscopeOf(at);
        var eligible = new List<BatchPruneCandidate>();
        var excluded = new List<BatchPruneExclusion>();
        for (int i = 0; i < at.Areas.Count; i++)
        {
            var area = at.Areas[i];
            foreach (var treeId in area.CropTreeIds.Order(StringComparer.Ordinal))
            {
                var tree = FindTreeIn(at, i, treeId);
                var pruning = stage4.PruningOf(treeId);
                float target = ScheduledLiftTargetM(at, treeId, pruning.Lifts);
                string? reason = BatchPruneRefusal(at, area.AreaId, tree, pruning, target, planned, marteloscope);
                if (reason is null)
                    eligible.Add(new BatchPruneCandidate(area.AreaId, treeId, tree!.DbhCm, tree.HeightM, pruning.Lifts,
                        pruning.CrownBaseHeightM, target, EconomyDefaults.IsLandownerEligible(EconomyOrderKind.Prune, target)));
                else
                    excluded.Add(new BatchPruneExclusion(area.AreaId, treeId, reason));
            }
        }
        long rate = at.Economy?.Options.ContractorHourlyRateCents ?? EconomyDefaults.ContractorHourlyRateCents;
        int minutesPerTree = BatchPruneRules.MinutesPerTree;
        long centsPerTree = BatchPruneRules.ContractorCentsPerTree(rate);
        int landownerEligible = eligible.Count(candidate => candidate.LandownerEligible);
        int landownerMinutes = checked(landownerEligible * minutesPerTree);
        string? blocked = at.Approved is not null ? "WorkPlanAlreadyApproved"
            : eligible.Count == 0 ? "BatchPruneNothingEligible" : null;
        return new BatchPruneQuote(at.EcologicalYear, at.PlanStateRevision, Array.AsReadOnly(eligible.ToArray()),
            Array.AsReadOnly(excluded.ToArray()), eligible.Count, minutesPerTree, checked(eligible.Count * minutesPerTree), rate,
            centsPerTree, checked(eligible.Count * centsPerTree), landownerEligible, landownerMinutes, landownerMinutes / 60.0,
            blocked);
    }

    // The first failed R4 rule as a stable code, or null when the Crop Tree is eligible.
    private static string? BatchPruneRefusal(MultiAreaRoot at, string areaId, AnnualTree? tree, TreePruningState pruning,
        float target, HashSet<string> planned, MarteloscopeStandAssessment marteloscope)
    {
        if (tree is null) return "UnknownTreeId";
        if (at.Records.IsHabitat(areaId, tree.TreeId)) return "HabitatTreePruneExcluded";
        if (!tree.IsLiving) return "PruneTreeNotLiving";
        if (marteloscope.Find(tree.TreeId)?.Quality == TimberQualityClass.ClassC) return "BatchPruneClassC";
        if (!(tree.DbhCm >= BatchPruneRules.MinDbhCm && tree.DbhCm <= BatchPruneRules.MaxDbhCm)) return "BatchPruneDbhOutOfRange";
        if (!(tree.HeightM >= BatchPruneRules.MinHeightM)) return "BatchPruneTooShort";
        if (planned.Contains(tree.TreeId)) return "WorkDuplicateTreeId";
        if (float.IsNaN(target)) return "PruneMaxLiftsReached";
        if (!(pruning.CrownBaseHeightM < target)) return "BatchPruneAtScheduledLift";
        try
        {
            RequirePrunable(at, tree, pruning, target);
        }
        catch (P1Refusal refusal)
        {
            return refusal.Code;
        }
        return null;
    }
}
