using SitkaP1.Core.Corridors;

namespace SitkaP1.Core;

/// <summary>
/// One tree the player asks to put back into the extraction rack staged in the draft Work Plan. <see cref="RemoveCropMark"/>
/// is the undo of "Remove Fell Mark &amp; Set as Crop Tree": the Crop mark set in its place comes off in the same change.
/// A null <see cref="Disposition"/> gives back the destination the order had when it was taken out (session memory, see
/// <c>WorkingMixedForestRackOrderChoke.cs</c>), or Sell &amp; Extract when that is not known.
/// </summary>
internal sealed record RackOrderReturn(string AreaId, string TreeId, FellingDisposition? Disposition, bool RemoveCropMark);

/// <summary>
/// Scenario 2 seam: put extraction rack orders back into the plan they came from. The ordinary Work Plan calls cannot do it,
/// because <c>AddPending</c> reserves the rack reason (<c>RackReasonReserved</c>) and <c>CancelApproved</c> discards the
/// approved orders. That guard stays as it is. These two commands are the only other way an order can carry the reason, and
/// each is one atomic change under the session lock and the fence: every check runs first, then one root assignment.
/// A refusal changes nothing.
/// </summary>
internal sealed partial class MultiAreaContinuation
{
    /// <summary>
    /// Edit plan for an approved plan that holds extraction rack orders: the exact inverse of <see cref="Approve"/>. Every
    /// approved order (Fell, Prune, ClearUndergrowth, planting, salvage) goes back to pending as the same order, with the
    /// disposition and executor the approval froze, and the approved quote is withdrawn. Nothing is felled or re-priced.
    /// PlanStateRevision moves by one for the withdrawal plus one per returned order, exactly as a cancel followed by the
    /// re-adds would, so the save validator's lower bound still holds.
    /// </summary>
    internal MultiAreaCommandResult ReturnApprovedRackPlanToDraft(MultiAreaFence fence)
    {
        lock (sync)
        {
            RequireFence(fence);
            var econ = RequireEconomy();
            var plan = root.Approved ?? throw new P1Refusal("WorkPlanNotApproved", "there is no approved plan to return to draft");
            var quote = econ.ApprovedQuote;
            if (quote is null || !string.Equals(quote.PlanId, plan.PlanId, StringComparison.Ordinal))
                throw new P1Refusal("RackPlanReturnUnavailable", "the approved quote that holds each order's choices is missing; nothing was changed");
            if (!plan.Orders.Any(IsRackOrder))
                throw new P1Refusal("RackPlanReturnNoRack", "this approved plan holds no extraction rack orders; nothing was changed");
            if (plan.Source != Token(root))
                throw new P1Refusal("WorkPlanStaleSource", "the source, year or a revision moved since approval; nothing was changed");
            var stage4 = root.Stage4;
            var stage5 = root.Stage5;
            var phase2 = root.Phase2;
            var natural = root.JayWindstorms;
            // Approve empties every pending list; anything pending now would be merged into, so refuse instead.
            if (root.Pending.Count > 0 || (stage4?.PendingPrunes.Count ?? 0) > 0 || (stage5?.PendingClears.Count ?? 0) > 0 ||
                (phase2?.PendingOrders.Count ?? 0) > 0 || (natural?.PendingSalvage.Count ?? 0) > 0)
                throw new P1Refusal("RackPlanReturnDraftNotEmpty", "the draft Work Plan is not empty; nothing was changed");
            if (plan.SalvageOrders.Count > 0 && natural is null)
                throw new P1Refusal("RackPlanReturnUnavailable", "the approved salvage cannot be returned in this woodland; nothing was changed");

            // The same per-order rules as AddPending (apart from the reserved reason), against the current woodland.
            var seen = new HashSet<string>(StringComparer.Ordinal);
            foreach (var order in plan.Orders)
            {
                int index = AreaIndex(order.AreaId);
                if (order.Action != WorkAction.Fell || string.IsNullOrWhiteSpace(order.Reason))
                    throw new P1Refusal("WorkReasonRequired", "every order needs Fell and its recorded reason; nothing was changed");
                if (!seen.Add(order.TreeId))
                    throw new P1Refusal("WorkDuplicateTreeId", "the approved plan names one tree twice; nothing was changed");
                RequireLivingInArea(index, order.TreeId, unknownCode: "UnknownTreeId", deadCode: "WorkTreeNotLive",
                    "only a living exact tree ID of this area can return to the plan");
                if (root.Areas[index].CropTreeIds.Contains(order.TreeId, StringComparer.Ordinal))
                    throw new P1Refusal("CropTreeRetained", "a retained Crop Tree cannot return to the Fell Plan; nothing was changed");
                if (root.Records.IsHabitat(order.AreaId, order.TreeId))
                    throw new P1Refusal("HabitatTreeRetained", "a retained Habitat Tree cannot return to the Fell Plan; nothing was changed");
            }
            // Every rack order must still be one the rack assessment staged: a well-formed reason, no more trees than it
            // names, and each tree inside that strip.
            foreach (var group in plan.Orders.Where(IsRackOrder).GroupBy(o => o.Reason, StringComparer.Ordinal))
            {
                if (!TryParseRackReason(group.Key, out double x, out int expected) || group.Count() > expected ||
                    group.Any(o => !InsideRackStrip(x, FindTree(AreaIndex(o.AreaId), o.TreeId)!)))
                    throw new P1Refusal("RackOrderNotFromRack", "an order names a tree outside its extraction rack; nothing was changed");
            }

            var dispositions = new Dictionary<EconomyOrderKey, FellingDispositionChoice>();
            foreach (var order in plan.Orders)
            {
                var key = EconomyOrderKey.ForFell(order.AreaId, order.TreeId);
                var disposition = FellingDispositionRules.Of(quote.FrozenFellDispositions, key);
                if (disposition == FellingDisposition.SellAndExtract) continue;
                if (disposition == FellingDisposition.LeaveAsDeadwood && stage4 is null)
                    throw new P1Refusal("EconomyDeadwoodRequiresStage4", "this session has no Stage 4 deadwood tracking; nothing was changed");
                dispositions[key] = new FellingDispositionChoice(order, disposition);
            }

            int returned = plan.Orders.Count + (stage4?.ApprovedPrunes.Count ?? 0) + (stage5?.ApprovedClears.Count ?? 0) +
                (phase2?.ApprovedOrders.Count ?? 0);
            root = root with
            {
                Approved = null,
                Pending = Array.AsReadOnly(plan.Orders.ToArray()),
                JayWindstorms = natural is null ? null : natural with { PendingSalvage = plan.SalvageOrders },
                Stage4 = stage4 is null ? null : stage4 with
                {
                    PendingPrunes = Array.AsReadOnly(stage4.ApprovedPrunes.ToArray()),
                    ApprovedPrunes = Array.Empty<MultiAreaPruneOrder>(),
                },
                Stage5 = stage5 is null ? null : stage5 with
                {
                    PendingClears = Array.AsReadOnly(stage5.ApprovedClears.ToArray()),
                    ApprovedClears = Array.Empty<MultiAreaClearUndergrowthOrder>(),
                },
                Phase2 = phase2 is null ? null : phase2 with
                {
                    PendingOrders = Array.AsReadOnly(phase2.ApprovedOrders.ToArray()),
                    ApprovedOrders = Array.Empty<MultiAreaPlantingOrder>(),
                },
                Economy = econ with
                {
                    ApprovedQuote = null,
                    PendingOrderExecutors = new Dictionary<EconomyOrderKey, WorkExecutor>(quote.FrozenOrderExecutors),
                    PendingFellDispositions = FellingDispositionRules.ReadOnly(dispositions),
                },
                PlanStateRevision = checked(root.PlanStateRevision + 1 + returned),
            };
            return WithView(null, null);
        }
    }

    /// <summary>
    /// Put trees back into the extraction rack staged in the draft Work Plan, all or nothing. Each tree must be a living tree
    /// inside that rack's strip with no order of its own. At staging every such tree was in the rack (the assessment refuses
    /// a strip with a Crop or Habitat Tree in it, and a new year cancels pending work), so this can only return an order that
    /// was taken out, never add an arbitrary tree. The rack can never hold more trees than its reason names. A Crop mark comes
    /// off only when asked; a Habitat Tree is refused. One PlanStateRevision step per returned order, removed Crop mark and
    /// non-default disposition, as the separate commands would take.
    /// </summary>
    internal MultiAreaCommandResult ReturnRackOrders(MultiAreaFence fence, IReadOnlyList<RackOrderReturn> returns)
    {
        lock (sync)
        {
            RequireFence(fence);
            RequireEconomy();
            if (root.Approved is not null)
                throw new P1Refusal("WorkPlanAlreadyApproved", "an approved plan is awaiting execution; use Edit plan first");
            if (returns is null || returns.Count == 0)
                throw new P1Refusal("RackOrderReturnEmpty", "name at least one tree to put back");
            var groups = root.Pending.Where(IsRackOrder).GroupBy(o => o.Reason, StringComparer.Ordinal).ToArray();
            if (groups.Length != 1 || !TryParseRackReason(groups[0].Key, out double x, out int expected))
                throw new P1Refusal("RackNotStaged", "there is no extraction rack in the draft Work Plan to put trees back into");
            string reason = groups[0].Key;
            if (groups[0].Count() + returns.Count > expected)
                throw new P1Refusal("RackOrderReturnTooMany", "the extraction rack would hold more trees than it removes; nothing was changed");

            var areas = root.Areas.ToArray();
            var added = new List<MultiAreaWorkOrder>();
            var choices = new List<FellingDispositionChoice>();
            var seen = new HashSet<string>(StringComparer.Ordinal);
            int uncropped = 0;
            foreach (var item in returns)
            {
                if (item is null || string.IsNullOrWhiteSpace(item.TreeId))
                    throw new P1Refusal("UnknownTreeId", "a tree ID is required");
                if (item.Disposition is { } named && !Enum.IsDefined(named))
                    throw new P1Refusal("EconomyDispositionUnknown", "unknown felling disposition");
                int index = AreaIndex(item.AreaId);
                string treeId = item.TreeId;
                // No destination named: the one the order had when it was taken out (session memory), else Sell & Extract.
                var disposition = item.Disposition ?? RememberedRackChoice(item.AreaId, treeId, reason) ?? FellingDisposition.SellAndExtract;
                if (!seen.Add(treeId) || root.Pending.Any(o => string.Equals(o.TreeId, treeId, StringComparison.Ordinal)) ||
                    (root.Stage4?.PendingPrunes.Any(o => string.Equals(o.TreeId, treeId, StringComparison.Ordinal)) ?? false))
                    throw new P1Refusal("WorkDuplicateTreeId", "the tree ID is already in the pending Work Plan; nothing was changed");
                RequireLivingInArea(index, treeId, unknownCode: "UnknownTreeId", deadCode: "WorkTreeNotLive",
                    "only a living exact tree ID of this area can return to the extraction rack");
                if (!InsideRackStrip(x, FindTree(index, treeId)!))
                    throw new P1Refusal("RackOrderNotFromRack", "only a tree from this extraction rack's strip can be put back; nothing was changed");
                if (root.Records.IsHabitat(item.AreaId, treeId))
                    throw new P1Refusal("HabitatTreeRetained", "unmark this retained Habitat Tree first; nothing was changed");
                bool crop = areas[index].CropTreeIds.Contains(treeId, StringComparer.Ordinal);
                if (crop && !item.RemoveCropMark)
                    throw new P1Refusal("CropTreeRetained", "unmark this retained Crop Tree first; nothing was changed");
                if (!crop && item.RemoveCropMark)
                    throw new P1Refusal("CropNotMarked", "this tree has no retained Crop mark; nothing was changed");
                if (disposition == FellingDisposition.LeaveAsDeadwood && root.Stage4 is null)
                    throw new P1Refusal("EconomyDeadwoodRequiresStage4", "this session has no Stage 4 deadwood tracking; nothing was changed");
                if (crop)
                {
                    areas[index] = areas[index] with
                    {
                        CropTreeIds = Array.AsReadOnly(areas[index].CropTreeIds.Where(id => id != treeId).ToArray()),
                    };
                    uncropped++;
                }
                var order = new MultiAreaWorkOrder(item.AreaId, treeId, WorkAction.Fell, reason);
                added.Add(order);
                if (disposition != FellingDisposition.SellAndExtract)
                    choices.Add(new FellingDispositionChoice(order, disposition));
            }

            var econ = root.Economy!;
            var dispositions = new Dictionary<EconomyOrderKey, FellingDispositionChoice>();
            foreach (var (key, choice) in econ.PendingFellDispositions)
            {
                if (root.Pending.Any(o => ReferenceEquals(o, choice.Order))) dispositions[key] = choice;
            }
            foreach (var choice in choices)
                dispositions[EconomyOrderKey.ForFell(choice.Order.AreaId, choice.Order.TreeId)] = choice;
            root = root with
            {
                Areas = Array.AsReadOnly(areas),
                Pending = Array.AsReadOnly(root.Pending.Concat(added).ToArray()),
                Economy = econ with { PendingFellDispositions = FellingDispositionRules.ReadOnly(dispositions) },
                PlanStateRevision = checked(root.PlanStateRevision + added.Count + uncropped + choices.Count),
            };
            foreach (var order in added) ForgetRackChoice(order.AreaId, order.TreeId);
            return WithView(null, null);
        }
    }

    private static bool IsRackOrder(MultiAreaWorkOrder order) =>
        order.Action == WorkAction.Fell && order.Reason.StartsWith(RackPrefix, StringComparison.Ordinal);

    /// <summary>The strip test of the rack planner (<c>ExtractionRackPlan</c>): the stem inside the 4.0 m corridor and the block.
    /// Caller holds sync.</summary>
    private bool InsideRackStrip(double centreXM, AnnualTree tree)
    {
        if (root.GenesisRecipe?.Recipe is not { CustomWoodland: null } recipe) return false;
        var strip = CorridorGeometry.TryCreate([new(centreXM, 0), new(centreXM, recipe.LengthM)],
            CorridorKindRules.ExtractionRackDefaultWidthM).Geometry;
        var boundary = CorridorBoundaryPolygon.TryCreate([
            new(0, 0), new(recipe.WidthM, 0), new(recipe.WidthM, recipe.LengthM), new(0, recipe.LengthM)]).Boundary;
        var point = new CorridorPoint2D(tree.XM, tree.ZM);
        return strip is not null && boundary is not null && strip.ContainsPoint(point) && boundary.Contains(point);
    }
}
