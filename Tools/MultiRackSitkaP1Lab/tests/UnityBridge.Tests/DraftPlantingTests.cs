using System.Text.Json;
using System.Text.Json.Nodes;

// The two bridge fields the Stage 3 walk needs, on the real Scenario 1 starter woodland:
//  - rack-snapshot regeneration.cells[].light, the engine's 2.5 m floor light grid, before any thinning and at every stage;
//  - the optional "planting" list on the proposals request, which must become ordinary draft Work Plan orders.
static class DraftPlantingTests
{
    private const string Bridge = "unity-bridge/", Submit = Bridge + "proposals", WalkPath = Bridge + "walk";
    private const string Oak = "sessile-oak", Beech = "beech";

    private static JsonNode[] Items(JsonNode? list) => list!.AsArray().OfType<JsonNode>().ToArray();
    private static string[] Keys(JsonNode node) => node.AsObject().Select(p => p.Key).ToArray();
    private static string Text(JsonNode node, string key) => node[key]!.GetValue<string>();
    private static float Number(JsonNode node, string key) => node[key]!.GetValue<float>();
    private static string Code(JsonNode response) => response["refusal"]!["code"]!.ToString();
    private static JsonNode Fence(JsonNode view) => JsonSerializer.SerializeToNode(new
    {
        sessionId = view["sessionId"], source = view["source"], planStateRevision = view["planStateRevision"],
    })!;
    private static object Plant(string areaId, string speciesId, float xM, float zM) => new { kind = "Plant", areaId, speciesId, xM, zM };
    private static object Shelter(string areaId, float xM, float zM) => new { kind = "Shelter", areaId, xM, zM };

    public static async Task Run(Harness h)
    {
        int before = h.Checks;
        var view = (await h.Call("multi/view"))["view"]!;
        async Task Do(string path, object body) => view = (await h.Call("multi/" + path, body))["view"]!;
        async Task Execute()
        {
            await Do("plan/approve", new { fence = Fence(view) });
            await Do("plan/execute", new { fence = Fence(view), planId = view["approved"]!["planId"], executionKey = view["approved"]!["executionKey"] });
        }
        await Do("woodland/new", new { fence = Fence(view), choice = "custom", economyEnabled = false, confirmDiscardUnsaved = true,
            recipe = new { widthM = 40, lengthM = 40, laneCount = 2, startAgeYears = 25, stemsPerHa = 1800, seed = 20261130,
                speciesMix = "PureSitka", oakPercent = 0, beechPercent = 0 } });

        // --- the floor light grid at every stage: Year 0 untouched, after each cut, and at each four-year review.
        float[] light = await CheckLight(h, "Year 0, before any thinning");
        for (int year = 0; year <= 12; year += 4)
        {
            if (year > 0) light = await CheckLight(h, "Year " + year);
            foreach (var area in Items(view["areas"]))
                foreach (var tree in Items(area["trees"]).Where(t => (bool)t["isLiving"]! && Number(t, "xm") % 20 < 9 && Number(t, "zm") is > 8 and < 32).Take(8))
                    await Do("pending/add", new { fence = Fence(view), areaId = area["areaId"], treeId = tree["treeId"], reason = "Open the canopy." });
            h.Check((await CheckLight(h, "Year " + year + ", draft Fell")).SequenceEqual(light), "a draft Fell does not change the light yet");
            await Execute();
            var after = await CheckLight(h, "Year " + year + ", after the cut");
            h.Check(after.Zip(light).All(p => p.First >= p.Second) && after.Zip(light).Any(p => p.First > p.Second),
                "the next snapshot after a cut is brighter somewhere and darker nowhere, Year " + year);
            light = after;
            for (int i = 0; i < 4 && year < 12; i++) await Do("year/advance", new { fence = Fence(view), consentToCancelWork = false });
        }
        Console.WriteLine($"PASS Scenario 1 floor light grid: both racks, 256 of 256 cells, Years 0 to 12, before and after each cut ({h.Checks - before} checks)");

        await CheckPlanting(h);
        Console.WriteLine($"PASS draft planting and shelters from the 3D walk ({h.Checks - before} checks)");
    }

    // The snapshot's light equals the engine's own canopy report and the ground cells the Stand Map's Light Guide draws.
    private static async Task<float[]> CheckLight(Harness h, string when)
    {
        var page = await h.Call("multi/view");
        var engine = Items(h.EngineRegeneration()["canopy"]);
        var all = new List<float>();
        for (int rack = 0; rack < 2; rack++)
        {
            var snapshot = await h.Call(Bridge + "rack-snapshot?rack=" + rack);
            string where = when + ", rack " + rack;
            var regeneration = snapshot["regeneration"]!;
            h.Check((double)regeneration["gridCellM"]! == 2.5, "2.5 m cells, " + where);
            var cells = Items(regeneration["cells"]);
            var guide = Items(page["stage4"]!["areas"]![rack]!["ground"]);
            var canopy = Items(engine[rack]["light"]!["cells"]);
            h.Check(cells.Length == 128 && guide.Length == 128 && canopy.Length == 128, "every cell of a 20 x 40 m rack, " + where);
            for (int c = 0; c < cells.Length; c++)
                h.Check(new[] { "column", "row" }.All(k => JsonNode.DeepEquals(cells[c][k], guide[c][k]) && JsonNode.DeepEquals(cells[c][k], canopy[c][k])) &&
                    JsonNode.DeepEquals(cells[c]["light"], canopy[c]["lightIndex"]) && JsonNode.DeepEquals(cells[c]["light"], guide[c]["lightIndex"]) &&
                    Number(cells[c], "light") is >= 0 and <= 1, $"cell {c} light, {where}");
            // Whole cover: 128 different centres on the 2.5 m lattice, all inside the rack's own bounds.
            var bounds = snapshot["rack"]!["bounds"]!;
            h.Check(cells.Select(c => (Number(c, "centreXM"), Number(c, "centreZM"))).Distinct().Count() == 128 && cells.All(c =>
                Number(c, "centreXM") > (double)bounds["minXM"]! && Number(c, "centreXM") < (double)bounds["maxXM"]! &&
                Number(c, "centreZM") > (double)bounds["minZM"]! && Number(c, "centreZM") < (double)bounds["maxZM"]!), "cells cover the rack, " + where);
            all.AddRange(cells.Select(c => Number(c, "light")));
        }
        return [.. all];
    }

    private static async Task CheckPlanting(Harness h)
    {
        async Task<JsonNode> Frame() => await h.Call("multi/view");
        async Task<JsonNode> View() => (await Frame())["view"]!;
        async Task<JsonNode[]> Drafts() => Items((await Frame())["ecology"]!["pendingPlanting"]);
        async Task<string> Lock() => (await h.Call(Bridge + "lock", new { }))["leaseId"]!.ToString();
        static JsonNode Only(JsonNode reply) => Items(reply["planting"]!["results"]).Single();

        var status = await h.Call(Bridge + "status");
        h.Check(Keys(status).Contains("draftPlanting") && (bool)status["draftPlanting"]! && (int)status["contract"]! == 2,
            "status says the planting list is supported, and the contract version stays 2");

        // Six free places in Rack 1, each well clear of every living tree and of each other, and one living tree of Rack 1.
        var view = await View();
        string rack1 = Text(view["areas"]![0]!, "areaId"), rack2 = Text(view["areas"]![1]!, "areaId");
        var living = Items(view["areas"]).SelectMany(a => Items(a["trees"])).Where(t => (bool)t["isLiving"]!).ToArray();
        var cells = Items((await h.Call(Bridge + "rack-snapshot?rack=0"))["regeneration"]!["cells"]);
        bool Clear(JsonNode c) => living.All(t => Math.Pow(Number(t, "xm") - Number(c, "centreXM"), 2) + Math.Pow(Number(t, "zm") - Number(c, "centreZM"), 2) > 1);
        var places = cells.Where(Clear).OrderByDescending(c => Number(c, "light")).Select(c => (X: Number(c, "centreXM"), Z: Number(c, "centreZM"), Light: Number(c, "light"))).ToArray();
        h.Check(places.Length >= 6, "enough free places");
        var adult = living.First(t => Number(t, "xm") is > 1 and < 19 && Number(t, "zm") is > 1 and < 39);
        string markId = Text(adult, "treeId");

        var fence = Fence(view);
        var walk = await h.Call(WalkPath, new { rackIndex = 0, fence, walkKind = "rack", mode = "mark" });
        var walkId = walk["walkId"]!;
        string leaseId = await Lock();
        int counter = 0;
        async Task<JsonNode> Send(object[] planting, int code = 200, string? requestId = null)
        {
            var reply = await h.Call(Submit, new { requestId = requestId ?? "plant-" + ++counter, walkId, leaseId, fence, planting }, code);
            if (code == 200) fence = reply["fence"]!;
            return reply;
        }

        // --- replies without planting are unchanged, member by member; an empty list is the same as none
        var marked = await h.Call(Submit, new { requestId = "mark", walkId, leaseId, fence, proposals = new[] { new { treeId = markId, mark = "CropTree" } } });
        fence = marked["fence"]!;
        var cleared = await h.Call(Submit, new { leaseId, fence, proposals = new[] { new { treeId = markId, mark = "ClearMark" } }, planting = Array.Empty<object>() });
        fence = cleared["fence"]!;
        h.Check(Keys(marked).SequenceEqual(["requestId", "fence", "accepted", "rejected", "results", "progress"]) &&
            Keys(cleared).SequenceEqual(["fence", "accepted", "rejected", "results", "progress"]), "a marking reply has no planting member");
        h.Check(!(await h.Call(WalkPath)).AsObject().ContainsKey("planting"), "a marking walk has no planting member");
        // Exact bytes of the two older refusals: no proposals at all, and an empty list.
        const string missing = "missing or null member: proposals; nothing changed";
        const string empty = "Send a leaseId and a non-empty proposals list with a treeId and a supported mark for each tree.";
        foreach (var (body, message) in new (object, string)[]
        {
            (new { leaseId, fence }, missing), (new { leaseId, fence, planting = Array.Empty<object>() }, missing),
            (new { leaseId, fence, planting = (object?)null }, missing), (new { leaseId, fence, proposals = Array.Empty<object>() }, empty),
            (new { leaseId, fence, proposals = Array.Empty<object>(), planting = Array.Empty<object>() }, empty),
        })
            h.Check((await h.Call(Submit, body, 400))["error"]!["message"]!.ToString() == message, "an empty request keeps its message: " + message);

        // --- a planting-only request: a sheltered oak and a beech become ordinary drafts, and nothing else moves
        var trees = (await View())["areas"]!.ToJsonString();
        var planted = await Send([Plant(rack1, Oak, places[0].X, places[0].Z), Shelter(rack1, places[0].X, places[0].Z), Plant(rack1, Beech, places[1].X, places[1].Z)], requestId: "first");
        h.Check(Keys(planted).SequenceEqual(["requestId", "fence", "accepted", "rejected", "results", "progress", "planting"]) &&
            (int)planted["accepted"]! == 0 && Items(planted["results"]).Length == 0 && (int)planted["planting"]!["accepted"]! == 3 &&
            (int)planted["planting"]!["rejected"]! == 0, "planting reply shape");
        var rows = Items(planted["planting"]!["results"]);
        h.Check(rows.All(r => Keys(r).SequenceEqual(["kind", "areaId", "speciesId", "xM", "zM", "accepted", "code", "reason", "orderId"]) &&
            (bool)r["accepted"]! && Text(r, "code") == "Accepted"), "planting result shape");
        var drafts = await Drafts();
        h.Check(drafts.Length == 3 && drafts.Zip(rows).All(p => Text(p.First, "orderId") == Text(p.Second, "orderId") && Text(p.First, "kind") == Text(p.Second, "kind") &&
            JsonNode.DeepEquals(p.First["speciesId"], p.Second["speciesId"]) && Text(p.First, "areaId") == rack1 &&
            Number(p.First, "xm") == Number(p.Second, "xM") && Number(p.First, "zm") == Number(p.Second, "zM")), "each accepted entry is one draft order at its exact place");
        var now = await View();
        h.Check(JsonNode.DeepEquals(Fence(now), fence) && now["approved"] is null && now["areas"]!.ToJsonString() == trees &&
            Items((await Frame())["ecology"]!["planted"]).Length == 0, "only drafts: nothing approved, executed or planted, and the reply carries the new fence");
        var walking = await h.Call(WalkPath);
        h.Check(Items(walking["planting"]).Select(p => Text(p, "orderId")).SequenceEqual(rows.Select(r => Text(r, "orderId"))) &&
            Keys(walking)[^1] == "planting" && Items(walking["changes"]).Length == 0, "the walk reports its planting last, apart from the marks");

        // --- a repeated requestId applies once; with another body it is refused
        var firstFence = fence.DeepClone();
        firstFence["planStateRevision"] = (int)fence["planStateRevision"]! - 3;
        object First(string species) => new { requestId = "first", walkId, leaseId, fence = firstFence,
            planting = new[] { Plant(rack1, species, places[0].X, places[0].Z), Shelter(rack1, places[0].X, places[0].Z), Plant(rack1, Beech, places[1].X, places[1].Z) } };
        h.Check((await h.Call(Submit, First(Oak))).ToJsonString() == planted.ToJsonString() && (await Drafts()).Length == 3, "a repeated request returns the same bytes and plants once");
        h.Check(Code(await h.Call(Submit, First(Beech), 409)) == "RequestIdReused", "a reused requestId with another species is refused");

        // --- the engine's own refusals, each compared with the 2D page's route for the same place, and nothing changes
        async Task Refused(object entry, string route, object pageBody, string code)
        {
            var row = Only(await Send([entry]));
            h.Check(!(bool)row["accepted"]! && Text(row, "code") == code && row["orderId"] is null && (await Drafts()).Length == 3, code + " refused, nothing added");
            // The page is locked out while the 3D view holds the lease, so its answer is read after the walk (below).
            pageAnswers.Add((route, pageBody, code, Text(row, "reason")));
        }
        pageAnswers.Clear();
        float ax = Number(adult, "xm"), az = Number(adult, "zm");
        await Refused(Plant(rack1, Oak, ax + .1f, az), "plant/add", new { areaId = rack1, speciesId = Oak, xM = ax + .1f, zM = az }, "PlantTooCloseToAdult");
        await Refused(Plant(rack1, Oak, places[0].X + .2f, places[0].Z), "plant/add", new { areaId = rack1, speciesId = Oak, xM = places[0].X + .2f, zM = places[0].Z }, "PlantSpacingTooClose");
        await Refused(Plant(rack1, "sitka-spruce", places[2].X, places[2].Z), "plant/add", new { areaId = rack1, speciesId = "sitka-spruce", xM = places[2].X, zM = places[2].Z }, "Phase2SpeciesUnknown");
        await Refused(Plant(rack1, Oak, 25, 20), "plant/add", new { areaId = rack1, speciesId = Oak, xM = 25, zM = 20 }, "Phase2PointOutsideArea");
        await Refused(Shelter(rack1, places[3].X, places[3].Z), "shelter/add", new { areaId = rack1, xM = places[3].X, zM = places[3].Z }, "ShelterNoTarget");
        await Refused(Shelter(rack1, places[0].X, places[0].Z + .1f), "shelter/add", new { areaId = rack1, xM = places[0].X, zM = places[0].Z + .1f }, "ShelterAlreadyPresent");
        h.Check(Text(Only(await Send([Plant(rack2, Oak, 25, 20)])), "code") == "OutsideWalkRack" && (await Drafts()).Length == 3, "a walk plants only in its own rack");

        // The engine has no "too dark" refusal: light decides later growth. The darkest free place is accepted, as on the 2D page.
        var dark = places[^1];
        var inShade = Only(await Send([Plant(rack1, Beech, dark.X, dark.Z)]));
        h.Check((bool)inShade["accepted"]!, "planting in the darkest free place is accepted, as the engine does for the 2D page");

        // One refused entry does not stop the rest, and marks go first in a mixed request.
        var mixed = await h.Call(Submit, new { requestId = "mixed", walkId, leaseId, fence, proposals = new[] { new { treeId = markId, mark = "CropTree" } },
            planting = new[] { Plant(rack1, "rowan", places[4].X, places[4].Z), Shelter(rack1, places[4].X, places[4].Z), Plant(rack1, Oak, places[4].X, places[4].Z) } });
        fence = mixed["fence"]!;
        h.Check((int)mixed["accepted"]! == 1 && (int)mixed["planting"]!["accepted"]! == 1 && (int)mixed["planting"]!["rejected"]! == 2 &&
            Items(mixed["planting"]!["results"]).Select(r => Text(r, "code")).SequenceEqual(["Phase2SpeciesUnknown", "ShelterNoTarget", "Accepted"]) &&
            (int)mixed["progress"]!["CropTree"]! == 1, "a mixed request answers marks and planting apart");
        int kept = (await Drafts()).Length;

        // --- whole-request refusals and malformed bodies
        object Body(object? planting, string? id = null, JsonNode? atFence = null, string? lease = null) =>
            new { requestId = id ?? "whole-" + ++counter, walkId, leaseId = lease ?? leaseId, fence = atFence ?? fence, planting };
        var good = new[] { Plant(rack1, Oak, places[5].X, places[5].Z) };
        h.Check(Code(await h.Call(Submit, Body(good, atFence: firstFence), 409)) == "PlayerPlanStateStale", "stale fence refused");
        h.Check(Code(await h.Call(Submit, Body(good, lease: "other"), 409)) == "UnityBridgeLeaseInvalid", "another view's lease refused");
        var bad = new object[]
        {
            new { kind = "SpotClear", areaId = rack1, xM = 1 }, new { kind = "SpotClear", areaId = rack1, xM = 1, zM = 1, speciesId = Oak },
            new { kind = "SpotClear", areaId = rack1, xM = 1, zM = 1, orderId = "wrong" }, new { areaId = rack1, speciesId = Oak, xM = 1, zM = 1 },
            new { kind = "Plant", areaId = rack1, xM = 1, zM = 1 }, new { kind = "Plant", areaId = rack1, speciesId = "", xM = 1, zM = 1 },
            new { kind = "Plant", speciesId = Oak, xM = 1, zM = 1 }, new { kind = "Plant", areaId = rack1, speciesId = Oak, zM = 1 },
            new { kind = "Plant", areaId = rack1, speciesId = Oak, xM = "1", zM = 1 }, new { kind = "Plant", areaId = rack1, speciesId = Oak, xM = 1e300, zM = 1 },
            new { kind = "Shelter", areaId = rack1, speciesId = Oak, xM = 1, zM = 1 }, new { kind = "Plant", areaId = rack1, speciesId = Oak, xM = 1, zM = 1, extra = 1 },
        };
        var unknown = await h.Call(Submit, Body(new[] { new { kind = "Clear", areaId = rack1, xM = 1, zM = 1 } }), 400);
        h.Check((string?)unknown["error"]!["message"] == "each planting entry needs kind \"Plant\" or \"Shelter\"; nothing changed",
            "unknown planting kinds keep the original message");
        foreach (var entry in bad) await h.Call(Submit, Body(new[] { entry }), 400);
        await h.Call(Submit, Body("all"), 400);
        await h.Call(Submit, Body(new object?[] { null }), 400);
        h.Check(JsonNode.DeepEquals(Fence(await View()), fence) && (await Drafts()).Length == kept, "whole refusals and malformed bodies change nothing");
        // Unity's JSON writer fills in what is unset: an empty proposals list and an empty speciesId on a shelter.
        var unity = await h.Call(Submit, new { requestId = "unity", walkId, leaseId, fence, proposals = Array.Empty<object>(),
            planting = new object[] { Plant(rack1, Oak, places[5].X, places[5].Z), new { kind = "Shelter", areaId = rack1, speciesId = "", xM = places[5].X, zM = places[5].Z } } });
        fence = unity["fence"]!;
        h.Check((int)unity["planting"]!["accepted"]! == 2, "empty proposals and an empty shelter species are read as left out");

        // --- back on the Stand Map: the same refusal words, ordinary drafts, removable there
        await h.Call(Bridge + "unlock", new { leaseId });
        h.Check(Items((await h.Call(WalkPath))["planting"]).Length == kept + 2, "the returned walk still lists its planting");
        foreach (var (route, body, code, reason) in pageAnswers)
        {
            var sent = JsonSerializer.SerializeToNode(body)!;
            sent["fence"] = fence.DeepClone();
            var page = await h.Call("multi/" + route, sent, 409);
            // Order numbers in the engine's sentence move on; the rule and its words are the same.
            static string Words(string text) => System.Text.RegularExpressions.Regex.Replace(text, @"P2W\d+", "#");
            h.Check(Code(page) == code && Words(page["refusal"]!["message"]!.ToString()) == Words(reason), code + " is the 2D page's own refusal");
        }
        foreach (var order in await Drafts())
            fence = Fence((await h.Call("multi/planting/remove", new { fence, orderId = order["orderId"] }))["view"]!);
        h.Check((await Drafts()).Length == 0, "every order from the walk can be removed in the Work Plan");

        // --- an observe-only walk, an expired lease and an approved plan
        var looking = await h.Call(WalkPath, new { rackIndex = 0, fence, walkKind = "rack", mode = "observe" });
        leaseId = await Lock();
        h.Check(Code(await h.Call(Submit, new { walkId = looking["walkId"], leaseId, fence, planting = good }, 409)) == "WalkObserveOnly", "an observe-only walk refuses planting");
        h.Clock.Advance(61);
        h.Check(Code(await h.Call(Submit, new { leaseId, fence, planting = good }, 409)) == "UnityBridgeLeaseInvalid", "an expired lease refuses planting");
        leaseId = await Lock();
        h.Clock.SecondsPerRead = 30; // the lease runs out after the gate has passed
        h.Check(Code(await h.Call(Submit, new { leaseId, fence, planting = good }, 409)) == "UnityBridgeLeaseInvalid", "a lease that ends before the first order refuses the request");
        h.Clock.SecondsPerRead = 0;
        h.Clock.Advance(61);
        h.Check((await Drafts()).Length == 0 && JsonNode.DeepEquals(Fence(await View()), fence), "none of them added an order");

        // A plain lock is not a registered walk: any rack, as for marks. Then the approved plan refuses, order by order.
        leaseId = await Lock();
        var other = await h.Call(Submit, new { leaseId, fence, planting = new[] { Plant(rack1, Oak, places[5].X, places[5].Z) } });
        h.Check(Keys(other).SequenceEqual(["fence", "accepted", "rejected", "results", "progress", "planting"]) && (bool)Only(other)["accepted"]!, "planting without a registered walk or requestId");
        await h.Call(Bridge + "unlock", new { leaseId });
        fence = Fence((await h.Call("multi/plan/approve", new { fence = other["fence"] }))["view"]!);
        leaseId = await Lock();
        var locked = await h.Call(Submit, new { leaseId, fence, planting = new[] { Plant(rack1, Oak, places[4].X, places[4].Z) } });
        h.Check(Text(Only(locked), "code") == "WorkPlanAlreadyApproved" && JsonNode.DeepEquals(locked["fence"], fence), "an approved plan refuses planting");
        await h.Call(Bridge + "unlock", new { leaseId });

        // The approved draft is a real planting: Execute plants it, and the next snapshot shows the sapling.
        view = await View();
        await h.Call("multi/plan/execute", new { fence, planId = view["approved"]!["planId"], executionKey = view["approved"]!["executionKey"] });
        var sapling = Items((await h.Call(Bridge + "rack-snapshot?rack=0"))["plantedSaplings"]).Single();
        h.Check(Text(sapling, "species") == "SessileOak" && Number(sapling, "xM") == places[5].X && Number(sapling, "zM") == places[5].Z,
            "after Execute the sapling comes back in the snapshot at the same place");
    }

    private static readonly List<(string Route, object Body, string Code, string Reason)> pageAnswers = [];
}
