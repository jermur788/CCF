using System.Text.Json;
using System.Text.Json.Nodes;

// Felled-stump species: the 3D view picks the Sitka spruce, Sessile oak or European beech stump model from each
// stumps[] entry's speciesId. Fell one tree of each species through the ordinary page routes, then read the real
// rack-snapshot JSON before and after Save v3 and Save v2 reloads.
static class StumpSpeciesTests
{
    private const string Snapshot = "unity-bridge/rack-snapshot?rack=1&bufferM=0";

    // The base stump fields stay first, in their old order; speciesId is appended.
    private static readonly string[] StumpKeys =
        ["treeId", "areaId", "rackIndex", "inBuffer", "xM", "yM", "zM", "dbhCm", "fellYear", "speciesId"];

    private static string Id(JsonNode node) => node["treeId"]!.GetValue<string>();
    private static JsonNode[] Items(JsonNode rack, string key) => rack[key]!.AsArray().OfType<JsonNode>().ToArray();
    private static JsonNode Fence(JsonNode view) => JsonSerializer.SerializeToNode(new
    {
        sessionId = view["sessionId"], source = view["source"], planStateRevision = view["planStateRevision"],
    })!;

    public static async Task Run(Harness h)
    {
        int before = h.Checks;
        var frame = await h.Call("multi/view");
        var fence = Fence(frame["view"]!);
        var speciesMap = frame["ecology"]!["speciesByTreeId"]!;
        var start = await h.Call(Snapshot);

        // One unmarked living tree of each species in rack 1, the mixed Area B (crop and habitat trees refuse a Fell order).
        var expected = new[] { "sitka-spruce", "sessile-oak", "beech" };
        var chosen = expected.ToDictionary(species => species, species => Items(start, "trees").First(t =>
            (bool)t["isLiving"]! && !(bool)t["cropTree"]! && !(bool)t["habitatTree"]! &&
            t["speciesId"]!.GetValue<string>() == species));
        foreach (var tree in chosen.Values)
            fence = Fence((await h.Call("multi/pending/add", new
            {
                fence, areaId = tree["areaId"], treeId = tree["treeId"], reason = "Stump species check.",
            }))["view"]!);
        var approved = (await h.Call("multi/plan/approve", new { fence }))["view"]!;
        fence = Fence(approved);
        fence = Fence((await h.Call("multi/plan/execute", new
        {
            fence, planId = approved["approved"]!["planId"], executionKey = approved["approved"]!["executionKey"],
        }))["view"]!);

        var felled = await h.Call(Snapshot);
        CheckStumps(h, felled, chosen, speciesMap, "after Execute");

        // Advance so the stumps were felled in an earlier year than the one saved.
        fence = Fence((await h.Call("multi/year/advance", new { fence, consentToCancelWork = false }))["view"]!);
        var saved = await h.Call(Snapshot);
        h.Check((int)saved["stand"]!["year"]! == 1, "saved state is year 1");
        CheckStumps(h, saved, chosen, speciesMap, "year 1");

        // Save v3 -> change the forest -> Load v3: the restored stumps carry the same species.
        var outcome = (await h.Call("multi/save", new { fence, slot = "stump-species-v3", replaceExisting = false }))["saved"]!;
        h.Check((int)outcome["schemaVersion"]! == 3, "built-in stand saves as v3");
        fence = await AdvanceAway(h, fence);
        fence = Fence((await h.Call("multi/load", new { fence, slot = "stump-species-v3" }))["view"]!);
        var reloadedV3 = await h.Call(Snapshot);
        h.Check((int)reloadedV3["stand"]!["year"]! == 1, "v3 reload restores year 1");
        CheckStumps(h, reloadedV3, chosen, speciesMap, "after Save v3 reload");
        h.Check(JsonNode.DeepEquals(reloadedV3["stumps"], saved["stumps"]), "v3 reload stumps identical");

        // Save v2 carries the Phase 2 tree species map too, so an older v2 file restores the same species.
        h.WriteSaveV2("stump-species-v2", "Stump species v2");
        var v2Slot = Items(await h.Call("multi/saves"), "slots").Single(s => s["slot"]!.ToString() == "stump-species-v2");
        h.Check((int)v2Slot["schemaVersion"]! == 2 && (bool)v2Slot["canLoad"]! && (int)v2Slot["ecologicalYear"]! == 1,
            "loadable year-1 Save v2 slot");
        fence = await AdvanceAway(h, fence);
        fence = Fence((await h.Call("multi/load", new { fence, slot = "stump-species-v2" }))["view"]!);
        var reloadedV2 = await h.Call(Snapshot);
        h.Check((int)reloadedV2["stand"]!["year"]! == 1, "v2 reload restores year 1");
        CheckStumps(h, reloadedV2, chosen, speciesMap, "after Save v2 reload");
        h.Check(JsonNode.DeepEquals(reloadedV2["stumps"], saved["stumps"]), "v2 reload stumps identical");

        Console.WriteLine($"PASS felled Sitka spruce, Sessile oak and European beech stump species across Save v3 and v2 ({h.Checks - before} checks)");
    }

    // Change the live forest after saving, so a reload has something to undo.
    private static async Task<JsonNode> AdvanceAway(Harness h, JsonNode fence)
    {
        var view = (await h.Call("multi/year/advance", new { fence, consentToCancelWork = false }))["view"]!;
        h.Check((int)(await h.Call(Snapshot))["stand"]!["year"]! == 2, "forest moved on before reload");
        return Fence(view);
    }

    private static void CheckStumps(Harness h, JsonNode rack, Dictionary<string, JsonNode> chosen, JsonNode speciesMap, string when)
    {
        var stumps = Items(rack, "stumps");
        h.Check(stumps.Length == chosen.Count, $"three stumps {when}");
        h.Check(stumps.All(s => s.AsObject().Select(p => p.Key).SequenceEqual(StumpKeys)), $"stump keys in order {when}");
        // Every stump agrees with Core's species map; a missing entry is Sitka spruce, as for standing trees.
        h.Check(stumps.All(s => s["speciesId"]!.GetValue<string>() ==
            (speciesMap[Id(s)]?.GetValue<string>() ?? "sitka-spruce")), $"stump species match Core {when}");
        foreach (var (species, tree) in chosen)
        {
            var stump = stumps.Single(s => Id(s) == Id(tree));
            h.Check(stump["speciesId"]!.GetValue<string>() == species, $"{species} stump speciesId {when}");
            h.Check(stump["areaId"]!.ToString() == tree["areaId"]!.ToString() && (int)stump["rackIndex"]! == 1 &&
                !(bool)stump["inBuffer"]! && (int)stump["yM"]! == 0 && (int)stump["fellYear"]! == 0 &&
                new[] { "xM", "zM", "dbhCm" }.All(key => JsonNode.DeepEquals(stump[key], tree[key])),
                $"{species} stump base fields unchanged {when}");
        }
    }
}
