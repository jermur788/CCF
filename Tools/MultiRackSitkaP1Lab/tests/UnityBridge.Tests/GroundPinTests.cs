using System.Text.Json;
using System.Text.Json.Nodes;

static class GroundPinTests
{
    public static async Task Run(Harness h)
    {
        const string bridge = "unity-bridge/", walk = bridge + "walk";
        var snapshot = await h.Call(bridge + "rack-snapshot?rack=0");
        var fence = snapshot["fence"]!;
        var before = await h.Call("multi/view");
        var status = await h.Call(bridge + "status");
        h.Check(status.AsObject().Last().Key == "groundPin" && (bool)status["groundPin"]!, "pin capability appended");
        var rackId = "MA-B";
        var pin = new { x = 70.125, z = 10.25, rackId, label = new string('p', 120) };
        object Body(object? groundPin) => new { rackIndex = 0, fence, groundPin };
        foreach (var bad in new object?[]
        {
            null, false, new { }, new { x = 70, rackId }, new { x = 70, z = 10 },
            new { x = "70", z = 10, rackId }, new { x = 70, z = true, rackId },
            new { x = 70, z = 10, rackId = "ma-b" }, new { x = 70, z = 10, rackId = "MA-A" },
            new { x = 40, z = 40, rackId }, // Inside the bounding box but outside the angled polygon.
            new { x = 70, z = 10, rackId, label = "bad\u0085text" },
            new { x = 70, z = 10, rackId, label = new string('a', 121) },
            new { x = 70, z = 10, rackId, label = (string?)null },
            new { x = 70, z = 10, rackId, y = 0 },
        }) await h.Call(walk, Body(bad), 400);
        foreach (var replacement in new[] { "1e999", "70,\"x\":70" })
            await h.Call(walk, JsonSerializer.Serialize(Body(pin)).Replace("70.125", replacement), 400);
        h.Check((string?)(await h.Call(walk))["state"] == "idle" &&
            JsonNode.DeepEquals(before, await h.Call("multi/view")), "invalid pins leave the walk and woodland alone");

        // A live walk in rack 0 may point at rack 1. The pin also travels in the snapshot used by the 3D reader.
        var opened = await h.Call(walk, new { rackIndex = 0, fence, walkKind = "rack", mode = "mark", groundPin = pin });
        var expected = JsonSerializer.SerializeToNode(pin);
        h.Check(JsonNode.DeepEquals(opened["groundPin"], expected) &&
            JsonNode.DeepEquals((await h.Call(walk))["groundPin"], expected), "cross-rack registration and read");
        var lease = await h.Call(bridge + "lock", new { });
        var walking = await h.Call(bridge + "rack-snapshot?rack=0");
        h.Check(JsonNode.DeepEquals(walking["walk"]!["groundPin"], expected), "snapshot keeps the woodland coordinates");
        await h.Call(bridge + "unlock", new { leaseId = lease["leaseId"] });
        var edge = new { x = 38, z = 10, rackId };
        var legacy = await h.Call(walk, Body(edge));
        h.Check(JsonNode.DeepEquals(legacy["groundPin"], JsonSerializer.SerializeToNode(edge)), "shared edge, no label");
        await h.Call(walk + "/cancel", new { walkId = legacy["walkId"] });
        var next = await h.Call(walk, new { rackIndex = 0, fence });
        h.Check(!next.AsObject().ContainsKey("groundPin") && JsonNode.DeepEquals(before, await h.Call("multi/view")),
            "the next registration omits the pin and woodland state is unchanged");
        Console.WriteLine($"PASS ground pin ({h.Checks} checks)");
    }
}
