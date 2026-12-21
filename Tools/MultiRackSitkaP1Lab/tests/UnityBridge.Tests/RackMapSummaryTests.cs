using System.Collections;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Text.Json.Nodes;
using SitkaP1.Core;
using SitkaP1.Ui;

internal static class RackMapSummaryTests
{
    private const string Summary = "unity-bridge/rack-map-summary";
    private const string Snapshot = "unity-bridge/rack-snapshot?rack=";

    private static JsonNode[] Items(JsonNode node, string key) => node[key]!.AsArray().OfType<JsonNode>().ToArray();
    private static string Id(JsonNode tree) => (string)tree["treeId"]!;

    internal static async Task Run(Harness h)
    {
        await h.Call(Summary, new { }, 405);
        await h.Call(Summary + "?rack=0", status: 400);
        var map = await h.Call(Summary, origin: false);
        await CheckRacks(h, map, 2);
        var first = Items(map["racks"]![0]!, "trees");
        var second = Items(map["racks"]![1]!, "trees");
        h.Check(second.Any(t => (string)t["speciesId"]! != "sitka-spruce") &&
            first.Any(t => t["sitkaVisualForm"] is not null), "mixed stand and Sitka forms");

        var leaseId = (await h.Call("unity-bridge/lock", new { }))["leaseId"];
        var reply = await h.Call("unity-bridge/proposals", new
        {
            leaseId, fence = map["fence"], proposals = new[]
            {
                new { treeId = Id(first[0]), mark = "CropTree" },
                new { treeId = Id(first[1]), mark = "PendingFell" },
                new { treeId = Id(second[0]), mark = "HabitatTree" },
            },
        });
        h.Check((int)reply["accepted"]! == 3, "marks across two racks");
        var walk = await h.Call("unity-bridge/walk");
        h.Clock.Advance(10);
        h.Clock.SecondsPerRead = 60; // Polling the lease as a side effect would expire it.
        var marked = await h.Call(Summary);
        h.Clock.SecondsPerRead = 0;
        h.Check(JsonNode.DeepEquals(marked, await h.Call(Summary)) &&
            JsonNode.DeepEquals(marked["fence"], reply["fence"]) &&
            JsonNode.DeepEquals(walk, await h.Call("unity-bridge/walk")) &&
            (int)(await h.Call("unity-bridge/status"))["remainingSeconds"]! == 50, "map leaves session, walk and lease alone");
        await CheckRacks(h, marked, 2);
        h.Check((int)marked["racks"]![0]!["pendingFellCount"]! == 1 &&
            (int)marked["racks"]![0]!["cropTreeCount"]! == 1 &&
            (int)marked["racks"]![1]!["habitatTreeCount"]! == 1, "current marks belong to their racks");
        await h.Call("unity-bridge/unlock", new { leaseId });
        h.Check(JsonNode.DeepEquals(marked, await h.Call(Summary)), "marks survive the walk");
        await h.Call("multi/plan/approve", new { fence = marked["fence"] });
        map = await h.Call(Summary);
        h.Check((bool)map["workPlanApproved"]! && (int)map["racks"]![0]!["pendingFellCount"]! == 0 &&
            (int)map["racks"]![0]!["approvedFellCount"]! == 1, "approved Fell no longer counted as draft");
        await CheckRacks(h, map, 2);

        for (int count = 3; count <= 8; count++)
        {
            await h.Call("multi/woodland/new", new
            {
                fence = map["fence"], choice = "custom", economyEnabled = false, confirmDiscardUnsaved = true,
                recipe = new { widthM = count * 15, lengthM = 30, laneCount = count, startAgeYears = 25,
                    stemsPerHa = 500, seed = 41, speciesMix = "PureSitka", oakPercent = 0, beechPercent = 0 },
            });
            map = await h.Call(Summary);
            await CheckRacks(h, map, count);
        }
        var nearby = Items(await h.Call(Snapshot + "0&bufferM=40"), "trees").Select(Id).ToHashSet();
        h.Check(Items(map["racks"]![7]!, "trees").Any(t => !nearby.Contains(Id(t))), "beyond maximum buffer");
        foreach (int count in new[] { 1, 10, 12 }) CheckDetachedMap(h, count);
        Console.WriteLine($"PASS rack map summary, live 2–8 racks and detached 1/10/12 ({h.Checks} checks)");
    }

    private static async Task CheckRacks(Harness h, JsonNode map, int count)
    {
        var racks = Items(map, "racks");
        var seen = new HashSet<string>();
        h.Check(racks.Length == count && (int)map["stand"]!["rackCount"]! == count, "whole stand rack count");
        string[] fields = ["treeId", "xM", "zM", "speciesId", "isLiving", "sitkaVisualForm"];
        string[] flags = ["cropTree", "habitatTree", "pendingFell", "approvedFell"];
        for (int i = 0; i < count; i++)
        {
            var rack = racks[i];
            var snapshot = await h.Call(Snapshot + i + "&bufferM=0");
            h.Check(new[] { "stand", "fence", "workPlanApproved" }.All(k => JsonNode.DeepEquals(snapshot[k], map[k])) &&
                new[] { "index", "areaId", "bounds", "polygon" }.All(k => JsonNode.DeepEquals(snapshot["rack"]![k], rack[k])),
                $"stand and geometry for rack {i}");
            var expected = Items(snapshot, "trees").Where(t => !(bool)t["inBuffer"]!).ToDictionary(Id);
            var trees = Items(rack, "trees");
            h.Check(trees.Length == expected.Count && trees.All(t => seen.Add(Id(t)) &&
                fields.All(k => JsonNode.DeepEquals(expected[Id(t)][k], t[k])) &&
                flags.All(k => ((bool?)t[k] ?? false) == (bool)expected[Id(t)][k]!) &&
                t.AsObject().All(p => fields.Contains(p.Key) || flags.Contains(p.Key))), $"compact unique trees for rack {i}");
            h.Check(flags.All(k => (int)rack[k + "Count"]! == expected.Values.Count(t => (bool)t[k]!)), $"counts for rack {i}");
        }
    }

    // Core's builders allow 2–8 racks. Exercise the same projection outside that range with a detached
    // snapshot, without weakening Core validation or installing synthetic data in the live test session.
    private static void CheckDetachedMap(Harness h, int count)
    {
        const BindingFlags hidden = BindingFlags.Static | BindingFlags.NonPublic;
        var open = typeof(UiProcess).GetMethod("OpenMultiExperiment", hidden)!;
        var adapter = ((ITuple)open.Invoke(null, ["ma-1"])!)[0]!;
        var snapshot = adapter.GetType().GetMethod("ReadCompositeUiSnapshot", BindingFlags.Instance | BindingFlags.NonPublic)!
            .Invoke(adapter, null)!;
        foreach (string part in new[] { "View", "Readout" })
        {
            var parent = snapshot.GetType().GetProperty(part)!.GetValue(snapshot)!;
            var property = parent.GetType().GetProperty("Areas")!;
            var template = ((IEnumerable)property.GetValue(parent)!).Cast<object>().First();
            var type = template.GetType();
            var areas = Array.CreateInstance(type, count);
            for (int i = 0; i < count; i++)
            {
                var area = type.GetMethod("<Clone>$")!.Invoke(template, null)!;
                type.GetProperty("AreaId")!.SetValue(area, $"MA-R{i}");
                if (part == "View")
                {
                    var trees = (IReadOnlyList<AnnualTree>)type.GetProperty("Trees")!.GetValue(template)!;
                    AnnualTree[] stems = i == 1 ? [] : [trees[i] with { TreeId = $"MA-R{i}-001" }];
                    type.GetProperty("Trees")!.SetValue(area, stems);
                }
                areas.SetValue(area, i);
            }
            property.SetValue(parent, areas);
        }
        var projection = typeof(PlayerApi).GetMethod("RackMapSummary", hidden)!.Invoke(null, [snapshot]);
        var map = JsonSerializer.SerializeToNode(projection, new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
        var racks = Items(map, "racks");
        h.Check(racks.Length == count && (int)map["stand"]!["rackCount"]! == count &&
            Enumerable.Range(0, count).All(i => (int)racks[i]["index"]! == i && (string)racks[i]["areaId"]! == $"MA-R{i}" &&
                Items(racks[i], "trees").Select(Id).SequenceEqual(i == 1 ? [] : new[] { $"MA-R{i}-001" })),
            $"detached {count} racks including empty racks");
    }
}
