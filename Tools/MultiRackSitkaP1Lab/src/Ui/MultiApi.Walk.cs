using System.Text.Json;
using Microsoft.AspNetCore.Http;
using SitkaP1.Core;

namespace SitkaP1.Ui;

internal sealed partial class PlayerApi
{
    // One session-local handoff. Its public identity fences delayed cancels and is never a lease credential.
    // Access only under multiHost.SyncLock. A plain lock has no registered rack.
    private Walk? walk;
    // walkKind, mode and objective are the optional contract-2 members. A request without all three is a legacy walk.
    // preferences is optional on any walk (MultiApi.UnityBridge.Live.cs WalkPreferences); omitted or null means the defaults.
    private sealed record WalkRequest(int RackIndex, MultiAreaFence Fence, string? WalkKind = null, string? Mode = null,
        JsonElement Objective = default, JsonElement Preferences = default, JsonElement GroundPin = default, JsonElement Lesson = default);
    private sealed record CancelWalkRequest(Guid WalkId);
    private sealed record MarkChange(string TreeId, string? Before, string? After);
    private sealed record WalkPlanting(string OrderId, string Kind, string AreaId, string? SpeciesId, double xM, double zM);

    private sealed class Walk(int? rackIndex, MultiAreaFence? fence = null, LiveWalkSettings? live = null,
        WalkPreferences? preferences = null)
    {
        public JsonElement GroundPin { get; init; }
        public JsonElement Lesson { get; init; }
        public JsonElement? ActiveLesson => State is "opening" or "walking" && Lesson.ValueKind == JsonValueKind.Object ? Lesson : null;
        public MultiAreaFence? Fence { get; } = fence;
        public Guid Id { get; } = Guid.NewGuid();
        public string State { get; set; } = "opening";
        public int? RackIndex { get; } = rackIndex;
        // Null for a legacy walk (contract 1). A live walk always has a mode of "mark" or "observe".
        public LiveWalkSettings? Live { get; } = live;
        // The player's 3D preferences for this walk. A walk the page did not register (or registered without them) has the defaults.
        public WalkPreferences Preferences { get; } = preferences ?? WalkPreferences.Default;
        public LiveRequestCache Requests { get; } = new();
        // Draft planting and shelter orders this walk added, as they appear in the walk reply.
        public List<WalkPlanting> Planting { get; } = [];
        private readonly Dictionary<string, MarkChange> changes = new(StringComparer.Ordinal);

        public void Record(string treeId, string? before, string mark)
        {
            // Collapse repeated edits across proposal batches. Undoing a mark leaves no change.
            if (changes.TryGetValue(treeId, out var previous)) before = previous.Before;
            string? after = mark == "ClearMark" ? null : mark;
            if (before == after) changes.Remove(treeId);
            else changes[treeId] = new(treeId, before, after);
        }

        public object Progress() => LiveProgress(changes.Values, Live?.Objective);

        public object Reply()
        {
            var reply = new Dictionary<string, object?>
            {
                ["walkId"] = Id, ["state"] = State, ["rackIndex"] = RackIndex, ["bufferM"] = 25,
            };
            if (Live is null)
            {
                reply["changes"] = State is "walking" or "opening" ? Array.Empty<MarkChange>() : changes.Values.ToArray();
                return WithContext(reply);
            }
            // Contract 2 reports the net changes while the walk is still open, so the page can show live progress.
            reply["walkKind"] = Live.WalkKind;
            reply["mode"] = Live.Mode;
            reply["objective"] = Live.Objective;
            if (Live.Notice is not null) reply["notice"] = Live.Notice;
            reply["changes"] = changes.Values.ToArray();
            reply["progress"] = Progress();
            // Added after every older member, so a reader that knows only the older fields sees them unchanged.
            reply["preferences"] = Preferences.Wire();
            // Left out when the walk added none, so the reply of a marking walk is unchanged.
            if (Planting.Count > 0) reply["planting"] = Planting.ToArray();
            return WithContext(reply);
        }

        public object WithContext(Dictionary<string, object?> reply)
        {
            if (GroundPin.ValueKind != JsonValueKind.Undefined) reply["groundPin"] = GroundPin;
            if (ActiveLesson is { } lesson) reply["lesson"] = lesson;
            return reply;
        }
    }

    // The curriculum belongs to the page. A lesson supplies context without setting a walk objective.
    private static string? WalkLessonProblem(JsonElement lesson)
    {
        if (lesson.ValueKind == JsonValueKind.Undefined) return null;
        if (lesson.ValueKind != JsonValueKind.Object) return "lesson must be a JSON object";
        foreach (var member in lesson.EnumerateObject())
            if (member.Name is not ("id" or "stage" or "plantSpeciesId"))
                return "lesson has an unknown member: " + member.Name;
        if (!lesson.TryGetProperty("stage", out var stage) || stage.ValueKind != JsonValueKind.Number || !stage.TryGetInt32(out _))
            return "lesson.stage must be an integer";
        static bool ValidId(JsonElement field) => field.ValueKind == JsonValueKind.String &&
            field.GetString() is { Length: > 0 and <= MaxIdLength } text && !text.Any(c => char.IsWhiteSpace(c) || char.IsControl(c));
        try
        {
            if (!lesson.TryGetProperty("id", out var id) || !ValidId(id) ||
                lesson.TryGetProperty("plantSpeciesId", out var species) && !ValidId(species))
                return $"lesson IDs must be 1-{MaxIdLength} characters without whitespace or control characters";
        }
        catch (InvalidOperationException)
        {
            return "lesson IDs must be valid Unicode";
        }
        return null;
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
        if ((LiveWalkRequestProblem(request) ?? WalkPreferencesProblem(request.Preferences) ??
            WalkLessonProblem(request.Lesson)) is { } problem)
        {
            await WriteErrorAsync(context, 400, "BadRequest", problem + "; nothing changed");
            return;
        }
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
            if (GroundPinProblem(request.GroundPin, view) is { } pinProblem)
                return new Notice("BadRequest", pinProblem + "; nothing changed");
            var live = LiveWalkSettingsFor(request, view.Approved is not null);
            if (live is Notice intro) return intro;
            walk = new Walk(request.RackIndex, request.Fence, (LiveWalkSettings?)live, WalkPreferences.From(request.Preferences))
                { GroundPin = request.GroundPin, Lesson = request.Lesson };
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
