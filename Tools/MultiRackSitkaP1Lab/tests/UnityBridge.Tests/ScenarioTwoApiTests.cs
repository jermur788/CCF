using System.Text.Json;
using System.Text.Json.Nodes;

// Scenario 2 — Working Mixed Forest routes: the Starting Menu launch (woodland/new choice "scenario-2"), the read-only
// extraction rack options and the stage command, their refusals, and that every other woodland's payload stays as it was.
// The walk-lock guard of the stage route is covered by the registered POST inventory in Program.cs.
internal static class ScenarioTwoApiTests
{
    private static JsonNode Fence(JsonNode v) => JsonSerializer.SerializeToNode(new
    {
        sessionId = v["sessionId"], source = v["source"], planStateRevision = v["planStateRevision"],
    })!;

    private static string? Code(JsonNode refusal) => (string?)refusal["refusal"]?["code"] ?? (string?)refusal["error"]?["code"];

    private static IEnumerable<JsonNode> Candidates(JsonNode options) =>
        options["sections"]!.AsArray().SelectMany(s => s!["candidates"]!.AsArray()).OfType<JsonNode>();

    private static JsonNode Candidate(JsonNode options, double centre) =>
        Candidates(options).Single(c => (double)c["centreXM"]! == centre);

    private static Dictionary<string, string> Choices(JsonNode payload) =>
        (payload["economy"]!["pendingFellDispositions"]?.AsArray() ?? new JsonArray()).OfType<JsonNode>()
            .ToDictionary(d => (string)d["treeId"]!, d => (string)d["disposition"]!);

    private static JsonNode Staged(JsonNode payload) => payload["economy"]!["extractionRacks"]!["staged"]!;

    // Edit plan and undo for rack orders (review B1/B2): the two return routes, their refusals, and Policy A on Load.
    private static async Task ReturnRoutes(Harness h, JsonNode view)
    {
        var staged = await h.Call("multi/extraction-rack/stage", new { fence = Fence(view), centreXM = 10 });
        var orders = staged["view"]!["pending"]!.AsArray().OfType<JsonNode>().ToArray();
        int n = orders.Length;
        string leave = (string)orders[2]["treeId"]!, keep = (string)orders[10]["treeId"]!;
        var payload = await h.Call("multi/economy/disposition", new { fence = Fence(staged["view"]!), areaId = "MA-A", treeId = leave, disposition = "LeaveAsDeadwood" });
        payload = await h.Call("multi/economy/disposition", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = keep, disposition = "KeepForUse" });
        // A mixed plan: one ordinary thinning order in Rack 2, kept for own use.
        var thin = payload["view"]!["areas"]!.AsArray().Single(a => (string)a!["areaId"]! == "MA-B")!["trees"]!.AsArray().OfType<JsonNode>()
            .First(t => (bool?)t["isLiving"] == true && Math.Abs((double)t["xm"]! - 34) > 3);
        string thinId = (string)thin["treeId"]!;
        payload = await h.Call("multi/pending/add", new { fence = Fence(payload["view"]!), areaId = "MA-B", treeId = thinId, reason = "Thinning" });
        payload = await h.Call("multi/economy/disposition", new { fence = Fence(payload["view"]!), areaId = "MA-B", treeId = thinId, disposition = "KeepForUse" });
        var before = Choices(payload);
        h.Check(before.Count == 3, "three non-sale choices before approval");
        h.Check(Code(await h.Call("multi/extraction-rack/return-to-draft", new { fence = Fence(payload["view"]!) }, 409)) == "WorkPlanNotApproved",
            "return-to-draft needs an approved plan");
        var approved = await h.Call("multi/plan/approve", new { fence = Fence(payload["view"]!) });
        h.Check(Code(await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(approved["view"]!),
            orders = new[] { new { areaId = "MA-A", treeId = leave } } }, 409)) == "WorkPlanAlreadyApproved", "return-orders refuses an approved plan");
        var draft = await h.Call("multi/extraction-rack/return-to-draft", new { fence = Fence(approved["view"]!) });
        var after = Choices(draft);
        h.Check(draft["view"]!["approved"] is null && draft["view"]!["pending"]!.AsArray().Count == n + 1 &&
            (bool)Staged(draft)["isComplete"]! && !(bool)Staged(draft)["approved"]!, "Edit plan: every order back in draft, rack whole");
        h.Check(after.Count == 3 && before.All(p => after[p.Key] == p.Value), "Edit plan: every felling choice back");

        // Remove Fell Mark & Set as Crop Tree, then its undo through return-orders.
        payload = await h.Call("multi/pending/remove", new { fence = Fence(draft["view"]!), areaId = "MA-A", treeId = leave });
        h.Check(Staged(payload)["returnableTrees"]!.AsArray().Any(t => (string)t!["treeId"]! == leave), "a removed rack tree is offered back");
        payload = await h.Call("multi/crop/mark", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = leave });
        h.Check(Staged(payload)["returnableTrees"] is null, "a Crop Tree is not offered back");
        var outside = payload["view"]!["areas"]!.AsArray()[0]!["trees"]!.AsArray().OfType<JsonNode>()
            .First(t => (bool?)t["isLiving"] == true && Math.Abs((double)t["xm"]! - 10) > 3);
        h.Check(Code(await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!),
            orders = new[] { new { areaId = "MA-A", treeId = (string)outside["treeId"]! } } }, 409)) == "RackOrderNotFromRack", "an arbitrary tree is refused");
        h.Check(Code(await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!),
            orders = new[] { new { areaId = "MA-A", treeId = leave, disposition = "Burn", removeCropMark = true } } }, 409)) == "EconomyDispositionUnknown",
            "an unknown choice is refused");
        h.Check(Code(await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!),
            orders = new[] { new { areaId = "MA-A", treeId = leave } } }, 409)) == "CropTreeRetained", "a Crop Tree needs its undo");
        h.Check(Code(await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!),
            orders = new[] { new { areaId = "MA-A" } } }, 409)) == "UnknownTreeId", "a tree ID is required");
        h.Check(JsonNode.DeepEquals(Fence(payload["view"]!), Fence((await h.Call("multi/view"))["view"]!)), "refusals change nothing");
        var undone = await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!),
            orders = new[] { new { areaId = "MA-A", treeId = leave, disposition = "LeaveAsDeadwood", removeCropMark = true } } });
        h.Check((bool)Staged(undone)["isComplete"]! && !undone["view"]!["areas"]![0]!["cropTreeIds"]!.AsArray().Any(id => (string)id! == leave) &&
            Choices(undone)[leave] == "LeaveAsDeadwood" && Choices(undone).Count == 3, "undo: order, choice and rack back; Crop mark off");

        // Save and Load keep every order but not the choices (Policy A): the save format is unchanged.
        await h.Call("multi/save", new { fence = Fence(undone["view"]!), slot = "s2-rack-return", replaceExisting = false });
        var loaded = await h.Call("multi/load", new { fence = Fence(undone["view"]!), slot = "s2-rack-return" });
        h.Check(loaded["view"]!["pending"]!.AsArray().Count == n + 1 && (bool)Staged(loaded)["isComplete"]! && Choices(loaded).Count == 0,
            "Load: every order back in draft, choices at Sell & Extract (Policy A)");
    }

    internal static async Task Run(Harness h)
    {
        var view = (await h.Call("multi/view"))["view"]!;

        // Other woodlands: no extraction rack payload and both routes refuse.
        object Recipe() => new { widthM = 40, lengthM = 40, laneCount = 2, startAgeYears = 25, stemsPerHa = 1800, seed = 7,
            speciesMix = "PureSitka", oakPercent = 0, beechPercent = 0 };
        var custom = await h.Call("multi/woodland/new", new { fence = Fence(view), choice = "custom", recipe = Recipe(),
            economyEnabled = true, confirmDiscardUnsaved = true });
        view = custom["view"]!;
        h.Check(custom["economy"] is JsonObject econ && !econ.ContainsKey("extractionRacks"), "other woodland: no extractionRacks field");
        h.Check(Code(await h.Call("multi/extraction-rack/options", new { fence = Fence(view) }, 409)) == "ExtractionRackScenarioOnly",
            "options refuse outside Scenario 2");
        h.Check(Code(await h.Call("multi/extraction-rack/stage", new { fence = Fence(view), centreXM = 10 }, 409)) == "ExtractionRackScenarioOnly",
            "stage refuses outside Scenario 2");
        h.Check(Code(await h.Call("multi/extraction-rack/return-to-draft", new { fence = Fence(view) }, 409)) == "ExtractionRackScenarioOnly",
            "return-to-draft refuses outside Scenario 2");
        h.Check(Code(await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(view),
            orders = new[] { new { areaId = "MA-A", treeId = "MA-A-0001" } } }, 409)) == "ExtractionRackScenarioOnly",
            "return-orders refuses outside Scenario 2");

        // Scenario 2 keeps its own settings: any option sent with it is refused and the woodland is unchanged.
        var fixedSettings = await h.Call("multi/woodland/new", new { fence = Fence(view), choice = "scenario-2", economyEnabled = true,
            confirmDiscardUnsaved = true }, 409);
        h.Check(Code(fixedSettings) == "ScenarioTwoFixedSettings" && JsonNode.DeepEquals(Fence(view), Fence(fixedSettings["view"]!)),
            "Scenario 2 refuses sent options and changes nothing");

        var created = await h.Call("multi/woodland/new", new { fence = Fence(view), choice = "scenario-2", economyEnabled = false,
            confirmDiscardUnsaved = true });
        view = created["view"]!;
        h.Check((string?)created["recipe"]!["presetId"] == "working-mixed-forest-v1" && (bool)created["economyEnabled"]! &&
            view["areas"]!.AsArray().Count == 3, "Scenario 2 launches the engine preset with Money on");
        h.Check(created["economy"]!["extractionRacks"]!["executed"]!.AsArray().Count == 0 &&
            created["economy"]!["extractionRacks"]!["staged"] is null, "no extraction racks yet");

        // Options: read-only, nine offered positions, the €2,500 minimum on each quote.
        var options = await h.Call("multi/extraction-rack/options", new { fence = Fence(view) });
        var all = Candidates(options).ToArray();
        h.Check(all.Length == 9 && all.All(c => (bool)c["allowed"]! && (bool)c["quote"]!["minimumFeeApplied"]! &&
            (int)c["quote"]!["stemCount"]! == c["trees"]!.AsArray().Count && (double)c["widthM"]! == 4), "nine allowed positions");
        h.Check(options["planNote"] is null && (double)options["minimumSpacingM"]! == 14, "empty plan, 14 m minimum spacing");
        h.Check(JsonNode.DeepEquals(Fence(view), Fence((await h.Call("multi/view"))["view"]!)), "options change nothing");
        h.Check(!JsonSerializer.Serialize(options).Contains("Extraction rack v1", StringComparison.Ordinal), "no engine reason strings");

        // Stage: only an offered centre, only with a current fence.
        h.Check(Code(await h.Call("multi/extraction-rack/stage", new { fence = Fence(view), centreXM = 31 }, 409)) == "ExtractionRackNotOffered",
            "an unoffered centre is refused");
        var stale = Fence(view);
        view = (await h.Call("multi/crop/mark", new { fence = stale, areaId = "MA-A", treeId = "MA-A-0001" }))["view"]!;
        h.Check(Code(await h.Call("multi/extraction-rack/stage", new { fence = stale, centreXM = 34 }, 409)) is "PlayerPlanStateStale" or "StaleFence",
            "a stale fence is refused");
        view = (await h.Call("multi/crop/unmark", new { fence = Fence(view), areaId = "MA-A", treeId = "MA-A-0001" }))["view"]!;
        var stems = (int)Candidate(options, 34)["quote"]!["stemCount"]!;
        var staged = await h.Call("multi/extraction-rack/stage", new { fence = Fence(view), centreXM = 34 });
        view = staged["view"]!;
        var rack = staged["economy"]!["extractionRacks"]!["staged"]!;
        h.Check(view["pending"]!.AsArray().Count == stems && (int)rack["expectedCount"]! == stems && (bool)rack["isComplete"]! &&
            !(bool)rack["approved"]! && (double)rack["northZM"]! == 80, "stage adds the offered rack as Pending orders");
        options = await h.Call("multi/extraction-rack/options", new { fence = Fence(view) });
        h.Check(options["planNote"] is not null && Candidates(options).All(c => !(bool)c["allowed"]! &&
            (string?)c["refusalCode"] == "RackRequiresEmptyPlan"), "a non-empty plan refuses every position");

        // Approve and Execute through the ordinary gate: the engine records the rack.
        var approved = (await h.Call("multi/plan/approve", new { fence = Fence(view) }))["view"]!;
        var executed = await h.Call("multi/plan/execute", new { fence = Fence(approved), planId = approved["approved"]!["planId"],
            executionKey = approved["approved"]!["executionKey"] });
        view = executed["view"]!;
        var cut = executed["economy"]!["extractionRacks"]!["executed"]!.AsArray().Single()!;
        h.Check((double)cut["centreXM"]! == 34 && (int)cut["fellCount"]! == stems && (double)cut["westXM"]! == 32, "Execute records the rack");
        options = await h.Call("multi/extraction-rack/options", new { fence = Fence(view) });
        var sections = options["sections"]!.AsArray();
        h.Check((double?)sections[1]!["existingRackCentreXM"] == 34 && (string?)Candidate(options, 46)["refusalCode"] == "RackSpacingTooClose" &&
            (bool)Candidate(options, 50)["allowed"]!, "spacing against the cut rack");
        h.Check(Code(await h.Call("multi/extraction-rack/stage", new { fence = Fence(view), centreXM = 46 }, 409)) == "RackSpacingTooClose",
            "stage refuses a position too close to the cut rack");
        await ReturnRoutes(h, view);
        Console.WriteLine($"PASS Scenario 2 launch, extraction rack options, stage, return routes and refusals ({h.Checks} checks)");
    }
}
