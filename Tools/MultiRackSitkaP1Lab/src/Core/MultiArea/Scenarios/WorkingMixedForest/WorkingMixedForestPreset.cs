using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.NaturalProcesses.Deadwood;

namespace SitkaP1.Core;

/// <summary>
/// Scenario 2 — Working Mixed Forest, Part 1 (engine preset only; no UI). A 60 m x 80 m (0.48 ha) stand split into three equal
/// 20 m x 80 m racks (MA-A..MA-C) that share touching edges, so competition, shading and seed rain see one connected woodland,
/// while the outer perimeter borders open ground. Age 30, 1,500 stems/ha (720 living stems).
/// <para>
/// Species come from <see cref="WorkingMixedForestPockets"/>: a Sitka spruce commercial matrix (50 %) with multi-tree pockets of
/// Scots pine (20 %) on the dry ridge strip and sessile oak (15 %) and European beech (15 %) on the fresh moist mineral slope.
/// The site is <see cref="SiteMoistureMode.DryRidgeQuarterMoistSlope"/>: the first 25 % of the width (x below 15 m) is dry
/// free-draining and the remaining 75 % fresh moist mineral.
/// </para>
/// <para>
/// No new biology: every species uses its existing growth, mortality, regeneration, deadwood and timber rules unchanged. The
/// shares, pocket sizes and the 25/75 split are [Calibration] scenario design values, not a surveyed Irish stand.
/// </para>
/// </summary>
internal static class WorkingMixedForestPreset
{
    internal const string PresetId = "working-mixed-forest-v1";
    internal const string ExperimentId = "mad-fm-working-mixed-forest-v1";
    internal const string Title = "Scenario 2 — Working Mixed Forest";
    internal const string Badge =
        "Scenario 2 — Working Mixed Forest — 0.48 ha, 3 racks, Sitka matrix with Scots pine, sessile oak and European beech " +
        "pockets, Dry Ridge 25% & Moist Slope 75% (synthetic, not a surveyed Irish forecast)";

    internal const int Seed = 20_261_202;
    internal const int WidthM = 60;
    internal const int LengthM = 80;
    internal const int RackCount = 3;
    internal const int StartAgeYears = 30;
    internal const int StemsPerHa = 1_500;

    /// <summary>[Calibration] Background deer browse pressure of this scenario (the engine default is 0.2).</summary>
    internal const float BackgroundBrowsePressure = 0.25f;

    /// <summary>The canonical preset recipe. Simulation options travel separately (see <see cref="RecipeWithFeatureSwitches"/>).</summary>
    internal static readonly ForestMakerRecipe Recipe = new(
        GeneratorId: ForestMakerBounds.GeneratorId,
        GeneratorVersion: ForestMakerBounds.GeneratorVersion,
        PresetId: PresetId,
        WidthM: WidthM,
        LengthM: LengthM,
        LaneCount: RackCount,
        StartAgeYears: StartAgeYears,
        StemsPerHa: StemsPerHa,
        Seed: Seed,
        SpeciesMix: ForestMakerSpeciesMix.WorkingMixedForest,
        OakPercent: 0,
        BeechPercent: 0);

    /// <summary>Jay acorn dispersal on, no nearby oak woodland outside the stand, storm-free.</summary>
    internal static readonly JayWindstormsOptions JayOptions =
        new(JayAcornDispersal: true, NearbyOakWoodland: false, StormModel: StormModelVersion.StormFree);

    /// <summary>The preset recipe carrying the scenario's jay setting (the recipe hash and preset check ignore it).</summary>
    internal static ForestMakerRecipe RecipeWithFeatureSwitches => Recipe with { JayWindstorms = JayOptions };

    /// <summary>
    /// Opens the scenario with every feature switch it needs: Economy enabled, standing deadwood and gradual decay (natural
    /// old-age death follows it), jay acorn dispersal with no storms, and the 25/75 dry-ridge site fixed by the preset. The
    /// 0.25 browse pressure is applied by <see cref="ForestMakerGenerator.Stage5For"/>, so a Version 3 save restores it too.
    /// </summary>
    internal static (ForestMakerResult Generated, MultiAreaContinuation Session) CreateSession(EconomyOptions? economy = null) =>
        ForestMakerGenerator.CreateSession(
            RecipeWithFeatureSwitches,
            MultiAreaModelSelection.Phase2WithEconomy,
            economy: economy,
            deadwoodModel: DeadwoodModelVersion.SnagDecayV1);

    // Separate identity keeps the four-species preset and its saved genesis unchanged. These shares are
    // gameplay probabilities in the existing seeded split, not quotas or a surveyed species distribution.
    internal const string ThreeSpeciesId = "working-mixed-three-species-v1";
    internal const string ThreeSpeciesExperimentId = "mad-fm-working-mixed-three-species-v1";
    internal const string ThreeSpeciesBadge =
        "Scenario 2 — Working mixed woodland — 0.48 ha, 3 racks, Sitka spruce, sessile oak and European beech";

    internal static readonly ForestMakerRecipe ThreeSpeciesRecipe = Recipe with
    {
        PresetId = ThreeSpeciesId,
        SpeciesMix = ForestMakerSpeciesMix.CustomSplit,
        OakPercent = 20,
        BeechPercent = 20,
    };

    /// <summary>Three management racks, fully stocked. Extraction racks require a separate Work Plan.</summary>
    internal static (ForestMakerResult Generated, MultiAreaContinuation Session) CreateThreeSpeciesSession(
        EconomyOptions? economy = null) =>
        ForestMakerGenerator.CreateSession(ThreeSpeciesRecipe with { JayWindstorms = JayOptions },
            MultiAreaModelSelection.Phase2WithEconomy, economy: economy, deadwoodModel: DeadwoodModelVersion.SnagDecayV1);
}
