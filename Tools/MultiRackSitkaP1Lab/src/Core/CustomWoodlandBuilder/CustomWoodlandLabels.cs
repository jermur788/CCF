using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.CustomWoodlandBuilder;

/// <summary>
/// Plain-English copy for the New Woodland builder. The page renders these strings verbatim and invents no forestry
/// wording. Calibration provenance stays in the specifications and the Part 1 provenance note, never as a visible
/// `[E]` tag or "GAMEPLAY CALIBRATION" label on the live page.
/// </summary>
public static class CustomWoodlandLabels
{
    public const string Disclosure =
        "A custom woodland is a teaching layout, not a surveyed parcel. Shapes, lanes, moisture and stocking are " +
        "gameplay settings; trees outside the field are open grassland and are never planted.";

    public const string DeerNote = "A gameplay setting for browsing pressure only; no individual deer are simulated.";

    public const string CapNote =
        "The living-tree cap is a simulation guardrail, not an ecological carrying capacity. A legal field at a high " +
        "stocking can ask for more trees than the cap allows; that request is refused rather than silently trimmed.";

    public const string PaintNote =
        "Paint individual 2.5 m cells after choosing a pattern. Painted bog is a habitat-protection caution, never a " +
        "planting recommendation.";

    public static readonly IReadOnlyList<string> SpeciesIds = SpeciesMoistureTable.SpeciesIds;

    public static string TemplateLabel(WoodlandBoundaryTemplate template) => template switch
    {
        WoodlandBoundaryTemplate.Rectangle => "Rectangular field",
        WoodlandBoundaryTemplate.LShape => "L-shaped field",
        WoodlandBoundaryTemplate.TaperedWedge => "Tapered field (one end narrower)",
        WoodlandBoundaryTemplate.AngledStreamEdge => "Field with an angled stream edge",
        _ => throw new ArgumentOutOfRangeException(nameof(template), template, "unknown field shape"),
    };

    public static string PatternLabel(MoisturePatternKind pattern) => pattern switch
    {
        MoisturePatternKind.Uniform => "One class everywhere",
        MoisturePatternKind.RidgeAndSlope => "Dry ridge to wet toe",
        MoisturePatternKind.StreamCorridor => "Stream corridor with wet banks",
        MoisturePatternKind.WetHollowBogPocket => "Wet hollow / bog pocket",
        _ => throw new ArgumentOutOfRangeException(nameof(pattern), pattern, "unknown moisture pattern"),
    };

    public static string ClassLabel(SiteMoistureClass moisture) => moisture switch
    {
        SiteMoistureClass.NeutralLegacy => "Neutral (legacy, no effect)",
        SiteMoistureClass.DryFreeDraining => "Dry free-draining",
        SiteMoistureClass.FreshMoistMineral => "Fresh moist mineral",
        SiteMoistureClass.SeasonallyWetAerated => "Seasonally wet, aerated",
        SiteMoistureClass.WetMovingAlluvial => "Wet moving-water alluvial",
        SiteMoistureClass.StagnantPoorBog => "Stagnant poor bog (habitat caution)",
        _ => throw new ArgumentOutOfRangeException(nameof(moisture), moisture, "unknown moisture class"),
    };

    public static string SpeciesLabel(string speciesId) => speciesId switch
    {
        SpeciesMoistureTable.SitkaSpruce => "Sitka spruce",
        SpeciesMoistureTable.SessileOak => "Sessile oak",
        SpeciesMoistureTable.EuropeanBeech => "European beech",
        SpeciesMoistureTable.ScotsPine => "Scots pine",
        SpeciesMoistureTable.DownyBirch => "Downy birch",
        SpeciesMoistureTable.CommonAlder => "Common alder",
        _ => throw new ArgumentException("unknown species id '" + speciesId + "'", nameof(speciesId)),
    };

    /// <summary>The starting recipe the builder form shows. Every field can be edited and is validated by Core.</summary>
    public static CustomWoodlandRecipe DefaultRecipe { get; } = new(
        WoodlandShapeSpec.Rectangle(80.0, 60.0),
        LaneCount: 5,
        MoisturePatternSpec.Uniform(SiteMoistureClass.FreshMoistMineral),
        Array.Empty<MoisturePaintOverride>(),
        DeerBrowsePreset.Standard,
        Array.AsReadOnly(new[]
        {
            new SpeciesMixEntry(SpeciesMoistureTable.SitkaSpruce, 50.0),
            new SpeciesMixEntry(SpeciesMoistureTable.SessileOak, 20.0),
            new SpeciesMixEntry(SpeciesMoistureTable.EuropeanBeech, 10.0),
            new SpeciesMixEntry(SpeciesMoistureTable.ScotsPine, 10.0),
            new SpeciesMixEntry(SpeciesMoistureTable.DownyBirch, 5.0),
            new SpeciesMixEntry(SpeciesMoistureTable.CommonAlder, 5.0),
        }),
        StartAgeYears: 25,
        StockingStemsPerHectare: 1_500,
        EdgeSeedTreeCount: 0,
        Seed: 20_261_128UL);
}
