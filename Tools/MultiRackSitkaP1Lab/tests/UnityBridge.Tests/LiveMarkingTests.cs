using System.Reflection;
using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

// Bridge contract 2 (live 3D marking): walk kinds and modes, live proposals with requestId/walkId/rivalOf, per-result tree
// marks, progress, the idempotency cache, stem form and competitor data in rack-snapshot, and save-byte safety. Every check
// drives the real PlayerApi routes on a fresh MA-1 mixed woodland.
static class LiveMarkingTests
{
    // Appended after every contract-1 field, in this order. Program.cs checks the full key order with these.
    public static readonly string[] AddedRackKeys = ["observeOnly", "walk", "objective", "progress", "rivalsOf", "regeneration", "plannedPlanting"];
    public static readonly string[] AddedTreeKeys = ["form", "candidate"];

    private const string Bridge = "unity-bridge/";
    private const string WalkPath = Bridge + "walk", Cancel = WalkPath + "/cancel", Snapshot = Bridge + "rack-snapshot?rack=";
    private const string Acquire = Bridge + "lock", Release = Bridge + "unlock", Status = Bridge + "status", Submit = Bridge + "proposals";
    private static readonly string[] Marks = ["CropTree", "HabitatTree", "PendingFell", "ClearMark"];

    private static string Id(JsonNode node) => node["treeId"]!.GetValue<string>();
    private static JsonNode[] Items(JsonNode node, string key) => node[key]!.AsArray().OfType<JsonNode>().ToArray();
    private static string[] Keys(JsonNode node) => node.AsObject().Select(p => p.Key).ToArray();
    private static string Code(JsonNode response) => response["refusal"]!["code"]!.ToString();
    private static JsonNode Fence(JsonNode view) => JsonSerializer.SerializeToNode(new
    {
        sessionId = view["sessionId"], source = view["source"], planStateRevision = view["planStateRevision"],
    })!;
    private static object Mark(string treeId, string mark) => new { treeId, mark };

    private static async Task CheckLesson(Harness h, JsonNode fence)
    {
        object Body(object? lesson) => new { rackIndex = 0, fence, walkKind = "rack", mode = "mark", lesson };
        foreach (var invalid in new object?[]
        {
            null, false, new { }, new { id = "lesson" }, new { stage = 3 }, new { id = 1, stage = 3 },
            new { id = "lesson", stage = "3" }, new { id = "lesson", stage = 3.5 }, new { id = "lesson", stage = 3, extra = true },
            new { id = new string('a', 65), stage = 1 }, new { id = "", stage = 1 }, new { id = "lesson", stage = 3, plantSpeciesId = false },
            new { id = "lesson", stage = 3, plantSpeciesId = (string?)null }, new { id = "lesson", stage = 3, plantSpeciesId = new string('a', 65) },
        }) await h.Call(WalkPath, Body(invalid), 400);
        h.Check((string?)(await h.Call(WalkPath))["state"] == "idle", "bad lessons do not open a walk");

        async Task Ended()
        {
            h.Check(!(await h.Call(Status)).AsObject().ContainsKey("lesson") &&
                !(await h.Call(WalkPath)).AsObject().ContainsKey("lesson") && (await h.Call(Snapshot + 0))["walk"] is null,
                "no stale lesson on any read");
        }

        // A future curriculum is accepted without hard-coding the page's IDs or species on the server.
        var lesson = new { id = "future-lesson", stage = 7, plantSpeciesId = "future-species" };
        var expected = JsonSerializer.SerializeToNode(lesson);
        var opened = await h.Call(WalkPath, Body(lesson));
        h.Check((bool)(await h.Call(Status))["walkLesson"]! && JsonNode.DeepEquals(opened["lesson"], expected) &&
            JsonNode.DeepEquals((await h.Call(Status))["lesson"], expected) && JsonNode.DeepEquals((await h.Call(Snapshot + 0))["walk"]!["lesson"], expected),
            "opening walk echoes the page's lesson");
        await h.Call(Acquire, new { });
        h.Check(JsonNode.DeepEquals((await h.Call(WalkPath))["lesson"], expected) &&
            JsonNode.DeepEquals((await h.Call(Status))["lesson"], expected), "walking lesson");
        h.Clock.Advance(61);
        await Ended();
        var early = await h.Call(WalkPath, Body(new { id = "first", stage = 1 }));
        h.Check(!early["lesson"]!.AsObject().ContainsKey("plantSpeciesId"), "early lesson omits species");
        await h.Call(Cancel, new { walkId = early["walkId"] });
        await Ended();
    }

    public static async Task Run(Harness h)
    {
        int before = h.Checks;
        void Check(bool ok, string label) => h.Check(ok, label);
        async Task<JsonNode> View() => (await h.Call("multi/view"))["view"]!;
        async Task<string> Lock() => (await h.Call(Acquire, new { }))["leaseId"]!.ToString();
        async Task<JsonNode> WalkNow() => await h.Call(WalkPath);

        // --- status and a snapshot with no walk
        var status = await h.Call(Status);
        Check(Keys(status).SequenceEqual(["locked", "remainingSeconds", "liveMarking", "contract", "walkPreferences", "draftPlantingRemoval", "draftPlanting",
                "groundPin", "draftSpotClear", "walkLesson"]) &&
            (bool)status["liveMarking"]! && (int)status["contract"]! == 2 && !(bool)status["locked"]! &&
            (bool)status["walkPreferences"]!, "status reports contract 2 and walk preferences");
        var frame = await h.Call("multi/view");
        var speciesMap = frame["ecology"]!["speciesByTreeId"]!;
        var fence = Fence(frame["view"]!);
        var idle = await h.Call(Snapshot + "0");
        Check(Keys(idle).TakeLast(AddedRackKeys.Length).SequenceEqual(AddedRackKeys) && !(bool)idle["observeOnly"]! &&
            idle["walk"] is null && idle["objective"] is null && idle["progress"] is null, "no walk: snapshot is not observe-only");
        await CheckFormParity(h, "year 0");

        // Trees of rack 0 (MA-A) for marking.
        bool Free(JsonNode t) => !(bool)t["inBuffer"]! && (bool)t["isLiving"]! && !(bool)t["cropTree"]! &&
            !(bool)t["habitatTree"]! && !(bool)t["pendingFell"]!;
        var free = Items(idle, "trees").Where(Free).ToArray();
        // Prefer an engine Crop candidate; any living stem can be marked as Crop.
        var crop = free.FirstOrDefault(t => (bool)t["candidate"]!["crop"]!) ?? free[0];
        var buffered = Items(idle, "trees").First(t => (bool)t["inBuffer"]! && (bool)t["isLiving"]! &&
            !(bool)t["cropTree"]! && !(bool)t["habitatTree"]!);
        var inRack0 = Items(await h.Call(Snapshot + "0&bufferM=25"), "trees").Select(Id).ToHashSet();
        var outside = Items(await h.Call(Snapshot + "1&bufferM=0"), "trees").First(t => (bool)t["isLiving"]! && !inRack0.Contains(Id(t)));

        // --- registration shape refusals (400) change nothing
        object Reg(object extra) => Merge(new { rackIndex = 0, fence }, extra);
        var badRegistrations = new object[]
        {
            Reg(new { walkKind = "tour" }), Reg(new { mode = "edit" }), Reg(new { walkKind = 1 }),
            Reg(new { objective = "goal" }), Reg(new { objective = new[] { 1 } }),
            Reg(new { objective = new { id = "x" } }), Reg(new { objective = new { title = "x" } }),
            Reg(new { objective = new { id = "x", title = "x", extra = 1 } }),
            Reg(new { objective = new { id = "", title = "x" } }),
            Reg(new { objective = new { id = "x", title = new string('t', 121) } }),
            Reg(new { objective = new { id = "x", title = "line\nbreak" } }),
            Reg(new { objective = new { id = "x", title = "x", targets = new { CropTree = 21 } } }),
            Reg(new { objective = new { id = "x", title = "x", targets = new { CropTree = -1 } } }),
            Reg(new { objective = new { id = "x", title = "x", completeAt = new { CropTree = 1.5 } } }),
            Reg(new { objective = new { id = "x", title = "x", completeAt = new { Prune = 1 } } }),
            Reg(new { objective = new { id = "x", title = "x", targets = 3 } }),
            Reg(new { preferences = true }), Reg(new { preferences = new[] { true } }),
            Reg(new { preferences = new { autoSwitchToFellAfterCropMark = "yes" } }),
            Reg(new { preferences = new { autoSwitchToFellAfterCropMark = 1 } }),
            Reg(new { preferences = new { autoSwitchToFellAfterCropMark = true, sound = false } }),
        };
        foreach (var body in badRegistrations) await h.Call(WalkPath, body, 400);
        var padded = JsonSerializer.Serialize(Reg(new { objective = new { id = "x", title = "x" } }))
            .Replace("\"title\":", new string(' ', 2100) + "\"title\":");
        await h.Call(WalkPath, padded, 400);
        Check((string?)(await WalkNow())["state"] == "idle", "malformed registrations create no walk");

        // --- the opening walk is observe-only (owner decision 1)
        var introMark = await h.Call(WalkPath, Reg(new { walkKind = "intro", mode = "mark" }), 409);
        Check(Code(introMark) == "WalkIntroObserveOnly" && (string?)(await WalkNow())["state"] == "idle",
            "intro + mark refused, no walk registered");
        await CheckLesson(h, fence);
        foreach (var introBody in new[] { Reg(new { walkKind = "intro" }), Reg(new { walkKind = "intro", mode = "observe" }),
                     Reg(new { walkKind = "rack", mode = "observe" }), Reg(new { walkKind = "rack" }) })
        {
            var opened = await h.Call(WalkPath, introBody);
            string kind = opened["walkKind"]!.ToString();
            Check((string?)opened["mode"] == "observe" && opened["notice"] is null, kind + " walk registers as observe");
            string lease = await Lock();
            var observed = await h.Call(Snapshot + "0");
            Check((bool)observed["observeOnly"]! && (string?)observed["walk"]!["mode"] == "observe" &&
                (string?)observed["walk"]!["walkKind"] == kind &&
                JsonNode.DeepEquals(observed["walk"]!["walkId"], opened["walkId"]), kind + " snapshot is observe-only");
            var revision = (await View())["planStateRevision"]!.ToJsonString();
            foreach (var mark in Marks)
            {
                var refused = await h.Call(Submit, new { requestId = "obs-" + mark, walkId = opened["walkId"], leaseId = lease,
                    fence, proposals = new[] { Mark(Id(crop), mark) } }, 409);
                Check(Code(refused) == "WalkObserveOnly", kind + " refuses " + mark);
                Check(Code(await h.Call(Submit, new { leaseId = lease, fence, proposals = new[] { Mark(Id(crop), mark) } }, 409))
                    == "WalkObserveOnly", kind + " refuses a contract-1 " + mark);
            }
            Check((await View())["planStateRevision"]!.ToJsonString() == revision &&
                JsonNode.DeepEquals(await h.Call(Snapshot + "0"), observed) &&
                Items(await WalkNow(), "changes").Length == 0, kind + " walk changed nothing");
            await h.Call(Release, new { leaseId = lease });
            var returned = await WalkNow();
            Check(!(bool)(await h.Call(Status))["locked"]! && (string?)returned["state"] == "returned" &&
                JsonNode.DeepEquals(returned["walkId"], opened["walkId"]) && Items(returned, "changes").Length == 0,
                kind + " releases its own lock without staging marks");
        }

        // --- a legacy walk (no new members) keeps the contract-1 behaviour
        var legacy = await h.Call(WalkPath, new { rackIndex = 0, fence });
        Check(Keys(legacy).SequenceEqual(["walkId", "state", "rackIndex", "bufferM", "changes"]), "legacy registration reply unchanged");
        string leaseId = await Lock();
        var legacySnapshot = await h.Call(Snapshot + "0");
        Check(!(bool)legacySnapshot["observeOnly"]! && legacySnapshot["walk"]!["mode"] is null &&
            legacySnapshot["walk"]!["walkKind"] is null && legacySnapshot["objective"] is null &&
            (int)legacySnapshot["progress"]!["CropTree"]! == 0, "legacy walk snapshot");
        var legacyReply = await h.Call(Submit, new { leaseId, fence, proposals = new[] { Mark(Id(outside), "CropTree") } });
        var legacyResult = Items(legacyReply, "results").Single();
        Check(Keys(legacyReply).SequenceEqual(["fence", "accepted", "rejected", "results", "progress"]) &&
            Keys(legacyResult).SequenceEqual(["treeId", "mark", "accepted", "code", "reason", "tree"]) &&
            (bool)legacyResult["accepted"]! && (bool)legacyResult["tree"]!["cropTree"]!, "contract-1 request accepted, any rack");
        fence = legacyReply["fence"]!;
        Check(Items(await WalkNow(), "changes").Length == 0, "legacy walk still hides changes while walking");
        fence = (await h.Call(Submit, new { leaseId, fence, proposals = new[] { Mark(Id(outside), "ClearMark") } }))["fence"]!;
        await h.Call(Release, new { leaseId });

        // --- a live mark walk with an objective
        var objective = JsonNode.Parse("""
            {"id":"s1-walk-mark","title":"Mark Rack 1 at Eye Level",
             "targets":{"CropTree":1,"HabitatTree":1,"PendingFell":2},"completeAt":{"CropTree":1,"HabitatTree":1,"PendingFell":2}}
            """)!;
        var opening = await h.Call(WalkPath, new { rackIndex = 0, fence, walkKind = "rack", mode = "mark", objective });
        Check(Keys(opening).SequenceEqual(["walkId", "state", "rackIndex", "bufferM", "walkKind", "mode", "objective", "changes", "progress", "preferences"]) &&
            (string?)opening["mode"] == "mark" && (string?)opening["walkKind"] == "rack" &&
            JsonNode.DeepEquals(opening["objective"], objective), "mark walk registered, objective echoed");
        Check(JsonNode.DeepEquals(opening["preferences"], JsonNode.Parse("""{"autoSwitchToFellAfterCropMark":true}""")),
            "a registration without preferences reports the default (auto-switch on)");
        Check(ProgressIs(opening["progress"]!, 0, 0, 0, false), "zero progress at registration");
        var openingSnapshot = await h.Call(Snapshot + "0");
        Check(!(bool)openingSnapshot["observeOnly"]! && JsonNode.DeepEquals(openingSnapshot["walk"]!["walkId"], opening["walkId"]) &&
            JsonNode.DeepEquals(openingSnapshot["objective"], objective), "opening walk shown in the snapshot");
        leaseId = await Lock();
        var walkId = opening["walkId"]!;
        int counter = 0;
        async Task<JsonNode> Live(object[] proposals, string? requestId = null, int code = 200, bool keepFence = false)
        {
            var reply = await h.Call(Submit, new { requestId = requestId ?? "req-" + ++counter, walkId, leaseId, fence, proposals }, code);
            if (code == 200 && !keepFence) fence = reply["fence"]!;
            return reply;
        }
        static JsonNode Only(JsonNode reply) => Items(reply, "results").Single();
        static bool MarksAre(JsonNode? tree, bool crop, bool habitat, bool pending) => tree is not null &&
            (bool)tree["cropTree"]! == crop && (bool)tree["habitatTree"]! == habitat && (bool)tree["pendingFell"]! == pending &&
            !(bool)tree["approvedFell"]!;

        var cropReply = await Live([Mark(Id(crop), "CropTree")], "crop-1");
        Check(Keys(cropReply).SequenceEqual(["requestId", "fence", "accepted", "rejected", "results", "progress"]) &&
            (string?)cropReply["requestId"] == "crop-1" && (int)cropReply["accepted"]! == 1 &&
            MarksAre(Only(cropReply)["tree"], true, false, false) && ProgressIs(cropReply["progress"]!, 1, 0, 0, false),
            "Crop Tree round trip");
        var afterCrop = await h.Call(Snapshot + "0");
        var rivals = Items(afterCrop["rivalsOf"]!.AsObject(), Id(crop)).Select(Id).ToArray();
        Check(rivals.Length is > 0 and <= 5, "a marked Crop Tree lists its competitors");
        var byId = Items(afterCrop, "trees").ToDictionary(Id);
        var rival = rivals.First(r => Free(byId[r]));
        var habitat = free.First(t => Id(t) != Id(crop) && !rivals.Contains(Id(t)));
        var other = free.First(t => Id(t) != Id(crop) && Id(t) != Id(habitat) && !rivals.Contains(Id(t)));

        var habitatReply = await Live([Mark(Id(habitat), "HabitatTree")]);
        Check(MarksAre(Only(habitatReply)["tree"], false, true, false) && ProgressIs(habitatReply["progress"]!, 1, 1, 0, false),
            "Habitat Tree round trip");
        // Crop and Habitat exclude each other: the engine swaps the mark in one step.
        var swap = Only(await Live([Mark(Id(crop), "HabitatTree")]));
        Check((bool)swap["accepted"]! && swap["reason"]!.ToString() == "Replaced Crop Tree with Habitat Tree." &&
            MarksAre(swap["tree"], false, true, false), "Habitat replaces Crop");
        var back = await Live([Mark(Id(crop), "CropTree")]);
        Check(MarksAre(Only(back)["tree"], true, false, false) && ProgressIs(back["progress"]!, 1, 1, 0, false), "Crop replaces Habitat");

        // A Habitat Tree refuses Fell with the engine's own code and message; nothing changes.
        var revisionBefore = (int)fence["planStateRevision"]!;
        var protectedFell = Only(await Live([Mark(Id(habitat), "PendingFell")]));
        Check(!(bool)protectedFell["accepted"]! && (string?)protectedFell["code"] == "HabitatTreeRetained" &&
            (string?)protectedFell["reason"] == "unmark this retained Habitat Tree before proposing it for Fell" &&
            MarksAre(protectedFell["tree"], false, true, false) && (int)fence["planStateRevision"]! == revisionBefore,
            "Habitat Fell refused with HabitatTreeRetained");

        // Pending Fell: a ranked competitor names its Crop Tree in the Work Plan; any other tree keeps the old reason.
        var fellRival = await Live([new { treeId = rival, mark = "PendingFell", rivalOf = Id(crop) }]);
        var fellOther = await Live([new { treeId = Id(other), mark = "PendingFell", rivalOf = Id(crop) }]);
        Check(MarksAre(Only(fellRival)["tree"], false, false, true) && MarksAre(Only(fellOther)["tree"], false, false, true) &&
            (string?)Only(fellRival)["reason"] == "Added a pending Fell order.", "Pending Fell round trip");
        Check(ProgressIs(fellOther["progress"]!, 1, 1, 2, true), "objective complete at 1 · 1 · 2");
        var pendingReasons = Items(await View(), "pending").ToDictionary(Id, o => o["reason"]!.ToString());
        string cropNumber = Regex.Match(Id(crop), @"(\d+)\D*$").Groups[1].Value.TrimStart('0');
        Check(pendingReasons[rival] == $"Competitor of Rack 1 · Tree {cropNumber} (marked in 3D)" &&
            pendingReasons[Id(other)] == "Proposed in the 3D view.", "rivalOf reason only for a ranked competitor");
        var walking = await WalkNow();
        Check((string?)walking["state"] == "walking" && Items(walking, "changes").Length == 4 &&
            JsonNode.DeepEquals(walking["objective"], objective) && ProgressIs(walking["progress"]!, 1, 1, 2, true),
            "GET walk shows live changes and progress");

        // Clear removes the pending Fell; progress counts net changes.
        var cleared = await Live([Mark(Id(other), "ClearMark")]);
        Check((string?)Only(cleared)["reason"] == "Removed the pending Fell order." && MarksAre(Only(cleared)["tree"], false, false, false) &&
            ProgressIs(cleared["progress"]!, 1, 1, 1, false), "Clear round trip");
        var netZero = await Live([Mark(Id(other), "CropTree")]);
        netZero = await Live([Mark(Id(other), "ClearMark")]);
        Check(ProgressIs(netZero["progress"]!, 1, 1, 1, false) &&
            Items(await WalkNow(), "changes").All(c => Id(c) != Id(other)), "marking then clearing counts 0");

        // Unknown and out-of-rack trees. A live walk marks only its own rack: buffer stems are shown but refused.
        var unknown = Only(await Live([Mark("no-such-tree", "CropTree")]));
        Check((string?)unknown["code"] == "UnknownTreeId" && unknown["tree"] is null, "unknown ID refused");
        var far = Only(await Live([Mark(Id(outside), "HabitatTree")]));
        Check((string?)far["code"] == "UnknownTreeId" && far["reason"]!.ToString().Contains("outside this rack") &&
            MarksAre(far["tree"], false, false, false), "tree outside the walk's rack and buffer refused");
        var edge = Only(await Live([Mark(Id(buffered), "CropTree")]));
        Check(!(bool)edge["accepted"]! && (string?)edge["code"] == "UnknownTreeId" &&
            MarksAre(edge["tree"], false, false, false), "buffer stem of another rack refused in a live walk");

        // Idempotent replay: the same requestId and body returns the identical reply, applied once, even after the fence moved.
        var firstPress = await Live([Mark(Id(other), "HabitatTree")], "press-1");
        var fenceAfter = fence;
        var replay = await h.Call(Submit, new { requestId = "press-1", walkId, leaseId, fence = Previous(firstPress), proposals = new[] { Mark(Id(other), "HabitatTree") } });
        Check(replay.ToJsonString() == firstPress.ToJsonString() && JsonNode.DeepEquals(Fence(await View()), fenceAfter),
            "replay returns the identical reply and applies once");
        // Same requestId, same fence, same tree, only the mark differs: a conflict, never the cached Habitat reply.
        var sameFence = await h.Call(Submit, new { requestId = "press-1", walkId, leaseId, fence = Previous(firstPress),
            proposals = new[] { Mark(Id(other), "CropTree") } }, 409);
        var otherNow = Items(await h.Call(Snapshot + "0"), "trees").Single(t => Id(t) == Id(other));
        Check(Code(sameFence) == "RequestIdReused" && JsonNode.DeepEquals(Fence(await View()), fenceAfter) &&
            (bool)otherNow["habitatTree"]! && !(bool)otherNow["cropTree"]!, "same-fence reuse with a different mark → 409, nothing changed");
        var replayAfterConflict = await h.Call(Submit, new { requestId = "press-1", walkId, leaseId, fence = Previous(firstPress),
            proposals = new[] { Mark(Id(other), "HabitatTree") } });
        Check(replayAfterConflict.ToJsonString() == firstPress.ToJsonString() && JsonNode.DeepEquals(Fence(await View()), fenceAfter),
            "original request still replays identically after a conflict");
        await Live([Mark(Id(other), "ClearMark")], "press-2");
        var lateReplay = await h.Call(Submit, new { requestId = "press-1", walkId, leaseId, fence = Previous(firstPress), proposals = new[] { Mark(Id(other), "HabitatTree") } });
        Check(lateReplay.ToJsonString() == firstPress.ToJsonString() && !(bool)Items(await h.Call(Snapshot + "0"), "trees")
            .Single(t => Id(t) == Id(other))["habitatTree"]!, "replay after the fence moved changes nothing");
        var reused = await h.Call(Submit, new { requestId = "press-1", walkId, leaseId, fence, proposals = new[] { Mark(Id(other), "CropTree") } }, 409);
        Check(Code(reused) == "RequestIdReused" && JsonNode.DeepEquals(Fence(await View()), fence), "reused requestId with a new body → 409");
        var stale = await h.Call(Submit, new { requestId = "fresh-stale", walkId, leaseId, fence = Previous(firstPress),
            proposals = new[] { Mark(Id(other), "CropTree") } }, 409);
        Check(Code(stale) == "PlayerPlanStateStale", "a new requestId with a stale fence is refused as today");

        // Walk identity and strict parsing.
        var wrongWalk = await h.Call(Submit, new { requestId = "wrong-walk", walkId = Guid.NewGuid(), leaseId, fence,
            proposals = new[] { Mark(Id(other), "CropTree") } }, 409);
        Check(Code(wrongWalk) == "WalkChanged", "walkId mismatch → WalkChanged");
        foreach (var bad in new object[]
        {
            new { requestId = "", walkId, leaseId, fence, proposals = new[] { Mark(Id(other), "CropTree") } },
            new { requestId = "a b", walkId, leaseId, fence, proposals = new[] { Mark(Id(other), "CropTree") } },
            new { requestId = new string('r', 65), walkId, leaseId, fence, proposals = new[] { Mark(Id(other), "CropTree") } },
            new { requestId = 7, walkId, leaseId, fence, proposals = new[] { Mark(Id(other), "CropTree") } },
            new { requestId = "ok", walkId = "not-a-guid", leaseId, fence, proposals = new[] { Mark(Id(other), "CropTree") } },
            new { requestId = "ok", walkId, leaseId, fence, proposals = new[] { new { treeId = Id(other), mark = "PendingFell", rivalOf = "" } } },
            new { requestId = "ok", walkId, leaseId, fence, proposals = new[] { new { treeId = Id(other), mark = "PendingFell", rivalOf = "a b" } } },
            new { requestId = "ok", walkId, leaseId, fence, proposals = new[] { new { treeId = Id(other), mark = "PendingFell", rival = Id(crop) } } },
            new { requestId = "ok", walkId, leaseId, fence, proposals = new[] { Mark(Id(other), "CropTree") }, extra = 1 },
        })
            await h.Call(Submit, bad, 400);
        Check(JsonNode.DeepEquals(Fence(await View()), fence), "wrong walk and malformed live bodies change nothing");
        // A contract-1 body is still accepted inside a live mark walk.
        var plainInLive = await h.Call(Submit, new { leaseId, fence, proposals = new[] { Mark(Id(other), "CropTree") } });
        Check((bool)Only(plainInLive)["accepted"]! && plainInLive["requestId"] is null, "contract-1 body in a live walk");
        fence = plainInLive["fence"]!;
        fence = (await h.Call(Submit, new { leaseId, fence, proposals = new[] { Mark(Id(other), "ClearMark") } }))["fence"]!;
        var beforeCheckout = await View();
        Check(beforeCheckout["approved"] is null && Items(beforeCheckout, "pending").Select(Id).SequenceEqual([rival]),
            "the bridge only stages: nothing approved or executed");
        await h.Call(Release, new { leaseId });
        Check((string?)(await WalkNow())["state"] == "returned" && (await h.Call(Snapshot + "0"))["walk"] is null,
            "returned walk leaves the snapshot");
        var receipt = await WalkNow();
        Check(!(bool)(await h.Call(Status))["locked"]! && JsonNode.DeepEquals(receipt["walkId"], walkId) &&
            (string?)receipt["mode"] == "mark" && (string?)receipt["walkKind"] == "rack" &&
            Items(receipt, "changes").Any(c => Id(c) == rival && (string?)c["after"] == "PendingFell") &&
            JsonNode.DeepEquals(Fence(await View()), Fence(beforeCheckout)), "unlocked receipt keeps the staged rival and draft fence");
        var returnedTry = await h.Call(Submit, new { requestId = "after-return", walkId, leaseId, fence,
            proposals = new[] { Mark(Id(other), "CropTree") } }, 409);
        Check(Code(returnedTry) == "WalkChanged", "returned walk refuses live proposals");
        await CheckFormParity(h, "after marking");

        // --- idempotency cache keeps the last 64 replies of one walk
        var cacheWalk = await h.Call(WalkPath, new { rackIndex = 0, fence, walkKind = "rack", mode = "mark" });
        walkId = cacheWalk["walkId"]!;
        leaseId = await Lock();
        var oldest = await Live([Mark(Id(other), "HabitatTree")], "cache-0");
        var oldestFence = Previous(oldest);
        var kept = await Live([Mark(Id(other), "ClearMark")], "cache-1");
        var keptFence = Previous(kept);
        for (int i = 2; i <= 64; i++) await Live([Mark(Id(other), "ClearMark")], "cache-" + i);
        object Again(string requestId, JsonNode atFence, string mark) =>
            new { requestId, walkId, leaseId, fence = atFence, proposals = new[] { Mark(Id(other), mark) } };
        Check(Code(await h.Call(Submit, Again("cache-0", oldestFence, "HabitatTree"), 409)) == "PlayerPlanStateStale",
            "65th entry evicts the oldest reply");
        Check((await h.Call(Submit, Again("cache-1", keptFence, "ClearMark"))).ToJsonString() == kept.ToJsonString(),
            "the 64 newest replies are kept");
        await Live([Mark(Id(other), "ClearMark")], "cache-65");
        Check(Code(await h.Call(Submit, Again("cache-1", keptFence, "ClearMark"), 409)) == "PlayerPlanStateStale",
            "each new reply evicts the next oldest");

        // --- closed and stale walks refuse cleanly
        await h.Call(Cancel, new { walkId });
        var cancelled = await h.Call(Submit, new { requestId = "after-cancel", walkId, leaseId, fence,
            proposals = new[] { Mark(Id(other), "CropTree") } }, 409);
        Check(Code(cancelled) == "WalkChanged" &&
            Code(await h.Call(Submit, new { leaseId, fence, proposals = new[] { Mark(Id(other), "CropTree") } }, 409)) == "UnityBridgeLeaseInvalid",
            "cancelled walk refuses live and contract-1 proposals");
        var expiring = await h.Call(WalkPath, new { rackIndex = 0, fence, walkKind = "rack", mode = "mark" });
        leaseId = await Lock();
        h.Clock.Advance(61);
        Check(Code(await h.Call(Submit, new { requestId = "after-expiry", walkId = expiring["walkId"], leaseId, fence,
            proposals = new[] { Mark(Id(other), "CropTree") } }, 409)) == "WalkChanged" &&
            (string?)(await WalkNow())["state"] == "expired", "expired walk refuses live proposals");
        Check(JsonNode.DeepEquals(Fence(await View()), fence), "closed walks changed nothing");

        // --- an approved plan downgrades a mark walk to observe; the bridge never approves or executes
        var approved = (await h.Call("multi/plan/approve", new { fence }))["view"]!;
        fence = Fence(approved);
        var downgraded = await h.Call(WalkPath, new { rackIndex = 0, fence, walkKind = "rack", mode = "mark", objective,
            preferences = new { autoSwitchToFellAfterCropMark = false } });
        Check((string?)downgraded["mode"] == "observe" && downgraded["notice"]!.ToString().Contains("approved") &&
            Keys(downgraded).SequenceEqual(["walkId", "state", "rackIndex", "bufferM", "walkKind", "mode", "objective", "notice", "changes", "progress", "preferences"]),
            "approved plan downgrades mark to observe with a notice");
        Check((bool?)downgraded["preferences"]!["autoSwitchToFellAfterCropMark"] == false, "preferences off echoed in the walk reply");
        leaseId = await Lock();
        var downgradedSnapshot = await h.Call(Snapshot + "0");
        Check((bool)downgradedSnapshot["observeOnly"]!, "downgraded snapshot is observe-only");
        Check(Keys(downgradedSnapshot["walk"]!).SequenceEqual(["walkId", "mode", "walkKind", "preferences"]) &&
            (bool?)downgradedSnapshot["walk"]!["preferences"]!["autoSwitchToFellAfterCropMark"] == false,
            "preferences off reach the 3D view in rack-snapshot walk.preferences");
        Check(Code(await h.Call(Submit, new { requestId = "approved", walkId = downgraded["walkId"], leaseId, fence,
            proposals = new[] { Mark(rival, "ClearMark") } }, 409)) == "WalkObserveOnly", "downgraded walk refuses marks");
        var stillApproved = await View();
        Check(JsonNode.DeepEquals(stillApproved["approved"], approved["approved"]) &&
            JsonNode.DeepEquals(stillApproved["events"], approved["events"]) && JsonNode.DeepEquals(Fence(stillApproved), fence),
            "approved plan untouched by the walk");
        await h.Call(Release, new { leaseId });

        // --- stumps keep their species after a 3D-proposed Fell; dead stems refuse marks
        fence = Fence((await h.Call("multi/plan/execute", new { fence, planId = approved["approved"]!["planId"],
            executionKey = approved["approved"]!["executionKey"] }))["view"]!);
        var felled = await h.Call(Snapshot + "0");
        var stump = Items(felled, "stumps").Single(s => Id(s) == rival);
        Check(Keys(stump).SequenceEqual(["treeId", "areaId", "rackIndex", "inBuffer", "xM", "yM", "zM", "dbhCm", "fellYear", "speciesId"]) &&
            stump["speciesId"]!.ToString() == (speciesMap[rival]?.ToString() ?? "sitka-spruce"), "stump speciesId intact");
        var deadWalk = await h.Call(WalkPath, new { rackIndex = 0, fence, walkKind = "rack", mode = "mark" });
        walkId = deadWalk["walkId"]!;
        leaseId = await Lock();
        var dead = await Live([Mark(rival, "CropTree")]);
        var deadHabitat = await Live([Mark(rival, "HabitatTree")]);
        var deadFell = await Live([Mark(rival, "PendingFell")]);
        Check((string?)Only(dead)["code"] == "UnknownTreeId" && (string?)Only(deadHabitat)["code"] == "UnknownTreeId" &&
            (string?)Only(deadFell)["code"] == "WorkTreeNotLive" && ProgressIs(deadFell["progress"]!, 0, 0, 0, false),
            "dead stem refuses Crop, Habitat and Fell");
        await h.Call(Release, new { leaseId });
        Check(JsonNode.DeepEquals(Fence(await View()), fence), "dead-stem refusals changed nothing");
        await CheckFormParity(h, "after Execute");

        await CheckRackScope(h);
        await CheckSaveBytes(h);
        Console.WriteLine($"PASS live 3D marking contract 2: modes, live proposals, replay cache, form, competitors and save bytes ({h.Checks - before} checks)");
    }

    // The fence a reply was answered at: the reply's fence minus that reply's accepted commits.
    private static JsonNode Previous(JsonNode reply)
    {
        var previous = reply["fence"]!.DeepClone();
        previous["planStateRevision"] = (int)reply["fence"]!["planStateRevision"]! - (int)reply["accepted"]!;
        return previous;
    }

    private static bool ProgressIs(JsonNode progress, int crop, int habitat, int fell, bool complete) =>
        Keys(progress).SequenceEqual(["CropTree", "HabitatTree", "PendingFell", "complete"]) &&
        (int)progress["CropTree"]! == crop && (int)progress["HabitatTree"]! == habitat &&
        (int)progress["PendingFell"]! == fell && (bool)progress["complete"]! == complete;

    private static object Merge(object a, object b)
    {
        var node = JsonSerializer.SerializeToNode(a)!.AsObject();
        foreach (var (key, value) in JsonSerializer.SerializeToNode(b)!.AsObject()) node[key] = value?.DeepClone();
        return node;
    }

    // Stem form and candidate flags equal the Tree tab (multi/view) for every living stem; snags carry null for both.
    // rivalsOf equals api/multi/competition's ranked top five for every living Crop Tree of the selected rack.
    private static async Task CheckFormParity(Harness h, string when)
    {
        var view = (await h.Call("multi/view"))["view"]!;
        var fence = Fence(view);
        var tab = Items(view, "areas").SelectMany(a => Items(a, "trees")).ToDictionary(Id);
        for (int rack = 0; rack < 2; rack++)
        {
            var snapshot = await h.Call(Snapshot + rack + "&bufferM=40");
            int living = 0;
            foreach (var tree in Items(snapshot, "trees"))
            {
                var row = tab[Id(tree)];
                if (!(bool)tree["isLiving"]!)
                {
                    h.Check(tree["form"] is null && tree["candidate"] is null, $"snag {Id(tree)} has no form {when}");
                    continue;
                }
                living++;
                var form = tree["form"]!;
                h.Check(Keys(form).SequenceEqual(["timberQualityClass", "crownVigor", "defectNote"]) &&
                    form["timberQualityClass"]!.ToString() == row["timberQualityClass"]!.ToString() &&
                    form["crownVigor"]!.ToString() == row["crownVigor"]!.ToString() &&
                    form["defectNote"]!.ToString() == row["defectNote"]!.ToString() &&
                    (bool)tree["candidate"]!["crop"]! == ((bool?)row["isCropCandidate"] ?? false) &&
                    (bool)tree["candidate"]!["habitat"]! == ((bool?)row["isHabitatCandidate"] ?? false),
                    $"form of {Id(tree)} equals the Tree tab {when}");
            }
            h.Check(living > 0, $"living stems compared in rack {rack} {when}");

            var area = Items(view, "areas")[rack];
            var crops = Items(area, "trees").Where(t => (bool)t["isLiving"]! &&
                area["cropTreeIds"]!.AsArray().Any(id => id!.ToString() == Id(t))).Select(Id).Order(StringComparer.Ordinal).ToArray();
            var rivalsOf = snapshot["rivalsOf"]!.AsObject();
            h.Check(rivalsOf.Select(p => p.Key).SequenceEqual(crops), $"rivalsOf keys are rack {rack}'s living Crop Trees {when}");
            foreach (var (cropId, list) in rivalsOf)
            {
                var report = await h.Call("multi/competition", new { fence, areaId = area["areaId"], treeId = cropId });
                var topFive = Items(report["competition"]!, "topFive").Select(Id).ToArray();
                var ranked = list!.AsArray().OfType<JsonNode>().ToArray();
                h.Check(ranked.Select(Id).SequenceEqual(topFive) &&
                    ranked.Select(r => (int)r["rank"]!).SequenceEqual(Enumerable.Range(1, ranked.Length)) &&
                    ranked.All(r => Keys(r).SequenceEqual(["treeId", "rank"])), $"rivalsOf {cropId} equals the competition report {when}");
            }
        }
    }

    // Scenario 1 starter: every living Rack 2 stem lies in Rack 1's 25 m buffer. A live Rack 1 walk must refuse all of them
    // (marks, Fells, Clear and contract-1 batches alike), so Rack 2 can never edit the woodland or fill the Rack 1 objective.
    // A legacy walk keeps accepting them, as before.
    private static async Task CheckRackScope(Harness reference)
    {
        using var h = new Harness();
        var fence = Fence((await h.Call("multi/view"))["view"]!);
        fence = Fence((await h.Call("multi/woodland/new", new
        {
            fence, choice = "scenario-1-replica", economyEnabled = false, confirmDiscardUnsaved = true,
        }))["view"]!);
        var start = await h.Call(Snapshot + "0");
        var rack2 = Items(start, "trees").Where(t => (bool)t["inBuffer"]! && (int)t["rackIndex"]! == 1 && (bool)t["isLiving"]! &&
            !(bool)t["cropTree"]! && !(bool)t["habitatTree"]! && !(bool)t["pendingFell"]!).Select(Id).Take(5).ToArray();
        var rack2Living = Items(await h.Call(Snapshot + "1&bufferM=0"), "trees").Where(t => (bool)t["isLiving"]!).Select(Id).ToArray();
        var shown = Items(start, "trees").Select(Id).ToHashSet();
        reference.Check(rack2.Length == 5 && rack2Living.All(shown.Contains), "starter: all living Rack 2 stems are in Rack 1's buffer");
        string areaB = (await h.Call(Snapshot + "1"))["rack"]!["areaId"]!.ToString();
        // One Rack 2 stem already carries a Crop mark from Management, so Clear has something it must not remove.
        fence = Fence((await h.Call("multi/crop/mark", new { fence, areaId = areaB, treeId = rack2[4] }))["view"]!);

        var objective = JsonNode.Parse("""
            {"id":"s1-walk-mark","title":"Mark Rack 1 at Eye Level",
             "targets":{"CropTree":1,"HabitatTree":1,"PendingFell":2},"completeAt":{"CropTree":1,"HabitatTree":1,"PendingFell":2}}
            """)!;
        var opened = await h.Call(WalkPath, new { rackIndex = 0, fence, walkKind = "rack", mode = "mark", objective });
        string leaseId = (await h.Call(Acquire, new { }))["leaseId"]!.ToString();
        var walkId = opened["walkId"];
        var marksBefore = await h.Call(Snapshot + "1&bufferM=0");
        int n = 0;
        var presses = new (string Tree, string Mark)[]
        {
            (rack2[0], "CropTree"), (rack2[1], "HabitatTree"), (rack2[2], "PendingFell"), (rack2[3], "PendingFell"),
            (rack2[4], "ClearMark"),
        };
        foreach (var (treeId, mark) in presses)
        {
            var reply = await h.Call(Submit, new { requestId = "scope-" + n++, walkId, leaseId, fence, proposals = new[] { Mark(treeId, mark) } });
            var result = Items(reply, "results").Single();
            reference.Check((int)reply["accepted"]! == 0 && (string?)result["code"] == "UnknownTreeId" &&
                result["reason"]!.ToString().Contains("outside this rack") &&
                JsonNode.DeepEquals(reply["fence"], fence) && ProgressIs(reply["progress"]!, 0, 0, 0, false),
                $"Rack 2 {mark} refused in a Rack 1 walk");
        }
        var legacyShaped = await h.Call(Submit, new { leaseId, fence, proposals = presses.Select(p => Mark(p.Tree, p.Mark)).ToArray() });
        reference.Check((int)legacyShaped["accepted"]! == 0 &&
            Items(legacyShaped, "results").All(r => (string?)r["code"] == "UnknownTreeId") &&
            JsonNode.DeepEquals(legacyShaped["fence"], fence), "contract-1 batch during a live walk refused for Rack 2");
        var walkNow = await h.Call(WalkPath);
        var marksAfter = await h.Call(Snapshot + "1&bufferM=0");
        reference.Check(JsonNode.DeepEquals(Fence((await h.Call("multi/view"))["view"]!), fence) &&
            JsonNode.DeepEquals(marksAfter["trees"], marksBefore["trees"]) &&
            (bool)Items(marksAfter, "trees").Single(t => Id(t) == rack2[4])["cropTree"]! &&
            Items(walkNow, "changes").Length == 0 && ProgressIs(walkNow["progress"]!, 0, 0, 0, false),
            "refused Rack 2 presses changed no marks, fence, changes or progress");

        // Control: a Rack 1 stem is accepted in the same walk, so the refusals are about the rack, not the walk.
        var rack1 = Items(start, "trees").First(t => !(bool)t["inBuffer"]! && (bool)t["isLiving"]! && !(bool)t["cropTree"]! &&
            !(bool)t["habitatTree"]! && !(bool)t["pendingFell"]!);
        var accepted = await h.Call(Submit, new { requestId = "scope-rack1", walkId, leaseId, fence, proposals = new[] { Mark(Id(rack1), "CropTree") } });
        reference.Check((int)accepted["accepted"]! == 1 && ProgressIs(accepted["progress"]!, 1, 0, 0, false), "Rack 1 stem accepted");
        fence = (await h.Call(Submit, new { requestId = "scope-rack1-clear", walkId, leaseId, fence = accepted["fence"],
            proposals = new[] { Mark(Id(rack1), "ClearMark") } }))["fence"]!;
        await h.Call(Release, new { leaseId });

        // A legacy registration keeps its old rule: any exact tree ID in the woodland.
        await h.Call(WalkPath, new { rackIndex = 0, fence });
        leaseId = (await h.Call(Acquire, new { }))["leaseId"]!.ToString();
        var legacy = await h.Call(Submit, new { leaseId, fence, proposals = new[] { Mark(rack2[0], "CropTree") } });
        reference.Check((int)legacy["accepted"]! == 1, "legacy walk still accepts a Rack 2 buffer stem");
        await h.Call(Submit, new { leaseId, fence = legacy["fence"], proposals = new[] { Mark(rack2[0], "ClearMark") } });
        await h.Call(Release, new { leaseId });
    }

    // The same woodland reached through a live 3D walk and through the 2D page must save to the same bytes. Each path makes
    // and then clears a Crop mark, a Habitat mark and a Fell order (six commits each). The saved time has one-second
    // resolution, so both captures are taken within one second, retrying if a second boundary falls between them.
    private static async Task CheckSaveBytes(Harness reference)
    {
        using var walked = new Harness();
        using var paged = new Harness();
        var start = await walked.Call("unity-bridge/rack-snapshot?rack=0");
        var trees = Items(start, "trees").Where(t => !(bool)t["inBuffer"]! && (bool)t["isLiving"]! && !(bool)t["cropTree"]! &&
            !(bool)t["habitatTree"]! && !(bool)t["pendingFell"]!).Take(3).Select(Id).ToArray();
        string areaId = start["rack"]!["areaId"]!.ToString();

        var fence = start["fence"]!;
        var opened = await walked.Call(WalkPath, new { rackIndex = 0, fence, walkKind = "rack", mode = "mark" });
        string leaseId = (await walked.Call(Acquire, new { }))["leaseId"]!.ToString();
        var steps = new[] { (trees[0], "CropTree"), (trees[0], "ClearMark"), (trees[1], "HabitatTree"), (trees[1], "ClearMark"),
            (trees[2], "PendingFell"), (trees[2], "ClearMark") };
        int n = 0;
        foreach (var (treeId, mark) in steps)
        {
            var reply = await walked.Call(Submit, new { requestId = "save-" + n++, walkId = opened["walkId"], leaseId, fence,
                proposals = new[] { Mark(treeId, mark) } });
            walked.Check((int)reply["accepted"]! == 1, "walk step " + mark);
            fence = reply["fence"]!;
        }
        walked.Check(ProgressIs((await walked.Call(WalkPath))["progress"]!, 0, 0, 0, false), "walk left no net change");
        await walked.Call(Release, new { leaseId });

        var pageFence = Fence((await paged.Call("multi/view"))["view"]!);
        foreach (var (path, body) in new (string, object)[]
        {
            ("multi/crop/mark", new { areaId, treeId = trees[0] }), ("multi/crop/unmark", new { areaId, treeId = trees[0] }),
            ("multi/habitat/mark", new { areaId, treeId = trees[1] }), ("multi/habitat/unmark", new { areaId, treeId = trees[1] }),
            ("multi/pending/add", new { areaId, treeId = trees[2], reason = "Save byte check." }),
            ("multi/pending/remove", new { areaId, treeId = trees[2] }),
        })
            pageFence = Fence((await paged.Call(path, Merge(new { fence = pageFence }, body)))["view"]!);

        for (int attempt = 0; ; attempt++)
        {
            long second = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            var (walkedVersion, walkedBytes) = CaptureSave(walked);
            var (pagedVersion, pagedBytes) = CaptureSave(paged);
            if (DateTimeOffset.UtcNow.ToUnixTimeSeconds() != second && attempt < 5) continue;
            reference.Check(walkedVersion == 3 && pagedVersion == 3, "built-in stand saves as v3");
            reference.Check(walkedBytes.AsSpan().SequenceEqual(pagedBytes),
                "save bytes after a walk that made and cleared marks equal the 2D page's");
            break;
        }
        // Control: the comparison sees a real difference. One mark left in place changes the saved bytes.
        await paged.Call("multi/crop/mark", new { fence = pageFence, areaId, treeId = trees[0] });
        reference.Check(!CaptureSave(paged).Bytes.AsSpan().SequenceEqual(CaptureSave(walked).Bytes), "one kept mark changes the save bytes");
    }

    // The bytes the Save route writes (Session.CaptureSaveBytes) for the live session, with a fixed label and generation.
    private static (int Version, byte[] Bytes) CaptureSave(Harness h)
    {
        const BindingFlags hidden = BindingFlags.Instance | BindingFlags.NonPublic;
        var api = typeof(Harness).GetField("api", hidden)!.GetValue(h)!;
        var host = api.GetType().GetField("multiHost", hidden)!.GetValue(api)!;
        var current = host.GetType().GetProperty("Current", hidden)!.GetValue(host)!;
        var session = current.GetType().GetProperty("Session")!.GetValue(current)!;
        var view = session.GetType().GetMethod("ReadView", hidden)!.Invoke(session, null);
        var fence = api.GetType().GetMethod("FenceOf", BindingFlags.Static | BindingFlags.NonPublic)!.Invoke(null, [view]);
        var capture = session.GetType().GetMethod("CaptureSaveBytes", hidden)!;
        var result = (ITuple)capture.Invoke(session, [fence, "Live marking save check", 1L, null])!;
        return ((int)result[0]!, (byte[])result[1]!);
    }
}
