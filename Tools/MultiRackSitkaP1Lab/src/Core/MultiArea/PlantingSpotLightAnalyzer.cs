namespace SitkaP1.Core;

// Planting Spot Light (pure engine, part 1): a read-only query that inspects one ground point (x, z) of a woodland for
// underplanting with European beech or Sessile oak.
//
// It answers four questions about the point, all from existing engine rules:
//   1. How much modelled light reaches the forest floor here?   (the canopy light kernel, CanopyLightEvaluator)
//   2. Which living trees shade it, and by how much?            (the kernel's own per-tree factor, CanopyLightEvaluator.ShadeAt)
//   3. What if I felled these few trees? (preview only)         (the same kernel over the woodland without those trees)
//   4. What does that light mean for a young beech or oak?      (the Phase 2 juvenile light tables, Phase2Juvenile)
//
// Nothing here changes anything: no stand state, RNG, Work Plan or save is touched, and every input record is immutable.
// The light is a modelled index (Unity k10a10 proxy), not measured light. The species guidance is information only; it
// never grades the player and never blocks planting.

/// <summary>One rack of the stand to inspect: its polygon, all its trees (any state) and its Crop / Habitat marks.</summary>
internal sealed record PlantingSpotRack(string RackId, IReadOnlyList<MultiAreaVertex> Polygon, IReadOnlyList<AnnualTree> Trees)
{
    public IReadOnlyList<string> CropTreeIds { get; init; } = Array.Empty<string>();
    public IReadOnlyList<string> HabitatTreeIds { get; init; } = Array.Empty<string>();
}

/// <summary>
/// The stand the inspector reads: every rack, the species of each tree (a tree missing from the map is Sitka spruce) and
/// the stand origin used by the existing rack containment rule (true custom lanes, false legacy, null marker decides).
/// </summary>
internal sealed record PlantingSpotStand(IReadOnlyList<PlantingSpotRack> Racks)
{
    public IReadOnlyDictionary<string, string> TreeSpecies { get; init; } =
        new Dictionary<string, string>(StringComparer.Ordinal);

    public bool? CustomLanes { get; init; }

    /// <summary>
    /// The stand of one committed session view. Pass the session's Phase 2 tree species when it has them
    /// (<c>ReadPhase2View().TreeSpecies</c>); without them every tree is reported as Sitka spruce.
    /// </summary>
    public static PlantingSpotStand FromView(MultiAreaSessionView view,
        IReadOnlyDictionary<string, string>? treeSpecies = null, bool? customLanes = null)
    {
        ArgumentNullException.ThrowIfNull(view);
        var racks = view.Areas.Select(area => new PlantingSpotRack(area.AreaId, area.Polygon, area.Trees)
        {
            CropTreeIds = area.CropTreeIds,
            HabitatTreeIds = area.HabitatTreeIds,
        }).ToArray();
        return new PlantingSpotStand(Array.AsReadOnly(racks))
        {
            TreeSpecies = treeSpecies ?? new Dictionary<string, string>(StringComparer.Ordinal),
            CustomLanes = customLanes,
        };
    }
}

/// <summary>One living tree that shades the inspected point (its kernel influence there is above zero).</summary>
/// <param name="ShadeReachM">Crown radius × 1 + 2.5 m: beyond this distance the tree casts no modelled shade here.</param>
/// <param name="ShadeInfluence">This tree's own factor of the light kernel at the point, 0..1.</param>
/// <param name="MarginalLightIfRemoved">
/// How much the point's CURRENT light index would rise if this one tree alone were removed (light without it − light now).
/// It ignores any preview fells, so it is the same number whether or not the tree is in the preview.
/// </param>
internal sealed record PlantingSpotShadingTree(string TreeId, string RackId, string Species, float XM, float ZM, float DistanceM,
    float DbhCm, float HeightM, float CrownRadiusM, float ShadeReachM, float ShadeInfluence, float MarginalLightIfRemoved,
    bool IsPreviewFelled, bool IsCropTree, bool IsHabitatTree);

/// <summary>One 2.5 m ground-light cell near the point: the same lattice, centre and rack rule as the canopy light field.</summary>
internal sealed record PlantingSpotPatchCell(string RackId, int Column, int Row, float CentreXM, float CentreZM, double DistanceM,
    float CurrentLight, float PreviewLight);

/// <summary>
/// What the modelled light means for one young broadleaf, from the engine's existing juvenile light tables.
/// GrowthResponse is the fraction of the full modelled juvenile height growth (the growth table); LightSurvival is the
/// annual light-only survival factor (1 means no modelled shade losses); FullGrowthLightIndex is the first light index at
/// which the growth table reaches full growth; PromotionMinimumLight is the light a 3.5 m juvenile needs to grow on into a
/// tree. Readiness is one of the <see cref="PlantingSpotLightAnalyzer"/> readiness flags. Guidance only: planting is never blocked.
/// </summary>
internal sealed record PlantingSpotSpeciesGuidance(string SpeciesId, string CommonName,
    float CurrentGrowthResponse, float PreviewGrowthResponse, double CurrentLightSurvival, double PreviewLightSurvival,
    float FullGrowthLightIndex, float PromotionMinimumLight, bool CurrentMeetsPromotionLight, bool PreviewMeetsPromotionLight,
    string CurrentReadiness, string PreviewReadiness, string Guidance);

/// <summary>
/// The immutable answer of one inspection. When <see cref="IsInsideStand"/> is false the query was refused cleanly:
/// <see cref="RefusalCode"/> says why, the light values are null and every list is empty.
/// </summary>
internal sealed record PlantingSpotInspectionResult(
    bool IsInsideStand,
    string? RackId,
    string? RefusalCode,
    string? RefusalMessage,
    double XM,
    double ZM,
    float? CurrentLightIndex,
    float? PreviewLightIndex,
    float? LightGain,
    string? CurrentLightBand,
    string? PreviewLightBand,
    IReadOnlyList<string> PreviewFellTreeIds,
    IReadOnlyList<PlantingSpotShadingTree> ShadingTrees,
    double PatchRadiusM,
    double PatchCellM,
    IReadOnlyList<PlantingSpotPatchCell> LocalLightPatch,
    IReadOnlyList<PlantingSpotSpeciesGuidance> SpeciesGuidance,
    string LightLabel,
    IReadOnlyList<string> Notes);

internal static class PlantingSpotLightAnalyzer
{
    public const double DefaultPatchRadiusM = 12.0;
    /// <summary>Largest local patch radius accepted (a query-size bound, not a biological value).</summary>
    public const double MaximumPatchRadiusM = 50.0;
    /// <summary>The patch uses the canopy light field's default 2.5 m lattice.</summary>
    public const double PatchCellM = CanopyLightEvaluator.DefaultLightCellM;

    // Readiness flags (plain words for the page; information only).
    public const string ReadinessFullGrowth = "FullGrowth";
    public const string ReadinessReducedGrowth = "ReducedGrowth";
    public const string ReadinessShadeLosses = "ShadeLosses";
    public const string ReadinessNoGrowth = "NoGrowth";

    // Refusal codes. A refusal is a normal result, never an exception.
    public const string RefusalStandMissing = "PlantingSpotStandMissing";
    public const string RefusalCoordinatesInvalid = "PlantingSpotCoordinatesInvalid";
    public const string RefusalPatchRadiusInvalid = "PlantingSpotPatchRadiusInvalid";
    public const string RefusalTreeIdNotUnique = "PlantingSpotTreeIdNotUnique";
    public const string RefusalOutsideStand = "PlantingSpotOutsideStand";
    public const string RefusalPreviewTreeNotLiving = "PlantingSpotPreviewTreeNotLiving";

    /// <summary>
    /// The light words the /multi page already shows for a light index (src/Ui/multi/store.js LIGHT_WORDS): below 0.10
    /// Very shaded, below 0.35 Low, below 0.65 Moderate, otherwise Bright. Core has no copy of its own, so it is repeated here.
    /// </summary>
    private static readonly (float Below, string Word)[] LightWords =
    {
        (0.1f, "Very shaded"), (0.35f, "Low"), (0.65f, "Moderate"), (float.PositiveInfinity, "Bright"),
    };

    public static readonly IReadOnlyList<string> Notes = Array.AsReadOnly(new[]
    {
        "Light here is the engine's modelled light index (0 deep shade to 1 open ground), not measured light.",
        "Only living trees cast shade; stumps, fallen deadwood and standing dead trees cast none. Trees in every rack count, " +
            "so a tree across a rack boundary can shade this spot.",
        "Preview fells are a what-if only: no tree is felled and no Work Plan, save or random draw changes.",
        "Young beech and oak responses come from the engine's juvenile light tables: " + Phase2Evidence.Calibration + ".",
        "Light is only one factor: bramble, bracken and browsing also affect young trees. This is guidance, not a score, " +
            "and it never stops you planting.",
    });

    /// <summary>
    /// Inspects the ground point (<paramref name="xM"/>, <paramref name="zM"/>) of <paramref name="stand"/>. Never throws for a
    /// bad point: a point outside every rack (or exactly on a rack edge), a non-finite point, an invalid patch radius, a
    /// preview tree that is not a living tree of the stand, or a stand with a repeated tree ID gives a refusal result.
    /// </summary>
    public static PlantingSpotInspectionResult Inspect(PlantingSpotStand stand, double xM, double zM,
        IReadOnlyCollection<string>? previewFellTreeIds = null, double patchRadiusM = DefaultPatchRadiusM)
    {
        if (stand is null || stand.Racks is null)
            return Refused(RefusalStandMissing, "No stand was given.", xM, zM, patchRadiusM);
        if (!double.IsFinite(xM) || !double.IsFinite(zM))
            return Refused(RefusalCoordinatesInvalid, "The point must be finite metres.", xM, zM, patchRadiusM);
        if (!double.IsFinite(patchRadiusM) || patchRadiusM <= 0.0 || patchRadiusM > MaximumPatchRadiusM)
            return Refused(RefusalPatchRadiusInvalid,
                "The local patch radius must be above 0 m and at most " + MaximumPatchRadiusM + " m.", xM, zM, patchRadiusM);

        // Which rack owns each tree (tree IDs are unique across the woodland, as the canopy evaluator requires).
        var rackOfTree = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var rack in stand.Racks)
            foreach (var tree in rack.Trees)
                if (!rackOfTree.TryAdd(tree.TreeId, rack.RackId))
                    return Refused(RefusalTreeIdNotUnique, "Tree IDs must be unique across the woodland: " + tree.TreeId,
                        xM, zM, patchRadiusM);

        // Rack polygons checked against the stand origin once, exactly as the planting rules do.
        var polygons = new List<(string RackId, IReadOnlyList<MultiAreaVertex> Polygon)>();
        foreach (var rack in stand.Racks)
        {
            try
            {
                polygons.Add((rack.RackId, SimpleLanePolygon.ForOrigin(rack.Polygon, stand.CustomLanes, rack.RackId)));
            }
            catch (P1Refusal refusal)
            {
                // Keep the engine's code; the message is reworded for the page (it says rack, never lane).
                return Refused(refusal.Code, "The outline of rack " + rack.RackId + " is not valid for this woodland.",
                    xM, zM, patchRadiusM);
            }
        }

        string? rackId = RackAt(polygons, xM, zM);
        if (rackId is null)
            return Refused(RefusalOutsideStand,
                "This point is not inside any rack of the woodland (it is outside the woodland or exactly on a rack edge).",
                xM, zM, patchRadiusM);

        // The connected woodland: every living tree of every rack, in ordinal TreeId order (the canopy evaluator's order).
        AnnualTree[] woodland = CrownModel.Woodland(stand.Racks.SelectMany(rack => rack.Trees));

        // Preview fells: living trees of this stand only. The preview woodland is the same list without them, which is
        // exactly the woodland a real Fell would leave (a felled tree is no longer living).
        var preview = new SortedSet<string>(StringComparer.Ordinal);
        foreach (string id in previewFellTreeIds ?? Array.Empty<string>())
        {
            if (id is null || !woodland.Any(tree => tree.TreeId == id))
                return Refused(RefusalPreviewTreeNotLiving,
                    "A preview fell must name a living tree of this woodland: " + (id ?? "(none)"), xM, zM, patchRadiusM);
            preview.Add(id);
        }
        AnnualTree[] previewWoodland = woodland.Where(tree => !preview.Contains(tree.TreeId)).ToArray();

        // 1. The light at the point, now and with the preview fells.
        float x = (float)xM, z = (float)zM;
        float current = CanopyLightEvaluator.LightIndexAt(x, z, woodland);
        float previewLight = CanopyLightEvaluator.LightIndexAt(x, z, previewWoodland);

        // 2. Every living tree that shades the point, strongest first (ties: ascending TreeId).
        var crop = stand.Racks.SelectMany(rack => rack.CropTreeIds).ToHashSet(StringComparer.Ordinal);
        var habitat = stand.Racks.SelectMany(rack => rack.HabitatTreeIds).ToHashSet(StringComparer.Ordinal);
        var shading = new List<PlantingSpotShadingTree>();
        foreach (var tree in woodland)
        {
            var shade = CanopyLightEvaluator.ShadeAt(x, z, tree);
            if (shade.Influence <= 0f) continue;
            var withoutTree = woodland.Where(other => other.TreeId != tree.TreeId).ToArray();
            float marginal = CanopyLightEvaluator.LightIndexAt(x, z, withoutTree) - current;
            shading.Add(new PlantingSpotShadingTree(tree.TreeId, rackOfTree[tree.TreeId], SpeciesOf(stand, tree.TreeId),
                tree.XM, tree.ZM, shade.DistanceM, tree.DbhCm, tree.HeightM, tree.CrownRadiusM, shade.ReachM, shade.Influence,
                marginal, preview.Contains(tree.TreeId), crop.Contains(tree.TreeId), habitat.Contains(tree.TreeId)));
        }
        var ranked = shading
            .OrderByDescending(tree => tree.ShadeInfluence)
            .ThenBy(tree => tree.TreeId, StringComparer.Ordinal)
            .ToArray();

        // 3. The local floor-light patch, now and with the preview fells.
        var patch = LocalPatch(polygons, xM, zM, patchRadiusM, woodland, previewWoodland);

        // 4. What the light means for young beech and oak.
        var guidance = Phase2Species.Broadleaves
            .Select(species => Guidance(species, current, previewLight, preview.Count > 0))
            .ToArray();

        return new PlantingSpotInspectionResult(true, rackId, null, null, xM, zM, current, previewLight, previewLight - current,
            LightBand(current), LightBand(previewLight), Array.AsReadOnly(preview.ToArray()), Array.AsReadOnly(ranked),
            patchRadiusM, PatchCellM, patch, Array.AsReadOnly(guidance), CanopyLightEvaluator.Label, Notes);
    }

    /// <summary>The page's light word for a light index (see <see cref="LightWords"/>).</summary>
    public static string LightBand(float lightIndex)
    {
        foreach (var (below, word) in LightWords)
            if (lightIndex < below) return word;
        return LightWords[^1].Word;
    }

    // ------------------------------------------------------------------------------------------------ helpers

    /// <summary>The first rack whose polygon strictly contains the point (the planting rule); null when none does.</summary>
    private static string? RackAt(List<(string RackId, IReadOnlyList<MultiAreaVertex> Polygon)> polygons, double x, double z)
    {
        foreach (var (rackId, polygon) in polygons)
            if (Stage5Promotion.StrictlyInside(polygon, x, z)) return rackId;
        return null;
    }

    /// <summary>
    /// Every 2.5 m light cell whose centre is within <paramref name="radiusM"/> of the point and strictly inside a rack. The
    /// lattice is anchored at the world origin and the centre is computed exactly as the canopy light field computes it, so
    /// each cell's current light equals that rack's light-field cell bit for bit. Row-major order (south to north, west to east).
    /// </summary>
    private static IReadOnlyList<PlantingSpotPatchCell> LocalPatch(
        List<(string RackId, IReadOnlyList<MultiAreaVertex> Polygon)> polygons, double xM, double zM, double radiusM,
        AnnualTree[] woodland, AnnualTree[] previewWoodland)
    {
        const double cell = PatchCellM;
        int c0 = (int)Math.Floor((xM - radiusM) / cell), c1 = (int)Math.Floor((xM + radiusM) / cell);
        int r0 = (int)Math.Floor((zM - radiusM) / cell), r1 = (int)Math.Floor((zM + radiusM) / cell);
        var cells = new List<PlantingSpotPatchCell>();
        for (int r = r0; r <= r1; r++)
        for (int c = c0; c <= c1; c++)
        {
            float cx = (float)((c + 0.5) * cell);
            float cz = (float)((r + 0.5) * cell);
            double dx = cx - xM, dz = cz - zM;
            double distance = Math.Sqrt(dx * dx + dz * dz);
            if (distance > radiusM) continue;
            string? rackId = RackAt(polygons, cx, cz);
            if (rackId is null) continue;
            cells.Add(new PlantingSpotPatchCell(rackId, c, r, cx, cz, distance,
                CanopyLightEvaluator.LightIndexAt(cx, cz, woodland), CanopyLightEvaluator.LightIndexAt(cx, cz, previewWoodland)));
        }
        return cells.AsReadOnly();
    }

    private static string SpeciesOf(PlantingSpotStand stand, string treeId) =>
        stand.TreeSpecies.TryGetValue(treeId, out var id) ? id : Phase2Species.SitkaId;

    private static PlantingSpotSpeciesGuidance Guidance(Phase2Species species, float current, float preview, bool hasPreview)
    {
        string name = species.SpeciesId == Phase2Species.BeechId ? "European beech" : "Sessile oak";
        float fullGrowthLight = FullGrowthLight(species);
        float growthNow = Phase2Juvenile.LightResponse(species, current);
        float growthPreview = Phase2Juvenile.LightResponse(species, preview);
        double survivalNow = Phase2Juvenile.LightSurvival(species, current);
        double survivalPreview = Phase2Juvenile.LightSurvival(species, preview);
        bool promoteNow = current >= species.PromotionMinimumLight;
        bool promotePreview = preview >= species.PromotionMinimumLight;

        string text = name + ": " + Sentence(species, current, growthNow, survivalNow, promoteNow, fullGrowthLight);
        if (hasPreview)
            text += " With the preview fells: " + Sentence(species, preview, growthPreview, survivalPreview, promotePreview, fullGrowthLight);
        text += " Guidance only; planting is not blocked.";

        return new PlantingSpotSpeciesGuidance(species.SpeciesId, name, growthNow, growthPreview, survivalNow, survivalPreview,
            fullGrowthLight, species.PromotionMinimumLight, promoteNow, promotePreview,
            Readiness(growthNow, survivalNow), Readiness(growthPreview, survivalPreview), text);
    }

    /// <summary>NoGrowth when the growth table gives nothing; ShadeLosses when light survival is below 1; then Full / Reduced.</summary>
    private static string Readiness(float growthResponse, double lightSurvival)
    {
        if (growthResponse <= 0f) return ReadinessNoGrowth;
        if (lightSurvival < 1.0) return ReadinessShadeLosses;
        return growthResponse >= 1f ? ReadinessFullGrowth : ReadinessReducedGrowth;
    }

    /// <summary>The first light index at which the species' juvenile growth table reaches full growth (factor 1).</summary>
    private static float FullGrowthLight(Phase2Species species)
    {
        for (int i = 0; i < species.GrowthFactor.Length; i++)
            if (species.GrowthFactor[i] >= 1f) return species.GrowthLight[i];
        return 1f;
    }

    private static string Sentence(Phase2Species species, float light, float growth, double survival, bool canPromote,
        float fullGrowthLight)
    {
        var inv = System.Globalization.CultureInfo.InvariantCulture;
        string s = string.Format(inv, "at a modelled light index of {0:0.00} ({1}) a young tree here grows at about {2:0}% of its " +
            "full modelled height growth (full from {3:0.00}); ", light, LightBand(light), 100.0 * growth, fullGrowthLight);
        s += survival < 1.0
            ? string.Format(inv, "the model loses about {0:0}% of young trees a year to shade; ", 100.0 * (1.0 - survival))
            : "no modelled shade losses; ";
        s += canPromote
            ? string.Format(inv, "at {0:0.##} m tall it can grow on into a tree in this light.", species.PromotionHeightM)
            : string.Format(inv, "at {0:0.##} m tall it grows on into a tree only where the index is at least {1:0.00}.",
                species.PromotionHeightM, species.PromotionMinimumLight);
        return s;
    }

    private static PlantingSpotInspectionResult Refused(string code, string message, double xM, double zM, double patchRadiusM) =>
        new(false, null, code, message, xM, zM, null, null, null, null, null, Array.Empty<string>(),
            Array.Empty<PlantingSpotShadingTree>(), patchRadiusM, PatchCellM, Array.Empty<PlantingSpotPatchCell>(),
            Array.Empty<PlantingSpotSpeciesGuidance>(), CanopyLightEvaluator.Label, Notes);
}
