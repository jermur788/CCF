using System.Diagnostics;
using System.Text;
using System.Text.Json;

internal sealed class Child : IDisposable
{
    private readonly Process process;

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
        process.BeginErrorReadLine();
    }

    private string Line() => process.StandardOutput.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(60))
        .GetAwaiter().GetResult() ?? throw new EndOfStreamException();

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
        if (!child.process.WaitForExit(15000) || child.process.ExitCode != 0) throw new InvalidOperationException();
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

    internal static void ServerRoundTrip(string root, string derived)
    {
        string server = Path.Combine(AppContext.BaseDirectory, "server", "sitkap1-ui.exe");
        string checksum = "";
        foreach (bool restart in new[] { false, true })
        {
            using var child = OperatingSystem.IsWindows()
                ? new Child(root, server, derived)
                : new Child(root, "dotnet", Path.GetFullPath("../../../../../src/Ui/bin/Release/net8.0/sitkap1-ui.dll",
                    AppContext.BaseDirectory), derived);
            child.Line();
            string line = child.Line();
            if (!line.StartsWith("Open http://127.0.0.1:", StringComparison.Ordinal)) throw new InvalidOperationException();
            using var client = new HttpClient(new HttpClientHandler { UseProxy = false, AllowAutoRedirect = false })
                { BaseAddress = new Uri(line[5..]), Timeout = TimeSpan.FromSeconds(60) };
            client.DefaultRequestHeaders.Add("Origin", client.BaseAddress.GetLeftPart(UriPartial.Authority));
            if ((int)client.GetAsync("multi").GetAwaiter().GetResult().StatusCode != 200) throw new InvalidOperationException();

            JsonElement Api(string route, object? body = null)
            {
                using var response = body == null
                    ? client.GetAsync("api/multi/" + route).GetAwaiter().GetResult()
                    : client.PostAsync("api/multi/" + route, new StringContent(JsonSerializer.Serialize(body),
                        Encoding.UTF8, "application/json")).GetAwaiter().GetResult();
                response.EnsureSuccessStatusCode();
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
                if (list.GetArrayLength() != 0) throw new InvalidOperationException();
                var save = Api("save", new { fence, slot = "restart", replaceExisting = false }).GetProperty("saved");
                checksum = save.GetProperty("checksum").GetString()!;
                string expected = OperatingSystem.IsWindows() ? "durabilityUnconfirmed" : "durablyCommitted";
                if (save.GetProperty("status").GetString() != expected || checksum.Length != 64 ||
                    !File.Exists(Path.Combine(root, "ccf-multi-2d-saves", "restart.ccf2d.json"))) throw new InvalidOperationException();
            }
            else
            {
                var slot = list.EnumerateArray().Single();
                if (slot.GetProperty("slot").GetString() != "restart" || !slot.GetProperty("canLoad").GetBoolean())
                    throw new InvalidOperationException();
                var loaded = Api("load", new { fence, slot = "restart" });
                if (loaded.GetProperty("restored").GetProperty("checksum").GetString() != checksum ||
                    loaded.GetProperty("view").GetProperty("sessionId").GetString() == fence.sessionId.GetString())
                    throw new InvalidOperationException();
            }
        }
    }
}
