using Microsoft.AspNetCore.Http;
using SitkaP1.Core;
using SitkaP1.Core.Calibration;
using SitkaP1.Core.Phase1;
using SitkaP1.Ui.Calibration;

namespace SitkaP1.Ui;

/// <summary>
/// The game itself on the Calibration Workbench's stand (<c>calibration/game/multi</c>): a second <see cref="PlayerApi"/>
/// whose /multi page, modules and commands are the game's own, unchanged, but whose session is the workbench's private one.
/// So marking, competitors, the Fell plan, years and tree drawing are the game's by construction. It never sees the player's
/// session, and every route that would replace the woodland or touch saves, surveys or Unity is refused.
/// Only two things differ: a stylesheet and a small bridge module added to the page (menus hidden, selection reported to the
/// workbench panel), and the candidate rings, which follow the What-If sliders.
/// </summary>
internal sealed partial class PlayerApi
{
    private const string CalibrationGamePrefix = "calibration/game/";

    private static readonly string[] CalibrationGameRefusedPosts =
    {
        "api/multi/save", "api/multi/load", "api/multi/saves/recover", "api/multi/woodland/new", "api/multi/economy/session",
        "api/multi/woodland/inspection/load", "api/multi/woodland/inspection/exit",
    };

    private readonly CalibrationService? calibrationGameOf; // set only on the workbench's own game page
    private readonly Phase1SaveSlots saveSlots; // only handed on; the game page here refuses every save route
    private readonly object calibrationGameSync = new();
    private PlayerApi? calibrationGame;

    // Built on first use, so a normal game never pays for it.
    private PlayerApi CalibrationGame
    {
        get
        {
            lock (calibrationGameSync)
            {
                if (calibrationGame is not null) return calibrationGame;
                PlayerApi? built = null;
                Calibration.AttachGame(stand =>
                {
                    var state = MultiSessionHost.WrapRestoredV3(stand.Session, stand.Experiment);
                    if (built is null)
                    {
                        built = new PlayerApi(player, state.Adapter, state.Session, saveSlots, capability,
                            testMaxViewBytesOverride, Calibration);
                    }
                    lock (built.multiHost.SyncLock) built.multiHost.SwapLocked(state);
                });
                return calibrationGame = built!;
            }
        }
    }

    private MarteloscopeStandAssessment ReadMarteloscopeFor(MultiSessionState active) =>
        calibrationGameOf?.GameTuning is { } tuning
            ? MarteloscopeRules.AssessWithCropSelection(MultiAreaContinuation.MarteloscopeInputsOf(active.Session.ReadView()), null, tuning).Assessment
            : active.Session.ReadMarteloscope();

    private void KeepCalibrationGameRoutes()
    {
        foreach (string name in routes.Keys.ToArray())
            if (!name.StartsWith("multi", StringComparison.Ordinal) && !name.StartsWith("api/multi/", StringComparison.Ordinal) &&
                !name.StartsWith(BridgePrefix, StringComparison.Ordinal))
                routes.Remove(name);
        foreach (var (name, route) in routes.ToArray())
        {
            bool refused = CalibrationGameRefusedPosts.Contains(name, StringComparer.Ordinal) || name.StartsWith(BridgePrefix, StringComparison.Ordinal);
            if (!refused) continue;
            routes[name] = route.Method == "POST" ? new("POST", RefuseInCalibrationGame)
                : route.PostHandle is null ? route : new(route.Method, route.Handle, RefuseInCalibrationGame);
        }
        byte[] html = CalibrationGameHtml();
        routes["multi"] = new("GET", context => WriteAssetAsync(context, html, "text/html; charset=utf-8"));
        byte[] css = MultiEmbeddedAsset("SitkaP1.Ui.calibration.game.css"), bridge = MultiEmbeddedAsset("SitkaP1.Ui.calibration.game-bridge.js");
        routes.Add("multi/calibration-game.css", new("GET", context => WriteAssetAsync(context, css, "text/css; charset=utf-8")));
        routes.Add("multi/calibration-game-bridge.js", new("GET", context => WriteAssetAsync(context, bridge, "text/javascript; charset=utf-8")));
    }

    private static Task RefuseInCalibrationGame(HttpContext context) => WriteErrorAsync(context, StatusCodes.Status409Conflict,
        "CalibrationGameRefused", "the Calibration Workbench keeps its own test stand; change it from the workbench bar. Nothing changed");

    // The game's own page plus one stylesheet and one module, both after the originals.
    private static byte[] CalibrationGameHtml()
    {
        const string End = "</head>";
        string page = System.Text.Encoding.UTF8.GetString(MultiPageHtml);
        int at = page.IndexOf(End, StringComparison.Ordinal);
        if (at < 0) throw new InvalidOperationException("the game page has no </head> to extend");
        return System.Text.Encoding.UTF8.GetBytes(page.Insert(at,
            "<link rel=\"stylesheet\" href=\"multi/calibration-game.css\">\n<script type=\"module\" src=\"multi/calibration-game-bridge.js\"></script>\n"));
    }

    // Only the workbench page may frame the game, and only this origin's.
    private static void AllowCalibrationFraming(IHeaderDictionary headers)
    {
        headers.XFrameOptions = "SAMEORIGIN";
        headers.ContentSecurityPolicy = PagePolicy.Replace("frame-ancestors 'none'", "frame-ancestors 'self'", StringComparison.Ordinal);
    }

    private static Task WriteCalibrationPageAsync(HttpContext context)
    {
        context.Response.Headers.ContentSecurityPolicy = PagePolicy + "; frame-src 'self'";
        return WriteAssetAsync(context, CalibrationPageHtml, "text/html; charset=utf-8");
    }
}
