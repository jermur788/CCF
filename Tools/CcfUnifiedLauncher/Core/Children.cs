using System.Diagnostics;

namespace Launcher;

public enum WalkResult { Returned, UnexpectedExit, Busy, Missing, StartFailed }

// The desktop owns both children on its UI thread. Pipe readers and walk cleanup can run independently.
public sealed class Children(string install, string data, Action<Process> interruptServer)
{
    private Process? server;
    private Process? player;
    private bool closing;
    private WalkRegistration? activeWalk;
    public bool Playing { get; private set; }
    public bool HasSession => server != null || Playing;
    public string PlayerFile => Path.Combine(install, "UnityPlayer", "CCF.exe");
    public string ServerFile => Path.Combine(install, "Server", OperatingSystem.IsWindows() ? "sitkap1-ui.exe" : "sitkap1-ui");

    private ProcessStartInfo Prepare(string file)
    {
        if (closing || !Path.IsPathFullyQualified(data)) throw new InvalidOperationException();
        Directory.CreateDirectory(data);
        return new(file) { UseShellExecute = false, WorkingDirectory = data, CreateNoWindow = true };
    }

    public async Task<WalkResult> WalkAsync(RackWalk rack, Action? onExit = null, Action? beforeStart = null)
    {
        if (closing) return WalkResult.StartFailed;
        if (Playing)
        {
            await new WalkRegistration(rack).ReleaseAsync(activeWalk);
            return WalkResult.Busy;
        }

        bool handedOff = false;
        Playing = true;
        var registration = activeWalk = new WalkRegistration(rack);
        try
        {
            if (!File.Exists(PlayerFile)) return WalkResult.Missing;
            try
            {
                var info = Prepare(PlayerFile);
                rack.AddArguments(info);
                handedOff = true;
                beforeStart?.Invoke();
                player = Process.Start(info);
                if (player == null) return WalkResult.StartFailed;
            }
            catch (Exception) { return WalkResult.StartFailed; }

            await player.WaitForExitAsync();
            return player.ExitCode == 0 ? WalkResult.Returned : WalkResult.UnexpectedExit;
        }
        finally
        {
            player?.Dispose();
            player = null;
            // Keep the exclusive slot through cleanup. Showing the same map again can
            // immediately trigger another request, so release the old registration first.
            await registration.ReleaseAsync();
            activeWalk = null;
            Playing = false;
            if (handedOff && !closing) onExit?.Invoke();
        }
    }

    public async Task<(SessionAddress? Address, string? Error)> StartServerAsync()
    {
        if (server != null) throw new InvalidOperationException();
        var info = Prepare(ServerFile);
        info.ArgumentList.Add(Path.Combine(install, "Server", "fixtures", "derived"));
        info.Environment["XDG_DATA_HOME"] = data;
        info.RedirectStandardOutput = info.RedirectStandardError = true;
        var child = Process.Start(info) ?? throw new InvalidOperationException();
        server = child;

        var ready = new TaskCompletionSource<SessionAddress?>(TaskCreationOptions.RunContinuationsAsynchronously);
        _ = ReadAnnouncement(child.StandardOutput, ready);
        Task<bool> errors = ReadRefusal(child.StandardError);
        bool started = false;
        try
        {
            var address = await ready.Task.WaitAsync(TimeSpan.FromSeconds(45));
            started = address != null && !child.HasExited;
            if (started) return (address, null);
            await child.WaitForExitAsync().WaitAsync(TimeSpan.FromSeconds(2));
            return (null, SessionAddress.Failure(child.ExitCode, await errors.WaitAsync(TimeSpan.FromSeconds(2))));
        }
        catch (TimeoutException)
        {
            return (null, "The map took too long to open. Please try again.");
        }
        finally
        {
            if (!started && server == child)
                await StopServerAsync();
        }
    }

    private static async Task ReadAnnouncement(StreamReader reader, TaskCompletionSource<SessionAddress?> ready)
    {
        try
        {
            while (await reader.ReadLineAsync().ConfigureAwait(false) is string line)
            {
                if (!line.StartsWith("Open ", StringComparison.Ordinal)) continue;
                string second = await reader.ReadLineAsync().ConfigureAwait(false) ?? "";
                ready.TrySetResult(SessionAddress.Parse(line, second));
                break;
            }
            ready.TrySetResult(null);
            await reader.BaseStream.CopyToAsync(Stream.Null).ConfigureAwait(false);
        }
        catch (IOException) { ready.TrySetResult(null); }
        catch (ObjectDisposedException) { ready.TrySetResult(null); }
    }

    private static async Task<bool> ReadRefusal(StreamReader reader)
    {
        bool refused = false;
        try
        {
            while (await reader.ReadLineAsync().ConfigureAwait(false) is string line)
                refused |= line.StartsWith("REFUSED PlatformUnverifiable:", StringComparison.Ordinal);
        }
        catch (IOException) { }
        catch (ObjectDisposedException) { }
        return refused;
    }

    // False means the caller deliberately stopped this session.
    public async Task<bool> WaitForServerExitAsync()
    {
        var child = server;
        if (child == null) return false;
        await child.WaitForExitAsync();
        if (server != child) return false;
        server = null;
        child.Dispose();
        return true;
    }

    public async Task StopServerAsync()
    {
        var child = server;
        server = null;
        if (child == null) return;
        try { await StopAsync(child, interruptServer); }
        finally { child.Dispose(); }
    }

    public async Task CloseAsync()
    {
        closing = true;
        try
        {
            if (player != null) await StopAsync(player, child => child.CloseMainWindow());
        }
        finally { await StopServerAsync(); }
    }

    public static async Task StopAsync(Process child, Action<Process> ask, int timeoutMs = 4000)
    {
        if (child.HasExited) return;
        var exited = child.WaitForExitAsync();
        try { ask(child); }
        catch (System.ComponentModel.Win32Exception) { }
        catch (InvalidOperationException) { }
        try { await exited.WaitAsync(TimeSpan.FromMilliseconds(timeoutMs)); }
        catch (TimeoutException)
        {
            if (exited.IsCompleted) return;
            try { child.Kill(entireProcessTree: true); }
            catch (InvalidOperationException) { }
            await exited.WaitAsync(TimeSpan.FromSeconds(4));
        }
    }
}
