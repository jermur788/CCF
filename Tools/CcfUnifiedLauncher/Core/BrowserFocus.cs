using System.ComponentModel;
using System.Diagnostics;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Launcher;

// What happened when the 3D walk closed. Report these names only, never a window title or the session address.
public enum FocusResult
{
    Activated,      // The map's browser window was brought back and the desktop confirmed it.
    NotConfirmed,   // The request was sent, but the desktop did not report the map's window as active.
    AlreadyActive,  // The map's window already had focus, so nothing was done.
    MovedAway,      // The player had switched to another window during the walk. Their focus was left alone.
    AlreadyDone,    // Only the first return for a walk does anything.
    NotLinux,       // Windows and macOS: this class does nothing there.
    Wayland,        // Wayland desktops refuse window activation from other programs, so nothing was done.
    XWayland,       // X11 compatibility inside a Wayland desktop is unreliable, so nothing was done.
    NoDisplay,      // No graphical desktop.
    ToolMissing,    // xprop or wmctrl is not installed. xdotool is optional.
    ToolFailed,     // A tool failed, hung or printed something unexpected.
    NoMatch,        // No window showed the map's title when the walk started.
    Ambiguous,      // Several windows showed the map's title and none of them was active.
    WindowGone,     // The remembered browser window closed during the walk.
    TitleChanged,   // The remembered window now shows another tab or page.
}

// Linux X11 only: bring the browser window showing /multi back to the front when the 3D walk closes.
// X11 tools see one title per browser window: the title of its visible tab. A map tab in the background,
// in another profile or in a Wayland-only browser can't be found, and then nothing happens.
public sealed class BrowserFocus
{
    // The /multi page title (multi.html and main.js). Browsers add their own name after it.
    public const string PageTitle = "Woodland Rack Map";

    private static readonly Regex ActiveLine = new(
        @"\A_NET_ACTIVE_WINDOW\(WINDOW\): window id # 0x([0-9a-fA-F]{1,8})\b", RegexOptions.CultureInvariant);
    // wmctrl -lp prints: window ID, desktop, process ID, host name, title.
    private static readonly Regex WindowLine = new(
        @"\A0x([0-9a-fA-F]{1,8}) +-?[0-9]+ +([0-9]+) +\S+ ?(.*)\z", RegexOptions.CultureInvariant);

    private sealed record Window(uint Id, int Pid, string Title);

    private sealed class ToolProblem(FocusResult result) : Exception
    {
        public FocusResult Result { get; } = result;
    }

    private readonly IReadOnlyDictionary<string, string> environment;
    private readonly bool isLinux;
    private Window? target;
    private FocusResult? rememberProblem;
    private bool movedAway;
    private bool returned;

    public TimeSpan ToolTimeout { get; init; } = TimeSpan.FromSeconds(1.5);
    public TimeSpan SampleInterval { get; init; } = TimeSpan.FromSeconds(1);
    public TimeSpan SettleDelay { get; init; } = TimeSpan.FromMilliseconds(300);

    public BrowserFocus(IReadOnlyDictionary<string, string> environment, bool isLinux)
    {
        this.environment = environment;
        this.isLinux = isLinux;
    }

    public static BrowserFocus ForThisProcess()
    {
        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (string name in new[] { "PATH", "DISPLAY", "WAYLAND_DISPLAY", "XDG_SESSION_TYPE" })
            values[name] = Environment.GetEnvironmentVariable(name) ?? "";
        return new BrowserFocus(values, OperatingSystem.IsLinux());
    }

    // For a host that starts the player itself: remember the map, follow the walk, then return once.
    public async Task<FocusResult> WatchAsync(Func<bool> playerRunning, int playerPid)
    {
        if (await RememberAsync() is FocusResult problem)
        {
            returned = true;
            return problem;
        }
        return await FollowAsync(playerRunning, playerPid);
    }

    // Call as the walk starts, while the browser that asked for it still has focus.
    // Returns null when a map window was remembered, otherwise the reason nothing will happen.
    public async Task<FocusResult?> RememberAsync()
    {
        if (Unsupported() is FocusResult skip) return rememberProblem = skip;
        try
        {
            uint active = await ActiveWindowAsync();
            var maps = (await WindowsAsync()).Where(window => IsMapTitle(window.Title)).ToList();
            // The window the player just clicked in is the exact one. Otherwise accept only a single candidate.
            target = maps.FirstOrDefault(window => window.Id == active) ?? (maps.Count == 1 ? maps[0] : null);
            if (target == null) return rememberProblem = maps.Count == 0 ? FocusResult.NoMatch : FocusResult.Ambiguous;
            return null;
        }
        catch (ToolProblem problem) { return rememberProblem = problem.Result; }
    }

    // Wait for the player to close, checking about once a second where the player is working.
    public async Task<FocusResult> FollowAsync(Func<bool> playerRunning, int playerPid)
    {
        while (playerRunning())
        {
            await SampleAsync(playerPid);
            await Task.Delay(SampleInterval);
        }
        return await ReturnAsync();
    }

    // Records whether the player has switched to an unrelated window while the 3D window was open.
    public async Task SampleAsync(int playerPid)
    {
        if (target == null || returned) return;
        try
        {
            // Read the active window first. If the 3D window is still listed afterwards, it was open at that moment,
            // so a closing 3D window, and the desktop's choice of what comes next, can't count as moving away.
            uint active = await ActiveWindowAsync();
            var windows = await WindowsAsync();
            var playerWindows = windows.Where(window => window.Pid == playerPid && playerPid > 0).ToList();
            if (playerWindows.Count == 0) return;
            movedAway = active != 0 && active != target.Id && playerWindows.All(window => window.Id != active);
        }
        catch (ToolProblem) { } // Keep the previous answer. A missed sample must not stop the walk.
    }

    // Call once when the player has really closed, normally or by crashing.
    public async Task<FocusResult> ReturnAsync()
    {
        if (returned) return FocusResult.AlreadyDone;
        returned = true;
        if (Unsupported() is FocusResult skip) return skip;
        if (target == null) return rememberProblem ?? FocusResult.NoMatch;
        if (movedAway) return FocusResult.MovedAway;
        try
        {
            await Task.Delay(SettleDelay); // Let the desktop close the 3D window and choose what comes next.
            var now = (await WindowsAsync()).FirstOrDefault(window => window.Id == target.Id);
            if (now == null || now.Pid != target.Pid) return FocusResult.WindowGone;
            if (!IsMapTitle(now.Title)) return FocusResult.TitleChanged;
            if (await ActiveWindowAsync() == target.Id) return FocusResult.AlreadyActive;

            // wmctrl switches to the window's desktop, restores it if minimised and raises it.
            await RunAsync("wmctrl", "-i", "-a", "0x" + target.Id.ToString("x8", CultureInfo.InvariantCulture));
            if (await ConfirmedAsync()) return FocusResult.Activated;

            // Some window managers ignore wmctrl's older style of request. xdotool asks the way a taskbar does.
            if (FindTool("xdotool") == null) return FocusResult.NotConfirmed;
            await RunAsync("xdotool", "windowactivate", target.Id.ToString(CultureInfo.InvariantCulture));
            return await ConfirmedAsync() ? FocusResult.Activated : FocusResult.NotConfirmed;
        }
        catch (ToolProblem problem) { return problem.Result; }
    }

    private async Task<bool> ConfirmedAsync()
    {
        await Task.Delay(SettleDelay);
        return await ActiveWindowAsync() == target!.Id;
    }

    public static bool IsMapTitle(string title) =>
        title == PageTitle || title.StartsWith(PageTitle + " ", StringComparison.Ordinal);

    private string Get(string name) => environment.TryGetValue(name, out var value) ? value : "";

    private FocusResult? Unsupported()
    {
        if (!isLinux) return FocusResult.NotLinux;
        bool wayland = Get("WAYLAND_DISPLAY") != "" ||
            string.Equals(Get("XDG_SESSION_TYPE"), "wayland", StringComparison.OrdinalIgnoreCase);
        bool x11 = Get("DISPLAY") != "";
        if (wayland) return x11 ? FocusResult.XWayland : FocusResult.Wayland;
        return x11 ? null : FocusResult.NoDisplay;
    }

    private async Task<uint> ActiveWindowAsync()
    {
        Match match = ActiveLine.Match(await RunAsync("xprop", "-root", "_NET_ACTIVE_WINDOW"));
        if (!match.Success) throw new ToolProblem(FocusResult.ToolFailed);
        return uint.Parse(match.Groups[1].Value, NumberStyles.HexNumber, CultureInfo.InvariantCulture);
    }

    private async Task<List<Window>> WindowsAsync()
    {
        var windows = new List<Window>();
        foreach (string line in (await RunAsync("wmctrl", "-lp")).Split('\n'))
        {
            Match match = WindowLine.Match(line);
            if (!match.Success || !int.TryParse(match.Groups[2].Value, NumberStyles.None, CultureInfo.InvariantCulture, out int pid))
                continue;
            windows.Add(new Window(uint.Parse(match.Groups[1].Value, NumberStyles.HexNumber, CultureInfo.InvariantCulture),
                pid, match.Groups[3].Value));
        }
        // A title containing a line break could imitate another window. Trust no list with repeated IDs.
        if (windows.Select(window => window.Id).Distinct().Count() != windows.Count) throw new ToolProblem(FocusResult.ToolFailed);
        return windows;
    }

    // Runs one short tool with an argument list, never a shell. Missing, failing or slow tools become a ToolProblem.
    private async Task<string> RunAsync(string tool, params string[] arguments)
    {
        string path = FindTool(tool) ?? throw new ToolProblem(FocusResult.ToolMissing);
        var info = new ProcessStartInfo(path)
        {
            UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = true,
            RedirectStandardOutput = true, RedirectStandardError = true, StandardOutputEncoding = Encoding.UTF8
        };
        foreach (string argument in arguments) info.ArgumentList.Add(argument);
        info.Environment["DISPLAY"] = Get("DISPLAY");
        info.Environment["LC_ALL"] = "C.UTF-8"; // wmctrl prints titles in the locale's character set.

        Process? child;
        try { child = Process.Start(info); }
        catch (Win32Exception) { throw new ToolProblem(FocusResult.ToolMissing); }
        if (child == null) throw new ToolProblem(FocusResult.ToolFailed);
        using (child)
        {
            child.StandardInput.Close();
            Task<string> output = ReadSomeAsync(child.StandardOutput);
            Task errors = child.StandardError.BaseStream.CopyToAsync(Stream.Null);
            try { await Task.WhenAll(child.WaitForExitAsync(), output, errors).WaitAsync(ToolTimeout); }
            catch (Exception)
            {
                // Hung, or its output broke. Stop it and anything it started, so nothing is left behind.
                try { child.Kill(entireProcessTree: true); }
                catch (InvalidOperationException) { }
                catch (Win32Exception) { }
                child.WaitForExit(2000);
                try { await Task.WhenAll(output, errors).WaitAsync(TimeSpan.FromSeconds(1)); }
                catch (Exception) { }
                throw new ToolProblem(FocusResult.ToolFailed);
            }
            if (child.ExitCode != 0) throw new ToolProblem(FocusResult.ToolFailed);
            return await output;
        }
    }

    private static async Task<string> ReadSomeAsync(StreamReader reader)
    {
        const int Limit = 256 * 1024;
        var text = new StringBuilder();
        var buffer = new char[4096];
        int count;
        // Keep reading past the limit so the tool can finish, but don't keep a flood of text.
        while ((count = await reader.ReadAsync(buffer).ConfigureAwait(false)) > 0)
            if (text.Length < Limit) text.Append(buffer, 0, count);
        return text.ToString();
    }

    private string? FindTool(string name)
    {
        if (OperatingSystem.IsWindows()) return null;
        foreach (string folder in Get("PATH").Split(':'))
        {
            // An empty or relative entry would mean the current folder. Never run a tool from there.
            if (!Path.IsPathFullyQualified(folder)) continue;
            string path = Path.Combine(folder, name);
            const UnixFileMode Execute = UnixFileMode.UserExecute | UnixFileMode.GroupExecute | UnixFileMode.OtherExecute;
            if (File.Exists(path) && (File.GetUnixFileMode(path) & Execute) != 0) return path;
        }
        return null;
    }
}
