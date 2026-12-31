using System.Collections;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Http;
using SitkaP1.Ui;

internal static class RackMapHudTests
{
    private const string Summary = "unity-bridge/rack-map-summary";
    private const BindingFlags Hidden = BindingFlags.Instance | BindingFlags.NonPublic;
    private const BindingFlags HiddenStatic = BindingFlags.Static | BindingFlags.NonPublic;

    private static JsonNode Fence(JsonNode view) => JsonSerializer.SerializeToNode(new
    {
        sessionId = view["sessionId"], source = view["source"], planStateRevision = view["planStateRevision"],
    })!;

    public static async Task Run(Harness h)
    {
        await CheckOldReply(h);
        var view = (await h.Call("multi/view"))["view"]!;
        async Task Command(string path, object body) => view = (await h.Call("multi/" + path, body))["view"]!;
        async Task ApproveAndExecute()
        {
            await Command("plan/approve", new { fence = Fence(view) });
            await Command("plan/execute", new { fence = Fence(view), planId = view["approved"]!["planId"],
                executionKey = view["approved"]!["executionKey"] });
        }
        Task Start(bool decay, bool money) => Command("woodland/new", new
        {
            fence = Fence(view), choice = "custom", economyEnabled = money, standingDeadwood = decay,
            confirmDiscardUnsaved = true,
            recipe = new { widthM = 45, lengthM = 30, laneCount = 3, startAgeYears = 25, stemsPerHa = 2100,
                seed = 20261130, speciesMix = "PureSitka", oakPercent = 0, beechPercent = 0 },
        });

        await Start(decay: false, money: false);
        await Command("year/advance", new { fence = Fence(view), consentToCancelWork = false });
        var untracked = await CheckAgainstStandMap(h, decay: false, money: false);
        h.Check(untracked["racks"]!.AsArray().Select(r => (int)r!["deadwoodLogCount"]!).Distinct().Count() > 1,
            "untracked racks have different log counts after a death");

        // A log left by the contractor counts even before the first natural death.
        await Start(decay: false, money: true);
        var treeId = view["areas"]![0]!["trees"]![0]!["treeId"];
        await Command("pending/add", new { fence = Fence(view), areaId = "MA-A", treeId, reason = "Thinning" });
        await Command("economy/disposition", new { fence = Fence(view), areaId = "MA-A", treeId, disposition = "LeaveAsDeadwood" });
        await ApproveAndExecute();
        var retained = await CheckAgainstStandMap(h, decay: false, money: true);
        int logs = (int)retained["racks"]![0]!["deadwoodLogCount"]!;
        var canopy = (await h.Call("multi/view"))["stage4"]!["areas"]![0]!["canopy"]!;
        h.Check(logs == 1 && logs != (int)canopy["cumulativeNaturalDeaths"]! && logs != (int)canopy["annualNaturalDeaths"]!,
            "MA-A has one retained log distinct from both natural death counts");

        await Start(decay: true, money: false);
        await Command("year/skip", new { fence = Fence(view), targetYear = 12, cycles = 3 });
        await CheckAgainstStandMap(h, decay: true, money: false);

        await Start(decay: true, money: true);
        var opening = await CheckAgainstStandMap(h, decay: true, money: true);
        h.Check(opening["racks"]!.AsArray().All(r => (int)r!["deadwoodLogCount"]! == 0 &&
            (double)r["deadwoodVolumeM3"]! == 0), "known empty racks have real zero counts and volumes");

        // Two separate cells so one costs cash and the other uses Landowner Hours.
        foreach (int column in new[] { 0, 1 })
            await Command("clear/add", new { fence = Fence(view), areaId = "MA-A", column, row = 0 });
        await Command("economy/executor", new { fence = Fence(view), kind = "ClearUndergrowth", areaId = "MA-A",
            targetKey = "0,0", executor = "Landowner" });
        await ApproveAndExecute();
        var spent = await CheckAgainstStandMap(h, decay: true, money: true);
        foreach (string field in new[] { "cashBalanceCents", "remainingLandownerMinutes" })
            h.Check((long)spent["economy"]![field]! < (long)opening["economy"]![field]!, field + " actually decreased");
        await CheckReadOnly(h);

        // These real advances leave standing, fallen and fully decayed stems together.
        for (int targetYear = 12; targetYear <= 60; targetYear += 12)
            await Command("year/skip", new { fence = Fence(view), targetYear, cycles = 3 });
        var aged = await CheckAgainstStandMap(h, decay: true, money: true);
        var woodland = (await h.Call("multi/view"))["stage4"]!["deadwoodLifecycle"]!["woodland"]!;
        h.Check((int)woodland["standingCount"]! > 0 && (int)woodland["decayedTotalCount"]! > 0 &&
            aged["racks"]!.AsArray().Select(r => (int)r!["deadwoodLogCount"]!).Distinct().Count() == 3,
            "standing and fully decayed stems alongside three different log counts");
        CheckDetachedReadouts(h, aged);
        Console.WriteLine($"PASS rack map HUD, old JSON, Stand Map parity, decay, Money and lease ({h.Checks} checks)");
    }

    private static async Task<JsonNode> CheckAgainstStandMap(Harness h, bool decay, bool money)
    {
        var page = await h.Call("multi/view");
        var map = await h.Call(Summary);
        var hud = map["hud"]!;
        var stage = page["stage4"]!;
        var lifecycle = stage["deadwoodLifecycle"];
        h.Check(JsonNode.DeepEquals(map["fence"], Fence(page["view"]!)) && map.AsObject().Last().Key == "hud",
            "HUD last on the Stand Map fence");
        h.Check((lifecycle is not null) == decay && (bool)page["economyEnabled"]! == money, "requested models active");
        h.Check(hud["racks"]!.AsArray().Count == 3 && map["racks"]!.AsArray().Count == 3, "all three racks");
        for (int i = 0; i < 3; i++)
        {
            var rack = hud["racks"]![i]!;
            var area = stage["areas"]![i]!;
            string id = (string)area["areaId"]!;
            var canopy = area["canopy"]!;
            h.Check((int)rack["index"]! == i && (string)rack["areaId"]! == id &&
                (string)map["racks"]![i]!["areaId"]! == id, $"rack identity {i}");
            if (!decay)
            {
                h.Check((int)rack["deadwoodLogCount"]! == (int)canopy["fallenDeadwoodCount"]! &&
                    rack["deadwoodVolumeM3"] is null && rack["areaM2"] is null, id + " untracked log count only");
                continue;
            }

            var summary = lifecycle!["areas"]!.AsArray().Single(a => (string)a!["areaId"]! == id)!["summary"]!;
            int logs = canopy["fallenDeadwood"]!.AsArray().Count(d => (string?)d!["life"]?["posture"] == "Fallen" &&
                (string?)d["life"]!["stage"] != "CompleteBreakdown");
            h.Check((int)rack["deadwoodLogCount"]! == logs && logs == (int)summary["fallenCount"]!,
                id + " only active fallen logs");
            h.Check((double)rack["deadwoodVolumeM3"]! == (double)summary["totalVolumeM3"]! &&
                (double)rack["areaM2"]! == (double)canopy["polygonAreaM2"]!, id + " total remaining volume and polygon area");
        }
        if (!money)
            h.Check(hud["economy"] is null, "Money off has no balances");
        else
            foreach (string field in new[] { "cashBalanceCents", "cashBalanceDisplay", "remainingLandownerMinutes", "remainingLandownerHoursDisplay" })
                h.Check(page["economy"]![field] is not null && JsonNode.DeepEquals(hud["economy"]![field], page["economy"]![field]),
                    "Stand Map parity for " + field);
        return hud;
    }

    private static async Task CheckReadOnly(Harness h)
    {
        var before = await h.Call("multi/view");
        var leaseId = (await h.Call("unity-bridge/lock", new { }))["leaseId"];
        h.Clock.Advance(13);
        h.Clock.SecondsPerRead = 60; // Even one lease poll would expire it.
        var first = await h.Call(Summary);
        var second = await h.Call(Summary);
        h.Clock.SecondsPerRead = 0;
        var status = await h.Call("unity-bridge/status");
        h.Check((int)status["contract"]! == 2 && (int)status["remainingSeconds"]! == 47, "lease neither polled nor renewed");
        h.Check(JsonNode.DeepEquals(first, second) && JsonNode.DeepEquals(first["fence"], Fence(before["view"]!)) &&
            JsonNode.DeepEquals(before, await h.Call("multi/view")), "same session, source, plan revision, fence and Stand Map");
        await h.Call("unity-bridge/unlock", new { leaseId });
    }

    // Harness.Call parses the bytes. Keep the actual response text for the compatibility check.
    private static async Task CheckOldReply(Harness h)
    {
        object Field(string name) => typeof(Harness).GetField(name, Hidden)!.GetValue(h)!;
        var context = new DefaultHttpContext();
        context.Request.Method = "GET";
        context.Request.Host = new HostString((string)Field("host"));
        context.Request.Path = "/s/" + Field("token") + "/api/" + Summary;
        using var output = new MemoryStream();
        context.Response.Body = output;
        await ((PlayerApi)Field("api")).HandleAsync(context);
        string raw = Encoding.UTF8.GetString(output.ToArray());
        using var document = JsonDocument.Parse(raw);
        var root = document.RootElement;
        string suffix = ",\"hud\":" + root.GetProperty("hud").GetRawText() + "}";
        h.Check(raw.EndsWith(suffix, StringComparison.Ordinal), "hud is the final JSON member");

        // Exact MA-1-MIXED reply at 8b75fac7. Only the random session ID differs across server starts.
        string session = root.GetProperty("fence").GetProperty("sessionId").GetString()!;
        string original = (raw[..^suffix.Length] + "}").Replace(session, "SESSION", StringComparison.Ordinal);
        h.Check(Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(original))) ==
            "8B37B20DAEAEBA61B87F2DB5299597AEE60A6D211981D859F71F69A18FE0FA68", "exact pre-HUD JSON and field order");
    }

    // Core normally returns areas in order and matching revisions. Exercise mismatches on a detached snapshot only.
    private static void CheckDetachedReadouts(Harness h, JsonNode expected)
    {
        object Get(object obj, string name) => obj.GetType().GetProperty(name)!.GetValue(obj)!;
        var session = typeof(Harness).GetMethod("LiveSession", Hidden)!.Invoke(h, null)!;
        var snapshot = session.GetType().GetMethod("ReadCompositeUiSnapshot", Hidden)!.Invoke(session, null)!;
        var lifecycle = Get(Get(snapshot, "Readout"), "DeadwoodLifecycle");
        var areas = ((IEnumerable)Get(lifecycle, "Areas")).Cast<object>().ToArray();
        var swapped = Array.CreateInstance(areas[0].GetType(), 2);
        swapped.SetValue(areas[2], 0);
        swapped.SetValue(areas[0], 1);
        lifecycle.GetType().GetProperty("Areas")!.SetValue(lifecycle, swapped);
        var map = typeof(PlayerApi).GetMethod("RackMapSummary", HiddenStatic)!.Invoke(null, [snapshot]);
        var racks = JsonSerializer.SerializeToNode(map, new JsonSerializerOptions(JsonSerializerDefaults.Web))!["hud"]!["racks"]!;
        h.Check(JsonNode.DeepEquals(racks[0], expected["racks"]![0]) && JsonNode.DeepEquals(racks[2], expected["racks"]![2]),
            "lifecycle summaries matched by area ID");
        h.Check(racks[1]!["deadwoodLogCount"] is null && racks[1]!["deadwoodVolumeM3"] is null &&
            racks[1]!["areaM2"] is null, "missing tracked summary stays unknown");

        var view = Get(snapshot, "View");
        var read = typeof(PlayerApi).GetMethod("TryReadHudEconomy", HiddenStatic)!;
        h.Check(read.Invoke(null, [session, view]) is not null, "matching economy view available");
        view.GetType().GetProperty("PlanStateRevision")!.SetValue(view, -1);
        h.Check(read.Invoke(null, [session, view]) is null, "stale economy revision omitted");
    }
}
