using Microsoft.AspNetCore.Http;
using SitkaP1.Core;
using SitkaP1.Core.Calibration;
using SitkaP1.Ui.Calibration;

namespace SitkaP1.Ui;

/// <summary>
/// The Silviculture Calibration Workbench (<c>/s/&lt;capability&gt;/calibration</c>): its page and JSON routes on the same
/// listener, behind the same unchanged guards of <see cref="HandleAsync"/> (Host, capability, route and method, Origin).
/// It reads and changes only its own in-memory workbench stand (<see cref="CalibrationService"/>), never the player's
/// /multi session or save slots, so its routes are registered after the Unity lease wrapper and need no fence.
/// </summary>
internal sealed partial class PlayerApi
{
    private const int MaxCalibrationTextLength = 64;

    private static readonly byte[] CalibrationPageHtml = MultiEmbeddedAsset("SitkaP1.Ui.calibration.calibration.html");
    private static readonly byte[] CalibrationPageCss = MultiEmbeddedAsset("SitkaP1.Ui.calibration.calibration.css");
    private static readonly string[] CalibrationModules =
        { "api.js", "dom.js", "game.js", "inspector.js", "chat.js", "markdown.js", "view.js", "voice.js", "voice-worklet.js", "whatif.js", "main.js" };

    private CalibrationService? calibration;

    private CalibrationService Calibration => calibration ??= CalibrationService.FromEnvironment();

    private void AddCalibrationRoutes()
    {
        calibration = CalibrationService.FromEnvironment();
        routes.Add("calibration", new("GET", WriteCalibrationPageAsync));
        routes.Add("calibration/calibration.css", new("GET", context => WriteAssetAsync(context, CalibrationPageCss, "text/css; charset=utf-8")));
        foreach (string module in CalibrationModules)
        {
            byte[] asset = MultiEmbeddedAsset("SitkaP1.Ui.calibration." + module);
            routes.Add("calibration/" + module, new("GET", context => WriteAssetAsync(context, asset, "text/javascript; charset=utf-8")));
        }
        routes.Add("api/calibration/stands", new("GET", context => Calibrated(context, () =>
            WriteJsonAsync(context, StatusCodes.Status200OK, new { stands = Calibration.Stands() }))));
        routes.Add("api/calibration/state", new("GET", context => Calibrated(context, () =>
            WriteJsonAsync(context, StatusCodes.Status200OK, Calibration.State()))));
        routes.Add("api/calibration/session", new("POST", CalibrationSessionAsync));
        routes.Add("api/calibration/mark", new("POST", CalibrationMarkAsync));
        routes.Add("api/calibration/tuning", new("POST", CalibrationTuningAsync));
        routes.Add("api/calibration/explain", new("GET", context => Calibrated(context, () =>
        {
            string? tree = CalibrationQuery(context, "tree");
            return tree is null
                ? CalibrationBadRequest(context, "explain needs ?tree= (a tree ID or label of 1-64 characters)")
                : WriteJsonAsync(context, StatusCodes.Status200OK, Calibration.Explain(tree));
        })));
        routes.Add("api/calibration/compare", new("GET", context => Calibrated(context, () =>
        {
            string? a = CalibrationQuery(context, "a"), b = CalibrationQuery(context, "b");
            return a is null || b is null
                ? CalibrationBadRequest(context, "compare needs ?a= and ?b= (tree IDs or labels of 1-64 characters)")
                : WriteJsonAsync(context, StatusCodes.Status200OK, Calibration.Compare(a, b));
        })));
        routes.Add("api/calibration/extend", new("GET", context => Calibrated(context, () =>
            WriteJsonAsync(context, StatusCodes.Status200OK, Calibration.Extend()))));
        routes.Add("api/calibration/tag", new("POST", CalibrationTagAsync));
        routes.Add("api/calibration/tag/remove", new("POST", CalibrationTagRemoveAsync));
        routes.Add("api/calibration/casebook", new("POST", CalibrationCasebookAsync));
        routes.Add("api/calibration/providers", new("GET", context => Calibrated(context, () =>
            WriteJsonAsync(context, StatusCodes.Status200OK, Calibration.Providers()))));
        routes.Add("api/calibration/chat", new("POST", CalibrationChatAsync));
        routes.Add("api/calibration/chat/screen", new("POST", CalibrationScreenAsync));
        routes.Add("api/calibration/voice", new("POST", CalibrationVoiceAsync));
        routes.Add("api/calibration/build", new("POST", CalibrationBuildAsync));
        routes.Add("api/calibration/chat/clear", new("POST", CalibrationChatClearAsync));
        routes.Add("api/calibration/context", new("GET", context => Calibrated(context, () =>
            WriteJsonAsync(context, StatusCodes.Status200OK, Calibration.ContextBundle()))));
    }

    private async Task CalibrationSessionAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<CalibrationSessionRequest>(context, ["standId"]);
        if (request is null) return;
        await Calibrated(context, () => request.StandId is not { Length: > 0 and <= MaxCalibrationTextLength } stand
            ? CalibrationBadRequest(context, "standId must be one of the listed stand IDs")
            : WriteJsonAsync(context, StatusCodes.Status200OK, Calibration.StartSession(stand)));
    }

    private async Task CalibrationMarkAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<CalibrationMarkRequest>(context, ["action"]);
        if (request is null) return;
        await Calibrated(context, () =>
        {
            var (delta, state) = Calibration.Mark(request.Action ?? "", request.TreeId);
            return WriteJsonAsync(context, StatusCodes.Status200OK, new { delta, state });
        });
    }

    /// <summary>
    /// The What-If sliders: <c>{"values":{...},"client":"…","seq":n}</c>. Only the four listed slider names are accepted (any
    /// other member is a 400); the values are validated by the Core catalog (out of range, off step → 409, nothing changed).
    /// An empty <c>values</c> object is Reset to Live Rules. Only this workbench's stand is re-read; the live game never sees it.
    /// </summary>
    private async Task CalibrationTuningAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<CalibrationTuningRequest>(context, ["values"]);
        if (request is null) return;
        await Calibrated(context, () =>
        {
            if (request.Values is not { } v)
                return CalibrationBadRequest(context, "values must be an object of What-If slider values");
            if (request.Client is { } client && (client.Length is 0 or > MaxCalibrationTextLength || client.Any(char.IsControl)))
                return CalibrationBadRequest(context, "client must be 1-64 characters");
            if (request.Seq is < 0)
                return CalibrationBadRequest(context, "seq must not be negative");
            var values = new Dictionary<string, double>(StringComparer.Ordinal);
            if (v.CropTopDbhPercent is { } a) values[CalibrationTuningCatalog.CropTopDbhPercent] = a;
            if (v.CoverageRadiusM is { } b) values[CalibrationTuningCatalog.CoverageRadiusM] = b;
            if (v.StrongerNeighbourRadiusM is { } c) values[CalibrationTuningCatalog.StrongerNeighbourRadiusM] = c;
            if (v.HabitatMaxPerRack is { } d) values[CalibrationTuningCatalog.HabitatMaxPerRack] = d;
            return WriteJsonAsync(context, StatusCodes.Status200OK, Calibration.SetTuning(values, request.Client, request.Seq));
        });
    }

    private async Task CalibrationTagAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<CalibrationTagRequest>(context, ["treeId", "tag"]);
        if (request is null) return;
        await Calibrated(context, () => WriteJsonAsync(context, StatusCodes.Status200OK,
            new { tags = Calibration.AddTag(request.TreeId!, request.Tag ?? "", request.Note) }));
    }

    private async Task CalibrationTagRemoveAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<CalibrationTagRemoveRequest>(context, ["number"]);
        if (request is null) return;
        await Calibrated(context, () => WriteJsonAsync(context, StatusCodes.Status200OK,
            new { tags = Calibration.RemoveTag(request.Number ?? 0) }));
    }

    private async Task CalibrationCasebookAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<CalibrationCasebookRequest>(context, []);
        if (request is null) return;
        await Calibrated(context, () => WriteJsonAsync(context, StatusCodes.Status200OK, Calibration.SaveCasebook(request.Note)));
    }

    private async Task CalibrationChatAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<CalibrationChatRequest>(context, ["provider", "model", "message"]);
        if (request is null) return;
        await Calibrated(context, async () =>
        {
            var chat = await Calibration.ChatAsync(request.Provider ?? "", request.Model ?? "", request.Message ?? "", request.ScreenId, context.RequestAborted);
            await WriteJsonAsync(context, StatusCodes.Status200OK, new { chat });
        });
    }

    /// <summary>The page's own picture of the workbench for the next message: a JPEG body, kept in memory only.</summary>
    private async Task CalibrationScreenAsync(HttpContext context)
    {
        if (!string.Equals(context.Request.ContentType, "image/jpeg", StringComparison.OrdinalIgnoreCase))
        {
            await WriteErrorAsync(context, StatusCodes.Status415UnsupportedMediaType, "UnsupportedMediaType", "the picture must be image/jpeg");
            return;
        }
        if (await ReadCalibrationUploadAsync(context, CalibrationService.MaxScreenBytes) is not { } picture)
        {
            await WriteErrorAsync(context, StatusCodes.Status413PayloadTooLarge, "ChatScreenTooLarge", "the picture of the workbench is too large");
            return;
        }
        await Calibrated(context, () => WriteJsonAsync(context, StatusCodes.Status200OK, new { screenId = Calibration.KeepScreen(picture) }));
    }

    /// <summary>
    /// The microphone: a recording as 16 kHz mono 32-bit floats, answered with its words and then forgotten. An empty body
    /// only gets the voice engine ready.
    /// </summary>
    private async Task CalibrationVoiceAsync(HttpContext context)
    {
        if (!string.Equals(context.Request.ContentType, "application/octet-stream", StringComparison.OrdinalIgnoreCase))
        {
            await WriteErrorAsync(context, StatusCodes.Status415UnsupportedMediaType, "UnsupportedMediaType", "the recording must be application/octet-stream");
            return;
        }
        if (await ReadCalibrationUploadAsync(context, CalibrationVoice.MaxBytes) is not { } recording)
        {
            await WriteErrorAsync(context, StatusCodes.Status413PayloadTooLarge, "VoiceTooLong", "the recording is too long; keep it under three minutes");
            return;
        }
        await Calibrated(context, async () =>
        {
            string text = await Calibration.Voice.TranscribeAsync(recording);
            await WriteJsonAsync(context, StatusCodes.Status200OK, new { text });
        });
    }

    /// <summary>The owner's Build button: hands the agreed change to a separate Claude in T3 Code.</summary>
    private async Task CalibrationBuildAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<CalibrationBuildRequest>(context, ["request"]);
        if (request is null) return;
        await Calibrated(context, async () =>
        {
            string title = await Calibration.BuildAsync(request.Request ?? "");
            await WriteJsonAsync(context, StatusCodes.Status200OK, new { title });
        });
    }

    /// <summary>A raw body up to <paramref name="most"/> bytes, or null when it is larger.</summary>
    private static async Task<byte[]?> ReadCalibrationUploadAsync(HttpContext context, int most)
    {
        // Above our own limit, so the caller (not the web server) explains an oversized body.
        var limit = context.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpMaxRequestBodySizeFeature>();
        if (limit is { IsReadOnly: false }) limit.MaxRequestBodySize = most + 65_536;
        using var body = new MemoryStream();
        var chunk = new byte[65_536];
        int read;
        while ((read = await context.Request.Body.ReadAsync(chunk, context.RequestAborted)) > 0)
        {
            // The rest of an oversized body is read and dropped: answering while the page still sends can lose the answer.
            if (body.Length <= most) body.Write(chunk, 0, read);
        }
        return body.Length <= most ? body.ToArray() : null;
    }

    private async Task CalibrationChatClearAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<CalibrationEmptyRequest>(context, []);
        if (request is null) return;
        await Calibrated(context, () =>
        {
            Calibration.ClearChat();
            return WriteJsonAsync(context, StatusCodes.Status200OK, new { chat = Array.Empty<CalibrationChatTurn>() });
        });
    }

    /// <summary>Runs one calibration handler; an engine or chat refusal becomes a typed JSON error and nothing changed.</summary>
    private static async Task Calibrated(HttpContext context, Func<Task> handler)
    {
        try
        {
            await handler();
        }
        catch (P1Refusal refusal) when (!context.Response.HasStarted)
        {
            int status = refusal.Code == "ChatFailed" ? StatusCodes.Status502BadGateway : StatusCodes.Status409Conflict;
            await WriteErrorAsync(context, status, refusal.Code, refusal.Message);
        }
    }

    private static Task CalibrationBadRequest(HttpContext context, string message) =>
        WriteErrorAsync(context, StatusCodes.Status400BadRequest, "BadRequest", message + "; nothing changed");

    private static string? CalibrationQuery(HttpContext context, string name)
    {
        var values = context.Request.Query[name];
        if (values.Count != 1) return null;
        string text = values[0] ?? "";
        return text.Length is > 0 and <= MaxCalibrationTextLength && !text.Any(ch => char.IsWhiteSpace(ch) || char.IsControl(ch))
            ? text : null;
    }

    private sealed record CalibrationSessionRequest(string? StandId);

    private sealed record CalibrationMarkRequest(string? Action, string? TreeId);

    private sealed record CalibrationTuningRequest(CalibrationTuningValues? Values, string? Client, long? Seq);

    private sealed record CalibrationTuningValues(double? CropTopDbhPercent, double? CoverageRadiusM,
        double? StrongerNeighbourRadiusM, double? HabitatMaxPerRack);

    private sealed record CalibrationTagRequest(string? TreeId, string? Tag, string? Note);

    private sealed record CalibrationTagRemoveRequest(int? Number);

    private sealed record CalibrationCasebookRequest(string? Note);

    private sealed record CalibrationChatRequest(string? Provider, string? Model, string? Message, string? ScreenId);

    private sealed record CalibrationBuildRequest(string? Request);

    private sealed record CalibrationEmptyRequest();
}
