using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using SitkaP1.Core;

namespace SitkaP1.Ui;

// Bridge contract 2: live 3D marking. Every member here is optional on the wire, so a contract-1 page or 3D build keeps
// working unchanged. The server only checks, routes and counts: every forestry rule stays in the engine commands, and the
// bridge still never approves, executes or advances time.
internal sealed partial class PlayerApi
{
    private const int BridgeContract = 2;
    private const int MaxObjectiveBytes = 2048;
    private const int MaxObjectiveText = 120;
    private const int MaxObjectiveTarget = 20;
    private static readonly string[] ProgressMarks = ["CropTree", "HabitatTree", "PendingFell"];

    private static readonly Notice WalkChanged = new("WalkChanged", "This walk is no longer current.");

    private static readonly Notice RequestIdReused = new("RequestIdReused",
        "This requestId was already used for a different request in this walk. Send a new requestId for a new press.");

    // Mode is "mark" or "observe". Objective is the page's text and numbers, echoed verbatim; the server only counts.
    private sealed record LiveWalkSettings(string? WalkKind, string Mode, JsonElement? Objective, string? Notice);

    // Shape checks only (400). Whether a mode is allowed is decided under the lock, against the live woodland.
    private static string? LiveWalkRequestProblem(WalkRequest request)
    {
        if (request.WalkKind is not (null or "intro" or "rack")) return "walkKind must be \"intro\" or \"rack\"";
        if (request.Mode is not (null or "mark" or "observe")) return "mode must be \"mark\" or \"observe\"";
        var objective = request.Objective;
        if (objective.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null) return null;
        if (objective.ValueKind != JsonValueKind.Object) return "objective must be a JSON object";
        if (Encoding.UTF8.GetByteCount(objective.GetRawText()) > MaxObjectiveBytes)
            return FormattableString.Invariant($"objective is limited to {MaxObjectiveBytes} bytes");
        foreach (var member in objective.EnumerateObject())
        {
            string? problem = member.Name switch
            {
                "id" or "title" => ObjectiveTextProblem(member.Name, member.Value),
                "targets" or "completeAt" => ObjectiveCountsProblem(member.Name, member.Value),
                _ => "objective has an unknown member: " + member.Name,
            };
            if (problem is not null) return problem;
        }
        foreach (var required in new[] { "id", "title" })
            if (!objective.TryGetProperty(required, out _)) return "objective needs " + required;
        return null;
    }

    private static string? ObjectiveTextProblem(string name, JsonElement value)
    {
        if (value.ValueKind != JsonValueKind.String) return "objective." + name + " must be a string";
        string text = value.GetString()!;
        return text.Length == 0 || text.Length > MaxObjectiveText || text.Any(char.IsControl)
            ? FormattableString.Invariant($"objective.{name} must be 1-{MaxObjectiveText} characters without control characters")
            : null;
    }

    private static string? ObjectiveCountsProblem(string name, JsonElement value)
    {
        if (value.ValueKind != JsonValueKind.Object) return "objective." + name + " must be a JSON object";
        foreach (var count in value.EnumerateObject())
        {
            if (!ProgressMarks.Contains(count.Name))
                return "objective." + name + " counts only CropTree, HabitatTree and PendingFell";
            if (count.Value.ValueKind != JsonValueKind.Number || !count.Value.TryGetInt32(out int n) ||
                n < 0 || n > MaxObjectiveTarget)
                return FormattableString.Invariant($"objective.{name}.{count.Name} must be a whole number from 0 to {MaxObjectiveTarget}");
        }
        return null;
    }

    // Null for a legacy registration, a Notice to refuse, or the settings of a live walk. Older clients may still request an observe-only
    // intro. Both current tutorial stages use rack walks and require an unapproved Work Plan.
    private static object? LiveWalkSettingsFor(WalkRequest request, bool planApproved)
    {
        bool hasObjective = request.Objective.ValueKind is not (JsonValueKind.Undefined or JsonValueKind.Null);
        if (request.WalkKind is null && request.Mode is null && !hasObjective) return null;
        if (request.WalkKind == "intro" && request.Mode == "mark")
            return new Notice("WalkIntroObserveOnly",
                "The opening walk is for looking around only. Use Walk This Rack in 3D to mark trees.");
        JsonElement? objective = hasObjective ? request.Objective.Clone() : null;
        if (request.Mode != "mark" || request.WalkKind == "intro")
            return new LiveWalkSettings(request.WalkKind, "observe", objective, null);
        if (planApproved)
            return new LiveWalkSettings(request.WalkKind, "observe", objective,
                "Your Work Plan is approved, so this walk is view only. Cancel the approved plan in Management to change marks.");
        return new LiveWalkSettings(request.WalkKind, "mark", objective, null);
    }

    // The player's 3D preferences, sent by the page with a walk registration and read by the 3D view from the walk (the walk
    // reply's "preferences" and rack-snapshot's walk.preferences). The page owns the setting (Settings & Controls); the server
    // only checks the shape and passes it on. A registration that omits preferences, or sends null, gets the defaults:
    // autoSwitchToFellAfterCropMark is true, the setting's own default. Additive: older pages never send the member, older 3D
    // builds never read it, and the desktop launcher's ccf-walk-rack-3d message does not carry it.
    private sealed record WalkPreferences(bool AutoSwitchToFellAfterCropMark)
    {
        public static readonly WalkPreferences Default = new(true);

        public static WalkPreferences From(JsonElement preferences) =>
            preferences.ValueKind == JsonValueKind.Object &&
            preferences.TryGetProperty("autoSwitchToFellAfterCropMark", out var value)
                ? new(value.ValueKind == JsonValueKind.True)
                : Default;

        // A dictionary keeps the wire spelling exact.
        public Dictionary<string, object> Wire() => new() { ["autoSwitchToFellAfterCropMark"] = AutoSwitchToFellAfterCropMark };
    }

    // Shape checks only (400): an object whose only member is a boolean autoSwitchToFellAfterCropMark (which may be left out).
    private static string? WalkPreferencesProblem(JsonElement preferences)
    {
        if (preferences.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null) return null;
        if (preferences.ValueKind != JsonValueKind.Object) return "preferences must be a JSON object";
        foreach (var member in preferences.EnumerateObject())
        {
            if (member.Name != "autoSwitchToFellAfterCropMark") return "preferences has an unknown member: " + member.Name;
            if (member.Value.ValueKind is not (JsonValueKind.True or JsonValueKind.False))
                return "preferences.autoSwitchToFellAfterCropMark must be true or false";
        }
        return null;
    }

    // Counts the walk's NET changes by resulting mark, so marking a tree and then clearing it counts 0.
    private static object LiveProgress(IEnumerable<MarkChange> changes, JsonElement? objective)
    {
        var counts = ProgressMarks.ToDictionary(mark => mark, _ => 0, StringComparer.Ordinal);
        foreach (var change in changes)
            if (change.After is { } after && counts.ContainsKey(after)) counts[after]++;
        bool complete = false;
        if (objective is { } goal && goal.TryGetProperty("completeAt", out var completeAt))
            complete = completeAt.EnumerateObject().All(need => counts[need.Name] >= need.Value.GetInt32());
        // A dictionary keeps the mark names exactly as the wire spells them (the response policy would camel-case properties).
        return new Dictionary<string, object>
        {
            ["CropTree"] = counts["CropTree"], ["HabitatTree"] = counts["HabitatTree"], ["PendingFell"] = counts["PendingFell"],
            ["complete"] = complete,
        };
    }

    // The last 64 successful replies of one walk, keyed by requestId. Session memory only: it dies with the walk and is
    // never saved. A replay returns the same reply object, so the bytes match and nothing is applied twice.
    private sealed class LiveRequestCache
    {
        public const int Capacity = 64;
        private readonly Dictionary<string, (string BodyHash, object Reply)> entries = new(StringComparer.Ordinal);
        private readonly Queue<string> order = new();

        public object? Replay(string requestId, string bodyHash)
        {
            if (!entries.TryGetValue(requestId, out var entry)) return null;
            return entry.BodyHash == bodyHash ? entry.Reply : RequestIdReused;
        }

        public void Remember(string requestId, string bodyHash, object reply)
        {
            entries[requestId] = (bodyHash, reply);
            order.Enqueue(requestId);
            while (order.Count > Capacity) entries.Remove(order.Dequeue());
        }
    }

    private static string? LiveProposalProblem(ProposalRequest request)
    {
        static bool BadId(string? id) => id is not null && (id.Length == 0 || id.Length > MaxIdLength ||
            id.Any(c => char.IsWhiteSpace(c) || char.IsControl(c)));
        if (BadId(request.RequestId))
            return FormattableString.Invariant($"requestId must be 1-{MaxIdLength} characters without whitespace");
        if (request.Proposals.Any(p => p is not null && BadId(p.RivalOf)))
            return FormattableString.Invariant($"rivalOf must be an exact tree ID of 1-{MaxIdLength} characters");
        return null;
    }

    // The same requestId must carry the same request. Hash the parsed request, so JSON whitespace does not matter.
    private static string RequestHash(ProposalRequest request) =>
        Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(request, RequestJson)));

    // Checks that need the current walk, in order: a named walk must still be the walking one, the lease must be valid,
    // an observe-only walk refuses every mark, then a repeated requestId replays its reply. Null means "apply it".
    private object? LiveProposalGateLocked(ProposalRequest request, string? bodyHash)
    {
        int left = RemainingSecondsLocked();
        if (request.WalkId is { } walkId && (walk is null || walk.Id != walkId || walk.State != "walking"))
            return WalkChanged;
        if (left == 0 || request.LeaseId != leaseId) return InvalidLease;
        if (walk!.Live?.Mode == "observe")
            return new Notice("WalkObserveOnly", request.Planting is { Length: > 0 }
                ? "This walk is for looking only. Nothing was marked or planted."
                : walk.Live.WalkKind == "intro"
                ? "The opening walk is for looking around only. Nothing was marked."
                : "This walk is for looking only. Nothing was marked.");
        return request.RequestId is { } requestId ? walk.Requests.Replay(requestId, bodyHash!) : null;
    }

    // A live walk changes only trees of its own registered rack. Buffer stems from a neighbouring rack stay visible in the
    // snapshot but are refused, so another rack can never be edited or fill this rack's objective. This covers every mark,
    // Clear included, and contract-1 batches sent while the live walk holds the lease. A legacy walk keeps accepting any
    // exact tree ID in the woodland, as before.
    private bool OutsideLiveWalkRack(MultiAreaSessionView view, MultiAreaAreaView area) =>
        walk?.Live is not null && walk.RackIndex is int rack && view.Areas[rack].AreaId != area.AreaId;

    // The engine's resulting marks for one tree, so the 3D view never infers them. Null for an unknown tree ID.
    private static object? TreeMarksOf(MultiAreaSessionView view, string treeId)
    {
        var area = view.Areas.FirstOrDefault(a => a.Trees.Any(t => t.TreeId == treeId));
        if (area is null) return null;
        return new
        {
            cropTree = area.CropTreeIds.Contains(treeId),
            habitatTree = area.HabitatTreeIds.Contains(treeId),
            pendingFell = view.Pending.Any(order => order.TreeId == treeId),
            approvedFell = (view.Approved?.Orders ?? []).Any(order => order.Action == WorkAction.Fell && order.TreeId == treeId),
        };
    }

    // The Work Plan reason for a 3D Fell. It names the Crop Tree only when the engine's competition report ranks this tree
    // among that Crop Tree's top five competitors; otherwise it keeps the old text. It never refuses.
    private static string FellReason(MultiAreaSessionView view, string treeId, string? rivalOf)
    {
        const string plain = "Proposed in the 3D view.";
        if (rivalOf is null) return plain;
        int rack = -1;
        for (int i = 0; i < view.Areas.Count && rack < 0; i++)
            if (view.Areas[i].Trees.Any(t => t.TreeId == rivalOf && t.IsLiving)) rack = i;
        if (rack < 0 || !TopFiveOf(view, rack, rivalOf).Any(c => c.TreeId == treeId)) return plain;
        return "Competitor of " + TreeTitle(rack, rivalOf) + " (marked in 3D)";
    }

    private static IReadOnlyList<PlayerCompetitor> TopFiveOf(MultiAreaSessionView view, int rack, string treeId)
    {
        try { return PlayerCompetitionDiagnostics.Measure(MultiAreaProjection.Of(view, view.Areas[rack]), treeId).TopFive; }
        catch (P1Refusal) { return []; }
    }

    // The page's own tree title ("Rack 1 · Tree 14"): rack number, then the trailing number of the tree ID, with a P for a
    // planted tree. Mirrors treeTitle in multi/store.js.
    private static string TreeTitle(int rack, string treeId)
    {
        var digits = Regex.Match(treeId, @"(\d+)\D*$");
        string number = !digits.Success ? "?" : digits.Groups[1].Value.TrimStart('0') is { Length: > 0 } n ? n : "0";
        return "Rack " + (rack + 1).ToString(CultureInfo.InvariantCulture) + " · Tree " +
            (treeId.StartsWith("PL-", StringComparison.Ordinal) ? "P" : "") + number;
    }

    // rack-snapshot readability data, read-only. rivalsOf lists the engine's ranked top-five competitors (the same report as
    // api/multi/competition) for every living Crop Tree in the selected rack, ordinal by tree ID.
    private static Dictionary<string, object[]> RivalsOf(MultiAreaSessionView view, int rack)
    {
        var area = view.Areas[rack];
        var rivals = new Dictionary<string, object[]>(StringComparer.Ordinal);
        foreach (var crop in area.CropTreeIds.Order(StringComparer.Ordinal))
        {
            if (!area.Trees.Any(t => t.TreeId == crop && t.IsLiving)) continue;
            rivals[crop] = TopFiveOf(view, rack, crop).Select((c, i) => (object)new { treeId = c.TreeId, rank = i + 1 }).ToArray();
        }
        return rivals;
    }

    // The same whole-woodland marteloscope assessment the Tree tab shows (MultiApi.View.cs, WoodlandExtrasOf).
    private static MarteloscopeStandAssessment TreeTabAssessment(MultiAreaSessionView view, MultiSessionState? sessionState = null) =>
        CachedDisplayMarteloscope(view, sessionState);

    private sealed record LiveStandingTree(string TreeId, string AreaId, int RackIndex, bool InBuffer,
        float xM, int yM, float zM, string SpeciesId, float HeightM, float DbhCm, float CrownRadiusM, bool IsLiving,
        bool CropTree, bool HabitatTree, bool PendingFell, bool ApprovedFell, object? Form, object? Candidate,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        string? SitkaVisualForm);

    private static object? FormOf(MarteloscopeTreeAssessment? a) =>
        a is null ? null : new { timberQualityClass = a.Quality, crownVigor = a.Vigor, defectNote = a.DefectNote };

    private static object? CandidateOf(MarteloscopeTreeAssessment? a) =>
        a is null ? null : new { crop = a.IsCropCandidate, habitat = a.IsHabitatCandidate };

    // The walk part of a rack snapshot, read under the lock. Only an opening or walking walk is reported.
    private (bool ObserveOnly, object? Walk, JsonElement? Objective, object? Progress) LiveSnapshotLocked()
    {
        RemainingSecondsLocked();
        CheckOpeningLocked();
        if (walk is not { State: "opening" or "walking" } current) return (false, null, null, null);
        return (current.Live?.Mode == "observe",
            current.WithContext(new()
            {
                ["walkId"] = current.Id, ["mode"] = current.Live?.Mode, ["walkKind"] = current.Live?.WalkKind,
                ["preferences"] = current.Preferences.Wire(),
            }),
            current.Live?.Objective, current.Progress());
    }
}
