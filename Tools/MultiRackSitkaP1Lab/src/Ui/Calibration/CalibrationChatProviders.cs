using System.Diagnostics;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace SitkaP1.Ui.Calibration;

/// <summary>One model the browser may pick for one provider (the server's allow-list).</summary>
internal sealed record CalibrationModelOption(string Id, string Label);

/// <summary>What the page shows about one chat route. Never carries a key or a raw provider message.</summary>
internal sealed record CalibrationProviderInfo(string Id, string Label, string Kind, bool Available, string Status,
    IReadOnlyList<CalibrationModelOption> Models);

/// <summary>One turn of the server-side conversation ("user" or "assistant"); Screen: sent with a picture of the workbench.</summary>
internal sealed record CalibrationChatTurn(string Role, string Text, bool Screen = false);

/// <summary>A chat failure whose message is safe to show (no key, no raw provider body, no path).</summary>
internal sealed class CalibrationChatException(string safeMessage) : Exception(safeMessage);

/// <summary>
/// One chat route. Implementations never run commands for the model: the API routes are plain HTTPS text calls, and the CLI
/// route can only read the stand read-out and the simulator's source code (see <see cref="ClaudeCliChatProvider"/>).
/// </summary>
internal interface ICalibrationChatProvider
{
    string Id { get; }

    CalibrationProviderInfo Describe();

    /// <summary>How long one answer may take.</summary>
    TimeSpan Timeout => CalibrationChatLimits.Timeout;

    /// <summary>True when the route can look things up in the stand files; the others get an empty set.</summary>
    bool ReadsFiles => false;

    /// <summary>Sends the fixed instructions, the live context block and the conversation; returns the reply text. <paramref name="screen"/> is
    /// a JPEG of the workbench as the owner saw it when sending the last message, or null.</summary>
    Task<string> SendAsync(string modelId, string instructions, string context, IReadOnlyList<CalibrationChatTurn> turns,
        IReadOnlyDictionary<string, string> files, byte[]? screen, CancellationToken cancel);
}

/// <summary>Shared limits of every route.</summary>
internal static class CalibrationChatLimits
{
    internal const int MaxReplyChars = 8_000;
    internal const int MaxResponseBytes = 1_048_576;
    internal static readonly TimeSpan Timeout = TimeSpan.FromSeconds(120);
    /// <summary>A route that looks things up takes several steps.</summary>
    internal static readonly TimeSpan LookupTimeout = TimeSpan.FromMinutes(5);
    internal const int MaxOutputTokens = 1_500;
}

// ------------------------------------------------------------------------------------------------ Anthropic API

/// <summary>The Anthropic Messages API, offered only when ANTHROPIC_API_KEY is set. The key never leaves this class.</summary>
internal sealed class AnthropicChatProvider : ICalibrationChatProvider
{
    internal static readonly IReadOnlyList<CalibrationModelOption> Models = Array.AsReadOnly(new CalibrationModelOption[]
    {
        new("claude-sonnet-5-6", "Claude Sonnet 5.6"),
        new("claude-opus-5-6", "Claude Opus 5.6"),
        new("claude-haiku-5-5", "Claude Haiku 5.5"),
        new("claude-fable-5-2", "Claude Fable 5.2"),
    });

    private readonly string? key;
    private readonly Uri endpoint;
    private readonly HttpClient http;

    internal AnthropicChatProvider(string? key, Uri endpoint, HttpClient http)
    {
        this.key = string.IsNullOrWhiteSpace(key) ? null : key.Trim();
        this.endpoint = endpoint;
        this.http = http;
    }

    public string Id => "anthropic-api";

    public CalibrationProviderInfo Describe() => key is null
        ? new(Id, "Anthropic API", "api", false, "Set ANTHROPIC_API_KEY on the server to use the Anthropic API.", Array.Empty<CalibrationModelOption>())
        : new(Id, "Anthropic API", "api", true, "API key set on the server (never sent to the page).", Models);

    public async Task<string> SendAsync(string modelId, string instructions, string context,
        IReadOnlyList<CalibrationChatTurn> turns, IReadOnlyDictionary<string, string> files, byte[]? screen, CancellationToken cancel)
    {
        if (key is null) throw new CalibrationChatException("The Anthropic API is not configured on this server.");
        var body = new JsonObject
        {
            ["model"] = modelId,
            ["max_tokens"] = CalibrationChatLimits.MaxOutputTokens,
            ["system"] = instructions + "\n\n" + context,
            ["messages"] = CalibrationHttp.Messages(turns, screen, "text", data => new JsonObject
            {
                ["type"] = "image",
                ["source"] = new JsonObject { ["type"] = "base64", ["media_type"] = "image/jpeg", ["data"] = data },
            }),
        };
        using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(endpoint, "v1/messages"))
        {
            Content = new StringContent(body.ToJsonString(), Encoding.UTF8, "application/json"),
        };
        request.Headers.Add("x-api-key", key);
        request.Headers.Add("anthropic-version", "2023-06-01");
        using var json = await CalibrationHttp.SendAsync(http, request, "Anthropic API", cancel);
        var text = new StringBuilder();
        if (json.RootElement.TryGetProperty("content", out var content) && content.ValueKind == JsonValueKind.Array)
            foreach (var block in content.EnumerateArray())
                if (block.TryGetProperty("type", out var type) && type.GetString() == "text" && block.TryGetProperty("text", out var t))
                    text.Append(t.GetString());
        if (text.Length == 0) throw new CalibrationChatException("The Anthropic API returned no text.");
        return text.ToString();
    }
}

// ------------------------------------------------------------------------------------------------ OpenAI API

/// <summary>The OpenAI Responses API, offered only when OPENAI_API_KEY is set. The key never leaves this class.</summary>
internal sealed class OpenAiChatProvider : ICalibrationChatProvider
{
    internal static readonly IReadOnlyList<CalibrationModelOption> Models = Array.AsReadOnly(new CalibrationModelOption[]
    {
        new("gpt-6.3-astra", "GPT-6.3 Astra"),
        new("gpt-6.2-sol", "GPT-6.2 Sol"),
        new("gpt-6.1-terra", "GPT-6.1 Terra"),
    });

    private readonly string? key;
    private readonly Uri endpoint;
    private readonly HttpClient http;

    internal OpenAiChatProvider(string? key, Uri endpoint, HttpClient http)
    {
        this.key = string.IsNullOrWhiteSpace(key) ? null : key.Trim();
        this.endpoint = endpoint;
        this.http = http;
    }

    public string Id => "openai-api";

    public CalibrationProviderInfo Describe() => key is null
        ? new(Id, "OpenAI API", "api", false, "Set OPENAI_API_KEY on the server to use the OpenAI API.", Array.Empty<CalibrationModelOption>())
        : new(Id, "OpenAI API", "api", true, "API key set on the server (never sent to the page).", Models);

    public async Task<string> SendAsync(string modelId, string instructions, string context,
        IReadOnlyList<CalibrationChatTurn> turns, IReadOnlyDictionary<string, string> files, byte[]? screen, CancellationToken cancel)
    {
        if (key is null) throw new CalibrationChatException("The OpenAI API is not configured on this server.");
        var body = new JsonObject
        {
            ["model"] = modelId,
            ["instructions"] = instructions + "\n\n" + context,
            ["max_output_tokens"] = CalibrationChatLimits.MaxOutputTokens,
            ["store"] = false,
            ["input"] = CalibrationHttp.Messages(turns, screen, "input_text", data => new JsonObject
            {
                ["type"] = "input_image",
                ["image_url"] = "data:image/jpeg;base64," + data,
            }),
        };
        using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(endpoint, "v1/responses"))
        {
            Content = new StringContent(body.ToJsonString(), Encoding.UTF8, "application/json"),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", key);
        using var json = await CalibrationHttp.SendAsync(http, request, "OpenAI API", cancel);
        var text = new StringBuilder();
        if (json.RootElement.TryGetProperty("output", out var output) && output.ValueKind == JsonValueKind.Array)
            foreach (var item in output.EnumerateArray())
                if (item.TryGetProperty("content", out var content) && content.ValueKind == JsonValueKind.Array)
                    foreach (var part in content.EnumerateArray())
                        if (part.TryGetProperty("type", out var type) && type.GetString() == "output_text" && part.TryGetProperty("text", out var t))
                            text.Append(t.GetString());
        if (text.Length == 0) throw new CalibrationChatException("The OpenAI API returned no text.");
        return text.ToString();
    }
}

/// <summary>Bounded HTTPS exchange: status only on failure (a provider body is never passed through), capped body size.</summary>
internal static class CalibrationHttp
{
    /// <summary>The conversation as API messages; the picture goes in front of the last (the owner's) message.</summary>
    internal static JsonArray Messages(IReadOnlyList<CalibrationChatTurn> turns, byte[]? screen, string textType, Func<string, JsonObject> image)
    {
        var messages = new JsonArray(turns.Select(t => (JsonNode)new JsonObject { ["role"] = t.Role, ["content"] = t.Text }).ToArray());
        if (screen is not null)
            messages[^1]!["content"] = new JsonArray(image(Convert.ToBase64String(screen)), new JsonObject { ["type"] = textType, ["text"] = turns[^1].Text });
        return messages;
    }

    internal static async Task<JsonDocument> SendAsync(HttpClient http, HttpRequestMessage request, string name, CancellationToken cancel)
    {
        HttpResponseMessage response;
        try
        {
            response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancel);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException)
        {
            throw new CalibrationChatException("The " + name + " could not be reached or did not answer in time.");
        }
        using (response)
        {
            if (!response.IsSuccessStatusCode)
                throw new CalibrationChatException("The " + name + " refused the request (HTTP " + (int)response.StatusCode + ").");
            await using var stream = await response.Content.ReadAsStreamAsync(cancel);
            using var copy = new MemoryStream();
            var buffer = new byte[16_384];
            int read;
            while ((read = await stream.ReadAsync(buffer, cancel)) > 0)
            {
                if (copy.Length + read > CalibrationChatLimits.MaxResponseBytes)
                    throw new CalibrationChatException("The " + name + " reply was too large.");
                copy.Write(buffer, 0, read);
            }
            try { return JsonDocument.Parse(copy.ToArray()); }
            catch (JsonException) { throw new CalibrationChatException("The " + name + " reply was not readable."); }
        }
    }
}

// ------------------------------------------------------------------------------------------------ local CLI routes

/// <summary>Finds an executable on PATH without running it.</summary>
internal static class CalibrationExecutables
{
    internal static string? Find(string name, string? pathVariable)
    {
        var names = OperatingSystem.IsWindows() ? new[] { name + ".exe", name + ".cmd" } : new[] { name };
        foreach (string dir in (pathVariable ?? "").Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries))
        {
            if (!Path.IsPathFullyQualified(dir)) continue;
            foreach (string candidate in names)
            {
                string full = Path.Combine(dir, candidate);
                try
                {
                    if (!File.Exists(full)) continue;
                    if (!OperatingSystem.IsWindows() &&
                        (File.GetUnixFileMode(full) & (UnixFileMode.UserExecute | UnixFileMode.GroupExecute | UnixFileMode.OtherExecute)) == 0)
                        continue;
                    return full;
                }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
        }
        return null;
    }
}

/// <summary>The outcome of one bounded child process run.</summary>
internal sealed record CalibrationProcessResult(int ExitCode, string StdOut, bool TimedOut, bool Truncated);

/// <summary>
/// Runs one CLI child with an argument list (never a shell string), its prompt on stdin, a minimal allow-listed
/// environment (no API keys), a temporary working directory of its own, a timeout, an output cap and a process-tree kill.
/// </summary>
internal static class CalibrationProcess
{
    internal const int MaxOutputChars = 65_536;
    internal const string ScreenFile = "screen.jpg";

    // Only these variables reach a child; every *_API_KEY, token and the rest of the server's environment is dropped.
    private static readonly string[] AllowedEnvironment = { "HOME", "USER", "LOGNAME", "PATH", "LANG", "LC_ALL", "TZ", "XDG_CONFIG_HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "SystemRoot" };

    internal static async Task<CalibrationProcessResult> RunAsync(string executable, IReadOnlyList<string> arguments, string stdin,
        TimeSpan timeout, CancellationToken cancel, IReadOnlyDictionary<string, string>? files = null, byte[]? screen = null)
    {
        var workDir = CalibrationFileSeam.CreateCliWorkFolder();
        var start = Start(executable);
        start.WorkingDirectory = workDir.FullName;
        foreach (string arg in arguments) start.ArgumentList.Add(arg);
        start.Environment["TMPDIR"] = workDir.FullName;
        start.Environment["TERM"] = "dumb";
        start.Environment["NO_COLOR"] = "1";
        start.Environment["CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC"] = "1";
        start.Environment["DISABLE_AUTOUPDATER"] = "1";

        using var process = new Process { StartInfo = start };
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancel);
        limit.CancelAfter(timeout);
        var output = new StringBuilder();
        bool truncated = false, timedOut = false;
        try
        {
            if (files is not null) CalibrationFileSeam.WriteWorkFiles(workDir, files);
            if (screen is not null) CalibrationFileSeam.WriteNewFile(Path.Combine(workDir.FullName, ScreenFile), screen);
            process.Start();
            var stderr = Drain(process.StandardError, null, limit.Token);
            var stdout = Drain(process.StandardOutput, output, limit.Token, () =>
            {
                truncated = true;
                Kill(process);
            });
            await process.StandardInput.WriteAsync(stdin.AsMemory(), limit.Token);
            process.StandardInput.Close();
            try
            {
                await process.WaitForExitAsync(limit.Token);
                await Task.WhenAll(stdout, stderr);
            }
            catch (OperationCanceledException)
            {
                timedOut = !cancel.IsCancellationRequested;
                Kill(process);
                if (!timedOut) throw;
            }
            return new CalibrationProcessResult(process.HasExited ? process.ExitCode : -1, output.Replace(workDir.FullName + Path.DirectorySeparatorChar, "").ToString(), timedOut, truncated);
        }
        finally
        {
            Kill(process);
            CalibrationFileSeam.DeleteCliWorkFolder(workDir);
        }
    }

    /// <summary>A child with all its pipes redirected and only the allow-listed environment.</summary>
    internal static ProcessStartInfo Start(string executable)
    {
        var start = new ProcessStartInfo(executable)
        {
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
            CreateNoWindow = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8,
        };
        start.Environment.Clear();
        foreach (string name in AllowedEnvironment)
            if (Environment.GetEnvironmentVariable(name) is { Length: > 0 } value) start.Environment[name] = value;
        return start;
    }

    private static async Task Drain(StreamReader reader, StringBuilder? into, CancellationToken cancel, Action? overflow = null)
    {
        var buffer = new char[4096];
        int read, total = 0;
        while ((read = await reader.ReadAsync(buffer.AsMemory(), cancel)) > 0)
        {
            total += read;
            if (into is null) continue;
            if (total > MaxOutputChars)
            {
                overflow?.Invoke();
                return;
            }
            into.Append(buffer, 0, read);
        }
    }

    internal static void Kill(Process process)
    {
        try { if (!process.HasExited) process.Kill(entireProcessTree: true); }
        catch (InvalidOperationException) { }
        catch (System.ComponentModel.Win32Exception) { }
    }
}

/// <summary>
/// The local <c>claude</c> CLI (Claude Code), offered only when it is on PATH and <c>claude auth status</c> reports a
/// signed-in claude.ai subscription. Every call runs <c>claude -p</c> with only the read-only Read, Grep and Glob tools. In
/// <c>dontAsk</c> mode they reach just the call's temporary folder (the stand read-out and the picture of the workbench) and the simulator's source folder;
/// anything else on the computer is refused, links included. There is no shell, web or editing tool,
/// no MCP servers (<c>--strict-mcp-config</c>), no user/project/local settings (<c>--setting-sources ""</c>, so a host
/// setting that bypasses permissions is never loaded), <c>--permission-mode dontAsk</c>, no slash commands, no saved
/// session, a fixed system prompt, the prompt on stdin, and the bounded runner above (no API keys in its environment).
/// </summary>
internal sealed class ClaudeCliChatProvider : ICalibrationChatProvider
{
    // Models checked by hand through this route on this host (HANDOFF.md); others are refused.
    internal static readonly IReadOnlyList<CalibrationModelOption> Models = Array.AsReadOnly(new CalibrationModelOption[]
    {
        new("claude-sonnet-5-6", "Claude Sonnet 5.6"),
        new("claude-opus-5-6", "Claude Opus 5.6"),
        new("claude-haiku-5-5", "Claude Haiku 5.5"),
    });

    private readonly string? executable;
    private readonly string? source;
    private readonly object sync = new();
    private (DateTime At, CalibrationProviderInfo Info)? cached;

    internal ClaudeCliChatProvider(string? executable, string? source) => (this.executable, this.source) = (executable, source);

    public string Id => "claude-cli";

    public TimeSpan Timeout => CalibrationChatLimits.LookupTimeout;

    public bool ReadsFiles => true;

    internal static IReadOnlyList<string> Arguments(string modelId, string instructions, string? source) =>
    [
        "-p", "--model", modelId, "--output-format", "text",
        "--tools", "Read,Grep,Glob", .. source is null ? [] : new[] { "--add-dir", source }, "--strict-mcp-config", "--setting-sources", "", "--permission-mode", "dontAsk",
        "--disable-slash-commands", "--no-session-persistence", "--system-prompt", instructions + CalibrationContext.FileInstructions(source),
    ];

    public CalibrationProviderInfo Describe()
    {
        lock (sync)
        {
            if (cached is { } c && DateTime.UtcNow - c.At < TimeSpan.FromMinutes(5)) return c.Info;
        }
        var info = Probe();
        lock (sync) cached = (DateTime.UtcNow, info);
        return info;
    }

    private CalibrationProviderInfo Probe()
    {
        const string label = "Local claude CLI";
        if (executable is null)
            return new(Id, label, "cli", false, "claude was not found on PATH.", Array.Empty<CalibrationModelOption>());
        CalibrationProcessResult result;
        try
        {
            result = CalibrationProcess.RunAsync(executable, new[] { "auth", "status", "--json" }, "", TimeSpan.FromSeconds(15),
                CancellationToken.None).GetAwaiter().GetResult();
        }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception or IOException or InvalidOperationException)
        {
            return new(Id, label, "cli", false, "claude was found but could not be started.", Array.Empty<CalibrationModelOption>());
        }
        bool signedIn = false;
        string method = "";
        try
        {
            using var json = JsonDocument.Parse(result.StdOut);
            signedIn = json.RootElement.TryGetProperty("loggedIn", out var l) && l.ValueKind == JsonValueKind.True;
            method = json.RootElement.TryGetProperty("authMethod", out var m) ? m.GetString() ?? "" : "";
        }
        catch (JsonException) { }
        // Only the two fields above are read; the rest of the status (account details) is never kept or shown.
        if (!signedIn)
            return new(Id, label, "cli", false, "claude was found but is not signed in (run `claude auth login`).", Array.Empty<CalibrationModelOption>());
        if (method != "claude.ai")
            return new(Id, label, "cli", false, "claude is signed in without a claude.ai subscription; this route only uses a subscription sign-in.", Array.Empty<CalibrationModelOption>());
        return new(Id, label, "cli", true, "Signed in with a claude.ai subscription; can read every tree" + (source is null ? "" : " and the simulator's source code") + ", and nothing else on this computer.", Models);
    }

    public async Task<string> SendAsync(string modelId, string instructions, string context,
        IReadOnlyList<CalibrationChatTurn> turns, IReadOnlyDictionary<string, string> files, byte[]? screen, CancellationToken cancel)
    {
        if (executable is null) throw new CalibrationChatException("The local claude CLI is not available.");
        var prompt = new StringBuilder();
        prompt.Append(context).Append("\n\n<conversation>\n");
        foreach (var turn in turns)
            prompt.Append(turn.Role == "user" ? "Owner: " : "Assistant: ").Append(turn.Text).Append("\n\n");
        prompt.Append("</conversation>\n\n").Append(screen is null ? "No picture of the owner's screen came with the last message.\n"
            : "What the owner had on screen when sending the last message is in " + CalibrationProcess.ScreenFile + ": Read it before you answer.\n")
            .Append("Reply to the owner's last message as the Assistant.");
        CalibrationProcessResult result;
        try
        {
            result = await CalibrationProcess.RunAsync(executable, Arguments(modelId, instructions, source), prompt.ToString(),
                Timeout, cancel, files, screen);
        }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception or IOException or InvalidOperationException)
        {
            throw new CalibrationChatException("The local claude CLI could not be started.");
        }
        if (result.TimedOut) throw new CalibrationChatException("The local claude CLI did not answer in time.");
        if (result.Truncated) throw new CalibrationChatException("The local claude CLI reply was too long.");
        if (result.ExitCode != 0) throw new CalibrationChatException("The local claude CLI did not answer (exit code " + result.ExitCode + ").");
        string reply = result.StdOut.Trim();
        if (source is not null) reply = reply.Replace(source + Path.DirectorySeparatorChar, "", StringComparison.Ordinal).Replace(source, "source", StringComparison.Ordinal);
        if (reply.Length == 0) throw new CalibrationChatException("The local claude CLI returned no text.");
        return reply;
    }
}

/// <summary>
/// The local <c>codex</c> CLI is detected but never offered: <c>codex exec</c> has no switch that removes its shell and
/// file-reading tools (its read-only sandbox still lets the model run commands and read files), so it cannot meet the
/// workbench's no-commands, no-files rule.
/// </summary>
internal sealed class CodexCliChatProvider(string? executable) : ICalibrationChatProvider
{
    public string Id => "codex-cli";

    public CalibrationProviderInfo Describe() => executable is null
        ? new(Id, "Local codex CLI", "cli", false, "codex was not found on PATH.", Array.Empty<CalibrationModelOption>())
        : new(Id, "Local codex CLI", "cli", false,
            "codex is installed but not offered: codex exec cannot switch off its shell and file tools (a read-only sandbox still runs commands and reads files).",
            Array.Empty<CalibrationModelOption>());

    public Task<string> SendAsync(string modelId, string instructions, string context, IReadOnlyList<CalibrationChatTurn> turns,
        IReadOnlyDictionary<string, string> files, byte[]? screen, CancellationToken cancel) => throw new CalibrationChatException("The local codex CLI is not offered by this workbench.");
}

/// <summary>
/// TEST ONLY: registered solely when SITKAP1_CALIBRATION_TEST_MODE=mock-chat-provider is set for the server process, so it
/// is never reachable in normal use. It makes no call; it reports what context it received and echoes the planted test
/// secret, so the tests can prove that the server scrubs it.
/// </summary>
internal sealed class MockChatProvider(string? plantedSecret) : ICalibrationChatProvider
{
    public string Id => "mock";

    public CalibrationProviderInfo Describe() => new(Id, "Test mock (no network)", "mock", true,
        "Test mode only: answers locally without any model.", new[] { new CalibrationModelOption("mock-echo", "Mock echo") });

    public Task<string> SendAsync(string modelId, string instructions, string context, IReadOnlyList<CalibrationChatTurn> turns,
        IReadOnlyDictionary<string, string> files, byte[]? screen, CancellationToken cancel)
    {
        var sections = context.Split('\n').Where(l => l.StartsWith("## ", StringComparison.Ordinal)).Select(l => l[3..].Trim());
        string selected = context.Split('\n').FirstOrDefault(l => l.StartsWith("## Selected tree", StringComparison.Ordinal)) ?? "";
        return Task.FromResult("MOCK REPLY (no model was called). Context sections: " + string.Join(" | ", sections) +
            ". " + selected + ". Turns: " + turns.Count + ". Instructions mention honesty: " +
            instructions.Contains("never invent numbers", StringComparison.Ordinal) + ". Screen: " + (screen is null ? "none" : screen.Length + " bytes") + ". Echo of a server secret: " + (plantedSecret ?? "none") + ".");
    }
}
