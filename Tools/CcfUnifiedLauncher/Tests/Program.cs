using Launcher;
using System.Diagnostics;
using System.Net.Http.Json;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

if (!OperatingSystem.IsLinux()) throw new PlatformNotSupportedException();
int passed = 0;
void Check(bool ok, string description)
{
    if (!ok)
    {
        Console.Error.WriteLine("FAIL " + description); // Descriptions are fixed text, never an address.
        throw new Exception("Check failed");
    }
    Console.WriteLine($"PASS {++passed} {description}");
}

const string origin = "http://127.0.0.1:41234";
string token = new('a', 64);
string root = $"{origin}/s/{token}/";
string first = "Open " + root;
string second = "Two-area MA-1 simulator: " + root + "multi";
var address = SessionAddress.Parse(first, second)!;
Check(address.Page == root + "multi", "exact page");
Check(SessionAddress.Parse(first, second.Replace("MA-1", "MA-1-MIXED")) != null, "mixed experiment");
int n = 0;
foreach (string bad in new[] {
    "https://127.0.0.1:41234", "http://localhost:41234", origin + "@example.org", origin + ".evil",
    origin + "/..", origin + "/%2e%2e", origin + "?x", origin + "#", origin + "\\evil", origin + "\n",
    "http://127.0.0.1:5187", "http://127.0.0.1:999", "http://127.0.0.1:1023", "http://127.0.0.1:65536",
    "http://127.0.0.1:04123", "http://127.0.0.1:１２３４" })
    Check(SessionAddress.Parse(first.Replace(origin, bad), second.Replace(origin, bad)) == null, $"hostile origin {++n}");
foreach (string bad in new[] { token[..63], token + "a", token.ToUpperInvariant(), new string('g', 64), "", "../" })
    Check(SessionAddress.Parse(first.Replace(token, bad), second.Replace(token, bad)) == null, $"bad token {++n}");
foreach (string bad in new[] { second + " ", second + "\n", second + "/../", "stuff " + second, second.Replace("41234", "41235"),
    second.Replace(token, new string('b', 64)), second + "?x=1", second.Replace("MA-1", "XYZ") })
    Check(SessionAddress.Parse(first, bad) == null, $"mismatched second line {++n}");
Check(address.AllowsResource(root + "multi/main.js") && address.AllowsResource(root + "api/multi/view"), "page assets and API");
Check(address.AllowsResource(root + "api/multi/stand?lanes=A%2CB") && address.IsPage(address.Page + "#trees-heading"),
    "encoded lane query and table skip link");
foreach (string bad in new[] { origin, origin + "/s/other/multi", root + "../x", root + "%2e%2e/x", root + "a\\..\\b", "file:///test", "https://example.org" })
    Check(!address.AllowsResource(bad), $"blocked resource {++n}");
foreach (string bad in new[] { "multi/other", "multiX", "multi?unlock=builder", "" })
    Check(!address.IsPage(root + bad), $"blocked page {++n}");
Check(SessionAddress.Failure(2, false).Contains("saved games") && SessionAddress.Failure(3, false).Contains("connection")
    && SessionAddress.Failure(64, false).Contains("match"), "distinct exit messages");

static RackWalk Request(SessionAddress session, int rack = 7)
{
    var message = JsonSerializer.Serialize(new
    {
        type = "ccf-walk-rack-3d", bridgeUrl = session.Root + "api/unity-bridge/", rackIndex = rack
    });
    if (RackWalk.Parse(session, session.Page, message, out var walk) != PageMessage.Walk || walk == null)
        throw new Exception("Valid request rejected");
    return walk;
}

string temp = Directory.CreateTempSubdirectory("launcher test ").FullName;
string install = Path.Combine(temp, "read only");
string data = Directory.CreateDirectory(Path.Combine(temp, "my data")).FullName;
string server = Directory.CreateDirectory(Path.Combine(install, "Server")).FullName;
Directory.CreateDirectory(Path.Combine(install, "UnityPlayer"));
int? politeExit = null;
var app = new Children(install, data, child =>
{
    // Finish well inside the four-second limit, so a timed kill cannot pass as a polite stop.
    Interrupt(child);
    if (child.WaitForExit(3000)) politeExit = child.ExitCode;
});
var prefs = new Preferences(data);
string copy = Path.Combine(data, "preferences.json");
try
{
    Check(prefs.Load().Count == 0, "missing preferences");
    File.WriteAllText(copy, "{oops");
    Check(prefs.Load().Count == 0, "damaged preferences");
    string json = """{"ccf-theme":"dark","ccf.multi.tutorial.v1":"{}","ccf.multi.demo1.builder-unlock.v1":"1","ccf-view-brightness":"1"}""";
    Check(prefs.Store(address, address.Page, json) && prefs.Load().Count == 4, "persist preferences");
    Check(!prefs.Store(address, address.Page.Replace("41234", "41999"), "{}") &&
          !prefs.Store(address, root, "{}") && !prefs.Store(address, address.Page, """{"unknown":"x"}""") &&
          prefs.Load().Count == 4, "reject another origin, page or key");
    var next = SessionAddress.Parse(first.Replace("41234", "41111"), second.Replace("41234", "41111"))!;
    Check(prefs.Bootstrap(next).Contains("dark") && !prefs.Bootstrap(next).Contains(origin), "restore on changed port");

    // Node is already used by the lab. No browser, network or package install is needed.
    using (var script = Process.Start(new ProcessStartInfo("node", "Tests/storage.cjs") {
        RedirectStandardInput = true, UseShellExecute = false })!)
    {
        script.StandardInput.Write(JsonSerializer.Serialize(new { page = next.Page, script = prefs.Bootstrap(next) }));
        script.StandardInput.Close();
        await script.WaitForExitAsync();
        Check(script.ExitCode == 0, "storage bootstrap restores, observes and isolates the exact page");
    }

    File.WriteAllText(app.ServerFile, $"#!/bin/sh\necho 'REFUSED PlatformUnverifiable: {token}' >&2\nexit 2\n");
    File.SetUnixFileMode(app.ServerFile, UnixFileMode.UserRead | UnixFileMode.UserExecute);
    var refused = await app.StartServerAsync();
    Check(refused.Address == null && refused.Error!.Contains("Windows") && !refused.Error.Contains(token)
        && !app.HasSession, "platform refusal sanitised and restart possible");
    File.Delete(app.ServerFile);
    File.WriteAllText(app.PlayerFile, """
        #!/usr/bin/env python3
        import os, sys, signal, hashlib
        if len(sys.argv) == 1: sys.exit(0)
        signal.signal(signal.SIGINT, signal.SIG_IGN)
        args = hashlib.sha256('\0'.join(sys.argv[1:]).encode()).hexdigest()
        with open('walk.tmp', 'w') as f: print(os.getpid(), args, file=f)
        os.replace('walk.tmp', 'walk')
        signal.pause()
        """);
    File.SetUnixFileMode(app.PlayerFile, UnixFileMode.UserRead | UnixFileMode.UserExecute);

    if (args.Length != 2) throw new Exception("Supply the Linux Release UI output folder and derived fixtures.");
    foreach (string file in Directory.GetFiles(args[0]))
        File.Copy(file, Path.Combine(server, Path.GetFileName(file)));
    string fixtures = Directory.CreateDirectory(Path.Combine(server, "fixtures", "derived")).FullName;
    foreach (string file in Directory.GetFiles(args[1]))
        File.Copy(file, Path.Combine(fixtures, Path.GetFileName(file)));
    SetReadOnly(install, true);
    bool writable = true;
    try { File.WriteAllText(Path.Combine(install, "unexpected"), ""); }
    catch (UnauthorizedAccessException) { writable = false; }
    Check(!writable, "install is really read-only");

    var result = await app.StartServerAsync();
    Check(result.Address != null && result.Error == null, "real server ready");
    using var client = new HttpClient(new HttpClientHandler { UseProxy = false, AllowAutoRedirect = false })
        { BaseAddress = new Uri(result.Address!.Root), Timeout = TimeSpan.FromSeconds(30) };
    client.DefaultRequestHeaders.Add("Origin", client.BaseAddress.GetLeftPart(UriPartial.Authority));
    using var page = await client.GetAsync("multi");
    Check((int)page.StatusCode == 200 && (await page.Content.ReadAsStringAsync()).Contains("main.js"), "real /multi HTML 200");
    var view = (await client.GetFromJsonAsync<JsonElement>("api/multi/view")).GetProperty("view");
    var fence = new { sessionId = view.GetProperty("sessionId"), source = view.GetProperty("source"),
        planStateRevision = view.GetProperty("planStateRevision") };
    using var save = await client.PostAsJsonAsync("api/multi/save", new { fence, slot = "launcher", replaceExisting = false });
    Check((int)save.StatusCode == 200, "real named save accepted");
    var saves = Path.Combine(data, "ccf-multi-2d-saves");
    Check(Directory.GetFiles(saves, "*launcher*", SearchOption.AllDirectories).Length > 0 &&
          Directory.GetDirectories(temp).Length == 2, "save in supplied data folder");
    Check(await app.WalkAsync() == WalkResult.Returned && !app.Playing, "ordinary player exits quietly without arguments");

    var linked = app.WalkAsync(Request(result.Address));
    Check(app.Playing && app.HasSession, "linked walk tracked while management remains available");
    Check(await app.WalkAsync() == WalkResult.Busy, "second player blocked");
    string walk = Path.Combine(data, "walk");
    for (int i = 0; i < 100 && (!File.Exists(walk) || new FileInfo(walk).Length == 0); i++) await Task.Delay(30);
    string[] info = File.ReadAllText(walk).Trim().Split(' ');
    string expected = $"--ccf-bridge-url={result.Address.Root}api/unity-bridge/\0--ccf-bridge-rack=7";
    string digest = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(expected))).ToLowerInvariant();
    Check(info.Length == 2 && info[1] == digest, "exact two bridge arguments and working folder");
    int pid = int.Parse(info[0]);
    using (var player = Process.GetProcessById(pid))
    {
        var timer = Stopwatch.StartNew();
        await Children.StopAsync(player, Interrupt, 300);
        Check(timer.ElapsedMilliseconds >= 250 && player.HasExited, "ignoring interrupt forces timed kill");
    }
    Check(await linked.WaitAsync(TimeSpan.FromSeconds(3)) == WalkResult.UnexpectedExit && !app.Playing,
        "unexpected exit clears player tracking");
    int serverPid = FindServer(server);
    var failed = app.WaitForServerExitAsync();
    using (var running = Process.GetProcessById(serverPid)) running.Kill();
    Check(await failed.WaitAsync(TimeSpan.FromSeconds(5)) && !app.HasSession, "unexpected server death detected");
    var restart = await app.StartServerAsync();
    Check(restart.Address != null && restart.Address.Root != result.Address.Root, "restart gets a fresh session");
    using var fresh = new HttpClient(new HttpClientHandler { UseProxy = false });
    Check((await fresh.GetStringAsync(restart.Address!.Root + "api/multi/saves")).Contains("launcher"), "saved slot survives restart");
    int restartedPid = FindServer(server);
    File.Delete(walk);
    var finalWalk = app.WalkAsync(Request(restart.Address));
    for (int i = 0; i < 100 && (!File.Exists(walk) || new FileInfo(walk).Length == 0); i++) await Task.Delay(30);
    int lastPid = int.Parse(File.ReadAllText(walk).Split(' ')[0]);
    Task<bool> intentional = app.WaitForServerExitAsync();
    await app.CloseAsync();
    Check(await finalWalk == WalkResult.UnexpectedExit && !app.HasSession && !app.Playing, "close ends an active walk and clears tracking");
    Check(politeExit == 0, "real server stops politely when asked");
    Check(!await intentional, "normal stop does not trigger unexpected death");
    Check(new[] { pid, lastPid, serverPid, restartedPid }.All(id => !Directory.Exists("/proc/" + id)), "zero owned children left");
}
catch (Exception error)
{
    // Do not leak session URLs, even when an HTTP test fails.
    Console.Error.WriteLine($"Failed after {passed} checks ({error.GetType().Name}).");
    return 1;
}
finally
{
    await app.CloseAsync();
    SetReadOnly(install, false);
    Directory.Delete(temp, true);
}
Console.WriteLine($"{passed} checks passed");
return 0;

static int FindServer(string folder)
{
    // Scope by the unique copied executable. Never signal other lab sessions.
    return Process.GetProcessesByName("sitkap1-ui").Single(p =>
        new FileInfo($"/proc/{p.Id}/exe").LinkTarget == Path.Combine(folder, "sitkap1-ui")).Id;
}

static void SetReadOnly(string folder, bool readOnly)
{
    if (!OperatingSystem.IsLinux()) throw new PlatformNotSupportedException();
    foreach (var path in Directory.EnumerateFileSystemEntries(folder, "*", SearchOption.AllDirectories).Append(folder))
    {
        var mode = File.GetUnixFileMode(path);
        File.SetUnixFileMode(path, readOnly ? mode & ~(UnixFileMode.UserWrite | UnixFileMode.GroupWrite | UnixFileMode.OtherWrite)
            : mode | UnixFileMode.UserWrite);
    }
}

static void Interrupt(Process process)
{
    if (kill(process.Id, 2) != 0) throw new InvalidOperationException();
}
[DllImport("libc")]
static extern int kill(int pid, int signal);
