using System.Security.Cryptography;
using System.Text.Json;
using SitkaP1.Core.Extrapolation;

namespace SitkaP1.Core;

internal sealed record QuickMarkRack(int RackIndex, string AreaId, string[] CropTreeIds, string[] FellTreeIds,
    double ProjectedRemovalPercent, int SkippedCount, int CappedCount, string? CapNote);

internal sealed record QuickMarkProposal(MultiAreaFence Fence, string Scope, QuickMarkRack[] Racks,
    string[] CropTreeIds, string[] FellTreeIds, int SkippedCount, int CappedCount, string[] Notes)
{
    // Include the ordered rack indices and IDs even for an empty proposal.
    public string PreviewKey => Convert.ToHexString(SHA256.HashData(
        JsonSerializer.SerializeToUtf8Bytes(new { Fence, Scope, Racks }))).ToLowerInvariant();
}

internal static class QuickMark
{
    internal static QuickMarkProposal Propose(MultiAreaSessionView view, MultiAreaStage4View stage4,
        string? scope, int? rackIndex)
    {
        if (scope == "rack" ? rackIndex is null or < 0 || rackIndex >= view.Areas.Count
            : scope != "stand" || rackIndex is not null)
            throw new P1Refusal("QuickMarkScope", "Choose the whole stand or one valid rack.");
        if (view.Approved is not null)
            throw new P1Refusal("WorkPlanAlreadyApproved", "Cancel the approved Work Plan before using Quick-Mark.");

        // Coverage is woodland-wide even for a single rack. Competition uses the same local frame as the inspector.
        var candidates = MarteloscopeRules.Assess(MultiAreaContinuation.MarteloscopeInputsOf(view))
            .CropCandidates.OrderBy(c => c.DbhRank);
        // Only the order, mark and harvest fields of the adapter are needed here.
        var snapshot = ExtrapolationSessionAdapter.FromView(view, stage4, new Dictionary<string, string>(),
            null, null, null, view.Areas[0].AreaId, Array.Empty<string>());
        var frames = view.Areas.Select(a => MultiAreaProjection.Of(view, a)).ToArray();
        var indices = Enumerable.Range(0, view.Areas.Count).Where(i => rackIndex is null || rackIndex == i).ToArray();
        var scoped = indices.ToDictionary(i => view.Areas[i].AreaId, i => frames[i], StringComparer.Ordinal);
        var stems = snapshot.Areas.SelectMany(a => a.Stems).ToDictionary(s => s.TreeId, StringComparer.Ordinal);
        var anchors = stems.Values.Where(s => s.IsCropMark || s.IsHabitatMark).ToList();
        var selected = new Dictionary<string, PlayerCompetitor[]>(StringComparer.Ordinal);
        var rivals = new HashSet<string>(StringComparer.Ordinal);
        // Pocket contenders are alternatives. Take the largest first (DbhRank breaks ties by ordinal ID).
        // Strong is directional, so check both the chosen trees' rivals and the candidate's own rivals.
        foreach (var candidate in candidates)
        {
            if (!scoped.TryGetValue(candidate.AreaId, out var frame)) continue;
            var stem = stems[candidate.TreeId];
            if (ProposalGenerator.ProtectionOf(stem) is not null || rivals.Contains(stem.TreeId) ||
                anchors.Any(a => CropCandidateSpacing.WithinMarkedFloor(stem.XM, stem.ZM, a.XM, a.ZM))) continue;
            var neighbours = StrongNeighbours(frame, stem.TreeId);
            if (neighbours.Any(n => selected.ContainsKey(n.TreeId))) continue;
            anchors.Add(stem);
            selected.Add(stem.TreeId, neighbours);
            rivals.UnionWith(neighbours.Select(n => n.TreeId));
        }
        var racks = indices.Select(i => ProposeRack(i, snapshot.AreaOf(view.Areas[i].AreaId), frames[i], selected)).ToArray();
        var crops = racks.SelectMany(r => r.CropTreeIds).ToArray();
        var fells = racks.SelectMany(r => r.FellTreeIds).ToArray();
        var summary = FormattableString.Invariant(
            $"Proposed {crops.Length} new Crop Tree marks and {fells.Length} pending Fell orders for Strong competitors. No trees have been felled.");
        return new(new(view.SessionId, view.Source, view.PlanStateRevision), scope, racks, crops, fells,
            racks.Sum(r => r.SkippedCount), racks.Sum(r => r.CappedCount),
            new[] { summary }.Concat(racks.Select(r => r.CapNote).OfType<string>()).ToArray());
    }

    private static PlayerCompetitor[] StrongNeighbours(PlayerSessionView frame, string id) =>
        PlayerCompetitionDiagnostics.Measure(frame, id).Neighbours.Where(n => n.Strength == "Strong").ToArray();

    private static QuickMarkRack ProposeRack(int index, ExtrapolationAreaSnapshot rack, PlayerSessionView frame,
        IReadOnlyDictionary<string, PlayerCompetitor[]> selected)
    {
        var crops = rack.Stems.Where(s => selected.ContainsKey(s.TreeId))
            .Select(s => s.TreeId).ToArray();
        var retained = rack.Stems.Where(s => s.IsCropMark).Select(s => s.TreeId).Concat(crops)
            .ToHashSet(StringComparer.Ordinal);
        // A shared competitor gets one order, ranked by its largest individual Hegyi contribution.
        var strong = retained.SelectMany(id => selected.TryGetValue(id, out var rivals) ? rivals : StrongNeighbours(frame, id))
            .GroupBy(n => n.TreeId, StringComparer.Ordinal)
            .ToDictionary(g => g.Key, g => g.Max(n => n.Contribution), StringComparer.Ordinal);
        var ranked = rack.Stems.Where(s => strong.ContainsKey(s.TreeId) && !retained.Contains(s.TreeId)
                && ProposalGenerator.ProtectionOf(s) is null)
            .OrderByDescending(s => strong[s.TreeId]).ThenBy(s => s.TreeId, StringComparer.Ordinal).ToArray();

        var budget = RackRemovalBudget.Of(rack.Stems);
        double additional = 0;
        var fell = new List<string>();
        foreach (var stem in ranked)
        {
            if (budget.Exceeds(additional + stem.BasalAreaM2)) break;
            additional += stem.BasalAreaM2;
            fell.Add(stem.TreeId);
        }
        int capped = ranked.Length - fell.Count;
        string? note = null;
        if (budget.Exceeds(0))
            note = FormattableString.Invariant(
                $"This year's cuts and queued orders already exceed the 40% basal-area limit in rack {index + 1}. No further removals are proposed.");
        else if (capped > 0)
            note = FormattableString.Invariant(
                $"The 40% basal-area limit left out {capped} {(capped == 1 ? "removal" : "removals")} in rack {index + 1}. This year's cuts and queued orders count towards it.");
        return new(index, rack.AreaId, crops, fell.ToArray(), 100 * budget.Share(additional),
            strong.Count - ranked.Length, capped, note);
    }
}

internal sealed partial class MultiAreaContinuation
{
    internal QuickMarkProposal PreviewQuickMark(MultiAreaFence fence, string? scope, int? rackIndex)
    {
        lock (sync)
        {
            RequireFence(fence);
            return QuickMark.Propose(ViewOf(root), Stage4ViewOf(root), scope, rackIndex);
        }
    }

    internal MultiAreaCommandResult StageQuickMark(MultiAreaFence fence, string? scope, int? rackIndex, string? previewKey)
    {
        lock (sync)
        {
            // Recompute under the same lock and publish once. The caller cannot supply tree IDs.
            var proposal = PreviewQuickMark(fence, scope, rackIndex);
            if (!string.Equals(previewKey, proposal.PreviewKey, StringComparison.Ordinal))
                throw new P1Refusal("QuickMarkPreviewStale", "Preview this Quick-Mark selection again before staging it.");
            if (proposal.CropTreeIds.Length == 0 && proposal.FellTreeIds.Length == 0)
                return WithView(null, null);
            var updated = root.Areas.ToArray();
            var pending = root.Pending.ToList();
            foreach (var rack in proposal.Racks)
            {
                var area = updated[rack.RackIndex];
                var crops = area.CropTreeIds.Concat(rack.CropTreeIds).Order(StringComparer.Ordinal).ToArray();
                updated[rack.RackIndex] = area with { CropTreeIds = Array.AsReadOnly(crops) };
                pending.AddRange(rack.FellTreeIds.Select(id => new MultiAreaWorkOrder(area.AreaId, id,
                    WorkAction.Fell, "Quick-Mark release of a Crop Tree from a Strong competitor")));
            }
            root = root with
            {
                Areas = Array.AsReadOnly(updated), Pending = pending.AsReadOnly(),
                // Save validation counts each Crop Tree mark and Fell order. Publish once, but
                // advance the fence as far as the equivalent individual commands would.
                PlanStateRevision = checked(root.PlanStateRevision + proposal.CropTreeIds.Length + proposal.FellTreeIds.Length),
            };
            return WithView(null, null);
        }
    }
}
