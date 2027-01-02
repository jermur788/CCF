using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

// One ranked rival of a Crop Tree, as the bridge sent it.
internal readonly struct RackRank
{
    public readonly string Id;
    public readonly int Rank;
    public RackRank(string id, int rank) => (Id, Rank) = (id, rank);
}

// The engine's candidates in the walk's rack at one reading, by tree ID.
internal sealed class RackCandidates
{
    public static readonly RackCandidates None = new(new HashSet<string>(), new HashSet<string>());
    readonly HashSet<string> crop, habitat, cropTrees, marked;
    // cropTrees, marked: the marks at that same reading, so a change in the list can be put down to them.
    public RackCandidates(HashSet<string> crop, HashSet<string> habitat, HashSet<string> cropTrees = null, HashSet<string> marked = null) =>
        (this.crop, this.habitat, this.cropTrees, this.marked) = (crop, habitat, cropTrees ?? new HashSet<string>(), marked ?? new HashSet<string>());
    public IReadOnlyCollection<string> CropIds => crop;
    public IReadOnlyCollection<string> CropTrees => cropTrees;
    public bool Marked(string id) => marked.Contains(id) || cropTrees.Contains(id);
    public bool Crop(string id) => crop.Contains(id);
    public bool Habitat(string id) => habitat.Contains(id);
}

internal enum PlantingGoal { None, OtherRack, Waiting, Elsewhere, Complete, Planned, Planted }

internal enum RackVisit { Free, First, SecondHalf, AfterThinning, FollowUp, Gap, Closing }

// A read-only answer for the entire woodland. A missing or mismatched
// answer must never be shown as zero, or as the previous draft.
internal readonly struct RackProjection
{
    internal readonly bool Waiting;
    readonly int fellCount;
    readonly string figures;

    RackProjection(bool waiting, int count, string text) =>
        (Waiting, fellCount, figures) = (waiting, count, text);

    public static RackProjection Pending => new(true, 0, null);

    public string Describe(int displayedFells) => Waiting ? "Reading the Stand Map…" :
        figures != null && displayedFells == fellCount ? figures : "Projection unavailable";

    internal static RackProjection Read(JObject reply, JObject fence)
    {
        foreach (var member in fence)
            if (!JToken.DeepEquals(member.Value, reply[member.Key])) return default;
        if (reply["fellCount"]?.Type != JTokenType.Integer || (int)reply["fellCount"] < 0) return default;
        static double Figure(JToken value) => value?.Type is JTokenType.Integer or JTokenType.Float
            ? (double)value : double.NaN;
        double before = Figure(reply["before"]?["basalAreaM2PerHa"]);
        double after = Figure(reply["after"]?["basalAreaM2PerHa"]);
        if (!double.IsFinite(before) || !double.IsFinite(after) || before < 0 || after < 0) return default;
        return new RackProjection(false, (int)reply["fellCount"],
            FormattableString.Invariant($"{before:F1}  →  {after:F1} m²/ha"));
    }
}

// One session per opt-in walk. Never carry a fence or a proposal to a new lease.
internal sealed class RackSession : IDisposable
{
    const string UrlFlag = "--ccf-bridge-url";
    const string RackFlag = "--ccf-bridge-rack";
    static readonly string[] Args = Environment.GetCommandLineArgs();
    public static bool Requested { get; } = Array.Exists(Args, arg => arg == UrlFlag || arg.StartsWith(UrlFlag + "=", StringComparison.Ordinal));
    readonly string[] arguments;
    readonly HttpMessageHandler transport;

    public RackSession() : this(Args, null) { }

    // Editor tests exercise the real request and retry path without a listener.
    internal RackSession(string[] arguments, HttpMessageHandler transport)
    {
        this.arguments = arguments;
        this.transport = transport;
        pocket = Array.IndexOf(arguments, "--ccf-tutorial-stage=pocket") >= 0;
        replicate = Array.IndexOf(arguments, "--ccf-tutorial-stage=replicate") >= 0;
    }

    readonly bool pocket, replicate;
    public RackVisit Visit { get; private set; }
    public bool Replicate => Visit == RackVisit.SecondHalf;
    public bool FirstWalk => Visit == RackVisit.First;
    // Only a registered follow-up carries the extra marking rules.
    public bool FollowUp => Visit == RackVisit.FollowUp && ObjectiveId == "s1-follow-up";
    public int Year { get; private set; }
    RackHalfBaseline earlier;
    public bool AddedCrop => FollowUp && earlier != null &&
        confirmed.Any(p => p.Value == "CropTree" && !earlier.Crop.Contains(p.Key));
    // A fell is a follow-up rival only while its earlier Crop Tree is still kept.
    // Use confirmed marks so a refusal, clear, undo or repeat walk tells the same story.
    internal bool RivalMarked => FollowUp && earlier != null && Rivals.Any(group =>
        earlier.Crop.Contains(group.Key) && confirmed.TryGetValue(group.Key, out var crop) && crop == "CropTree" &&
        group.Value.Any(id => confirmed.TryGetValue(id, out var mark) && mark == "PendingFell"));

    internal const string NewCropNote = "New Crop Tree. Compare its rivals here. On this walk, mark rivals only for earlier Crop Trees.";
    internal const string NewRivalNote = "Listed for the new Crop Tree only. On this walk, mark rivals only for earlier Crop Trees.";
    internal bool NewCrop(string id) => FollowUp && earlier != null && !earlier.Crop.Contains(id) &&
        confirmed.TryGetValue(id, out var mark) && mark == "CropTree";

    // A shared rival still belongs to the earlier crown. Its normal limits apply.
    internal string ComparisonNote(string id)
    {
        if (!FollowUp || earlier == null) return null;
        if (NewCrop(id)) return NewCropNote;
        if (!confirmed.TryGetValue(id, out var current) || current != "") return null;
        bool newRival = false;
        foreach (var group in Rivals)
        {
            if (!group.Value.Contains(id) || !confirmed.TryGetValue(group.Key, out var mark) || mark != "CropTree") continue;
            if (earlier.Crop.Contains(group.Key)) return null;
            newRival = true;
        }
        return newRival ? NewRivalNote : null;
    }

    internal bool StartedUnmarked { get; private set; }
    public bool WelcomeFirstWalk => CanMark && FirstWalk && StartedUnmarked;
    public int Rack { get; private set; }
    public bool AfterThinning { get; private set; }
    public bool ObserveOnly { get; private set; }
    public string ReadOnlyReason { get; private set; }
    public bool Approved { get; private set; }
    public bool CanMark => Ready && !Closing && !ObserveOnly && !Approved && Problem == null;
    public bool FreeWalk => !Teaching && ObjectiveId == null && !pocket && !replicate;
    public bool PlantingWalk => FreeWalk || PlantingPin != null;
    public bool CanPlant => CanMark && PlantingWalk && plantingSupported && areaId != null;
    public RackGroundPin PlantingPin { get; private set; }
    int? pinNeighbour;
    public string TargetSpeciesId { get; private set; } = "beech";
    readonly HashSet<string> atPinOrders = new(), elsewhereOrders = new();
    PlantingGoal existingGoal;
    public PlantingGoal Goal
    {
        get
        {
            if (PlantingPin == null || !Ready || Closing || Problem != null) return PlantingGoal.None;
            if (existingGoal != PlantingGoal.None) return existingGoal;
            if (!CanPlant) return PlantingGoal.None;
            if (pinNeighbour.HasValue) return PlantingGoal.OtherRack;
            if (atPinOrders.Count > 0) return PlantingGoal.Complete;
            return elsewhereOrders.Count > 0 ? PlantingGoal.Elsewhere : PlantingGoal.Waiting;
        }
    }
    bool plantingSupported;
    public bool SpotClearSupported { get; private set; }
    string areaId;
    public event Action<JToken> PlantingSnapshot;
    public event Action<JObject> PlantingConfirmed;
    public RackJournalFigures Journal { get; private set; }
    public bool HasProgress { get; private set; }
    public RackCounts Progress { get; private set; }
    public bool Complete { get; private set; }
    public bool Teaching { get; private set; }
    // The page's objective counts (targets), or null when the walk has none.
    public RackCounts? Targets { get; private set; }
    public string ObjectiveId { get; private set; }
    // Marks of the occupied rack's markable trees when the walk opened.
    public IReadOnlyDictionary<string, string> StartMarks { get; private set; } = new Dictionary<string, string>();
    // The engine's ranked rivals (rank 1 first) per living Crop Tree, from the latest matching snapshot.
    public IReadOnlyDictionary<string, IReadOnlyList<string>> Rivals { get; private set; } = new Dictionary<string, IReadOnlyList<string>>();
    // The same lists with the rank the bridge sent for each rival, for the competitor card.
    public IReadOnlyDictionary<string, IReadOnlyList<RackRank>> Ranks { get; private set; } = new Dictionary<string, IReadOnlyList<RackRank>>();
    // Every list seen on this walk, newest per tree. A Crop Tree whose mark was cleared drops out of
    // Rivals, but the guide must remember that the engine ranked nothing usable beside it.
    // A returning walk of the same step starts with the lists its earlier walks saw (RackRankMemory).
    public IReadOnlyDictionary<string, IReadOnlyList<string>> KnownRivals => knownRivals;
    readonly Dictionary<string, IReadOnlyList<string>> knownRivals = new();
    // The engine's Crop and Habitat Candidates in this rack. They change as marks are confirmed, so
    // they are read again with the rivals; a new object means a new reading.
    public RackCandidates Candidates { get; private set; } = RackCandidates.None;
    // The player's Woodland Map setting: a confirmed Crop Tree hands over the Fell can.
    public bool AutoFell { get; private set; } = true;
    // Identifies this woodland session, rack and objective, so a returning walk can find its first walk's start.
    public string StepIdentity { get; private set; }
    // The same woodland and rack in any step of the tutorial, while nothing but marks has changed there.
    public string WoodlandIdentity => stand == null || fence == null ? null : stand + "|" + fence["source"].ToString(Formatting.None);
    string stand;
    // The same, with the engine's whole source token: the woodland's content, its clocks and work count,
    // and the model versions. The engine ranks by the living trees' places and girths alone, and none of
    // those can change without a new session or a new token. Marks move only planStateRevision, which is
    // left out because it says nothing about the ranking. Null while there is nothing to be sure of.
    public string RankIdentity => string.IsNullOrEmpty(StepIdentity) || fence == null ? null :
        StepIdentity + "|" + fence["source"].ToString(Formatting.None);

    // Lists an earlier walk saw under this RankIdentity. One the engine has sent on this walk stays.
    public void Remember(IReadOnlyDictionary<string, IReadOnlyList<string>> earlier)
    {
        foreach (var pair in earlier)
            if (!knownRivals.ContainsKey(pair.Key)) knownRivals[pair.Key] = pair.Value;
    }
    public event Action<string, string> Confirmed;
    public event Action<string, string> Refreshed;
    // Notice: the Woodland Map declined a mark. Hint: why a key did nothing here. They are kept
    // apart so a refusal is never held back behind small talk.
    public event Action<string> Notice, Hint;
    // Whether the change now being confirmed came from Undo rather than from a spray.
    public bool UndoConfirmed { get; private set; }
    public event Action<string> Diagnostic;
    // A queued mark changes the suggestion overlay before the server replies.
    public int IntentVersion { get; private set; }
    public bool Sending => currentId != null || SendingPlanting;
    public bool SendingPlanting { get; private set; }
    public string RemovingOrder { get; private set; }
    readonly Dictionary<string, string> queue = new();
    readonly Dictionary<string, string> confirmed = new();
    readonly System.Threading.CancellationTokenSource edits = new();
    readonly System.Threading.CancellationTokenSource reads = new();
    // One entry per accepted click, shared with paint. Never infer ownership
    // of an order from its position or from the visible Stand Map snapshot.
    sealed class PlantingExtras
    {
        public string Shelter, SpotClear;
    }
    readonly List<(string Id, string Before, PlantingExtras Extras)> history = new();
    bool undoing;
    Guid registration;
    string currentId, currentMark;
    // Two jobs run side by side and never touch each other's state. delivery sends marks and alone
    // owns currentId, the fence and the undo history. reading refreshes rivals and candidates.
    Task delivery = Task.CompletedTask, reading = Task.CompletedTask;
    public string Problem { get; private set; }
    public bool Closing { get; private set; }
    public bool Finished { get; private set; }
    public bool Ready { get; private set; }

    HttpClient client;
    string lease;

    bool invalidLease, confirmedLease;
    public bool Superseded { get; private set; }
    bool windowClose;
    readonly System.Diagnostics.Stopwatch sinceLock = new();
    readonly System.Diagnostics.Stopwatch closingTime = new();
    const string Registration = "This walk is no longer available. Start it again from the Stand Map.";

    public void BeginClose(bool fromWindow = false)
    {
        if (Finished || Closing && (!fromWindow || windowClose)) return;
        windowClose = fromWindow;
        Closing = true;
        closingTime.Restart();
        // Let acquisition return its ID so an immediate close can unlock it.
        // A window close can also interrupt a slow menu submission.
        edits.CancelAfter(fromWindow ? 350 : 1900);
        reads.Cancel();
    }

    JObject fence;

    const string Invalid = "The Stand Map sent incomplete woodland data. Please reopen the walk from the Stand Map.";

    static void Check(bool valid)
    {
        if (!valid) throw new FormatException();
    }

    bool Configure()
    {
        string page = null;
        int? rack = null;
        bool kindSeen = false;
        foreach (string arg in arguments)
        {
            if (arg.StartsWith("--ccf-walk-kind", StringComparison.Ordinal))
            {
                if (kindSeen || arg is not ("--ccf-walk-kind=rack" or "--ccf-walk-kind=live-marking"
                    or "--ccf-walk-kind=intro" or "--ccf-walk-kind=observe"))
                {
                    Problem = "Missing, duplicate or unknown walk kind. Reopen this walk from the Stand Map.";
                    return false;
                }
                kindSeen = true;
            }
            if (arg == UrlFlag || arg == RackFlag) return false;
            if (arg.StartsWith(UrlFlag + "=", StringComparison.Ordinal))
            {
                if (page != null) return false;
                page = arg.Substring(UrlFlag.Length + 1);
            }
            if (arg.StartsWith(RackFlag + "=", StringComparison.Ordinal))
            {
                if (rack.HasValue || !int.TryParse(arg.Substring(RackFlag.Length + 1), System.Globalization.NumberStyles.None, System.Globalization.CultureInfo.InvariantCulture, out int value)) return false;
                rack = value;
            }
        }
        // Validate the literal authority before URI normalisation (no userinfo,
        // alternative numeric IP spellings, query parameters or redirects).
        if (page == null || !rack.HasValue || !Regex.IsMatch(page,
            @"\Ahttp://127\.0\.0\.1:[1-9][0-9]{0,4}/s/[0-9a-f]{64}/api/unity-bridge/\z") ||
            !Uri.TryCreate(page, UriKind.Absolute, out Uri uri)) return false;
        Rack = rack.Value;
        var handler = transport ?? new HttpClientHandler { AllowAutoRedirect = false, UseProxy = false, UseCookies = false };
        client = new HttpClient(handler) {
            BaseAddress = uri,
            Timeout = TimeSpan.FromSeconds(5), MaxResponseContentBufferSize = 8 * 1024 * 1024
        };
        client.DefaultRequestHeaders.Add("Origin", page.Substring(0, page.IndexOf("/s/", StringComparison.Ordinal)));
        return true;
    }

    // quiet: a refusal is the caller's own affair and never becomes the walk's Problem.
    async Task<JObject> Request(string route, JObject body = null, bool quiet = false, int timeoutMs = 0)
    {
        using var request = new HttpRequestMessage(body == null ? HttpMethod.Get : HttpMethod.Post, route);
        if (body != null)
        {
            request.Content = new ByteArrayContent(Encoding.UTF8.GetBytes(body.ToString(Formatting.None)));
            request.Content.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("application/json");
        }
        // Preserve the rest of the window-close budget for unlock and
        // native Player shutdown, even if Management stops responding.
        // Never interrupt the initial lock before obtaining the ID for unlock.
        bool acquiring = route == "lock" && lease == null ||
            route == "walk" && lease != null && !confirmedLease;
        using var deadline = acquiring || route == "unlock"
            ? new System.Threading.CancellationTokenSource()
            : System.Threading.CancellationTokenSource.CreateLinkedTokenSource(
                route == "proposals" ? edits.Token : reads.Token);
        if (windowClose)
        {
            // A slow frame can consume part of the window-close budget before
            // the heartbeat hands off. Still send, leaving time for unlock.
            int remaining = 900 - (int)closingTime.ElapsedMilliseconds;
            deadline.CancelAfter(route == "proposals" ? Math.Clamp(remaining, 50, 500) : 500);
        }
        else if (Closing) deadline.CancelAfter(3000);
        else if (route == "proposals") deadline.CancelAfter(1500);
        if (timeoutMs > 0) deadline.CancelAfter(timeoutMs);
        using var response = await client.SendAsync(request, deadline.Token);
        if ((int)response.StatusCode != 200)
        {
            if (quiet) throw new HttpRequestException();
            if (route == "proposals" && (int)response.StatusCode == 409)
            {
                var error = JObject.Parse(await response.Content.ReadAsStringAsync());
                string code = (string)error["refusal"]?["code"];
                if (code == "PlayerPlanStateStale") return null;
                if (code == "UnityBridgeLeaseInvalid") invalidLease = true;
                Problem = SendingPlanting && (code is "WalkChanged" or "UnityBridgeLeaseInvalid" or "PlayerSessionMismatch")
                    ? "The walk ended. Check your planting on the Stand Map." : Refusal(code);
                throw new HttpRequestException();
            }
            // A rejected renewal is final. A transport exception has no response
            // and is handled separately by RenewUntilClosing.
            if ((int)response.StatusCode == 409 && lease != null &&
                (route == "lock" || route == "unlock"))
            {
                invalidLease = true;
                Problem ??= "The Stand Map cancelled the walk or the edit lock expired.";
            }
            else if (route == "proposals" && SendingPlanting)
                Problem ??= "Planting could not be confirmed. Check the Stand Map.";
            else if (route != "unlock")
                Problem ??= route == "walk" ? Registration : "The Stand Map could not open this walk. Please try again.";
            throw new HttpRequestException();
        }
        string json = await response.Content.ReadAsStringAsync();
        return ParseReply(json);
    }

    internal static JObject ParseReply(string json)
    {
        var strict = new JsonLoadSettings { DuplicatePropertyNameHandling = DuplicatePropertyNameHandling.Error };
        if (!json.Contains("\"groundPin\"")) return JObject.Parse(json, strict);

        // A label can look like an ISO timestamp. Keep it as literal text. If only the
        // optional pin is malformed, retry without it, still rejecting duplicates elsewhere.
        JObject Load(bool omitPin)
        {
            using var reader = new WalkReader(json, omitPin);
            var result = JObject.Load(reader, strict);
            while (reader.Read()) { } // Reject trailing content, just like JObject.Parse.
            return result;
        }
        try { return Load(false); }
        catch (JsonReaderException) { return Load(true); }
    }

    sealed class WalkReader : JsonTextReader
    {
        readonly bool omitPin;

        public WalkReader(string json, bool omitPin) : base(new System.IO.StringReader(json)) => this.omitPin = omitPin;

        public override bool Read()
        {
            while (base.Read())
            {
                if (TokenType != JsonToken.PropertyName) return true;
                if (omitPin && (string)Value == "groundPin" && Path is "walk.groundPin" or "groundPin")
                {
                    Skip();
                    continue;
                }
                DateParseHandling = (string)Value == "label" && Path is "walk.groundPin.label" or "groundPin.label"
                    ? DateParseHandling.None : DateParseHandling.DateTime;
                return true;
            }
            return false;
        }
    }

    JObject LeaseBody() => new JObject { ["leaseId"] = lease };

    void Restrict(string reason)
    {
        ObserveOnly = true;
        ReadOnlyReason ??= reason;
    }

    // A client spelling never grants write access. Every handshake must
    // independently authorise the live rack, including a stale-fence refresh.
    void CheckMode(JObject walk)
    {
        if (ObserveOnly) return;
        if ((string)walk["mode"] != "mark" || (string)walk["walkKind"] != "rack")
            Restrict("The Stand Map did not allow marking on this walk");
        else if (walk.ContainsKey("observeOnly") && RackStand.Flag(walk, "observeOnly"))
            Restrict("The Stand Map opened this walk for looking only");
    }

    void StopSuperseded()
    {
        Superseded = invalidLease = true;
        Diagnostic?.Invoke("CCF_BRIDGE_SUPERSEDED");
        BeginClose();
    }

    // A replacement may be for the very same rack. Only the original walk ID counts.
    bool StillCurrent(JObject walk, string state)
    {
        string actual = (string)walk["state"];
        bool hasId = Guid.TryParseExact((string)walk["walkId"], "D", out Guid id) && id != Guid.Empty;
        if (actual is "cancelled" or "expired" or "returned" or "idle" ||
            hasId && (actual != state || registration != Guid.Empty && id != registration ||
                walk["rackIndex"]?.Type == JTokenType.Integer && (int)walk["rackIndex"] != Rack))
        {
            StopSuperseded();
            return false;
        }
        Check(hasId && actual == state && walk["rackIndex"]?.Type == JTokenType.Integer && (int)walk["rackIndex"] == Rack);
        registration = id;
        CheckMode(walk);
        return true;
    }

    async Task RenewUntilClosing()
    {
        var checkedAt = System.Diagnostics.Stopwatch.StartNew();
        while (!Closing)
        {
            await Task.Delay(50);
            if (Closing) break;
            if (sinceLock.Elapsed.TotalSeconds >= 60)
            {
                invalidLease = true;
                Problem = "The edit lock expired. Reopen this walk from the Stand Map.";
                throw new TimeoutException();
            }
            try
            {
                // A cancelled player occupies the launcher's only slot. Check during planting
                // as well as on foot, independently of the 15 second lease heartbeat.
                if (checkedAt.ElapsedMilliseconds >= (Ready ? 1000 : 350))
                {
                    if (!StillCurrent(await Request("walk", quiet: true), "walking") || Closing) break;
                    checkedAt.Restart();
                }
                if (sinceLock.Elapsed.TotalSeconds < 15) continue;
                await Lock();
                Diagnostic?.Invoke("CCF_BRIDGE_RENEWED");
            }
            catch (Exception error) when (Problem == null &&
                (error is TaskCanceledException || error is HttpRequestException))
            {
                // Retry the same lease only. Keep the quit path responsive.
                for (int tick = 0; tick < 20 && !Closing; tick++) await Task.Delay(50);
            }
        }
    }

    async Task Lock()
    {
        var reply = await Request("lock", lease == null ? new JObject() : LeaseBody());
        string id = (string)reply["leaseId"];
        Check(id != null && Regex.IsMatch(id, @"\A[0-9A-Fa-f]{64}\z") && (lease == null || id == lease));
        lease = id;
        sinceLock.Restart();
        Check((int)reply["heartbeatSeconds"] == 15 && (int)reply["expiresInSeconds"] == 60 &&
              reply["expiresAtUtc"]?.Type == JTokenType.Date);
    }

    // Keep the entire wire object, including numeric precision and exact member casing.
    static JObject ReadFence(JObject reply)
    {
        var value = (JObject)reply["fence"];
        var source = (JObject)value["source"];
        Check(value["sessionId"]?.Type == JTokenType.String && value["planStateRevision"]?.Type == JTokenType.Integer);
        foreach (string key in new[] { "domain", "experimentId", "manifestContentHash", "areaIds", "p1AlgorithmVersion", "areaModelVersion" })
            Check(source[key]?.Type == JTokenType.String);
        foreach (string key in new[] { "ecologicalYear", "annualRevision", "workRevision", "rngModelVersion",
                                      "growthModelVersion", "actionEligibleDbhThresholdMm" })
            Check(source[key]?.Type == JTokenType.Integer);
        return (JObject)value.DeepClone();
    }

    void Follow(JObject next)
    {
        // The stand itself changed, so a list ranked before that proves nothing now.
        if (fence != null && !JToken.DeepEquals(next["source"], fence["source"])) knownRivals.Clear();
        if (!JToken.DeepEquals(fence, next))
        {
            nearby.Clear();
            projection = default;
            projectionRequest++;
        }
        fence = next;
    }

    RackProjection projection;
    int projectionRequest;
    bool planRequested;
    public RackProjection Projection => Sending ? RackProjection.Pending : projection;

    // First read on opening Work Plan, then once after a batch of marks.
    // The edit queue and the lease never wait for this optional read.
    public void ReadPlan()
    {
        planRequested = true;
        if (!Ready || Closing || Sending || projection.Waiting) return;
        projection = RackProjection.Pending;
        _ = ProjectPlan(fence, ++projectionRequest);
    }

    async Task ProjectPlan(JObject asked, int request)
    {
        RackProjection answer = default;
        try
        {
            var reply = await Request("../multi/plan/projection", new JObject { ["fence"] = asked },
                quiet: true, timeoutMs: 3000);
            answer = RackProjection.Read(reply, asked);
        }
        catch (Exception)
        {
            // Older hosts, cancellation and unreadable replies affect this card only.
        }
        if (!Closing && request == projectionRequest) projection = answer;
    }

    internal static string Refusal(string code) => code switch {
        "RequestIdReused" or "PlayerSourceStale" => "Check the Work Plan and reopen this rack.",
        "OutsideWalkRack" => "Choose ground in the rack where you started.",
        "PlantTooCloseToAdult" => "Too close to a living tree.",
        "PlantSpacingTooClose" => "Too close to another sapling.",
        "Phase2SpeciesUnknown" => "You can’t plant this species here.",
        "Phase2PointOutsideArea" or "Phase2PointWithoutGroundCell" or "Phase2CoordinatesInvalid" =>
            "Choose another spot on the ground.",
        "Phase2DuplicateOrder" => "That spot is already in the Work Plan.",
        "PlantingNotFromWalk" => "Remove earlier plantings on the Stand Map.",
        "UnknownWorkOrder" => "That planting is no longer in the draft.",
        "ShelterNoTarget" => "There’s no sapling here to shelter.",
        "ShelterAlreadyPresent" => "This sapling already has a shelter.",
        "HabitatTreeRetained" => "Habitat Trees are protected. Clear the white triangle first.",
        "CropTreeRetained" => "This is a Crop Tree. Clear the blue ring before marking it to fell.",
        "CropAlreadyPlannedForFell" or "HabitatAlreadyPlannedForFell" => "Clear the orange slashes first.",
        "HabitatAlreadyPlannedForPrune" => "Remove the pruning order on the Stand Map first.",
        "WorkDuplicateTreeId" => "This tree already has a Fell or Prune order.",
        "UnknownTreeId" or "WorkTreeNotLive" => "Only living trees in this rack can be marked.",
        "NothingToClear" => "No mark to clear.",
        "WorkPlanAlreadyApproved" => "The Work Plan is approved. Change it on the Stand Map.",
        "WalkObserveOnly" => "This walk is for looking only.",
        "UnityBridgeLeaseInvalid" or "WalkChanged" or "PlayerSessionMismatch" =>
            "The Stand Map ended this walk. Confirmed marks stay in the draft.",
        _ => "The Stand Map declined the change. Check the draft Work Plan."
    };

    internal static string Mark(JToken tree) =>
        RackStand.Flag(tree, "approvedFell") ? "ApprovedFell" :
        RackStand.Flag(tree, "pendingFell") ? "PendingFell" :
        RackStand.Flag(tree, "habitatTree") ? "HabitatTree" :
        RackStand.Flag(tree, "cropTree") ? "CropTree" : "";

    void ReadProgress(JObject data)
    {
        HasProgress = data["progress"] is JObject;
        if (!HasProgress) return;
        var progress = (JObject)data["progress"];
        Progress = new RackCounts((int)progress["CropTree"], (int)progress["HabitatTree"], (int)progress["PendingFell"]);
        Complete = RackStand.Flag(progress, "complete");
    }

    // Pending marks and planting never spend cash or time, or alter deadwood. A plan
    // revision alone does not invalidate this optional, woodland-wide reading.
    async Task ReadJournal(JObject asked)
    {
        try
        {
            var reply = await Request("rack-map-summary", quiet: true, timeoutMs: 3000);
            if (!Closing && JToken.DeepEquals(asked, reply["fence"]) &&
                JToken.DeepEquals(asked["source"], fence["source"]))
                Journal = RackJournalFigures.Read(reply);
        }
        catch (Exception) { /* Older servers and failed reads leave just these figures out. */ }
    }

    async Task<JObject> Snapshot(bool refresh = false)
    {
        var data = await Request($"rack-snapshot?rack={Rack}&bufferM=25");
        var next = ReadFence(data);
        Check((int)data["rack"]["index"] == Rack && (float)data["bufferM"] == 25);
        if (refresh) Check(JToken.DeepEquals(next["sessionId"], fence["sessionId"]));
        if (data["walk"] is JObject walk)
        {
            if (Guid.TryParse((string)walk["walkId"], out var id) && id != registration)
            {
                StopSuperseded();
                throw new OperationCanceledException();
            }
            Check((Guid)walk["walkId"] == registration);
            CheckMode(walk);
        }
        else if (data["walk"]?.Type == JTokenType.Null)
        {
            StopSuperseded();
            throw new OperationCanceledException();
        }
        else Check(ObserveOnly && !data.ContainsKey("walk"));
        AutoFell = ReadAutoFell(data["walk"]);
        Approved = RackStand.Flag(data, "workPlanApproved");
        if (Approved) { ObserveOnly = true; ReadOnlyReason = "Work Plan already approved"; }
        else if (!ObserveOnly && data.ContainsKey("observeOnly") && RackStand.Flag(data, "observeOnly"))
            Restrict("The Stand Map opened this walk for looking only");
        string previous = ObjectiveId;
        ReadObjective(data["objective"] as JObject);
        int year = (int)next["source"]["ecologicalYear"];
        if (refresh) Check(previous == ObjectiveId && Year == year);
        Year = year;
        bool newSource = !refresh || !JToken.DeepEquals(fence["source"], next["source"]);
        Follow(next);
        if (!refresh)
        {
            if (data["rack"]["areaId"] is { Type: JTokenType.String } area && !string.IsNullOrWhiteSpace((string)area))
                areaId = (string)area;
            if ((!ObserveOnly || Approved) && areaId != null && !pocket && !replicate)
                await ReadPlantingAccess(data);
        }
        if (PlantingPin != null)
        {
            // Drafts are rack-local. Read the waymark’s own fenced snapshot without moving edit access.
            var target = data;
            if (pinNeighbour is int neighbour)
                target = refresh ? await ReadNeighbour(neighbour) :
                    prefetched.FirstOrDefault(r => (int?)r?["rack"]?["index"] == neighbour);
            ReadPlantingGoal(target);
            if (Approved && existingGoal == PlantingGoal.None) PlantingPin = null;
        }
        // A completed, approved plan stays read-only even when it shows the return prompt.
        if (ObjectiveId is "s1-after-thinning" or "s1-closing" || ObjectiveId == "s1-gap" && PlantingPin == null)
            Restrict("Look only");
        if (!refresh)
        {
            Visit = Approved && existingGoal != PlantingGoal.None ? RackVisit.Free :
                ResolveVisit(ObjectiveId, Rack, Year, ObserveOnly, pocket, replicate);
            if (ObjectiveId == null && Year == 4 && Rack is 0 or 1 &&
                (int?)data["stand"]?["rackCount"] == 2 && await StarterWoodland(next))
                Visit = RackVisit.FollowUp;
        }
        AfterThinning = Visit == RackVisit.AfterThinning;
        Teaching = Visit != RackVisit.Free;
        if (Teaching && ObserveOnly) ReadOnlyReason = "Look only   ·   No marking";
        if (newSource)
        {
            Journal = null;
            _ = ReadJournal(next);
        }
        ReadProgress(data);
        ReadRivalsOf(data);
        ReadCandidates(data);
        var marks = new Dictionary<string, string>();
        foreach (var tree in (JArray)data["trees"])
        {
            if (RackStand.Flag(tree, "inBuffer") || (int)tree["rackIndex"] != Rack ||
                !RackStand.Flag(tree, "isLiving") || RackStand.Number(tree, "heightM") < RackPaintMarks.MinimumMarkableStem)
                continue;
            marks.Add(RackStand.Text(tree, "treeId"), Mark(tree));
        }
        if (refresh) Check(marks.Count == confirmed.Count && marks.Keys.All(confirmed.ContainsKey));
        else
        {
            StartMarks = new Dictionary<string, string>(marks);
            StartedUnmarked = marks.Values.All(mark => mark == "");
            stand = $"{(string)fence["sessionId"]}|{(string)data["rack"]["areaId"]}";
            StepIdentity = $"{stand}|{ObjectiveId}";
            // Remember the original framework across retries of this review only.
            // PlayerPrefs is a guide aid, never an input to the simulation.
            if (FollowUp && !ObserveOnly) earlier = RackHalfMemory.Recall(RankIdentity, StartMarks);
        }
        foreach (var pair in marks)
        {
            bool changed = refresh && confirmed[pair.Key] != pair.Value;
            confirmed[pair.Key] = pair.Value;
            if (changed)
            {
                history.Clear();
                Refreshed?.Invoke(pair.Key, pair.Value);
            }
        }
        if (refresh)
        {
            if (areaId != null) Check((string)data["rack"]["areaId"] == areaId);
            PlantingSnapshot?.Invoke(data["plannedPlanting"]);
        }
        return data;
    }

    // One metre (two minimum planting spacings) is guidance only.
    bool AtWaymark(float x, float z)
    {
        float dx = x - PlantingPin.Point.x, dz = z - PlantingPin.Point.y;
        return dx * dx + dz * dz <= 1f;
    }

    // Rebuild on every authoritative snapshot. Only this visit's orders belong in Undo.
    void ReadPlantingGoal(JObject data)
    {
        existingGoal = PlantingGoal.None;
        atPinOrders.Clear();
        elsewhereOrders.Clear();
        if (data == null) return;
        string targetArea = (string)data["rack"]["areaId"];
        bool Near(JObject plant) => AtWaymark(RackStand.Number(plant, "xM"), RackStand.Number(plant, "zM"));
        if (data["plannedPlanting"] is JArray orders)
            foreach (var order in orders.OfType<JObject>())
            {
                if ((string)order["kind"] != "Plant" || (string)order["speciesId"] != TargetSpeciesId ||
                    (string)order["areaId"] != targetArea || (string)order["state"] is not ("pending" or "approved")) continue;
                string id = RackStand.Text(order, "orderId");
                if (!Approved && !pinNeighbour.HasValue && PlantingIndex(id) >= 0)
                    (Near(order) ? atPinOrders : elsewhereOrders).Add(id);
                else if (Near(order)) existingGoal = PlantingGoal.Planned;
            }
        // The bridge includes only living, active planted juveniles, never natural regeneration.
        if (data["plantedSaplings"] is JArray saplings && saplings.OfType<JObject>().Any(plant =>
            RackSaplings.EngineId((string)plant["species"]) == TargetSpeciesId && Near(plant)))
            existingGoal = PlantingGoal.Planted;
    }

    internal static bool OffersPlantingGoal(int year, string id, bool eligibleRack, bool validPin) =>
        eligibleRack && year >= 8 && validPin &&
        id is not ("s1-pocket" or "s1-replicate" or "s1-walk-mark" or "s1-after-thinning" or "s1-follow-up" or "s1-closing");

    async Task ReadPlantingAccess(JObject data)
    {
        RackGroundPin pin = null;
        if (data["walk"]?["groundPin"] is JObject target)
        {
            var others = Array.Empty<JObject>();
            // A pin can point across the boundary. Reuse the same fenced scenery
            // that will draw it, without granting edits outside the starting rack.
            if (target["rackId"]?.Type == JTokenType.String && (string)target["rackId"] != areaId &&
                data["stand"]?["rackCount"]?.Type == JTokenType.Integer)
            {
                others = await ReadScenery((int)data["stand"]["rackCount"]);
                prefetched = others;
                var match = others.FirstOrDefault(r => (string)r?["rack"]?["areaId"] == (string)target["rackId"]);
                pinNeighbour = (int?)match?["rack"]?["index"];
            }
            pin = RackGroundPin.Read(data, others);
        }
        // Approval can show an existing result but never enables the spade or marking.
        bool eligible = !ObserveOnly || Approved && (string)data["walk"]?["walkKind"] == "rack";
        bool guided = OffersPlantingGoal(Year, ObjectiveId, eligible, pin != null);
        // Only the complete Stage 4 lesson changes the legacy waymark. Compare tokens
        // without coercion so malformed or future lesson data cannot interrupt a walk.
        if (guided && JToken.DeepEquals(data["walk"]?["lesson"], new JObject {
            ["id"] = "s1-04-expanding-light", ["stage"] = 4, ["plantSpeciesId"] = "sessile-oak"
        })) TargetSpeciesId = "sessile-oak";
        if (Approved)
        {
            if (guided) PlantingPin = pin;
            return;
        }
        if (!FreeWalk && !guided) return;
        try
        {
            var status = await Request("status", quiet: true, timeoutMs: 1200);
            plantingSupported = IsTrue(status["draftPlanting"]) && IsTrue(status["draftPlantingRemoval"]);
            SpotClearSupported = plantingSupported && IsTrue(status["draftSpotClear"]);
            if (plantingSupported && guided) PlantingPin = pin;
        }
        catch (Exception) { /* An older or unreachable status route must leave marking available. */ }
    }

    // The free-play Replica has exactly the same tree IDs, recipe and manifest.
    // Only the Woodland Map view distinguishes it. Match the map's starter check
    // and reject a view for another session, year or draft.
    async Task<bool> StarterWoodland(JObject snapshotFence)
    {
        try
        {
            var data = await Request("../multi/view", quiet: true);
            if (data["view"] is not JObject view || data["recipe"] is not JObject recipe ||
                data["experimentBadge"]?.Type != JTokenType.String ||
                ((string)data["experimentBadge"]).StartsWith("Scenario 1 Replica", StringComparison.Ordinal) ||
                (bool?)data["economyEnabled"] != false) return false;
            foreach (var field in snapshotFence)
                if (!JToken.DeepEquals(view[field.Key], field.Value)) return false;
            return recipe["presetId"]?.Type == JTokenType.Null &&
                (int?)recipe["widthM"] == 40 && (int?)recipe["lengthM"] == 40 && (int?)recipe["laneCount"] == 2 &&
                (int?)recipe["startAgeYears"] == 25 && (int?)recipe["stemsPerHa"] == 1800 &&
                (int?)recipe["seed"] == 20261130 && (string)recipe["speciesMix"] == "PureSitka" &&
                (int?)recipe["oakPercent"] == 0 && (int?)recipe["beechPercent"] == 0;
        }
        catch (Exception)
        {
            Diagnostic?.Invoke("CCF_STARTER_VIEW_UNAVAILABLE");
            return false;
        }
    }

    internal static RackVisit ResolveVisit(string id, int rack, int year, bool observe, bool pocket, bool replicate) => id switch
    {
        "s1-pocket" when rack == 0 && year == 0 && !observe && !replicate => RackVisit.First,
        "s1-replicate" when rack == 0 && year == 0 && !observe && !pocket => RackVisit.SecondHalf,
        "s1-after-thinning" when (rack == 1 && year == 0 || year == 4) && observe => RackVisit.AfterThinning,
        "s1-follow-up" when year == 4 => RackVisit.FollowUp,
        "s1-gap" when year >= 8 && observe => RackVisit.Gap,
        "s1-closing" when observe => RackVisit.Closing,
        _ => RackVisit.Free
    };

    void ReadObjective(JObject objective)
    {
        ObjectiveId = (string)objective?["id"];
        if (objective?["targets"] is not JObject counts) { Targets = null; return; }
        int Count(string mark) => counts[mark]?.Type == JTokenType.Integer ? (int)counts[mark] : 0;
        Targets = new RackCounts(Count("CropTree"), Count("HabitatTree"), Count("PendingFell"));
    }

    // rivalsOf is display data: the engine's top-five competitors for each living Crop Tree.
    void ReadRivalsOf(JObject data)
    {
        if (data["rivalsOf"] is not JObject rivals) return;
        var next = new Dictionary<string, IReadOnlyList<string>>();
        var ranks = new Dictionary<string, IReadOnlyList<RackRank>>();
        foreach (var pair in rivals)
            if (pair.Value is JArray ranked)
            {
                var list = ranked.OfType<JObject>().Where(r => r["treeId"]?.Type == JTokenType.String)
                    .OrderBy(r => r["rank"]?.Type == JTokenType.Integer ? (int)r["rank"] : int.MaxValue)
                    .Select((r, i) => new RackRank((string)r["treeId"], r["rank"]?.Type == JTokenType.Integer ? (int)r["rank"] : i + 1))
                    .ToList();
                ranks[pair.Key] = list;
                knownRivals[pair.Key] = next[pair.Key] = list.Select(r => r.Id).ToList();
            }
        Rivals = next;
        Ranks = ranks;
    }

    // Candidate flags are display data too, so an odd one is only a missing hint.
    readonly Dictionary<int, RackCandidates> nearby = new();
    int[] neighbours = Array.Empty<int>();

    public RackCandidates CandidatesFor(int rack) => rack == Rack ? Candidates :
        nearby.TryGetValue(rack, out var suggestions) ? suggestions : RackCandidates.None;

    // A plan, a Crop designation or a lift count alone gives no cut height.
    // The stand owns the schedule. Never infer it from the visible green crown.
    internal static bool HasLift(JObject tree) =>
        tree["pruningLifts"]?.Type == JTokenType.Integer && (double)tree["pruningLifts"] > 0;

    internal static float PrunedHeight(JObject tree)
    {
        bool executed = HasLift(tree) ||
            tree["pruned"]?.Type == JTokenType.Boolean && (bool)tree["pruned"] ||
            tree["isPruned"]?.Type == JTokenType.Boolean && (bool)tree["isPruned"];
        var value = tree["crownBaseHeightM"];
        if (!executed || value?.Type is not (JTokenType.Integer or JTokenType.Float)) return 0;
        float metres = (float)value;
        return float.IsFinite(metres) && metres > 0 ? metres : 0;
    }

    internal static Dictionary<string, float> PrunedHeights(JObject reply, JObject fence, ISet<string> lifted = null)
    {
        if (fence == null || reply?["stage4"] is not JObject state || state["areas"] is not JArray areas)
            return null;
        foreach (var field in fence)
            if (!JToken.DeepEquals(state[field.Key], field.Value)) return null;

        var heights = new Dictionary<string, float>();
        foreach (var area in areas)
            if (area is JObject rack && rack["trees"] is JArray trees)
                foreach (var item in trees)
                    if (item is JObject tree && tree["treeId"]?.Type == JTokenType.String)
                    {
                        // Tree Info needs only the recorded lift. Branch geometry also needs a measured height.
                        if (HasLift(tree)) lifted?.Add((string)tree["treeId"]);
                        float metres = PrunedHeight(tree);
                        if (metres > 0) heights[(string)tree["treeId"]] = metres;
                    }
        return heights;
    }

    // A rack snapshot has marks but no completed lifts. Read the matching
    // stand once on entry, including pruned neighbours in the tree buffer.
    internal async Task<Dictionary<string, float>> ReadPrunedHeights(ISet<string> lifted)
    {
        var asked = fence;
        if ((long?)asked?["source"]?["workRevision"] == 0) return null;
        try
        {
            var data = await Request("../multi/view", quiet: true, timeoutMs: 1500);
            if (Closing || !JToken.DeepEquals(asked, fence)) return null;
            var heights = PrunedHeights(data, asked, lifted);
            if (heights != null) return heights;
        }
        catch (Exception) { /* Optional scenery must not interrupt a walk. */ }
        if (!Closing) Diagnostic?.Invoke("CCF_PRUNING_VIEW_UNAVAILABLE");
        return null;
    }

    // Start these reads while Unity is planting the buffered trees. The registered
    // snapshot alone controls the lease, objectives, ranks, preferences and marks.
    JObject[] prefetched;
    public Task<JObject[]> ReadScenery(int rackCount)
    {
        if (prefetched != null)
        {
            var result = prefetched;
            prefetched = null;
            return Task.FromResult(result);
        }
        // RackGround spans the stand, even where the 25 m tree buffer ends.
        neighbours = Enumerable.Range(0, rackCount).Where(i => i != Rack).ToArray();
        return Task.WhenAll(neighbours.Select(ReadNeighbour));
    }

    async Task<JObject> ReadNeighbour(int rack)
    {
        var asked = fence;
        try
        {
            for (int attempt = 0; attempt < 2 && !Closing; attempt++)
            {
                var data = await Request($"rack-snapshot?rack={rack}&bufferM=0", quiet: true, timeoutMs: 750);
                if (Closing || !JToken.DeepEquals(asked, fence)) return null;
                if (data["fence"] is not JObject) break;
                if (!JToken.DeepEquals(data["fence"], asked)) continue;
                if ((int?)data["rack"]?["index"] != rack || data["rack"]["areaId"]?.Type != JTokenType.String ||
                    data["trees"] is not JArray || !RackMaps.ValidFootprint(data["rack"])) break;
                nearby[rack] = Suggestions(data, rack);
                return data;
            }
        }
        catch (Exception) { /* A missing display layer cannot invalidate the walk. */ }
        if (!Closing) UnityEngine.Debug.Log($"CCF_NEIGHBOUR_UNAVAILABLE rack={rack + 1}");
        return null;
    }

    void ReadCandidates(JObject data) => Candidates = Suggestions(data, Rack);

    static RackCandidates Suggestions(JObject data, int rack)
    {
        if (data["trees"] is not JArray trees) return RackCandidates.None;
        var crop = new HashSet<string>();
        var habitat = new HashSet<string>();
        var cropTrees = new HashSet<string>();
        var marked = new HashSet<string>();
        foreach (var tree in trees.OfType<JObject>())
        {
            if (tree["treeId"]?.Type != JTokenType.String || IsTrue(tree["inBuffer"]) ||
                (int?)tree["rackIndex"] != rack || !IsTrue(tree["isLiving"])) continue;
            if (IsTrue(tree["cropTree"])) cropTrees.Add((string)tree["treeId"]);
            if (IsTrue(tree["habitatTree"]) || IsTrue(tree["pendingFell"]) || IsTrue(tree["approvedFell"])) marked.Add((string)tree["treeId"]);
            if (tree["candidate"] is not JObject candidate) continue;
            if (IsTrue(candidate["crop"])) crop.Add((string)tree["treeId"]);
            if (IsTrue(candidate["habitat"])) habitat.Add((string)tree["treeId"]);
        }
        return new RackCandidates(crop, habitat, cropTrees, marked);
    }

    static bool IsTrue(JToken value) => value?.Type == JTokenType.Boolean && (bool)value;

    // Only a real "false" turns the hand-over off. Missing, null or malformed settings keep the
    // default, as the Woodland Map does, and never stop the walk.
    internal static bool ReadAutoFell(JToken walk) =>
        !(walk is JObject w && w["preferences"] is JObject preferences &&
            preferences["autoSwitchToFellAfterCropMark"] is { Type: JTokenType.Boolean } value && !(bool)value);

    // A new Crop Tree has no rivals in the snapshot the walk opened with, and every confirmed mark
    // can change the engine's candidates. Read the same rack snapshot again, as the Woodland Map
    // does, and keep its rivals and candidates only when the fence still matches, so marks, fence
    // and undo history are never touched by this read. The player can go on marking while it
    // travels, and it may come back before or after the answer to the next mark.
    bool rivalsWanted;
    // The rivals and candidates on screen are older than the last confirmed mark.
    public bool ReadingOwed => rivalsWanted;
    internal bool ReadingRivals => !reading.IsCompleted;

    // Ask again while the walk is idle. Never ends or troubles the walk.
    public void RequestRivals()
    {
        if (!Ready) return;
        rivalsWanted = true;
        StartReading();
    }

    // One reading at a time, and none begins while a mark travels: the mark would only make it old.
    void StartReading()
    {
        if (rivalsWanted && !Closing && Problem == null && !Sending && reading.IsCompleted) reading = ReadRivals();
    }

    async Task ReadRivals()
    {
        JObject asked;
        do
        {
            asked = fence;
            try
            {
                var data = await Request($"rack-snapshot?rack={Rack}&bufferM=25", quiet: true);
                if (JToken.DeepEquals(data["fence"], fence))
                {
                    ReadRivalsOf(data);
                    ReadCandidates(data);
                    await Task.WhenAll(neighbours.Select(ReadNeighbour));
                    if (JToken.DeepEquals(data["fence"], fence)) rivalsWanted = false;
                }
            }
            catch (Exception)
            {
                // A missed read only delays the rival hints. It never ends or troubles the walk.
            }
            // Overtaken by a mark of this walk: ask again now. Any other miss waits for RequestRivals,
            // so a bridge that cannot answer is not asked in a loop.
        } while (rivalsWanted && !Closing && Problem == null && !Sending && !JToken.DeepEquals(asked, fence));
    }

    public string Intended(string id, string fallback) =>
        queue.TryGetValue(id, out var intent) ? intent : currentId == id ? currentMark : fallback;

    // Aimed lift can select an earlier planting without undoing later paint.
    // The visit history contains only orders accepted during this walk.
    int PlantingIndex(string order) => history.FindLastIndex(change => change.Extras != null && change.Id == order);

    internal bool Sheltered(string order) =>
        history.Any(change => change.Id == order && change.Extras?.Shelter != null);

    internal bool SpotCleared(string order) =>
        history.Any(change => change.Id == order && change.Extras?.SpotClear != null);

    JObject Removal(string order) => new() { ["kind"] = "Remove", ["areaId"] = areaId, ["orderId"] = order };

    public bool Lift(string order)
    {
        if (!CanPlant || Sending || PlantingIndex(order) < 0) return false;
        delivery = Deliver(new JArray(Removal(order)));
        return true;
    }

    public void Undo()
    {
        if (!CanMark) return;
        if (Sending) { Hint?.Invoke("Wait for the Stand Map to answer before undoing."); return; }
        if (history.Count == 0) { Hint?.Invoke("No change to undo in this walk."); return; }
        var last = history[^1];
        if (last.Extras != null)
        {
            Lift(last.Id);
            return;
        }
        undoing = true;
        Propose(last.Id, last.Before);
    }

    // A follow-up is a review of the existing framework. The engine already filters
    // crop suggestions against retained neighbours. Never infer a gap from diameter,
    // a circle drawn by the Lens, or a stale suggestion after a mark.
    internal string MarkHint(string id, string mark)
    {
        if (undoing) return null;
        if (Replicate && StartMarks.TryGetValue(id, out var initial) && initial == "HabitatTree")
            return "Keep the earlier Habitat Tree. Choose another tree in this half.";
        if (!FollowUp) return null;
        // Keep the entry baseline intact for Undo and repeat visits. Restoring an
        // original Crop Tree does not use this visit's one additional choice.
        if (mark == "CropTree")
        {
            if (earlier.Crop.Contains(id)) return null;
            if (AddedCrop) return "You’ve added one Crop Tree. Clear that choice first to change it.";
            if (earlier.Habitat.Contains(id) || confirmed[id] == "HabitatTree") return null;
            if (ReadingOwed) return "Wait for the Stand Map to update its suggestions.";
            if (!Candidates.Crop(id) || confirmed[id] != "")
                return "Choose an unmarked tree suggested in a gap, or leave things as they are.";
        }
        // The bridge decides whether an existing mark can become a felling order.
        if (mark == "PendingFell" && confirmed[id] == "")
        {
            var groups = Rivals.Where(pair => earlier.Crop.Contains(pair.Key) &&
                confirmed.TryGetValue(pair.Key, out var current) && current == "CropTree" && pair.Value.Contains(id));
            if (!groups.Any()) return ComparisonNote(id) ?? "Use F near an earlier Crop Tree to compare its ranked rivals.";
            if (groups.All(pair => pair.Value.Count(r => confirmed.TryGetValue(r, out var m) && m == "PendingFell") >= 2))
                return "Two rivals are already marked here. Check another crown or leave it there.";
        }
        return null;
    }

    public bool Propose(string id, string mark)
    {
        if (!CanMark || SendingPlanting || !confirmed.ContainsKey(id)) return false;
        if (MarkHint(id, mark) is string reason) { Hint?.Invoke(reason); return false; }
        queue[id] = mark;
        IntentVersion++;
        if (!Sending) delivery = Deliver();
        return true;
    }

    readonly System.Diagnostics.Stopwatch sincePlanting = new();
    float lastPlantX, lastPlantZ;

    public bool Plant(string species, float x, float z, bool shelter = false, bool spotClear = false)
    {
        if (!CanPlant || Sending || species is not ("sessile-oak" or "beech") ||
            !float.IsFinite(x) || !float.IsFinite(z)) return false;
        // A fast reply can arrive between clicks. Allow a little hand movement
        // without blocking an immediate click on a different spot.
        if (sincePlanting.IsRunning && sincePlanting.ElapsedMilliseconds < 550 &&
            Math.Abs(x - lastPlantX) < .05f && Math.Abs(z - lastPlantZ) < .05f) return false;
        JObject AtSpot(string kind) => new() { ["kind"] = kind, ["areaId"] = areaId, ["xM"] = x, ["zM"] = z };
        var plant = AtSpot("Plant");
        plant["speciesId"] = species;
        var items = new JArray(plant);
        if (shelter) items.Add(AtSpot("Shelter"));
        if (spotClear && SpotClearSupported) items.Add(AtSpot("SpotClear"));
        delivery = Deliver(items);
        return true;
    }

    // Only one proposal uses the current fence. While it travels the latest
    // intention for each tree wins, without ever changing visible paint.
    async Task Deliver(JArray planting = null)
    {
        try
        {
            if (planting != null)
            {
                SendingPlanting = true;
                RemovingOrder = (string)planting[0]["orderId"];
                if (RemovingOrder != null) await LiftGroup(RemovingOrder);
                else await AddGroup(planting);
            }
            while (queue.Count > 0 && !ObserveOnly && !invalidLease && Problem == null)
            {
                edits.Token.ThrowIfCancellationRequested();
                var item = queue.First();
                queue.Remove(item.Key);
                currentId = item.Key;
                currentMark = item.Value;
                await SendGesture(item.Key, item.Value);
                undoing = false;
                currentId = null;
                IntentVersion++;
            }
        }
        catch (Exception error)
        {
            // Keep the failure category for verification without exposing request data.
            Diagnostic?.Invoke("CCF_BRIDGE_DELIVERY_STOP " + error.GetType().Name);
            Problem ??= "A change could not be confirmed. Check the draft on the Stand Map.";
            BeginClose();
        }
        finally
        {
            currentId = null;
            SendingPlanting = false;
            RemovingOrder = null;
        }
        StartReading();
        if (planRequested) ReadPlan();
    }

    // Refused removals have a null orderId. The position in planting.results
    // identifies the request, even if the top-level mark results are empty.
    internal static JObject PlantingResult(JObject reply, int index, int count)
    {
        var section = (JObject)reply["planting"];
        var results = (JArray)section["results"];
        Check(results.Count == count);
        int accepted = results.Count(item => RackStand.Flag(item, "accepted"));
        Check((int)section["accepted"] == accepted && (int)section["rejected"] == count - accepted);
        return (JObject)results[index];
    }

    async Task<JObject[]> SendPlanting(JArray items)
    {
        for (int attempt = 0; attempt < 2; attempt++)
        {
            var body = LeaseBody();
            body["walkId"] = registration.ToString("D");
            body["requestId"] = Guid.NewGuid().ToString("D");
            body["fence"] = fence;
            body["planting"] = items;
            JObject reply;
            try { reply = await Request("proposals", body); }
            catch (Exception ex) when (Problem == null && !Closing &&
                (ex is TaskCanceledException || ex is HttpRequestException))
            {
                // A slow Stand Map may already have planted the tree. Give its
                // exact replay more time, still linked to the walk's exit token.
                reply = await Request("proposals", body, timeoutMs: 4000);
            }
            if (reply == null)
            {
                if (attempt != 0 || Closing) throw new FormatException();
                await Snapshot(true);
                if (!CanPlant || RemovingOrder != null && PlantingIndex(RemovingOrder) < 0) return null;
                continue;
            }
            Check(JToken.DeepEquals(reply["requestId"], body["requestId"]));
            var results = new JObject[items.Count];
            var ids = new HashSet<string>();
            for (int i = 0; i < items.Count; i++)
            {
                var item = items[i];
                var result = results[i] = PlantingResult(reply, i, items.Count);
                Check((string)result["kind"] == (string)item["kind"] && (string)result["areaId"] == areaId);
                if (!RackStand.Flag(result, "accepted")) continue;
                string id = RackStand.Text(result, "orderId");
                Check(ids.Add(id));
                if ((string)item["kind"] == "Remove") Check(id == (string)item["orderId"]);
                else Check((string)result["speciesId"] == (string)item["speciesId"] &&
                    RackStand.Number(result, "xM") == (float)item["xM"] &&
                    RackStand.Number(result, "zM") == (float)item["zM"]);
            }
            var next = ReadFence(reply);
            Check(JToken.DeepEquals(next["sessionId"], fence["sessionId"]));
            Follow(next);
            return results;
        }
        throw new FormatException();
    }

    async Task AddGroup(JArray items)
    {
        var results = await SendPlanting(items);
        if (results == null) return;
        var plant = results[0];
        if (!RackStand.Flag(plant, "accepted"))
        {
            // The server continues after a refusal. A shelter might even
            // have landed on an earlier sapling. Revert only our new IDs.
            var cleanup = new JArray();
            foreach (var extra in results.Skip(1))
                if (RackStand.Flag(extra, "accepted")) cleanup.Add(Removal((string)extra["orderId"]));
            if (cleanup.Count > 0)
            {
                var removed = await SendPlanting(cleanup);
                Check(removed != null && removed.All(r => RackStand.Flag(r, "accepted")));
            }
            Notice?.Invoke(Refusal((string)plant["code"]));
            return;
        }

        string order = (string)plant["orderId"];
        var extras = new PlantingExtras();
        var refused = new List<string>();
        foreach (var extra in results.Skip(1))
        {
            bool shelter = (string)extra["kind"] == "Shelter";
            if (!RackStand.Flag(extra, "accepted"))
                refused.Add(shelter ? "No browse shelter was added." : "Undergrowth clearing was not added.");
            else if (shelter) extras.Shelter = (string)extra["orderId"];
            else extras.SpotClear = (string)extra["orderId"];
        }
        lastPlantX = (float)plant["xM"];
        lastPlantZ = (float)plant["zM"];
        sincePlanting.Restart();
        history.Add((order, null, extras));
        if (PlantingPin != null && (string)plant["speciesId"] == TargetSpeciesId)
            (AtWaymark(lastPlantX, lastPlantZ) ? atPinOrders : elsewhereOrders).Add(order);
        PlantingConfirmed?.Invoke(plant);
        if (refused.Count > 0) Notice?.Invoke("Planting added. " + string.Join(" ", refused));
    }

    async Task LiftGroup(string order)
    {
        var extras = history[PlantingIndex(order)].Extras;
        // A refused removal does not stop a batch. Wait for the extras
        // before removing the plant so a refusal leaves a retryable draft.
        bool changed = false;
        foreach (var id in new[] { extras.Shelter, extras.SpotClear, order })
        {
            if (id == null) continue;
            var results = await SendPlanting(new JArray(Removal(id)));
            if (results == null) return;
            var result = results[0];
            if (!RackStand.Flag(result, "accepted"))
            {
                if (changed) await Snapshot(true);
                Notice?.Invoke(Refusal((string)result["code"]));
                return;
            }
            changed = true;
            if (id == extras.Shelter) extras.Shelter = null;
            else if (id == extras.SpotClear) extras.SpotClear = null;
            else
            {
                sincePlanting.Reset();
                history.RemoveAt(PlantingIndex(order));
                atPinOrders.Remove(order);
                elsewhereOrders.Remove(order);
                PlantingConfirmed?.Invoke(result);
            }
        }
    }

    async Task SendGesture(string id, string intent)
    {
        string mark = intent == "" ? "ClearMark" : intent;
        var body = LeaseBody();
        body["walkId"] = registration.ToString("D");
        body["requestId"] = Guid.NewGuid().ToString("D");
        body["proposals"] = new JArray(new JObject { ["treeId"] = id, ["mark"] = mark });
        for (int attempt = 0; attempt < 2; attempt++)
        {
            // A queued click or a stale-fence retry can follow another accepted choice.
            if (MarkHint(id, intent) is string reason) { Hint?.Invoke(reason); return; }
            body["fence"] = fence;
            JObject reply;
            try { reply = await Request("proposals", body); }
            catch (Exception ex) when (attempt == 0 && Problem == null && !Closing &&
                (ex is TaskCanceledException || ex is HttpRequestException)) { continue; }
            if (reply == null)
            {
                // A stale fence refusal isn't cached. Only retry after checking
                // the same walk and reading its authoritative tree state.
                if (attempt != 0 || Closing) throw new FormatException();
                await Snapshot(true);
                if (ObserveOnly || confirmed[id] == intent || queue.ContainsKey(id) || undoing && history.Count == 0) return;
                continue;
            }
            Check(JToken.DeepEquals(reply["requestId"], body["requestId"]) && reply["results"] is JArray { Count: 1 });
            var result = reply["results"][0];
            bool accepted = RackStand.Flag(result, "accepted");
            Check((string)result["treeId"] == id && (string)result["mark"] == mark &&
                (int)reply["accepted"] == (accepted ? 1 : 0) && (int)reply["rejected"] == (accepted ? 0 : 1));
            var next = ReadFence(reply);
            Check(JToken.DeepEquals(next["sessionId"], fence["sessionId"]));
            Follow(next);
            if (accepted)
            {
                string actual = Mark(result["tree"]);
                ReadProgress(reply);
                if (undoing && actual == intent) history.RemoveAt(history.Count - 1);
                else if (actual != confirmed[id] && confirmed[id] != "ApprovedFell")
                    history.Add((id, confirmed[id], null));
                confirmed[id] = actual;
                rivalsWanted = true;
                UndoConfirmed = undoing;
                Confirmed?.Invoke(id, actual);
            }
            else Notice?.Invoke(Refusal((string)result["code"]));
            return;
        }
    }

    public async Task Walk(Func<JObject, IEnumerator<float>> plant, Action<float> progress)
    {
        try
        {
            if (!Configure())
            {
                Problem ??= "Open this rack from the Stand Map with its walk link and rack number.";
                return;
            }
            if (!StillCurrent(await Request("walk"), "opening") || Closing) return;
            progress(14);
            // Contract 2 accepts only {} for acquisition. Recheck just before posting.
            // Only a server-side compare-and-lock can close the final network gap.
            if (!StillCurrent(await Request("walk"), "opening") || Closing) return;
            await Lock();
            // Even a window close during acquisition must verify ownership before unlock.
            if (!StillCurrent(await Request("walk"), "walking")) return;
            confirmedLease = true;
            if (Closing) return;
            progress(26);
            var snapshot = await Snapshot();
            if (Closing) return;
            if (!StillCurrent(await Request("walk"), "walking") || Closing) return;
            progress(34);
            // Renew even during a long planting. Each yield returns to Unity's
            // main thread. Stop creating objects on close or a lost lease.
            var renewal = RenewUntilClosing();
            try
            {
                using var rack = plant(snapshot);
                while (!Closing && !renewal.IsCompleted && rack.MoveNext())
                {
                    progress(39 + 47 * rack.Current);
                    await Task.Yield();
                }
                Ready = !Closing && !renewal.IsCompleted;
            }
            catch
            {
                BeginClose();
                throw;
            }
            finally
            {
                // A late renewal must never race unlock.
                await renewal;
            }
        }
        catch (OperationCanceledException) when (Closing)
        {
            // Closing during a read needs no connection-loss warning.
        }
        catch (Exception error)
        {
            Diagnostic?.Invoke("CCF_BRIDGE_STOP " + error.GetType().Name);
            // HTTP and JSON exceptions may contain credentials. Never print them.
            Problem ??= error is JsonException || error is FormatException ? Invalid :
                "The connection to the Stand Map was lost. Check that it is running and reopen the woodland.";
        }
        finally
        {
            Ready = false;
            if (!delivery.IsCompleted && !Closing) BeginClose();
            await delivery;
            await reading;
            if (queue.Count > 0) Problem += $" {queue.Count} changes were not sent.";
            if (confirmedLease && !invalidLease)
            {
                try
                {
                    var reply = await Request("unlock", LeaseBody());
                    Check(reply["locked"]?.Type == JTokenType.Boolean && !(bool)reply["locked"]);
                }
                catch
                {
                    if (!invalidLease) Problem += "\nRelease was not confirmed. The Stand Map expires inactive locks within a minute.";
                }
            }
            Dispose();
            Finished = true;
        }
    }

    public void Dispose()
    {
        client?.Dispose();
        edits.Dispose();
        reads.Dispose();
    }
}
