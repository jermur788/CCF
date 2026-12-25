using System.Text.Json;
using System.Text.Json.Nodes;

// Both bridge read routes must carry Core's elevation contract (specs/multi-2d-terrain-ecology-v1/spec.md, section 7) in their
// shared "stand" object. Core.Tests TE-09 pins the block itself; this pins that a 3D client really receives it.

string[] routes = ["unity-bridge/rack-snapshot?rack=0", "unity-bridge/rack-map-summary"];
int passed = 0, failed = 0;

await Run("EG-01 flat woodland: both read routes send exactly the flat shortcut, last in stand", async h =>
{
    var view = await NewWoodland(h, "Flat");
    h.Check(view["terrain"] is null, "the page has no terrain either");
    foreach (string route in routes)
    {
        string got = await LastStandMember(h, route);
        h.Check(got == """{"contract":"ccf-elevation-grid","version":1,"isFlat":true}""", route + ": " + got);
    }
});

await Run("EG-02 hilly woodland: both read routes send the same grid, equal to the heights the 2D map draws", async h =>
{
    var view = await NewWoodland(h, "RollingHills");
    int[] map = view["terrain"]!["elevationsMm"]!.AsArray().Select(mm => (int)mm!).ToArray();
    h.Check(map.Length == 25 * 33 && map.Distinct().Count() > 100, "the map really is hilly");
    foreach (string route in routes)
    {
        var grid = JsonNode.Parse(await LastStandMember(h, route))!;
        h.Check((string)grid["contract"]! == "ccf-elevation-grid", route + ": contract");
        h.Check((int)grid["version"]! == 1, route + ": version");
        h.Check(!(bool)grid["isFlat"]!, route + ": a hilly woodland is not flat");
        h.Check((int)grid["cols"]! == 25 && (int)grid["rows"]! == 33 && (double)grid["cellSizeM"]! == 2.5 &&
            (double)grid["originXM"]! == 0 && (double)grid["originZM"]! == 0, route + ": 60 x 80 m on 2.5 m cells");
        int[] sent = grid["heightsM"]!.AsArray().Select(m => (int)Math.Round((double)m! * 1000)).ToArray();
        h.Check(sent.SequenceEqual(map), route + ": heights differ from the 2D map");
    }
});

Console.WriteLine($"ELEVATION-ROUTES-SUMMARY checks={passed + failed} passed={passed} failed={failed}");
return failed == 0 ? 0 : 1;

async Task Run(string name, Func<Harness, Task> test)
{
    try
    {
        using var h = new Harness();
        await test(h);
        passed++;
        Console.WriteLine("PASS " + name);
    }
    catch (Exception e)
    {
        failed++;
        Console.WriteLine("FAIL " + name + " - " + e.Message);
    }
}

// Starts a new 60 x 80 m woodland through the page's own route and returns the page's view of it.
static async Task<JsonNode> NewWoodland(Harness h, string terrain)
{
    var view = (await h.Call("multi/view"))["view"]!;
    var fence = JsonSerializer.SerializeToNode(new
    {
        sessionId = view["sessionId"], source = view["source"], planStateRevision = view["planStateRevision"],
    });
    await h.Call("multi/woodland/new", new
    {
        fence, choice = "demo1", economyEnabled = false, confirmDiscardUnsaved = true,
        demo1 = new { widthM = 60, lengthM = 80, rackCount = 3, oakPercent = 10, beechPercent = 10, matureEdge = false, seed = 20261, terrain },
    });
    return (await h.Call("multi/view"))["view"]!;
}

static async Task<string> LastStandMember(Harness h, string route)
{
    var last = (await h.Call(route))["stand"]!.AsObject().Last();
    h.Check(last.Key == "elevationGrid", route + ": the last member of stand is " + last.Key + ", not elevationGrid");
    return last.Value!.ToJsonString();
}
