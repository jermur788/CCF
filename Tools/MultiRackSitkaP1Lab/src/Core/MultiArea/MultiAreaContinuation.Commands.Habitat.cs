namespace SitkaP1.Core;

using SitkaP1.Core.Phase1;

internal sealed partial class MultiAreaContinuation
{
    // ------------------------------------------------------------------------------------------------ Habitat marks (R2)

    /// <summary>
    /// Retain one living tree of one area as a Habitat Tree (kept by a Save v3 file; a Save v2 file cannot carry it).
    /// Mutually exclusive with Crop: a retained Crop mark on the same tree is cleared in the same publish. A tree that is in
    /// the pending or approved Work Plan (Fell or Prune) is refused, so a Habitat Tree is never felled or pruned by a plan
    /// made before it was marked. One PlanStateRevision bump; nothing biological changes.
    /// </summary>
    internal MultiAreaCommandResult MarkHabitat(MultiAreaFence fence, string areaId, string treeId)
    {
        lock (sync)
        {
            RequireFence(fence);
            int index = AreaIndex(areaId);
            RequireLivingInArea(index, treeId, unknownCode: "UnknownTreeId", deadCode: "UnknownTreeId",
                "only a living exact tree ID of this area can be retained as a Habitat Tree");
            if (root.Pending.Any(order => order.TreeId == treeId) ||
                (root.Approved?.Orders.Any(order => order.TreeId == treeId) ?? false))
                throw new P1Refusal("HabitatAlreadyPlannedForFell", "remove the pending Fell or cancel its approved plan first");
            if ((root.Stage4?.PendingPrunes.Any(order => order.TreeId == treeId) ?? false) ||
                (root.Stage4?.ApprovedPrunes.Any(order => order.TreeId == treeId) ?? false))
                throw new P1Refusal("HabitatAlreadyPlannedForPrune", "remove the pending Prune or cancel its approved plan first");
            var records = root.Records;
            var habitat = records.HabitatOf(areaId);
            if (habitat.Contains(treeId, StringComparer.Ordinal))
                throw new P1Refusal("HabitatAlreadyMarked", "this tree is already retained as a Habitat Tree");
            var area = root.Areas[index];
            var crops = area.CropTreeIds.Where(id => id != treeId).ToArray();
            root = root with
            {
                Areas = crops.Length == area.CropTreeIds.Count ? root.Areas
                    : Replace(root.Areas, index, area with { CropTreeIds = Array.AsReadOnly(crops) }),
                StandRecords = records.WithHabitat(areaId, habitat.Append(treeId)),
                PlanStateRevision = checked(root.PlanStateRevision + 1),
            };
            return WithView(null, null);
        }
    }

    /// <summary>Remove one tree's Habitat mark. One PlanStateRevision bump; nothing biological changes.</summary>
    internal MultiAreaCommandResult UnmarkHabitat(MultiAreaFence fence, string areaId, string treeId)
    {
        lock (sync)
        {
            RequireFence(fence);
            int index = AreaIndex(areaId);
            RequireLivingInArea(index, treeId, unknownCode: "UnknownTreeId", deadCode: "UnknownTreeId",
                "only a living exact tree ID of this area can have a Habitat mark removed");
            var records = root.Records;
            var habitat = records.HabitatOf(areaId);
            if (!habitat.Contains(treeId, StringComparer.Ordinal))
                throw new P1Refusal("HabitatNotMarked", "this tree has no Habitat Tree mark");
            root = root with
            {
                StandRecords = records.WithHabitat(areaId, habitat.Where(id => id != treeId)),
                PlanStateRevision = checked(root.PlanStateRevision + 1),
            };
            return WithView(null, null);
        }
    }

    // ------------------------------------------------------------------------------------------------ read-only queries (R1/R3/R5)

    /// <summary>The R1/R3 marteloscope assessment of the committed root (pure; one lock acquisition).</summary>
    internal MarteloscopeStandAssessment ReadMarteloscope()
    {
        lock (sync) return MarteloscopeOf(root);
    }

    /// <summary>
    /// R3: every crop candidate of the whole woodland, ordinal by tree ID: the base rule, then no stem queued for felling or
    /// inside a designated Crop Tree's hard floor, at most three per tight pocket, and a fallback candidate for any uncovered
    /// patch (<see cref="CropCandidateSpacing"/>). Changes nothing.
    /// </summary>
    internal IReadOnlyList<MarteloscopeTreeAssessment> GetCropTreeCandidates()
    {
        lock (sync) return MarteloscopeOf(root).CropCandidates;
    }

    /// <summary>
    /// Every Habitat candidate of the whole woodland, ordinal by tree ID: the spaced shortlist of at most three per rack
    /// (<see cref="HabitatCandidateSelection"/>) plus designated Habitat Trees with a habitat structure. Changes nothing.
    /// </summary>
    internal IReadOnlyList<MarteloscopeTreeAssessment> GetHabitatTreeCandidates()
    {
        lock (sync) return MarteloscopeOf(root).HabitatCandidates;
    }

    /// <summary>The whole-woodland summary with the Habitat count and the R5 deltas, from one root. Changes nothing.</summary>
    internal WoodlandStandSummary ReadStandSummary()
    {
        lock (sync) return StandSummaryOf(ViewOf(root));
    }

    /// <summary>Every recorded pre-thinning baseline, in execution order. Changes nothing.</summary>
    internal IReadOnlyList<PreThinningBaseline> ReadThinningBaselines()
    {
        lock (sync) return root.Records.ThinningBaselines;
    }

    /// <summary>
    /// R5: one tree's DBH/height history — the simulation-start checkpoint, every pre-thinning checkpoint that recorded it,
    /// then the current year. Empty for an unknown ID. Changes nothing.
    /// </summary>
    internal IReadOnlyList<TreeGrowthCheckpoint> ReadTreeGrowthHistory(string treeId)
    {
        lock (sync) return root.Records.HistoryOf(treeId ?? string.Empty, root);
    }

    /// <summary>The marteloscope inputs of a session view (all areas, their Crop and Habitat sets and their queued Fells).</summary>
    internal static IReadOnlyList<MarteloscopeAreaInput> MarteloscopeInputsOf(MultiAreaSessionView view) =>
        Array.AsReadOnly(view.Areas.Select(area => new MarteloscopeAreaInput(area.AreaId, area.AreaHa, area.Trees,
            area.CropTreeIds, area.HabitatTreeIds, FellQueuedIn(area.AreaId, view.Pending, view.Approved),
            view.StartingForms, view.TreeSpecies)).ToArray());

    /// <summary>The tree IDs of one area in the pending or approved Fell plan (they are never offered as Crop candidates).</summary>
    private static string[] FellQueuedIn(string areaId, IReadOnlyList<MultiAreaWorkOrder> pending, MultiAreaApprovedPlan? approved) =>
        pending.Concat(approved?.Orders ?? Array.Empty<MultiAreaWorkOrder>())
            .Where(order => order.AreaId == areaId && order.Action == WorkAction.Fell)
            .Select(order => order.TreeId).ToArray();

    /// <summary>The whole-woodland summary of a session view: Crop and Habitat counts and the deltas to its last baseline.</summary>
    internal static WoodlandStandSummary StandSummaryOf(MultiAreaSessionView view) =>
        WoodlandStandSummaries.Compute(
            view.Areas.Select(area => new WoodlandStandArea(area.Trees, area.AreaHa, area.CropTreeIds.Count, area.HabitatTreeIds.Count))
                .ToArray(),
            view.StandRecords?.LastBaseline);

    private MarteloscopeStandAssessment MarteloscopeOf(MultiAreaRoot at) =>
        MarteloscopeRules.Assess(at.Areas.Select((area, i) => new MarteloscopeAreaInput(area.AreaId, areas[i].AreaHa,
            area.State.Trees, area.CropTreeIds, at.Records.HabitatOf(area.AreaId),
            FellQueuedIn(area.AreaId, at.Pending, at.Approved), definition.StartingForms, at.Phase2?.TreeSpecies)).ToArray());
}
