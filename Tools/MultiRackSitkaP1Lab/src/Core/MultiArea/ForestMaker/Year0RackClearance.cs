using SitkaP1.Core.Corridors;
using SitkaP1.Core.Corridors.Year0;

namespace SitkaP1.Core;

/// <summary>
/// Year-0 unplanted extraction corridor for the Scenario 1 tutorial starter stand (a 40 x 40 m, 2-lane, pure-Sitka
/// woodland). A 4.0 m strip from X = 18.0 m to X = 22.0 m, the full 40 m length, straddles the shared rack boundary at
/// X = 20.0 m and is left without stems. The strip comes from the existing Year-0 rack layout generator, so the
/// geometry has one owner; this class only decides which recipe it applies to and turns the layout into a point test.
/// Gameplay calibration (a tutorial convenience), not an ecological claim.
/// </summary>
internal static class Year0RackClearance
{
    // Starter shape from the Scenario 1 tutorial lesson (01-reading-releasing.js). The recipe has no "clear a rack" field
    // because adding one would change canonical recipe bytes and hashes, so the starter is recognised by its exact values.
    // Seed is deliberately NOT part of the test: the clearance depends only on stand geometry and planting, and the 40 m
    // x 40 m / 2-lane / age 25 / 1800 stems per ha / pure Sitka combination is not used by any other recipe in the
    // repository (other 40 x 40 / 2-lane recipes use age 50 or age 30 and different stocking).
    private const int StarterSideM = 40;
    private const int StarterLaneCount = 2;
    private const int StarterAgeYears = 25;
    private const int StarterStemsPerHa = 1_800;

    // 4 m wide rack, one rack line at 20 m from the western edge (spacing 20 m, offset 20 m), running north-south.
    private const double RackWidthM = 4.0;
    private const double RackSpacingM = 20.0;
    private const double RackEdgeOffsetM = 20.0;

    /// <summary>True only for the exact Scenario 1 starter stand shape; every other recipe returns false.</summary>
    internal static bool AppliesTo(ForestMakerRecipe recipe)
    {
        ArgumentNullException.ThrowIfNull(recipe);
        return recipe.PresetId is null
            && recipe.CustomWoodland is null
            && recipe.WidthM == StarterSideM
            && recipe.LengthM == StarterSideM
            && recipe.LaneCount == StarterLaneCount
            && recipe.StartAgeYears == StarterAgeYears
            && recipe.StemsPerHa == StarterStemsPerHa
            && recipe.SpeciesMix == ForestMakerSpeciesMix.PureSitka
            && recipe.OakPercent == 0
            && recipe.BeechPercent == 0;
    }

    /// <summary>Builds the Year-0 rack layout for a rectangular woodland of the recipe's width and length.</summary>
    internal static Year0RackLayoutResult BuildLayout(ForestMakerRecipe recipe)
    {
        ArgumentNullException.ThrowIfNull(recipe);
        CorridorBoundaryResult boundary = CorridorBoundaryPolygon.TryCreate(new[]
        {
            new CorridorPoint2D(0.0, 0.0),
            new CorridorPoint2D(recipe.WidthM, 0.0),
            new CorridorPoint2D(recipe.WidthM, recipe.LengthM),
            new CorridorPoint2D(0.0, recipe.LengthM),
        });
        if (!boundary.Succeeded)
            throw new P1Refusal("ForestMakerRackBoundaryInvalid", "the Year-0 rack boundary could not be built: " + boundary.Reason);

        Year0RackLayoutResult layout = Year0RackLayoutGenerator.Generate(new Year0RackLayoutRequest
        {
            Boundary = boundary.Boundary,
            OrientationDegrees = 0.0,
            WidthM = RackWidthM,
            SpacingM = RackSpacingM,
            EdgeOffsetM = RackEdgeOffsetM,
            Year = 0,
        });
        if (!layout.Succeeded)
            throw new P1Refusal("ForestMakerRackLayoutInvalid", "the Year-0 rack layout was refused: " + layout.Error);
        return layout;
    }

    /// <summary>True when the stem sits inside the unplanted rack strip (edges inclusive, no extra margin).</summary>
    internal static bool IsCleared(Year0RackLayoutResult layout, ForestMakerGenerator.PlacedStem stem) =>
        layout.IsInsideUnplantedRack(stem.XMm / 1000.0, stem.YMm / 1000.0, 0.0);
}
