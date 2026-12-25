using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.NaturalProcesses.Senescence;
using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core;

/// <summary>What the Scenario 2 woodland now on screen is: its version, systems, species and ground readings.</summary>
internal sealed record ScenarioTwoReadout(
    string PresetId,
    int Version,
    string Title,
    string Badge,
    double AreaHa,
    int WidthM,
    int LengthM,
    int RackCount,
    int StartAgeYears,
    int StartingStems,
    int LivingStems,
    ScenarioTwoSystems Systems,
    IReadOnlyList<ScenarioTwoSpecies> Species,
    IReadOnlyList<CreationExtractionRack> CreationRacks,
    ScenarioTwoGround? Ground);

/// <summary>The simulation systems this woodland runs with.</summary>
internal sealed record ScenarioTwoSystems(bool EconomyEnabled, bool StandingDeadwood, bool OldAgeDeath, bool JayAcornDispersal,
    double BackgroundBrowsePressure, StormModelVersion StormModel, bool TerrainEcology);

/// <summary>
/// One species' share of the starting stand and of the trees now living. <c>Site</c> describes the ground its starting
/// trees stand on; null for a woodland on flat ground.
/// </summary>
internal sealed record ScenarioTwoSpecies(string SpeciesId, string Label, int StartingStems, double StartingPercent,
    int LivingStems, double LivingPercent, ScenarioTwoSpeciesSite? Site);

/// <summary>
/// The ground under one species' starting trees. <c>DryPercent</c> and <c>WetPercent</c> are the simulation's own moisture
/// classes. <c>DryFromGroundShapePercent</c> says how much of the dry ground the hillside alone would make, by asking the
/// same terrain rule about a woodland that is fresh and moist everywhere; the rest comes from the scenario's 25/75 pattern.
/// </summary>
internal sealed record ScenarioTwoSpeciesSite(double MeanHeightM, double MeanExposure, double MeanSlopePercent, double DryPercent,
    double WetPercent, double DryFromGroundShapePercent);

/// <summary>
/// The ground per 2.5 m cell, row-major from the south-west corner, as the simulation reads it. Moisture is one letter per
/// cell: D dry free-draining, F fresh moist mineral, W seasonally wet. Exposure runs from -100 (sheltered) to 100 (exposed).
/// Aspect is the compass bearing the ground faces downhill, null on level ground.
/// </summary>
internal sealed record ScenarioTwoGround(string Label, double ReliefM, double CellSizeM, int Cols, int Rows, string Moisture,
    IReadOnlyList<int> ExposurePercent, IReadOnlyList<int> SlopePercent, IReadOnlyList<int?> AspectDegrees);

internal sealed partial class MultiAreaContinuation
{
    /// <summary>The Scenario 2 description of this woodland, or null for any other woodland. Read-only.</summary>
    internal ScenarioTwoReadout? ReadScenarioTwo()
    {
        lock (sync)
        {
            if (root.GenesisRecipe?.Recipe is not { } recipe || !IsWorkingMixedForest) return null;
            bool hillside = ScenarioTwo.IsHillside(recipe);
            var surface = TerrainFor(root);
            var starting = definition.Areas.SelectMany(a => a.Trees)
                .Select(t => (SpeciesId: root.Phase2!.SpeciesIdOf(t.TreeId), XM: t.XMm / 1000.0, ZM: t.YMm / 1000.0)).ToArray();
            var living = root.Areas.SelectMany(a => a.State.Trees).Where(t => t.IsLiving)
                .GroupBy(t => root.Phase2!.SpeciesIdOf(t.TreeId)).ToDictionary(g => g.Key, g => g.Count(), StringComparer.Ordinal);
            int livingStems = living.Values.Sum();

            var species = new List<ScenarioTwoSpecies>();
            foreach (var (id, label) in new[]
            {
                (Phase2Species.SitkaId, "Sitka spruce"), (ScotsPineLive.SpeciesId, "Scots pine"),
                (Phase2Species.OakId, "Sessile oak"), (Phase2Species.BeechId, "European beech"),
            })
            {
                var trees = starting.Where(t => string.Equals(t.SpeciesId, id, StringComparison.Ordinal))
                    .Select(t => (t.XM, t.ZM)).ToArray();
                int now = living.GetValueOrDefault(id);
                species.Add(new ScenarioTwoSpecies(id, label, trees.Length, Percent(trees.Length, starting.Length), now,
                    Percent(now, livingStems), surface?.Ecology is { } ecology ? SiteOf(trees, surface, ecology) : null));
            }

            var options = root.JayWindstorms?.Options ?? JayWindstormsOptions.Off;
            var systems = new ScenarioTwoSystems(models.IsEconomyEnabled, deadwoodModel != DeadwoodModelVersion.Disabled,
                senescenceModel != SenescenceModelVersion.Disabled, options.JayAcornDispersal,
                Math.Round((double)root.Stage5!.Options.BackgroundBrowsePressure, 3), options.StormModel, surface?.Ecology is not null);
            return new ScenarioTwoReadout(recipe.PresetId!, hillside ? WorkingMixedForestHillsidePreset.Version : 1,
                WorkingMixedForestPreset.Title, hillside ? WorkingMixedForestHillsidePreset.Badge : WorkingMixedForestPreset.Badge,
                recipe.WidthM * recipe.LengthM / 10_000.0, recipe.WidthM, recipe.LengthM, recipe.LaneCount, recipe.StartAgeYears,
                starting.Length, livingStems, systems, species.AsReadOnly(), ReadCreationExtractionRacks(),
                surface?.Ecology is { } shape ? GroundOf(surface, shape) : null);
        }
    }

    private ScenarioTwoSpeciesSite SiteOf(IReadOnlyCollection<(double XM, double ZM)> trees, WoodlandTerrainSurface surface,
        WoodlandTerrainEcology ecology)
    {
        if (trees.Count == 0) return new ScenarioTwoSpeciesSite(0, 0, 0, 0, 0, 0);
        var field = SiteFieldOf(root);
        double ShareWhere(Func<(double XM, double ZM), bool> test) => Percent(trees.Count(test), trees.Count);
        return new ScenarioTwoSpeciesSite(
            Math.Round(trees.Average(t => surface.SampleM(t.XM, t.ZM)), 1),
            Math.Round(trees.Average(t => ecology.ExposureAt(t.XM, t.ZM)), 2) + 0.0,
            Math.Round(trees.Average(t => ecology.SlopePercentAt(t.XM, t.ZM)), 1),
            ShareWhere(t => field.At(t.XM, t.ZM) == SiteMoistureClass.DryFreeDraining),
            ShareWhere(t => field.At(t.XM, t.ZM) == SiteMoistureClass.SeasonallyWetAerated),
            ShareWhere(t => ecology.MoistureAt(SiteMoistureClass.FreshMoistMineral, t.XM, t.ZM) == SiteMoistureClass.DryFreeDraining));
    }

    private ScenarioTwoGround GroundOf(WoodlandTerrainSurface surface, WoodlandTerrainEcology ecology)
    {
        var analysis = ecology.Analysis;
        var field = SiteFieldOf(root);
        var moisture = new char[analysis.Count];
        var exposure = new int[analysis.Count];
        var slope = new int[analysis.Count];
        var aspect = new int?[analysis.Count];
        for (int cell = 0; cell < analysis.Count; cell++)
        {
            double x = analysis.CentreX(cell), z = analysis.CentreZ(cell);
            moisture[cell] = field.At(x, z) switch
            {
                SiteMoistureClass.DryFreeDraining => 'D',
                SiteMoistureClass.FreshMoistMineral => 'F',
                SiteMoistureClass.SeasonallyWetAerated => 'W',
                var other => throw new P1Refusal("SiteMoistureInvalid", "Scenario 2 ground cannot be " + other),
            };
            exposure[cell] = Whole(analysis.Exposure(cell) * 100.0);
            slope[cell] = Whole(ecology.SlopePercentAt(x, z));
            aspect[cell] = ecology.AspectDegreesAt(x, z) is double bearing ? Whole(bearing) % 360 : null;
        }
        return new ScenarioTwoGround(surface.Label, Math.Round(surface.Display.Summary.ReliefM, 1), analysis.CentreX(1) - analysis.CentreX(0),
            analysis.Cols, analysis.Rows, new string(moisture), Array.AsReadOnly(exposure), Array.AsReadOnly(slope), Array.AsReadOnly(aspect));
    }

    private static int Whole(double value) => (int)Math.Round(value, MidpointRounding.AwayFromZero);

    private static double Percent(int part, int whole) => whole == 0 ? 0.0 : Math.Round(100.0 * part / whole, 1, MidpointRounding.AwayFromZero);
}
