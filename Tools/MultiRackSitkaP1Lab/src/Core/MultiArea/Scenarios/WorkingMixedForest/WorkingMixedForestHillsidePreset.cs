using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.NaturalProcesses.Deadwood;

namespace SitkaP1.Core;

/// <summary>
/// Scenario 2 — Working Mixed Forest, version 2: the same 60 m x 80 m, three-rack, 30-year-old mixed woodland as
/// <see cref="WorkingMixedForestPreset"/>, now on a hillside and with two 4.0 m extraction racks already cleared.
/// <list type="bullet">
/// <item><b>Ground</b> (<see cref="WoodlandTerrainChoice.ScenarioTwoGround"/>): high in the west, falling east and gently
/// south. Exposure, slope, aspect and the moisture shift are worked out by terrain ecology V1, not written in here.</item>
/// <item><b>Base moisture</b>: still the scenario's 25/75 pattern (dry free-draining below x = 15 m, fresh moist mineral
/// beyond it). Terrain ecology then moves single cells by at most one class.</item>
/// <item><b>Racks</b>: the existing Year-0 layout clears one 4.0 m strip on each shared rack boundary (x = 20 m and 40 m).
/// The strips remove no Scots pine, so the pine pockets start a little smaller (<see cref="ScotsPinePatchPercent"/>) and
/// the standing woodland comes out close to 50 / 20 / 15 / 15.</item>
/// </list>
/// <para>
/// Version 1 is untouched: its recipe, stand, hash and saves are exactly as before. Synthetic and [Calibration] throughout;
/// this is not a surveyed Irish site.
/// </para>
/// </summary>
internal static class WorkingMixedForestHillsidePreset
{
    internal const string PresetId = "working-mixed-forest-v2";
    internal const string ExperimentId = "mad-fm-working-mixed-forest-v2";
    internal const int Version = 2;
    internal const string Title = "Scenario 2 — Working Mixed Forest";
    internal const string Badge =
        "Scenario 2 — Working Mixed Forest — 0.48 ha hillside, 3 racks with 2 extraction racks, Sitka matrix with Scots pine on " +
        "the upper ridge and sessile oak and European beech pockets below (synthetic, not a surveyed Irish forecast)";

    /// <summary>
    /// [Calibration] Scots pine share of the 5 m patches before the racks are cleared. The two cleared strips take only
    /// Sitka spruce, oak and beech, so this is set below the 20 % the standing woodland should show.
    /// </summary>
    internal const int ScotsPinePatchPercent = 16;

    /// <summary>The canonical preset recipe. Its ground, like its simulation options, travels separately.</summary>
    internal static readonly ForestMakerRecipe Recipe = WorkingMixedForestPreset.Recipe with
    {
        PresetId = PresetId,
        ClearExtractionRackCorridors = true,
    };

    /// <summary>The recipe with the scenario's ground, jay acorn dispersal on and the chosen storm setting (storm-free by default).</summary>
    internal static ForestMakerRecipe RecipeWithFeatureSwitches(StormModelVersion stormModel = StormModelVersion.StormFree) => Recipe with
    {
        Terrain = WoodlandTerrainChoice.ScenarioTwoGround,
        JayWindstorms = WorkingMixedForestPreset.JayOptions with { StormModel = stormModel },
    };

    /// <summary>
    /// Opens the scenario with every system it uses: Money, standing deadwood and gradual decay (natural old-age death
    /// follows it), jay acorn dispersal, 0.25 background browse pressure and terrain ecology.
    /// </summary>
    internal static (ForestMakerResult Generated, MultiAreaContinuation Session) CreateSession(
        StormModelVersion stormModel = StormModelVersion.StormFree, EconomyOptions? economy = null) =>
        ForestMakerGenerator.CreateSession(RecipeWithFeatureSwitches(stormModel), MultiAreaModelSelection.Phase2WithEconomy,
            economy: economy, deadwoodModel: DeadwoodModelVersion.SnagDecayV1);
}
