using System.Reflection;
using SitkaP1.Core;
using SitkaP1.Core.CustomWoodlandBuilder;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;
using SitkaP1.Core.SpeciesWave2;
using Cwb = SitkaP1.Core.CustomWoodlandBuilder.CustomWoodlandBuilder;

namespace SitkaP1.Phase1Save.Tests;

/// <summary>
/// Custom woodland builder Part 2, Repair Cycle 2, finding A. The prior feature SHA 79e5ff66 ran and saved every custom
/// woodland at the default browse pressure 0.2, whatever deer preset the recipe chose. Manager ruling: the branch was never
/// merged or shipped, so a prior custom save whose recorded pressure disagrees with its recipe (None, Low and Heavy) is
/// refused with SaveOptionsMismatch and never migrated. A prior Standard save (0.2 matches) loads cleanly, and every
/// newly written custom save round-trips through a fresh slot store at its preset pressure.
/// </summary>
internal static class CustomWoodlandRepair2SaveTests
{
    private static readonly FieldInfo RootField =
        typeof(MultiAreaContinuation).GetField("root", BindingFlags.Instance | BindingFlags.NonPublic)!;

    private static MultiAreaRoot Root(MultiAreaContinuation c) => (MultiAreaRoot)RootField.GetValue(c)!;
    private static MultiAreaFence FenceOf(MultiAreaSessionView v) => new(v.SessionId, v.Source, v.PlanStateRevision);
    private static uint Bits(float value) => BitConverter.SingleToUInt32Bits(value);

    private const uint PriorDefaultBits = 0x3e4ccccdu; // float32 0.2, what 79e5ff66 recorded for every preset

    private static readonly (DeerBrowsePreset Preset, uint Bits)[] Presets =
    {
        (DeerBrowsePreset.None, 0x00000000u),
        (DeerBrowsePreset.Low, 0x3dcccccdu),
        (DeerBrowsePreset.Standard, 0x3e4ccccdu),
        (DeerBrowsePreset.Heavy, 0x3ecccccdu),
    };

    internal static void Register(Func<string> newSlotDir)
    {
        T.Add("CWB-R2-S1 prior-SHA (0.2) custom saves: None, Low and Heavy are refused with SaveOptionsMismatch; slot bytes unchanged", () =>
        {
            foreach (var preset in new[] { DeerBrowsePreset.None, DeerBrowsePreset.Low, DeerBrowsePreset.Heavy })
            {
                string slotDir = newSlotDir();
                string slot = "prior-" + preset.ToString().ToLowerInvariant();
                byte[] bytes = PriorShaSave(preset);
                T.Eq(PriorDefaultBits, Bits(SaveV3Codec.Decode(bytes).Envelope.State.Options.Stage5!.BackgroundBrowsePressure),
                    preset + " prior save records 0.2, as 79e5ff66 did");
                Commit(slotDir, slot, bytes);
                byte[] onDiskBefore = SlotBytes(slotDir);

                var loaded = new SaveV3Slots(new Phase1SaveSlots(slotDir)).Load(slot, v2Expectation: null);
                T.Refuses("SaveOptionsMismatch", () => MultiAreaContinuation.RestoreFromV3(loaded.V3!));
                T.True(onDiskBefore.SequenceEqual(SlotBytes(slotDir)), preset + " refused slot is left byte-identical");
            }
        });

        T.Add("CWB-R2-S2 prior-SHA (0.2) custom Standard save loads cleanly at 0.2 with no migration", () =>
        {
            string slotDir = newSlotDir();
            byte[] bytes = PriorShaSave(DeerBrowsePreset.Standard);
            Commit(slotDir, "prior-standard", bytes);
            byte[] onDiskBefore = SlotBytes(slotDir);
            var loaded = new SaveV3Slots(new Phase1SaveSlots(slotDir)).Load("prior-standard", v2Expectation: null);
            var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(loaded.V3!);
            T.True(result.RefusalCode is null, "the prior Standard save restores");
            T.Eq(1, result.View.Source.EcologicalYear, "the prior Standard save restores at Year 1");
            T.Eq(PriorDefaultBits, Bits(Root(restored).Stage5!.Options.BackgroundBrowsePressure), "it runs at 0.2");
            T.True(onDiskBefore.SequenceEqual(SlotBytes(slotDir)), "loading never rewrites the slot");
        });

        T.Add("CWB-R2-S3 new custom saves (None, Low, Standard, Heavy) round-trip through a fresh slot store at their preset pressure", () =>
        {
            foreach (var (preset, bits) in Presets)
            {
                var (_, session) = ForestMakerGenerator.CreateSession(Recipe(preset));
                session.Advance(FenceOf(session.ReadView()), consentToCancelWork: true);
                var before = session.ReadView();
                var (schema, bytes) = session.CaptureSaveBytes(FenceOf(before), "Custom " + preset, 1);
                T.Eq(3, schema, preset + " saves as schema v3");
                T.Eq(bits, Bits(SaveV3Codec.Decode(bytes).Envelope.State.Options.Stage5!.BackgroundBrowsePressure),
                    preset + " records its preset pressure");

                string slotDir = newSlotDir();
                string slot = "new-" + preset.ToString().ToLowerInvariant();
                Commit(slotDir, slot, bytes);
                var loaded = new SaveV3Slots(new Phase1SaveSlots(slotDir)).Load(slot, v2Expectation: null);
                var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(loaded.V3!);
                T.True(result.RefusalCode is null, preset + " restores");
                T.Eq(bits, Bits(Root(restored).Stage5!.Options.BackgroundBrowsePressure), preset + " restored live pressure");
                var after = result.View;
                T.Eq(before.Source.EcologicalYear, after.Source.EcologicalYear, preset + " year survives");
                for (int a = 0; a < before.Areas.Count; a++)
                {
                    T.True(before.Areas[a].Polygon.SequenceEqual(after.Areas[a].Polygon), preset + " lane polygon survives");
                    T.True(SimpleLanePolygon.IsSimple(after.Areas[a].Polygon), preset + " lane keeps its custom marker");
                    T.True(before.Areas[a].Trees.SequenceEqual(after.Areas[a].Trees), preset + " trees survive");
                }
                var (_, resaved) = restored.CaptureSaveBytes(FenceOf(restored.ReadView()), "Custom " + preset, 1);
                T.Eq(bits, Bits(SaveV3Codec.Decode(resaved).Envelope.State.Options.Stage5!.BackgroundBrowsePressure),
                    preset + " re-save records the same pressure");
            }
        });
    }

    // Reproduces the prior feature SHA 79e5ff66: the custom session ran (and so saved) at the default Stage 5 options,
    // browse pressure 0.2, whatever the recipe's deer preset. One annual step runs under those options before the save.
    private static byte[] PriorShaSave(DeerBrowsePreset preset)
    {
        var (_, session) = ForestMakerGenerator.CreateSession(Recipe(preset));
        var root = Root(session);
        var priorOptions = root.Stage5!.Options with { BackgroundBrowsePressure = new Stage5Options().BackgroundBrowsePressure };
        T.Eq(PriorDefaultBits, Bits(priorOptions.BackgroundBrowsePressure), "the default Stage 5 pressure is 0.2");
        RootField.SetValue(session, root with { Stage5 = root.Stage5 with { Options = priorOptions } });
        session.Advance(FenceOf(session.ReadView()), consentToCancelWork: true);
        return session.CaptureSaveBytes(FenceOf(session.ReadView()), "Prior custom " + preset, 1).Bytes;
    }

    private static void Commit(string slotDir, string slot, byte[] bytes)
    {
        var commit = new SaveV3Slots(new Phase1SaveSlots(slotDir)).Save(slot, bytes, replaceExisting: false);
        T.Eq(Phase1SlotCommitStatus.DurablyCommitted, commit.Status, slot + " committed");
    }

    // Every file in the slot folder, concatenated in ordinal path order, so any rewrite of the slot is detected.
    private static byte[] SlotBytes(string slotDir) =>
        Directory.GetFiles(slotDir, "*", SearchOption.AllDirectories).OrderBy(path => path, StringComparer.Ordinal)
            .SelectMany(File.ReadAllBytes).ToArray();

    private static ForestMakerRecipe Recipe(DeerBrowsePreset deer)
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
            deer, mix, 25, 1200, 8, 20261130UL);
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
