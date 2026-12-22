using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.Saves;
using static SitkaP1.Core.Scenario2.Tests.Support;

namespace SitkaP1.Core.Scenario2.Tests;

internal static class WorkingWoodlandTests
{
    internal static MultiAreaFence Fence(MultiAreaContinuation session)
    {
        var view = session.ReadView();
        return new MultiAreaFence(view.SessionId, view.Source, view.PlanStateRevision);
    }

    internal static MultiAreaContinuation Reload(MultiAreaContinuation session)
    {
        var (schema, bytes) = session.CaptureSaveBytes(Fence(session), "Working woodland", 1);
        T.Eq(SaveV3Format.SchemaVersionV3, schema, "save schema");
        return MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(bytes)).Session;
    }

    internal static void Register()
    {
        T.Add("Three-species working woodland repeats, fully stocked in every rack", () =>
        {
            var (generated, session) = WorkingMixedForestPreset.CreateThreeSpeciesSession();
            var again = ForestMakerGenerator.Generate(WorkingMixedForestPreset.ThreeSpeciesRecipe);
            T.True(generated.Experiment.ManifestFileBytes().SequenceEqual(again.Experiment.ManifestFileBytes()), "manifest repeats");
            T.Eq(3, session.ReadView().Areas.Count, "rack count");
            var expected = new HashSet<string> { Phase2Species.SitkaId, Phase2Species.OakId, Phase2Species.BeechId };
            var loaded = Reload(session);
            foreach (var stand in new[] { session, loaded })
            {
                var state = Root(stand);
                T.Eq(WorkingMixedForestPreset.ThreeSpeciesId, state.GenesisRecipe!.Recipe.PresetId, "preset identity");
                T.Eq(DeadwoodModelVersion.SnagDecayV1, state.DeadwoodLifecycle!.Model, "snags enabled");
                T.True(state.Economy != null && state.ScotsPine == null, "economy enabled without pine");
                foreach (var rack in state.Areas)
                {
                    T.Eq(240, rack.State.Trees.Count(t => t.IsLiving), "no free extraction clearance");
                    T.True(expected.SetEquals(rack.State.Trees.Select(t => state.Phase2!.SpeciesIdOf(t.TreeId))), "species per rack");
                }
            }
            Console.WriteLine($"  Three-species recipe {generated.RecipeHash} content {generated.ContentHash}");
        });

        T.Add("Three-species preset refuses altered species or geometry", () =>
        {
            var recipe = WorkingMixedForestPreset.ThreeSpeciesRecipe;
            T.Refuses("ForestMakerPresetMismatch", () => (recipe with { OakPercent = 0 }).RequireValid());
            T.Refuses("ForestMakerPresetMismatch", () => (recipe with { WidthM = 80 }).RequireValid());
        });
    }
}
