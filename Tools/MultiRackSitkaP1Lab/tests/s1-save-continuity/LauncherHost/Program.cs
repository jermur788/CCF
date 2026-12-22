using Launcher;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Text.Json.Nodes;

// Desktop stand-in for the save continuity driver. Arguments: <install folder> <data folder>.
// The driver prepares install/Server (a copy of the Release UI output and fixtures/derived) and install/UnityPlayer/CCF.exe
// (a scripted player). Each stdin line is one JSON request {id, op, ...}; each reply is one stdout line {id, ok, ...}.
// Walk lifecycle events are stdout lines {event, ...}. The host never prints a session address except in the start reply,
// which only the driver reads.
if (!OperatingSystem.IsLinux()) throw new PlatformNotSupportedException();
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
    if (kill(pid, 2) != 0) throw new InvalidOperationException();
}

[DllImport("libc")]
static extern int kill(int pid, int signal);
