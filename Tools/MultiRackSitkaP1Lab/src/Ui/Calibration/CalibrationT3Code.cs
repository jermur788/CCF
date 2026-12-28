using System.Buffers.Binary;
using System.Diagnostics;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using SitkaP1.Core;

namespace SitkaP1.Ui.Calibration;

/// <summary>Whether the microphone or Build button works on this computer, and if not, why, in the owner's words.</summary>
internal sealed record CalibrationToolStatus(bool Available, string Status);

/// <summary>
/// The owner's installed T3 Code: its command (<c>~/.t3/bin/t3</c>, written by T3 Code itself), its program and its data
/// folder. The microphone uses its speech engine and voice model; the Build button starts one of its threads.
/// </summary>
internal sealed record T3Code(string Command, string Program, string DataFolder)
{
    internal static T3Code? Find(string? t3Folder)
    {
        if (string.IsNullOrEmpty(t3Folder)) return null;
        string? command = CalibrationExecutables.Find("t3", Path.Combine(t3Folder, "bin"));
        if (command is null) return null;
        try
        {
            var program = Regex.Match(CalibrationFileSeam.ReadSmallText(command), "^app='([^'\n]+)'$", RegexOptions.Multiline);
            return program.Success && File.Exists(program.Groups[1].Value)
                ? new T3Code(command, program.Groups[1].Value, Path.Combine(t3Folder, "userdata")) : null;
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException) { return null; }
    }
}

/// <summary>
/// Speech to text on this computer: runs <c>voice/host.mjs</c> (T3 Code's dictation script) with T3 Code's program and the
/// voice model already downloaded there. The recording goes to it through memory and is never written to disk. The speech
/// engine holds about 700 MB, so it starts with the microphone and stops after five unused minutes, or with the server
/// (its input closes).
/// </summary>
internal sealed class CalibrationVoice
{
    internal const int SampleRate = 16_000;
    internal const int MaxSeconds = 180;
    internal const int MaxBytes = SampleRate * sizeof(float) * (MaxSeconds + 5);
    private static readonly TimeSpan Idle = TimeSpan.FromMinutes(5), Patience = TimeSpan.FromMinutes(3);

    private readonly T3Code? t3;
    private readonly string script = Path.Combine(AppContext.BaseDirectory, "voice", "host.mjs");
    private readonly SemaphoreSlim gate = new(1, 1);
    private readonly Timer idle;
    private Process? host;

    internal CalibrationVoice(T3Code? t3)
    {
        this.t3 = t3;
        idle = new Timer(_ =>
        {
            if (!gate.Wait(0)) return;
            try { Stop(); }
            finally { gate.Release(); }
        });
    }

    internal CalibrationToolStatus Status() =>
        t3 is null ? new(false, "The microphone uses T3 Code's voice engine, and T3 Code was not found on this computer.")
        : Models().Speech is null ? new(false, "T3 Code has no voice model yet. Download one in T3 Code's voice settings, then try again.")
        : new(true, "Speak instead of typing. Your voice stays on this computer.");

    /// <summary>The words in a recording (16 kHz mono 32-bit float). An empty recording only gets the engine ready.</summary>
    internal async Task<string> TranscribeAsync(byte[] pcm)
    {
        var status = Status();
        if (!status.Available) throw new P1Refusal("VoiceUnavailable", status.Status);
        if (pcm.Length % sizeof(float) != 0) throw new P1Refusal("VoiceRefused", "the recording is not in the expected format");
        for (int i = 0; i < pcm.Length; i += sizeof(float))
            if (!(Math.Abs(BinaryPrimitives.ReadSingleLittleEndian(pcm.AsSpan(i))) <= 1))
                throw new P1Refusal("VoiceRefused", "the recording is not in the expected format");
        if (!await gate.WaitAsync(Patience)) throw new P1Refusal("VoiceBusy", "the voice engine is still busy with the last recording");
        try
        {
            using var limit = new CancellationTokenSource(Patience);
            if (host is null or { HasExited: true }) await StartAsync(limit.Token);
            if (pcm.Length == 0) return "";
            var size = new byte[sizeof(int)];
            BinaryPrimitives.WriteInt32LittleEndian(size, pcm.Length);
            var input = host!.StandardInput.BaseStream;
            await input.WriteAsync(size, limit.Token);
            await input.WriteAsync(pcm, limit.Token);
            await input.FlushAsync(limit.Token);
            using var reply = await AnswerAsync(limit.Token);
            return reply.RootElement.GetProperty("text").GetString() ?? "";
        }
        catch (Exception error) when (error is IOException or InvalidOperationException or OperationCanceledException or JsonException
            or KeyNotFoundException or System.ComponentModel.Win32Exception)
        {
            Stop(); // an engine that failed once is not trusted with the next recording
            throw new P1Refusal("VoiceFailed", "the voice engine could not turn that into text; please try again");
        }
        finally
        {
            idle.Change(Idle, Timeout.InfiniteTimeSpan);
            gate.Release();
        }
    }

    private async Task StartAsync(CancellationToken cancel)
    {
        Stop();
        var (speech, silence) = Models();
        var start = CalibrationProcess.Start(t3!.Program);
        start.ArgumentList.Add(script);
        start.ArgumentList.Add(speech!);
        if (silence is not null) start.ArgumentList.Add(silence);
        start.Environment["ELECTRON_RUN_AS_NODE"] = "1";
        host = Process.Start(start);
        host!.ErrorDataReceived += (_, _) => { }; // read so that it cannot fill up; it may hold paths, so it is not shown
        host.BeginErrorReadLine();
        using var ready = await AnswerAsync(cancel);
        ready.RootElement.GetProperty("ready");
    }

    private async Task<JsonDocument> AnswerAsync(CancellationToken cancel) =>
        JsonDocument.Parse(await host!.StandardOutput.ReadLineAsync(cancel) ?? throw new IOException("the voice engine stopped"));

    private void Stop()
    {
        if (host is null) return;
        CalibrationProcess.Kill(host);
        host.Dispose();
        host = null;
    }

    // T3 Code keeps its models in one folder: the small silence filter ("vad") and the speech models. The newest wins.
    private (string? Speech, string? Silence) Models()
    {
        try
        {
            var files = new DirectoryInfo(Path.Combine(t3!.DataFolder, "speech", "models")).GetFiles("*.gguf")
                .OrderByDescending(f => f.LastWriteTimeUtc).Select(f => f.FullName).ToArray();
            bool Vad(string file) => Path.GetFileName(file).Contains("vad", StringComparison.OrdinalIgnoreCase);
            return (files.FirstOrDefault(f => !Vad(f)), files.FirstOrDefault(Vad));
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException) { return (null, null); }
    }
}

/// <summary>
/// The Build button: hands a change the owner has agreed in the chat to a separate Claude, as a T3 Code thread in its own
/// worktree and branch. It starts only from the owner's own button press; the chat assistant has no way to reach it. The
/// project folder and the commit this copy was built from come from the launcher (<see cref="ProjectVariable"/>,
/// <see cref="BaseVariable"/>), so a copy without them simply has no Build button.
/// </summary>
internal sealed class CalibrationBuilder(T3Code? t3, string? project, string? baseCommit)
{
    internal const string ProjectVariable = "CCF_BUILD_PROJECT";
    internal const string BaseVariable = "CCF_BUILD_BASE";
    internal const int MaxRequestChars = 5000;
    private const string Provider = "claudeAgent", Model = "claude-opus-5-6";
    private static readonly string Brief = ReadBrief();
    private readonly SemaphoreSlim gate = new(1, 1);

    internal CalibrationToolStatus Status() =>
        t3 is null ? new(false, "Build this hands the work to T3 Code, and T3 Code was not found on this computer.")
        : !Directory.Exists(project) || !Regex.IsMatch(baseCommit ?? "", "^[0-9a-f]{40}$")
            ? new(false, "Build this is not set up on this computer.")
        : new(true, "Hand this change to a separate Claude in T3 Code");

    /// <summary>Starts the thread and returns its title. <paramref name="background"/> is the chat so far.</summary>
    internal async Task<string> StartAsync(string request, string background)
    {
        var status = Status();
        if (!status.Available) throw new P1Refusal("BuildUnavailable", status.Status);
        request = request.Trim();
        if (request.Length is 0 or > MaxRequestChars) throw new P1Refusal("BuildRequestInvalid", "say what to build in 1-5000 characters");
        if (!await gate.WaitAsync(0)) throw new P1Refusal("BuildBusy", "the last build is still being handed over");
        try
        {
            string title = Title(request);
            string branch = FormattableString.Invariant($"feat/workbench-build-{DateTime.UtcNow:yyyyMMdd-HHmmss}");
            string[] arguments = ["thread", "start", "--json", "--title", title, "--provider", Provider, "--model", Model,
                "--worktree", baseCommit!, "--branch", branch, project!, "-"];
            // Not tied to the page: closing the tab must not leave a half-started thread.
            var result = await CalibrationProcess.RunAsync(t3!.Command, arguments,
                Brief + "\n## What the owner asked for\n\n" + request + "\n\n" + background, TimeSpan.FromMinutes(2), CancellationToken.None);
            if (result.TimedOut) throw new P1Refusal("BuildUnclear", "T3 Code did not answer in time. Look in T3 Code for \"" + title + "\" before trying again");
            if (result.ExitCode != 0) throw new P1Refusal("BuildFailed", "T3 Code did not start the work. Check that T3 Code is open, then try again");
            return title;
        }
        catch (Exception error) when (error is IOException or System.ComponentModel.Win32Exception)
        {
            throw new P1Refusal("BuildFailed", "T3 Code did not start the work. Check that T3 Code is open, then try again");
        }
        finally { gate.Release(); }
    }

    private static string Title(string request)
    {
        string line = request.Split('\n').Select(l => Regex.Replace(l, @"[^\p{L}\p{N} .,'()/-]+", "").Trim()).FirstOrDefault(l => l.Length > 0) ?? "change";
        return "Workbench: " + (line.Length <= 60 ? line : line[..60].TrimEnd() + "…");
    }

    private static string ReadBrief()
    {
        using var stream = typeof(CalibrationBuilder).Assembly.GetManifestResourceStream("SitkaP1.Ui.Calibration.builder-brief.md")!;
        return new StreamReader(stream, Encoding.UTF8).ReadToEnd();
    }
}
