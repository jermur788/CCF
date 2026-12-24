using Launcher;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Text.Json.Nodes;

// Desktop stand-in for the save continuity driver. Arguments: <install folder> <data folder>.
// The driver prepares install/Server (a copy of the Release UI output and fixtures/derived) and install/UnityPlayer/CCF.exe
// (a scripted player: a small script on Linux, and on Windows a copy of this program, see PlayWalk). Each stdin line is one JSON request {id, op, ...}; each reply is one stdout line {id, ok, ...}.
// Walk lifecycle events are stdout lines {event, ...}. The host never prints a session address except in the start reply,
// which only the driver reads.
if (!OperatingSystem.IsLinux() && !OperatingSystem.IsWindows()) throw new PlatformNotSupportedException();
if (OperatingSystem.IsWindows())
{
    if (Path.GetFileNameWithoutExtension(Environment.ProcessPath) == "CCF") return PlayWalk(args);
    // Leave the driver's console, so that a Ctrl+C meant for the server can never reach the driver.
    FreeConsole();
}
if (args.Length != 2) throw new ArgumentException("usage: <install> <data>");

var output = new object();
void Send(JsonObject message)
{
    lock (output) Console.Out.WriteLine(message.ToJsonString());
}

var children = new Children(args[0], args[1], child => Interrupt(child.Id));
var preferences = new Preferences(args[1]);
SessionAddress? address = null;
var walks = new List<Task>();

while (Console.In.ReadLine() is string line)
{
    var request = JsonNode.Parse(line)!.AsObject();
    var reply = new JsonObject { ["id"] = request["id"]!.GetValue<int>(), ["ok"] = true };
    try
    {
        switch (request["op"]!.GetValue<string>())
        {
            case "start":
                // Interrupt makes this process ignore Ctrl+C, and a new server would inherit that (WindowsLifetime.cs).
                if (OperatingSystem.IsWindows()) SetConsoleCtrlHandler(0, false);
                var (started, error) = await children.StartServerAsync();
                address = started;
                if (started is null) { reply["ok"] = false; reply["error"] = error; }
                else { reply["root"] = started.Root; reply["page"] = started.Page; }
                break;
            case "stop":
                await children.StopServerAsync();
                address = null;
                break;
            case "bootstrap":
                reply["script"] = preferences.Bootstrap(address!);
                break;
            case "preferences":
                reply["values"] = JsonSerializer.SerializeToNode(preferences.Load());
                break;
            case "message":
                // The same routing as ManagementView.WebMessageReceived.
                string source = request["source"]!.GetValue<string>();
                string json = request["json"]!.GetValue<string>();
                var kind = RackWalk.Parse(address!, source, json, out var walk);
                reply["kind"] = kind.ToString();
                if (kind == PageMessage.Preferences) reply["stored"] = preferences.Store(address!, source, json);
                if (kind == PageMessage.Walk)
                {
                    var info = new ProcessStartInfo();
                    walk!.AddArguments(info);
                    reply["arguments"] = new JsonArray(info.ArgumentList.Select(a => (JsonNode)a).ToArray());
                    walks.Add(Task.Run(async () =>
                    {
                        var result = await children.WalkAsync(walk,
                            onExit: () => Send(new JsonObject { ["event"] = "restore" }),
                            beforeStart: () => Send(new JsonObject { ["event"] = "hide" }));
                        Send(new JsonObject { ["event"] = "walk", ["result"] = result.ToString() });
                    }));
                }
                break;
            case "close":
                await children.CloseAsync();
                await Task.WhenAll(walks);
                Send(reply);
                return 0;
            default:
                throw new ArgumentException("unknown op");
        }
    }
    catch (Exception failure)
    {
        reply["ok"] = false;
        reply["error"] = failure.GetType().Name;
    }
    Send(reply);
}
await children.CloseAsync();
return 0;

static void Interrupt(int pid)
{
    if (OperatingSystem.IsWindows())
    {
        // The desktop shell's own stop (Tools/CcfUnifiedLauncher/Desktop/WindowsLifetime.cs): Ctrl+C in the server's private
        // console, and nowhere else.
        if (!AttachConsole((uint)pid)) return;
        try
        {
            if (SetConsoleCtrlHandler(0, true)) GenerateConsoleCtrlEvent(0, 0);
        }
        finally { FreeConsole(); }
        return;
    }
    if (kill(pid, 2) != 0) throw new InvalidOperationException();
}

// Windows only: the scripted player. Windows cannot start a script named CCF.exe, so the driver copies this program there.
// The same contract as the Linux script in drive-save-continuity.mjs: record our arguments in "walk", wait for the driver's
// "finish" file, then exit with the code it holds.
static int PlayWalk(string[] arguments)
{
    File.WriteAllText("walk.tmp", JsonSerializer.Serialize(new { pid = Environment.ProcessId, args = arguments }));
    File.Move("walk.tmp", "walk", overwrite: true);
    while (true)
    {
        Thread.Sleep(20);
        if (!File.Exists("finish")) continue;
        try
        {
            string code = File.ReadAllText("finish");
            if (code.Length == 0) continue; // the driver is still writing it
            File.Delete("finish");
            File.Delete("walk");
            return int.Parse(code);
        }
        catch (IOException) { } // the driver still has the file open
    }
}

[DllImport("libc")]
static extern int kill(int pid, int signal);
[DllImport("kernel32")]
static extern bool AttachConsole(uint pid);
[DllImport("kernel32")]
static extern bool FreeConsole();
[DllImport("kernel32")]
static extern bool SetConsoleCtrlHandler(nint handler, bool add);
[DllImport("kernel32")]
static extern bool GenerateConsoleCtrlEvent(uint signal, uint group);
