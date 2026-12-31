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
    internal sealed class Bridge : HttpMessageHandler
    {
        public readonly List<string> Calls = new();
        public readonly List<(Uri Address, JObject Body)> Plans = new();
        public bool WrongPlan, FailPlan;
        public JObject Capabilities, MapReply;
        public string SummaryRequest;
        public Func<JObject, HttpResponseMessage> Planting;
        public readonly List<JObject> Proposals = new();
        public readonly JObject Data = Snapshot();
        // Rack snapshots after the first one, when set (a later read of the same walk).
        public JObject Later, WoodlandView;
        public Func<int, JObject> Neighbour, ByRack;
        public int ExtraReads;
        int snapshots;
        public bool EmptyAfterLock, Retry, Stale, RestrictAfterLock, Echo;
        public bool Locked, ValidUnlock;
        public int ReplaceAt, CancelAt;
        public readonly TaskCompletionSource<bool> Release = new();
        // Live: the bridge keeps real state. It checks the fence, applies marks, moves the revision
        // and answers a snapshot with the state at the moment it was asked, as Management does.
        public bool Live;
        public string RefuseTree, FailProposals;
        public int FailReading;
        // The engine's ranking of every tree. A snapshot sends it for the current Crop Trees only.
        public JObject Ranking;
        // Sets the candidates after a mark, in place of the simple rule in Apply.
        public Action Suggest;

        void Rank()
        {
            if (Ranking == null) return;
            Data["rivalsOf"] = new JObject(Ranking.Properties().Where(p => MarkOf(p.Name) == "CropTree"));
        }
        // Holds back the reply to the nth call of a route (from 1), after the server has acted on it.
        public readonly Dictionary<string, TaskCompletionSource<bool>> Held = new();
        readonly Dictionary<string, int> counts = new();

        public TaskCompletionSource<bool> Hold(string route, int nth) =>
            Held[route + nth] = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);

        public int Count(string route) => counts.TryGetValue(route, out int n) ? n : 0;
        public string MarkOf(string id) => RackSession.Mark(Tree(id));
        JToken Tree(string id) => Data["trees"].First(t => (string)t["treeId"] == id);

        // A mark made on the server, by this walk or by the page.
        public void Apply(string id, string mark)
        {
            foreach (var flag in JObject.FromObject(Marks(mark == "ClearMark" ? "" : mark))) Tree(id)[flag.Key] = flag.Value;
            Data["fence"]["planStateRevision"] = (int)Data["fence"]["planStateRevision"] + 1;
            // Candidates move with every mark, so a test can tell which reading is on screen.
            if (Suggest != null) Suggest();
            else foreach (var tree in Data["trees"])
                tree["candidate"] = JObject.FromObject(new { crop = RackSession.Mark(tree) == "", habitat = false });
        }

        HttpResponseMessage Propose(JObject body)
        {
            var status = HttpStatusCode.OK;
            object reply;
            var item = body["proposals"][0];
            string id = (string)item["treeId"], mark = (string)item["mark"];
            if (FailProposals != null)
            {
                status = HttpStatusCode.Conflict;
                reply = new { refusal = new { code = FailProposals } };
            }
            else if (!JToken.DeepEquals(body["fence"], Data["fence"]))
            {
                status = HttpStatusCode.Conflict;
                reply = new { refusal = new { code = "PlayerPlanStateStale" } };
            }
            else
            {
                bool ok = id != RefuseTree;
                if (ok) Apply(id, mark);
                reply = new {
                    requestId = body["requestId"], fence = Data["fence"], accepted = ok ? 1 : 0, rejected = ok ? 0 : 1,
                    progress = Data["progress"], results = new[] { new {
                        treeId = id, mark, accepted = ok, code = ok ? "Accepted" : "HabitatTreeRetained", tree = Marks(MarkOf(id)) } }
                };
            }
            return new HttpResponseMessage(status) { Content = new StringContent(JObject.FromObject(reply).ToString()) };
        }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken token)
        {
            string route = request.RequestUri.Segments.Last();
            if (route == "rack-snapshot" && request.RequestUri.Query.EndsWith("&bufferM=0"))
            {
                var other = ByRack == null ? Neighbour?.Invoke(++ExtraReads) :
                    ByRack(int.Parse(request.RequestUri.Query.Split('=', '&')[1]));
                return other == null ? new HttpResponseMessage(HttpStatusCode.ServiceUnavailable) :
                    new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(other.ToString()) };
            }
            Calls.Add(request.Method.Method + " " + route);
            int nth = counts[route] = Count(route) + 1;
            var body = request.Content == null ? null : JObject.Parse(await request.Content.ReadAsStringAsync());
            if (route == "rack-map-summary")
            {
                SummaryRequest = string.Concat(request.RequestUri.Segments.Skip(3)) + request.RequestUri.Query;
                // Capture the reply on receipt, even if delivery to the walk is delayed.
                string summary = MapReply?.ToString();
                if (Held.TryGetValue(route + nth, out var gate))
                {
                    using (token.Register(() => gate.TrySetCanceled())) await gate.Task;
                    Calls.Add("answered " + route + nth);
                }
                return summary == null ? new HttpResponseMessage(HttpStatusCode.NotFound) :
                    new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(summary) };
            }
            if (route == "status")
                return Capabilities == null ? new HttpResponseMessage(HttpStatusCode.NotFound) :
                    new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(Capabilities.ToString()) };
            if (route == "projection" && request.Method == HttpMethod.Post)
            {
                Plans.Add((request.RequestUri, body));
                if (FailPlan) return new HttpResponseMessage(HttpStatusCode.NotFound);
                var result = (JObject)Data["fence"].DeepClone();
                if (WrongPlan) result["planStateRevision"] = -1;
                result["before"] = new JObject { ["basalAreaM2PerHa"] = 48.21 };
                result["after"] = new JObject { ["basalAreaM2PerHa"] = 48.21 - nth };
                result["fellCount"] = 0;
                if (Held.TryGetValue(route + nth, out var pause)) await pause.Task;
                return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(result.ToString()) };
            }
            if (Live && (route is "proposals" or "rack-snapshot"))
            {
                Rank();
                HttpResponseMessage answer;
                if (route == "proposals")
                {
                    Proposals.Add(body);
                    answer = body["planting"] != null ? Planting(body) : Propose(body);
                }
                else answer = new HttpResponseMessage(nth == FailReading ? HttpStatusCode.ServiceUnavailable : HttpStatusCode.OK) {
                    Content = new StringContent(Data.ToString())
                };
                if (Held.TryGetValue(route + nth, out var gate))
                {
                    using (token.Register(() => gate.TrySetCanceled())) await gate.Task;
                    Calls.Add("answered " + route + nth);
                }
                return answer;
            }
            object reply;
            var status = HttpStatusCode.OK;
            switch (route)
            {
                case "view":
                    reply = WoodlandView;
                    break;
                case "walk":
                    reply = Locked && EmptyAfterLock ? new JObject() : new {
                        walkId = nth == ReplaceAt ? Guid.NewGuid().ToString("D") : WalkId,
                        state = nth == CancelAt ? "cancelled" : Locked ? "walking" : "opening",
                        rackIndex = (int)Data["rack"]["index"],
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

    internal static JObject MapReply(Bridge bridge)
    {
        var reply = JObject.Parse(@"{
            stand:{rackCount:2}, racks:[{index:0,areaId:'MA-A',trees:[]},{index:1,areaId:'MA-B',trees:[]}],
            hud:{racks:[
                {index:0,areaId:'MA-A',deadwoodLogCount:1,deadwoodVolumeM3:null,areaM2:null},
                {index:1,areaId:'MA-B',deadwoodLogCount:7,deadwoodVolumeM3:1.48,areaM2:800}],
                economy:{cashBalanceCents:1199100,cashBalanceDisplay:'€11,991.00',
                    remainingLandownerMinutes:2388,remainingLandownerHoursDisplay:'39.8 hrs (2388 min)'}}}");
        reply["fence"] = bridge.Data["fence"].DeepClone();
        return reply;
    }

    [TestCase("missing route")]
    [TestCase("old reply")]
    [TestCase("stale")]
    [TestCase("delayed")]
    public void JournalReadIsOptionalAndCannotBlockOrRenewTheWalk(string mode)
    {
        var bridge = new Bridge { Live = true };
        const string route = "rack-map-summary";
        if (mode != "missing route") bridge.MapReply = MapReply(bridge);
        if (mode == "old reply") bridge.MapReply.Remove("hud");
        if (mode == "stale") bridge.MapReply["fence"]["sessionId"] = "another woodland";
        var delay = mode == "delayed" ? bridge.Hold(route, 1) : null;
        Run(bridge, async session =>
        {
            Assert.That(bridge.Calls.Count(c => c == "GET " + route), Is.EqualTo(1));
            Assert.That(bridge.SummaryRequest, Is.EqualTo("api/unity-bridge/rack-map-summary"));
            Assert.That(session.Journal, Is.Null);
            Assert.That(session.CanMark, Is.True);
            Assert.That(session.Propose("A", "CropTree"), Is.True);
            await WaitFor(() => !session.Sending);
            if (delay != null)
            {
                delay.SetResult(true);
                await WaitFor(() => session.Journal != null);
                Assert.That(session.Journal.Cash, Is.EqualTo("€11,991.00"));
            }
            else Assert.That(session.Journal, Is.Null);
            Assert.That(bridge.Count(route), Is.EqualTo(1));
            Assert.That(bridge.Count("lock"), Is.EqualTo(1));
        });
    }

    [Test]
    public void JournalAbandonsAStalledReadAfterThreeSeconds()
    {
        var bridge = new Bridge { Live = true };
        var held = bridge.Hold("rack-map-summary", 1);
        var elapsed = System.Diagnostics.Stopwatch.StartNew();
        Run(bridge, async session =>
        {
            Assert.That(session.CanMark, Is.True);
            Assert.That(held.Task.IsCompleted, Is.False);
            await Task.WhenAny(held.Task, Task.Delay(5000));
            Assert.That(held.Task.IsCanceled, Is.True, "the optional GET must have its own timeout");
            Assert.That(elapsed.ElapsedMilliseconds, Is.InRange(2500L, 4750L));
            Assert.That(session.Journal, Is.Null);
            Assert.That(session.CanMark, Is.True);
            Assert.That(bridge.Count("lock"), Is.EqualTo(1));
        });
    }

    [Test]
    public void JournalDiscardsAnEarlierSourceArrivingAfterItsReplacement()
    {
        var bridge = new Bridge { Live = true };
        bridge.MapReply = MapReply(bridge);
        var held = bridge.Hold("rack-map-summary", 1);
        Run(bridge, async session =>
        {
            bridge.Data["fence"]["source"]["workRevision"] = 2;
            bridge.MapReply = MapReply(bridge);
            bridge.MapReply["hud"]["economy"]["cashBalanceDisplay"] = "€123.00";
            Assert.That(session.Propose("A", "CropTree"), Is.True);
            await WaitFor(() => session.Journal != null && !session.Sending);
            Assert.That(session.Journal.Cash, Is.EqualTo("€123.00"));
            held.SetResult(true);
            await WaitFor(() => bridge.Calls.Contains("answered rack-map-summary1"));
            await Task.Yield();
            Assert.That(session.Journal.Cash, Is.EqualTo("€123.00"));
        });
    }

    [Test]
    public void JournalReplacesFiguresOnlyForAChangedCommittedSource()
    {
        const string route = "rack-map-summary";
        var bridge = new Bridge { Live = true };
        bridge.MapReply = MapReply(bridge);
        Run(bridge, async session =>
        {
            await WaitFor(() => session.Journal != null);
            Assert.That(session.Journal.Cash, Is.EqualTo("€11,991.00"));
            async Task StaleMark(string id)
            {
                Assert.That(session.Propose(id, "CropTree"), Is.True);
                await WaitFor(() => !session.Sending && !session.ReadingOwed);
                Assert.That(bridge.MarkOf(id), Is.EqualTo("CropTree"));
            }
            // A plan-only conflict re-reads the snapshot without spending anything.
            bridge.Data["fence"]["planStateRevision"] = 2;
            await StaleMark("A");
            Assert.That(bridge.Count(route), Is.EqualTo(1));
            Assert.That(session.Journal.Cash, Is.EqualTo("€11,991.00"));
            bridge.Data["fence"]["source"]["workRevision"] = 2;
            bridge.MapReply = MapReply(bridge);
            bridge.MapReply["hud"]["economy"]["cashBalanceDisplay"] = "€9,100.00";
            bridge.MapReply["hud"]["racks"][0]["deadwoodLogCount"] = 4;
            var held = bridge.Hold(route, 2);
            await StaleMark("B");
            Assert.That(bridge.Count(route), Is.EqualTo(2));
            Assert.That(session.Journal, Is.Null, "the old readings must disappear during the refresh");
            held.SetResult(true);
            await WaitFor(() => session.Journal != null);
            Assert.That(session.Journal.Cash, Is.EqualTo("€9,100.00"));
            Assert.That(session.Journal.Deadwood(0).value, Is.EqualTo("4"));
            Assert.That(bridge.Count("lock"), Is.EqualTo(1));
        });
    }

    static IEnumerator<float> Plant(JObject data) { yield break; }

    internal static async Task WaitFor(Func<bool> done)
    {
        for (int i = 0; i < 200 && !done(); i++) await Task.Delay(10);
        if (!done()) throw new TimeoutException("Bridge did not reach the expected state.");
    }

    // One thread takes every continuation in turn, as Unity's main thread does, so a reply can land
    // between two frames but never in the middle of one.
    sealed class Frame : SynchronizationContext
    {
        readonly System.Collections.Concurrent.BlockingCollection<(SendOrPostCallback, object)> posts = new();
        public override void Post(SendOrPostCallback call, object state) => posts.Add((call, state));

        public static void Run(Func<Task> work) => Task.Run(() => RunHere(work)).GetAwaiter().GetResult();

        // On the calling thread, for work that also makes Unity objects.
        public static void RunHere(Func<Task> work)
        {
            var before = Current;
            var frame = new Frame();
            SetSynchronizationContext(frame);
            try
            {
                var task = work();
                task.ContinueWith(_ => frame.posts.CompleteAdding(), TaskScheduler.Default);
                foreach (var (call, state) in frame.posts.GetConsumingEnumerable()) call(state);
                task.GetAwaiter().GetResult();
            }
            finally { SetSynchronizationContext(before); }
        }
    }

    // Always drain the walk, even when a test fails mid-proposal.
    internal static RackSession Run(Bridge bridge, Func<RackSession, Task> exercise, string flag = "",
        Func<RackSession, Func<JObject, IEnumerator<float>>> plant = null, bool problem = false, bool here = false, int rack = 0)
    {
        var args = new[] {
            "--ccf-bridge-url=http://127.0.0.1:1/s/" + new string('b', 64) + "/api/unity-bridge/",
            "--ccf-bridge-rack=" + rack, flag switch {
                "intro" or "live-marking" => "--ccf-walk-kind=" + flag,
                "explicit" => "--ccf-walk-kind=observe",
                "missing" => "",
                _ => "--ccf-walk-kind=rack"
            },
            flag == "observe" ? "--observe-only" : "",
            flag is "pocket" or "replicate" ? "--ccf-tutorial-stage=" + flag : ""
        };
        var session = new RackSession(args, bridge);
        Action<Func<Task>> run = here ? Frame.RunHere : Frame.Run;
        run(async () =>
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
                foreach (var gate in bridge.Held.Values) gate.TrySetResult(true);
                session.BeginClose();
                await walk;
            }
        });
        Assert.That(session.Finished, Is.True);
        Assert.That(bridge.ValidUnlock, Is.True);
        if (exercise != null) Assert.That(session.Problem, problem ? Is.Not.Null : Is.Null);
        return session;
    }

    [TestCase(1, true, 0)]
    [TestCase(2, false, 0)]
    [TestCase(3, false, 1)]
    [TestCase(4, true, 1)]
    [TestCase(5, false, 1)]
    public void SupersededWalkNeverReleasesAnotherOpening(int read, bool cancel, int locks)
    {
        var bridge = new Bridge { ReplaceAt = cancel ? 0 : read, CancelAt = cancel ? read : 0 };
        var session = new RackSession(new[] {
            "--ccf-bridge-url=http://127.0.0.1:1/s/" + new string('b', 64) + "/api/unity-bridge/", "--ccf-bridge-rack=0"
        }, bridge);
        IEnumerator<float> Planting(JObject data)
        {
            while (!session.Closing) yield return .1f;
        }
        Frame.Run(async () =>
        {
            var walk = session.Walk(Planting, _ => { });
            try { await WaitFor(() => session.Finished); }
            finally { session.BeginClose(); await walk; }
        });
        Assert.That(session.Superseded, Is.True);
        Assert.That(session.Problem, Is.Null);
        Assert.That(bridge.Count("lock"), Is.EqualTo(locks));
        Assert.That(bridge.Count("unlock"), Is.Zero);
        Assert.That(bridge.Count("rack-snapshot"), Is.EqualTo(read >= 4 ? 1 : 0));
    }

    [Test]
    public void EmptyRegistrationAfterLockCannotProveOwnership()
    {
        var bridge = new Bridge { EmptyAfterLock = true };
        var session = new RackSession(new[] {
            "--ccf-bridge-url=http://127.0.0.1:1/s/" + new string('b', 64) + "/api/unity-bridge/", "--ccf-bridge-rack=0"
        }, bridge);
        Frame.Run(() => session.Walk(Plant, _ => { }));
        Assert.That(session.Problem, Is.Not.Empty);
        Assert.That(bridge.Calls, Is.EqualTo(new[] { "GET walk", "GET walk", "POST lock", "GET walk" }));
    }

    [TestCase("pocket", false, true)]
    [TestCase("pocket", true, false)]
    [TestCase("replicate", false, false)]
    [TestCase("", false, false)]
    public void WelcomeOnlyOnAnUnmarkedFirstWalk(string stage, bool marked, bool welcome)
    {
        var bridge = new Bridge();
        if (stage != "") bridge.Data["objective"]["id"] = "s1-" + stage;
        if (!marked) bridge.Apply("B", "ClearMark");
        Run(bridge, session =>
        {
            Assert.That(session.WelcomeFirstWalk, Is.EqualTo(welcome));
            return Task.CompletedTask;
        }, stage);
    }

    [TestCase("s1-pocket", 0, 0, false, "First")]
    [TestCase("s1-replicate", 0, 0, false, "SecondHalf")]
    [TestCase("s1-replicate", 1, 0, false, "Free")]
    [TestCase("s1-replicate", 0, 4, false, "Free")]
    [TestCase("s1-pocket", 0, 0, true, "Free")]
    [TestCase("s1-after-thinning", 1, 0, true, "AfterThinning")]
    [TestCase("s1-after-thinning", 0, 0, true, "Free")]
    [TestCase("s1-follow-up", 0, 4, false, "FollowUp")]
    [TestCase("s1-follow-up", 1, 4, false, "FollowUp")]
    [TestCase("s1-follow-up", 0, 4, true, "FollowUp")]
    [TestCase("s1-after-thinning", 0, 4, true, "AfterThinning")]
    [TestCase("s1-after-thinning", 1, 4, true, "AfterThinning")]
    [TestCase("s1-gap", 1, 8, true, "Gap")]
    [TestCase("s1-gap", 0, 8, true, "Gap")]
    [TestCase("s1-gap", 0, 4, true, "Free")]
    [TestCase("s1-closing", 1, 16, true, "Closing")]
    [TestCase(null, 0, 4, false, "Free")]
    [TestCase(null, 1, 0, true, "Free")]
    public void TheCurrentRegistrationChoosesTheGuide(string id, int rack, int year, bool observe, string expected)
    {
        Assert.That(RackSession.ResolveVisit(id, rack, year, observe, false, false).ToString(), Is.EqualTo(expected));
    }

    [TestCase("s1-follow-up", 1, 4)]
    [TestCase("s1-after-thinning", 1, 0)]
    [TestCase("s1-gap", 1, 8)]
    [TestCase("s1-closing", 0, 16)]
    public void ALookOnlyGuideNeverOpensTheWritePath(string id, int rack, int year)
    {
        var bridge = new Bridge();
        bridge.Data["rack"]["index"] = rack;
        bridge.Data["trees"][2]["inBuffer"] = rack != 1;
        bridge.Data["objective"] = JObject.FromObject(new { id, title = "Look around" });
        bridge.Data["fence"]["source"]["ecologicalYear"] = year;
        bridge.Data["walk"]["mode"] = "observe";
        Run(bridge, session =>
        {
            Assert.That(session.Teaching && session.ObserveOnly && !session.CanMark, Is.True);
            Assert.That(session.Replicate || session.FirstWalk, Is.False);
            session.Propose(rack == 1 ? "buffer" : "A", "PendingFell");
            session.Undo();
            Assert.That(bridge.Proposals, Is.Empty);
            return Task.CompletedTask;
        }, rack: rack);
        Assert.That(bridge.ValidUnlock, Is.True);
    }

    [TestCase("explicit")]
    [TestCase("missing")]
    [TestCase("intro")]
    [TestCase("observe")]
    [TestCase("pocket")]
    [TestCase("replicate")]
    public void UnrelatedOrMissingObjectiveAllowsFreeMarkingWithoutALesson(string mode)
    {
        var bridge = new Bridge { Echo = true };
        if (mode is "pocket" or "replicate") bridge.Data.Remove("objective");
        bridge.Release.SetResult(true);
        Run(bridge, async session =>
        {
            Assert.That(session.CanMark && !session.Teaching, Is.True);
            Assert.That(session.Replicate || session.FirstWalk, Is.False);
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
            marking = session.CanMark;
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

    // The forest floor is planted once. Later readings of the same rack, for ranks after a mark or to
    // catch up with a stale fence, must not plant a second one, even when they carry another report.
    [TestCase(false)]
    [TestCase(true)]
    public void LaterReadingsNeverPlantTheFloorAgain(bool stale)
    {
        var bridge = new Bridge { Echo = !stale, Stale = stale };
        bridge.Data["regeneration"] = JObject.Parse("{gridCellM:2.5,cells:[],naturalPlants:null}");
        bridge.Later = (JObject)bridge.Data.DeepClone();
        bridge.Later["regeneration"] = JObject.Parse("{cells:'odd'}");
        bridge.Release.SetResult(true);
        var planted = new List<JToken>();
        IEnumerator<float> Watch(JObject data)
        {
            planted.Add(data["regeneration"]);
            yield break;
        }
        Run(bridge, async session =>
        {
            session.Propose("A", "CropTree");
            await WaitFor(() => !session.Sending && bridge.Calls.Count(c => c == "GET rack-snapshot") >= 2);
            session.RequestRivals();
            await Task.Delay(50);
        }, plant: _ => Watch);
        Assert.That(planted.Count, Is.EqualTo(1));
        Assert.That((float)planted[0]["gridCellM"], Is.EqualTo(2.5f));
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

    // The review's sequence (2026-12-24): a mark is made while the reading after the last one still
    // travels, that old reading lands first, and the mark's own answer is slow.
    [Test]
    public void AnOldReadingThatLandsLateNeverTouchesTheMarkOnItsWay()
    {
        var bridge = new Bridge { Live = true };
        var reading = bridge.Hold("rack-snapshot", 2);
        var clearing = bridge.Hold("proposals", 2);
        var hints = new List<string>();
        var confirmed = new List<string>();
        Run(bridge, async session =>
        {
            session.Hint += hints.Add;
            session.Confirmed += (id, mark) => confirmed.Add(mark);
            session.Propose("A", "HabitatTree");
            await WaitFor(() => bridge.Count("rack-snapshot") == 2 && !session.Sending);
            session.Propose("A", "");
            await WaitFor(() => bridge.Proposals.Count == 2);
            Assert.That(bridge.MarkOf("A"), Is.Empty, "the server has taken the clear, the player has not heard yet");
            reading.SetResult(true);
            await Task.Delay(60);
            Assert.That(session.Sending, Is.True, "the clear is still on its way");
            Assert.That(session.Intended("A", "HabitatTree"), Is.Empty);
            session.Undo();
            await Task.Delay(60);
            Assert.That(hints, Has.Count.EqualTo(1).And.Some.Contains("Wait"));
            Assert.That(bridge.Proposals.Count, Is.EqualTo(2), "nothing went out on the old fence");
            clearing.SetResult(true);
            await WaitFor(() => !session.Sending);
            session.Undo();
            await WaitFor(() => !session.Sending && bridge.Proposals.Count == 3);
            Assert.That(bridge.MarkOf("A"), Is.EqualTo("HabitatTree"), "Undo restores the mark");
            session.Undo();
            await WaitFor(() => !session.Sending && bridge.Proposals.Count == 4);
            session.Undo();
        });
        Assert.That(confirmed, Is.EqualTo(new[] { "HabitatTree", "", "HabitatTree", "" }));
        Assert.That(bridge.MarkOf("A"), Is.Empty);
        Assert.That(bridge.Proposals.Count, Is.EqualTo(4), "one request for each change and no retry");
        Assert.That(hints.Last(), Does.Contain("No change to undo"));
    }

    // Undo while the reading travels, and a new Crop Tree sprayed while the undo travels.
    [Test]
    public void AReadingBetweenUndoAndANewCropTreeMixesNeitherUp()
    {
        var bridge = new Bridge { Live = true };
        var reading = bridge.Hold("rack-snapshot", 2);
        var undo = bridge.Hold("proposals", 2);
        string can = "CropTree";
        var seen = new List<(string, string, bool, string)>();
        Run(bridge, async session =>
        {
            session.Confirmed += (id, mark) =>
            {
                can = RackGestures.AfterConfirm(can, mark, session.UndoConfirmed, session.AutoFell);
                seen.Add((id, mark, session.UndoConfirmed, can));
            };
            session.Propose("A", "CropTree");
            await WaitFor(() => bridge.Count("rack-snapshot") == 2 && !session.Sending);
            can = "CropTree";
            session.Undo();
            await WaitFor(() => bridge.Proposals.Count == 2);
            reading.SetResult(true);
            await Task.Delay(60);
            session.Propose("B", "CropTree");
            await Task.Delay(60);
            Assert.That(bridge.Proposals.Count, Is.EqualTo(2), "one change travels at a time");
            undo.SetResult(true);
            await WaitFor(() => !session.Sending && bridge.Proposals.Count == 3);
            session.Undo();
            await WaitFor(() => !session.Sending && bridge.Proposals.Count == 4);
        });
        Assert.That(seen, Is.EqualTo(new[] { ("A", "CropTree", false, "PendingFell"), ("A", "", true, "CropTree"),
            ("B", "CropTree", false, "PendingFell"), ("B", "HabitatTree", true, "PendingFell") }));
        Assert.That((bridge.MarkOf("A"), bridge.MarkOf("B")), Is.EqualTo(("", "HabitatTree")));
    }

    // The page changed a mark, so the next spray meets a stale fence. The walk catches up, and the
    // reading asked for before all that may not put its old candidates back.
    [Test]
    public void AReadingOlderThanACatchUpIsIgnored()
    {
        var bridge = new Bridge { Live = true };
        var reading = bridge.Hold("rack-snapshot", 2);
        var refreshed = new List<string>();
        Run(bridge, async session =>
        {
            session.Refreshed += (id, mark) => refreshed.Add(id);
            session.Propose("A", "HabitatTree");
            await WaitFor(() => bridge.Count("rack-snapshot") == 2 && !session.Sending);
            bridge.Apply("B", "ClearMark");
            session.Propose("A", "");
            await WaitFor(() => !session.Sending && bridge.MarkOf("A") == "");
            reading.SetResult(true);
            await WaitFor(() => !session.ReadingOwed && bridge.Count("rack-snapshot") == 4);
            await Task.Delay(60);
            Assert.That(session.Candidates.Crop("A") && session.Candidates.Crop("B"), Is.True, "the newest reading is the one shown");
            session.Undo();
            await WaitFor(() => !session.Sending && bridge.MarkOf("A") == "HabitatTree");
        });
        Assert.That(refreshed, Is.EqualTo(new[] { "B" }));
        Assert.That(bridge.Count("rack-snapshot"), Is.LessThanOrEqualTo(5), "it never asks in a loop");
    }

    [Test]
    public void ARefusedMarkDuringAReadingLeavesUndoAlone()
    {
        var bridge = new Bridge { Live = true, RefuseTree = "B" };
        var reading = bridge.Hold("rack-snapshot", 2);
        var refused = bridge.Hold("proposals", 2);
        var notices = new List<string>();
        Run(bridge, async session =>
        {
            session.Notice += notices.Add;
            session.Propose("A", "CropTree");
            await WaitFor(() => bridge.Count("rack-snapshot") == 2 && !session.Sending);
            session.Propose("B", "PendingFell");
            await WaitFor(() => bridge.Proposals.Count == 2);
            reading.SetResult(true);
            await Task.Delay(60);
            session.Undo();
            await Task.Delay(30);
            Assert.That(bridge.Proposals.Count, Is.EqualTo(2));
            refused.SetResult(true);
            await WaitFor(() => !session.Sending);
            session.Undo();
            await WaitFor(() => !session.Sending && bridge.Proposals.Count == 3);
        });
        Assert.That(notices, Has.Count.EqualTo(1));
        Assert.That((bridge.MarkOf("A"), bridge.MarkOf("B")), Is.EqualTo(("", "HabitatTree")));
    }

    // Closing waits for the change on its way and for the reading to stop before it gives the rack back.
    [Test]
    public void ClosingWaitsForTheChangeOnItsWay()
    {
        var bridge = new Bridge { Live = true };
        var reading = bridge.Hold("rack-snapshot", 2);
        var marking = bridge.Hold("proposals", 2);
        int confirmed = 0;
        Run(bridge, async session =>
        {
            session.Confirmed += (id, mark) => confirmed++;
            session.Propose("A", "CropTree");
            await WaitFor(() => bridge.Count("rack-snapshot") == 2 && !session.Sending);
            session.Propose("B", "");
            await WaitFor(() => bridge.Proposals.Count == 2);
            reading.SetResult(true);
            await Task.Delay(60);
            session.BeginClose();
            await Task.Delay(200);
            Assert.That(bridge.Calls, Has.No.Member("POST unlock"));
            marking.SetResult(true);
            await WaitFor(() => session.Finished);
        });
        Assert.That(confirmed, Is.EqualTo(2));
        Assert.That(bridge.Calls.Last(), Is.EqualTo("POST unlock"));
        Assert.That(bridge.MarkOf("B"), Is.Empty);
    }

    // A reading is only for hints. One that fails neither ends the walk nor stops the next mark, and
    // it is asked again later rather than in a loop.
    [Test]
    public void AFailedReadingIsForgivenAndAskedForAgain()
    {
        var bridge = new Bridge { Live = true, FailReading = 2 };
        Run(bridge, async session =>
        {
            session.Propose("A", "CropTree");
            await WaitFor(() => bridge.Count("rack-snapshot") == 2 && !session.Sending);
            await Task.Delay(60);
            Assert.That((session.Problem, session.CanMark, session.ReadingOwed), Is.EqualTo(((string)null, true, true)));
            Assert.That(bridge.Count("rack-snapshot"), Is.EqualTo(2));
            session.RequestRivals();
            await WaitFor(() => !session.ReadingOwed);
            Assert.That(session.Candidates.Crop("B") || session.Candidates.Crop("A"), Is.False, "both carry a mark now");
            session.Propose("B", "");
            await WaitFor(() => !session.Sending && session.Candidates.Crop("B"));
        });
        Assert.That(bridge.Count("rack-snapshot"), Is.EqualTo(4));
    }

    // The walk ends because a change was refused for good. A reading that fails with it must not
    // wipe the reason away.
    [Test]
    public void AFailedReadingNeverHidesWhyTheWalkEnded()
    {
        var bridge = new Bridge { Live = true };
        bridge.Hold("rack-snapshot", 2);
        var session = Run(bridge, async walk =>
        {
            walk.Propose("A", "CropTree");
            await WaitFor(() => bridge.Count("rack-snapshot") == 2 && !walk.Sending);
            bridge.FailProposals = "WorkPlanAlreadyApproved";
            walk.Propose("A", "");
            await WaitFor(() => walk.Finished);
        }, problem: true);
        Assert.That(session.Problem, Does.Contain("approved"));
    }

    // A rack in the second-half step. A is a Crop Candidate whose only competitor in reach, B, is a Habitat Tree.
    static Bridge SecondHalf()
    {
        var bridge = new Bridge { Live = true, Ranking = JObject.Parse("{A:[{treeId:'B',rank:1},{treeId:'dead',rank:2}]}") };
        bridge.Data["rack"]["areaId"] = "MA-A";
        bridge.Data["objective"] = JObject.Parse("{id:'s1-replicate',targets:{CropTree:4,PendingFell:4}}");
        bridge.Data["trees"][0]["candidate"] = JObject.Parse("{crop:true,habitat:false}");
        return bridge;
    }

    static bool Stands(string id) => id is "A" or "B" or "buffer" or "short" or "dead";

    // The one list behind the count, the guide, the floor rings and the tablet.
    static List<string> Suggested(Bridge bridge, RackSession session) => RackHalf.Suggested(bridge.Data["trees"]
        .Where(t => !(bool)t["inBuffer"]).Select(t => new RackHalfTree((string)t["treeId"], (float)t["zM"], (bool)t["isLiving"], RackSession.Mark(t),
            (bool)t["isLiving"] && (float)t["heightM"] >= .8f, session.Candidates.Crop((string)t["treeId"]))).ToList(),
        new string[0], session.KnownRivals, 20);

    static Task Look(RackSession session) => Task.CompletedTask;

    [Test]
    public void WorkPlanWaitsForConfirmedMarksAndDiscardsAnOvertakenAnswer()
    {
        var host = new Bridge { Live = true };
        var first = host.Hold("projection", 1);
        var accepted = host.Hold("proposals", 1);
        Run(host, async session =>
        {
            session.ReadPlan();
            Assert.That(session.Projection.Describe(0), Does.StartWith("Reading"));
            var request = host.Plans.Single();
            Assert.That(request.Address.AbsoluteUri, Is.EqualTo("http://127.0.0.1:1/s/" + new string('b', 64) + "/api/multi/plan/projection"));
            Assert.That(JToken.DeepEquals(request.Body, new JObject { ["fence"] = host.Data["fence"] }), Is.True);
            Assert.That(session.Propose("A", "CropTree"), Is.True);
            session.ReadPlan();
            Assert.That(host.Plans.Count, Is.EqualTo(1));
            accepted.SetResult(true);
            await WaitFor(() => host.Plans.Count == 2 && !session.Projection.Waiting);
            Assert.That((int)host.Plans[1].Body["fence"]["planStateRevision"], Is.EqualTo(2));
            Assert.That(session.Projection.Describe(0), Is.EqualTo("48.2  →  46.2 m²/ha"));
            Assert.That(session.Projection.Describe(1), Does.Contain("unavailable"));
            first.SetResult(true);
            await Task.Delay(50);
            Assert.That(session.Projection.Describe(0), Is.EqualTo("48.2  →  46.2 m²/ha"));
        });
    }

    [TestCase(true)]
    [TestCase(false)]
    public void WorkPlanFailureOrStaleFenceOnlyAffectsTheProjection(bool missingRoute)
    {
        var host = new Bridge { Live = true };
        Run(host, async session =>
        {
            session.ReadPlan();
            await WaitFor(() => !session.Projection.Waiting);
            Assert.That(session.Projection.Describe(0), Does.Contain("47.2"));
            host.WrongPlan = !missingRoute;
            host.FailPlan = missingRoute;
            await Spray(session, "A", "CropTree");
            await WaitFor(() => !session.Projection.Waiting);
            Assert.That(session.Projection.Describe(0), Does.Contain("unavailable"));
            Assert.That(session.CanMark, Is.True);
            Assert.That(session.Problem, Is.Null);
        });
    }

    static async Task Spray(RackSession session, string id, string mark)
    {
        session.Propose(id, mark);
        await WaitFor(() => !session.Sending && !session.ReadingOwed);
    }

    // Marks A, learns that nothing beside it can be marked, and clears it again.
    static RackSession FirstWalk(Bridge bridge) => Run(bridge, async session =>
    {
        Assert.That(Suggested(bridge, session), Is.EqualTo(new[] { "A" }), "nothing is known against it yet");
        await Spray(session, "A", "CropTree");
        await Spray(session, "A", "");
        Assert.That(Suggested(bridge, session), Is.Empty);
    }, "replicate");

    static void WithSavedRanks(Action test)
    {
        string saved = UnityEngine.PlayerPrefs.HasKey(RackRankMemory.Key) ? UnityEngine.PlayerPrefs.GetString(RackRankMemory.Key) : null;
        try
        {
            UnityEngine.PlayerPrefs.DeleteKey(RackRankMemory.Key);
            test();
        }
        finally
        {
            if (saved == null) UnityEngine.PlayerPrefs.DeleteKey(RackRankMemory.Key);
            else UnityEngine.PlayerPrefs.SetString(RackRankMemory.Key, saved);
            UnityEngine.PlayerPrefs.Save();
        }
    }

    // The second review's sequence (2026-12-24): go back to the Woodland Map, change nothing, walk again.
    [Test]
    public void AnUnchangedReturnDoesNotSuggestTheClearedTreeAgain() => WithSavedRanks(() =>
    {
        var bridge = SecondHalf();
        RackRankMemory.Keep(FirstWalk(bridge));
        var again = Run(bridge, Look, "replicate");
        Assert.That(again.Rivals, Is.Empty, "the opening snapshot does not rank a cleared tree");
        Assert.That(again.Candidates.Crop("A"), Is.True, "and the engine still calls it a candidate");
        RackRankMemory.Recall(again, Stands);
        Assert.That(Suggested(bridge, again), Is.Empty);
        // A walk that learns nothing leaves the record for the one after it.
        RackRankMemory.Keep(Run(bridge, Look, "replicate"));
        var third = Run(bridge, Look, "replicate");
        RackRankMemory.Recall(third, Stands);
        Assert.That(Suggested(bridge, third), Is.Empty);
    });

    [TestCase(true)]
    [TestCase(false)]
    public void OnlyTheMapCanReopenAnEarlierHabitatChoice(bool onTheMap) => WithSavedRanks(() =>
    {
        var bridge = SecondHalf();
        var first = FirstWalk(bridge);
        RackRankMemory.Keep(first);
        if (onTheMap) bridge.Apply("B", "ClearMark");
        else
        {
            var freeing = Run(bridge, session => Spray(session, "B", ""), "replicate");
            RackRankMemory.Keep(freeing);
        }
        var again = Run(bridge, Look, "replicate");
        Assert.That(again.RankIdentity, Is.EqualTo(first.RankIdentity), "a mark does not make a ranking old");
        RackRankMemory.Recall(again, Stands);
        Assert.That(again.KnownRivals["A"], Is.EqualTo(new[] { "B", "dead" }));
        Assert.That(Suggested(bridge, again), Is.EqualTo(onTheMap ? new[] { "A", "B" } : Array.Empty<string>()));
        bridge.Apply("B", "HabitatTree");
        Assert.That(Suggested(bridge, again), Is.Empty, "and not once it is protected again");
    });

    [TestCase("fence.sessionId", "'another'")]
    [TestCase("fence.source.manifestContentHash", "'another'")]
    [TestCase("fence.source.experimentId", "'another'")]
    [TestCase("fence.source.p1AlgorithmVersion", "'another'")]
    [TestCase("fence.source.growthModelVersion", "2")]
    [TestCase("fence.source.ecologicalYear", "1")]
    [TestCase("fence.source.annualRevision", "2")]
    [TestCase("fence.source.workRevision", "2")]
    [TestCase("rack.areaId", "'MA-B'")]
    [TestCase("objective.id", "'another-step'")]
    public void AListFromAnyOtherStandOrStepIsForgotten(string path, string value) => WithSavedRanks(() =>
    {
        var bridge = SecondHalf();
        RackRankMemory.Keep(FirstWalk(bridge));
        bridge.Data.SelectToken(path).Replace(JToken.Parse(value));
        var again = Run(bridge, Look, "replicate");
        RackRankMemory.Recall(again, Stands);
        Assert.That(again.KnownRivals, Is.Empty);
        Assert.That(Suggested(bridge, again), Is.EqualTo(new[] { "A" }), "suggested rather than wrongly hidden");
    });

    [Test]
    public void ANewerListFromTheEngineReplacesARememberedOne() => WithSavedRanks(() =>
    {
        var bridge = SecondHalf();
        var remembered = new Dictionary<string, IReadOnlyList<string>> { ["A"] = new[] { "short" }, ["B"] = new[] { "A" } };
        var walk = Run(bridge, async session =>
        {
            session.Remember(remembered);
            Assert.That(session.KnownRivals["A"], Is.EqualTo(new[] { "short" }));
            await Spray(session, "A", "CropTree");
            Assert.That(session.KnownRivals["A"], Is.EqualTo(new[] { "B", "dead" }));
            session.Remember(remembered);
            Assert.That(session.KnownRivals["A"], Is.EqualTo(new[] { "B", "dead" }), "whichever comes first");
            Assert.That(session.Rivals.ContainsKey("B"), Is.False, "a remembered list is never shown as the engine's current one");
        }, "replicate");
        RackRankMemory.Keep(walk);
        var again = Run(bridge, Look, "replicate");
        RackRankMemory.Recall(again, Stands);
        Assert.That(again.KnownRivals["A"], Is.EqualTo(new[] { "B", "dead" }), "and the newer one is what is kept");
    });

    // The stand changes under an open walk: the walk catches up, and forgets what was ranked before.
    [Test]
    public void AStandThatChangesDuringTheWalkMakesOldListsForgotten()
    {
        var bridge = SecondHalf();
        string before = null, after = null;
        Run(bridge, async session =>
        {
            session.Remember(new Dictionary<string, IReadOnlyList<string>> { ["short"] = new[] { "B" } });
            before = session.RankIdentity;
            bridge.Apply("B", "ClearMark");
            await Spray(session, "A", "CropTree");
            Assert.That(session.KnownRivals.Keys, Is.EquivalentTo(new[] { "short", "A" }), "a mark on the map changes nothing");
            bridge.Data["fence"]["source"]["workRevision"] = 2;
            await Spray(session, "A", "");
            Assert.That(session.KnownRivals.Keys, Is.EquivalentTo(new[] { "A" }), "only what the engine has ranked since");
            after = session.RankIdentity;
        }, "replicate");
        Assert.That(after, Is.Not.EqualTo(before));
    }

    [Test]
    public void OddOrOldSavedListsAreHarmless() => WithSavedRanks(() =>
    {
        const string id = "session|MA-A|step|{}";
        string With(string ranked) => new JObject { ["identity"] = id }.ToString(Newtonsoft.Json.Formatting.None).TrimEnd('}') + ranked + "}";
        foreach (string text in new[] { null, "", "   ", "not json", "[]", "null", "7", "{", "{}", With(""), With(",\"ranked\":null"), With(",\"ranked\":[]"),
            With(",\"ranked\":\"A\""), With(",\"ranked\":{\"A\":null}"), With(",\"ranked\":{\"A\":\"B\"}"), With(",\"ranked\":{\"A\":[1]}"),
            With(",\"ranked\":{\"A\":[null]}"), With(",\"ranked\":{\"A\":[[\"B\"]]}"), With(",\"ranked\":{\"A\":[\"gone\"]}"),
            With(",\"ranked\":{\"A\":[\"A\"]}"), With(",\"ranked\":{\"A\":[\"B\",\"B\"]}"), With(",\"ranked\":{\"gone\":[\"B\"]}"),
            "{\"identity\":7,\"ranked\":{\"A\":[\"B\"]}}", "{\"ranked\":{\"A\":[\"B\"]}}",
            // The record the build before this one wrote, for a step's starting marks.
            RackHalfMemory.Encode(id, new RackHalfBaseline(new[] { "A" }, new string[0], new string[0])) })
            Assert.That(RackRankMemory.Decode(id, text, Stands), Is.Empty, text);
        Assert.That(RackRankMemory.Decode(null, With(",\"ranked\":{\"A\":[\"B\"]}"), Stands), Is.Empty);
        // One odd list does not cost the sound ones, and an empty list is the engine's own answer.
        var kept = RackRankMemory.Decode(id, With(",\"ranked\":{\"A\":[\"B\"],\"B\":[3],\"dead\":[]}"), Stands);
        Assert.That(kept.Keys, Is.EquivalentTo(new[] { "A", "dead" }));

        // Through a real walk: no record, nonsense, and a number where the text should be.
        var bridge = SecondHalf();
        foreach (var save in new Action[] { () => { }, () => UnityEngine.PlayerPrefs.SetString(RackRankMemory.Key, "{\"identity\":"),
            () => UnityEngine.PlayerPrefs.SetInt(RackRankMemory.Key, 5) })
        {
            save();
            var walk = Run(bridge, Look, "replicate");
            RackRankMemory.Recall(walk, Stands);
            Assert.That(Suggested(bridge, walk), Is.EqualTo(new[] { "A" }));
        }
        RackRankMemory.Keep(FirstWalk(bridge));
        var after = Run(bridge, Look, "replicate");
        RackRankMemory.Recall(after, Stands);
        Assert.That(Suggested(bridge, after), Is.Empty, "and the next walk writes a sound one over it");
    });
}
