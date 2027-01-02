using System.Collections;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Http;
using SitkaP1.Core;
using SitkaP1.Core.Phase1;
using SitkaP1.Ui;

sealed class Clock : TimeProvider
{
    private long seconds;
    public override long TimestampFrequency => 1;
    public int SecondsPerRead { get; set; }
    public override long GetTimestamp()
    {
        seconds += SecondsPerRead;
        return seconds;
    }
    public override DateTimeOffset GetUtcNow() => DateTimeOffset.UnixEpoch.AddSeconds(seconds);
    public void Advance(int delta) => seconds += delta;
}

// Pause the first read after admission, without relying on timings or worker scheduling.
sealed class PausedBody(object value) : MemoryStream(JsonSerializer.SerializeToUtf8Bytes(value))
{
    public readonly TaskCompletionSource Reading = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public readonly TaskCompletionSource Resume = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public override async ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken token = default)
    {
        Reading.TrySetResult();
        await Resume.Task.WaitAsync(token);
        return await base.ReadAsync(buffer, token);
    }
}

sealed class Harness : IDisposable
{
    private readonly DirectoryInfo scratch = Directory.CreateTempSubdirectory("bridge-tests-");
    private readonly TcpListener listener = new(IPAddress.Loopback, 0);
    private readonly PlayerApi api;
    private readonly Phase1SaveSlots slots;
    private readonly string token = new('a', 64);
    private readonly string host;
    public readonly Clock Clock = new();
    public int Checks { get; private set; }
    public string SlotDirectory => slots.Directory;

    public Harness(DirectoryInfo? saveRoot = null)
    {
        // Use the real UI bootstrap. Only the UI assembly can name Core's internal session types.
        var open = typeof(UiProcess).GetMethod("OpenMultiExperiment", BindingFlags.Static | BindingFlags.NonPublic)!;
        var pair = (ITuple)open.Invoke(null, ["ma-1-mixed"])!;
        var player = PlayerWorkPlanAdapter.Open(Path.GetFullPath("fixtures/derived"));
        slots = Phase1SaveSlots.OpenOrCreate(Path.Combine((saveRoot ?? scratch).FullName, "slots"));
        api = (PlayerApi)Activator.CreateInstance(typeof(PlayerApi), BindingFlags.Instance | BindingFlags.NonPublic,
            null, [player, pair[0], pair[1], slots, token, null], null)!;
        typeof(PlayerApi).GetProperty("BridgeClock", BindingFlags.Instance | BindingFlags.NonPublic)!.SetValue(api, Clock);
        listener.Start();
        int port = ((IPEndPoint)listener.LocalEndpoint).Port;
        host = $"127.0.0.1:{port}";
        api.AdmitRequestsFor(port);
    }

    public IEnumerable<string> Posts()
    {
        var routes = (IDictionary)typeof(PlayerApi).GetField("routes", BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(api)!;
        foreach (DictionaryEntry entry in routes)
        {
            var route = entry.Value!;
            if ((string?)route.GetType().GetProperty("Method")!.GetValue(route) == "POST" ||
                route.GetType().GetProperty("PostHandle")!.GetValue(route) is not null)
                yield return ((string)entry.Key)["api/".Length..];
        }
    }

    private const BindingFlags Hidden = BindingFlags.Instance | BindingFlags.NonPublic;

    private object LiveSession()
    {
        var host = typeof(PlayerApi).GetField("multiHost", Hidden)!.GetValue(api)!;
        var current = host.GetType().GetProperty("Current", Hidden)!.GetValue(host)!;
        return current.GetType().GetProperty("Session")!.GetValue(current)!;
    }

    // The engine's own committed state, read past every bridge and page DTO, so a test compares the wire with the source.
    // Light is the canopy report of the current trees. Recruits include dead and promoted plants.
    public JsonNode EngineRegeneration()
    {
        var session = LiveSession();
        var root = session.GetType().GetField("root", Hidden)!.GetValue(session)!;
        object? Of(object? owner, string name) => owner?.GetType().GetProperty(name)!.GetValue(owner);
        var canopy = session.GetType().GetMethod("ReadCanopyLight", Hidden | BindingFlags.Public, [typeof(double)])!.Invoke(session, [2.5]);
        return JsonSerializer.SerializeToNode(new
        {
            canopy = Of(canopy, "Areas"), sitka = Of(Of(root, "Stage5"), "Areas"), broadleaf = Of(Of(root, "Phase2"), "Areas"),
            planted = Of(Of(root, "Phase2"), "Juveniles"),
            pine = Of(Of(root, "ScotsPine"), "Recruits"), birchAlder = Of(Of(root, "BirchAlder"), "Recruits"),
        }, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase })!;
    }

    // Put a copy of a planted juvenile into the engine under another species. No command can plant Sitka spruce or a species
    // the bridge has never heard of, and the snapshot must still not drop one.
    public void CopyPlantedAs(string juvenileId, string newId, string speciesId) => EditRoot("Phase2", phase2 =>
    {
        var juveniles = Listed(phase2, "Juveniles");
        var original = juveniles.Single(j => (string)Property(j, "JuvenileId") == juvenileId);
        return With(phase2, ("Juveniles", ArrayOf([.. juveniles, With(original, ("JuvenileId", newId), ("SpeciesId", speciesId))])));
    });

    // Give one ground cell different bramble and bracken. The engine's own rules move the two covers together, so only this
    // shows whether the snapshot mixes them up.
    public void SetCover(int rack, int cell, float bramble, float bracken) => EditRoot("Stage5", stage5 =>
    {
        var areas = Listed(stage5, "Areas");
        var cells = Listed(areas[rack], "Cells");
        cells[cell] = With(cells[cell], ("Bramble", bramble), ("Bracken", bracken));
        areas[rack] = With(areas[rack], ("Cells", ArrayOf(cells)));
        return With(stage5, ("Areas", ArrayOf(areas)));
    });

    private void EditRoot(string part, Func<object, object> edit)
    {
        var session = LiveSession();
        var field = session.GetType().GetField("root", Hidden)!;
        var root = field.GetValue(session)!;
        field.SetValue(session, With(root, (part, edit(Property(root, part)))));
    }

    private static object Property(object owner, string name) => owner.GetType().GetProperty(name)!.GetValue(owner)!;

    private static List<object> Listed(object owner, string name) => ((IEnumerable)Property(owner, name)).Cast<object>().ToList();

    // The engine's lists are typed, so an object[] would not fit.
    private static Array ArrayOf(List<object> items)
    {
        var array = Array.CreateInstance(items[0].GetType(), items.Count);
        for (int i = 0; i < items.Count; i++) array.SetValue(items[i], i);
        return array;
    }

    // What "record with { ... }" does, for records this assembly cannot name.
    private static object With(object record, params (string Name, object Value)[] changes)
    {
        var copy = record.GetType().GetMethod("<Clone>$")!.Invoke(record, null)!;
        foreach (var (name, value) in changes) copy.GetType().GetProperty(name)!.SetValue(copy, value);
        return copy;
    }

    // The Save route always writes Save v3 for this built-in stand. Write the live session as frozen Save v2 directly into
    // a slot, exactly as an older build left it, so the ordinary Load route can restore it.
    public void WriteSaveV2(string slot, string label)
    {
        const BindingFlags hidden = BindingFlags.Instance | BindingFlags.NonPublic;
        var host = typeof(PlayerApi).GetField("multiHost", hidden)!.GetValue(api)!;
        var current = host.GetType().GetProperty("Current", hidden)!.GetValue(host)!;
        var session = current.GetType().GetProperty("Session")!.GetValue(current)!;
        var view = session.GetType().GetMethod("ReadView", hidden)!.Invoke(session, null);
        var fence = typeof(PlayerApi).GetMethod("FenceOf", BindingFlags.Static | BindingFlags.NonPublic)!.Invoke(null, [view]);
        var envelope = (Phase1SaveEnvelope)session.GetType().GetMethod("CaptureSave", hidden)!.Invoke(session, [fence, label, 1L])!;
        slots.Save(slot, Phase1SaveCodec.Encode(envelope), replaceExisting: false);
    }

    // Review N9 / R4-1 fault injection: the Extend Treatment rollback exactly as Accept runs it when a later step is refused.
    // Accept first reads what each returnable rack tree remembers; the rack tree is then added as Accept's first Fell step
    // (through the Scenario 2 choke point, with the attempted destination if given), and that step is undone with the real
    // UndoSteps and the remembered-before snapshot. No route can force this refusal.
    public void ExtendRollbackOfFell(string areaId, string treeId, string reason, string? attemptedDisposition = null)
    {
        const BindingFlags hidden = BindingFlags.Instance | BindingFlags.NonPublic;
        const BindingFlags hiddenStatic = BindingFlags.Static | BindingFlags.NonPublic;
        var host = typeof(PlayerApi).GetField("multiHost", hidden)!.GetValue(api)!;
        var current = host.GetType().GetProperty("Current", hidden)!.GetValue(host)!;
        var session = current.GetType().GetProperty("Session")!.GetValue(current)!;
        var rememberedBefore = session.GetType().GetMethod("RememberedReturnableChoices", hidden)!.Invoke(session, null);
        var view = session.GetType().GetMethod("ReadView", hidden)!.Invoke(session, null);
        var fence = typeof(PlayerApi).GetMethod("FenceOf", hiddenStatic)!.Invoke(null, [view]);
        var addFell = session.GetType().GetMethod("AddFellOrder", hidden)!;
        object? attempted = attemptedDisposition is null ? null
            : Enum.Parse(Nullable.GetUnderlyingType(addFell.GetParameters()[4].ParameterType)!, attemptedDisposition);
        addFell.Invoke(session, [fence, areaId, treeId, reason, attempted]);
        var stepType = typeof(PlayerApi).GetNestedType("ExtendStep", BindingFlags.NonPublic)!;
        var kind = Enum.Parse(typeof(PlayerApi).GetNestedType("ExtendStepKind", BindingFlags.NonPublic)!, "Fell");
        var done = (IList)Activator.CreateInstance(typeof(List<>).MakeGenericType(stepType))!;
        done.Add(Activator.CreateInstance(stepType, [kind, areaId, treeId, reason]));
        typeof(PlayerApi).GetMethod("UndoSteps", hiddenStatic)!.Invoke(null, [session, done, rememberedBefore]);
    }

    public void Check(bool condition, string label)
    {
        if (!condition) throw new Exception(label);
        Checks++;
    }

    public async Task<JsonNode> Call(string path, object? body = null, int status = 200, bool origin = true)
    {
        var context = new DefaultHttpContext();
        var request = context.Request;
        request.Host = new HostString(host);
        var parts = path.Split('?', 2);
        request.Path = "/s/" + token + "/api/" + parts[0];
        if (parts.Length == 2) request.QueryString = new QueryString("?" + parts[1]);
        request.Method = body is null ? "GET" : "POST";
        if (origin) request.Headers.Origin = "http://" + host;
        if (body is not null)
        {
            request.ContentType = "application/json";
            request.Body = body as Stream ?? new MemoryStream(body is string raw
                ? Encoding.UTF8.GetBytes(raw) : JsonSerializer.SerializeToUtf8Bytes(body));
            request.ContentLength = request.Body.Length;
        }
        using var output = new MemoryStream();
        context.Response.Body = output;
        await api.HandleAsync(context);
        var result = JsonNode.Parse(output.ToArray())!;
        Check(context.Response.StatusCode == status,
            $"{path} expected {status}, got {context.Response.StatusCode} {result["error"] ?? result["refusal"]}");
        return result;
    }

    public void Dispose()
    {
        listener.Stop();
        scratch.Delete(true);
    }
}
