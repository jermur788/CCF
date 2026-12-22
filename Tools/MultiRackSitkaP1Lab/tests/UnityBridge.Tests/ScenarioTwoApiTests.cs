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
        Console.WriteLine($"PASS Scenario 2 launch, extraction rack options, stage and refusals ({h.Checks} checks)");
    }
}
