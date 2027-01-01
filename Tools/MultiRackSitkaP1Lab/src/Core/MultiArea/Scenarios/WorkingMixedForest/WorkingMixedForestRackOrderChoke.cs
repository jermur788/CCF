namespace SitkaP1.Core;

/// <summary>
/// Scenario 2 choke point for every server route that adds or removes one Fell order (the Work Plan's pending add and remove,
/// Extend Treatment and the 3D walk). On the Working Mixed Forest a tree that the staged draft extraction rack would take
/// straight back (<see cref="StagedExtractionRack.ReturnableTrees"/>) goes back into that rack through
/// <see cref="ReturnRackOrders"/> instead of becoming an ordinary order, so felling the whole strip always records the rack.
/// Removing a rack order remembers the felling destination it had, so any later return gives it back. Every other woodland,
/// and every other tree, takes the engine's own <see cref="AddPending"/> and <see cref="RemovePending"/> unchanged. Nothing
/// here is saved: after a load or a restart the remembered destinations are unknown and the screen says so.
/// </summary>
internal sealed partial class MultiAreaContinuation
{
    // Session memory only (never saved): area/tree → (rack reason, destination) of rack orders taken out of the draft rack.
    private readonly Dictionary<(string AreaId, string TreeId), (string Reason, FellingDisposition Disposition)> rackOrderChoicesOut = new();

    /// <summary>Add one Fell order, or put a tree taken out of the staged draft extraction rack back into it. A named
    /// <paramref name="disposition"/> (the destination the player confirmed on screen when the remembered one is unknown) is
    /// accepted only for such a rack tree: it goes back with that destination in the same single engine command.</summary>
    internal MultiAreaCommandResult AddFellOrder(MultiAreaFence fence, string areaId, string treeId, string reason,
        FellingDisposition? disposition = null)
    {
        lock (sync)
        {
            if (IsReturnableRackTree(areaId, treeId))
                return ReturnRackOrders(fence, [new RackOrderReturn(areaId, treeId, disposition, false)]);
            if (disposition is not null)
                throw new P1Refusal("RackOrderNotFromRack", "a felling destination can be sent only for a tree going back into the staged extraction rack; nothing was changed");
            return AddPending(fence, areaId, treeId, reason);
        }
    }

    /// <summary>Remove one pending order. On Scenario 2 an extraction rack order's destination is remembered first.</summary>
    internal MultiAreaCommandResult RemoveFellOrder(MultiAreaFence fence, string areaId, string treeId)
    {
        lock (sync)
        {
            var match = root.Approved is null
                ? root.Pending.FirstOrDefault(o => string.Equals(o.TreeId, treeId, StringComparison.Ordinal) &&
                    string.Equals(o.AreaId, areaId, StringComparison.Ordinal))
                : null;
            var choice = RackChoiceBeforeRemoval(match);
            var result = RemovePending(fence, areaId, treeId);
            if (choice is { } known) rackOrderChoicesOut[(areaId, treeId)] = (match!.Reason, known);
            return result;
        }
    }

    private FellingDisposition? RackChoiceBeforeRemoval(MultiAreaWorkOrder? order)
    {
        if (order is null || !IsRackOrder(order) || !IsWorkingMixedForest || root.Economy is not { } economy)
            return null;
        var key = EconomyOrderKey.ForFell(order.AreaId, order.TreeId);
        return economy.PendingFellDispositions.TryGetValue(key, out var chosen) && ReferenceEquals(chosen.Order, order)
            ? chosen.Disposition : FellingDisposition.SellAndExtract;
    }

    /// <summary>The destination a tree had when it was taken out of the rack with this reason, or null when unknown.</summary>
    private FellingDisposition? RememberedRackChoice(string areaId, string treeId, string reason) =>
        rackOrderChoicesOut.TryGetValue((areaId, treeId), out var entry) && string.Equals(entry.Reason, reason, StringComparison.Ordinal)
            ? entry.Disposition : null;

    private void ForgetRackChoice(string areaId, string treeId) => rackOrderChoicesOut.Remove((areaId, treeId));

    /// <summary>Extend Treatment rollback (review R4-1): what is remembered now for every tree the staged draft extraction rack
    /// would take back (null = unknown). Read before Accept writes anything, and given back by <see cref="RestoreRememberedChoice"/>
    /// so a refused Accept leaves each tree's remembered destination exactly as it was.</summary>
    internal Dictionary<(string AreaId, string TreeId), (string Reason, FellingDisposition Disposition)?> RememberedReturnableChoices()
    {
        lock (sync)
        {
            var result = new Dictionary<(string AreaId, string TreeId), (string Reason, FellingDisposition Disposition)?>();
            // The same conditions as IsReturnableRackTree, so the keys are exactly the trees the choke point would take back.
            if (IsWorkingMixedForest && root.Approved is null && root.Economy is not null && ReadStagedExtractionRack() is { } staged)
            {
                foreach (var t in staged.ReturnableTrees)
                    result[(t.AreaId, t.TreeId)] = rackOrderChoicesOut.TryGetValue((t.AreaId, t.TreeId), out var entry) ? entry : null;
            }
            return result;
        }
    }

    /// <summary>Puts back one remembered destination exactly as <see cref="RememberedReturnableChoices"/> read it.</summary>
    internal void RestoreRememberedChoice(string areaId, string treeId, (string Reason, FellingDisposition Disposition)? entry)
    {
        lock (sync)
        {
            if (entry is { } known) rackOrderChoicesOut[(areaId, treeId)] = known;
            else rackOrderChoicesOut.Remove((areaId, treeId));
        }
    }

    // Caller holds sync. True only on Scenario 2, before approval, for a tree the staged rack would take straight back.
    private bool IsReturnableRackTree(string areaId, string treeId) =>
        IsWorkingMixedForest && root.Approved is null && root.Economy is not null &&
        ReadStagedExtractionRack() is { } staged &&
        staged.ReturnableTrees.Any(t => string.Equals(t.AreaId, areaId, StringComparison.Ordinal) &&
            string.Equals(t.TreeId, treeId, StringComparison.Ordinal));
}
