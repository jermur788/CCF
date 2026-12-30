using System.Text.Json;
using System.Text.Json.Nodes;

// Free play on the built-in mixed woodland. The two servers share only disposable save slots.
static class WalkPlantingTests
{
    private const string Bridge = "unity-bridge/", Walk = Bridge + "walk", Submit = Bridge + "proposals";
    private const string Snapshot = Bridge + "rack-snapshot?rack=";
    private const string A = "MA-A", B = "MA-B";

    private static JsonNode[] Rows(JsonNode? list) => list!.AsArray().OfType<JsonNode>().ToArray();
    private static string Id(JsonNode row) => (string)row["orderId"]!;
    private static object Remove(string areaId, string orderId) => new { kind = "Remove", areaId, orderId };
    private static JsonNode Fence(JsonNode view) => JsonSerializer.SerializeToNode(new
    {
        sessionId = view["sessionId"], source = view["source"], planStateRevision = view["planStateRevision"],
    })!;

    public static async Task Run()
    {
        var saves = Directory.CreateTempSubdirectory("walk-planting-");
        try
        {
            int beforeClose;
            JsonNode pending;
            using (var h = new Harness(saves))
            {
                pending = await CheckWalk(h);
                beforeClose = h.Checks;
            }

            using var reopened = new Harness(saves);
            foreach (string slot in new[] { "pending", "approved" })
            {
                var fence = (await reopened.Call(Snapshot + 0))["fence"];
                await reopened.Call("multi/load", new { fence, slot });
                var loaded = await reopened.Call(Snapshot + 0);
                reopened.Check(!(bool)loaded["workPlanApproved"]! && JsonNode.DeepEquals(loaded["plannedPlanting"], pending)
                    && Rows(loaded["plantedSaplings"]).Length == 0, slot + " save restores the same orders as drafts after closing");
            }
            Console.WriteLine($"PASS walk planting removal, rack orders and save restart ({beforeClose + reopened.Checks} checks)");
        }
        finally { saves.Delete(true); }
    }

    private static async Task<JsonNode> CheckWalk(Harness h)
    {
        var fence = (await h.Call(Snapshot + 0))["fence"]!;
        // Fixed clear points in the mixed fixture. Rack B's point is inside the buffer of rack A.
        var map = await h.Call("multi/plant/add", new { fence, areaId = A, speciesId = "beech", xM = 8.75, zM = 3.75 });
        string mapId = Id(Rows(map["ecology"]!["pendingPlanting"]).Single());
        var other = await h.Call("multi/plant/add", new { fence = Fence(map["view"]!), areaId = B, speciesId = "beech", xM = 44, zM = 4 });
        string otherId = Id(Rows(other["ecology"]!["pendingPlanting"]).Last());
        fence = Fence(other["view"]!);
        var walkId = (await h.Call(Walk, new { rackIndex = 0, fence, walkKind = "rack", mode = "mark" }))["walkId"]!;
        async Task<string> Lock() => (string)(await h.Call(Bridge + "lock", new { }))["leaseId"]!;
        string leaseId = await Lock();
        object Body(string requestId, params object[] planting) => new { requestId, walkId, leaseId, fence, planting };
        static JsonNode Result(JsonNode reply) => Rows(reply["planting"]!["results"]).Single();
        async Task Refused(object body, string code)
        {
            var reply = await h.Call(Submit, body, 409);
            h.Check((string?)reply["refusal"]!["code"] == code, code);
        }
        async Task Rejected(string requestId, object item, string code)
        {
            var reply = await h.Call(Submit, Body(requestId, item));
            var row = Result(reply);
            h.Check(!(bool)row["accepted"]! && (string?)row["code"] == code && !string.IsNullOrWhiteSpace((string?)row["reason"])
                && JsonNode.DeepEquals(fence, reply["fence"]), code + " leaves the plan alone");
        }

        var oak = new { kind = "Plant", areaId = A, speciesId = "sessile-oak", xM = 3.75, zM = 3.75 };
        var added = await h.Call(Submit, Body("plant", oak));
        string id = Id(Result(added));
        var undo = Remove(A, id);
        await Refused(Body("stale", undo), "PlayerPlanStateStale");
        var status = await h.Call(Bridge + "status");
        h.Check((bool)status["draftPlantingRemoval"]! && (bool)status["draftPlanting"]! && (int)status["contract"]! == 2,
            "both planting flags on contract 2");
        fence = added["fence"]!;
        await Refused(new { walkId = Guid.Empty, leaseId, fence, planting = new[] { undo } }, "WalkChanged");
        await Rejected("other-rack", Remove(B, otherId), "OutsideWalkRack");
        await Rejected("wrong-rack", Remove(B, id), "OutsideWalkRack");
        await Rejected("wrong-rack-id", Remove(A, otherId), "OutsideWalkRack");
        await Rejected("unknown", Remove(A, "missing"), "UnknownWorkOrder");
        await Rejected("stand-map", Remove(A, mapId), "PlantingNotFromWalk");
        await h.Call(Submit, Body("missing-id", new { kind = "Remove", areaId = A }), 400);
        await h.Call(Submit, Body("blank-id", Remove(A, " ")), 400);
        await h.Call(Submit, Body("wrong-kind", new { oak.kind, oak.areaId, oak.speciesId, oak.xM, oak.zM, orderId = id }), 400);
        await h.Call(Submit, Body("bad", undo, new { kind = "Remove", areaId = A, orderId = id, xM = 5 }), 400);
        h.Check(Id(Rows((await h.Call(Walk))["planting"]).Single()) == id, "refusals keep the walk's own order");

        object request = Body("undo", undo);
        var removed = await h.Call(Submit, request);
        var row = Result(removed);
        h.Check((int)removed["accepted"]! == 0 && Rows(removed["results"]).Length == 0 &&
            (int)removed["planting"]!["accepted"]! == 1 && (int)removed["planting"]!["rejected"]! == 0 &&
            (string?)row["kind"] == "Remove" && (bool)row["accepted"]! && Id(row) == id &&
            (string?)row["speciesId"] == oak.speciesId && (double)row["xM"]! == oak.xM && (double)row["zM"]! == oak.zM,
            "Undo answers in planting only and identifies the original draft");
        h.Check((await h.Call(Submit, request)).ToJsonString() == removed.ToJsonString(), "same removal replays its first reply");
        await Refused(Body("undo", Remove(A, mapId)), "RequestIdReused");
        var frame = await h.Call("multi/view");
        h.Check(JsonNode.DeepEquals(Fence(frame["view"]!), removed["fence"]) &&
            Rows(frame["ecology"]!["pendingPlanting"]).Select(Id).SequenceEqual([mapId, otherId]) &&
            !(await h.Call(Walk)).AsObject().ContainsKey("planting"), "Undo changes the Work Plan and walk once");
        fence = removed["fence"]!;
        await Rejected("gone", undo, "UnknownWorkOrder");

        var again = await h.Call(Submit, Body("again", oak, new { kind = "Shelter", areaId = A, oak.xM, oak.zM }));
        fence = again["fence"]!;
        var orders = Rows(again["planting"]!["results"]);
        string kept = Id(orders[0]);
        var cover = Rows((await h.Call(Snapshot + 0))["plannedPlanting"]).Single(p => Id(p) == Id(orders[1]));
        h.Check((string?)cover["kind"] == "Shelter" && cover.AsObject().ContainsKey("speciesId") && cover["speciesId"] is null,
            "a planned shelter has its own ID and no species");
        var shelter = await h.Call(Submit, Body("undo-shelter", Remove(A, Id(orders[1]))));
        fence = shelter["fence"]!;
        await h.Call(Bridge + "unlock", new { leaseId });
        h.Check(Id(Rows((await h.Call(Walk))["planting"]).Single()) == kept, "return counts only the surviving order");

        walkId = (await h.Call(Walk, new { rackIndex = 0, fence, walkKind = "rack", mode = "mark" }))["walkId"]!;
        leaseId = await Lock();
        await Rejected("previous-walk", Remove(A, kept), "PlantingNotFromWalk");
        var snapshot = await h.Call(Snapshot + 0);
        var pending = snapshot["plannedPlanting"]!;
        var expected = JsonSerializer.SerializeToNode(new[]
        {
            new { orderId = mapId, kind = "Plant", areaId = A, speciesId = "beech", xM = 8.75, zM = 3.75, state = "pending" },
            new { orderId = kept, oak.kind, oak.areaId, oak.speciesId, oak.xM, oak.zM, state = "pending" },
        });
        h.Check(JsonNode.DeepEquals(pending, expected) && Rows(snapshot["plantedSaplings"]).Length == 0 &&
            Id(Rows((await h.Call(Snapshot + 1))["plannedPlanting"]).Single()) == otherId, "return shows both sources, without buffer drafts");
        h.Clock.Advance(61);
        await Refused(new { leaseId, fence, planting = new[] { Remove(A, kept) } }, "UnityBridgeLeaseInvalid");
        walkId = (await h.Call(Walk, new { rackIndex = 0, fence, walkKind = "rack", mode = "observe" }))["walkId"]!;
        leaseId = await Lock();
        await Refused(Body("looking", Remove(A, kept)), "WalkObserveOnly");
        await h.Call(Bridge + "unlock", new { leaseId });
        await h.Call("multi/save", new { fence, slot = "pending", replaceExisting = false });
        var approved = (await h.Call("multi/plan/approve", new { fence }))["view"]!;
        fence = Fence(approved);
        await h.Call("multi/save", new { fence, slot = "approved", replaceExisting = false });
        leaseId = await Lock();
        var locked = await h.Call(Submit, new { leaseId, fence, planting = new[] { Remove(A, kept) } });
        h.Check((string?)Result(locked)["code"] == "WorkPlanAlreadyApproved" && JsonNode.DeepEquals(locked["fence"], fence),
            "approval blocks even a plain lock");
        foreach (var item in Rows(expected)) item["state"] = "approved";
        h.Check(JsonNode.DeepEquals((await h.Call(Snapshot + 0))["plannedPlanting"], expected), "approval moves both orders");
        await h.Call(Bridge + "unlock", new { leaseId });
        await h.Call("multi/plan/execute", new { fence, planId = approved["approved"]!["planId"], executionKey = approved["approved"]!["executionKey"] });
        var executed = await h.Call(Snapshot + "0&bufferM=0");
        h.Check(Rows(executed["plannedPlanting"]).Length == 0 && Rows(executed["plantedSaplings"]).Length == 2,
            "executed orders appear only as saplings");
        return pending;
    }
}
