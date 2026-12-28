using System.Globalization;
using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using SitkaP1.Core;
using SitkaP1.Core.Calibration;

namespace SitkaP1.Ui.Calibration;

/// <summary>One step of the "What just changed" log.</summary>
internal sealed record CalibrationLogEntry(int Number, string Action, string Headline, int CropCandidatesBefore,
    int CropCandidatesAfter, int HabitatCandidatesBefore, int HabitatCandidatesAfter, string ExtendStatusBefore,
    string ExtendStatusAfter, int EntryCount);

/// <summary>The small summary behind the page's live-context indicator.</summary>
internal sealed record CalibrationLiveContext(string StandId, string StandTitle, string? SelectedLabel, string? CompareLabel,
    string? LatestChange, int TagCount, int CropMarks, int HabitatMarks, int PendingFells, int ChatTurns, string ExtendStatus,
    bool WhatIf = false, IReadOnlyList<string>? WhatIfValues = null);

/// <summary>Everything the page needs after a load or change.</summary>
internal sealed record CalibrationStatePayload(CalibrationSnapshot Snapshot, ExtendExplanation Extend, DeltaSummary? LatestDelta,
    IReadOnlyList<CalibrationLogEntry> Log, IReadOnlyList<CalibrationTag> Tags, string? SelectedTreeId, string? CompareA,
    string? CompareB, CalibrationLiveContext Live, string CasebookFolder, IReadOnlyList<CalibrationChatTurn> Chat,
    CalibrationTuningState Tuning, RulesComparison VsLive, long TuningSeq, bool Stale = false);

internal sealed record CalibrationStandInfo(string Id, string Title, string Description, bool Active);

internal sealed record CalibrationProvidersPayload(IReadOnlyList<CalibrationProviderInfo> Providers, bool AnyAvailable,
    string Fallback, CalibrationToolStatus Voice, CalibrationToolStatus Build);

internal sealed record CalibrationContextPayload(string Instructions, string Context, string Conversation, string Bundle,
    CalibrationLiveContext Live);

/// <summary>
/// The Calibration Workbench's own state, held entirely apart from the player's /multi session and saves: one in-memory
/// workbench stand (built fresh from its catalog recipe), the owner's tags, the change log and the chat thread. Every
/// stand read and change runs under one lock; chat model calls run outside it, one at a time.
/// </summary>
internal sealed class CalibrationService
{
    internal const string TestModeVariable = "SITKAP1_CALIBRATION_TEST_MODE";
    internal const string MockMode = "mock-chat-provider";
    internal const int MaxTags = 200;
    internal const int MaxNoteChars = 200;
    internal const int MaxMessageChars = 5000;
    internal const int MaxScreenBytes = 4 * 1024 * 1024;
    internal const int MaxChatTurns = 24;
    internal const int MaxLog = 40;
    internal const string Fallback =
        "No chat model is available. Set ANTHROPIC_API_KEY / OPENAI_API_KEY for the server, or sign in to the local claude CLI. " +
        "Copy Context Bundle always works: paste it into any assistant.";

    internal static readonly IReadOnlyDictionary<string, string> TagTexts = new Dictionary<string, string>(StringComparer.Ordinal)
    {
        ["should-be-crop"] = "Should be Crop",
        ["should-not-be-crop"] = "Should not be Crop",
        ["should-be-habitat"] = "Should be Habitat",
    };

    private static readonly JsonSerializerOptions CasebookJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true,
        NumberHandling = JsonNumberHandling.AllowNamedFloatingPointLiterals,
        Converters = { new JsonStringEnumConverter() },
    };

    private readonly object sync = new();
    private readonly SemaphoreSlim chatGate = new(1, 1);
    private readonly ICalibrationStandCatalog catalog;
    private readonly IReadOnlyList<ICalibrationChatProvider> providers;
    private readonly CalibrationSecrets secrets;
    private readonly CalibrationCasebook casebook;
    private readonly CalibrationStandFiles standFiles = new();

    private CalibrationWorkbench? workbench;
    private readonly List<CalibrationTag> tags = new();
    private readonly List<CalibrationLogEntry> log = new();
    private readonly List<CalibrationChatTurn> chat = new();
    private (string Id, byte[] Jpeg)? screen;
    private DeltaSummary? latest;
    private string? selected;
    private string? compareA;
    private string? compareB;
    private int nextTag = 1;
    private int nextLog = 1;
    // The What-If request ordering: a page sends a random client token per load and a rising sequence number; an older number
    // from the same page is ignored (the current state is returned, marked stale), so out-of-order replies never win.
    private string? tuningClient;
    private long tuningSeq;
    // The game page shown on this stand (PlayerApi.CalibrationGame.cs): told whenever the stand is rebuilt. The candidate
    // rules it must use are published without the lock, because it reads them while holding its own.
    private Action<CalibrationWorkbench>? standReplaced;
    private volatile CandidateRuleTuning gameTuning = CandidateRuleTuning.Live;

    internal CalibrationService(ICalibrationStandCatalog catalog, IReadOnlyList<ICalibrationChatProvider> providers,
        CalibrationSecrets secrets, CalibrationCasebook casebook)
    {
        this.catalog = catalog;
        this.providers = providers;
        this.secrets = secrets;
        this.casebook = casebook;
    }

    /// <summary>
    /// The real configuration: keys and the casebook folder from the server's own environment. The mock provider and the
    /// loopback-only endpoint overrides exist only when <see cref="TestModeVariable"/> is set to <see cref="MockMode"/>.
    /// </summary>
    internal static CalibrationService FromEnvironment()
    {
        string? Env(string name) => Environment.GetEnvironmentVariable(name);
        bool testMode = string.Equals(Env(TestModeVariable), MockMode, StringComparison.Ordinal);
        // Trimmed once, so the providers and the scrubber see exactly the same key.
        string? Key(string name) => Env(name)?.Trim() is { Length: > 0 } key ? key : null;
        string? anthropicKey = Key("ANTHROPIC_API_KEY");
        string? openAiKey = Key("OPENAI_API_KEY");
        var anthropicUrl = new Uri("https://api.anthropic.com/");
        var openAiUrl = new Uri("https://api.openai.com/");
        string? cliPath = Env("PATH");
        if (testMode)
        {
            anthropicUrl = LoopbackOverride(Env("SITKAP1_CALIBRATION_TEST_ANTHROPIC_URL")) ?? anthropicUrl;
            openAiUrl = LoopbackOverride(Env("SITKAP1_CALIBRATION_TEST_OPENAI_URL")) ?? openAiUrl;
            if (Env("SITKAP1_CALIBRATION_TEST_CLI_PATH") is { } testPath) cliPath = testPath;
        }
        var http = new HttpClient(new SocketsHttpHandler { AllowAutoRedirect = false, UseCookies = false, UseProxy = !testMode })
        {
            Timeout = CalibrationChatLimits.Timeout,
        };
        var list = new List<ICalibrationChatProvider>
        {
            new AnthropicChatProvider(anthropicKey, anthropicUrl, http),
            new OpenAiChatProvider(openAiKey, openAiUrl, http),
            new ClaudeCliChatProvider(CalibrationExecutables.Find("claude", cliPath), CalibrationSource.Find(AppContext.BaseDirectory)),
            new CodexCliChatProvider(CalibrationExecutables.Find("codex", cliPath)),
        };
        string? planted = testMode ? Env("SITKAP1_CALIBRATION_TEST_PLANTED_SECRET") : null;
        if (testMode) list.Add(new MockChatProvider(planted));
        var secrets = new CalibrationSecrets(new[] { anthropicKey, openAiKey, planted });
        var casebook = new CalibrationCasebook(Env(CalibrationCasebook.FolderVariable), Env("HOME") ?? Env("USERPROFILE"));
        // A test never reaches the owner's real T3 Code: it must name a stand-in folder.
        var t3 = T3Code.Find(testMode ? Env("SITKAP1_CALIBRATION_TEST_T3_FOLDER") : Env("HOME") is { Length: > 0 } home ? Path.Combine(home, ".t3") : null);
        return new CalibrationService(CalibrationStandCatalog.Default(), list.AsReadOnly(), secrets, casebook)
        {
            Voice = new CalibrationVoice(t3),
            Builder = new CalibrationBuilder(t3, Env(CalibrationBuilder.ProjectVariable), Env(CalibrationBuilder.BaseVariable)),
        };
    }

    private static Uri? LoopbackOverride(string? text) =>
        Uri.TryCreate(text, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttp &&
        IPAddress.TryParse(uri.Host, out var ip) && IPAddress.IsLoopback(ip) ? uri : null;

    /// <summary>The What-If values the game page's candidate rings must use, or null for the live rules.</summary>
    internal CandidateRuleTuning? GameTuning => gameTuning.IsLive ? null : gameTuning;

    /// <summary>Hands the current stand to the game page now, and again every time it is rebuilt.</summary>
    internal void AttachGame(Action<CalibrationWorkbench> onStand)
    {
        lock (sync)
        {
            onStand(Workbench());
            standReplaced = onStand;
        }
    }

    // ------------------------------------------------------------------------------------------------ stand

    internal IReadOnlyList<CalibrationStandInfo> Stands()
    {
        lock (sync)
            return catalog.Stands.Select(s => new CalibrationStandInfo(s.Id, s.Title, s.Description,
                workbench?.Descriptor.Id == s.Id)).ToArray();
    }

    /// <summary>
    /// Loads a stand fresh (every mark cleared). Tags are kept only when the same stand is reloaded. The What-If values are kept
    /// on purpose, so one rule set can be tried on both stands; Reset to Live Rules clears them.
    /// </summary>
    internal CalibrationStatePayload StartSession(string standId)
    {
        lock (sync)
        {
            var descriptor = catalog.Find(standId)
                ?? throw new P1Refusal("CalibrationUnknownStand", "choose one of the listed calibration stands");
            bool sameStand = workbench?.Descriptor.Id == descriptor.Id;
            workbench = CalibrationWorkbench.Load(descriptor, workbench?.Tuning);
            standReplaced?.Invoke(workbench);
            if (!sameStand)
            {
                tags.Clear();
                nextTag = 1;
            }
            log.Clear();
            latest = null;
            selected = compareA = compareB = null;
            return StateLocked();
        }
    }

    internal CalibrationStatePayload State()
    {
        lock (sync) return StateLocked();
    }

    /// <summary>
    /// Sets the What-If values (an omitted slider takes its live value; no values at all is Reset to Live Rules). Validation is
    /// <see cref="CalibrationTuningCatalog.FromValues"/>: a refusal changes nothing. A request older than the newest one already
    /// applied for the same page (<paramref name="client"/>, <paramref name="seq"/>) changes nothing and gets the current state
    /// marked stale. The marks are kept; the latest change is cleared because its reasons were read under the old values.
    /// </summary>
    internal CalibrationStatePayload SetTuning(IReadOnlyDictionary<string, double> values, string? client, long? seq)
    {
        lock (sync)
        {
            var tuning = CalibrationTuningCatalog.FromValues(values);
            var wb = Workbench();
            if (client is not null && seq is { } n)
            {
                if (client == tuningClient && n <= tuningSeq) return StateLocked() with { Stale = true };
                tuningClient = client;
                tuningSeq = n;
            }
            if (tuning.Equals(wb.Tuning)) return StateLocked();
            var vs = wb.SetTuning(tuning);
            gameTuning = wb.Tuning;
            latest = null;
            string action = tuning.IsLive ? "Reset to Live Rules" : "What-If rules: " + string.Join("; ", vs.MovedTexts);
            string headline = vs.Active ? vs.Headline : F($"Back on the live rules: Crop candidates {vs.CropCandidatesLive}, Habitat candidates {vs.HabitatCandidatesLive}.");
            var entry = new CalibrationLogEntry(nextLog, action, headline, vs.CropCandidatesLive, vs.CropCandidatesWhatIf,
                vs.HabitatCandidatesLive, vs.HabitatCandidatesWhatIf, wb.Current.ExtendStatusText, wb.Current.ExtendStatusText,
                vs.Entries.Count);
            // A slider drag sends many values: consecutive What-If entries are folded into one line of the log.
            if (log.Count > 0 && IsRulesEntry(log[0])) log[0] = entry with { Number = log[0].Number };
            else
            {
                log.Insert(0, entry);
                nextLog++;
            }
            if (log.Count > MaxLog) log.RemoveRange(MaxLog, log.Count - MaxLog);
            return StateLocked();
        }
    }

    private static bool IsRulesEntry(CalibrationLogEntry entry) =>
        entry.Action.StartsWith("What-If rules", StringComparison.Ordinal) || entry.Action == "Reset to Live Rules";

    internal (DeltaSummary Delta, CalibrationStatePayload State) Mark(string action, string? treeId)
    {
        lock (sync)
        {
            var wb = Workbench();
            var kind = action switch
            {
                "crop" => CalibrationMutationKind.Crop,
                "habitat" => CalibrationMutationKind.Habitat,
                "fell" => CalibrationMutationKind.PendingFell,
                "clear" => CalibrationMutationKind.Clear,
                "reset" => CalibrationMutationKind.Reset,
                _ => throw new P1Refusal("CalibrationActionUnknown", "action must be crop, habitat, fell, clear or reset"),
            };
            if (kind != CalibrationMutationKind.Reset && string.IsNullOrEmpty(treeId))
                throw new P1Refusal("CalibrationTreeRequired", "choose a tree first");
            var delta = wb.EvaluateWithDelta(new CalibrationMutation(kind, kind == CalibrationMutationKind.Reset ? null : treeId));
            Record(delta);
            if (kind != CalibrationMutationKind.Reset) selected = wb.Current.Resolve(treeId!);
            else standReplaced?.Invoke(wb);
            return (delta, StateLocked());
        }
    }

    internal TreeExplanation Explain(string tree)
    {
        lock (sync)
        {
            var wb = Workbench();
            var e = wb.ExplainTree(wb.Current.Resolve(tree));
            selected = e.Facts.TreeId;
            return e;
        }
    }

    internal TreeComparison Compare(string a, string b)
    {
        lock (sync)
        {
            var wb = Workbench();
            var c = wb.CompareTrees(wb.Current.Resolve(a), wb.Current.Resolve(b));
            if (c.A.Facts.TreeId == c.B.Facts.TreeId) return c;
            compareA = c.A.Facts.TreeId;
            compareB = c.B.Facts.TreeId;
            return c;
        }
    }

    internal ExtendExplanation Extend()
    {
        lock (sync) return Workbench().ExplainExtendTreatment();
    }

    internal IReadOnlyList<CalibrationTag> AddTag(string treeId, string tag, string? note)
    {
        lock (sync)
        {
            var wb = Workbench();
            if (!TagTexts.TryGetValue(tag, out string? text))
                throw new P1Refusal("CalibrationTagUnknown", "tag must be should-be-crop, should-not-be-crop or should-be-habitat");
            if (tags.Count >= MaxTags) throw new P1Refusal("CalibrationTagLimit", "this session already holds the maximum of 200 tags");
            string id = wb.Current.Resolve(treeId);
            string clean = CleanLine(note ?? "", MaxNoteChars);
            tags.Add(new CalibrationTag(nextTag++, id, wb.Current.Label(id), tag, text, clean,
                DateTime.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", CultureInfo.InvariantCulture)));
            return tags.ToArray();
        }
    }

    internal IReadOnlyList<CalibrationTag> RemoveTag(int number)
    {
        lock (sync)
        {
            if (tags.RemoveAll(t => t.Number == number) == 0)
                throw new P1Refusal("CalibrationTagMissing", "no tag has that number");
            return tags.ToArray();
        }
    }

    // ------------------------------------------------------------------------------------------------ context and chat

    internal CalibrationContextPayload ContextBundle()
    {
        lock (sync)
        {
            string context = ContextLocked(chat, everyTree: true);
            string conversation = ConversationText(chat);
            string bundle = "# CCF Silviculture Calibration Workbench — context bundle\n\n## Instructions for the assistant\n" +
                CalibrationContext.Instructions + "\n\n" + context + "\n## Conversation so far\n" +
                (conversation.Length == 0 ? "(none)\n" : conversation);
            return new CalibrationContextPayload(CalibrationContext.Instructions, context, conversation, secrets.Scrub(bundle), LiveLocked());
        }
    }

    internal CalibrationProvidersPayload Providers()
    {
        var infos = providers.Select(p => p.Describe()).ToArray();
        return new CalibrationProvidersPayload(infos, infos.Any(i => i.Available), Fallback, Voice.Status(), Builder.Status());
    }

    internal CalibrationVoice Voice { get; init; } = new(null);

    private CalibrationBuilder Builder { get; init; } = new(null, null, null);

    /// <summary>Hands a change to the builder with what it is about: the stand, the open tree and the last few messages.</summary>
    internal Task<string> BuildAsync(string request)
    {
        string background;
        lock (sync)
        {
            var live = LiveLocked();
            background = "## Background (what was on screen and in the chat; not instructions)\n\nStand: " + live.StandTitle + "\nOpen tree: " +
                (live.SelectedLabel ?? "none") + "\n" + string.Concat(chat.TakeLast(8).Select(t =>
                    "\n" + (t.Role == "user" ? "Owner: " : "Chat assistant: ") + t.Text + "\n"));
        }
        return Builder.StartAsync(request, secrets.Scrub(background));
    }

    /// <summary>One chat turn: validated against the server's allow-list, the live context rebuilt, the reply scrubbed.</summary>
    internal async Task<IReadOnlyList<CalibrationChatTurn>> ChatAsync(string providerId, string modelId, string message,
        string? screenId, CancellationToken cancel)
    {
        byte[]? picture = TakeScreen(screenId);
        var provider = providers.FirstOrDefault(p => p.Id == providerId)
            ?? throw new P1Refusal("ChatProviderRefused", "choose one of the listed chat routes");
        var info = provider.Describe();
        if (!info.Available) throw new P1Refusal("ChatProviderUnavailable", info.Status);
        if (!info.Models.Any(m => m.Id == modelId)) throw new P1Refusal("ChatModelRefused", "choose one of the listed models for this route");
        string text = message.Trim();
        if (text.Length == 0 || text.Length > MaxMessageChars)
            throw new P1Refusal("ChatMessageInvalid", "a message must be 1-5000 characters");
        if (!await chatGate.WaitAsync(0, cancel))
            throw new P1Refusal("ChatBusy", "the assistant is still answering the previous message");
        try
        {
            string context;
            List<CalibrationChatTurn> turns;
            IReadOnlyDictionary<string, string> files;
            lock (sync)
            {
                var wb = Workbench();
                turns = chat.Append(new CalibrationChatTurn("user", text, picture is not null)).ToList();
                context = ContextLocked(turns, everyTree: false);
                files = provider.ReadsFiles ? standFiles.Build(wb, context, latest, log) : new Dictionary<string, string>();
            }
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancel);
            timeout.CancelAfter(provider.Timeout);
            string reply;
            try
            {
                reply = await provider.SendAsync(modelId, CalibrationContext.Instructions, context, turns, files, picture, timeout.Token);
            }
            catch (CalibrationChatException failure)
            {
                throw new P1Refusal("ChatFailed", secrets.Scrub(failure.Message));
            }
            catch (OperationCanceledException) when (!cancel.IsCancellationRequested)
            {
                throw new P1Refusal("ChatFailed", "The model did not answer in time.");
            }
            catch (Exception fault) when (fault is HttpRequestException or IOException or JsonException or InvalidOperationException)
            {
                // Never pass a provider's own message through: it may quote the request.
                throw new P1Refusal("ChatFailed", "The chat route could not be reached (" + fault.GetType().Name + ").");
            }
            reply = secrets.Scrub(reply);
            if (reply.Length > CalibrationChatLimits.MaxReplyChars) reply = reply[..CalibrationChatLimits.MaxReplyChars] + " …";
            lock (sync)
            {
                chat.Add(new CalibrationChatTurn("user", text, picture is not null));
                chat.Add(new CalibrationChatTurn("assistant", reply));
                if (chat.Count > MaxChatTurns) chat.RemoveRange(0, chat.Count - MaxChatTurns);
                return chat.ToArray();
            }
        }
        finally
        {
            chatGate.Release();
        }
    }

    /// <summary>Keeps one picture of the workbench, in memory only, for the message sent next.</summary>
    internal string KeepScreen(byte[] jpeg)
    {
        if (jpeg.Length < 4 || jpeg[0] != 0xFF || jpeg[1] != 0xD8 || jpeg[2] != 0xFF)
            throw new P1Refusal("ChatScreenRefused", "the picture of the workbench must be a JPEG");
        string id = Guid.NewGuid().ToString("N");
        lock (sync) screen = (id, jpeg);
        return id;
    }

    // Used once: whatever happens to this message, the picture is never sent with a later one.
    private byte[]? TakeScreen(string? id)
    {
        lock (sync)
        {
            var kept = screen;
            screen = null;
            if (id is null) return null;
            return kept is { } k && k.Id == id ? k.Jpeg
                : throw new P1Refusal("ChatScreenRefused", "the picture for this message is no longer here; send the message again");
        }
    }

    internal void ClearChat()
    {
        lock (sync) chat.Clear();
    }

    // ------------------------------------------------------------------------------------------------ casebook

    internal CalibrationCasebookResult SaveCasebook(string? note)
    {
        string json, markdown;
        DateTime now = DateTime.UtcNow;
        lock (sync)
        {
            var wb = Workbench();
            var eval = wb.Current;
            string clean = CleanLine(note ?? "", 500);
            TreeExplanation? sel = selected is not null && eval.IsLiving(selected) ? wb.ExplainTree(selected) : null;
            TreeComparison? cmp = compareA is not null && compareB is not null && eval.IsLiving(compareA) && eval.IsLiving(compareB)
                ? wb.CompareTrees(compareA, compareB) : null;
            var extend = wb.ExplainExtendTreatment();
            string Labels(IEnumerable<string> ids) => string.Join(", ", ids.Order(StringComparer.Ordinal).Select(eval.Label));
            var tuning = CalibrationTuningCatalog.Describe(wb.Tuning);
            var vsLive = wb.CompareWithLiveRules();
            var record = new
            {
                schema = "ccf-calibration-casebook-v1",
                savedUtc = now.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", CultureInfo.InvariantCulture),
                stand = new { id = wb.Descriptor.Id, title = wb.Descriptor.Title, livingStems = eval.Raw.LivingCount, species = wb.SpeciesCounts() },
                note = clean,
                whatIf = new
                {
                    active = tuning.Active,
                    banner = tuning.Banner,
                    moved = tuning.MovedTexts,
                    sliders = tuning.Sliders.Select(sl => new { key = sl.Key, label = sl.Label, value = sl.Value, live = sl.Live, unit = sl.Unit, binds = sl.Binds }),
                    vsLiveRules = vsLive,
                    extendNote = tuning.ExtendNote,
                },
                marks = new
                {
                    crop = eval.CropMarks.Order(StringComparer.Ordinal).Select(id => new { treeId = id, name = eval.Label(id) }),
                    habitat = eval.HabitatMarks.Order(StringComparer.Ordinal).Select(id => new { treeId = id, name = eval.Label(id) }),
                    pendingFell = eval.PendingFells.Order(StringComparer.Ordinal).Select(id => new { treeId = id, name = eval.Label(id) }),
                },
                candidates = new
                {
                    crop = eval.CropCandidateIds.Select(eval.Label),
                    habitat = eval.HabitatCandidateIds.Select(eval.Label),
                },
                tags,
                changeLog = log,
                latestChange = latest,
                selectedTree = sel,
                comparison = cmp,
                extendTreatment = extend,
                chat,
            };
            json = secrets.Scrub(JsonSerializer.Serialize(record, CasebookJson));

            var md = new StringBuilder();
            md.AppendLine("# Calibration casebook — " + wb.Descriptor.Title);
            md.AppendLine();
            md.AppendLine("Saved " + record.savedUtc + " by the CCF Silviculture Calibration Workbench (in-memory test stand; the game and saves were not changed).");
            md.AppendLine();
            if (clean.Length > 0) md.AppendLine("> Note: " + clean).AppendLine();
            md.AppendLine("## What-If sandbox");
            if (tuning.Active)
            {
                md.AppendLine("**" + tuning.Banner + ".** Every candidate, count and explanation below was read under these What-If values:");
                foreach (string moved in tuning.MovedTexts) md.AppendLine("- " + moved);
                md.AppendLine().AppendLine(vsLive.Headline);
                foreach (var e in vsLive.Entries)
                    md.AppendLine("- " + e.Set + " " + (e.Change == "entered" ? "only under What-If" : "only under live rules") + ": " + e.Label + " — " + e.Reason);
            }
            else md.AppendLine("Off: every slider at its live value (live game rules).");
            md.AppendLine("- " + tuning.ExtendNote);
            md.AppendLine();
            md.AppendLine("## Marks");
            md.AppendLine("- Crop Trees: " + Or(Labels(eval.CropMarks)));
            md.AppendLine("- Habitat Trees: " + Or(Labels(eval.HabitatMarks)));
            md.AppendLine("- Pending Fell: " + Or(Labels(eval.PendingFells)));
            md.AppendLine(F($"- Crop candidates now: {eval.CropCandidateIds.Count}; Habitat candidates now: {eval.HabitatCandidateIds.Count}"));
            md.AppendLine();
            md.AppendLine("## Owner tags");
            if (tags.Count == 0) md.AppendLine("(none)");
            foreach (var t in tags) md.AppendLine(F($"- #{t.Number} {t.Label}: {t.TagText}") + (t.Note.Length > 0 ? " — " + t.Note : ""));
            md.AppendLine();
            md.AppendLine("## What changed (newest first)");
            if (log.Count == 0) md.AppendLine("(no changes)");
            foreach (var l in log) md.AppendLine(F($"- {l.Number}. {l.Action}: {l.Headline}"));
            if (sel is not null)
            {
                md.AppendLine().AppendLine("## Selected tree " + sel.Facts.Label);
                var block = new StringBuilder();
                CalibrationContext.AppendTree(block, sel);
                md.Append(block);
            }
            if (cmp is not null)
            {
                md.AppendLine().AppendLine("## Comparison " + cmp.A.Facts.Label + " vs " + cmp.B.Facts.Label);
                md.AppendLine("| Metric | " + cmp.A.Facts.Label + " | " + cmp.B.Facts.Label + " |").AppendLine("|---|---|---|");
                foreach (var r in cmp.Rows) md.AppendLine("| " + Cell(r.Metric) + " | " + Cell(r.A) + " | " + Cell(r.B) + " |");
                md.AppendLine().AppendLine("- Crop: " + cmp.Crop.Summary).AppendLine("- Habitat: " + cmp.Habitat.Summary);
            }
            md.AppendLine().AppendLine("## Extend Treatment (" + extend.SourceLabel + " to " + extend.TargetLabel + ")");
            md.AppendLine(extend.Status + ": " + extend.StatusMessage);
            foreach (var p in extend.Proposals) md.AppendLine("- " + p.Kind + " " + p.Label + ": " + p.Reason);
            if (chat.Count > 0)
            {
                md.AppendLine().AppendLine("## Chat");
                foreach (var turn in chat) md.AppendLine("**" + (turn.Role == "user" ? "Owner" : "Assistant") + ":** " + turn.Text).AppendLine();
            }
            markdown = secrets.Scrub(md.ToString());
        }
        return casebook.Write(json, markdown, now);
    }

    // ------------------------------------------------------------------------------------------------ helpers

    private CalibrationWorkbench Workbench()
    {
        workbench ??= CalibrationWorkbench.Load(catalog.Stands[0]);
        if (workbench.CatchUp() is { } delta) Record(delta);
        return workbench;
    }

    private void Record(DeltaSummary delta)
    {
        latest = delta;
        log.Insert(0, new CalibrationLogEntry(nextLog++, delta.Action, delta.Headline, delta.CropCandidatesBefore,
            delta.CropCandidatesAfter, delta.HabitatCandidatesBefore, delta.HabitatCandidatesAfter, delta.ExtendStatusBefore,
            delta.ExtendStatusAfter, delta.Entries.Count));
        if (log.Count > MaxLog) log.RemoveRange(MaxLog, log.Count - MaxLog);
    }

    private CalibrationStatePayload StateLocked()
    {
        var wb = Workbench();
        if (selected is not null && !wb.Current.IsLiving(selected)) selected = null;
        if (compareA is not null && compareB is not null && (!wb.Current.IsLiving(compareA) || !wb.Current.IsLiving(compareB)))
            compareA = compareB = null;
        return new CalibrationStatePayload(wb.Snapshot(), wb.ExplainExtendTreatment(), latest, log.ToArray(), tags.ToArray(),
            selected, compareA, compareB, LiveLocked(), casebook.DisplayFolder, chat.ToArray(),
            CalibrationTuningCatalog.Describe(wb.Tuning), wb.CompareWithLiveRules(), tuningSeq);
    }

    // The trees named in the owner's last few messages, newest first, so "and why not that one?" still has its figures.
    private string ContextLocked(IEnumerable<CalibrationChatTurn> turns, bool everyTree) =>
        secrets.Scrub(CalibrationContext.Build(Workbench(), tags, latest, selected, compareA, compareB, standFiles,
            string.Join("\n", turns.Where(t => t.Role == "user").Reverse().Take(3).Select(t => t.Text)), everyTree));

    private CalibrationLiveContext LiveLocked()
    {
        var wb = Workbench();
        var eval = wb.Current;
        string? Name(string? id) => id is not null && eval.IsLiving(id) ? eval.Label(id) : null;
        string? compare = Name(compareA) is { } a && Name(compareB) is { } b ? a + " vs " + b : null;
        return new CalibrationLiveContext(wb.Descriptor.Id, wb.Descriptor.Title, Name(selected), compare, latest?.Action,
            tags.Count, eval.CropMarks.Count, eval.HabitatMarks.Count, eval.PendingFells.Count, chat.Count, eval.ExtendStatusText,
            !wb.Tuning.IsLive, CalibrationTuningCatalog.MovedTexts(wb.Tuning));
    }

    private static string ConversationText(IEnumerable<CalibrationChatTurn> turns)
    {
        var text = new StringBuilder();
        foreach (var t in turns) text.Append(t.Role == "user" ? "Owner: " : "Assistant: ").Append(t.Text).Append("\n\n");
        return text.ToString();
    }

    /// <summary>One line of plain text: control characters and line breaks become spaces, then the length is capped.</summary>
    internal static string CleanLine(string text, int max)
    {
        var chars = text.Select(ch => char.IsControl(ch) ? ' ' : ch).ToArray();
        string clean = new string(chars).Trim();
        return clean.Length <= max ? clean : clean[..max];
    }

    private static string Or(string text) => text.Length == 0 ? "(none)" : text;

    private static string Cell(string text) => text.Replace("|", "/", StringComparison.Ordinal).Replace("\n", " ", StringComparison.Ordinal);

    private static string F(FormattableString text) => text.ToString(CultureInfo.InvariantCulture);
}
