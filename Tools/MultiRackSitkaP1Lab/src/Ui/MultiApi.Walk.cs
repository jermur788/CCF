using Microsoft.AspNetCore.Http;
using SitkaP1.Core;

namespace SitkaP1.Ui;

internal sealed partial class PlayerApi
{
    // One session-local handoff. Its public identity fences delayed cancels and is never a lease credential.
    // Access only under multiHost.SyncLock. A plain lock has no registered rack.
    private Walk? walk;
    private sealed record WalkRequest(int RackIndex, MultiAreaFence Fence);
    private sealed record CancelWalkRequest(Guid WalkId);
    private sealed record MarkChange(string TreeId, string? Before, string? After);

    private sealed class Walk(int? rackIndex, MultiAreaFence? fence = null)
    {
        public MultiAreaFence? Fence { get; } = fence;
        public Guid Id { get; } = Guid.NewGuid();
        public string State { get; set; } = "opening";
        private readonly Dictionary<string, MarkChange> changes = new(StringComparer.Ordinal);

        public void Record(string treeId, string? before, string mark)
        {
            // Collapse repeated edits across proposal batches. Undoing a mark leaves no change.
            if (changes.TryGetValue(treeId, out var previous)) before = previous.Before;
            string? after = mark == "ClearMark" ? null : mark;
            if (before == after) changes.Remove(treeId);
            else changes[treeId] = new(treeId, before, after);
        }

        public object Reply() => new
        {
            walkId = Id, state = State, rackIndex, bufferM = 25,
            changes = State is "walking" or "opening" ? [] : changes.Values.ToArray(),
        };
    }

    // Registration does not hold a lease. Another page could have replaced the woodland before launch.
    private void CheckOpeningLocked()
    {
        if (walk?.State == "opening" && (InspectionBlockerLocked() is not null ||
            ValidateFenceNotice(walk.Fence!, multiHost.Current.Adapter.Read()) is not null))
            walk.State = "cancelled";
    }

    private Task ReadWalkAsync(HttpContext context)
    {
        object reply;
        lock (multiHost.SyncLock)
        {
            RemainingSecondsLocked();
            CheckOpeningLocked();
            reply = walk?.Reply() ?? new { state = "idle" };
        }
        return WriteJsonAsync(context, 200, reply);
    }

    private async Task RegisterWalkAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<WalkRequest>(context, [.. MultiFenceMembers, "rackIndex"]);
        if (request is null) return;
        await BridgeWriteAsync(context, () =>
        {
            int left = RemainingSecondsLocked();
            if (left > 0) return LockedNotice(left);
            CheckOpeningLocked();
            if (walk?.State == "opening") return new Notice("WalkOpening", "A 3D walk is already opening.");
            if (activeWriters != 0) return new Notice("UnityBridgeBusy", "Wait for the woodland change to finish.");
            var view = multiHost.Current.Adapter.Read();
            if (ValidateFenceNotice(request.Fence, view) is { } refusal) return refusal;
            if (request.RackIndex < 0 || request.RackIndex >= view.Areas.Count)
                return new Notice("UnknownRack", "Choose a rack in the current woodland.");
            walk = new Walk(request.RackIndex, request.Fence);
            return walk.Reply();
        });
    }

    private async Task CancelWalkAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<CancelWalkRequest>(context, ["walkId"]);
        if (request is null) return;
        await BridgeWriteAsync(context, () =>
        {
            RemainingSecondsLocked();
            if (walk is null || request.WalkId != walk.Id)
                return new Notice("WalkChanged", "This walk is no longer current.");
            // A late cancel must not overwrite an unlock or expiry that already won the race.
            if (walk.State is "opening" or "walking")
            {
                leaseId = null;
                walk.State = "cancelled";
            }
            return walk.Reply();
        });
    }
}
