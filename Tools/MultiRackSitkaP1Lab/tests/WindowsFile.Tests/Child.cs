using System.Diagnostics;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

internal sealed class Child : IDisposable
{
    private readonly Process process;
    private string? refusal;

    private Child(string root, string program, params string[] args)
    {
        var start = new ProcessStartInfo(program)
        {
            WorkingDirectory = root, UseShellExecute = false, RedirectStandardOutput = true,
            RedirectStandardError = true, RedirectStandardInput = true, CreateNoWindow = true,
        };
        start.Environment["XDG_DATA_HOME"] = root;
        foreach (string arg in args) start.ArgumentList.Add(arg);
        process = Process.Start(start)!;
        process.ErrorDataReceived += (_, e) =>
        {
            if (e.Data is not { } line) return;
            var match = Regex.Match(line, @"^REFUSED ([A-Za-z0-9_]+):");
            if (match.Success) refusal = match.Groups[1].Value + " " + Report.WindowsError(line);
        };
        process.BeginErrorReadLine();
    }

    private string Line()
    {
        string? text = process.StandardOutput.ReadLineAsync().WaitAsync(TimeSpan.FromMinutes(3)).GetAwaiter().GetResult();
        if (text != null) return text;
        if (!process.WaitForExit(30000)) throw new TimeoutException();
        process.WaitForExit(); // drain the asynchronous REFUSED line
        throw new CheckFailure($"child exit {process.ExitCode}" + (refusal == null ? "" : $" REFUSED {refusal}"));
    }

    public void Dispose()
    {
        if (!process.HasExited) process.Kill(entireProcessTree: true);
        process.WaitForExit();
        process.Dispose();
    }

    internal static void Tool(string root, string tool, params string[] args)
    {
        using var child = new Child(root, tool, args);
        child.process.BeginOutputReadLine();
        if (!child.process.WaitForExit(60000)) throw new TimeoutException();
        if (child.process.ExitCode != 0) throw new CheckFailure($"{tool} exit {child.process.ExitCode}");
    }

    internal static Child Hold(string root, string path)
    {
        var child = new Child(root, Environment.ProcessPath!, "--hold", path);
        try
        {
            if (child.Line() != "ready") throw new InvalidOperationException();
            return child;
        }
        catch { child.Dispose(); throw; }
    }

    internal static void ServerRoundTrip(string root, string derived, bool durable)
    {
        string server = Path.Combine(AppContext.BaseDirectory, "server", "sitkap1-ui.exe");
        string checksum = "";
        foreach (bool restart in new[] { false, true })
        {
            string phase = restart ? "restart" : "first launch";
            Report.Step = phase + " startup";
            using var child = OperatingSystem.IsWindows()
                ? new Child(root, server, derived)
                : new Child(root, "dotnet", Path.GetFullPath("../../../../../src/Ui/bin/Release/net8.0/sitkap1-ui.dll",
                    AppContext.BaseDirectory), derived);
            child.Line();
            string line = child.Line();
            if (!line.StartsWith("Open http://127.0.0.1:", StringComparison.Ordinal)) throw new InvalidOperationException();
            using var client = new HttpClient(new HttpClientHandler { UseProxy = false, AllowAutoRedirect = false })
                { BaseAddress = new Uri(line[5..]), Timeout = TimeSpan.FromMinutes(3) };
            client.DefaultRequestHeaders.Add("Origin", client.BaseAddress.GetLeftPart(UriPartial.Authority));
            Report.Step = phase + " GET /multi";
            using var page = client.GetAsync("multi").GetAwaiter().GetResult();
            if ((int)page.StatusCode != 200) throw new CheckFailure($"expected 200, actual {(int)page.StatusCode}");

            JsonElement Api(string route, object? body = null)
            {
                Report.Step = phase + " " + route;
                using var response = body == null
                    ? client.GetAsync("api/multi/" + route).GetAwaiter().GetResult()
                    : client.PostAsync("api/multi/" + route, new StringContent(JsonSerializer.Serialize(body),
                        Encoding.UTF8, "application/json")).GetAwaiter().GetResult();
                if (!response.IsSuccessStatusCode)
                {
                    string error = response.Content.ReadAsStringAsync().GetAwaiter().GetResult();
                    string code = Regex.Match(error, "\\\"code\\\"\\s*:\\s*\\\"([A-Za-z0-9_]+)\\\"").Groups[1].Value;
                    throw new CheckFailure($"HTTP {(int)response.StatusCode} REFUSED {code} {Report.WindowsError(error)}");
                }
                return JsonSerializer.Deserialize<JsonElement>(response.Content.ReadAsStream());
            }

            var view = Api("view").GetProperty("view");
            var fence = new
            {
                sessionId = view.GetProperty("sessionId"), source = view.GetProperty("source"),
                planStateRevision = view.GetProperty("planStateRevision"),
            };
            var list = Api("saves").GetProperty("slots");
            if (!restart)
            {
                if (list.GetArrayLength() != 0) throw new CheckFailure("expected empty slot list at startup");
                var save = Api("save", new { fence, slot = "restart", replaceExisting = false }).GetProperty("saved");
                checksum = save.GetProperty("checksum").GetString()!;
                string expected = durable ? "durablyCommitted" : "durabilityUnconfirmed";
                string? status = save.GetProperty("status").GetString();
                if (status != expected) throw new CheckFailure($"expected {expected}, actual {status}");
                Report.Require(checksum.Length == 64);
                Report.Require(File.Exists(Path.Combine(root, "ccf-multi-2d-saves", "restart.ccf2d.json")));
            }
            else
            {
                var slot = list.EnumerateArray().Single();
                Report.Require(slot.GetProperty("slot").GetString() == "restart");
                Report.Require(slot.GetProperty("canLoad").GetBoolean());
                var loaded = Api("load", new { fence, slot = "restart" });
                Report.Require(loaded.GetProperty("restored").GetProperty("checksum").GetString() == checksum);
                Report.Require(loaded.GetProperty("view").GetProperty("sessionId").GetString() != fence.sessionId.GetString());
            }
        }
    }
}
