using System.Globalization;
using SitkaP1.Core.SpeciesWave2;
using SitkaP1.Core.Terrain;

namespace SitkaP1.Core;

/// <summary>
/// Terrain ecology V1: what one woodland's ground shape does to its trees and extraction racks
/// (specs/multi-2d-terrain-ecology-v1). It exists only for a hilly woodland started with these rules; a flat or
/// display-only woodland has none, and every caller then takes its old path unchanged. Pure, immutable, no random draws.
/// <para>
/// Each terrain reading acts in its own place, so no effect is counted twice:
/// <list type="bullet">
/// <item>water position → the soil-moisture class at a point (growth and establishment then follow the moisture table);</item>
/// <item>exposure → storm risk, and slower growth on wind-exposed ground (two different effects of wind, not of water);</item>
/// <item>slope aspect → ground light for undergrowth, seedlings and planted saplings, never adult growth;</item>
/// <item>slope and gathered water → rack access advice, never soil moisture, tree growth or the Work Plan price.</item>
/// </list>
/// </para>
/// </summary>
internal sealed class WoodlandTerrainEcology
{
    /// <summary>[Calibration] Extra storm load on fully exposed ground (+35 %) and relief on fully sheltered ground (-25 %).</summary>
    internal const double ExposedStormLoad = 0.35, ShelteredStormRelief = 0.25;

    /// <summary>[Calibration] Growth lost on fully exposed ground (10 %). Shelter gives no bonus.</summary>
    internal const double ExposedGrowthLoss = 0.10;

    private readonly TerrainElevationGrid grid;

    internal WoodlandTerrainEcology(TerrainElevationGrid grid)
    {
        this.grid = grid;
        Analysis = TerrainSiteAnalysis.Analyse(grid);
    }

    /// <summary>The per-cell terrain readings (2.5 m cells, row-major from the south-west).</summary>
    internal TerrainSiteAnalysis Analysis { get; }

    internal double CellSizeM => grid.CellSizeM;

    /// <summary>
    /// The chosen soil-moisture class moved by at most one step for the ground at a point. Neutral stays neutral (it means
    /// "no moisture effect"), and the ground shape alone never makes or drains a stagnant poor bog.
    /// </summary>
    internal SiteMoistureClass MoistureAt(SiteMoistureClass chosen, double xM, double zM) =>
        Shift(chosen, Analysis.WaterPosition(Analysis.CellAt(xM, zM)));

    /// <summary>
    /// The one-step rule. Gathering stops at seasonally wet: moving-water alluvial ground needs a stream and bog needs peat
    /// and a high water table, and a ground shape is evidence of neither.
    /// </summary>
    internal static SiteMoistureClass Shift(SiteMoistureClass chosen, TerrainWaterPosition water) => (water, chosen) switch
    {
        (TerrainWaterPosition.Shedding, SiteMoistureClass.FreshMoistMineral) => SiteMoistureClass.DryFreeDraining,
        (TerrainWaterPosition.Shedding, SiteMoistureClass.SeasonallyWetAerated) => SiteMoistureClass.FreshMoistMineral,
        (TerrainWaterPosition.Shedding, SiteMoistureClass.WetMovingAlluvial) => SiteMoistureClass.SeasonallyWetAerated,
        (TerrainWaterPosition.Gathering, SiteMoistureClass.DryFreeDraining) => SiteMoistureClass.FreshMoistMineral,
        (TerrainWaterPosition.Gathering, SiteMoistureClass.FreshMoistMineral) => SiteMoistureClass.SeasonallyWetAerated,
        _ => chosen,
    };

    /// <summary>Exposure at a point: -1 fully sheltered, 0 typical, +1 fully exposed.</summary>
    internal double ExposureAt(double xM, double zM) => Analysis.Exposure(Analysis.CellAt(xM, zM));

    /// <summary>Steepness of the ground at a point, percent (100 % is a 45° slope).</summary>
    internal double SlopePercentAt(double xM, double zM) => grid.GetSlopePercent(xM, zM);

    /// <summary>The compass direction the ground faces (downhill) at a point: 0 north, 90 east, 180 south; null on level ground.</summary>
    internal double? AspectDegreesAt(double xM, double zM) => grid.GetAspectDegrees(xM, zM);

    /// <summary>The storm model's site factor at a point: 0.75 (sheltered) through 1 (typical) to 1.35 (exposed).</summary>
    internal float StormSiteHazardAt(double xM, double zM)
    {
        double exposure = ExposureAt(xM, zM);
        return (float)(1.0 + exposure * (exposure > 0.0 ? ExposedStormLoad : ShelteredStormRelief));
    }

    /// <summary>The growth factor for wind exposure at a point: 1 on typical and sheltered ground, down to 0.9 when fully exposed.</summary>
    internal float GrowthFactorAt(double xM, double zM) => (float)(1.0 - ExposedGrowthLoss * Math.Max(0.0, ExposureAt(xM, zM)));

    /// <summary>Canopy light at the ground (0 to 1) adjusted for the way the slope faces, still 0 to 1.</summary>
    internal float GroundLightAt(float canopyLight, double xM, double zM) =>
        Math.Clamp((float)(canopyLight * Analysis.SunFactor(Analysis.CellAt(xM, zM))), 0f, 1f);

    /// <summary>The growth options with this ground's exposure factor on top of whatever site factor they already carry.</summary>
    internal Stage4Options WithExposure(Stage4Options options)
    {
        var site = options.SiteProductivity;
        return options with { SiteProductivity = (x, z) => site(x, z) * GrowthFactorAt(x, z) };
    }

    /// <summary>Access advice for a straight north-south extraction rack on this ground.</summary>
    internal ExtractionRackAccess RackAccess(double centreXM, double southZM, double northZM) =>
        ExtractionRackAccess.From(TerrainTrafficability.AlongStrip(grid, Analysis, centreXM, southZM, centreXM, northZM));
}

/// <summary>
/// Advice on how easy an extraction rack would be to work, from slope and gathered water only. It is never a verdict on a
/// good or bad cut, never blocks one, and never changes the Work Plan price or any soil moisture.
/// </summary>
internal sealed record ExtractionRackAccess(
    string Class,
    string Label,
    double SteepestAlongPercent,
    double SteepestAcrossPercent,
    double GoodM,
    double SlowM,
    double DifficultM,
    double SpecialistOnlyM,
    double GatheringWaterM,
    int? EstimatedExtraExtractionCostPercent,
    string Advice)
{
    /// <summary>[Calibration] Extra extraction cost on slow and on difficult ground, as a share of the cost on good ground.</summary>
    internal const double SlowExtraCostPercent = 15.0, DifficultExtraCostPercent = 40.0;

    private const string Basis = " Judged from the ground shape only, not from soil strength, recent rain or a site visit.";

    internal static ExtractionRackAccess From(TerrainStripAccess strip)
    {
        // Length-weighted, from the access class alone: slope and wet ground already decided the class, so neither is added again.
        int? extra = strip.SpecialistOnlyM > 0.0
            ? null
            : (int)Math.Round((strip.SlowM * SlowExtraCostPercent + strip.DifficultM * DifficultExtraCostPercent) / strip.LengthM,
                MidpointRounding.AwayFromZero);
        string label = strip.Hardest switch
        {
            TerrainAccessClass.Good => "Good going",
            TerrainAccessClass.Slow => "Slow going",
            TerrainAccessClass.Difficult => "Difficult going",
            _ => "Specialist equipment may be needed",
        };
        string advice = string.Create(CultureInfo.InvariantCulture,
            $"{label} on the hardest part of this extraction rack: up to {strip.SteepestAlongPercent:0} % slope along it and {strip.SteepestAcrossPercent:0} % across it.");
        if (strip.GatheringM > 0.0)
            advice += string.Create(CultureInfo.InvariantCulture, $" Water gathers on about {strip.GatheringM:0} m of it, where machines sink and rut more easily.");
        advice += extra switch
        {
            null => " Ordinary machines may struggle on part of it, and a cable, winch or similar system may be needed, so no extra cost is estimated.",
            0 => " No extra extraction cost is expected from the ground shape.",
            int percent => string.Create(CultureInfo.InvariantCulture,
                $" Extraction could cost roughly {percent} % more than on good ground; the Work Plan price does not include this."),
        };
        return new ExtractionRackAccess(strip.Hardest.ToString(), label, Round(strip.SteepestAlongPercent), Round(strip.SteepestAcrossPercent),
            Round(strip.GoodM), Round(strip.SlowM), Round(strip.DifficultM), Round(strip.SpecialistOnlyM), Round(strip.GatheringM),
            extra, advice + Basis);
    }

    private static double Round(double value) => Math.Round(value, 1, MidpointRounding.AwayFromZero) + 0.0;
}
