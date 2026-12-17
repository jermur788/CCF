using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

// One session per opt-in walk. Never carry a fence or a proposal to a new lease.
internal sealed class RackSession : IDisposable
{
    const string UrlFlag = "--ccf-bridge-url";
    const string RackFlag = "--ccf-bridge-rack";
    static readonly string[] Args = Environment.GetCommandLineArgs();
    public static bool Requested { get; } = Array.Exists(Args, arg => arg == UrlFlag || arg.StartsWith(UrlFlag + "=", StringComparison.Ordinal));
    public int Rack { get; private set; }
    public bool ObserveOnly { get; private set; } = WalkTheStand.ObserveOnly;
    public bool Approved { get; private set; }
    public readonly Dictionary<string, string> Pending = new();
    public string Problem { get; private set; }
    public bool Closing { get; private set; }
    public bool Finished { get; private set; }
    public bool Ready { get; private set; }

    HttpClient client;
    string lease;
    int delivered;
    bool invalidLease;
    bool windowClose;
    bool acquiring;
    readonly System.Diagnostics.Stopwatch sinceLock = new();
    readonly System.Diagnostics.Stopwatch closingTime = new();
    const string Registration = "This walk is no longer available. Start it again from Management.";

    public void BeginClose(bool fromWindow = false)
    {
        if (Closing && (!fromWindow || windowClose)) return;
        windowClose = fromWindow;
        Closing = true;
        closingTime.Restart();
        // Let acquisition return its ID so an immediate close can unlock it.
        // A window close can also interrupt a slow menu submission.
        if (!acquiring) client?.CancelPendingRequests();
    }

    JObject fence;
    readonly List<string> refusals = new();
    const string Invalid = "Management returned incomplete woodland data. Please reopen the walk from Management.";

    static void Check(bool valid)
    {
        if (!valid) throw new FormatException();
    }

    bool Configure()
    {
        string page = null;
        int? rack = null;
        foreach (string arg in Args)
        {
            if (arg == UrlFlag || arg == RackFlag) return false;
            if (arg.StartsWith(UrlFlag + "=", StringComparison.Ordinal))
            {
                if (page != null) return false;
                page = arg.Substring(UrlFlag.Length + 1);
            }
            if (arg.StartsWith(RackFlag + "=", StringComparison.Ordinal))
            {
                if (rack.HasValue || !int.TryParse(arg.Substring(RackFlag.Length + 1), System.Globalization.NumberStyles.None, System.Globalization.CultureInfo.InvariantCulture, out int value)) return false;
                rack = value;
            }
        }
        // Validate the literal authority before URI normalisation (no userinfo,
        // alternative numeric IP spellings, query parameters or redirects).
        if (page == null || !rack.HasValue || !Regex.IsMatch(page,
            @"\Ahttp://127\.0\.0\.1:[1-9][0-9]{0,4}/s/[0-9a-f]{64}/api/unity-bridge/\z") ||
            !Uri.TryCreate(page, UriKind.Absolute, out Uri uri)) return false;
        Rack = rack.Value;
        var handler = new HttpClientHandler { AllowAutoRedirect = false, UseProxy = false, UseCookies = false };
        client = new HttpClient(handler) {
            BaseAddress = uri,
            Timeout = TimeSpan.FromSeconds(5), MaxResponseContentBufferSize = 8 * 1024 * 1024
        };
        client.DefaultRequestHeaders.Add("Origin", page.Substring(0, page.IndexOf("/s/", StringComparison.Ordinal)));
        return true;
    }

    async Task<JObject> Request(string route, JObject body = null)
    {
        using var request = new HttpRequestMessage(body == null ? HttpMethod.Get : HttpMethod.Post, route);
        if (body != null)
        {
            request.Content = new ByteArrayContent(Encoding.UTF8.GetBytes(body.ToString(Formatting.None)));
            request.Content.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("application/json");
        }
        // Preserve the rest of the window-close budget for unlock and
        // native Player shutdown, even if Management stops responding.
        using var deadline = new System.Threading.CancellationTokenSource();
        if (windowClose)
        {
            // A slow frame can consume part of the window-close budget before
            // the heartbeat hands off. Still send, leaving time for unlock.
            int remaining = 900 - (int)closingTime.ElapsedMilliseconds;
            deadline.CancelAfter(route == "proposals" ? Math.Clamp(remaining, 50, 500) : 500);
        }
        else if (Closing) deadline.CancelAfter(3000);
        using var response = await client.SendAsync(request, deadline.Token);
        if ((int)response.StatusCode != 200)
        {
            // A rejected renewal is final. A transport exception has no response
            // and is handled separately by RenewUntilClosing.
            if ((int)response.StatusCode == 409 && lease != null &&
                (route == "lock" || route == "unlock" || route == "proposals"))
            {
                invalidLease = true;
                Problem ??= "Management cancelled the walk or the edit lock expired.";
            }
            else if (route != "unlock")
                Problem ??= route == "walk" ? Registration : "Management could not open this walk. Please try again.";
            throw new HttpRequestException();
        }
        return JObject.Parse(await response.Content.ReadAsStringAsync(),
            new JsonLoadSettings { DuplicatePropertyNameHandling = DuplicatePropertyNameHandling.Error });
    }

    JObject LeaseBody() => new JObject { ["leaseId"] = lease };

    async Task<Guid> ReadWalk(string state)
    {
        try
        {
            var walk = await Request("walk");
            if ((string)walk["state"] == state && walk["rackIndex"]?.Type == JTokenType.Integer &&
                (int)walk["rackIndex"] == Rack && Guid.TryParseExact((string)walk["walkId"], "D", out Guid id) &&
                id != Guid.Empty) return id;
            throw new FormatException();
        }
        catch
        {
            Problem = Registration;
            throw;
        }
    }

    async Task RenewUntilClosing()
    {
        while (!Closing)
        {
            while (sinceLock.Elapsed.TotalSeconds < 15 && !Closing) await Task.Delay(50);
            if (Closing) break;
            if (sinceLock.Elapsed.TotalSeconds >= 60)
            {
                invalidLease = true;
                Problem = "The edit lock expired. Reopen this walk from Management.";
                throw new TimeoutException();
            }
            try
            {
                await Lock();
                UnityEngine.Debug.Log("CCF_BRIDGE_RENEWED");
            }
            catch (Exception error) when (Problem == null &&
                (error is TaskCanceledException || error is HttpRequestException))
            {
                // Retry the same lease only. Keep the quit path responsive.
                for (int tick = 0; tick < 20 && !Closing; tick++) await Task.Delay(50);
            }
        }
    }

    async Task Lock()
    {
        var reply = await Request("lock", lease == null ? new JObject() : LeaseBody());
        string id = (string)reply["leaseId"];
        Check(id != null && Regex.IsMatch(id, @"\A[0-9A-Fa-f]{64}\z") && (lease == null || id == lease));
        lease = id;
        sinceLock.Restart();
        Check((int)reply["heartbeatSeconds"] == 15 && (int)reply["expiresInSeconds"] == 60 &&
              reply["expiresAtUtc"]?.Type == JTokenType.Date);
    }

    // Keep the entire wire object, including numeric precision and exact member casing.
    static JObject ReadFence(JObject reply)
    {
        var value = (JObject)reply["fence"];
        var source = (JObject)value["source"];
        Check(value["sessionId"]?.Type == JTokenType.String && value["planStateRevision"]?.Type == JTokenType.Integer);
        foreach (string key in new[] { "domain", "experimentId", "manifestContentHash", "areaIds", "p1AlgorithmVersion", "areaModelVersion" })
            Check(source[key]?.Type == JTokenType.String);
        foreach (string key in new[] { "ecologicalYear", "annualRevision", "workRevision", "rngModelVersion",
                                      "growthModelVersion", "actionEligibleDbhThresholdMm" })
            Check(source[key]?.Type == JTokenType.Integer);
        return (JObject)value.DeepClone();
    }

    async Task Submit()
    {
        // The server caps JSON bodies at 16 KiB. Each reply advances the fence.
        bool firstBatch = true;
        while (Pending.Count > 0)
        {
            // Never drop the first request just because shutdown started on
            // a long frame. The cutoff applies only to additional batches.
            if (!firstBatch && closingTime.Elapsed.TotalSeconds > (windowClose ? .35 : 6))
                throw new TimeoutException();
            firstBatch = false;
            var batch = new JArray();
            var body = LeaseBody();
            body["fence"] = fence;
            body["proposals"] = batch;
            int bytes = Encoding.UTF8.GetByteCount(body.ToString(Formatting.None));
            foreach (var pair in Pending)
            {
                var item = new JObject { ["treeId"] = pair.Key, ["mark"] = pair.Value };
                bytes += Encoding.UTF8.GetByteCount(item.ToString(Formatting.None)) + 1;
                if (bytes > 16384) break;
                batch.Add(item);
            }
            Check(batch.Count > 0);
            var reply = await Request("proposals", body);
            fence = ReadFence(reply);
            var results = (JArray)reply["results"];
            Check(results.Count == batch.Count);
            int rejected = 0;
            for (int i = 0; i < results.Count; i++)
            {
                var result = results[i];
                Check(JToken.DeepEquals(result["treeId"], batch[i]["treeId"]) &&
                      JToken.DeepEquals(result["mark"], batch[i]["mark"]) && result["accepted"]?.Type == JTokenType.Boolean);
                if ((bool)result["accepted"]) continue;
                rejected++;
                string reason = (string)result["reason"];
                Check(!string.IsNullOrWhiteSpace(reason));
                string line = (string)batch[i]["treeId"] + " • " + reason;
                refusals.Add(Regex.Replace(line, "[0-9a-fA-F]{64}", "[private]"));
            }
            Check((int)reply["rejected"] == rejected && (int)reply["accepted"] == batch.Count - rejected);
            delivered += batch.Count - rejected;
            foreach (var item in batch) Pending.Remove((string)item["treeId"]);
            UnityEngine.Debug.Log($"CCF_BRIDGE_RESULTS accepted={batch.Count - rejected} rejected={rejected}");
        }
    }

    public async Task Walk(Func<JObject, IEnumerator<float>> plant, Action<float> progress)
    {
        try
        {
            if (!Configure())
            {
                Problem = "Open this rack from the local Management app with its walk link and rack number.";
                return;
            }
            Guid registration = await ReadWalk("opening");
            if (Closing) return;
            progress(14);
            acquiring = true;
            try { await Lock(); }
            finally { acquiring = false; }
            if (Closing) return;
            progress(20);
            if (await ReadWalk("walking") != registration)
            {
                Problem = Registration;
                return;
            }
            if (Closing) return;
            progress(26);
            var snapshot = await Request($"rack-snapshot?rack={Rack}&bufferM=25");
            if (Closing) return;
            fence = ReadFence(snapshot);
            Check(snapshot["workPlanApproved"]?.Type == JTokenType.Boolean && (int)snapshot["rack"]["index"] == Rack &&
                  (float)snapshot["bufferM"] == 25);
            Approved = (bool)snapshot["workPlanApproved"];
            // Older Management versions omit this optional snapshot field.
            if (snapshot.TryGetValue("observeOnly", out var observe))
            {
                Check(observe.Type == JTokenType.Boolean);
                ObserveOnly |= (bool)observe;
            }
            progress(34);
            // Renew even during a long planting. Each yield returns to Unity's
            // main thread. Stop creating objects on close or a lost lease.
            var renewal = RenewUntilClosing();
            try
            {
                using var rack = plant(snapshot);
                while (!Closing && !renewal.IsCompleted && rack.MoveNext())
                {
                    progress(39 + 47 * rack.Current);
                    await Task.Yield();
                }
                Ready = !Closing && !renewal.IsCompleted;
            }
            catch
            {
                BeginClose();
                throw;
            }
            finally
            {
                // A late renewal must never race unlock.
                await renewal;
            }
            if (Pending.Count > 0 && !Approved && !ObserveOnly) await Submit();
        }
        catch (Exception error)
        {
            UnityEngine.Debug.Log("CCF_BRIDGE_STOP " + error.GetType().Name);
            // HTTP and JSON exceptions may contain credentials. Never print them.
            Problem ??= error is JsonException || error is FormatException ? Invalid :
                "The connection to Management was lost. Check that it is running and reopen the woodland.";
        }
        finally
        {
            Ready = false;
            if (Pending.Count > 0)
            {
                if (invalidLease)
                    Problem += Pending.Count == 1 ? " One staged mark was not sent and was discarded." :
                        $" {Pending.Count} staged marks were not sent and were discarded.";
                else Problem += $" Unconfirmed delivery of {Pending.Count} staged {(Pending.Count == 1 ? "mark" : "marks")}. Check Management.";
                Pending.Clear();
            }
            if (refusals.Count > 0)
                Problem += $"\nManagement declined {refusals.Count} {(refusals.Count == 1 ? "mark" : "marks")}.\n" + string.Join("\n", refusals);
            if (lease != null && !invalidLease)
            {
                try
                {
                    var reply = await Request("unlock", LeaseBody());
                    Check(reply["locked"]?.Type == JTokenType.Boolean && !(bool)reply["locked"]);
                }
                catch
                {
                    if (!invalidLease) Problem += "\nRelease was not confirmed. Management expires inactive locks within a minute.";
                }
            }
            if (delivered > 0 && Problem != null)
                Problem += delivered == 1 ? "\nOne mark was already delivered to Management." :
                    $"\n{delivered} marks were already delivered to Management.";
            Dispose();
            Finished = true;
        }
    }

    public void Dispose() => client?.Dispose();
}
