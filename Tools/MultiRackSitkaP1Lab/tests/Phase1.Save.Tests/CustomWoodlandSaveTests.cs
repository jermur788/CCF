using System.Reflection;
using SitkaP1.Core;
using SitkaP1.Core.CustomWoodlandBuilder;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;
using SitkaP1.Core.SpeciesWave2;
using Cwb = SitkaP1.Core.CustomWoodlandBuilder.CustomWoodlandBuilder;

namespace SitkaP1.Phase1Save.Tests;

/// <summary>
/// Custom woodland builder Part 2, Repair Cycle 1: a Heavy-deer custom woodland's Version 3 save keeps the live Stage 5
/// background browse pressure 0.4 through a save, a brand-new slot store (process restart) and RestoreFromV3, together
/// with its exact clipped lane geometry, every 2.5 m moisture cell and the six-species map. The inner v2 payload format
/// is unchanged; only the recorded option value now follows the recipe.
/// </summary>
internal static class CustomWoodlandSaveTests
{
    private static readonly FieldInfo RootField =
        typeof(MultiAreaContinuation).GetField("root", BindingFlags.Instance | BindingFlags.NonPublic)!;

    private static MultiAreaRoot Root(MultiAreaContinuation c) => (MultiAreaRoot)RootField.GetValue(c)!;
    private static MultiAreaFence FenceOf(MultiAreaSessionView v) => new(v.SessionId, v.Source, v.PlanStateRevision);

    private const uint HeavyBits = 0x3ecccccdu;   // float32 0.4
    private const uint DefaultBits = 0x3e4ccccdu; // float32 0.2

    internal static void Register(Func<string> newSlotDir)
    {
        T.Add("CWB-R1-S1 v3 custom Heavy deer: Save -> new process slots -> RestoreFromV3 keeps pressure 0.4 (3ecccccd), lanes, cells and species", () =>
        {
            ForestMakerRecipe recipe = HeavyRecipe();
            var (generated, session) = ForestMakerGenerator.CreateSession(recipe);
            T.Eq(HeavyBits, BitConverter.SingleToUInt32Bits(Root(session).Stage5!.Options.BackgroundBrowsePressure),
                "the live session runs at Heavy 0.4 before saving");
            session.Advance(FenceOf(session.ReadView()), consentToCancelWork: true);
            var before = session.ReadView();
            var rootBefore = Root(session);

            string slotDir = newSlotDir();
            var (schema, bytes) = session.CaptureSaveBytes(FenceOf(before), "Custom Heavy v3", 1);
            T.Eq(3, schema, "a custom woodland saves as schema v3");
            var commit = new SaveV3Slots(new Phase1SaveSlots(slotDir)).Save("custom-heavy-v3", bytes, replaceExisting: false);
            T.Eq(Phase1SlotCommitStatus.DurablyCommitted, commit.Status, "slot committed");

            var decodedAtSave = SaveV3Codec.Decode(bytes);
            T.Eq(HeavyBits, BitConverter.SingleToUInt32Bits(decodedAtSave.Envelope.State.Options.Stage5!.BackgroundBrowsePressure),
                "the saved backgroundBrowsePressure is 0.4 (3ecccccd), not 0.2 (3e4ccccd)");
            T.Eq(DeerBrowsePreset.Heavy, decodedAtSave.GenesisRecipe!.Recipe.CustomWoodland!.DeerBrowsing,
                "the saved genesis recipe says Heavy");

            // Process restart: a brand-new slot store over the same folder, then the self-contained v3 restore.
            var loaded = new SaveV3Slots(new Phase1SaveSlots(slotDir)).Load("custom-heavy-v3", v2Expectation: null);
            var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(loaded.V3!);
            T.True(result.RefusalCode is null, "RestoreFromV3 succeeded with no options mismatch");
            var rootAfter = Root(restored);
            T.Eq(HeavyBits, BitConverter.SingleToUInt32Bits(rootAfter.Stage5!.Options.BackgroundBrowsePressure),
                "the restored live session runs at Heavy 0.4");
            T.Eq(1, result.View.Source.EcologicalYear, "the restored woodland is at Year 1");

            var after = result.View;
            T.Eq(before.Areas.Count, after.Areas.Count, "lane count survives");
            for (int a = 0; a < before.Areas.Count; a++)
            {
                var x = before.Areas[a];
                var y = after.Areas[a];
                T.Eq(x.AreaId, y.AreaId, "lane identity survives");
                T.True(x.Polygon.SequenceEqual(y.Polygon), x.AreaId + " clipped polygon survives exactly");
                T.True(SimpleLanePolygon.IsSimple(y.Polygon), x.AreaId + " keeps its custom simple-lane capability after load");
                T.True(x.Trees.SequenceEqual(y.Trees), x.AreaId + " every tree survives exactly");
                T.True(x.MoistureCells!.SequenceEqual(y.MoistureCells!), x.AreaId + " every 2.5 m moisture cell and class survives");
            }
            T.Eq(generated.CustomMoisture!.Grid.ActiveCellCount, after.Areas.Sum(area => area.MoistureCells!.Count),
                "the full moisture grid is restored");
            T.True(rootAfter.Phase2!.TreeSpecies.OrderBy(kv => kv.Key, StringComparer.Ordinal)
                    .SequenceEqual(rootBefore.Phase2!.TreeSpecies.OrderBy(kv => kv.Key, StringComparer.Ordinal)),
                "the six-species map survives exactly");
            // Oak and beech live in the Phase 2 species map; Scots pine, birch and alder are genesis identities regenerated
            // from the saved recipe; every other stem is Sitka spruce. All six must be present after the restart.
            var speciesValues = rootAfter.Phase2.TreeSpecies.Values.ToHashSet(StringComparer.Ordinal);
            T.True(speciesValues.Contains("sessile-oak") && speciesValues.Contains("beech"), "oak and beech identities survive");
            var restoredIds = after.Areas.SelectMany(area => area.Trees).Select(tree => tree.TreeId).ToHashSet(StringComparer.Ordinal);
            foreach (var (label, ids) in new[] { ("Scots pine", generated.ScotsPineTreeIds), ("downy birch", generated.BirchTreeIds),
                         ("common alder", generated.AlderTreeIds) })
            {
                T.True(ids is { Count: > 0 }, "the Heavy woodland has " + label + " at genesis");
                T.True(ids!.All(restoredIds.Contains), "every genesis " + label + " stem is in the restored woodland");
            }
            T.True(after.Areas.SelectMany(area => area.Trees).Any(tree => !rootAfter.Phase2.TreeSpecies.ContainsKey(tree.TreeId) &&
                    !generated.ScotsPineTreeIds!.Contains(tree.TreeId) && !generated.BirchTreeIds!.Contains(tree.TreeId) &&
                    !generated.AlderTreeIds!.Contains(tree.TreeId)), "Sitka spruce stems survive");

            // Re-saving the restored woodland writes the same option value again.
            var reView = restored.ReadView();
            var (_, resaved) = restored.CaptureSaveBytes(FenceOf(reView), "Custom Heavy v3", 1);
            T.Eq(HeavyBits, BitConverter.SingleToUInt32Bits(SaveV3Codec.Decode(resaved).Envelope.State.Options.Stage5!.BackgroundBrowsePressure),
                "a re-save of the restored woodland still records 0.4");
        });

        T.Add("CWB-R1-S2 v3 legacy preset save still records and restores exactly 0.2 (3e4ccccd)", () =>
        {
            var (_, preset) = ForestMakerGenerator.CreateSession(ForestMakerPresets.SitkaEdgeBroadleaves064);
            var view = preset.ReadView();
            var (_, bytes) = preset.CaptureSaveBytes(FenceOf(view), "Preset v3", 1);
            var decoded = SaveV3Codec.Decode(bytes);
            T.Eq(DefaultBits, BitConverter.SingleToUInt32Bits(decoded.Envelope.State.Options.Stage5!.BackgroundBrowsePressure),
                "the legacy preset saves 0.2");
            var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
            T.True(result.RefusalCode is null, "the legacy preset restores");
            T.Eq(DefaultBits, BitConverter.SingleToUInt32Bits(Root(restored).Stage5!.Options.BackgroundBrowsePressure),
                "the restored legacy preset runs at 0.2");
        });
    }

    private static ForestMakerRecipe HeavyRecipe()
    {
        var mix = Array.AsReadOnly(new[]
        {
            new SpeciesMixEntry(SpeciesMoistureTable.SitkaSpruce, 40.0),
            new SpeciesMixEntry(SpeciesMoistureTable.SessileOak, 20.0),
            new SpeciesMixEntry(SpeciesMoistureTable.EuropeanBeech, 10.0),
            new SpeciesMixEntry(SpeciesMoistureTable.ScotsPine, 10.0),
            new SpeciesMixEntry(SpeciesMoistureTable.DownyBirch, 10.0),
            new SpeciesMixEntry(SpeciesMoistureTable.CommonAlder, 10.0),
        });
        var custom = new CustomWoodlandRecipe(
            WoodlandShapeSpec.LShape(100.0, 100.0, armWidthM: 40.0, armDepthM: 30.0), 5,
            MoisturePatternSpec.StreamCorridor(12.0), Array.Empty<MoisturePaintOverride>(),
            DeerBrowsePreset.Heavy, mix, 25, 1200, 8, 20261130UL);
        CustomWoodlandBuild build = Cwb.Build(custom);
        return new ForestMakerRecipe(
            ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, PresetId: null,
            WidthM: (int)Math.Ceiling(build.Boundary.WidthM), LengthM: (int)Math.Ceiling(build.Boundary.LengthM),
            LaneCount: custom.LaneCount, StartAgeYears: custom.StartAgeYears, StemsPerHa: custom.StockingStemsPerHectare,
            Seed: unchecked((int)custom.Seed), SpeciesMix: ForestMakerSpeciesMix.CustomWoodland, OakPercent: 0, BeechPercent: 0)
        {
            CustomWoodland = custom,
        };
    }
}
