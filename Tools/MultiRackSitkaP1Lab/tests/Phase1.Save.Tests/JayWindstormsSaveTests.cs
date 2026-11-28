using System.Security.Cryptography;
using System.Text;
using SitkaP1.Core;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;

namespace SitkaP1.Phase1Save.Tests;

internal static class JayWindstormsSaveTests
{
    private static MultiAreaFence Fence(MultiAreaContinuation session)
    {
        var view = session.ReadView();
        return new(view.SessionId, view.Source, view.PlanStateRevision);
    }

    internal static void Register(Func<string> newSlotDir)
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

        const string jayOptions = """{"jayAcornDispersal":true,"nearbyOakWoodland":true,""";
        const string off = """
            {"jayAcornDispersal":false,"nearbyOakWoodland":false,"nearbyOakWoodlandEdge":"West","stormModel":0,"lastResolvedStormYear":null,"storms":[],"jayMastYears":[],"recentOpenings":[],"extractedDeadwoodIds":[],"pendingSalvage":[],"approvedSalvage":[]}
            """;
        var tamperCases = new (string Name, string Code, string Rule, Func<string, string, string?> Edit)[]
        {
            ("unknown member", "UnknownKey", "extra", (block, _) =>
                Mut.ReplaceFirst(block, jayOptions, "{\"extra\":true," + jayOptions[1..])),
            ("reordered members", "SaveNotCanonical", "jayWindstorms", (block, _) =>
                Mut.ReplaceFirst(block, jayOptions, """{"nearbyOakWoodland":true,"jayAcornDispersal":true,""")),
            ("wrong resolved year", "SaveInconsistent", "last resolved storm year", (block, _) =>
                Mut.ReplaceFirst(block, "\"lastResolvedStormYear\":1", "\"lastResolvedStormYear\":0")),
            ("missing block with windthrow deadwood", "SaveRequiredBlockMissing", "Windthrown stems", (_, _) => null),
            ("non-windthrow extracted ID", "SaveInconsistent", "windthrow victim", (block, fellDeadwoodId) =>
                Mut.ReplaceFirst(block, "\"extractedDeadwoodIds\":[]", $"\"extractedDeadwoodIds\":[\"{fellDeadwoodId}\"]")),
            ("all-off block", "SaveInconsistent", "Omit the jayWindstorms block", (_, _) => off),
        };
        foreach (var test in tamperCases)
        {
            T.Add("JW-P2-05: refuses " + test.Name + " without restoring a session", () =>
            {
                var recipe = ForestMakerPresets.ByPresetId(ForestMakerPresets.PrimaryPresetId) with
                {
                    PresetId = null, Seed = 311, WidthM = 40, LengthM = 40, LaneCount = 2, StartAgeYears = 50, StemsPerHa = 900,
                    JayWindstorms = new(true, true, OuterEdge.North, StormModelVersion.WindthrowV1),
                };
                var (_, session) = ForestMakerGenerator.CreateSession(recipe, MultiAreaModelSelection.Phase2WithEconomy);
                var area = session.ReadView().Areas[0];
                string fellId = area.Trees.First(tree => tree.IsLiving).TreeId;
                session.AddPending(Fence(session), area.AreaId, fellId, "Leave a felled stem");
                session.SetFellingDisposition(Fence(session), area.AreaId, fellId, FellingDisposition.LeaveAsDeadwood);
                var plan = session.Approve(Fence(session)).View.Approved!;
                session.Execute(Fence(session), plan.PlanId, plan.ExecutionKey);
                session.Advance(Fence(session), false);
                var deadwood = session.ReadCompositeUiSnapshot().Readout.Areas.SelectMany(a => a.Canopy.FallenDeadwood);
                T.True(deadwood.Any(wood => wood.Cause == StormAdapter.WindthrowCause), "fixture includes windthrow");
                string fellDeadwoodId = deadwood.Single(wood => wood.TreeId == fellId).DeadwoodId;
                var (_, bytes) = session.CaptureSaveBytes(Fence(session), "Jay and storms", 1);
                string block = SaveV3Codec.Decode(bytes).Envelope.Blocks[SaveV3Format.JayWindstormsBlockKey].CanonicalDataJson;
                string BlockEntry(string data) => ",\"jayWindstorms\":{\"blockVersion\":1,\"data\":" + data + "}";
                string? edited = test.Edit(block, fellDeadwoodId);
                byte[] tampered = ResealV3(Mut.ReplaceFirst(Mut.Text(bytes), BlockEntry(block),
                    edited is null ? "" : BlockEntry(edited)));

                string dir = newSlotDir();
                string file = Path.Combine(dir, "tampered" + Phase1SaveSlots.Extension);
                File.WriteAllBytes(file, tampered);
                var slots = new SaveV3Slots(new Phase1SaveSlots(dir));
                MultiAreaContinuation? restored = null;
                var refusal = T.Refuses(test.Code, () =>
                {
                    var decoded = slots.Load("tampered", v2Expectation: null);
                    (restored, _, _) = MultiAreaContinuation.RestoreFromV3(decoded.V3!);
                });
                T.True(refusal.Message.Contains(test.Rule, StringComparison.Ordinal), "the intended validation rule refused");
                T.True(restored is null, "no session was restored");
                T.Bytes(tampered, File.ReadAllBytes(file), "refused load leaves the slot untouched");
            });
        }
    }

    private static byte[] ResealV3(string json)
    {
        int checksumStart = json.LastIndexOf(",\"checksum\":{", StringComparison.Ordinal);
        string checksum = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(json[..checksumStart]))).ToLowerInvariant();
        const string valueKey = "\"value\":\"";
        int valueStart = json.IndexOf(valueKey, checksumStart, StringComparison.Ordinal) + valueKey.Length;
        return Encoding.UTF8.GetBytes(json[..valueStart] + checksum + json[(valueStart + checksum.Length)..]);
    }
}
