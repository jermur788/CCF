namespace SitkaP1.Core;

/// <summary>
/// The one place that says whether a woodland is Scenario 2 — Working Mixed Forest, in any of its versions. Every rule that
/// belongs to the scenario (its browse pressure, extraction rack screen, Crop Tree guide and so on) asks here, so a new
/// version of the scenario is added once. The three-species woodland is a separate preset and is not Scenario 2.
/// </summary>
internal static class ScenarioTwo
{
    /// <summary>True for every version of the Scenario 2 preset.</summary>
    internal static bool IsPreset(string? presetId) => presetId is WorkingMixedForestPreset.PresetId or WorkingMixedForestHillsidePreset.PresetId;

    /// <summary>True for the experiment ID of every version of Scenario 2.</summary>
    internal static bool IsExperiment(string? experimentId) =>
        experimentId is WorkingMixedForestPreset.ExperimentId or WorkingMixedForestHillsidePreset.ExperimentId;

    /// <summary>True only for version 2: the sloped woodland that starts with two cleared extraction racks.</summary>
    internal static bool IsHillside(ForestMakerRecipe? recipe) =>
        recipe is { CustomWoodland: null } && string.Equals(recipe.PresetId, WorkingMixedForestHillsidePreset.PresetId, StringComparison.Ordinal);
}
