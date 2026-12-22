using Launcher;
using System.Diagnostics;
using System.Text.Json;

internal static class WalkChecks
{
    // The same fields in the same order as the map page sends them.
    private static string Extended(string url, bool observeOnly, string walkKind) =>
        JsonSerializer.Serialize(new { type = "ccf-walk-rack-3d", bridgeUrl = url, rackIndex = 7, observeOnly, walkKind });

    public static RackWalk Request(SessionAddress session)
    {
        var message = JsonSerializer.Serialize(new
        {
            type = "ccf-walk-rack-3d", bridgeUrl = session.Root + "api/unity-bridge/", rackIndex = 7
        });
        if (RackWalk.Parse(session, session.Page, message, out var walk) != PageMessage.Walk || walk == null)
            throw new Exception("Valid request rejected");
        return walk;
    }

    public static void Messages(SessionAddress address, Action<bool, string> check)
    {
        string url = address.Root + "api/unity-bridge/";
        string Message(string bridge, int rack = 7) =>
            JsonSerializer.Serialize(new { type = "ccf-walk-rack-3d", bridgeUrl = bridge, rackIndex = rack });
        string valid = Message(url);
        int n = 0;
        void Reject(string json, string? source = null) =>
            check(RackWalk.Parse(address, source ?? address.Page, json, out var walk) == PageMessage.Ignore &&
                walk == null, $"discard invalid walk without saving preferences {++n}");

        check(RackWalk.Parse(address, address.Page, "{}", out _) == PageMessage.Preferences &&
            RackWalk.Parse(address, address.Page, """{"ccf-theme":"dark"}""", out _) == PageMessage.Preferences,
            "preference snapshots keep their own route");
        Reject("\"home\"");

        // Quit: exactly {"type":"ccf-quit-app"} from the exact page, nothing more.
        const string quit = "{\"type\":\"ccf-quit-app\"}";
        check(RackWalk.Parse(address, address.Page, quit, out var none) == PageMessage.Quit && none == null &&
            RackWalk.Parse(address, address.Page + "#map", quit, out _) == PageMessage.Quit, "quit message from the page");
        foreach (string bad in new[] { "{\"type\":\"ccf-quit-app\",\"rackIndex\":1}", "{\"type\":\"ccf-quit-app\",\"extra\":1}",
                     "{\"type\":\"ccf-quit-app\",\"type\":\"ccf-quit-app\"}", "{\"type\":\"CCF-QUIT-APP\"}", "{\"type\":\"ccf-quit\"}",
                     "{\"type\":true}", "{\"type\":\"ccf-quit-app \"}" })
            check(RackWalk.Parse(address, address.Page, bad, out _) == PageMessage.Ignore, $"refuse a malformed quit {++n}");
        foreach (string source in new[] { address.Root, address.Page + "?x", address.Page.Replace("41234", "41999") })
            check(RackWalk.Parse(address, source, quit, out _) == PageMessage.Ignore, $"refuse quit from another page {++n}");
        foreach (int index in new[] { 0, 7, int.MaxValue })
            check(RackWalk.Parse(address, address.Page + "#map", Message(url, index), out var walk) == PageMessage.Walk &&
                walk != null, "valid plain rack index " + index);

        Reject(valid, address.Root);
        Reject(valid, address.Page + "?other");
        Reject(valid, address.Page.Replace("41234", "41999"));
        foreach (string change in new[]
        {
            url.Replace("http:", "https:"), url.Replace("127.0.0.1", "localhost"), url.Replace("41234", "41235"),
            url.Replace(new string('a', 64), new string('b', 64)), url[..^1], url + "status", url + "?x", url + "#x",
            url.Replace("//", "//user@"), url.Replace("http", "HTTP"), url.Replace("api", "API"),
            url.Replace("/api/", "/./api/"), url + " --ccf-bridge-rack=2", url + "\" -logFile test", url + "\0"
        }) Reject(Message(change));

        foreach (string index in new[] { "-1", "-0", "7.0", "1.5", "2e0", "2147483648", "1e300", "true", "null",
                     "{}", "[]", "\"7\"", "\"7 --other\"" })
            Reject(valid.Replace(":7}", ":" + index + "}"));
        foreach (string bad in new[]
        {
            "null", "[]", "{", JsonSerializer.Serialize(valid), valid.Replace("ccf-walk-rack-3d", "other"),
            valid.Replace("\"ccf-walk-rack-3d\"", "3"), valid.Replace("\"" + url + "\"", "false"),
            valid.Replace("\"type\":\"ccf-walk-rack-3d\",", ""), valid.Replace("\"bridgeUrl\":\"" + url + "\",", ""),
            valid.Replace(",\"rackIndex\":7", ""), valid.Replace("rackIndex", "RackIndex"),
            valid[..^1] + ",\"extra\":1}", valid[..^1] + ",\"rackIndex\":7}",
            valid[..^1] + ",\"type\":\"other\"}", valid[..^1] + ",\"bridgeUrl\":\"" + url + "\"}",
            valid[..^1] + ",\"observeOnly\":false,\"observeOnly\":false}",
            valid[..^1] + ",\"observeOnly\":true,\"observeOnly\":false}",
            valid[..^1] + ",\"walkKind\":\"rack\",\"walkKind\":\"intro\"}",
            valid[..^1] + ",\"observeOnly\":false,\"observe\\u004fnly\":false}",
            valid[..^1] + ",\"ObserveOnly\":false}", valid[..^1] + ",\"walkkind\":\"rack\"}",
            valid[..^1] + ",\"observeOnly\":true,\"walkKind\":\"rack\",\"extra\":1}",
            valid.Replace(",\"rackIndex\":7", ",\"observeOnly\":true"),
            """{"observeOnly":false}""", """{"walkKind":"rack"}""", """{"ccf-theme":"dark","walkKind":"rack"}"""
        }) Reject(bad);
        // A good optional field never excuses a bad required one.
        Reject(Message(url + "status")[..^1] + ",\"observeOnly\":true,\"walkKind\":\"rack\"}");
        Reject(valid[..^1] + ",\"observeOnly\":true}", address.Root);

        string tutorial = Extended(url, false, "rack").Replace(":7,", ":0,")[..^1] + ",\"tutorialStage\":\"pocket\"}";
        foreach (string bad in new[] { "null", "true", "1", "[]", "{}", "\"Pocket\"", "\"replicate --other\"" })
            Reject(tutorial.Replace("\"pocket\"", bad));
        Reject(tutorial.Replace(":0,", ":1,"));
        Reject(tutorial.Replace("false", "true"));
        Reject(tutorial.Replace("\"rack\"", "\"intro\""));
        Reject(tutorial[..^1] + ",\"tutorialStage\":\"replicate\"}");
        Reject("""{"tutorialStage":"pocket"}""");

        string extended = Extended(url, true, "intro");
        Reject(extended, address.Root);
        Reject(extended.Replace(":7,", ":-1,"));
        Reject(extended.Replace("observeOnly", "ObserveOnly"));
        Reject(extended.Replace("walkKind", "WalkKind"));
        Reject(extended[..^1] + ",\"observeOnly\":false}");
        Reject(extended[..^1] + ",\"walkKind\":\"rack\"}");
        Reject("""{"observeOnly":true,"walkKind":"intro","ccf-theme":"dark"}""");
    }

    // Compare the complete argument list, so an extra argument fails as clearly as a missing one.
    public static void Arguments(SessionAddress address, Action<bool, string> check)
    {
        string url = address.Root + "api/unity-bridge/";
        string[] plain = ["--ccf-bridge-url=" + url, "--ccf-bridge-rack=7"];
        string[] observe = [.. plain, "--observe-only"];
        void Expect(string optional, string[] expected, string description) => ExpectMessage(
            "{\"type\":\"ccf-walk-rack-3d\",\"bridgeUrl\":\"" + url + "\",\"rackIndex\":7" + optional + "}", expected, description);
        void ExpectMessage(string json, string[] expected, string description)
        {
            var info = new ProcessStartInfo();
            bool walks = RackWalk.Parse(address, address.Page, json, out var walk) == PageMessage.Walk;
            walk?.AddArguments(info);
            check(walks && info.Arguments == "" && info.ArgumentList.SequenceEqual(expected), description);
        }

        Expect("", observe, "original three-field message is observe-only with no walk kind");
        foreach (string stage in new[] { "pocket", "replicate" })
            ExpectMessage(Extended(url, false, "rack").Replace(":7,", ":0,")[..^1] + ",\"tutorialStage\":\"" + stage + "\"}",
                [plain[0], "--ccf-bridge-rack=0", "--ccf-walk-kind=rack", "--ccf-tutorial-stage=" + stage], stage);
        // Keep previous clients working.
        foreach (string kind in new[] { "intro", "observe", "rack" })
        {
            string flag = kind == "rack" ? "--ccf-walk-kind=rack" : "--ccf-walk-kind=observe";
            ExpectMessage(Extended(url, true, kind), [.. observe, flag], "five-field observe-only walk, " + kind);
            ExpectMessage(Extended(url, false, kind), [.. (kind == "rack" ? plain : observe), flag], "five-field marking request, " + kind);
        }
        Expect(",\"observeOnly\":true", observe, "explicit observe-only");
        Expect(",\"observeOnly\":false", plain, "explicit false allows marking");
        foreach (string odd in new[] { "null", "0", "1", "\"false\"", "\"\"", "[]", "[false]", "{}" })
            Expect(",\"observeOnly\":" + odd, observe, "malformed observeOnly stays observe-only: " + odd);
        foreach (string kind in new[] { "intro", "observe", "rack" })
        {
            string flag = kind == "rack" ? "--ccf-walk-kind=rack" : "--ccf-walk-kind=observe";
            Expect($",\"walkKind\":\"{kind}\"", [.. observe, flag], "walk kind " + kind);
            Expect($",\"walkKind\":\"{kind}\",\"observeOnly\":false", [.. (kind == "rack" ? plain : observe), flag],
                "marking requested, " + kind);
        }
        foreach (string odd in new[] { "null", "true", "7", "{}", "[\"rack\"]", "\"\"", "\"Rack\"", "\"INTRO\"", "\" rack\"",
                     "\"rack \"", "\"rack --batchmode\"", "\"rack\\\" -logFile x\"", "\"intro\\u0000\"", "\"\\ud800\"" })
            Expect(",\"walkKind\":" + odd, observe, "unrecognised walk kind is dropped: " + odd);
        Expect(",\"observeOnly\":\"true\",\"walkKind\":\"intro\"", [.. observe, "--ccf-walk-kind=observe"],
            "malformed observeOnly keeps a good walk kind");
        Expect(",\"observeOnly\":false,\"walkKind\":\"other\"", plain, "unrecognised walk kind keeps a good observeOnly");
    }

    public static async Task Lifecycle(Children app, string data, Action<bool, string> check)
    {
        if (!OperatingSystem.IsLinux()) throw new PlatformNotSupportedException();
        var limit = TimeSpan.FromSeconds(4);
        string marker = Path.Combine(data, "walk");
        string finish = Path.Combine(data, "finish");
        var server = new WalkServer();
        var rack = Request(server.Address);
        await using (server)
        {
            Guid missing = server.Register();
            check(await app.WalkAsync(rack).WaitAsync(limit) == WalkResult.Missing &&
                server.Cancels.SequenceEqual([missing]), "missing player cancels opening registration");
            File.WriteAllText(app.PlayerFile, "#!/missing-interpreter\n");
            File.SetUnixFileMode(app.PlayerFile, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
            Guid failed = server.Register();
            var sequence = new List<string>();
            void Hide() => sequence.Add("hide");
            void Restore() => sequence.Add(app.Playing || server.Cancels.IsEmpty ? "early" : "restore");
            check(await app.WalkAsync(rack, Restore, Hide).WaitAsync(limit) == WalkResult.StartFailed &&
                server.Cancels.SequenceEqual([missing, failed]), "failed process start releases its own walk");

            check(sequence.SequenceEqual(["hide", "restore"]), "failed process launch restores the map once");

            File.WriteAllText(app.PlayerFile, """
                #!/usr/bin/env python3
                import json, os, sys, time
                with open('arguments', 'w') as f: json.dump(sys.argv[1:], f)
                if os.path.exists('walk'): raise SystemExit(2)
                with open('walk', 'x') as f: print(os.getpid(), file=f)
                while not os.path.exists('finish'): time.sleep(.01)
                """);

            bool returned = false;
            async Task<(Task<WalkResult> Exit, Process Player)> Start(RackWalk? request = null)
            {
                File.Delete(marker);
                File.Delete(finish);
                returned = false;
                int reads = server.Reads;
                sequence.Clear();
                var exit = app.WalkAsync(request ?? rack, () => { returned = true; Restore(); }, Hide);
                for (int i = 0; i < 200; i++)
                {
                    if (server.Reads > reads && File.Exists(marker) &&
                        int.TryParse(File.ReadAllText(marker), out int pid))
                        return (exit, Process.GetProcessById(pid));
                    await Task.Delay(10);
                }
                throw new TimeoutException();
            }

            string url = server.Address.Root + "api/unity-bridge/";
            foreach (var (observe, kind) in new[] { (true, "intro"), (true, "rack"), (false, "rack") })
            {
                if (RackWalk.Parse(server.Address, server.Address.Page, Extended(url, observe, kind), out var request)
                    != PageMessage.Walk || request == null) throw new Exception("Extended request rejected");
                string[] expected = observe
                    ? ["--ccf-bridge-url=" + url, "--ccf-bridge-rack=7", "--observe-only", "--ccf-walk-kind=" + (kind == "intro" ? "observe" : kind)]
                    : ["--ccf-bridge-url=" + url, "--ccf-bridge-rack=7", "--ccf-walk-kind=" + kind];
                server.Register();
                var linked = await Start(request);
                using (linked.Player)
                {
                    check(sequence.SequenceEqual(["hide"]) && app.Playing && !linked.Exit.IsCompleted, "map hidden until player exits");
                    File.WriteAllText(finish, "");
                    var result = await linked.Exit.WaitAsync(limit);
                    var args = JsonSerializer.Deserialize<string[]>(File.ReadAllText(Path.Combine(data, "arguments")));
                    check(result == WalkResult.Returned && args != null && args.SequenceEqual(expected),
                        $"player received exactly {expected.Length} arguments for {kind} walk");
                }
            }

            server.Cancels.Clear();
            Guid killed = server.Register("walking");
            var first = await Start();
            using (first.Player)
            {
                try
                {
                    check(await app.WalkAsync(rack, Restore, Hide).WaitAsync(limit) == WalkResult.Busy && app.Playing &&
                        server.Cancels.IsEmpty, "duplicate message protects the running walk");
                }
                finally { first.Player.Kill(); }
                check(await first.Exit.WaitAsync(limit) == WalkResult.UnexpectedExit && returned &&
                    server.Cancels.SequenceEqual([killed]), "kill returns to host and cancels exactly the remembered walk");
            }

            server.Cancels.Clear();
            check(sequence.SequenceEqual(["hide", "restore"]), "duplicate and crash restore only once after cancellation");
            Guid clean = server.Register();
            var normal = await Start();
            using (normal.Player)
            {
                server.Reply = JsonSerializer.Serialize(new { walkId = clean, state = "returned", rackIndex = 7 });
                File.WriteAllText(finish, "");
                check(await normal.Exit.WaitAsync(limit) == WalkResult.Returned && returned && server.Cancels.IsEmpty,
                    "clean return leaves returned state alone");
            }

            server.Register();
            var replaced = await Start();
            using (replaced.Player)
            {
                Guid newer = server.Register();
                check(await app.WalkAsync(rack).WaitAsync(limit) == WalkResult.Busy && app.Playing &&
                    !replaced.Player.HasExited && server.Cancels.SequenceEqual([newer]),
                    "another registration on the same rack is cancelled while the first player stays tracked");
                server.Register();
                replaced.Player.Kill();
                check(await replaced.Exit.WaitAsync(limit) == WalkResult.UnexpectedExit &&
                    server.Cancels.SequenceEqual([newer]), "exit cannot cancel a later walk on the same rack");
            }

            server.Cancels.Clear();
            server.PostStatus = 409;
            Guid race = server.Register();
            var zero = await Start();
            using (zero.Player)
            {
                File.WriteAllText(finish, "");
                check(await zero.Exit.WaitAsync(limit) == WalkResult.Returned && server.Cancels.SequenceEqual([race]),
                    "exit zero still releases an active walk and tolerates a cancellation conflict");
            }

            server.Cancels.Clear();
            server.PostStatus = 200;
            server.Hang = true;
            var timer = Stopwatch.StartNew();
            var slow = await Start();
            using (slow.Player)
            {
                check(timer.ElapsedMilliseconds < 900 && !slow.Player.HasExited && !slow.Exit.IsCompleted, "player runs during stalled registration read");
                slow.Player.Kill();
                check(await slow.Exit.WaitAsync(limit) == WalkResult.UnexpectedExit && returned && server.Cancels.IsEmpty,
                    "stalled lookup times out without guessing a walk ID");
            }
            server.Hang = false;
            File.Delete(app.PlayerFile);
            File.Delete(marker);
            foreach (int status in new[] { 404, 302 })
            {
                server.GetStatus = status;
                check(await app.WalkAsync(rack).WaitAsync(limit) == WalkResult.Missing && server.Cancels.IsEmpty,
                    "unavailable walk endpoint " + status);
            }
            server.GetStatus = 200;
            foreach (string bad in new[] { "{", "null", """{"state":"idle"}""", """{"state":"walking","rackIndex":7,"walkId":"bad"}""" })
            {
                server.Reply = bad;
                check(await app.WalkAsync(rack).WaitAsync(limit) == WalkResult.Missing && server.Cancels.IsEmpty,
                    "ignore idle or malformed walk reply");
            }
            server.Register();
            server.Reply = "{\"state\":\"returned\"," + server.Reply[1..];
            check(await app.WalkAsync(rack).WaitAsync(limit) == WalkResult.Missing && server.Cancels.IsEmpty,
                "ambiguous walk state cannot authorize cancellation");
            server.Register(rackIndex: 2);
            check(await app.WalkAsync(rack).WaitAsync(limit) == WalkResult.Missing && server.Cancels.IsEmpty,
                "registration must match the requested rack");
            Guid stalled = server.Register();
            server.HangPost = true;
            check(await app.WalkAsync(rack).WaitAsync(limit) == WalkResult.Missing && server.Cancels.SequenceEqual([stalled]),
                "stalled cancellation times out");
            check(!server.InvalidRequest, "only exact routes, origin and JSON walkId body, no redirects");
        }
        check(await app.WalkAsync(rack).WaitAsync(limit) == WalkResult.Missing, "dead server cannot prevent recovery");
    }
}
