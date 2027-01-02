using System.Globalization;
using System.Reflection;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Http;
using SitkaP1.Core;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;

namespace SitkaP1.Ui;

/// <summary>
/// The two-area simulator (<c>/multi</c>; Pass 2 Map Integration, spec <c>multi-map-integration-pass2-v1</c>): its own
/// page and JSON routes under the same <c>/s/&lt;capability&gt;/</c> prefix of the same single listener. Every request
/// passes the unchanged guards of <see cref="HandleAsync"/> first (Host, capability, route and method, Origin), and
/// every POST the same content-type and body-size checks. Every view/command readout is obtained atomically under one
/// Core lock so <c>view</c>, <c>stage4</c> and <c>ecology</c> never form torn frames.
/// </summary>
internal sealed partial class PlayerApi
{
    private const int MaxIdLength = 64;
    private const int MaxPlanKeyLength = 256;
    private const int MaxReasonLength = 2000;
    private const int MaxViewPayloadBytes = 524_288;
    private const int MaxEcologyPayloadBytes = 153_600;
    private const int DefaultHistoryPageSize = 10;
    private const int MinHistoryPageSize = 1;
    private const int MaxHistoryPageSize = 50;

    private static readonly string[] MultiFenceMembers =
    {
        "fence", "fence.sessionId", "fence.planStateRevision", "fence.source", "fence.source.domain",
        "fence.source.experimentId", "fence.source.manifestContentHash", "fence.source.areaIds", "fence.source.ecologicalYear",
        "fence.source.annualRevision", "fence.source.workRevision", "fence.source.rngModelVersion",
        "fence.source.growthModelVersion", "fence.source.p1AlgorithmVersion", "fence.source.areaModelVersion",
        "fence.source.actionEligibleDbhThresholdMm",
    };
    private static readonly string[] MultiSalvageMembers = MultiFenceMembers.Concat(new[] { "deadwoodId", "choice" }).ToArray();
    private static readonly string[] MultiTreeMembers = MultiFenceMembers.Concat(new[] { "areaId", "treeId" }).ToArray();
    private static readonly string[] MultiAddMembers = MultiTreeMembers.Append("reason").ToArray();
    private static readonly string[] MultiExecuteMembers = MultiFenceMembers.Concat(new[] { "planId", "executionKey" }).ToArray();
    private static readonly string[] MultiAdvanceMembers = MultiFenceMembers.Append("consentToCancelWork").ToArray();
    private static readonly string[] MultiSkipMembers = MultiFenceMembers.Append("targetYear").ToArray();
    private static readonly string[] MultiHistoryYearMembers = MultiFenceMembers.Append("year").ToArray();
    private static readonly string[] MultiHitMembers = MultiFenceMembers.Concat(new[] { "areaId", "u", "v" }).ToArray();
    private static readonly string[] MultiCellMembers = MultiFenceMembers.Concat(new[] { "areaId", "column", "row" }).ToArray();
    private static readonly string[] MultiPointMembers = MultiFenceMembers.Concat(new[] { "areaId", "xM", "zM" }).ToArray();
    private static readonly string[] MultiPlantMembers = MultiFenceMembers.Concat(new[] { "areaId", "speciesId", "xM", "zM" }).ToArray();
    private static readonly string[] MultiPlantingRemoveMembers = MultiFenceMembers.Append("orderId").ToArray();
    private static readonly string[] MultiSaveMembers = MultiFenceMembers.Concat(new[] { "slot", "replaceExisting" }).ToArray();
    private static readonly string[] MultiLoadMembers = MultiFenceMembers.Append("slot").ToArray();
    private static readonly string[] MultiRecoverMembers = new[] { "slot" };
    private static readonly string[] MultiEconomySessionMembers = MultiFenceMembers.Concat(new[] { "enabled", "confirmReset" }).ToArray();
    private static readonly string[] MultiEconomyExecutorMembers = MultiFenceMembers.Concat(new[] { "kind", "areaId", "targetKey", "executor" }).ToArray();
    private static readonly string[] MultiEconomyDispositionMembers = MultiFenceMembers.Concat(new[] { "areaId", "treeId", "disposition" }).ToArray();
    private static readonly string[] MultiStandPostMembers = MultiFenceMembers.Append("lanes").ToArray();
    private static readonly string[] MultiWoodlandPreviewMembers = Array.Empty<string>();
    private static readonly string[] MultiWoodlandNewMembers = MultiFenceMembers
        .Concat(new[] { "choice", "economyEnabled", "confirmDiscardUnsaved" })
        .ToArray();

    private static readonly byte[] MultiPageHtml = MultiEmbeddedAsset("SitkaP1.Ui.multi.multi.html");
    private static readonly byte[] MultiPageCss = MultiEmbeddedAsset("SitkaP1.Ui.multi.multi.css");
    private static readonly (string Route, byte[] Asset)[] MultiPageModules =
    {
        ("multi/api.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.api.js")),
        ("multi/candidate-cycling.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.candidate-cycling.js")),
        ("multi/commands.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.commands.js")),
        ("multi/dialogs/execute-confirm.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.dialogs.execute-confirm.js")),
        ("multi/dialogs/saves.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.dialogs.saves.js")),
        ("multi/dialogs/survey-map.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.dialogs.survey-map.js")),
        ("multi/dialogs/survey-upload.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.dialogs.survey-upload.js")),
        ("multi/dialogs/woodland.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.dialogs.woodland.js")),
        ("multi/dialogs/woodland-inspection.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.dialogs.woodland-inspection.js")),
        ("multi/dom.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.dom.js")),
        ("multi/forestry-quotes.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.forestry-quotes.js")),
        ("multi/main.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.main.js")),
        ("multi/walk.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.walk.js")),
        ("multi/map/contract.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.contract.js")),
        ("multi/map/minimap.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.minimap.js")),
        ("multi/map/map-key.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.map-key.js")),
        ("multi/map/maplibre/adapter.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.maplibre.adapter.js")),
        ("multi/map/maplibre/clean-woodland.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.maplibre.clean-woodland.js")),
        ("multi/map/maplibre/frame-projector.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.maplibre.frame-projector.js")),
        ("multi/map/maplibre/geo-anchor.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.maplibre.geo-anchor.js")),
        ("multi/map/maplibre/imagery-policy.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.maplibre.imagery-policy.js")),
        ("multi/map/maplibre/layer-stack.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.maplibre.layer-stack.js")),
        ("multi/map/maplibre/overlay-layers.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.maplibre.overlay-layers.js")),
        ("multi/map/backdrop.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.backdrop.js")),
        ("multi/map/view25d/adapter.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.adapter.js")),
        ("multi/map/view25d/packs.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.packs.js")),
        ("multi/map/view25d/geometry.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.geometry.js")),
        ("multi/map/view25d/paths-road.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.paths-road.js")),
        ("multi/map/view25d/surround.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.surround.js")),
        ("multi/map/view25d/terrain.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.terrain.js")),
        ("multi/map/view25d/competitor-badges.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.competitor-badges.js")),
        ("multi/map/view25d/turntable.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.turntable.js")),
        ("multi/map/view25d/tree-manifest.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.tree-manifest.js")),
        ("multi/map/view25d/overlays/registry.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.overlays.registry.js")),
        ("multi/map/view25d/overlays/extend-treatment-overlay.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.overlays.extend-treatment-overlay.js")),
        ("multi/map/view25d/overlays/extraction-rack-overlay.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.overlays.extraction-rack-overlay.js")),
        ("multi/map/view25d/overlays/snag-marker-overlay.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.overlays.snag-marker-overlay.js")),
        ("multi/map/view25d/vendor/OrbitControls.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.vendor.OrbitControls.js")),
        ("multi/map/view25d/vendor/three.core.min.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.vendor.three.core.min.js")),
        ("multi/map/view25d/vendor/three.module.min.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.map.view25d.vendor.three.module.min.js")),
        ("multi/modes/interactive.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.modes.interactive.js")),
        ("multi/modes/square-tools.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.modes.square-tools.js")),
        ("multi/panels/fell-draft.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.panels.fell-draft.js")),
        ("multi/panels/inspector.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.panels.inspector.js")),
        ("multi/panels/time-history.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.panels.time-history.js")),
        ("multi/panels/tree-illustrations.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.panels.tree-illustrations.js")),
        ("multi/panels/tree-portrait.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.panels.tree-portrait.js")),
        ("multi/panels/work-plan.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.panels.work-plan.js")),
        ("multi/panels/extraction-rack.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.panels.extraction-rack.js")),
        ("multi/store.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.store.js")),
        ("multi/tutorial/checks.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.tutorial.checks.js")),
        ("multi/tutorial/curriculum.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.tutorial.curriculum.js")),
        ("multi/tutorial/lessons/01-reading-releasing.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.tutorial.lessons.01-reading-releasing.js")),
        ("multi/tutorial/lessons/02-next-generation.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.tutorial.lessons.02-next-generation.js")),
        ("multi/tutorial/lessons/03-timber-habitat.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.tutorial.lessons.03-timber-habitat.js")),
        ("multi/tutorial/lessons/04-whole-woodland.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.tutorial.lessons.04-whole-woodland.js")),
        ("multi/tutorial/lessons/controls.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.tutorial.lessons.controls.js")),
        ("multi/tutorial/persistence.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.tutorial.persistence.js")),
        ("multi/tutorial/runner.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.tutorial.runner.js")),
        ("multi/encyclopedia/discovery.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.encyclopedia.discovery.js")),
        ("multi/encyclopedia/links.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.encyclopedia.links.js")),
        ("multi/encyclopedia/panel.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.encyclopedia.panel.js")),
        ("multi/encyclopedia/topics.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.encyclopedia.topics.js")),
    };

    // CCF-2D-CROWNUI-20261130: crown sprites and Sheet v2 icons (image/png), each on its own explicit route.
    private static readonly (string Route, byte[] Asset)[] MultiArtAssets =
    {
        ("multi/art/crowns/beech-1.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.beech-1.png")),
        ("multi/art/crowns/beech-2.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.beech-2.png")),
        ("multi/art/crowns/beech-3.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.beech-3.png")),
        ("multi/art/crowns/common-alder-1.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.common-alder-1.png")),
        ("multi/art/crowns/common-alder-2.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.common-alder-2.png")),
        ("multi/art/crowns/common-alder-3.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.common-alder-3.png")),
        ("multi/art/crowns/downy-birch-1.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.downy-birch-1.png")),
        ("multi/art/crowns/downy-birch-2.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.downy-birch-2.png")),
        ("multi/art/crowns/downy-birch-3.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.downy-birch-3.png")),
        ("multi/art/crowns/scots-pine-1.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.scots-pine-1.png")),
        ("multi/art/crowns/scots-pine-2.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.scots-pine-2.png")),
        ("multi/art/crowns/scots-pine-3.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.scots-pine-3.png")),
        ("multi/art/crowns/sessile-oak-1.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.sessile-oak-1.png")),
        ("multi/art/crowns/sessile-oak-2.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.sessile-oak-2.png")),
        ("multi/art/crowns/sessile-oak-3.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.sessile-oak-3.png")),
        ("multi/art/crowns/sitka-spruce-1.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.sitka-spruce-1.png")),
        ("multi/art/crowns/sitka-spruce-2.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.sitka-spruce-2.png")),
        ("multi/art/crowns/sitka-spruce-3.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.crowns.sitka-spruce-3.png")),
        ("multi/art/icons/action-clear.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.action-clear.png")),
        ("multi/art/icons/action-fell.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.action-fell.png")),
        ("multi/art/icons/action-plant.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.action-plant.png")),
        ("multi/art/icons/action-prune.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.action-prune.png")),
        ("multi/art/icons/action-shelter-expired.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.action-shelter-expired.png")),
        ("multi/art/icons/action-shelter.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.action-shelter.png")),
        ("multi/art/icons/action-spot.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.action-spot.png")),
        ("multi/art/icons/browse.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.browse.png")),
        ("multi/art/icons/crop-tree.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.crop-tree.png")),
        ("multi/art/icons/deadwood.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.deadwood.png")),
        ("multi/art/icons/regen-cohort.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.regen-cohort.png")),
        ("multi/art/icons/selected-tree.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.selected-tree.png")),
        ("multi/art/icons/shelter-active.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.shelter-active.png")),
        ("multi/art/icons/shelter-expired.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.shelter-expired.png")),
        ("multi/art/icons/spot-patch.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.spot-patch.png")),
        ("multi/art/icons/undergrowth.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.undergrowth.png")),
        ("multi/art/icons/young-tree.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.art.icons.young-tree.png")),
        // Tutorial introduction pictures (authentic onboarding art from Assets/ForestPrototype/UI/Resources/Onboarding).
        ("multi/tutorial/assets/intro/page-1.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.tutorial.assets.intro.page-1.png")),
        ("multi/tutorial/assets/intro/page-2.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.tutorial.assets.intro.page-2.png")),
        ("multi/tutorial/assets/intro/page-3.png", MultiEmbeddedAsset("SitkaP1.Ui.multi.tutorial.assets.intro.page-3.png")),
    };

    // Opening introduction: its module, stylesheet, four paintings (WebP: the opening title and pages 1-3) and the bundled
    // fonts (WOFF2), each on its own explicit route with its own content type. The page turns the paintings into data: URLs
    // and the fonts into FontFace objects, so the page policy (img-src data:, no font-src) is unchanged. Any other path under
    // multi/intro/ stays a 404.
    private static readonly (string Route, byte[] Asset, string ContentType)[] MultiIntroAssets =
    {
        ("multi/intro/intro.js", MultiEmbeddedAsset("SitkaP1.Ui.multi.intro.intro.js"), "text/javascript; charset=utf-8"),
        ("multi/intro/intro.css", MultiEmbeddedAsset("SitkaP1.Ui.multi.intro.intro.css"), "text/css; charset=utf-8"),
        ("multi/intro/art/ccf-intro-page-0-title-2560x1440.webp", MultiEmbeddedAsset("SitkaP1.Ui.multi.intro.art.ccf-intro-page-0-title-2560x1440.webp"), "image/webp"),
        ("multi/intro/art/ccf-intro-page-1-2560x1440.webp", MultiEmbeddedAsset("SitkaP1.Ui.multi.intro.art.ccf-intro-page-1-2560x1440.webp"), "image/webp"),
        ("multi/intro/art/ccf-intro-page-2-2560x1440.webp", MultiEmbeddedAsset("SitkaP1.Ui.multi.intro.art.ccf-intro-page-2-2560x1440.webp"), "image/webp"),
        ("multi/intro/art/ccf-intro-page-3-2560x1440.webp", MultiEmbeddedAsset("SitkaP1.Ui.multi.intro.art.ccf-intro-page-3-2560x1440.webp"), "image/webp"),
        ("multi/intro/fonts/newsreader-latin-roman.woff2", MultiEmbeddedAsset("SitkaP1.Ui.multi.intro.fonts.newsreader-latin-roman.woff2"), "font/woff2"),
        ("multi/intro/fonts/newsreader-latin-italic.woff2", MultiEmbeddedAsset("SitkaP1.Ui.multi.intro.fonts.newsreader-latin-italic.woff2"), "font/woff2"),
        ("multi/intro/fonts/figtree-latin.woff2", MultiEmbeddedAsset("SitkaP1.Ui.multi.intro.fonts.figtree-latin.woff2"), "font/woff2"),
    };

    // Fixed page text from Core only: the single-area status words and Crop labels, and the MA-1 / Pass 1 labels.
    private static readonly IReadOnlyDictionary<string, string> MultiLabels = new[] { typeof(PlayerLabels), typeof(CropLabels), typeof(MultiAreaLabels) }
        .SelectMany(type => type.GetFields(BindingFlags.Public | BindingFlags.Static))
        .Where(field => field.IsLiteral && field.FieldType == typeof(string))
        .ToDictionary(field => field.Name, field => (string)field.GetRawConstantValue()!, StringComparer.Ordinal);

    private readonly MultiSessionHost multiHost = null!;
    private readonly SaveV3Slots saveV3Slots = null!;
    private readonly int? testMaxViewBytesOverride;
    private int savesWritten; // successful slot writes in this process, only for the truthful shutdown line

    /// <summary>True when this process wrote at least one save slot (the shutdown line must not claim nothing was saved).</summary>
    internal bool SavesWritten => Volatile.Read(ref savesWritten) > 0;

    private MultiViewBudgetLimit ActiveStandBudget(int areaCount, int genesisStems) =>
        MultiViewBudget.ForStand(areaCount, genesisStems, testMaxViewBytesOverride);

    private MultiViewBudgetLimit ActiveLaneBudget(int totalAreaCount, int genesisStems) =>
        MultiViewBudget.ForLaneFiltered(totalAreaCount, genesisStems, testMaxViewBytesOverride);

    private MultiViewBudgetLimit ActiveCustomLaneBudget() =>
        MultiViewBudget.ForCustomLaneFiltered(testMaxViewBytesOverride);

    private void AddMultiAreaRoutes()
    {
        routes.Add("multi", new("GET", context => WriteAssetAsync(context, MultiPageHtml, "text/html; charset=utf-8")));
        routes.Add("multi.css", new("GET", context => WriteAssetAsync(context, MultiPageCss, "text/css; charset=utf-8")));
        routes.Add("multi/map/maplibre/adapter.css", new("GET", context => WriteAssetAsync(context, MultiEmbeddedAsset("SitkaP1.Ui.multi.map.maplibre.adapter.css"), "text/css; charset=utf-8")));
        routes.Add("multi/map/maplibre/vendor/maplibre-gl-6.20.0/maplibre-gl-loader.mjs", new("GET", context => WriteAssetAsync(context, MultiEmbeddedAsset("SitkaP1.Ui.multi.map.maplibre.vendor.maplibre-gl-6.20.0.maplibre-gl-loader.mjs"), "text/javascript; charset=utf-8")));
        routes.Add("multi/map/maplibre/vendor/maplibre-gl-6.20.0/maplibre-gl.mjs", new("GET", context => WriteAssetAsync(context, MultiEmbeddedAsset("SitkaP1.Ui.multi.map.maplibre.vendor.maplibre-gl-6.20.0.maplibre-gl.mjs"), "text/javascript; charset=utf-8")));
        routes.Add("multi/map/maplibre/vendor/maplibre-gl-6.20.0/maplibre-gl-worker.mjs", new("GET", context => WriteAssetAsync(context, MultiEmbeddedAsset("SitkaP1.Ui.multi.map.maplibre.vendor.maplibre-gl-6.20.0.maplibre-gl-worker.mjs"), "text/javascript; charset=utf-8")));
        routes.Add("multi/map/maplibre/vendor/maplibre-gl-6.20.0/maplibre-gl.css", new("GET", context => WriteAssetAsync(context, MultiEmbeddedAsset("SitkaP1.Ui.multi.map.maplibre.vendor.maplibre-gl-6.20.0.maplibre-gl.css"), "text/css; charset=utf-8")));
        foreach (var (route, asset) in MultiPageModules)
            routes.Add(route, new("GET", context => WriteAssetAsync(context, asset, "text/javascript; charset=utf-8")));
        const string packPrefix = "SitkaP1.Ui.multi.map.view25d.packs.";
        foreach (string resource in typeof(PlayerApi).Assembly.GetManifestResourceNames())
        {
            if (!resource.StartsWith(packPrefix, StringComparison.Ordinal) || !resource.EndsWith(".bin", StringComparison.Ordinal)) continue;
            var bytes = new Lazy<byte[]>(() => MultiEmbeddedAsset(resource));
            routes.Add("multi/map/view25d/packs/" + resource[packPrefix.Length..],
                new("GET", context => WriteAssetAsync(context, bytes.Value, "application/octet-stream")));
        }
        foreach (var (route, asset) in MultiArtAssets)
            routes.Add(route, new("GET", context => WriteAssetAsync(context, asset, "image/png")));
        foreach (var (route, asset, contentType) in MultiIntroAssets)
            routes.Add(route, new("GET", context => WriteAssetAsync(context, asset, contentType)));
        routes.Add("api/multi/view", new("GET", ReadMultiViewAsync));
        routes.Add("api/multi/manifest", new("GET", WriteMultiManifestAsync));
        // Phase 1 Save/Load: server-managed named slots only (no path, upload or download). Save captures under the engine
        // lock and writes outside it; Load validates and publishes inside it; a refusal changes nothing.
        routes.Add("api/multi/checkpoints", new("GET", ReadCheckpointAsync));
        routes.Add("api/multi/checkpoints/save", new("POST", context => MultiSaveAsync(context, checkpoint: true)));
        routes.Add("api/multi/checkpoints/load", new("POST", context => MultiLoadAsync(context, checkpoint: true)));
        routes.Add("api/multi/checkpoints/recover", new("POST", context => MultiRecoverAsync(context, checkpoint: true)));
        routes.Add("api/multi/saves", new("GET", ReadMultiSavesAsync));
        routes.Add("api/multi/save", new("POST", context => MultiSaveAsync(context, checkpoint: false)));
        routes.Add("api/multi/load", new("POST", context => MultiLoadAsync(context, checkpoint: false)));
        routes.Add("api/multi/saves/recover", new("POST", context => MultiRecoverAsync(context, checkpoint: false)));
        routes.Add("api/multi/hit", new("POST", MultiHitTestAsync));
        routes.Add("api/multi/cell", new("POST", ReadMultiCellAsync));
        routes.Add("api/multi/scots-pine/tree", new("POST", ReadMultiScotsPineTreeAsync));
        routes.Add("api/multi/birch-alder/tree", new("POST", ReadMultiBirchAlderTreeAsync));
        routes.Add("api/multi/competition", new("POST", ReadMultiCompetitionAsync));
        routes.Add("api/multi/crop/mark", new("POST", context => MultiCommandAsync<MultiTreeRequest>(context, MultiTreeMembers,
            (pair, request) => pair.Adapter.MarkCrop(request.Fence!, request.AreaId!, request.TreeId!),
            MultiDeltaKind.CropMark, r => new(r.ReplyMode, r.CompetitionTarget, r.AreaId, r.TreeId))));
        routes.Add("api/multi/crop/unmark", new("POST", context => MultiCommandAsync<MultiTreeRequest>(context, MultiTreeMembers,
            (pair, request) => pair.Adapter.UnmarkCrop(request.Fence!, request.AreaId!, request.TreeId!),
            MultiDeltaKind.CropUnmark, r => new(r.ReplyMode, r.CompetitionTarget, r.AreaId, r.TreeId))));
        // Habitat Tree marks (engine R2; mutually exclusive with Crop in the engine) and the read-only marteloscope reads
        // behind them (MultiApi.Habitat.cs). The batch-prune routes sit with the single Prune routes below.
        routes.Add("api/multi/habitat/mark", new("POST", context => MultiCommandAsync<MultiTreeRequest>(context, MultiTreeMembers,
            (pair, request) => RefusableMulti(pair, () => pair.Session.MarkHabitat(request.Fence!, request.AreaId!, request.TreeId!)),
            MultiDeltaKind.HabitatMark, r => new(r.ReplyMode, r.CompetitionTarget, r.AreaId, r.TreeId))));
        routes.Add("api/multi/habitat/unmark", new("POST", context => MultiCommandAsync<MultiTreeRequest>(context, MultiTreeMembers,
            (pair, request) => RefusableMulti(pair, () => pair.Session.UnmarkHabitat(request.Fence!, request.AreaId!, request.TreeId!)),
            MultiDeltaKind.HabitatUnmark, r => new(r.ReplyMode, r.CompetitionTarget, r.AreaId, r.TreeId))));
        routes.Add("api/multi/candidates", new("POST", ReadMultiCandidatesAsync));
        routes.Add("api/multi/tree/history", new("POST", ReadMultiTreeHistoryAsync));
        // Scenario 2 only: both go through the engine's rack-order choke point (WorkingMixedForestRackOrderChoke.cs), so a tree
        // taken out of the staged extraction rack goes back into it, with its remembered destination, whatever the page sent.
        // Every other woodland calls the adapter exactly as before.
        // disposition (optional, repair round 3): the destination the player confirmed for a rack tree whose earlier one is not
        // known; Scenario 2 only, and only for a tree going back into the staged rack. No other caller sends it.
        routes.Add("api/multi/pending/add", new("POST", context => MultiCommandAsync<MultiAddRequest>(context, MultiAddMembers,
            (pair, request) => pair.Session.IsWorkingMixedForest
                ? RefusableMulti(pair, () => pair.Session.AddFellOrder(request.Fence!, request.AreaId!, request.TreeId!, request.Reason!,
                    ExactRackDisposition(request.Disposition)))
                : request.Disposition is not null
                    ? RefusableMulti(pair, () => throw new P1Refusal("ExtractionRackScenarioOnly", "a felling destination is sent with an order only in Scenario 2 — Working Mixed Forest"))
                    : pair.Adapter.AddPending(request.Fence!, request.AreaId!, request.TreeId!, request.Reason!),
            MultiDeltaKind.PendingAdd, r => new(r.ReplyMode, r.CompetitionTarget, r.AreaId, r.TreeId))));
        routes.Add("api/multi/pending/remove", new("POST", context => MultiCommandAsync<MultiTreeRequest>(context, MultiTreeMembers,
            (pair, request) => pair.Session.IsWorkingMixedForest
                ? RefusableMulti(pair, () => pair.Session.RemoveFellOrder(request.Fence!, request.AreaId!, request.TreeId!))
                : pair.Adapter.RemovePending(request.Fence!, request.AreaId!, request.TreeId!),
            MultiDeltaKind.PendingRemove, r => new(r.ReplyMode, r.CompetitionTarget, r.AreaId, r.TreeId))));
        routes.Add("api/multi/plan/approve", new("POST", context => MultiCommandAsync<MultiFenceRequest>(context, MultiFenceMembers,
            (pair, request) => pair.Adapter.Approve(request.Fence!))));
        routes.Add("api/multi/plan/discard", new("POST", context => MultiCommandAsync<MultiFenceRequest>(context, MultiFenceMembers,
            (pair, request) => RefusableMulti(pair, () => pair.Session.DiscardPlan(request.Fence!)))));
        routes.Add("api/multi/plan/cancel", new("POST", context => MultiCommandAsync<MultiFenceRequest>(context, MultiFenceMembers,
            (pair, request) => pair.Adapter.CancelApproved(request.Fence!))));
        routes.Add("api/multi/plan/execute", new("POST", context => MultiCommandAsync<MultiExecuteRequest>(context, MultiExecuteMembers,
            (pair, request) => pair.Adapter.Execute(request.Fence!, request.PlanId!, request.ExecutionKey!))));
        routes.Add("api/multi/year/advance", new("POST", context => MultiCommandAsync<MultiAdvanceRequest>(context, MultiAdvanceMembers,
            (pair, request) => pair.Adapter.Advance(request.Fence!, request.ConsentToCancelWork))));
        // Phase 1 Step 2: dual time pacing (preview/skip), paged Decision -> Outcome history, and woodland spatial structure.
        routes.Add("api/multi/year/preview-review", new("POST", PreviewMultiReviewAsync));
        routes.Add("api/multi/year/skip", new("POST", SkipMultiYearsAsync));
        routes.Add("api/multi/history/index", new("GET", ReadMultiHistoryIndexAsync));
        routes.Add("api/multi/history/year", new("POST", ReadMultiHistoryYearAsync));
        routes.Add("api/multi/structure", new("GET", ReadMultiStructureAsync));
        // CCF-2D-UI-REDESIGN: read-only presentation projections (POST only because they carry the caller's fence).
        routes.Add("api/multi/plan/projection", new("POST", ReadMultiPlanProjectionAsync));
        routes.Add("api/multi/history/timeline", new("POST", ReadMultiHistoryTimelineAsync));
        routes.Add("api/multi/salvage/set", new("POST", context => MultiCommandAsync<MultiSalvageRequest>(context, MultiSalvageMembers,
            (pair, request) => RefusableMulti(pair, () => pair.Session.SetSalvage(request.Fence!, request.DeadwoodId!, request.Choice!.Value)))));
        routes.Add("api/multi/prune/add", new("POST", context => MultiCommandAsync<MultiTreeRequest>(context, MultiTreeMembers,
            (pair, request) => pair.Adapter.AddPrune(request.Fence!, request.AreaId!, request.TreeId!),
            MultiDeltaKind.PruneAdd, r => new(r.ReplyMode, r.CompetitionTarget, r.AreaId, r.TreeId))));
        routes.Add("api/multi/prune/remove", new("POST", context => MultiCommandAsync<MultiTreeRequest>(context, MultiTreeMembers,
            (pair, request) => pair.Adapter.RemovePrune(request.Fence!, request.AreaId!, request.TreeId!),
            MultiDeltaKind.PruneRemove, r => new(r.ReplyMode, r.CompetitionTarget, r.AreaId, r.TreeId))));
        // "Prune All Eligible Crop Trees" (engine R4): a read-only quote and ONE atomic queue of every eligible Crop Tree.
        routes.Add("api/multi/prune/batch/quote", new("POST", ReadMultiBatchPruneQuoteAsync));
        routes.Add("api/multi/prune/batch/queue", new("POST", context => MultiCommandAsync<MultiFenceRequest>(context, MultiFenceMembers,
            (pair, request) => RefusableMulti(pair, () => pair.Session.QueueBatchPrune(request.Fence!)))));
        // Pass 2 fenced biological Work Plan actions (zero edits to Core biology; all under single Pending -> Approve -> Execute gate).
        routes.Add("api/multi/clear/add", new("POST", context => MultiCommandAsync<MultiCellRequest>(context, MultiCellMembers,
            (pair, request) => RefusableMulti(pair, () => pair.Session.AddClearUndergrowth(request.Fence!, request.AreaId!, request.Column!.Value, request.Row!.Value)))));
        routes.Add("api/multi/clear/remove", new("POST", context => MultiCommandAsync<MultiCellRequest>(context, MultiCellMembers,
            (pair, request) => RefusableMulti(pair, () => pair.Session.RemoveClearUndergrowth(request.Fence!, request.AreaId!, request.Column!.Value, request.Row!.Value)))));
        routes.Add("api/multi/plant/add", new("POST", context => MultiCommandAsync<MultiPlantRequest>(context, MultiPlantMembers,
            (pair, request) => RefusableMulti(pair, () => pair.Session.AddPlant(request.Fence!, request.AreaId!, request.SpeciesId!, (float)request.XM!.Value, (float)request.ZM!.Value)))));
        routes.Add("api/multi/shelter/add", new("POST", context => MultiCommandAsync<MultiPointRequest>(context, MultiPointMembers,
            (pair, request) => RefusableMulti(pair, () => pair.Session.AddShelter(request.Fence!, request.AreaId!, (float)request.XM!.Value, (float)request.ZM!.Value)))));
        routes.Add("api/multi/spot-clear/add", new("POST", context => MultiCommandAsync<MultiPointRequest>(context, MultiPointMembers,
            (pair, request) => RefusableMulti(pair, () => pair.Session.AddSpotClear(request.Fence!, request.AreaId!, (float)request.XM!.Value, (float)request.ZM!.Value)))));
        routes.Add("api/multi/planting/remove", new("POST", context => MultiCommandAsync<MultiPlantingRemoveRequest>(context, MultiPlantingRemoveMembers,
            (pair, request) => RefusableMulti(pair, () => pair.Session.RemovePlanting(request.Fence!, request.OrderId!)))));
        // Phase 2B-2a / 2B-2b Economy UI endpoints (server-authoritative; zero JS economy math; Off payloads stay byte-comparable).
        routes.Add("api/multi/economy/view", new("GET", ReadMultiEconomyViewAsync));
        routes.Add("api/multi/economy/session", new("POST", SwitchMultiEconomySessionAsync));
        routes.Add("api/multi/economy/quote", new("POST", QuoteMultiEconomyAsync));
        routes.Add("api/multi/economy/executor", new("POST", SetMultiOrderExecutorAsync));
        routes.Add("api/multi/economy/disposition", new("POST", SetMultiFellingDispositionAsync));
        routes.Add("api/multi/economy/history/year", new("POST", ReadMultiEconomyHistoryYearAsync));
        // Phase 2A-2 Forest Maker woodland creation & C-FENCE lane-filtered stand reads.
        routes.Add("api/multi/stand", new("GET", ReadMultiStandAsync, ReadMultiStandPostAsync));
        routes.Add("api/multi/woodland/options", new("GET", ReadMultiWoodlandOptionsAsync));
        routes.Add("api/multi/woodland/preview", new("POST", PreviewMultiWoodlandAsync));
        routes.Add("api/multi/woodland/new", new("POST", NewMultiWoodlandAsync));
        // Woodland Inspection Part 2: offline built-in real-woodland catalogue and read-only Year-0 survey inspection.
        AddWoodlandInspectionRoutes();
        // Import Local Survey / Drone-LiDAR Woodland (MultiApi.SurveyUpload.cs): the same load route also accepts a survey file.
        ExtendInspectionRoutesForUploads();
        // Extend Treatment (extrapolation Part 2): read-only preview and one atomic Accept into Work Plan (MultiApi.ExtendTreatment.cs).
        AddExtendTreatmentRoutes();
        AddQuickMarkRoutes();
        // Scenario 2 — Cut New Extraction Rack (MultiApi.ExtractionRack.cs): a read-only options read and one fenced stage.
        AddExtractionRackRoutes();
        routes.Add("api/multi/scenario-two", new("GET", ReadScenarioTwoAsync)); // Scenario 2 metadata and ground (MultiApi.ScenarioTwo.cs).
        AddUnityBridgeRoutes(); // Keep last so the lease covers every registered POST, including single-area commands.
        AddCalibrationRoutes(); // After the lease wrapper on purpose: the Calibration Workbench never writes the player session.
    }

    private static MultiAreaCommandResult RefusableMulti(MultiSessionState state, Func<MultiAreaCommandResult> command)
    {
        try { return command(); }
        catch (P1Refusal refusal)
        {
            return new MultiAreaCommandResult(state.Adapter.Read(), null, null, refusal.Code, refusal.Message);
        }
    }

    private static IReadOnlyDictionary<string, IReadOnlyList<PlayerMapItem>> ScenesOf(MultiAreaSessionView view)
    {
        var elevation = GroundElevationProfile.ForView(view);
        return view.Areas.ToDictionary(area => area.AreaId, area => MultiAreaProjection.Scene(view, area, elevation),
            StringComparer.Ordinal);
    }

    private static async Task<T?> ReadMultiRequestAsync<T>(HttpContext context, IReadOnlyList<string> required,
        (string Member, string Instead)? optionalWith = null) where T : class
    {
        if (!IsJsonContentType(context.Request.ContentType))
        {
            await WriteErrorAsync(context, StatusCodes.Status415UnsupportedMediaType, "UnsupportedMediaType",
                "send Content-Type: application/json; nothing changed");
            return null;
        }
        byte[]? body = await ReadBoundedBodyAsync(context.Request, context.RequestAborted);
        if (body is null)
        {
            await WriteErrorAsync(context, StatusCodes.Status413PayloadTooLarge, "RequestTooLarge",
                FormattableString.Invariant($"request bodies are limited to {MaxBodyBytes} bytes; nothing changed"));
            return null;
        }
        T? request = null;
        string problem = "the body must be one JSON object";
        try
        {
            using var document = JsonDocument.Parse(body);
            RequireUniqueMembers(document.RootElement);
            foreach (string path in required)
                if (path != optionalWith?.Member || !SendsList(document.RootElement, optionalWith.Value.Instead))
                    RequireMember(document.RootElement, path);
            RequireBoundedText(document.RootElement);
            request = JsonSerializer.Deserialize<T>(body, RequestJson);
        }
        catch (JsonException parse)
        {
            problem = parse.Message;
        }
        if (request is null)
            await WriteErrorAsync(context, StatusCodes.Status400BadRequest, "BadRequest", problem + "; nothing changed");
        return request;
    }

    // A required member may be left out only beside a non-empty list sent in its place.
    private static bool SendsList(JsonElement root, string name) =>
        root.ValueKind == JsonValueKind.Object && root.TryGetProperty(name, out var list) &&
        list.ValueKind == JsonValueKind.Array && list.GetArrayLength() > 0;

    private static void RequireMember(JsonElement root, string path)
    {
        var current = root;
        foreach (string name in path.Split('.'))
        {
            if (current.ValueKind != JsonValueKind.Object || !current.TryGetProperty(name, out var next) ||
                next.ValueKind == JsonValueKind.Null)
                throw new JsonException("missing or null member: " + path);
            current = next;
        }
    }

    private static void RequireBoundedText(JsonElement root)
    {
        if (root.ValueKind != JsonValueKind.Object) throw new JsonException("the body must be one JSON object");
        foreach (var (name, limit) in new[] { ("areaId", MaxIdLength), ("treeId", MaxIdLength), ("speciesId", MaxIdLength),
                     ("orderId", MaxIdLength), ("deadwoodId", MaxIdLength), ("planId", MaxPlanKeyLength), ("executionKey", MaxPlanKeyLength),
                     ("kind", MaxIdLength), ("targetKey", MaxIdLength), ("executor", MaxIdLength), ("disposition", MaxIdLength),
                     ("slot", 48), ("label", 64) })
        {
            if (!root.TryGetProperty(name, out var value) || value.ValueKind != JsonValueKind.String) continue;
            string text = value.GetString()!;
            if (text.Length == 0 || text.Length > limit || text.Any(ch => char.IsWhiteSpace(ch) || char.IsControl(ch)))
                throw new JsonException(FormattableString.Invariant($"{name} must be 1-{limit} characters without whitespace"));
        }
        if (root.TryGetProperty("reason", out var reason) && reason.ValueKind == JsonValueKind.String &&
            reason.GetString()!.Length > MaxReasonLength)
            throw new JsonException(FormattableString.Invariant($"reason is limited to {MaxReasonLength} characters"));
    }

    private sealed record MultiFenceRequest(MultiAreaFence? Fence);

    private sealed record MultiTreeRequest(MultiAreaFence? Fence, string? AreaId, string? TreeId,
        string? ReplyMode = null, MultiCompetitionTargetRequest? CompetitionTarget = null);

    private sealed record MultiAddRequest(MultiAreaFence? Fence, string? AreaId, string? TreeId, string? Reason,
        string? Disposition = null, string? ReplyMode = null, MultiCompetitionTargetRequest? CompetitionTarget = null);

    private sealed record MultiExecuteRequest(MultiAreaFence? Fence, string? PlanId, string? ExecutionKey);

    private sealed record MultiAdvanceRequest(MultiAreaFence? Fence, bool ConsentToCancelWork);

    // Cycles is optional: absent = the existing 1..5-year Skip to Review press; 2 or 3 = a multi-cycle skip whose targetYear
    // must equal the fence year + cycles x the 4-year review gap (the year the player was shown before confirming).
    // JsonElement distinguishes a missing member (Undefined) from an explicit null (Null).
    private sealed record MultiSkipRequest(MultiAreaFence? Fence, int? TargetYear, JsonElement Cycles = default);

    private sealed record MultiHistoryYearRequest(MultiAreaFence? Fence, int? Year);

    private sealed record MultiHitRequest(MultiAreaFence? Fence, string? AreaId, double? U, double? V);

    private sealed record MultiCellRequest(MultiAreaFence? Fence, string? AreaId, int? Column, int? Row);

    private sealed record MultiPlantRequest(
        MultiAreaFence? Fence,
        string? AreaId,
        string? SpeciesId,
        [property: JsonPropertyName("xM")] double? XM,
        [property: JsonPropertyName("zM")] double? ZM);

    private sealed record MultiPointRequest(
        MultiAreaFence? Fence,
        string? AreaId,
        [property: JsonPropertyName("xM")] double? XM,
        [property: JsonPropertyName("zM")] double? ZM);

    private sealed record MultiPlantingRemoveRequest(MultiAreaFence? Fence, string? OrderId);

    private sealed record MultiEconomySessionRequest(MultiAreaFence? Fence, bool Enabled, bool ConfirmReset);

    private sealed record MultiEconomyExecutorRequest(
        MultiAreaFence? Fence,
        string? Kind,
        string? AreaId,
        string? TargetKey,
        string? Executor,
        string? ReplyMode = null,
        MultiCompetitionTargetRequest? CompetitionTarget = null);

    private sealed record MultiEconomyDispositionRequest(
        MultiAreaFence? Fence,
        string? AreaId,
        string? TreeId,
        string? Disposition,
        string? ReplyMode = null,
        MultiCompetitionTargetRequest? CompetitionTarget = null);

    private static byte[] MultiEmbeddedAsset(string logicalName)
    {
        using var stream = typeof(PlayerApi).Assembly.GetManifestResourceStream(logicalName)
            ?? throw new InvalidOperationException("the /multi page asset " + logicalName + " is not embedded in this build");
        using var copy = new MemoryStream();
        stream.CopyTo(copy);
        return copy.ToArray();
    }
}
