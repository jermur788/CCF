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
    public bool Approved { get; private set; }
    public readonly Dictionary<string, string> Pending = new();
    public string Problem { get; private set; }
    public bool Closing { get; set; }
    public bool Finished { get; private set; }
    public bool Ready { get; private set; }

    HttpClient client;
    string lease;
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
                if (rack.HasValue || !int.TryParse(arg.Substring(RackFlag.Length + 1), out int value) || value < 0) return false;
                rack = value;
            }
        }
        // Validate the literal authority before URI normalisation (no userinfo,
        // alternative numeric IP spellings, query parameters or redirects).
        if (page == null || !Regex.IsMatch(page,
            @"\Ahttp://(127\.0\.0\.1|localhost|\[::1\]):[0-9]{1,5}/s/[0-9a-f]{64}/?\z",
            RegexOptions.IgnoreCase | RegexOptions.CultureInvariant) ||
            !Uri.TryCreate(page, UriKind.Absolute, out Uri uri) || uri.Port == 0) return false;
        if (uri.Host == "localhost") page = new UriBuilder(uri) { Host = "127.0.0.1" }.Uri.AbsoluteUri;
        uri = new Uri(page);
        Rack = rack ?? 0;
        var handler = new HttpClientHandler { AllowAutoRedirect = false, UseProxy = false, UseCookies = false };
        client = new HttpClient(handler) {
            BaseAddress = new Uri(page.TrimEnd('/') + "/api/unity-bridge/"),
            Timeout = TimeSpan.FromSeconds(3), MaxResponseContentBufferSize = 8 * 1024 * 1024
        };
        client.DefaultRequestHeaders.Add("Origin", uri.GetLeftPart(UriPartial.Authority));
        return true;
    }

    async Task<JObject> Request(string route, JObject body = null)
    {
        using var request = new HttpRequestMessage(body == null ? HttpMethod.Get : HttpMethod.Post, route);
        if (body != null) request.Content = new StringContent(body.ToString(Formatting.None), Encoding.UTF8, "application/json");
        using var response = await client.SendAsync(request);
        if ((int)response.StatusCode != 200)
        {
            if (route == "unlock") throw new HttpRequestException();
            if ((int)response.StatusCode == 409)
                Problem ??= lease == null ? "The woodland is busy or open in another walk. Close it there and try again."
                    : "The edit lock has expired or the woodland has changed. Reopen it from Management.";
            else Problem ??= "Management could not open this request. Check the rack number and start a new walk.";
            throw new HttpRequestException();
        }
        return JObject.Parse(await response.Content.ReadAsStringAsync(),
            new JsonLoadSettings { DuplicatePropertyNameHandling = DuplicatePropertyNameHandling.Error });
    }

    JObject LeaseBody() => new JObject { ["leaseId"] = lease };

    async Task Lock()
    {
        var reply = await Request("lock", lease == null ? new JObject() : LeaseBody());
        string id = (string)reply["leaseId"];
        Check(id != null && Regex.IsMatch(id, @"\A[0-9A-Fa-f]{64}\z") && (lease == null || id == lease));
        lease = id;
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
        var elapsed = System.Diagnostics.Stopwatch.StartNew();
        while (Pending.Count > 0)
        {
            // Reserve time for unlock even when several batches time out.
            if (elapsed.Elapsed.TotalSeconds > 2.5) throw new TimeoutException();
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
            foreach (var item in batch) Pending.Remove((string)item["treeId"]);
            UnityEngine.Debug.Log($"CCF_BRIDGE_RESULTS accepted={batch.Count - rejected} rejected={rejected}");
        }
    }

    public async Task Walk(Action<JObject> plant)
    {
        try
        {
            if (!Configure())
            {
                Problem = "Use the local HTTP session link from Management and a valid rack number.";
                return;
            }
            await Lock();
            if (Closing) return;
            var snapshot = await Request($"rack-snapshot?rack={Rack}&bufferM=25");
            if (Closing) return;
            fence = ReadFence(snapshot);
            Check(snapshot["workPlanApproved"]?.Type == JTokenType.Boolean && (int)snapshot["rack"]["index"] == Rack &&
                  (float)snapshot["bufferM"] == 25);
            Approved = (bool)snapshot["workPlanApproved"];
            var heartbeat = System.Diagnostics.Stopwatch.StartNew();
            plant(snapshot);
            Ready = true;
            // Real time, including pause and loss of focus. Serialize renewals
            // and exit so unlock cannot race a late heartbeat.
            while (!Closing)
            {
                while (heartbeat.Elapsed.TotalSeconds < 15 && !Closing) await Task.Delay(100);
                if (!Closing)
                {
                    await Lock();
                    heartbeat.Restart();
                    UnityEngine.Debug.Log("CCF_BRIDGE_RENEWED");
                }
            }
            if (Pending.Count > 0 && !Approved) await Submit();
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
            if (Pending.Count > 0) Problem += $" Delivery of {Pending.Count} staged marks is unconfirmed. Check Management before trying again.";
            if (refusals.Count > 0) Problem += $"\nManagement declined {refusals.Count} marks.\n" + string.Join("\n", refusals);
            if (lease != null)
            {
                try
                {
                    var reply = await Request("unlock", LeaseBody());
                    Check(reply["locked"]?.Type == JTokenType.Boolean && !(bool)reply["locked"]);
                }
                catch
                {
                    Problem += "\nThe lock could not be released. It expires within a minute.";
                }
            }
            Dispose();
            Finished = true;
        }
    }

    public void Dispose() => client?.Dispose();
}
