using System.Reflection;
using System.Security.Cryptography;
using SitkaP1.Core;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;

namespace SitkaP1.Phase1Save.Tests;

/// <summary>
/// Deterministic woodland states shared by the built-in stand Save v3 tests. The same steps, run on the base commit before
/// built-in stands moved to Save v3, produced the pinned hashes in <see cref="BuiltInHabitatSaveV3Tests"/>, so the tests
/// compare against real older output (the old Version 2 bytes and the Forest Maker Version 3 bytes).
/// </summary>
internal static class BuiltInSaveScenario
{
    internal const string FixedUtc = "2026-12-19T00:00:00Z";

    private static readonly FieldInfo RootField =
        typeof(MultiAreaContinuation).GetField("root", BindingFlags.Instance | BindingFlags.NonPublic)!;

    internal static MultiAreaRoot Root(MultiAreaContinuation c) => (MultiAreaRoot)RootField.GetValue(c)!;

    internal static MultiAreaFence FenceOf(MultiAreaContinuation c)
    {
        var v = c.ReadView();
        return new(v.SessionId, v.Source, v.PlanStateRevision);
    }

    internal static MultiAreaContinuation Ma1() => new(MultiAreaGenerator.Generate(), MultiAreaModelSelection.Phase2);

    internal static MultiAreaContinuation Ma1Mixed()
    {
        var (experiment, options, _) = MultiAreaDemoExperiments.CreateMixedDemo();
        return new MultiAreaContinuation(experiment, MultiAreaModelSelection.Phase2, null, null, options);
    }

    /// <summary>The Scenario 1 tutorial starter (40 x 40 m, 2 racks, pure Sitka spruce): a Forest Maker woodland.</summary>
    internal static MultiAreaContinuation Starter()
    {
        var recipe = new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null, 40, 40, 2, 25,
            1_800, Year0RackClearance.StarterSeed, ForestMakerSpeciesMix.PureSitka, 0, 0);
        return ForestMakerGenerator.CreateSession(recipe).Session;
    }

    internal static string[] LivingIds(MultiAreaContinuation c, int areaIndex) =>
        c.ReadView().Areas[areaIndex].Trees.Where(t => t.IsLiving).Select(t => t.TreeId).ToArray();

    internal static void Advance(MultiAreaContinuation c, int years)
    {
        for (int y = 0; y < years; y++)
        {
            var r = c.Advance(FenceOf(c), consentToCancelWork: false);
            if (r.RefusalCode is not null) throw new Exception("advance refused: " + r.RefusalCode);
        }
    }

    private static bool Accepted(Func<MultiAreaCommandResult> command)
    {
        try { return command().RefusalCode is null; }
        catch (P1Refusal) { return false; }
    }

    /// <summary>
    /// Marks the first living tree of the first area that accepts a Crop mark, then queues a reasoned Fell on the next living
    /// tree that accepts one. Deterministic for a deterministic woodland.
    /// </summary>
    internal static (string Area, string Crop, string Fell) CropAndFell(MultiAreaContinuation c)
    {
        string area = c.ReadView().Areas[0].AreaId;
        var living = LivingIds(c, 0);
        string crop = living.First(id => Accepted(() => c.MarkCrop(FenceOf(c), area, id)));
        string fell = living.Where(id => id != crop)
            .First(id => Accepted(() => c.AddPending(FenceOf(c), area, id, "Thinning: competes with the crop tree")));
        return (area, crop, fell);
    }

    /// <summary>Save v3 bytes of a Forest Maker woodland with a fixed saved time (no built-in identity).</summary>
    internal static byte[] FixedForestMakerBytes(MultiAreaContinuation c)
    {
        var capture = c.CaptureSave(FenceOf(c), "fixed", 1);
        return SaveV3Codec.Encode(new Phase1SaveEnvelope(capture.Header with { SavedUtc = FixedUtc }, capture.State), Root(c));
    }

    /// <summary>The old Version 2 bytes of a built-in stand (what saving wrote before this change), with a fixed saved time.</summary>
    internal static byte[] FixedLegacyV2Bytes(MultiAreaContinuation c, string label = "fixed")
    {
        var capture = c.CaptureSave(FenceOf(c), label, 1);
        return Phase1SaveCodec.Encode(new Phase1SaveEnvelope(capture.Header with { SavedUtc = FixedUtc }, capture.State));
    }

    internal static string Sha(byte[] bytes) => Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();

    /// <summary>The two pinned Forest Maker states: the starter with three Habitat marks, and the 0.64 ha Sitka preset after
    /// one year with a Crop mark and a queued Fell.</summary>
    internal static MultiAreaContinuation ForestMakerStarterWithHabitat()
    {
        var c = Starter();
        var view = c.ReadView();
        var a = LivingIds(c, 0);
        var b = LivingIds(c, 1);
        c.MarkHabitat(FenceOf(c), view.Areas[0].AreaId, a[5]);
        c.MarkHabitat(FenceOf(c), view.Areas[0].AreaId, a[1]);
        c.MarkHabitat(FenceOf(c), view.Areas[1].AreaId, b[3]);
        return c;
    }

    internal static MultiAreaContinuation ForestMakerPresetWithWork()
    {
        var (_, c) = ForestMakerGenerator.CreateSession(ForestMakerPresets.PureSitka064);
        Advance(c, 1);
        CropAndFell(c);
        return c;
    }
}
