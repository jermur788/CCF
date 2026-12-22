using System.Text.Json;
using System.Text.Json.Nodes;

internal static class ScenarioOneApiTests
{
    private static JsonNode Fence(JsonNode v) => JsonSerializer.SerializeToNode(new
    {
        sessionId = v["sessionId"], source = v["source"], planStateRevision = v["planStateRevision"],
    })!;

    private static Dictionary<string, JsonNode> Trees(JsonNode view) => view["areas"]!.AsArray()
        .SelectMany(a => a!["trees"]!.AsArray()).OfType<JsonNode>().ToDictionary(t => (string)t["treeId"]!);

    internal static async Task Run(Harness h)
    {
        const string snapshot = "unity-bridge/rack-snapshot?rack=0&bufferM=40";
        var view = (await h.Call("multi/view"))["view"]!;
        var mixed = Trees(view);
        var bridge = (await h.Call(snapshot))["trees"]!.AsArray().OfType<JsonNode>().ToArray();
        h.Check(bridge.Any(t => (string)t["speciesId"]! != "sitka-spruce") && bridge.All(t =>
            (t["sitkaVisualForm"] is not null) == ((bool)t["isLiving"]! && (string)t["speciesId"]! == "sitka-spruce") &&
            JsonNode.DeepEquals(t["sitkaVisualForm"], mixed[(string)t["treeId"]!]["sitkaVisualForm"])), "mixed species parity");

        object Recipe(int seed) => new { widthM = 40, lengthM = 40, laneCount = 2, startAgeYears = 25,
            stemsPerHa = 1800, seed, speciesMix = "PureSitka", oakPercent = 0, beechPercent = 0 };
        var other = await h.Call("multi/woodland/new", new { fence = Fence(view), choice = "custom", recipe = Recipe(1),
            economyEnabled = false, confirmDiscardUnsaved = true });
        view = other["view"]!;
        h.Check(Trees(view).Count == 288 && other["recipe"]!["startingStandVersion"] is null, "other custom unchanged");

        var invalid = JsonSerializer.SerializeToNode(Recipe(20261130))!;
        invalid["startingStandVersion"] = 7;
        var refused = await h.Call("multi/woodland/new", new { fence = Fence(view), choice = "custom", recipe = invalid,
            economyEnabled = false, confirmDiscardUnsaved = true }, 409);
        h.Check((string?)refused["refusal"]!["code"] == "StartingStandUnsupported" &&
            JsonNode.DeepEquals(Fence(view), Fence(refused["view"]!)), "unsupported start leaves session unchanged");

        foreach (string choice in new[] { "custom", "scenario-1-replica" })
        {
            var created = await h.Call("multi/woodland/new", new { fence = Fence(view), choice,
                recipe = choice == "custom" ? Recipe(20261130) : null, economyEnabled = false, confirmDiscardUnsaved = true });
            view = created["view"]!;
            h.Check((int)created["recipe"]!["startingStandVersion"]! == 2 && Trees(view).Count == 246, choice + " v2");
            h.Check(((string)created["experimentBadge"]!).StartsWith("Scenario 1 Replica", StringComparison.Ordinal) ==
                (choice != "custom"), "free play identity");

            var trees = Trees((await h.Call("multi/view"))["view"]!);
            h.Check((string?)trees["MA-A-0093"]["sitkaVisualForm"] == "Wolf" && trees["MA-A-0093"]["isHabitatCandidate"] is null &&
                (string?)trees["MA-A-0122"]["sitkaVisualForm"] == "Wolf" && (bool)trees["MA-A-0122"]["isHabitatCandidate"]! &&
                (string?)trees["MA-B-0013"]["sitkaVisualForm"] is "Forked" or "ForkedB", "view physical forms and advice");

            async Task Mark(string route, string id)
            {
                view = (await h.Call("multi/" + route, new { fence = Fence(view), areaId = "MA-A", treeId = id }))["view"]!;
            }
            await Mark("crop/mark", "MA-A-0099");
            await Mark("habitat/mark", "MA-A-0122");
            view = (await h.Call("multi/pending/add", new { fence = Fence(view), areaId = "MA-A",
                treeId = "MA-A-0093", reason = "Release" }))["view"]!;
            var after = Trees(view);
            var rack = (await h.Call(snapshot))["trees"]!.AsArray().OfType<JsonNode>().ToDictionary(t => (string)t["treeId"]!);
            h.Check(rack.Count == 246 && trees.All(kv => kv.Value["sitkaVisualForm"] is not null &&
                JsonNode.DeepEquals(kv.Value["sitkaVisualForm"], after[kv.Key]["sitkaVisualForm"]) &&
                JsonNode.DeepEquals(kv.Value["sitkaVisualForm"], rack[kv.Key]["sitkaVisualForm"])), "stable across marks and bridge");

            async Task<JsonNode> Preview() => (await h.Call("multi/extend-treatment/preview",
                new { fence = Fence(view), sourceRackId = "MA-A" }))["targets"]![0]!;
            var target = await Preview();
            h.Check((string?)target["classification"] == "Comparable" && target["warnings"]!.AsArray().Count == 0 &&
                (int)target["habitatShortfall"]! == 0 && (string?)target["habitatTreeIds"]!.AsArray().Single() == "MA-B-0013" &&
                (string?)target["habitatReasons"]!["MA-B-0013"] == "Forked stem", "structural proposal");
            foreach (var t in trees.Where(kv => kv.Key.StartsWith("MA-B-", StringComparison.Ordinal) &&
                         (bool?)kv.Value["isHabitatCandidate"] == true))
                view = (await h.Call("multi/pending/add", new { fence = Fence(view), areaId = "MA-B",
                    treeId = t.Key, reason = "Test exclusion" }))["view"]!;
            target = await Preview();
            h.Check((int)target["habitatShortfall"]! == 1 && target["habitatTreeIds"]!.AsArray().Count == 0 &&
                target["habitatReasons"]!.AsObject().Count == 0, "shortfall without straight fallback");

            // Repair round 3 (R3-1): the optional rackDispositions of an Extend accept are checked strictly and only name trees
            // the proposal fells back into a staged extraction rack; anything else is refused with nothing changed.
            var full = await h.Call("multi/extend-treatment/preview", new { fence = Fence(view), sourceRackId = "MA-A" });
            string key = (string)full["previewKey"]!;
            string before = view["pending"]!.ToJsonString() + view["areas"]!.ToJsonString();
            async Task<string?> AcceptCode(object item) => (string?)(await h.Call("multi/extend-treatment/accept", new { fence = Fence(view),
                sourceRackId = "MA-A", previewKey = key, rackDispositions = new[] { item } }, 409))["refusal"]?["code"];
            h.Check(await AcceptCode(new { areaId = "MA-B", treeId = "MA-B-0001", disposition = "0" }) == "EconomyDispositionUnknown",
                "Extend accept: a loose destination name is refused");
            h.Check(await AcceptCode(new { areaId = "MA-B", treeId = "MA-B-0001", disposition = (string?)null }) == "UnknownTreeId",
                "Extend accept: a destination with a missing part is refused");
            h.Check(await AcceptCode(new { areaId = "MA-B", treeId = "MA-B-9999", disposition = "KeepForUse" }) == "RackOrderNotFromRack",
                "Extend accept: a destination for a tree the proposal does not fell is refused");
            var unchanged = (await h.Call("multi/view"))["view"]!;
            h.Check(unchanged["pending"]!.ToJsonString() + unchanged["areas"]!.ToJsonString() == before, "Extend accept refusals change nothing");
        }
        Console.WriteLine($"PASS Scenario 1 View, Replica, Extend Treatment and live bridge ({h.Checks} checks)");
    }
}
