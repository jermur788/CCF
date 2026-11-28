using System.Text;
using SitkaP1.Core;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.Saves;

namespace SitkaP1.Phase1Save.Tests;

internal static class JayWindstormsSaveTests
{
    private static MultiAreaFence Fence(MultiAreaContinuation session)
    {
        var view = session.ReadView();
        return new(view.SessionId, view.Source, view.PlanStateRevision);
    }

    internal static void Register()
    {
        T.Add("JW-P2-05: v3 options, storm bearing bits, deadwood glyph bearing, calm year and approved salvage draft survive reload", () =>
        {
            var recipe = ForestMakerPresets.ByPresetId(ForestMakerPresets.PrimaryPresetId) with
            {
                PresetId = null, Seed = 311, WidthM = 40, LengthM = 40, LaneCount = 2, StartAgeYears = 50, StemsPerHa = 900,
                JayWindstorms = new(true, true, OuterEdge.North, StormModelVersion.WindthrowV1),
            };
            var (_, session) = ForestMakerGenerator.CreateSession(recipe, MultiAreaModelSelection.Phase2WithEconomy);
            session.Advance(Fence(session), false);
            session.Advance(Fence(session), false);
            var before = session.ReadCompositeUiSnapshot().Readout;
            var eventBearing = (float)(NaturalProcessRandom.RollModel1("STORM-DIRECTION-v1", 1, 311) * 360.0);
            uint bits = F32.Bits(eventBearing);
            T.Eq(bits, F32.Bits(before.JayWindstorms!.LatestStorm!.DirectionDegrees), "known float product");
            var deadwood = before.Areas.SelectMany(area => area.Canopy.FallenDeadwood).First(wood => wood.Cause == "windthrow");
            session.SetSalvage(Fence(session), deadwood.DeadwoodId, SalvageChoice.KeepForUse);
            session.Approve(Fence(session));
            var (version, bytes) = session.CaptureSaveBytes(Fence(session), "Jay and storms", 1);
            T.Eq(3, version, "Save v3");
            var json = Encoding.UTF8.GetString(bytes);
            T.True(json.Contains("\"directionDegrees\":{\"k\":\"f32\",\"b\":\"" + F32.Hex(bits) + "\"}", StringComparison.Ordinal),
                "raw file stores the exact F32 representation");
            T.True(json.Contains("\"lastResolvedStormYear\":2", StringComparison.Ordinal), "a calm year is resolved");
            var decoded = SaveV3Codec.Decode(bytes);
            var (loaded, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
            T.Eq(1, result.DraftOrderCount, "salvage was restored as a draft");
            T.True(loaded.ReadView().Approved is null, "saved approval cannot execute");
            var after = loaded.ReadCompositeUiSnapshot().Readout;
            T.Eq(recipe.JayWindstorms, after.JayWindstorms!.Options, "world options round-trip");
            T.Eq(bits, F32.Bits(after.JayWindstorms.LatestStorm!.DirectionDegrees), "exact event bits");
            var restoredWood = after.Areas.SelectMany(a => a.Canopy.FallenDeadwood).Single(wood => wood.DeadwoodId == deadwood.DeadwoodId);
            T.Eq(bits, F32.Bits(after.JayWindstorms.FallenStemBearings[restoredWood.DeathYear]), "map kept exact bearing and ID");
            T.Eq(deadwood.DeadwoodId, after.JayWindstorms.PendingSalvage.Single().DeadwoodId, "salvage choice restored as a draft");
            loaded.Advance(Fence(loaded), true);
            T.Eq(3, loaded.ReadView().Source.EcologicalYear, "resumes the next unresolved year");
        });

        T.Add("JW-P2-05: old v3 content with no block reloads with both features off", () =>
        {
            var (_, session) = ForestMakerGenerator.CreateSession(ForestMakerPresets.ByPresetId(ForestMakerPresets.PrimaryPresetId));
            var (_, bytes) = session.CaptureSaveBytes(Fence(session), "Legacy forest maker", 1);
            var decoded = SaveV3Codec.Decode(bytes);
            T.True(!decoded.Envelope.Blocks.ContainsKey("jayWindstorms"), "old block layout");
            var (loaded, _, _) = MultiAreaContinuation.RestoreFromV3(decoded);
            T.True(loaded.ReadCompositeUiSnapshot().Readout.JayWindstorms is null, "older save defaults off");
        });
    }
}
