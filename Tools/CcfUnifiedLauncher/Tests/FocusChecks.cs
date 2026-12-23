using Launcher;
using System.Diagnostics;
using System.Runtime.InteropServices;

// Linux browser refocus after a 3D walk. Every tool here is a fake script in a temporary folder, and the display
// is a made-up name, so no check can touch the real desktop. The fakes record each call's exact arguments.
[System.Runtime.Versioning.SupportedOSPlatform("linux")]
internal static class FocusChecks
{
    private const string Map = "0x03a00003";
    private const string OtherMap = "0x03a00099";
    private const string Terminal = "0x02000001";
    private const string PlayerWindow = "0x05000002";
    private const string MapTitle = "Woodland Rack Map — Synthetic MA-1 (all Sitka) — Mozilla Firefox";
    // Stands in for a private session address. It must never appear in a call, a result or the helper's output.
    private static readonly string Secret = "http://127.0.0.1:41234/s/" + new string('c', 64) + "/multi";
    private const char Gap = '\x1f';

    private const string Prelude = """
        #!/bin/sh
        PATH=/usr/bin:/bin
        d=$(dirname "$0")
        echo $$ >> "$d/pids"
        { printf '%s' "$(basename "$0")"; for a in "$@"; do printf '\037%s' "$a"; done; printf '\n'; } >> "$d/calls"
        mode=$(cat "$d/$(basename "$0").mode" 2>/dev/null)
        if [ "$mode" = hang ]; then sleep 30 & echo $! >> "$d/pids"; wait; exit 0; fi
        if [ "$mode" = fail ]; then exit 1; fi
        """;

    private const string FakeXprop = Prelude + """

        if [ "$mode" = garbage ]; then echo '_NET_ACTIVE_WINDOW:  not found.'; exit 0; fi
        printf '_NET_ACTIVE_WINDOW(WINDOW): window id # %s\n' "$(cat "$d/active")"
        """;

    private const string FakeWmctrl = Prelude + """

        if [ "$1" = -lp ]; then cat "$d/windows"; exit 0; fi
        if [ "$1" = -i ] && [ "$2" = -a ]; then
          activate=$(cat "$d/activate.mode" 2>/dev/null)
          if [ "$activate" = fail ]; then exit 1; fi
          if [ "$activate" != refuse ]; then printf '%s\n' "$3" > "$d/active"; fi
          exit 0
        fi
        exit 1
        """;

    // Optional. Asks for activation the way a taskbar does.
    private const string FakeXdotool = Prelude + """

        if [ "$1" = windowactivate ] && [ "$#" = 2 ]; then printf '0x%08x\n' "$2" > "$d/active"; exit 0; fi
        exit 1
        """;

    private sealed class Desk(string folder)
    {
        public string Folder => folder;
        public void Active(string id) => File.WriteAllText(Path.Combine(folder, "active"), id + "\n");
        public void Windows(params string[] lines) =>
            File.WriteAllText(Path.Combine(folder, "windows"), string.Concat(lines.Select(line => line + "\n")));
        public void Mode(string tool, string? mode)
        {
            string file = Path.Combine(folder, tool + ".mode");
            if (mode == null) File.Delete(file); else File.WriteAllText(file, mode);
        }
        public string[] Calls()
        {
            string file = Path.Combine(folder, "calls");
            return File.Exists(file) ? File.ReadAllLines(file) : [];
        }
        public int Activations() => Calls().Count(call => call.StartsWith("wmctrl" + Gap + "-i" + Gap + "-a", StringComparison.Ordinal));
        public void Reset()
        {
            foreach (string name in new[] { "calls", "xprop.mode", "wmctrl.mode", "activate.mode", "xdotool.mode" })
                File.Delete(Path.Combine(folder, name));
        }
        // Fake tools and their children record their process IDs. Allow a moment for the system to collect them.
        public bool NoStrayProcess()
        {
            string file = Path.Combine(folder, "pids");
            if (!File.Exists(file)) return true;
            for (int i = 0; i < 20; i++)
            {
                if (File.ReadAllLines(file).All(pid => !Running(pid.Trim()))) return true;
                Thread.Sleep(50);
            }
            return false;
        }
        private static bool Running(string pid)
        {
            try
            {
                string stat = File.ReadAllText($"/proc/{pid}/stat");
                string name = stat[(stat.IndexOf('(') + 1)..stat.LastIndexOf(')')];
                return stat[stat.LastIndexOf(')') + 2] is not ('Z' or 'X') && name is "xprop" or "wmctrl" or "xdotool" or "sleep" or "sh";
            }
            catch (IOException) { return false; }
        }
        public Dictionary<string, string> Environment(string? path = null) => new()
        {
            ["PATH"] = path ?? folder, ["DISPLAY"] = ":97", ["WAYLAND_DISPLAY"] = "", ["XDG_SESSION_TYPE"] = "x11"
        };
    }

    private static string Line(string id, int pid, string title) => $"{id}  0 {pid,-6} test-host {title}";

    private static BrowserFocus Fast(Dictionary<string, string> environment, bool isLinux = true) =>
        new(environment, isLinux)
        {
            ToolTimeout = TimeSpan.FromMilliseconds(700), SampleInterval = TimeSpan.FromMilliseconds(40),
            SettleDelay = TimeSpan.FromMilliseconds(20)
        };

    public static async Task Run(Action<bool, string> check)
    {
        // Both page files must keep the title the helper looks for.
        string multi = "../MultiRackSitkaP1Lab/src/Ui/multi/";
        check(File.ReadAllText(multi + "multi.html").Contains("<title>" + BrowserFocus.PageTitle + "</title>") &&
              File.ReadAllText(multi + "main.js").Contains("const titlePrefix = '" + BrowserFocus.PageTitle + "';"),
            "focus: page title still matches");
        check(BrowserFocus.IsMapTitle(MapTitle) && BrowserFocus.IsMapTitle(BrowserFocus.PageTitle) &&
              BrowserFocus.IsMapTitle("Woodland Rack Map - Google Chrome") && !BrowserFocus.IsMapTitle("Woodland Rack Mapping notes") &&
              !BrowserFocus.IsMapTitle("Notes: Woodland Rack Map") && !BrowserFocus.IsMapTitle(" Woodland Rack Map"),
            "focus: title rule");

        string folder = Directory.CreateTempSubdirectory("focus test ").FullName;
        string empty = Directory.CreateDirectory(Path.Combine(folder, "no tools")).FullName;
        string tools = Directory.CreateDirectory(Path.Combine(folder, "fake tools")).FullName;
        foreach (var (name, script) in new[] { ("xprop", FakeXprop), ("wmctrl", FakeWmctrl) })
        {
            File.WriteAllText(Path.Combine(tools, name), script.Replace("\r", ""));
            File.SetUnixFileMode(Path.Combine(tools, name), UnixFileMode.UserRead | UnixFileMode.UserExecute);
        }
        var desk = new Desk(tools);
        try
        {
            await Inert(desk, empty, check);
            await Walks(desk, check);
            await Problems(desk, empty, check);
            await Helper(desk, check);
            check(desk.NoStrayProcess(), "focus: no fake tool or child process left running");
        }
        finally
        {
            foreach (var child in Started)
            {
                try { child.Kill(); child.WaitForExit(2000); }
                catch (InvalidOperationException) { } // Already finished and disposed.
            }
            Directory.Delete(folder, true);
        }
    }

    // A desktop before the walk: the map has focus, with a terminal and a second unrelated window open.
    private static void Before(Desk desk, string mapTitle = MapTitle)
    {
        desk.Reset();
        desk.Active(Map);
        desk.Windows(Line(Map, 4321, mapTitle), Line(Terminal, 1111, "Terminal " + Secret));
    }

    // The 3D window opens and takes focus.
    private static void Playing(Desk desk, int playerPid, string mapTitle = MapTitle)
    {
        desk.Windows(Line(Map, 4321, mapTitle), Line(Terminal, 1111, "Terminal " + Secret), Line(PlayerWindow, playerPid, "CCF"));
        desk.Active(PlayerWindow);
    }

    // The 3D window has gone and the desktop gave focus to the terminal instead of the map.
    private static void Closed(Desk desk, string mapTitle = MapTitle)
    {
        desk.Windows(Line(Map, 4321, mapTitle), Line(Terminal, 1111, "Terminal " + Secret));
        desk.Active(Terminal);
    }

    // Every fake player and helper is stopped at the end, even when a check fails part way through a walk.
    private static readonly List<Process> Started = [];
    private static Process FakePlayer(string seconds)
    {
        var player = Process.Start(new ProcessStartInfo("/bin/sleep", seconds) { UseShellExecute = false })!;
        Started.Add(player);
        return player;
    }

    private static async Task Settle(BrowserFocus focus, int pid)
    {
        // Several samples while the 3D window is open, like a real walk.
        for (int i = 0; i < 4; i++) { await focus.SampleAsync(pid); await Task.Delay(10); }
    }

    private static bool Leaks(Desk desk, string text) =>
        desk.Calls().Any(call => call.Contains(Secret) || call.Contains("Woodland") || call.Contains("Terminal")) ||
        text.Contains(Secret) || text.Contains("Woodland");

    private static async Task Inert(Desk desk, string empty, Action<bool, string> check)
    {
        Before(desk);
        var windows = Fast(desk.Environment(), isLinux: false);
        check(await windows.RememberAsync() == FocusResult.NotLinux && await windows.ReturnAsync() == FocusResult.NotLinux &&
              desk.Calls().Length == 0, "focus: Windows branch inert, no tool runs");
        var wayland = desk.Environment();
        wayland["DISPLAY"] = "";
        wayland["WAYLAND_DISPLAY"] = "wayland-0";
        var waylandFocus = Fast(wayland);
        check(await waylandFocus.RememberAsync() == FocusResult.Wayland && await waylandFocus.ReturnAsync() == FocusResult.Wayland &&
              desk.Calls().Length == 0, "focus: Wayland detected, nothing run");
        var xwayland = desk.Environment();
        xwayland["XDG_SESSION_TYPE"] = "Wayland";
        check(await Fast(xwayland).RememberAsync() == FocusResult.XWayland && desk.Calls().Length == 0,
            "focus: XWayland detected, nothing run");
        var none = desk.Environment();
        none["DISPLAY"] = "";
        none["XDG_SESSION_TYPE"] = "tty";
        check(await Fast(none).RememberAsync() == FocusResult.NoDisplay && desk.Calls().Length == 0, "focus: no display, nothing run");
        var missing = Fast(desk.Environment(empty + "::relative/" + ":" + desk.Folder + "/missing"));
        check(await missing.RememberAsync() == FocusResult.ToolMissing && await missing.ReturnAsync() == FocusResult.ToolMissing &&
              desk.Calls().Length == 0, "focus: tools missing, quiet fallback");
    }

    private static async Task Walks(Desk desk, Action<bool, string> check)
    {
        // A normal exit after the desktop handed focus to the wrong window.
        Before(desk);
        var focus = Fast(desk.Environment());
        check(await focus.RememberAsync() == null, "focus: remembers the active map window");
        string[] calls = desk.Calls();
        check(calls.Length == 2 && calls[0] == "xprop" + Gap + "-root" + Gap + "_NET_ACTIVE_WINDOW" &&
              calls[1] == "wmctrl" + Gap + "-lp", "focus: exact read-only arguments at walk start");
        using (var player = FakePlayer("0.6"))
        {
            Playing(desk, player.Id);
            await Settle(focus, player.Id);
            Closed(desk);
            var timer = Stopwatch.StartNew();
            var result = await focus.FollowAsync(() => !player.HasExited, player.Id);
            check(result == FocusResult.Activated && player.ExitCode == 0 && timer.Elapsed < TimeSpan.FromSeconds(5),
                "focus: normal walk exit brings the map back");
        }
        check(desk.Activations() == 1 && desk.Calls().Contains("wmctrl" + Gap + "-i" + Gap + "-a" + Gap + Map) &&
              File.ReadAllText(Path.Combine(desk.Folder, "active")).Trim() == Map, "focus: exact activation arguments");
        check(await focus.ReturnAsync() == FocusResult.AlreadyDone && desk.Activations() == 1, "focus: once only");
        check(!Leaks(desk, ""), "focus: no title or private address in tool arguments");

        // A crash: the 3D player is killed outright.
        Before(desk);
        focus = Fast(desk.Environment());
        await focus.RememberAsync();
        using (var player = FakePlayer("30"))
        {
            Playing(desk, player.Id);
            await Settle(focus, player.Id);
            var follow = focus.FollowAsync(() => !player.HasExited, player.Id);
            Closed(desk);
            player.Kill();
            check(await follow.WaitAsync(TimeSpan.FromSeconds(5)) == FocusResult.Activated && desk.Activations() == 1,
                "focus: crashed walk brings the map back once");
        }

        // The desktop already returned to the map: nothing to do.
        Before(desk);
        focus = Fast(desk.Environment());
        await focus.RememberAsync();
        await Settle(focus, 77);
        check(await focus.ReturnAsync() == FocusResult.AlreadyActive && desk.Activations() == 0, "focus: map already active, no activation");

        // The player switched to the terminal while the 3D window was still open, then the player crashed.
        Before(desk);
        focus = Fast(desk.Environment());
        await focus.RememberAsync();
        Playing(desk, 77);
        await Settle(focus, 77);
        desk.Active(Terminal);
        await Settle(focus, 77);
        Closed(desk);
        await Settle(focus, 77); // Samples after the 3D window closed must not change the answer.
        check(await focus.ReturnAsync() == FocusResult.MovedAway && desk.Activations() == 0, "focus: player moved away, focus not stolen");

        // Switching away and back to the 3D window before it closes still brings the map back.
        Before(desk);
        focus = Fast(desk.Environment());
        await focus.RememberAsync();
        Playing(desk, 77);
        desk.Active(Terminal);
        await Settle(focus, 77);
        desk.Active(PlayerWindow);
        await Settle(focus, 77);
        Closed(desk);
        check(await focus.ReturnAsync() == FocusResult.Activated && desk.Activations() == 1, "focus: back in the walk before it closed");

        // Several map windows: the active one is the exact one.
        desk.Reset();
        desk.Active(OtherMap);
        desk.Windows(Line(Map, 4321, MapTitle), Line(OtherMap, 4321, BrowserFocus.PageTitle + " — Mozilla Firefox"));
        focus = Fast(desk.Environment());
        check(await focus.RememberAsync() == null, "focus: several map windows, picks the active one");
        desk.Active(Terminal);
        check(await focus.ReturnAsync() == FocusResult.Activated &&
              desk.Calls().Contains("wmctrl" + Gap + "-i" + Gap + "-a" + Gap + OtherMap) && desk.Activations() == 1,
            "focus: activates only the remembered one of several");

        // Several map windows and none active: refuse to guess.
        desk.Reset();
        desk.Active(Terminal);
        desk.Windows(Line(Map, 4321, MapTitle), Line(OtherMap, 4321, MapTitle), Line(Terminal, 1111, "Terminal"));
        focus = Fast(desk.Environment());
        check(await focus.RememberAsync() == FocusResult.Ambiguous && await focus.ReturnAsync() == FocusResult.Ambiguous &&
              desk.Activations() == 0, "focus: several matches, none active, nothing done");

        // No map window at all.
        desk.Reset();
        desk.Active(Terminal);
        desk.Windows(Line(Terminal, 1111, "Terminal"), Line(OtherMap, 2222, "Woodland Rack Mapping notes"));
        focus = Fast(desk.Environment());
        check(await focus.RememberAsync() == FocusResult.NoMatch && await focus.ReturnAsync() == FocusResult.NoMatch &&
              desk.Activations() == 0, "focus: no match, nothing done");

        // Awkward titles: shell characters, quotes, a look-alike and the map title in the middle. No shell may run.
        string awkward = BrowserFocus.PageTitle + " — 'a' \"b\" $(touch pwned) `touch pwned` ; | & * ? [x] \\ ü — Mozilla Firefox";
        desk.Reset();
        desk.Active(Terminal);
        desk.Windows(Line(Terminal, 1111, "Woodland Rack Mapping $(touch pwned)"), Line(OtherMap, 2222, "Notes: Woodland Rack Map"),
            Line(Map, 4321, awkward), "garbage line", "0xZZ 0 1 host " + BrowserFocus.PageTitle);
        focus = Fast(desk.Environment());
        bool remembered = await focus.RememberAsync() == null;
        check(remembered && await focus.ReturnAsync() == FocusResult.Activated &&
              desk.Calls().Contains("wmctrl" + Gap + "-i" + Gap + "-a" + Gap + Map) &&
              !File.Exists(Path.Combine(desk.Folder, "pwned")) && !File.Exists("pwned"), "focus: awkward titles handled without a shell");

        // A line break in a title must not be able to imitate the map's window.
        desk.Reset();
        desk.Active(Map);
        desk.Windows(Line(Map, 4321, MapTitle), Line(Map, 6666, MapTitle));
        check(await Fast(desk.Environment()).RememberAsync() == FocusResult.ToolFailed, "focus: repeated window IDs refused");

        // The map's window now shows another tab, or has closed.
        Before(desk);
        focus = Fast(desk.Environment());
        await focus.RememberAsync();
        Closed(desk, "Another page — Mozilla Firefox");
        check(await focus.ReturnAsync() == FocusResult.TitleChanged && desk.Activations() == 0, "focus: tab changed, nothing done");
        Before(desk);
        focus = Fast(desk.Environment());
        await focus.RememberAsync();
        desk.Windows(Line(Terminal, 1111, "Terminal"));
        desk.Active(Terminal);
        check(await focus.ReturnAsync() == FocusResult.WindowGone && desk.Activations() == 0, "focus: window closed, nothing done");
        Before(desk);
        focus = Fast(desk.Environment());
        await focus.RememberAsync();
        desk.Windows(Line(Map, 9999, MapTitle), Line(Terminal, 1111, "Terminal"));
        desk.Active(Terminal);
        check(await focus.ReturnAsync() == FocusResult.WindowGone && desk.Activations() == 0, "focus: reused window ID, nothing done");
    }

    private static async Task Problems(Desk desk, string empty, Action<bool, string> check)
    {
        // Tools that hang are stopped, together with anything they started.
        foreach (string tool in new[] { "xprop", "wmctrl" })
        {
            Before(desk);
            desk.Mode(tool, "hang");
            var timer = Stopwatch.StartNew();
            var result = await Fast(desk.Environment()).RememberAsync();
            check(result == FocusResult.ToolFailed && timer.Elapsed < TimeSpan.FromSeconds(3) && desk.NoStrayProcess(),
                $"focus: hung {tool} stopped quickly with its child");
        }

        foreach (var (tool, mode) in new[] { ("xprop", "fail"), ("wmctrl", "fail"), ("xprop", "garbage") })
        {
            Before(desk);
            desk.Mode(tool, mode);
            var focus = Fast(desk.Environment());
            check(await focus.RememberAsync() == FocusResult.ToolFailed && await focus.ReturnAsync() == FocusResult.ToolFailed &&
                  desk.Activations() == 0, $"focus: {tool} {mode}, quiet fallback");
        }

        // Problems at the end of the walk.
        Before(desk);
        var late = Fast(desk.Environment());
        await late.RememberAsync();
        Closed(desk);
        desk.Mode("activate", "fail");
        check(await late.ReturnAsync() == FocusResult.ToolFailed && desk.Activations() == 1, "focus: failed activation, quiet fallback");
        Before(desk);
        late = Fast(desk.Environment());
        await late.RememberAsync();
        Closed(desk);
        desk.Mode("activate", "refuse");
        check(await late.ReturnAsync() == FocusResult.NotConfirmed && desk.Activations() == 1,
            "focus: refused activation reported, no xdotool installed");

        // With xdotool installed it gets one try after wmctrl's request is ignored.
        string xdotool = Path.Combine(desk.Folder, "xdotool");
        File.WriteAllText(xdotool, FakeXdotool.Replace("\r", ""));
        File.SetUnixFileMode(xdotool, UnixFileMode.UserRead | UnixFileMode.UserExecute);
        string decimalId = Convert.ToUInt32(Map, 16).ToString(System.Globalization.CultureInfo.InvariantCulture);
        foreach (var (mode, expected) in new[] { ((string?)null, FocusResult.Activated), ("fail", FocusResult.ToolFailed) })
        {
            Before(desk);
            late = Fast(desk.Environment());
            await late.RememberAsync();
            Closed(desk);
            desk.Mode("activate", "refuse");
            desk.Mode("xdotool", mode);
            var result = await late.ReturnAsync();
            string[] xdotoolCalls = desk.Calls().Where(call => call.StartsWith("xdotool", StringComparison.Ordinal)).ToArray();
            check(result == expected && desk.Activations() == 1 && xdotoolCalls.Length == 1 &&
                  xdotoolCalls[0] == "xdotool" + Gap + "windowactivate" + Gap + decimalId,
                $"focus: xdotool fallback, exact arguments, {expected}");
        }
        Before(desk);
        late = Fast(desk.Environment());
        await late.RememberAsync();
        Closed(desk);
        check(await late.ReturnAsync() == FocusResult.Activated &&
              !desk.Calls().Any(call => call.StartsWith("xdotool", StringComparison.Ordinal)), "focus: xdotool unused when wmctrl works");
        File.Delete(xdotool);
        Before(desk);
        late = Fast(desk.Environment());
        await late.RememberAsync();
        Playing(desk, 77);
        desk.Mode("xprop", "hang");
        await late.SampleAsync(77);
        desk.Mode("xprop", null);
        Closed(desk);
        check(await late.ReturnAsync() == FocusResult.Activated && desk.NoStrayProcess(), "focus: hung sample ignored, walk still returns");

        // Tools removed during the walk.
        Before(desk);
        var environment = desk.Environment();
        late = Fast(environment);
        await late.RememberAsync();
        environment["PATH"] = empty;
        check(await late.ReturnAsync() == FocusResult.ToolMissing, "focus: tool gone at walk end, quiet fallback");
    }

    // The real entry point a Linux host starts, run through `dotnet` with fake tools and a fake player.
    private static async Task Helper(Desk desk, Action<bool, string> check)
    {
        string dll = Path.Combine(AppContext.BaseDirectory, "ccf-browser-focus.dll");
        // The runtime folder sits inside the dotnet installation. Environment.ProcessPath may be the test's own app host.
        string dotnet = Path.GetFullPath(Path.Combine(RuntimeEnvironment.GetRuntimeDirectory(), "..", "..", "..", "dotnet"));

        Process Start(params string[] arguments)
        {
            var info = new ProcessStartInfo(dotnet) { UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true };
            info.ArgumentList.Add(dll);
            foreach (string argument in arguments) info.ArgumentList.Add(argument);
            info.Environment["PATH"] = desk.Folder;
            info.Environment["DISPLAY"] = ":97";
            info.Environment.Remove("WAYLAND_DISPLAY");
            info.Environment["XDG_SESSION_TYPE"] = "x11";
            var helper = Process.Start(info)!;
            Started.Add(helper);
            return helper;
        }

        async Task<(int Code, string Text)> Finish(Process helper, TimeSpan limit)
        {
            var output = helper.StandardOutput.ReadToEndAsync();
            var errors = helper.StandardError.ReadToEndAsync();
            await helper.WaitForExitAsync().WaitAsync(limit);
            return (helper.ExitCode, await output + await errors);
        }

        foreach (string[] bad in new[] { Array.Empty<string>(), ["--player-pid"], ["--player-pid", "-5"], ["--player-pid", "0"],
                     ["--player-pid", "12x"], ["--pid", "12"], ["--player-pid", "12", Secret] })
        {
            desk.Reset();
            using var helper = Start(bad);
            var (code, text) = await Finish(helper, TimeSpan.FromSeconds(20));
            check(code == 2 && desk.Calls().Length == 0 && !text.Contains(Secret), "focus helper: bad arguments refused");
        }

        Before(desk);
        int gone;
        using (var finished = FakePlayer("0")) { finished.WaitForExit(); gone = finished.Id; }
        using (var helper = Start("--player-pid", gone.ToString()))
        {
            var (code, text) = await Finish(helper, TimeSpan.FromSeconds(20));
            check(code == 0 && text == "browser focus: PlayerNotRunning\n" && desk.Calls().Length == 0,
                "focus helper: player already gone, nothing done");
        }

        // A full walk that ends in a crash, with the desktop handing focus to the wrong window.
        Before(desk);
        using (var player = FakePlayer("60"))
        using (var helper = Start("--player-pid", player.Id.ToString()))
        {
            var finish = Finish(helper, TimeSpan.FromSeconds(30));
            for (int i = 0; i < 200 && !desk.Calls().Contains("wmctrl" + Gap + "-lp"); i++) await Task.Delay(50);
            Playing(desk, player.Id);
            await Task.Delay(2500); // At least two of the helper's one-second samples see the 3D window.
            check(!helper.HasExited && desk.Activations() == 0, "focus helper: waits for the walk to end");
            Closed(desk);
            player.Kill();
            var (code, text) = await finish;
            check(code == 0 && text == "browser focus: Activated\n" && desk.Activations() == 1 && !Leaks(desk, text),
                "focus helper: crash ends the walk, map back once, nothing private printed");
            check(!Directory.Exists("/proc/" + helper.Id), "focus helper: exits after the walk");
        }
    }
}
