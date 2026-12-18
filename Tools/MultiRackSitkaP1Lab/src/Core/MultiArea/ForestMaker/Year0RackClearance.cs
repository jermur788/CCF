using System.Globalization;
using SitkaP1.Core.CustomWoodlandBuilder;
using SitkaP1.Core.Corridors;
using SitkaP1.Core.Corridors.Year0;

namespace SitkaP1.Core;

/// <summary>
/// Year-0 unplanted extraction corridors (extraction racks) for rectangular woodlands. These are a gameplay and management
/// representation of extraction racks left unplanted at creation, not an ecological claim, and are applied only behind a
/// persisted recipe opt-in, so a save made before the opt-in existed still regenerates its original genesis.
/// <para>
/// Scenario 1 tutorial starter (<see cref="ForestMakerRecipe.ClearYear0RackCorridor"/>): the Year-0 unplanted extraction
/// corridor for the Scenario 1 tutorial starter stand (a 40 x 40 m, 2-lane, pure-Sitka
/// woodland). A 4.0 m strip from X = 18.0 m to X = 22.0 m, the full 40 m length, straddles the shared rack boundary at
/// X = 20.0 m and is left without stems. The strip comes from the existing Year-0 rack layout generator, so the
/// geometry has one owner; this class only decides which recipe it applies to and turns the layout into a point test.
/// Gameplay calibration (a tutorial convenience), not an ecological claim.
/// </para>
/// <para>
/// Demo 1 rectangular woodland (<see cref="ForestMakerRecipe.ClearExtractionRackCorridors"/>): one 4.0 m corridor on every
/// shared boundary between two adjacent racks (N racks give N - 1 corridors), running the full length of the stand. Each
/// corridor is centred exactly on the Demo 1 cell-ownership boundary (<see cref="ForestMakerGenerator.LaneBoundaryMm"/>), so it
/// straddles the two racks it serves equally. The outer woodland edges never carry a corridor.
/// </para>
/// </summary>
internal static class Year0RackClearance
{
    // Starter shape from the Scenario 1 tutorial lesson (01-reading-releasing.js), including its seed. The shape alone is
    // not enough: a user can build the same 40 x 40 m stand with another seed, and that stand must stay uncleared. The
    // clearance is applied only when the recipe also carries the persisted ClearYear0RackCorridor opt-in, so a save made
    // before the opt-in existed still regenerates its original genesis.
    internal const int StarterSeed = 20261130;
    private const int StarterSideM = 40;
    private const int StarterLaneCount = 2;
    private const int StarterAgeYears = 25;
    private const int StarterStemsPerHa = 1_800;

    // 4 m wide rack, one rack line at 20 m from the western edge (spacing 20 m, offset 20 m), running north-south.
    private const double RackWidthM = 4.0;
    private const double RackSpacingM = 20.0;
    private const double RackEdgeOffsetM = 20.0;

    /// <summary>True only for the exact Scenario 1 starter stand (shape and seed); every other recipe returns false.</summary>
    internal static bool AppliesTo(ForestMakerRecipe recipe)
    {
        ArgumentNullException.ThrowIfNull(recipe);
        return recipe.PresetId is null
            && recipe.CustomWoodland is null
            && recipe.Seed == StarterSeed
            && recipe.WidthM == StarterSideM
            && recipe.LengthM == StarterSideM
            && recipe.LaneCount == StarterLaneCount
            && recipe.StartAgeYears == StarterAgeYears
            && recipe.StemsPerHa == StarterStemsPerHa
            && recipe.SpeciesMix == ForestMakerSpeciesMix.PureSitka
            && recipe.OakPercent == 0
            && recipe.BeechPercent == 0;
    }

    /// <summary>
    /// Width of every Demo 1 extraction corridor, metres: the generator default (4.0 m), inside the 3.5-4.0 m band the
    /// Demo 1 brief asks for. Gameplay calibration, not a site prescription.
    /// </summary>
    internal const double Demo1CorridorWidthM = Year0RackLayoutGenerator.DefaultWidthM;

    /// <summary>
    /// Narrowest management rack any Demo 1 woodland may have, metres: the woodland width divided by the rack count must be
    /// at least 14.0 m (owner decision, 11 December 2026). New woodlands are refused at creation and saved Demo 1 recipes
    /// are refused on load (<see cref="RequireDemo1SavedRacksWideEnough"/>). An interior rack loses half a 4.0 m corridor on each side, so a
    /// 14.0 m rack keeps a planted band of at least 10.0 m between its corridors. Gameplay calibration for the Demo 1 builder,
    /// not a site prescription: real extraction rack spacing depends on the machines and the site
    /// (see <see cref="RecommendedRackSpacing"/>).
    /// </summary>
    internal const double Demo1MinManagementRackWidthM = 14.0;

    /// <summary>
    /// The most management racks a NEW Demo 1 woodland of this width may have: Floor(widthM / 14.0), clamped to the Forest
    /// Maker rack range (2-8). For example 30-41 m give 2, 60 m gives 4, 80 m gives 5 and 112-120 m give 8. Every width in the
    /// 30-120 m range allows at least 2 racks (30 / 2 = 15 m). Deterministic integer arithmetic; the builder reads this value
    /// instead of computing it.
    /// </summary>
    internal static int MaxValidRacks(int widthM) =>
        Math.Clamp(widthM / (int)Demo1MinManagementRackWidthM, ForestMakerBounds.MinLanes, ForestMakerBounds.MaxLanes);

    /// <summary>
    /// Refuses a NEW Demo 1 woodland whose mean management rack (width / rack count) is narrower than
    /// <see cref="Demo1MinManagementRackWidthM"/>. Exact integer test: widthM &gt;= 14 * rackCount.
    /// </summary>
    /// <exception cref="P1Refusal"><c>ForestMakerRackCorridorsTooNarrow</c>.</exception>
    internal static void RequireDemo1ManagementRacksWideEnough(int widthM, int rackCount)
    {
        if ((long)widthM < (long)Demo1MinManagementRackWidthM * rackCount)
            throw new P1Refusal("ForestMakerRackCorridorsTooNarrow", string.Create(CultureInfo.InvariantCulture,
                $"{rackCount} racks across {widthM} m are narrower than {Demo1MinManagementRackWidthM:0.0} m each; at most {MaxValidRacks(widthM)} racks fit {widthM} m beside {Demo1CorridorWidthM:0.0} m extraction corridors; choose fewer racks or a wider woodland"));
    }

    /// <summary>
    /// Refuses a PERSISTED Demo 1 rectangular recipe (one carrying the Demo 1 rack-ownership marker, with or without the
    /// corridor opt-in) whose mean management rack is narrower than <see cref="Demo1MinManagementRackWidthM"/>. The ordinary
    /// recipe validator calls this, so it also guards save decode and load: a Demo 1 save made under the earlier 7.0 m floor
    /// (for example 100 m / 8 racks, 12.5 m each) is refused with a message that says why (owner decision, 11 December 2026).
    /// Recipes without the Demo 1 marker (the Scenario 1 starter, presets, legacy and custom woodlands) never reach this.
    /// A 14.0 m mean rack also keeps every owned rack far above a corridor width, so no rack is ever left without stems.
    /// </summary>
    /// <exception cref="P1Refusal"><c>ForestMakerRackCorridorsTooNarrow</c>.</exception>
    internal static void RequireDemo1SavedRacksWideEnough(int widthM, int rackCount)
    {
        if ((long)widthM < (long)Demo1MinManagementRackWidthM * rackCount)
            throw new P1Refusal("ForestMakerRackCorridorsTooNarrow", string.Create(CultureInfo.InvariantCulture,
                $"this Demo 1 woodland has {rackCount} racks across {widthM} m ({(double)widthM / rackCount:0.0#} m each), but every Demo 1 management rack must now be at least {Demo1MinManagementRackWidthM:0.0} m wide, so it cannot be loaded; create a new woodland with at most {MaxValidRacks(widthM)} racks at {widthM} m wide"));
    }

    /// <summary>
    /// The unplanted rack layout a recipe asks for, or null when it asks for none. The Scenario 1 starter opt-in gives the
    /// one starter strip; the rectangular opt-in gives a corridor on every shared rack boundary; every other recipe gives null.
    /// </summary>
    internal static Year0RackLayoutResult? LayoutFor(ForestMakerRecipe recipe)
    {
        ArgumentNullException.ThrowIfNull(recipe);
        if (recipe.ClearYear0RackCorridor)
            return BuildLayout(recipe);
        if (!recipe.ClearExtractionRackCorridors) return null;
        if (recipe.CustomWoodland is null)
            return BuildDemo1Layout(recipe.WidthM, recipe.LengthM, recipe.LaneCount);

        // Heading west makes the generator measure offsets north from the southern edge.
        return Generate(recipe.WidthM, recipe.LengthM, new Year0RackLayoutRequest
        {
            OrientationDegrees = 270.0,
            WidthM = Demo1CorridorWidthM,
            SpacingM = (double)recipe.LengthM / recipe.LaneCount,
            CentrelineOffsetsM = Array.ConvertAll(CustomCorridorCentresMm(recipe), z => z / 1000.0),
            Year = 0,
        });
    }

    // Match the clipped rack polygons, including their rounding to whole millimetres in GenerateCustom.
    internal static long[] CustomCorridorCentresMm(ForestMakerRecipe recipe)
    {
        var boundary = WoodlandPolygon.FromShape(recipe.CustomWoodland!.Boundary);
        var plan = LaneClipper.Clip(boundary, recipe.LaneCount);
        return plan.Lanes.Skip(1).Select(rack => (long)Math.Round((rack.MinZ - boundary.MinZ) * 1000)).ToArray();
    }

    /// <summary>
    /// Demo 1 corridor centre lines in millimetres from the western edge: the interior Demo 1 cell-ownership rack
    /// boundaries 1 .. laneCount - 1, west to east. Empty for a single rack.
    /// </summary>
    internal static long[] Demo1CorridorCentresMm(long widthMm, int laneCount)
    {
        if (laneCount < 2) return Array.Empty<long>();
        var centres = new long[laneCount - 1];
        for (int i = 1; i < laneCount; i++)
            centres[i - 1] = ForestMakerGenerator.LaneBoundaryMm(widthMm, laneCount, i, westernRackOwnsCentredCells: true);
        return centres;
    }

    /// <summary>
    /// Builds the Demo 1 extraction corridors for a rectangle of the given size and rack count, through the same Year-0 rack
    /// layout generator as the starter strip (one geometry owner). Each corridor is 4.0 m wide, runs north-south over the full
    /// length, and is centred on one interior Demo 1 rack boundary. A single rack gives a layout with no corridors.
    /// </summary>
    /// <exception cref="P1Refusal">
    /// <c>ForestMakerRackCorridorsTooNarrow</c> when two corridors would overlap because the racks are narrower than a corridor.
    /// </exception>
    internal static Year0RackLayoutResult BuildDemo1Layout(int widthM, int lengthM, int laneCount)
    {
        long[] centresMm = Demo1CorridorCentresMm(widthM * 1_000L, laneCount);
        var offsets = Array.ConvertAll(centresMm, centreMm => centreMm / 1_000.0);
        for (int i = 1; i < offsets.Length; i++)
        {
            if (offsets[i] - offsets[i - 1] < Demo1CorridorWidthM)
                throw new P1Refusal("ForestMakerRackCorridorsTooNarrow", string.Create(CultureInfo.InvariantCulture,
                    $"{laneCount} racks across {widthM} m are narrower than a {Demo1CorridorWidthM:0.0} m extraction corridor, so corridors would overlap"));
        }
        return Generate(widthM, lengthM, new Year0RackLayoutRequest
        {
            OrientationDegrees = 0.0,
            WidthM = Demo1CorridorWidthM,
            // Spacing advisory only (the mean rack width); the positions come from the explicit offsets.
            SpacingM = Math.Max(Demo1CorridorWidthM, (double)widthM / Math.Max(1, laneCount)),
            CentrelineOffsetsM = offsets,
            Year = 0,
        });
    }

    /// <summary>Builds the Year-0 rack layout for a rectangular woodland of the recipe's width and length.</summary>
    internal static Year0RackLayoutResult BuildLayout(ForestMakerRecipe recipe)
    {
        ArgumentNullException.ThrowIfNull(recipe);
        return Generate(recipe.WidthM, recipe.LengthM, new Year0RackLayoutRequest
        {
            OrientationDegrees = 0.0,
            WidthM = RackWidthM,
            SpacingM = RackSpacingM,
            EdgeOffsetM = RackEdgeOffsetM,
            Year = 0,
        });
    }

    // Runs the generator on the rectangle 0..width x 0..length with the given request (its boundary is filled in here).
    private static Year0RackLayoutResult Generate(int widthM, int lengthM, Year0RackLayoutRequest request)
    {
        CorridorBoundaryResult boundary = CorridorBoundaryPolygon.TryCreate(new[]
        {
            new CorridorPoint2D(0.0, 0.0),
            new CorridorPoint2D(widthM, 0.0),
            new CorridorPoint2D(widthM, lengthM),
            new CorridorPoint2D(0.0, lengthM),
        });
        if (!boundary.Succeeded)
            throw new P1Refusal("ForestMakerRackBoundaryInvalid", "the Year-0 rack boundary could not be built: " + boundary.Reason);

        Year0RackLayoutResult layout = Year0RackLayoutGenerator.Generate(request with { Boundary = boundary.Boundary });
        if (!layout.Succeeded)
            throw new P1Refusal("ForestMakerRackLayoutInvalid", "the Year-0 rack layout was refused: " + layout.Error);
        return layout;
    }

    /// <summary>True when the stem sits inside the unplanted rack strip (edges inclusive, no extra margin).</summary>
    internal static bool IsCleared(Year0RackLayoutResult layout, ForestMakerGenerator.PlacedStem stem) =>
        layout.IsInsideUnplantedRack(stem.XMm / 1000.0, stem.YMm / 1000.0, 0.0);
}
