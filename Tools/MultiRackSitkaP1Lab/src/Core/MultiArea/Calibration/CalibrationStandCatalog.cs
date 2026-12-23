namespace SitkaP1.Core.Calibration;

/// <summary>
/// A freshly built, isolated calibration stand: its own in-memory session (never the player's), the recipe it came from
/// (null for a stand with no Forest Maker recipe) and the cleared extraction racks the live Extend preview passes to the
/// Extrapolation engine.
/// </summary>
internal sealed record CalibrationStandBuild(MultiAreaContinuation Session, ForestMakerRecipe? Recipe,
    IReadOnlyList<MultiAreaExtractionCorridor> ExtractionCorridors);

/// <summary>
/// One stand the workbench can load. Later stands (Scenario 2 mixed forest, 3-8 rack Woodland Builder stands, a loaded save)
/// register another descriptor; the workbench, the API and the page need no change. <see cref="Build"/> must return a new,
/// independent session every time it is called.
/// </summary>
internal sealed record CalibrationStandDescriptor(string Id, string Title, string Description, Func<CalibrationStandBuild> Build);

/// <summary>The stands the workbench offers, in display order.</summary>
internal interface ICalibrationStandCatalog
{
    IReadOnlyList<CalibrationStandDescriptor> Stands { get; }

    /// <summary>The descriptor with this exact ID, or null.</summary>
    CalibrationStandDescriptor? Find(string id);
}

/// <summary>A catalog over a fixed list of descriptors (IDs must be unique).</summary>
internal sealed class CalibrationStandCatalog : ICalibrationStandCatalog
{
    private readonly IReadOnlyList<CalibrationStandDescriptor> stands;

    internal CalibrationStandCatalog(IEnumerable<CalibrationStandDescriptor> stands)
    {
        ArgumentNullException.ThrowIfNull(stands);
        this.stands = Array.AsReadOnly(stands.ToArray());
        if (this.stands.Select(s => s.Id).Distinct(StringComparer.Ordinal).Count() != this.stands.Count)
            throw new P1Refusal("CalibrationStandDuplicate", "every calibration stand needs its own ID");
    }

    public IReadOnlyList<CalibrationStandDescriptor> Stands => stands;

    public CalibrationStandDescriptor? Find(string id) =>
        stands.FirstOrDefault(s => string.Equals(s.Id, id, StringComparison.Ordinal));

    /// <summary>Phase 1: only the Scenario 1 two-rack starter.</summary>
    internal static CalibrationStandCatalog Default() => new(new[] { ScenarioOneCalibrationStand.Descriptor });
}

/// <summary>
/// The Scenario 1 starter stand, built by the same path as the live Scenario 1 Replica and the guided tutorial starter: the
/// tutorial's recipe (01-reading-releasing.js STARTER: 40 x 40 m, 2 racks, age 25, 1,800 stems/ha, pure Sitka, seed
/// 20261130), <see cref="ScenarioOneStand.ForFreshStart"/>, then <see cref="ForestMakerGenerator.CreateSession"/> with the
/// Phase 2 models and Money off (the arguments MultiSessionHost.BuildForestMaker passes for the replica).
/// </summary>
internal static class ScenarioOneCalibrationStand
{
    internal const string Id = "scenario1-two-rack";
    internal const string Title = "Scenario 1 — Two-Rack Sitka Plantation (246 living stems)";

    internal static readonly CalibrationStandDescriptor Descriptor = new(Id, Title,
        "The guided Scenario 1 starter: 40 × 40 m of 25-year-old Sitka spruce in two racks with a central cleared extraction rack.",
        Build);

    /// <summary>The exact recipe of the tutorial starter and the Scenario 1 Replica.</summary>
    internal static ForestMakerRecipe Recipe()
    {
        var recipe = new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null,
            40, 40, 2, 25, 1_800, Year0RackClearance.StarterSeed, ForestMakerSpeciesMix.PureSitka, 0, 0);
        recipe = ScenarioOneStand.ForFreshStart(recipe.RequireValid());
        if (!Year0RackClearance.AppliesTo(recipe))
            throw new P1Refusal("CalibrationStandUnavailable", "the Scenario 1 starter stand could not be rebuilt");
        return recipe;
    }

    private static CalibrationStandBuild Build()
    {
        var recipe = Recipe();
        var (_, session) = ForestMakerGenerator.CreateSession(recipe, MultiAreaModelSelection.Phase2, economy: null,
            siteMoisture: null, deadwoodModel: NaturalProcesses.Deadwood.DeadwoodModelVersion.Disabled);
        // The live Extend preview passes the woodland's cleared extraction-rack read-out (null here: the starter strip is
        // read by the adapter itself from the genesis recipe).
        var corridors = ExtractionCorridorReadouts.For(session.GenesisRecipe?.Recipe) ?? Array.Empty<MultiAreaExtractionCorridor>();
        return new CalibrationStandBuild(session, session.GenesisRecipe?.Recipe, corridors);
    }
}
