using System.Text.Json;
using System.Text.Json.Nodes;

// No argument runs everything. One part name runs that part alone, so the slow parts can run side by side.
string? part = args is [var named] ? named : null;
if (part is not (null or "--stand" or "--regeneration" or "--planting" or "--bridge")) throw new ArgumentException("unknown part " + part);
if (part is null or "--stand")
    using (var standHarness = new Harness()) await ScenarioOneApiTests.Run(standHarness);
if (part is null or "--regeneration")
    using (var regenerationHarness = new Harness()) await RegenerationTests.Run(regenerationHarness);
if (part is null or "--planting")
{
    await WalkPlantingTests.Run();
    using (var plantingHarness = new Harness()) await DraftPlantingTests.Run(plantingHarness);
}
if (part is not (null or "--bridge")) return;
using (var pinHarness = new Harness()) await GroundPinTests.Run(pinHarness);
using (var mapHarness = new Harness()) await RackMapSummaryTests.Run(mapHarness);
using (var stumpHarness = new Harness()) await StumpSpeciesTests.Run(stumpHarness);
using (var saveHarness = new Harness()) await SaveSlotGuardTests.Run(saveHarness);
using (var scenarioTwoHarness = new Harness()) await ScenarioTwoApiTests.Run(scenarioTwoHarness);
using var h = new Harness();
const string bridge = "unity-bridge/";
const string walk = bridge + "walk", cancel = walk + "/cancel";
const string snapshot = bridge + "rack-snapshot?rack=";
const string acquire = bridge + "lock", release = bridge + "unlock", status = bridge + "status", submit = bridge + "proposals";
static string Id(JsonNode tree) => tree["treeId"]!.GetValue<string>();
static JsonNode[] Trees(JsonNode rack) => rack["trees"]!.AsArray().OfType<JsonNode>().ToArray();
async Task<JsonNode[]> MapTrees() => (await h.Call(bridge + "rack-map-summary"))["racks"]!.AsArray()
    .OfType<JsonNode>().SelectMany(Trees).ToArray();
static object Mark(string treeId, string mark) => new { treeId, mark };
static object Body(string leaseId, JsonNode fence, params object[] proposals) => new { leaseId, fence, proposals };
static JsonNode Fence(JsonNode view) => JsonSerializer.SerializeToNode(new
{
    sessionId = view["sessionId"], source = view["source"], planStateRevision = view["planStateRevision"],
})!;
async Task<string> Lock() => (await h.Call(acquire, new { }))["leaseId"]!.ToString();
async Task<JsonNode> View() => (await h.Call("multi/view"))["view"]!;
static string Code(JsonNode response) => response["refusal"]!["code"]!.ToString();
void Check(bool ok, string label) => h.Check(ok, label);

var frame = await h.Call("multi/view");
var initial = frame["view"]!;
var first = await h.Call(snapshot + "0");
var last = await h.Call(snapshot + "1&bufferM=-5");
Check(first["bufferM"]!.GetValue<int>() == 25 && last["bufferM"]!.GetValue<int>() == 0, "default and lower clamp");
Check((await h.Call(snapshot + "1&bufferM=44"))["bufferM"]!.GetValue<int>() == 40, "upper clamp");
Check(JsonNode.DeepEquals(first["fence"], Fence(initial)), "snapshot fence");
var stand = first["stand"]!;
Check((int)stand["widthM"]! == 88 && (int)stand["lengthM"]! == 44 && (int)stand["rackCount"]! == 2 &&
      (int)stand["elevationM"]! == 0 && (int)stand["year"]! == 0 && stand["coordinateFrame"]!.ToString().Contains("east"),
      "stand extent and frame");
Check(first["rack"]!["areaId"]!.ToString() == "MA-A" && (int)first["rack"]!["bounds"]!["maxXM"]! == 40 &&
    (int)last["rack"]!["index"]! == 1 && (int)last["rack"]!["bounds"]!["maxZM"]! == 44, "first and last bounds");
Check(Trees(first).Any(t => (bool)t["inBuffer"]!) && Trees(last).All(t => !(bool)t["inBuffer"]!), "buffer flags");
var species = frame["ecology"]!["speciesByTreeId"]!;
Check(species.AsObject().Count > 0, "mixed woodland");
for (int i = 0; i < 2; i++)
{
    var area = initial["areas"]![i]!;
    var trees = Trees(i == 0 ? first : last).Where(t => !(bool)t["inBuffer"]!).ToDictionary(Id);
    Check(trees.Count == area["trees"]!.AsArray().Count, "all selected stems");
    foreach (var t in Trees(area))
    {
        var actual = trees[Id(t)];
        Check(new[] { "heightM", "dbhCm", "crownRadiusM", "isLiving" }.All(k => JsonNode.DeepEquals(t[k], actual[k])) &&
            JsonNode.DeepEquals(t["xm"], actual["xM"]) && JsonNode.DeepEquals(t["zm"], actual["zM"]) &&
            (int)actual["yM"]! == 0 && (int)actual["rackIndex"]! == i && JsonNode.DeepEquals(area["areaId"], actual["areaId"]) &&
            actual["speciesId"]!.ToString() == (species[Id(t)]?.ToString() ?? "sitka-spruce"), "engine fields " + Id(t));
    }
}
// Check the buffer against distances to densely sampled points of the angled MA-B boundary, not the server's formula.
var corners = last["rack"]!["polygon"]!.AsArray().Select(v => (X: (double)v!["xM"]!, Z: (double)v["zM"]!)).ToArray();
var edge = corners.SelectMany((p, i) => Enumerable.Range(0, 20000).Select(step =>
{
    var q = corners[(i + 1) % corners.Length];
    return (X: p.X + (q.X - p.X) * step / 20000, Z: p.Z + (q.Z - p.Z) * step / 20000);
})).ToArray();
var westStems = Trees(initial["areas"]![0]!).ToDictionary(Id, t =>
    edge.Min(p => Math.Sqrt(Math.Pow(p.X - t["xm"]!.GetValue<float>(), 2) + Math.Pow(p.Z - t["zm"]!.GetValue<float>(), 2))));
foreach (int metres in new[] { 12, 20, 25, 30 })
{
    var buffered = Trees(await h.Call(snapshot + $"1&bufferM={metres}")).Where(t => (bool)t["inBuffer"]!).Select(Id).ToHashSet();
    Check(westStems.All(s => Math.Abs(s.Value - metres) < .005 || buffered.Contains(s.Key) == s.Value < metres), $"{metres} m buffer geometry");
}
foreach (var query in new[] { "", "?rack=2", "?rack=-1", "?rack=0.1", "?rack=0&rack=1", "?rack=0&unknown=true",
    "?rack=0&bufferM=", "?rack=0&bufferM=no", "?rack=0&bufferM=NaN", "?rack=0&bufferM=Infinity", "?rack=0&bufferM=1e999" })
    Check((await h.Call(bridge + "rack-snapshot" + query, status: 400))["error"]!["message"] is not null, query);
Console.WriteLine("PASS snapshot, engine parity and bad input");

var ids = Trees(first).Select(Id).Take(6).ToArray();
var a = ids[0]; var b = ids[1]; var c = ids[2]; var d = ids[3];
var fence = first["fence"]!;
await h.Call(acquire, new { }, 403, origin: false);
foreach (string raw in new[] { "[]", "null", """{"leaseId":null}""", """{"leaseId":4}""", """{"x":0}""", """{"leaseId":"x","leaseId":"x"}""" })
    await h.Call(acquire, raw, 400);

Check((string?)(await h.Call(walk))["state"] == "idle", "no walk yet");
var registration = new { rackIndex = 1, fence };
await h.Call(walk, registration, 403, origin: false);
await h.Call(walk, new { fence }, 400);
await h.Call(walk, new { rackIndex = 0 }, 400);
await h.Call(walk, new { rackIndex = 0, fence, extra = 1 }, 400);
await h.Call(walk, new { rackIndex = 2, fence }, 409);
await h.Call(walk, new { rackIndex = -1, fence }, 409);
await h.Call(cancel, new { }, 400);
await h.Call(cancel, new { walkId = "bad" }, 400);
var opening = await h.Call(walk, registration);
var cancelBody = new { walkId = opening["walkId"] };
Check((string?)opening["state"] == "opening" && (int)opening["rackIndex"]! == 1 &&
    (int)opening["bufferM"]! == 25 && JsonNode.DeepEquals(opening, await h.Call(walk)), "registered rack");
Check(!(bool)(await h.Call(status))["locked"]!, "registration never locks");
await h.Call(walk, registration, 409);
await h.Call(cancel, cancelBody, 403, origin: false);
await h.Call(cancel, new { walkId = opening["walkId"], leaseId = "x" }, 400);
Check((string?)(await h.Call(cancel, cancelBody))["state"] == "cancelled", "cancel before launch");
var plainLease = await Lock();
var plain = await h.Call(walk);
Check(plain["rackIndex"] is null && (string?)plain["state"] == "walking" && !plain.ToString().Contains(plainLease), "plain lease");
await h.Call(cancel, cancelBody, 409);
Check((bool)(await h.Call(status))["locked"]!, "old cancel cannot release a new lock");
await h.Call(cancel, new { walkId = plain["walkId"] });
await h.Call(acquire, new { leaseId = plainLease }, 409);
await h.Call(release, new { leaseId = plainLease }, 409);
await h.Call(submit, Body(plainLease, fence, Mark(a, "CropTree")), 409);
opening = await h.Call(walk, registration);
var lease = await h.Call(acquire, new { });
var walking = await h.Call(walk);
Check((string?)walking["state"] == "walking" && JsonNode.DeepEquals(walking["walkId"], opening["walkId"]) &&
    (int)walking["rackIndex"]! == 1 && !walking.ToString().Contains(lease["leaseId"]!.ToString()), "registered walk acquired");
await h.Call(walk, registration, 409);
var leaseId = lease["leaseId"]!.ToString();
Check(leaseId.Length == 64 && (int)lease["heartbeatSeconds"]! == 15 && (int)lease["expiresInSeconds"]! == 60, "lease response");
var state = await h.Call(status);
Check((bool)state["locked"]! && !state.ToString().Contains(leaseId) && state["leaseId"] is null, "status privacy");
Check(Code(await h.Call(acquire, new { }, 409)) == "UnityBridgeLocked", "conflict");
await h.Call(release, new { }, 400);
await h.Call(release, new { leaseId = "wrong" }, 409);
await h.Call(acquire, new { leaseId = "wrong" }, 409);
h.Clock.Advance(45);
Check((int)(await h.Call(status))["remainingSeconds"]! == 15, "elapsed");
Check((await h.Call(acquire, new { leaseId }))["leaseId"]!.ToString() == leaseId, "heartbeat");
h.Clock.Advance(16);
Check((int)(await h.Call(status))["remainingSeconds"]! == 44, "renewal");
await h.Call("multi/view");
await h.Call("multi/stand", new { fence, lanes = new[] { "MA-A" } });

// A separate inventory makes a new read, write or dual-method endpoint an explicit test decision.
var reads = new[] { "hit", "competition", "multi/hit", "multi/cell", "multi/scots-pine/tree", "multi/birch-alder/tree",
    "multi/competition", "multi/candidates", "multi/tree/history", "multi/prune/batch/quote", "multi/stand",
    "multi/year/preview-review", "multi/history/year", "multi/plan/projection", "multi/history/timeline",
    "multi/economy/quote", "multi/economy/history/year", "multi/woodland/preview", "multi/quick-mark/preview",
    "multi/extend-treatment/preview", "multi/extraction-rack/options" };
var shared = new[] { "crop/mark", "crop/unmark", "pending/add", "pending/remove", "plan/approve", "plan/cancel",
    "plan/execute", "year/advance" };
var writes = shared.Concat(shared.Concat(new[] { "save", "load", "saves/recover",
    "checkpoints/save", "checkpoints/load", "checkpoints/recover", "habitat/mark", "habitat/unmark",
    "year/skip", "plan/discard", "salvage/set", "prune/add", "prune/remove", "prune/batch/queue", "clear/add", "clear/remove",
    "plant/add", "shelter/add", "spot-clear/add", "planting/remove", "economy/session", "economy/executor",
    "economy/disposition", "woodland/new", "woodland/inspection/load", "woodland/inspection/exit",
    "extend-treatment/accept", "quick-mark/stage", "extraction-rack/stage", "extraction-rack/return-to-draft",
    "extraction-rack/return-orders" }).Select(p => "multi/" + p)).ToArray();
// The Calibration Workbench POSTs do write, but only to the workbench's own in-memory stand and casebook. PlayerApi
// registers them after the walk lock wrapper on purpose, so the lock does not refuse them. The check after
// the guard loop proves that they leave the walked woodland alone.
var workbench = new[] { "session", "mark", "tag", "tag/remove", "casebook", "chat", "chat/clear", "tuning" }
    .Select(p => "calibration/" + p).ToArray();
string[] inventory = [.. reads, .. writes, .. workbench, acquire, release, submit, walk, cancel];
Check(h.Posts().Order().SequenceEqual(inventory.Order()), "registered POST inventory: not listed here [" +
    string.Join(", ", h.Posts().Except(inventory)) + "], listed but not registered [" + string.Join(", ", inventory.Except(h.Posts())) + "]");
foreach (string path in writes)
{
    var refusal = await h.Call(path, "{", 409);
    Check(Code(refusal) == "UnityBridgeLocked" && JsonNode.DeepEquals(refusal["error"], refusal["refusal"]) &&
        refusal["error"]!["message"]!.ToString().Contains("3D view"), "guard " + path);
}
foreach (string path in reads.Concat(workbench)) await h.Call(path, "{", 400);
var walkedWoodland = await h.Call("multi/view");
var walkedRack = await h.Call(snapshot + "0");
await h.Call("calibration/session", new { standId = (await h.Call("calibration/stands"))["stands"]![0]!["id"] });
var benchTree = (await h.Call("calibration/state"))["snapshot"]!["trees"]!.AsArray()[0]!["treeId"];
await h.Call("calibration/mark", new { action = "crop", treeId = benchTree });
await h.Call("calibration/tag", new { treeId = benchTree, tag = "should-be-crop" });
await h.Call("calibration/tag/remove", new { number = 1 });
await h.Call("calibration/chat/clear", new { });
Check((int)(await h.Call("calibration/state"))["snapshot"]!["cropMarkCount"]! == 1 &&
    JsonNode.DeepEquals(walkedWoodland, await h.Call("multi/view")) && JsonNode.DeepEquals(walkedRack, await h.Call(snapshot + "0")) &&
    (bool)(await h.Call(status))["locked"]!, "workbench writes during a walk change neither the walked woodland nor its lock");
await h.Call(release, new { leaseId });
Check((string?)(await h.Call(cancel, new { walkId = opening["walkId"] }))["state"] == "returned", "unlock wins");
foreach (string path in writes) await h.Call(path, "{", 400);
Console.WriteLine($"PASS {writes.Length} writer guards, {reads.Length} read POSTs, {workbench.Length} separate workbench POSTs and {h.Posts().Count()} registered POSTs");

var writer = new PausedBody(new { fence, areaId = "MA-A", treeId = d });
var writing = h.Call("multi/crop/mark", writer);
await writer.Reading.Task.WaitAsync(TimeSpan.FromSeconds(5));
Check(Code(await h.Call(acquire, new { }, 409)) == "UnityBridgeBusy", "admitted writer");
Check(Code(await h.Call(walk, registration, 409)) == "UnityBridgeBusy", "registration waits for writer");
writer.Resume.SetResult();
var written = (await writing)["view"]!;
Check(written["areas"]![0]!["cropTreeIds"]!.AsArray().Any(id => id!.ToString() == d), "writer committed before lease");
await h.Call(walk, registration, 409);
fence = Fence(written);
leaseId = await Lock();
var delayed = new PausedBody(Body(leaseId, fence, Mark(d, "ClearMark")));
var delayedResult = h.Call(submit, delayed, 409);
await delayed.Reading.Task.WaitAsync(TimeSpan.FromSeconds(5));
await h.Call(release, new { leaseId });
leaseId = await Lock();
delayed.Resume.SetResult();
Check(Code(await delayedResult) == "UnityBridgeLeaseInvalid", "released and replaced while reading");
var expiring = new PausedBody(Body(leaseId, fence, Mark(d, "ClearMark")));
var expiringResult = h.Call(submit, expiring, 409);
await expiring.Reading.Task.WaitAsync(TimeSpan.FromSeconds(5));
h.Clock.Advance(60);
expiring.Resume.SetResult();
Check(Code(await expiringResult) == "UnityBridgeLeaseInvalid", "expired while reading");
await h.Call(acquire, new { leaseId }, 409);
Check(!(bool)(await h.Call(status))["locked"]!, "expired");
Check(JsonNode.DeepEquals(Fence(await View()), fence), "no late commits");
leaseId = await Lock();
Console.WriteLine("PASS heartbeat, expiry, recovery and in-flight races");

var one = Mark(a, "CropTree");
await h.Call(submit, new { fence, proposals = new[] { one } }, 400);
await h.Call(submit, Body("wrong", fence, one), 409);
await h.Call(submit, Body(leaseId, fence), 400);
await h.Call(submit, Body(leaseId, fence, one, Mark(b, "Fell")), 400);
await h.Call(submit, Body(leaseId, fence, new { treeId = 42, mark = "CropTree" }), 400);
await h.Call(submit, Body(leaseId, fence, new { treeId = b, mark = "CropTree", area = 1 }), 400);
await h.Call(submit, Body(leaseId, fence, new { treeId = b }), 400);
await h.Call(submit, Body(leaseId, fence, new object[] { null! }), 400);
var rawBody = JsonSerializer.Serialize(Body(leaseId, fence, one));
await h.Call(submit, rawBody.Replace("\"mark\":", "\"mark\":\"HabitatTree\",\"mark\":"), 400);
await h.Call(submit, rawBody.Replace("\"source\":", "\"source\":{},\"source\":"), 400);
await h.Call(submit, rawBody.PadRight(16385), 413);
foreach (var key in new[] { "sessionId", "source", "planStateRevision" })
{
    var stale = fence.DeepClone();
    if (key == "sessionId") stale[key] = "other";
    else if (key == "source") stale[key]!["workRevision"] = 999;
    else stale[key] = 999;
    await h.Call(submit, Body(leaseId, stale, one, Mark(b, "PendingFell")), 409);
}
Check(JsonNode.DeepEquals(Fence(await View()), fence), "invalid and stale batches change nothing");

async Task<JsonNode> Propose(params object[] items)
{
    var response = await h.Call(submit, Body(leaseId, fence, items));
    var results = response["results"]!.AsArray();
    int accepted = results.Count(r => (bool)r!["accepted"]!);
    Check(accepted == (int)response["accepted"]! && items.Length - accepted == (int)response["rejected"]! &&
        results.Count == items.Length && results.All(r => !string.IsNullOrWhiteSpace((string?)r!["reason"])), "item counts and reasons");
    Check((int)response["fence"]!["planStateRevision"]! == (int)fence["planStateRevision"]! + accepted, "revision per success");
    fence = response["fence"]!;
    return results;
}
void Codes(JsonNode results, params string[] codes)
{
    var actual = results.AsArray().Select(r => r!["code"]!.ToString());
    Check(actual.SequenceEqual(codes), "expected " + string.Join(", ", codes) + " got " + string.Join(", ", actual));
}

// Admission at 20 seconds, first command at 40 and second at expiry.
h.Clock.SecondsPerRead = 20;
Codes(await Propose(Mark(ids[4], "CropTree"), Mark(ids[5], "CropTree")), "Accepted", "UnityBridgeLeaseInvalid");
h.Clock.SecondsPerRead = 0;
var crashed = await h.Call(walk);
Check((string?)crashed["state"] == "expired" && crashed["changes"]!.AsArray().Count == 1, "preserve pre-expiry changes");
var partial = await h.Call(snapshot + "0");
Check(JsonNode.DeepEquals(partial["fence"], fence) &&
    Trees(partial).Where(t => (bool)t["cropTree"]!).Select(Id).ToHashSet().SetEquals([d, ids[4]]), "no command after expiry");
leaseId = await Lock();
Codes(await Propose(Mark(ids[4], "ClearMark")), "Accepted");
var previous = fence;
Codes(await Propose(one, Mark(b, "HabitatTree"), Mark(c, "PendingFell"), Mark(d, "ClearMark"),
    Mark("missing", "PendingFell")), "Accepted", "Accepted", "Accepted", "Accepted", "UnknownTreeId");
Check(Code(await h.Call(submit, Body(leaseId, previous, Mark(d, "PendingFell")), 409)) == "PlayerPlanStateStale", "stale after write");
var marked = Trees(await h.Call(snapshot + "0")).ToDictionary(Id);
Check((bool)marked[a]["cropTree"]! && (bool)marked[b]["habitatTree"]! && (bool)marked[c]["pendingFell"]! &&
    !(bool)marked[d]["cropTree"]! && !(bool)marked[c]["approvedFell"]!, "snapshot marks");
Codes(await Propose(Mark(a, "PendingFell"), Mark(b, "PendingFell"), Mark(c, "CropTree"), Mark(d, "ClearMark")),
    "CropTreeRetained", "HabitatTreeRetained", "CropAlreadyPlannedForFell", "NothingToClear");
Codes(await Propose(Mark(b, "ClearMark"), Mark(b, "PendingFell"), Mark(c, "HabitatTree"), Mark(d, "CropTree")),
    "DuplicateProposal", "DuplicateProposal", "HabitatAlreadyPlannedForFell", "Accepted");
var swap = await Propose(Mark(a, "HabitatTree"), Mark(b, "CropTree"));
Codes(swap, "Accepted", "Accepted");
Check(swap.AsArray().All(r => r!["reason"]!.ToString().Contains("Replaced")), "swap disclosure");
Codes(await Propose(Mark(a, "ClearMark"), Mark(b, "ClearMark"), Mark(c, "ClearMark")), "Accepted", "Accepted", "Accepted");
Codes(await Propose(Mark(a, "PendingFell"), Mark(b, "HabitatTree")), "Accepted", "Accepted");
var again = await Propose(Mark(a, "PendingFell"));
Codes(again, "WorkDuplicateTreeId");
Check(again[0]!["reason"]!.ToString().Contains("Fell or Prune"), "duplicate order reason");
var after = await View();
Check(after["approved"] is null && after["pending"]!.AsArray().Single()!["treeId"]!.ToString() == a &&
      JsonNode.DeepEquals(initial["events"], after["events"]) && JsonNode.DeepEquals(initial["source"], after["source"]) &&
      after["areas"]!.AsArray().All(area => Trees(area!).All(tree => (bool)tree["isLiving"]!)), "pending only, no execution or year change");
var chunk = Enumerable.Range(1, 150).Select(i => Mark(i.ToString("D64"), "HabitatTree")).ToArray();
int bytes = JsonSerializer.SerializeToUtf8Bytes(Body(leaseId, fence, chunk)).Length;
Check(bytes <= 16384 && (await Propose(chunk)).AsArray().All(r => r!["code"]!.ToString() == "UnknownTreeId"), "150-item chunk");
Console.WriteLine($"PASS proposals, swaps, protections, clear, stale fences, strict parsing and 150-item body ({bytes} bytes)");

// Set up approval and a stump exclusively through the ordinary page, outside the lease.
await h.Call(release, new { leaseId });
var net = (await h.Call(walk))["changes"]!.AsArray().ToDictionary(t => Id(t!));
Check(net.Count == 3 && net[a]!["before"] is null && (string?)net[a]!["after"] == "PendingFell" &&
    (string?)net[b]!["after"] == "HabitatTree" && (string?)net[ids[4]]!["before"] == "CropTree" &&
    net[ids[4]]!["after"] is null, "net edits across batches exclude undone changes");
leaseId = await Lock();
Codes(await Propose(Mark(b, "CropTree")), "Accepted");
var stopped = await h.Call(cancel, new { walkId = (await h.Call(walk))["walkId"] });
var change = stopped["changes"]!.AsArray().Single()!;
Check((string?)change["before"] == "HabitatTree" && (string?)change["after"] == "CropTree" &&
    (string?)stopped["state"] == "cancelled", "cancel preserves swap");
leaseId = await Lock();
Codes(await Propose(Mark(b, "HabitatTree")), "Accepted");
await h.Call(release, new { leaseId });
Console.WriteLine("PASS registration, plain lock, cancellation, stale identities and net edits");
var approved = (await h.Call("multi/plan/approve", new { fence }))["view"]!;
fence = Fence(approved);
leaseId = await Lock();
Codes(await Propose(Mark(b, "ClearMark"), Mark(c, "HabitatTree"), Mark(d, "PendingFell")),
    "WorkPlanAlreadyApproved", "WorkPlanAlreadyApproved", "WorkPlanAlreadyApproved");
Check(JsonNode.DeepEquals(Fence(await View()), fence), "approval unchanged");
var planned = await h.Call(snapshot + "0");
Check(!(bool)first["workPlanApproved"]! && (bool)planned["workPlanApproved"]! &&
    Trees(planned).Where(t => (bool)t["approvedFell"]!).Select(Id).SequenceEqual([a]) &&
    Trees(planned).All(t => !(bool)t["pendingFell"]!), "approved plan and Fell shown");
await h.Call(release, new { leaseId });
await h.Call("multi/plan/execute", new { fence, planId = approved["approved"]!["planId"], executionKey = approved["approved"]!["executionKey"] });
var cut = await h.Call(snapshot + "0");
Check(Trees(cut).All(t => Id(t) != a) && !(bool)cut["workPlanApproved"]!, "stump excluded from standing trees and plan finished");
Check((await MapTrees()).All(t => Id(t) != a), "stump excluded from rack map");
var stump = cut["stumps"]!.AsArray().Single()!;
Check(planned["stumps"]!.AsArray().Count == 0 && Id(stump) == a && (int)stump["fellYear"]! == 0 &&
    !(bool)stump["inBuffer"]! && new[] { "xM", "zM", "dbhCm" }.All(key =>
        JsonNode.DeepEquals(stump[key], Trees(first).Single(t => Id(t) == a)[key])), "harvest stump after execution");
Check((await h.Call(snapshot + "1&bufferM=0"))["stumps"]!.AsArray().Count == 0, "stump respects buffer");
fence = cut["fence"]!;
leaseId = await Lock();
Codes(await Propose(Mark(a, "PendingFell")), "WorkTreeNotLive");
await h.Call(release, new { leaseId });

var legacy = await h.Call("multi/year/advance", new { fence, consentToCancelWork = false });
fence = Fence(legacy["view"]!);
var snags = Trees(legacy["view"]!["areas"]![0]!).Where(t => !(bool)t["isLiving"]! && Id(t) != a).Select(Id).ToHashSet();
Check(snags.Count > 0 && snags.SetEquals(Trees(await h.Call(snapshot + "0&bufferM=0"))
    .Where(t => !(bool)t["isLiving"]!).Select(Id)), "initial snag posture with decay off");

var catalogue = await h.Call("multi/woodland/inspection/catalogue");
var delayedLock = new PausedBody(new { });
var lockResult = h.Call(acquire, delayedLock, 409);
await delayedLock.Reading.Task.WaitAsync(TimeSpan.FromSeconds(5));
await h.Call("multi/woodland/inspection/load", new { plotId = catalogue["entries"]![0]!["plotId"] });
await h.Call(walk, registration, 409);
await h.Call(cancel, cancelBody, 409);
delayedLock.Resume.SetResult();
Check((await lockResult)["checkpoint"]!.ToString() == "commit", "survey opens while acquiring");
Check(Code(await h.Call(acquire, new { }, 409)) == "WoodlandInspectionReadOnly", "survey guard");
Check(Code(await h.Call("multi/plan/discard", new { fence }, 409)) == "WoodlandInspectionReadOnly", "survey blocks discard");
await h.Call("multi/woodland/inspection/exit", new { });
Console.WriteLine("PASS approved plan, stump, dead tree and survey guard");

// Planted saplings: real Plant, Shelter, Approve, Execute and year advances. The snapshot must mirror Core's juveniles
// and shelter state, and every field the B09 client reads must keep its name and order.
string[] rackKeys = ["stand", "rack", "bufferM", "fence", "workPlanApproved", "trees", "plantedSaplings", "stumps"];
string[] treeKeys = ["treeId", "areaId", "rackIndex", "inBuffer", "xM", "yM", "zM", "speciesId", "heightM", "dbhCm",
    "crownRadiusM", "isLiving", "cropTree", "habitatTree", "pendingFell", "approvedFell"];
string[] saplingKeys = ["id", "species", "xM", "zM", "heightM", "hasShelter", "shelterActive"];
static JsonNode[] Saplings(JsonNode rack) => rack["plantedSaplings"]!.AsArray().OfType<JsonNode>().ToArray();
void Shape(JsonNode rack, string label)
{
    Check(rack.AsObject().Select(p => p.Key).SequenceEqual(rackKeys.Concat(LiveMarkingTests.AddedRackKeys)), label + " rack keys in order");
    Check(Trees(rack).All(t => t.AsObject().Select(p => p.Key).SequenceEqual(treeKeys.Concat(LiveMarkingTests.AddedTreeKeys)
        .Concat((bool)t["isLiving"]! && (string)t["speciesId"]! == "sitka-spruce" ? ["sitkaVisualForm"] : Array.Empty<string>()))), label + " tree keys in order");
    Check(Saplings(rack).All(t => t.AsObject().Select(p => p.Key).SequenceEqual(saplingKeys)), label + " sapling keys in order");
}
static JsonNode WithoutSaplings(JsonNode rack)
{
    var copy = rack.DeepClone().AsObject();
    copy.Remove("plantedSaplings");
    return copy;
}
var bare = await h.Call(snapshot + "0");
Shape(bare, "no saplings");
Check(Saplings(bare).Length == 0, "empty when nothing is planted");
fence = bare["fence"]!;
// Choose open points well clear of every stem (the engine refuses Plant within 0.7 m of a living adult).
var everyStem = Trees(await h.Call(snapshot + "0&bufferM=40")).Concat(Trees(await h.Call(snapshot + "1&bufferM=40")))
    .Select(t => (X: (double)t["xM"]!.GetValue<float>(), Z: (double)t["zM"]!.GetValue<float>())).ToArray();
var used = new List<(double X, double Z)>();
(double X, double Z) Open(double fromX, double toX)
{
    for (double z = 4; z <= 40; z += .5)
        for (double x = fromX; x <= toX; x += .5)
            if (everyStem.All(t => Math.Pow(t.X - x, 2) + Math.Pow(t.Z - z, 2) > 2.25) && !used.Any(u => Math.Abs(u.X - x) + Math.Abs(u.Z - z) < 3))
            {
                used.Add((x, z));
                return (x, z);
            }
    throw new Exception("no open planting point");
}
var areaA = initial["areas"]![0]!["areaId"]!.ToString();
var areaB = initial["areas"]![1]!["areaId"]!.ToString();
var plan = new (string Area, string Species, bool Shelter, (double X, double Z) At)[]
{
    (areaA, "sessile-oak", true, Open(6, 34)), (areaA, "sessile-oak", false, Open(6, 34)),
    (areaA, "beech", true, Open(6, 34)), (areaA, "beech", false, Open(6, 34)),
    (areaB, "beech", true, Open(42, 50)), (areaB, "sessile-oak", false, Open(74, 80)),
};
foreach (var item in plan)
{
    fence = Fence((await h.Call("multi/plant/add", new { fence, areaId = item.Area, speciesId = item.Species, xM = item.At.X, zM = item.At.Z }))["view"]!);
    if (item.Shelter)
        fence = Fence((await h.Call("multi/shelter/add", new { fence, areaId = item.Area, xM = item.At.X, zM = item.At.Z }))["view"]!);
}
var queued = await h.Call(snapshot + "0");
Check(Saplings(queued).Length == 0 && JsonNode.DeepEquals(WithoutSaplings(queued)["trees"], bare["trees"]),
    "pending planting orders draw nothing");
var plantingApproved = (await h.Call("multi/plan/approve", new { fence }))["view"]!;
fence = Fence(plantingApproved);
var executed = await h.Call("multi/plan/execute", new { fence, planId = plantingApproved["approved"]!["planId"],
    executionKey = plantingApproved["approved"]!["executionKey"] });
fence = Fence(executed["view"]!);

bool sawActive = false, sawExpired = false, sawBufferOnly = false;
for (int step = 0; step <= 10; step++)
{
    var frameNow = await h.Call("multi/view");
    var ecology = frameNow["ecology"]!;
    var planted = ecology["planted"]!.AsArray().OfType<JsonNode>().ToDictionary(j => j["juvenileId"]!.ToString());
    var effective = ecology["shelters"]!.AsArray().OfType<JsonNode>().GroupBy(s => s["juvenileId"]!.ToString())
        .ToDictionary(g => g.Key, g => g.Any(s => (bool)s["isEffective"]!));
    var near = await h.Call(snapshot + "0");
    var wide = await h.Call(snapshot + "0&bufferM=40");
    Shape(near, $"year step {step}");
    Check(near["rack"]!["areaId"]!.ToString() == areaA, "rack A selected");
    var nearIds = Saplings(near).Select(s => s["id"]!.ToString()).ToHashSet();
    foreach (var sapling in Saplings(wide))
    {
        var id = sapling["id"]!.ToString();
        var j = planted[id];
        string expectedSpecies = j["speciesId"]!.ToString() == "sessile-oak" ? "SessileOak" : "EuropeanBeech";
        bool hasShelter = effective.TryGetValue(id, out bool active);
        Check((bool)j["alive"]! && (bool)j["isActive"]! && j["promotedTreeId"] is null &&
            sapling["species"]!.ToString() == expectedSpecies &&
            JsonNode.DeepEquals(sapling["xM"], j["xm"]) && JsonNode.DeepEquals(sapling["zM"], j["zm"]) &&
            JsonNode.DeepEquals(sapling["heightM"], j["heightM"]) &&
            (bool)sapling["hasShelter"]! == hasShelter && (bool)sapling["shelterActive"]! == (hasShelter && active),
            $"sapling {id} mirrors Core at step {step}");
        sawActive |= hasShelter && active;
        sawExpired |= hasShelter && !active;
        if (!nearIds.Contains(id)) sawBufferOnly = true;
    }
    // Every living oak or beech juvenile in rack A is listed; none of them is drawn as an adult tree.
    var livingA = planted.Values.Where(j => (bool)j["alive"]! && (bool)j["isActive"]! && j["areaId"]!.ToString() == areaA).Select(j => j["juvenileId"]!.ToString());
    Check(livingA.All(nearIds.Contains), "all living rack A saplings listed");
    Check(Trees(near).All(t => !planted.ContainsKey(Id(t))), "saplings are never adult trees");
    if (step == 0)
    {
        var listed = Saplings(near).ToDictionary(s => s["id"]!.ToString());
        Check(listed.Values.Count(s => s["species"]!.ToString() == "SessileOak" && (bool)s["shelterActive"]!) == 1 &&
              listed.Values.Count(s => s["species"]!.ToString() == "SessileOak" && !(bool)s["hasShelter"]!) == 1 &&
              listed.Values.Count(s => s["species"]!.ToString() == "EuropeanBeech" && (bool)s["shelterActive"]!) >= 1 &&
              listed.Values.Count(s => s["species"]!.ToString() == "EuropeanBeech" && !(bool)s["hasShelter"]!) == 1,
              "sheltered and unsheltered oak and beech after Execute");
        Check(Saplings(near).Length == 5 && Saplings(wide).Length == 6, "edge buffer includes the near rack B beech only");
        Check(Saplings(near).All(s => Math.Abs(s["heightM"]!.GetValue<float>() - 0.6f) < 1e-6), "nursery height at planting");
    }
    var advanced = await h.Call("multi/year/advance", new { fence, consentToCancelWork = false });
    fence = Fence(advanced["view"]!);
}
Check(sawActive && sawExpired && sawBufferOnly, "active shelter, expired shelter and buffer-only sapling observed");
Console.WriteLine("PASS planted saplings, shelters and unchanged B09 fields");

await h.Call("multi/woodland/new", new
{
    fence, choice = "custom", economyEnabled = false, standingDeadwood = true, confirmDiscardUnsaved = true,
    recipe = new { widthM = 40, lengthM = 40, laneCount = 2, startAgeYears = 25, stemsPerHa = 2100,
        seed = 20261130, speciesMix = "PureSitka", oakPercent = 0, beechPercent = 0 },
});
var rectangle = await h.Call(snapshot + "0&bufferM=40");
var boundary = Trees(rectangle).First(t => (bool)t["inBuffer"]!);
double distance = (double)boundary["xM"]!.GetValue<float>() - (double)rectangle["rack"]!["bounds"]!["maxXM"]!;
Check(distance > 0 && Trees(await h.Call(snapshot + $"0&bufferM={distance:R}")).Any(t => Id(t) == Id(boundary)), "on buffer edge");
Check(Trees(await h.Call(snapshot + $"0&bufferM={distance - .000001:R}")).All(t => Id(t) != Id(boundary)), "outside buffer edge");
fence = rectangle["fence"]!;
for (int year = 1; year <= 25; year++)
{
    var advanced = await h.Call("multi/year/advance", new { fence, consentToCancelWork = false });
    fence = Fence(advanced["view"]!);
    var wood = advanced["stage4"]!["areas"]!.AsArray()
        .SelectMany(area => area!["canopy"]!["fallenDeadwood"]!.AsArray()).OfType<JsonNode>().ToArray();
    var standing = wood.Where(w => w["life"]!["posture"]!.ToString() == "Standing").Select(Id).ToHashSet();
    if (standing.Count == 0 || standing.Count == wood.Length) continue;
    var rack = await h.Call(snapshot + "0&bufferM=40");
    var dead = Trees(rack).Where(t => !(bool)t["isLiving"]!).Select(Id).ToHashSet();
    Check(dead.SetEquals(standing), "all and only engine standing snags");
    var mapDead = (await MapTrees()).Where(t => !(bool)t["isLiving"]!).ToArray();
    Check(standing.SetEquals(mapDead.Select(Id)) && mapDead.All(t => t["sitkaVisualForm"] is null),
        "rack map includes only standing snags without living forms");
    leaseId = await Lock();
    Codes(await Propose(Mark(dead.First(), "PendingFell")), "WorkTreeNotLive");
    await h.Call(release, new { leaseId });
    Console.WriteLine($"PASS buffer boundary, {dead.Count} standing and {wood.Length - dead.Count} fallen at year {year}");
    using (var liveHarness = new Harness()) await LiveMarkingTests.Run(liveHarness);
    Console.WriteLine($"PASS {h.Checks} checks");
    return;
}
throw new Exception("fixture did not exercise standing and fallen deadwood");
