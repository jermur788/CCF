using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;
using NUnit.Framework;

public sealed class RackSessionTests
{
    static readonly string WalkId = Guid.NewGuid().ToString("D");
    static readonly string Lease = new string('a', 64);

    static object Marks(string mark) => new {
        cropTree = mark == "CropTree", habitatTree = mark == "HabitatTree",
        pendingFell = mark == "PendingFell", approvedFell = false
    };

    static JObject Stem(string id, string mark = "", bool buffer = false, float height = 17, bool living = true)
    {
        var tree = JObject.FromObject(new {
            treeId = id, rackIndex = buffer ? 1 : 0, inBuffer = buffer, speciesId = "sitka-spruce",
            xM = buffer ? 30 : 10, zM = 5, heightM = height, isLiving = living
        });
        tree.Merge(JObject.FromObject(Marks(mark)));
        return tree;
    }

    internal static JObject Snapshot() => JObject.FromObject(new {
        stand = new { rackCount = 2, bounds = new { minXM = 0, minZM = 0, maxXM = 40, maxZM = 40 } },
        rack = new {
            index = 0, bounds = new { minXM = 0, minZM = 0, maxXM = 20, maxZM = 40 },
            polygon = new[] { new { xM = 0, zM = 0 }, new { xM = 20, zM = 0 },
                new { xM = 20, zM = 40 }, new { xM = 0, zM = 40 } }
        },
        bufferM = 25, workPlanApproved = false, observeOnly = false,
        walk = new { walkId = WalkId, walkKind = "rack", mode = "mark" },
        objective = new { id = "s1-walk-mark" },
        progress = new { CropTree = 0, HabitatTree = 0, PendingFell = 0, complete = false },
        trees = new[] { Stem("A"), Stem("B", "HabitatTree"), Stem("buffer", "CropTree", true),
            Stem("short", height: .7f), Stem("dead", living: false) },
        fence = new {
            sessionId = "woodland", planStateRevision = 1,
            source = new { domain = "", experimentId = "", manifestContentHash = "", areaIds = "",
                p1AlgorithmVersion = "", areaModelVersion = "", ecologicalYear = 0, annualRevision = 1,
                workRevision = 1, rngModelVersion = 1, growthModelVersion = 1, actionEligibleDbhThresholdMm = 1 }
        }
    });

    // No listener or real credentials. Only the HTTP transport is replaced.
    sealed class Bridge : HttpMessageHandler
    {
        public readonly List<string> Calls = new();
        public readonly List<JObject> Proposals = new();
        public readonly JObject Data = Snapshot();
        // Rack snapshots after the first one, when set (a later read of the same walk).
        public JObject Later;
        int snapshots;
        public bool EmptyAfterLock, Retry, Stale, RestrictAfterLock, Echo;
        public bool Locked, ValidUnlock;
        public readonly TaskCompletionSource<bool> Release = new();

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken token)
        {
            string route = request.RequestUri.Segments.Last();
            Calls.Add(request.Method.Method + " " + route);
            var body = request.Content == null ? null : JObject.Parse(await request.Content.ReadAsStringAsync());
            object reply;
            var status = HttpStatusCode.OK;
            switch (route)
            {
                case "walk":
                    reply = Locked && EmptyAfterLock ? new JObject() : new {
                        walkId = WalkId, state = Locked ? "walking" : "opening", rackIndex = 0,
                        mode = Locked && RestrictAfterLock ? "observe" : "mark", walkKind = "rack"
                    };
                    break;
                case "lock":
                    Locked = true;
                    reply = new { leaseId = Lease, expiresInSeconds = 60, heartbeatSeconds = 15,
                        expiresAtUtc = DateTime.UtcNow.AddMinutes(1) };
                    break;
                case "unlock":
                    ValidUnlock = Locked && (string)body["leaseId"] == Lease;
                    Locked = false;
                    reply = new { locked = false };
                    break;
                case "rack-snapshot":
                    reply = snapshots++ > 0 && Later != null ? Later : Data;
                    break;
                case "proposals":
                    Proposals.Add(body);
                    if (Retry && Proposals.Count == 1) throw new HttpRequestException();
                    if (Stale && Proposals.Count == 1)
                    {
                        Data["trees"][1]["habitatTree"] = false;
                        Data["fence"]["planStateRevision"] = 2;
                        status = HttpStatusCode.Conflict;
                        reply = new { refusal = new { code = "PlayerPlanStateStale" } };
                        break;
                    }
                    using (token.Register(() => Release.TrySetCanceled())) await Release.Task;
                    var item = body["proposals"][0];
                    bool ok = (string)item["treeId"] == "A";
                    reply = new {
                        requestId = body["requestId"], fence = Data["fence"], accepted = ok ? 1 : 0,
                        rejected = ok ? 0 : 1, progress = Data["progress"],
                        results = new[] { new {
                            treeId = item["treeId"], mark = item["mark"], accepted = ok,
                            code = ok ? "Accepted" : "HabitatTreeRetained",
                            // Deliberately differ from the requested colour to catch local inference.
                            tree = Marks(Echo ? (string)item["mark"] : "HabitatTree")
                        } }
                    };
                    break;
                default: throw new InvalidOperationException("Unexpected bridge route.");
            }
            return new HttpResponseMessage(status) { Content = new StringContent(JObject.FromObject(reply).ToString()) };
        }
    }

    static IEnumerator<float> Plant(JObject data) { yield break; }

    static async Task WaitFor(Func<bool> done)
    {
        for (int i = 0; i < 200 && !done(); i++) await Task.Delay(10);
        if (!done()) throw new TimeoutException("Bridge did not reach the expected state.");
    }

    // Keep Task.Delay continuations off the Editor synchronization context.
    // Always drain the walk, even when a test fails mid-proposal.
    static RackSession Run(Bridge bridge, Func<RackSession, Task> exercise, string flag = "",
        Func<RackSession, Func<JObject, IEnumerator<float>>> plant = null)
    {
        var args = new[] {
            "--ccf-bridge-url=http://127.0.0.1:1/s/" + new string('b', 64) + "/api/unity-bridge/",
            "--ccf-bridge-rack=0", flag switch {
                "intro" or "live-marking" => "--ccf-walk-kind=" + flag,
                "explicit" => "--ccf-walk-kind=observe",
                "missing" => "",
                _ => "--ccf-walk-kind=rack"
            },
            flag == "observe" ? "--observe-only" : "",
            flag is "pocket" or "replicate" ? "--ccf-tutorial-stage=" + flag : ""
        };
        var session = new RackSession(args, bridge);
        Task.Run(async () =>
        {
            var walk = session.Walk(plant?.Invoke(session) ?? Plant, _ => { });
            try
            {
                await WaitFor(() => session.Ready || session.Finished);
                if (exercise != null)
                {
                    if (!session.Ready) throw new InvalidOperationException("Walk never opened.");
                    await exercise(session);
                }
            }
            finally
            {
                bridge.Release.TrySetResult(true);
                session.BeginClose();
                await walk;
            }
        }).GetAwaiter().GetResult();
        Assert.That(session.Finished, Is.True);
        Assert.That(bridge.ValidUnlock, Is.True);
        if (exercise != null) Assert.That(session.Problem, Is.Null);
        return session;
    }

    [Test]
    public void EmptyRegistrationAfterLockUnlocksBeforeSnapshot()
    {
        var bridge = new Bridge { EmptyAfterLock = true };
        var session = Run(bridge, null);
        Assert.That(session.Problem, Is.Not.Empty);
        Assert.That(bridge.Calls, Is.EqualTo(new[] { "GET walk", "POST lock", "GET walk", "POST unlock" }));
    }

    [TestCase("explicit")]
    [TestCase("missing")]
    [TestCase("intro")]
    [TestCase("observe")]
    [TestCase("pocket")]
    [TestCase("replicate")]
    public void LiveRegistrationEnablesBothStagesAndSupersedesLegacyLauncherHints(string mode)
    {
        var bridge = new Bridge { Echo = true };
        if (mode is "pocket" or "replicate") bridge.Data.Remove("objective");
        bridge.Release.SetResult(true);
        Run(bridge, async session =>
        {
            Assert.That(session.CanMark && session.Teaching, Is.True);
            Assert.That(session.Replicate, Is.EqualTo(mode == "replicate"));
            session.Propose("A", "CropTree");
            await WaitFor(() => !session.Sending);
        }, mode);
        Assert.That(bridge.Proposals.Count, Is.EqualTo(1));
    }

    [TestCase("restricted")]
    [TestCase("snapshot")]
    [TestCase("approved")]
    [TestCase("mode")]
    public void ReadOnlyWalkSuppressesLessonAndProposals(string mode)
    {
        var bridge = new Bridge();
        bridge.RestrictAfterLock = mode == "restricted";
        if (mode == "snapshot") bridge.Data["observeOnly"] = true;
        if (mode == "approved") bridge.Data["workPlanApproved"] = true;
        if (mode == "mode") bridge.Data["walk"]["mode"] = "observe";
        bool offered = true;
        Run(bridge, session =>
        {
            offered = session.CanMark || session.Teaching;
            Assert.That(session.ReadOnlyReason, Is.Not.Empty);
            session.Undo();
            session.Propose("A", "CropTree");
            return Task.CompletedTask;
        }, mode);
        Assert.That(offered, Is.False);
        Assert.That(bridge.Proposals, Is.Empty);
    }

    [TestCase("unknown")]
    [TestCase("rack")]
    public void InvalidOrDuplicateKindStopsBeforeConnecting(string kind)
    {
        var bridge = new Bridge();
        var session = new RackSession(new[] {
            "--ccf-bridge-url=http://127.0.0.1:1/s/" + new string('b', 64) + "/api/unity-bridge/",
            "--ccf-bridge-rack=0", "--ccf-walk-kind=" + kind, kind == "rack" ? "--ccf-walk-kind=observe" : ""
        }, bridge);
        session.Walk(Plant, _ => { }).GetAwaiter().GetResult();
        Assert.That(session.Problem, Does.Contain("walk kind"));
        Assert.That(bridge.Calls, Is.Empty);
    }

    [TestCase("live-marking")]
    [TestCase("rack")]
    public void UndoRestoresConfirmedChangesOnly(string kind)
    {
        var bridge = new Bridge { Echo = true };
        bridge.Release.SetResult(true);
        Run(bridge, async session =>
        {
            Assert.That(session.CanMark, Is.True);
            session.Propose("A", "CropTree");
            await WaitFor(() => !session.Sending);
            session.Propose("A", "");
            await WaitFor(() => !session.Sending);
            session.Propose("B", "PendingFell");
            await WaitFor(() => !session.Sending);
            for (int i = 0; i < 3; i++)
            {
                session.Undo();
                await WaitFor(() => !session.Sending);
            }
        }, kind);
        Assert.That(bridge.Proposals.Select(p => (string)p["proposals"][0]["mark"]),
            Is.EqualTo(new[] { "CropTree", "ClearMark", "PendingFell", "CropTree", "ClearMark" }));
    }

    [Test]
    public void BufferDeadShortAndUnknownTreesNeverReachTransport()
    {
        var bridge = new Bridge();
        bool marking = false;
        Run(bridge, session =>
        {
            marking = session.CanMark && session.Teaching;
            foreach (string id in new[] { "buffer", "dead", "short", "unknown" })
            {
                session.Propose(id, "CropTree");
                session.Propose(id, "");
            }
            return Task.CompletedTask;
        });
        Assert.That(marking, Is.True);
        Assert.That(bridge.Proposals, Is.Empty);
    }

    [Test]
    public void RetryReplaysOneGestureAndOnlyAcceptedServerStateChangesPaint()
    {
        var bridge = new Bridge { Retry = true };
        var confirmed = new List<string>();
        string notice = null;
        bool speculative = true;
        Run(bridge, async session =>
        {
            session.Confirmed += (id, mark) => confirmed.Add(id + "/" + mark);
            session.Notice += message => notice = message;
            session.Propose("A", "CropTree");
            await WaitFor(() => bridge.Proposals.Count == 2);
            speculative = confirmed.Count != 0 || !session.Sending;
            bridge.Release.SetResult(true);
            await WaitFor(() => !session.Sending);
            session.Propose("B", "PendingFell");
            await WaitFor(() => !session.Sending);
        });
        Assert.That(speculative, Is.False);
        Assert.That(confirmed, Is.EqualTo(new[] { "A/HabitatTree" }));
        Assert.That(notice, Does.Contain("protected"));
        Assert.That(bridge.Proposals.Count, Is.EqualTo(3));
        Assert.That(JToken.DeepEquals(bridge.Proposals[0], bridge.Proposals[1]), Is.True);
        Assert.That(Guid.TryParse((string)bridge.Proposals[0]["requestId"], out _), Is.True);
        Assert.That((string)bridge.Proposals[2]["requestId"], Is.Not.EqualTo((string)bridge.Proposals[0]["requestId"]));
    }

    // The stand is planted before the walk is Ready, and that is when it decides to follow the
    // second-half rule. A replicate walk must say yes then, or the rule never switches on.
    [TestCase("replicate", true)]
    [TestCase("pocket", false)]
    public void TheSecondHalfRuleIsChosenWhileTheStandIsPlanted(string stage, bool expected)
    {
        var bridge = new Bridge();
        bridge.Data["objective"] = JObject.Parse("{id:'s1-replicate',targets:{CropTree:4,PendingFell:4}}");
        bridge.Release.SetResult(true);
        bool? ready = null, tracked = null;
        IEnumerator<float> Watch(RackSession session)
        {
            ready = session.Ready;
            tracked = RackStand.TracksHalf(session);
            yield break;
        }
        Run(bridge, null, stage, session => data => Watch(session));
        Assert.That(ready, Is.False, "planting happens before the walk is Ready");
        Assert.That(tracked, Is.EqualTo(expected));
    }

    // A new Crop Tree's ranked rivals come from a second read of the same rack snapshot.
    // The read never changes marks, and a snapshot from another fence is ignored.
    [TestCase(true)]
    [TestCase(false)]
    public void ANewCropTreeRereadsItsRankedRivals(bool sameFence)
    {
        var bridge = new Bridge { Echo = true };
        bridge.Data["rivalsOf"] = new JObject();
        bridge.Data["objective"] = JObject.Parse("{id:'s1-replicate',targets:{CropTree:4,PendingFell:4},completeAt:{CropTree:4,PendingFell:4}}");
        bridge.Later = (JObject)bridge.Data.DeepClone();
        bridge.Later["rivalsOf"] = JObject.Parse("{A:[{treeId:'short',rank:2},{treeId:'B',rank:1}]}");
        if (!sameFence) bridge.Later["fence"]["planStateRevision"] = 9;
        bridge.Release.SetResult(true);
        var refreshed = new List<string>();
        IReadOnlyList<string> rivals = null;
        RackCounts? targets = null;
        Run(bridge, async session =>
        {
            targets = session.Targets;
            session.Refreshed += (id, mark) => refreshed.Add(id);
            Assert.That(session.Rivals, Is.Empty);
            Assert.That(session.StartMarks["B"], Is.EqualTo("HabitatTree"));
            session.Propose("A", "CropTree");
            await WaitFor(() => !session.Sending && bridge.Calls.Count(c => c == "GET rack-snapshot") == 2);
            await Task.Delay(50);
            session.Rivals.TryGetValue("A", out rivals);
        });
        Assert.That(targets, Is.EqualTo(new RackCounts(4, 0, 4)));
        Assert.That(refreshed, Is.Empty);
        if (sameFence) Assert.That(rivals, Is.EqualTo(new[] { "B", "short" }), "rank order");
        else Assert.That(rivals, Is.Null);
    }

    [Test]
    public void StaleFenceRefreshIsSeparateFromGestureConfirmation()
    {
        var bridge = new Bridge { Stale = true };
        var events = new List<string>();
        bridge.Release.SetResult(true);
        Run(bridge, async session =>
        {
            session.Refreshed += (id, mark) => events.Add("refresh " + id);
            session.Confirmed += (id, mark) => events.Add("confirmed " + id);
            session.Propose("A", "HabitatTree");
            await WaitFor(() => !session.Sending);
        });
        Assert.That(events, Is.EqualTo(new[] { "refresh B", "confirmed A" }));
        Assert.That(bridge.Proposals.Count, Is.EqualTo(2));
        Assert.That((int)bridge.Proposals[1]["fence"]["planStateRevision"], Is.EqualTo(2));
    }

    // The player's Woodland Map setting rides in the rack snapshot. Only a real false turns it off:
    // a server that leaves it out, or sends something odd, keeps the default and never stops the walk.
    [TestCase("{autoSwitchToFellAfterCropMark:true}", true)]
    [TestCase("{autoSwitchToFellAfterCropMark:false}", false)]
    [TestCase("{autoSwitchToFellAfterCropMark:null}", true)]
    [TestCase("{autoSwitchToFellAfterCropMark:'false'}", true)]
    [TestCase("{autoSwitchToFellAfterCropMark:0}", true)]
    [TestCase("{autoSwitchToFellAfterCropMark:{off:true}}", true)]
    [TestCase("{}", true)]
    [TestCase("[]", true)]
    [TestCase("'none'", true)]
    [TestCase("null", true)]
    [TestCase(null, true)]
    public void AConfirmedCropTreeHandsOverTheFellCanOnlyWhenThePlayerWantsIt(string preferences, bool expected)
    {
        var bridge = new Bridge { Echo = true };
        if (preferences != null) bridge.Data["walk"]["preferences"] = JToken.Parse(preferences);
        bridge.Release.SetResult(true);
        string can = "CropTree";
        bool? read = null;
        Run(bridge, async session =>
        {
            read = session.AutoFell;
            session.Confirmed += (id, mark) => can = RackGestures.AfterConfirm(can, mark, session.UndoConfirmed, session.AutoFell);
            session.Propose("A", "CropTree");
            await WaitFor(() => !session.Sending);
        });
        Assert.That(read, Is.EqualTo(expected));
        Assert.That(can, Is.EqualTo(expected ? "PendingFell" : "CropTree"));
    }

    [Test]
    public void NothingButANewCropTreeSwitchesTheCan()
    {
        // The bridge refuses every tree but A, so B's mark is never confirmed.
        var bridge = new Bridge { Echo = true };
        bridge.Release.SetResult(true);
        string can = "CropTree", refusal = null;
        int confirmed = 0;
        Run(bridge, async session =>
        {
            session.Notice += text => refusal = text;
            session.Confirmed += (id, mark) =>
            {
                confirmed++;
                can = RackGestures.AfterConfirm(can, mark, session.UndoConfirmed, session.AutoFell);
            };
            session.Propose("B", "CropTree");
            await WaitFor(() => !session.Sending);
            Assert.That((can, confirmed), Is.EqualTo(("CropTree", 0)), "a refused mark");
            session.Propose("A", "HabitatTree");
            await WaitFor(() => !session.Sending);
            Assert.That(can, Is.EqualTo("CropTree"), "another kind of mark");
            session.Propose("A", "");
            await WaitFor(() => !session.Sending);
            Assert.That(can, Is.EqualTo("CropTree"), "a cleared mark");
            session.Propose("A", "CropTree");
            await WaitFor(() => !session.Sending);
            Assert.That(can, Is.EqualTo("PendingFell"), "a new Crop Tree does");
            session.Propose("A", "");
            await WaitFor(() => !session.Sending);
            can = "CropTree";
            session.Undo();
            await WaitFor(() => !session.Sending);
        });
        Assert.That(refusal, Does.Contain("protected"));
        Assert.That(confirmed, Is.EqualTo(5));
        Assert.That(can, Is.EqualTo("CropTree"), "undo brings the Crop Tree back without changing cans");
        // A can put away, or swapped, while the answer travelled stays as the player left it.
        Assert.That(RackGestures.AfterConfirm(null, "CropTree", false, true), Is.Null);
        Assert.That(RackGestures.AfterConfirm("HabitatTree", "CropTree", false, true), Is.EqualTo("HabitatTree"));
    }

    static JObject WithCandidates(JObject data, string crop, string rivals)
    {
        data = (JObject)data.DeepClone();
        foreach (var tree in data["trees"]) tree["candidate"] = JObject.FromObject(new { crop = (string)tree["treeId"] == crop, habitat = false });
        data["rivalsOf"] = JObject.Parse(rivals);
        return data;
    }

    // The engine's candidates change as marks are confirmed, so any confirmed mark reads them again,
    // with the ranks exactly as sent. A Crop Tree still without a list can be asked for again.
    [Test]
    public void CandidatesAndRanksAreReadAgainAfterEveryConfirmedMark()
    {
        var bridge = new Bridge { Echo = true };
        bridge.Data.Merge(WithCandidates(bridge.Data, "A", "{}"), new JsonMergeSettings { MergeArrayHandling = MergeArrayHandling.Replace });
        bridge.Later = WithCandidates(bridge.Data, "B", "{A:[{treeId:'short',rank:4},{treeId:'B',rank:2}]}");
        bridge.Release.SetResult(true);
        Run(bridge, async session =>
        {
            var first = session.Candidates;
            Assert.That(first.Crop("A") && !first.Crop("B") && !first.Habitat("A"), Is.True);
            session.Propose("A", "HabitatTree");
            await WaitFor(() => !ReferenceEquals(session.Candidates, first));
            Assert.That(session.Candidates.Crop("B") && !session.Candidates.Crop("A"), Is.True, "a habitat mark counts too");
            Assert.That(session.Ranks["A"].Select(r => (r.Id, r.Rank)), Is.EqualTo(new[] { ("B", 2), ("short", 4) }), "ranks as sent, not renumbered");
            await WaitFor(() => !session.ReadingOwed && !session.Sending);
            int reads = bridge.Calls.Count(c => c == "GET rack-snapshot");
            bridge.Later = WithCandidates(bridge.Data, "B", "{}");
            await Task.Delay(30);
            session.RequestRivals();
            await WaitFor(() => bridge.Calls.Count(c => c == "GET rack-snapshot") == reads + 1 && session.Rivals.Count == 0);
            Assert.That(session.KnownRivals["A"], Is.EqualTo(new[] { "B", "short" }), "a list once seen is remembered");
        });
        Assert.That(bridge.Proposals.Count, Is.EqualTo(1), "reading again never sends a mark");
    }
}
