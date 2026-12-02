using System.Globalization;
using SitkaP1.Core.CustomWoodlandBuilder;
using SitkaP1.Core.SpeciesWave2;
using SitkaP1.Core.SpeciesWave2.BirchAlder;
using SitkaP1.Core.SpeciesWave2.ScotsPine;

namespace SitkaP1.Core;

// Scots pine and site moisture, Part 2 live wiring (SPEC-multi-2d-scots-pine-moisture-V1, Option A). Every modifier and map
// rule here is read from the Part 1 module (SiteMoistureEngine / SpeciesMoistureTable); nothing is re-declared.

/// <summary>How a woodland's site moisture is laid out.</summary>
internal enum SiteMoistureMode
{
    /// <summary>One class for the whole woodland (NeutralLegacy is the default and changes nothing).</summary>
    Whole = 0,

    /// <summary>The Part 1 Dry Ridge &amp; Moist Slope map: x below the stand midpoint is dry, the midpoint and above is fresh moist.</summary>
    DryRidgeMoistSlope = 1,

    /// <summary>The Part 1 Wet Valley &amp; Slope map: y below the stand midpoint is wet alluvial valley, the midpoint and above is fresh moist slope.</summary>
    WetValleyAndSlope = 2,

    /// <summary>A custom builder's authoritative 2.5 m grid, including every per-cell paint override.</summary>
    CustomGrid = 3,

    /// <summary>
    /// Scenario 2 dry ridge strip: x below the first quarter of the stand width is dry free-draining, the quarter line and above
    /// is fresh moist mineral (25 % / 75 %). The 50/50 <see cref="DryRidgeMoistSlope"/> map is unchanged.
    /// </summary>
    DryRidgeQuarterMoistSlope = 4,
}

/// <summary>
/// The site-moisture choice of one woodland. <see cref="Neutral"/> (Whole + NeutralLegacy) is exactly (1.0, 1.0) for every
/// species, so a woodland that never chose a class runs bit for bit as before.
/// </summary>
internal sealed record SiteMoistureSetting(SiteMoistureMode Mode, SiteMoistureClass WholeClass)
{
    public static readonly SiteMoistureSetting Neutral = new(SiteMoistureMode.Whole, SiteMoistureClass.NeutralLegacy);
    public static readonly SiteMoistureSetting DryRidgeMoistSlope = new(SiteMoistureMode.DryRidgeMoistSlope, SiteMoistureClass.NeutralLegacy);
    public static readonly SiteMoistureSetting WetValleyAndSlope = new(SiteMoistureMode.WetValleyAndSlope, SiteMoistureClass.NeutralLegacy);
    public static readonly SiteMoistureSetting CustomGrid = new(SiteMoistureMode.CustomGrid, SiteMoistureClass.NeutralLegacy);
    public static readonly SiteMoistureSetting DryRidgeQuarterMoistSlope =
        new(SiteMoistureMode.DryRidgeQuarterMoistSlope, SiteMoistureClass.NeutralLegacy);

    public static SiteMoistureSetting Whole(SiteMoistureClass moisture) => new(SiteMoistureMode.Whole, moisture);

    public bool IsNeutral => Mode == SiteMoistureMode.Whole && WholeClass == SiteMoistureClass.NeutralLegacy;

    /// <summary>True for the two-zone layouts (either midpoint split, or the Scenario 2 quarter split).</summary>
    public bool IsTwoZone => Mode is SiteMoistureMode.DryRidgeMoistSlope or SiteMoistureMode.WetValleyAndSlope
        or SiteMoistureMode.DryRidgeQuarterMoistSlope;

    internal SiteMoistureSetting RequireValid()
    {
        if (!Enum.IsDefined(Mode) || !Enum.IsDefined(WholeClass))
            throw new P1Refusal("SiteMoistureInvalid", "unknown site-moisture mode or class");
        if ((IsTwoZone || Mode == SiteMoistureMode.CustomGrid) && WholeClass != SiteMoistureClass.NeutralLegacy)
            throw new P1Refusal("SiteMoistureInvalid", "a mapped or custom-grid woodland carries no whole-woodland class");
        return this;
    }

    public static string ModeWire(SiteMoistureMode mode) => mode switch
    {
        SiteMoistureMode.Whole => "Whole",
        SiteMoistureMode.DryRidgeMoistSlope => "DryRidgeMoistSlope",
        SiteMoistureMode.WetValleyAndSlope => "WetValleyAndSlope",
        SiteMoistureMode.CustomGrid => "CustomGrid",
        SiteMoistureMode.DryRidgeQuarterMoistSlope => "DryRidgeQuarterMoistSlope",
        _ => throw new P1Refusal("SiteMoistureInvalid", "unknown site-moisture mode"),
    };

    public static SiteMoistureMode ParseMode(string value) => value switch
    {
        "Whole" => SiteMoistureMode.Whole,
        "DryRidgeMoistSlope" => SiteMoistureMode.DryRidgeMoistSlope,
        "WetValleyAndSlope" => SiteMoistureMode.WetValleyAndSlope,
        "CustomGrid" => SiteMoistureMode.CustomGrid,
        "DryRidgeQuarterMoistSlope" => SiteMoistureMode.DryRidgeQuarterMoistSlope,
        _ => throw new P1Refusal("SiteMoistureInvalid", "unknown site-moisture mode: " + value),
    };

    public static string ClassWire(SiteMoistureClass moisture) =>
        Enum.IsDefined(moisture) ? moisture.ToString() : throw new P1Refusal("SiteMoistureInvalid", "unknown site-moisture class");

    public static SiteMoistureClass ParseClass(string value)
    {
        foreach (var moisture in SpeciesMoistureTable.MoistureClasses)
            if (string.Equals(moisture.ToString(), value, StringComparison.Ordinal)) return moisture;
        throw new P1Refusal("SiteMoistureInvalid", "unknown site-moisture class: " + value);
    }
}

/// <summary>
/// The site-moisture field of one woodland: its setting plus the stand bounds the two-zone map splits on. Pure and immutable;
/// it answers the class and the separate establishment and growth modifiers at any point inside the stand.
/// </summary>
internal sealed class SiteMoistureField
{
    private readonly DryRidgeAndMoistSlopeMap? map;
    private readonly WetValleyAndSlopeMap? valley;
    private readonly double? quarterBoundaryX;

    public SiteMoistureField(SiteMoistureSetting setting, StandBounds bounds, CustomMoistureField? custom = null)
    {
        Setting = setting.RequireValid();
        Bounds = bounds;
        Custom = custom;
        quarterBoundaryX = setting.Mode == SiteMoistureMode.DryRidgeQuarterMoistSlope ? DryRidgeQuarterBoundaryX(bounds) : null;
        map = setting.Mode == SiteMoistureMode.DryRidgeMoistSlope ? SiteMoistureEngine.CreateDryRidgeAndMoistSlope(bounds) : null;
        valley = setting.Mode == SiteMoistureMode.WetValleyAndSlope
            ? new WetValleyAndSlopeMap(new WetValleyBounds(bounds.MinX, bounds.MinY, bounds.MaxX, bounds.MaxY),
                WetValleyAndSlopeMap.StandardLaneCount)
            : null;
        if (setting.Mode == SiteMoistureMode.CustomGrid && custom is null)
            throw new P1Refusal("SiteMoistureInvalid", "a custom-grid woodland needs its authoritative moisture grid");
    }

    public SiteMoistureSetting Setting { get; }
    public StandBounds Bounds { get; }
    public CustomMoistureField? Custom { get; }
    public bool IsNeutral => Setting.IsNeutral;

    /// <summary>
    /// The dry/moist boundary of the Scenario 2 quarter split: the first 25 % of the stand width (15 m on the 60 m stand).
    /// The boundary line itself belongs to FreshMoistMineral, the same rule as the Part 1 midpoint map.
    /// </summary>
    public static double DryRidgeQuarterBoundaryX(StandBounds bounds) => bounds.MinX + (bounds.MaxX - bounds.MinX) / 4.0;

    /// <summary>The class at a point (map coordinates x east, z south). Points on the closed bounds belong to the stand.</summary>
    public SiteMoistureClass At(double xM, double zM)
    {
        if (Setting.Mode == SiteMoistureMode.CustomGrid)
            return Custom!.At(xM, zM);
        if (quarterBoundaryX is double quarter)
            return Math.Clamp(xM, Bounds.MinX, Bounds.MaxX) < quarter
                ? SiteMoistureClass.DryFreeDraining
                : SiteMoistureClass.FreshMoistMineral;
        if (map is null && valley is null) return Setting.WholeClass;
        double x = Math.Clamp(xM, Bounds.MinX, Bounds.MaxX);
        double z = Math.Clamp(zM, Bounds.MinY, Bounds.MaxY);
        return valley is not null ? valley.MoistureAt(x, z) : map!.At(x, z).Moisture;
    }

    /// <summary>The Part 1 table cell for a live species ID at a point.</summary>
    public MoistureCell CellFor(string liveSpeciesId, double xM, double zM) =>
        SpeciesMoistureTable.Cell(SiteMoistureLabels.TableSpeciesId(liveSpeciesId), At(xM, zM));

    public float GrowthMultiplier(string liveSpeciesId, double xM, double zM) =>
        (float)CellFor(liveSpeciesId, xM, zM).Response.GrowthMultiplier;

    public float EstablishmentMultiplier(string liveSpeciesId, double xM, double zM) =>
        (float)CellFor(liveSpeciesId, xM, zM).Response.EstablishmentMultiplier;

    /// <summary>Area of each class inside the stand bounds (square metres), in table declaration order, zero classes omitted.</summary>
    public IReadOnlyList<MoistureArea> ZoneAreas()
    {
        if (Setting.Mode == SiteMoistureMode.CustomGrid)
            return Custom!.ZoneAreas();
        decimal width = (decimal)(Bounds.MaxX - Bounds.MinX), length = (decimal)(Bounds.MaxY - Bounds.MinY);
        if (quarterBoundaryX is double quarter)
        {
            // Scenario 2: the dry ridge strip is the first quarter of the width, the moist slope the rest.
            decimal dryStrip = (decimal)(quarter - Bounds.MinX);
            return Array.AsReadOnly(new[]
            {
                new MoistureArea(SiteMoistureClass.DryFreeDraining, dryStrip * length),
                new MoistureArea(SiteMoistureClass.FreshMoistMineral, (width - dryStrip) * length),
            });
        }
        if (valley is not null)
        {
            // Wet valley & slope: the low half of every lane is the moving-water valley, the upper half is the moist slope.
            decimal valleyDepth = (decimal)(valley.MidpointY - Bounds.MinY);
            return Array.AsReadOnly(new[]
            {
                new MoistureArea(SiteMoistureClass.WetMovingAlluvial, width * valleyDepth),
                new MoistureArea(SiteMoistureClass.FreshMoistMineral, width * (length - valleyDepth)),
            });
        }
        if (map is null) return Array.AsReadOnly(new[] { new MoistureArea(Setting.WholeClass, width * length) });
        decimal dryWidth = (decimal)(map.MidpointX - Bounds.MinX);
        return Array.AsReadOnly(new[]
        {
            new MoistureArea(SiteMoistureClass.DryFreeDraining, dryWidth * length),
            new MoistureArea(SiteMoistureClass.FreshMoistMineral, (width - dryWidth) * length),
        });
    }

    /// <summary>Stand bounds of the union of area polygons.</summary>
    public static StandBounds BoundsOf(IEnumerable<IReadOnlyList<MultiAreaVertex>> polygons)
    {
        double minX = double.PositiveInfinity, minZ = double.PositiveInfinity, maxX = double.NegativeInfinity, maxZ = double.NegativeInfinity;
        foreach (var polygon in polygons)
            foreach (var v in polygon)
            {
                minX = Math.Min(minX, v.XM); maxX = Math.Max(maxX, v.XM);
                minZ = Math.Min(minZ, v.ZM); maxZ = Math.Max(maxZ, v.ZM);
            }
        return new StandBounds(minX, minZ, maxX, maxZ);
    }
}

/// <summary>
/// The authoritative 2.5 m moisture grid of a custom woodland, in engine metres. The builder works in its own local
/// frame, so this wrapper applies the same one-time translation used for the lane polygons and exposes the cells and the
/// class at a point. It never re-derives a class in JavaScript or in the view layer.
/// </summary>
internal sealed class CustomMoistureField
{
    private readonly MoistureGrid grid;
    private readonly LanePlan lanes;
    private readonly double shiftX;
    private readonly double shiftZ;

    public CustomMoistureField(CustomWoodlandBuild build, double shiftX, double shiftZ)
    {
        ArgumentNullException.ThrowIfNull(build);
        grid = build.Moisture;
        lanes = build.Lanes;
        this.shiftX = shiftX;
        this.shiftZ = shiftZ;
    }

    public MoistureGrid Grid => grid;

    public bool HasHabitatProtectionCaution => grid.HasHabitatProtectionCaution;

    public int CautionCellCount => grid.CautionCellCount;

    public SiteMoistureClass At(double xM, double zM) =>
        grid.TryClassAtPoint(new PlanPoint(xM - shiftX, zM - shiftZ), out SiteMoistureClass moisture)
            ? moisture
            : SiteMoistureClass.NeutralLegacy;

    public IReadOnlyList<MoistureArea> ZoneAreas()
    {
        var areas = new Dictionary<SiteMoistureClass, decimal>();
        for (int cellZ = 0; cellZ < grid.Rows; cellZ++)
        {
            for (int cellX = 0; cellX < grid.Columns; cellX++)
            {
                if (!grid.IsActive(cellX, cellZ)) continue;
                SiteMoistureClass moisture = grid.ClassAt(cellX, cellZ);
                areas.TryGetValue(moisture, out decimal current);
                areas[moisture] = current + (decimal)(MoistureGrid.CellSizeM * MoistureGrid.CellSizeM);
            }
        }

        return Array.AsReadOnly(areas.OrderBy(pair => pair.Key).Select(pair => new MoistureArea(pair.Key, pair.Value)).ToArray());
    }

    /// <summary>Cells of one lane, in engine metres. The renderer draws the cell rectangle verbatim.</summary>
    public IReadOnlyList<MultiAreaMoistureCell> CellsForLane(int laneIndex)
    {
        var cells = new List<MultiAreaMoistureCell>();
        for (int cellZ = 0; cellZ < grid.Rows; cellZ++)
        {
            for (int cellX = 0; cellX < grid.Columns; cellX++)
            {
                if (!grid.IsActive(cellX, cellZ)) continue;
                PlanPoint centre = grid.CellCentre(cellX, cellZ);
                if (lanes.LaneIndexAt(centre) != laneIndex) continue;
                cells.Add(new MultiAreaMoistureCell(
                    grid.OriginX + cellX * MoistureGrid.CellSizeM + shiftX,
                    grid.OriginZ + cellZ * MoistureGrid.CellSizeM + shiftZ,
                    MoistureGrid.CellSizeM,
                    grid.ClassAt(cellX, cellZ).ToString(),
                    cellX,
                    cellZ));
            }
        }

        return Array.AsReadOnly(cells.ToArray());
    }
}

/// <summary>Plain-language labels for site moisture (pure .NET; the UI only renders these strings).</summary>
internal static class SiteMoistureLabels
{
    /// <summary>The locked whole-stand label of a 50/50 two-zone woodland. It never collapses to one class.</summary>
    public const string TwoZoneLabel = "Two-Zone (Dry Ridge & Moist Slope)";

    /// <summary>The locked whole-stand label of the wet-valley two-zone woodland (Downy birch &amp; Common alder Part 2).</summary>
    public const string WetValleyTwoZoneLabel = "Two-Zone (Wet Valley & Slope)";

    /// <summary>The locked whole-stand label of the Scenario 2 quarter split; it states the unequal shares truthfully.</summary>
    public const string DryRidgeQuarterTwoZoneLabel = "Two-Zone (Dry Ridge 25% & Moist Slope 75%)";

    /// <summary>The custom builder's per-cell site label. It never collapses a painted grid to one class.</summary>
    public const string CustomGridLabel = "Custom site (2.5 m painted grid)";

    public const string HabitatCautionText =
        "Habitat protection caution: stagnant poor bog is a habitat-protection question first. Trees surviving here " +
        "never implies planting approval; intact bog should not be drained or planted.";

    public const string Evidence =
        "Site-moisture tiers and multipliers (1.00 / 0.70 / 0.35 / 0.10) are [Calibration] design-table values, not measured " +
        "Irish yields. Establishment and growth modifiers are separate; NeutralLegacy is exactly (1.0, 1.0).";

    public static string ClassLabel(SiteMoistureClass moisture) => moisture switch
    {
        SiteMoistureClass.NeutralLegacy => "Neutral (legacy, no moisture effect)",
        SiteMoistureClass.DryFreeDraining => "Dry free-draining",
        SiteMoistureClass.FreshMoistMineral => "Fresh moist mineral",
        SiteMoistureClass.SeasonallyWetAerated => "Seasonally wet (aerated)",
        SiteMoistureClass.WetMovingAlluvial => "Wet moving-water alluvial",
        SiteMoistureClass.StagnantPoorBog => "Stagnant poor bog",
        _ => throw new P1Refusal("SiteMoistureInvalid", "unknown site-moisture class"),
    };

    /// <summary>
    /// The whole-stand label. A two-zone woodland always reads its own two-zone label: the Part 1 dominant-class tie rule
    /// (declaration order) would otherwise call an exact 50/50 split one class, which hides the other half.
    /// </summary>
    public static string WholeStandLabel(SiteMoistureSetting setting) => setting.Mode switch
    {
        SiteMoistureMode.DryRidgeMoistSlope => TwoZoneLabel,
        SiteMoistureMode.WetValleyAndSlope => WetValleyTwoZoneLabel,
        SiteMoistureMode.CustomGrid => CustomGridLabel,
        SiteMoistureMode.DryRidgeQuarterMoistSlope => DryRidgeQuarterTwoZoneLabel,
        _ => ClassLabel(setting.WholeClass),
    };

    /// <summary>True when any part of the woodland is stagnant poor bog (carried from the Part 1 table, never computed in JS).</summary>
    public static bool HabitatCaution(SiteMoistureSetting setting) =>
        setting.Mode == SiteMoistureMode.Whole && new MoistureSelection(setting.WholeClass).HabitatProtectionCaution;

    /// <summary>The field-aware caution: a custom grid can carry bog in any painted cell.</summary>
    public static bool HabitatCaution(SiteMoistureField field) =>
        field.Setting.Mode == SiteMoistureMode.CustomGrid
            ? field.Custom!.HasHabitatProtectionCaution
            : HabitatCaution(field.Setting);

    /// <summary>The Part 1 table species ID of a live species ID (the live Beech ID is "beech").</summary>
    public static string TableSpeciesId(string liveSpeciesId) => liveSpeciesId switch
    {
        Phase2Species.BeechId => SpeciesMoistureTable.EuropeanBeech,
        _ => liveSpeciesId,
    };

    public static string Modifier(double value) => value.ToString("0.00", CultureInfo.InvariantCulture);
}
