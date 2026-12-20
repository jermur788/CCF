using System.Security.Cryptography;
using System.Text;
using SitkaP1.Core;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;
using static SitkaP1.Phase1Save.Tests.BuiltInSaveScenario;

namespace SitkaP1.Phase1Save.Tests;

/// <summary>
/// Built-in stands (MA-1, MA-1-MIXED) save as Save v3 with a <c>builtInStand</c> identity block in place of a Forest Maker
/// recipe, so Habitat Tree marks persist with the Crop marks, Work Plan orders and stand state. A load restores into the
/// matching open built-in stand, as a v2 load does. Old v2 built-in saves keep loading unchanged, Forest Maker saves are
/// byte-identical to the base commit, and every identity breach is refused with the live woodland unchanged.
/// </summary>
internal static class BuiltInHabitatSaveV3Tests
{
    // Pinned on the base commit (before this change) with the steps in BuiltInSaveScenario and a fixed saved time.
    // The old Version 2 bytes of MA-1-MIXED after two years with one Crop mark (MA-A-001) and one queued Fell (MA-A-002).
    private const string PinnedBaseV2Sha256 = "f1fe90742a9170e564c742bf68b2ad8c8f56c99720f19d34f552368092eb4fcd";
    // Forest Maker Version 3 bytes: the Scenario 1 starter with three Habitat marks, and the 0.64 ha Sitka preset after one
    // year with a Crop mark and a queued Fell.
    private const string PinnedBaseStarterHabitatSha256 = "e7d95d94572aadb520714594ffcc2bc84e7fa67eba59be0d6dde9362fa226072";
    private const string PinnedBasePresetWorkSha256 = "6d426130470285118211a1edcbd5b379b49e2875d9aa52f67a029605b54b2e26";

    private const string Phase2Models = "{\"adult\":1,\"mortality\":1,\"crown\":1,\"regeneration\":1,\"species\":1}";

    private static string IdentityJson(string standId, string models = Phase2Models, bool economy = false) =>
        "{\"standId\":\"" + standId + "\",\"models\":" + models + ",\"economyEnabled\":" + (economy ? "true" : "false") + "}";

    /// <summary>Built-in Save v3 bytes with a fixed saved time, so two encodes of the same state compare byte for byte.</summary>
    private static byte[] FixedBuiltInBytes(MultiAreaContinuation c, string standId)
    {
        var capture = c.CaptureSave(FenceOf(c), "fixed", 1);
        return SaveV3Codec.Encode(new Phase1SaveEnvelope(capture.Header with { SavedUtc = FixedUtc }, capture.State), Root(c),
            registry: null, builtInStand: new BuiltInStandIdentity(standId, Phase1ModelVector.Phase2, false));
    }

    /// <summary>Applies <paramref name="edit"/> to everything before the outer checksum and re-signs it, so only the rule
    /// under test can refuse the edited save.</summary>
    private static byte[] Reseal(byte[] valid, Func<string, string> edit)
    {
        string json = Encoding.UTF8.GetString(valid);
        int at = json.LastIndexOf(",\"checksum\":{", StringComparison.Ordinal);
        string body = edit(json[..at]);
        string sum = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(body))).ToLowerInvariant();
        return Encoding.UTF8.GetBytes(body + ",\"checksum\":{\"alg\":\"" + SaveV3Format.ChecksumAlgorithm + "\",\"value\":\"" + sum + "\"}}");
    }

    private static string ReplaceOnce(string text, string from, string to)
    {
        int first = text.IndexOf(from, StringComparison.Ordinal);
        if (first < 0 || text.IndexOf(from, first + 1, StringComparison.Ordinal) >= 0)
            throw new Exception("edit anchor must occur exactly once: " + from);
        return text[..first] + to + text[(first + from.Length)..];
    }

    private static string BuiltInBlock(string identityJson) => "\"builtInStand\":{\"blockVersion\":1,\"data\":" + identityJson + "}";

    /// <summary>A refusal of <paramref name="code"/> (with <paramref name="fragment"/> in its message when given) that leaves
    /// the live woodland exactly as it was: same root object, same session ID, same marks.</summary>
    private static void RefusedLiveUnchanged(MultiAreaContinuation live, string code, Action attempt, string? fragment = null)
    {
        var rootBefore = Root(live);
        var viewBefore = live.ReadView();
        var refusal = T.Refuses(code, attempt);
        if (fragment is not null && !refusal.Message.Contains(fragment, StringComparison.Ordinal))
            throw new Exception($"refused by the wrong rule: expected one naming '{fragment}', got: {refusal.Message}");
        T.True(ReferenceEquals(rootBefore, Root(live)), "live root not replaced");
        var viewAfter = live.ReadView();
        T.Eq(viewBefore.SessionId, viewAfter.SessionId, "live session ID unchanged");
        T.Eq(viewBefore.PlanStateRevision, viewAfter.PlanStateRevision, "live plan-state revision unchanged");
        T.True(viewBefore.Areas.Zip(viewAfter.Areas).All(p => p.First.HabitatTreeIds.SequenceEqual(p.Second.HabitatTreeIds) &&
            p.First.CropTreeIds.SequenceEqual(p.Second.CropTreeIds)), "live Habitat and Crop marks unchanged");
    }

    /// <summary>One year on, one Crop mark, one queued Fell and three Habitat marks across both racks.</summary>
    private static (string Area, string Crop, string Fell, string[] Habitat) MarkedBuiltIn(MultiAreaContinuation c)
    {
        Advance(c, 1);
        var (area, crop, fell) = CropAndFell(c);
        var view = c.ReadView();
        var a = LivingIds(c, 0).Where(id => id != crop && id != fell).ToArray();
        var b = LivingIds(c, 1);
        c.MarkHabitat(FenceOf(c), area, a[4]);
        c.MarkHabitat(FenceOf(c), area, a[1]);
        c.MarkHabitat(FenceOf(c), view.Areas[1].AreaId, b[2]);
        return (area, crop, fell, new[] { a[4], a[1], b[2] });
    }

    // A live MA-1 woodland with a Habitat mark, used as the "running game" every refusal must leave alone.
    private static MultiAreaContinuation LiveMa1WithMark()
    {
        var live = Ma1();
        live.MarkHabitat(FenceOf(live), live.ReadView().Areas[0].AreaId, LivingIds(live, 0)[3]);
        return live;
    }

    // A valid MA-1 built-in Save v3 with Habitat marks.
    private static byte[] ValidMa1Save()
    {
        var c = Ma1();
        MarkedBuiltIn(c);
        return c.CaptureSaveBytes(FenceOf(c), "valid built-in", 1).Bytes;
    }

    internal static void Register(Func<string> newSlotDir)
    {
        T.Add("BIV3-1 round trip: MA-1 and MA-1-MIXED Habitat, Crop and Fell survive Save -> restart -> Load; v3 with builtInStand, no recipe; re-save byte-identical", () =>
        {
            foreach (var (standId, make) in new (string, Func<MultiAreaContinuation>)[]
                     { (MultiAreaDemoExperiments.Ma1Key, Ma1), (MultiAreaDemoExperiments.Ma1MixedKey, Ma1Mixed) })
            {
                var session = make();
                var (area, crop, fell, habitat) = MarkedBuiltIn(session);
                var before = Root(session);
                T.Eq(3, before.Records.HabitatCount, standId + ": three Habitat marks live");

                var (schema, bytes) = session.CaptureSaveBytes(FenceOf(session), "built-in v3", 1);
                T.Eq(SaveV3Format.SchemaVersionV3, schema, standId + ": saved as schema v3");
                var decoded = SaveV3Codec.Decode(bytes);
                T.Eq(new BuiltInStandIdentity(standId, Phase1ModelVector.Phase2, false), decoded.BuiltInStand, standId + ": built-in identity");
                T.True(decoded.GenesisRecipe is null && !decoded.Envelope.Blocks.ContainsKey(SaveV3Format.GenesisRecipeBlockKey),
                    standId + ": no recipe");
                T.Eq(IdentityJson(standId), decoded.Envelope.Blocks[SaveV3Format.BuiltInStandBlockKey].CanonicalDataJson,
                    standId + ": canonical builtInStand block");
                T.True(decoded.Envelope.Blocks.ContainsKey(SaveV3Format.HabitatTreesBlockKey), standId + ": habitatTrees block written");

                string slotDir = newSlotDir();
                var commit = new SaveV3Slots(new Phase1SaveSlots(slotDir)).Save("built-in", bytes, replaceExisting: false);
                T.Eq(Phase1SlotCommitStatus.DurablyCommitted, commit.Status, standId + ": slot committed");
                // A fresh slot store and a fresh Year 0 session of the same stand stand in for a restarted game.
                var slots = new SaveV3Slots(new Phase1SaveSlots(slotDir));
                var inspection = slots.Inspect("built-in");
                T.True(inspection.PrimaryRefusal is null && inspection.PrimarySchemaVersion == 3, standId + ": slot inspects as a valid v3 save");
                var loaded = slots.Load("built-in", v2Expectation: null);
                T.True(loaded.BuiltInStand is not null, standId + ": loaded as a built-in save");
                var fresh = make();
                string oldSession = fresh.ReadView().SessionId;
                var result = fresh.RestoreBuiltInV3(FenceOf(fresh), loaded.V3!);
                T.Eq(null, result.RefusalCode, standId + ": load accepted");
                T.True(fresh.ReadView().SessionId != oldSession, standId + ": load mints a fresh session");

                var after = Root(fresh);
                T.Eq(before.EcologicalYear, after.EcologicalYear, standId + ": year restored");
                T.Eq(3, after.Records.HabitatCount, standId + ": three Habitat marks restored");
                foreach (var (areaId, ids) in before.Records.HabitatTreeIdsByArea)
                    T.True(after.Records.HabitatOf(areaId).SequenceEqual(ids), standId + ": Habitat marks of " + areaId + " restored exactly");
                T.True(result.View.Areas.SelectMany(a => a.HabitatTreeIds).ToHashSet().SetEquals(habitat), standId + ": the loaded view shows the marks");
                T.True(result.View.Areas.Single(a => a.AreaId == area).CropTreeIds.SequenceEqual(new[] { crop }), standId + ": Crop mark restored");
                T.True(after.Pending.Select(o => (o.AreaId, o.TreeId, o.Reason)).SequenceEqual(before.Pending.Select(o => (o.AreaId, o.TreeId, o.Reason))) &&
                       after.Pending.Single().TreeId == fell, standId + ": queued Fell restored");

                T.Bytes(FixedBuiltInBytes(session, standId), FixedBuiltInBytes(fresh, standId), standId + ": re-save of the loaded stand is byte-identical");
                var (reschema, resaved) = fresh.CaptureSaveBytes(FenceOf(fresh), "built-in v3", 1);
                T.Eq(3, reschema, standId + ": real re-save is v3");
                var redecoded = SaveV3Codec.Decode(resaved);
                T.True(redecoded.Envelope.Blocks.Count == decoded.Envelope.Blocks.Count && redecoded.Envelope.Blocks.All(b =>
                    decoded.Envelope.Blocks[b.Key] == b.Value), standId + ": real re-save carries the same blocks");

                // The loaded stand continues exactly like the one that was saved.
                session.Advance(FenceOf(session), consentToCancelWork: true);
                fresh.Advance(FenceOf(fresh), consentToCancelWork: true);
                T.Bytes(FixedBuiltInBytes(session, standId), FixedBuiltInBytes(fresh, standId), standId + ": next year identical after load");
            }
        });

        T.Add("BIV3-2 old v2: an older built-in Version 2 save (bytes pinned on the base commit) still loads, decodes byte-identically, and is never rewritten", () =>
        {
            var old = Ma1Mixed();
            Advance(old, 2);
            var (area, crop, fell) = CropAndFell(old);
            T.True(crop == "MA-A-001" && fell == "MA-A-002", "the same marked state as the base commit");
            byte[] v2 = FixedLegacyV2Bytes(old);
            T.Eq(PinnedBaseV2Sha256, Sha(v2), "the old Version 2 bytes equal the base commit's");

            string slotDir = newSlotDir();
            new SaveV3Slots(new Phase1SaveSlots(slotDir)).Save("old-v2", v2, replaceExisting: false);
            var slots = new SaveV3Slots(new Phase1SaveSlots(slotDir));
            var loaded = slots.Load("old-v2", v2Expectation: null);
            T.Eq(2, loaded.SchemaVersion, "read as Version 2");
            T.True(loaded.BuiltInStand is null, "a v2 file has no built-in v3 identity");
            T.Bytes(v2, Phase1SaveCodec.Encode(loaded.V2!.Envelope), "decode then encode gives back the exact file");

            var fresh = Ma1Mixed();
            var result = fresh.Restore(FenceOf(fresh), loaded.V2!);
            T.Eq(null, result.RefusalCode, "the v2 load is accepted");
            T.True(result.View.Areas.Single(a => a.AreaId == area).CropTreeIds.SequenceEqual(new[] { crop }) &&
                   Root(fresh).Pending.Single().TreeId == fell, "Crop mark and queued Fell restored");
            string path = Path.Combine(slotDir, "old-v2" + Phase1SaveSlots.Extension);
            T.Bytes(v2, File.ReadAllBytes(path), "loading left the v2 slot untouched");

            // A new save of the loaded stand is Version 3; the old file is not converted.
            var (schema, bytes) = fresh.CaptureSaveBytes(FenceOf(fresh), "after v2", 2);
            T.Eq(3, schema, "a new save is Version 3");
            T.Eq(MultiAreaDemoExperiments.Ma1MixedKey, SaveV3Codec.Decode(bytes).BuiltInStand?.StandId, "with the built-in identity");
            T.Bytes(v2, File.ReadAllBytes(path), "the v2 slot is still untouched");
        });

        T.Add("BIV3-3 Forest Maker: v3 saves are byte-identical to the base commit and never carry a builtInStand block (Scenario 1 starter included)", () =>
        {
            var starter = ForestMakerStarterWithHabitat();
            T.Eq(PinnedBaseStarterHabitatSha256, Sha(FixedForestMakerBytes(starter)), "starter with Habitat marks: base commit bytes");
            T.Eq(PinnedBasePresetWorkSha256, Sha(FixedForestMakerBytes(ForestMakerPresetWithWork())), "preset with work: base commit bytes");
            var (schema, bytes) = starter.CaptureSaveBytes(FenceOf(starter), "starter", 1);
            var decoded = SaveV3Codec.Decode(bytes);
            T.True(schema == 3 && decoded.GenesisRecipe is not null && decoded.BuiltInStand is null &&
                   !Encoding.UTF8.GetString(bytes).Contains("builtInStand", StringComparison.Ordinal), "a recipe save with no builtInStand block");
            // The real capture writes exactly the blocks of the fixed-clock encode that was pinned.
            T.True(SaveV3Codec.Decode(FixedForestMakerBytes(starter)).Envelope.Blocks.Keys.SequenceEqual(decoded.Envelope.Blocks.Keys),
                "real capture and pinned encode carry the same blocks");
            // A Forest Maker save never loads through the built-in path.
            RefusedLiveUnchanged(starter, "SaveRequiredBlockMissing", () => starter.RestoreBuiltInV3(FenceOf(starter), decoded));
        });

        T.Add("BIV3-4 refuse: unknown built-in stand ID (decode and slot load), live woodland unchanged", () =>
        {
            var live = LiveMa1WithMark();
            byte[] bad = Reseal(ValidMa1Save(), body => ReplaceOnce(body, BuiltInBlock(IdentityJson("ma-1")), BuiltInBlock(IdentityJson("ma-9"))));
            RefusedLiveUnchanged(live, "SaveBuiltInStandUnknown", () => live.RestoreBuiltInV3(FenceOf(live), SaveV3Codec.Decode(bad)));
            string slotDir = newSlotDir();
            File.WriteAllBytes(Path.Combine(slotDir, "unknown" + Phase1SaveSlots.Extension), bad);
            var slots = new SaveV3Slots(new Phase1SaveSlots(slotDir));
            T.Eq("SaveBuiltInStandUnknown", slots.Inspect("unknown").PrimaryRefusal, "the slot inspection names the unknown stand");
            RefusedLiveUnchanged(live, "SaveBuiltInStandUnknown", () => slots.Load("unknown", v2Expectation: null));
        });

        T.Add("BIV3-5 refuse: a save naming both a Forest Maker recipe and a built-in stand (decode and encode), live woodland unchanged", () =>
        {
            var live = LiveMa1WithMark();
            var starter = Starter();
            string recipeData = SaveV3Codec.Decode(starter.CaptureSaveBytes(FenceOf(starter), "recipe", 1).Bytes)
                .Envelope.Blocks[SaveV3Format.GenesisRecipeBlockKey].CanonicalDataJson;
            string block = BuiltInBlock(IdentityJson("ma-1"));
            byte[] both = Reseal(ValidMa1Save(), body => ReplaceOnce(body, block,
                block + ",\"genesisRecipe\":{\"blockVersion\":1,\"data\":" + recipeData + "}"));
            RefusedLiveUnchanged(live, "SaveInconsistent", () => live.RestoreBuiltInV3(FenceOf(live), SaveV3Codec.Decode(both)), "names both");
            // Even a decoded save built by hand with both identities is refused by the load, live unchanged.
            var handBuilt = SaveV3Codec.Decode(ValidMa1Save()) with
            {
                GenesisRecipe = SaveV3Codec.Decode(starter.CaptureSaveBytes(FenceOf(starter), "recipe", 1).Bytes).GenesisRecipe,
            };
            RefusedLiveUnchanged(live, "SaveInconsistent", () => live.RestoreBuiltInV3(FenceOf(live), handBuilt), "both");
            // The encoder never writes such a file either.
            var capture = starter.CaptureSave(FenceOf(starter), "both", 1);
            RefusedLiveUnchanged(starter, "SaveInconsistent", () => SaveV3Codec.Encode(capture, Root(starter), null,
                new BuiltInStandIdentity("ma-1", Phase1ModelVector.Phase2, false)), "names both");
        });

        T.Add("BIV3-6 refuse: a built-in save never loads into a different built-in stand or a Forest Maker woodland", () =>
        {
            var decoded = SaveV3Codec.Decode(ValidMa1Save());
            var mixed = Ma1Mixed();
            mixed.MarkHabitat(FenceOf(mixed), mixed.ReadView().Areas[0].AreaId, LivingIds(mixed, 0)[2]);
            RefusedLiveUnchanged(mixed, "SaveBuiltInStandMismatch", () => mixed.RestoreBuiltInV3(FenceOf(mixed), decoded));
            var forestMaker = ForestMakerStarterWithHabitat();
            RefusedLiveUnchanged(forestMaker, "SaveBuiltInStandMismatch", () => forestMaker.RestoreBuiltInV3(FenceOf(forestMaker), decoded));
            // A known stand key that is not the stand in the file's own header is refused on decode.
            byte[] otherStand = Reseal(ValidMa1Save(), body => ReplaceOnce(body, BuiltInBlock(IdentityJson("ma-1")),
                BuiltInBlock(IdentityJson(MultiAreaDemoExperiments.Ma1MixedKey))));
            RefusedLiveUnchanged(mixed, "SaveInconsistent", () => mixed.RestoreBuiltInV3(FenceOf(mixed), SaveV3Codec.Decode(otherStand)),
                "disagrees with the save header's experiment");
            // The slot list's check gives the same answer without loading.
            T.Refuses("SaveBuiltInStandMismatch", () => mixed.RequireBuiltInV3Loadable(decoded));
            var live = LiveMa1WithMark();
            live.RequireBuiltInV3Loadable(decoded);
            // A stale fence is refused before anything else.
            var staleFence = FenceOf(live);
            live.MarkHabitat(FenceOf(live), live.ReadView().Areas[1].AreaId, LivingIds(live, 1)[0]);
            RefusedLiveUnchanged(live, "PlayerPlanStateStale", () => live.RestoreBuiltInV3(staleFence, decoded));
        });

        T.Add("BIV3-7 refuse: model settings that disagree with the header or with the running build, live woodland unchanged", () =>
        {
            var live = LiveMa1WithMark();
            byte[] valid = ValidMa1Save();
            string stage5Models = "{\"adult\":1,\"mortality\":1,\"crown\":1,\"regeneration\":1,\"species\":0}";
            byte[] blockDisagrees = Reseal(valid, body => ReplaceOnce(body, BuiltInBlock(IdentityJson("ma-1")),
                BuiltInBlock(IdentityJson("ma-1", stage5Models))));
            RefusedLiveUnchanged(live, "SaveInconsistent", () => live.RestoreBuiltInV3(FenceOf(live), SaveV3Codec.Decode(blockDisagrees)),
                "model vector");
            byte[] unsupported = Reseal(valid, body => ReplaceOnce(body, BuiltInBlock(IdentityJson("ma-1")),
                BuiltInBlock(IdentityJson("ma-1", "{\"adult\":9,\"mortality\":1,\"crown\":1,\"regeneration\":1,\"species\":1}"))));
            RefusedLiveUnchanged(live, "SaveModelUnsupported", () => SaveV3Codec.Decode(unsupported));
            // The same MA-1 stand running another model selection refuses a 1/1/1/1/1 save.
            var stage5 = new MultiAreaContinuation(MultiAreaGenerator.Generate(), MultiAreaModelSelection.Stage5);
            RefusedLiveUnchanged(stage5, "SaveModelMismatch", () => stage5.RestoreBuiltInV3(FenceOf(stage5), SaveV3Codec.Decode(valid)));
        });

        T.Add("BIV3-8 refuse: built-in stands with Economy on still cannot save, and a built-in save cannot claim or load into Economy", () =>
        {
            var economy = new MultiAreaContinuation(MultiAreaGenerator.Generate(), MultiAreaModelSelection.Phase2WithEconomy);
            RefusedLiveUnchanged(economy, "SaveEconomyRequiresV3", () => economy.CaptureSaveBytes(FenceOf(economy), "econ", 1));
            byte[] valid = ValidMa1Save();
            RefusedLiveUnchanged(economy, "SaveEconomyRequiresV3", () => economy.RestoreBuiltInV3(FenceOf(economy), SaveV3Codec.Decode(valid)),
                "switch Money Off");
            var live = LiveMa1WithMark();
            byte[] claimsEconomy = Reseal(valid, body => ReplaceOnce(body, BuiltInBlock(IdentityJson("ma-1")),
                BuiltInBlock(IdentityJson("ma-1", economy: true))));
            RefusedLiveUnchanged(live, "SaveEconomyRequiresV3", () => live.RestoreBuiltInV3(FenceOf(live), SaveV3Codec.Decode(claimsEconomy)));
        });

        T.Add("BIV3-9 older builds: a build without the builtInStand codec refuses a new built-in save (fail closed, never misread)", () =>
        {
            var older = new FeatureBlockRegistry();
            foreach (var key in FeatureBlockRegistry.Default.RegisteredKeys.Where(k => k != SaveV3Format.BuiltInStandBlockKey))
            {
                FeatureBlockRegistry.Default.TryGetCodec(key, out var codec);
                older.Register(codec!);
            }
            var live = LiveMa1WithMark();
            RefusedLiveUnchanged(live, "SaveBlockUnknown", () => SaveV3Codec.Decode(ValidMa1Save(), older));
            // The same build still reads every Forest Maker save.
            var starter = Starter();
            T.True(SaveV3Codec.Decode(starter.CaptureSaveBytes(FenceOf(starter), "fm", 1).Bytes, older).BuiltInStand is null,
                "Forest Maker saves need no builtInStand codec");
        });

        T.Add("BIV3-10 canonical: the builtInStand block is fail-closed (non-canonical order, unknown key, bad version)", () =>
        {
            var live = LiveMa1WithMark();
            byte[] valid = ValidMa1Save();
            string good = IdentityJson("ma-1");
            string reordered = "{\"models\":" + Phase2Models + ",\"standId\":\"ma-1\",\"economyEnabled\":false}";
            RefusedLiveUnchanged(live, "SaveNotCanonical", () => SaveV3Codec.Decode(Reseal(valid, b => ReplaceOnce(b, BuiltInBlock(good), BuiltInBlock(reordered)))));
            string extra = good[..^1] + ",\"recipe\":null}";
            RefusedLiveUnchanged(live, "UnknownKey", () => SaveV3Codec.Decode(Reseal(valid, b => ReplaceOnce(b, BuiltInBlock(good), BuiltInBlock(extra)))));
            RefusedLiveUnchanged(live, "SaveBlockVersionUnsupported", () => SaveV3Codec.Decode(Reseal(valid, b => ReplaceOnce(b,
                BuiltInBlock(good), "\"builtInStand\":{\"blockVersion\":2,\"data\":" + good + "}"))));
            // Control: the resealing helper itself keeps a legal file legal.
            T.True(SaveV3Codec.Decode(Reseal(valid, b => b)).BuiltInStand is not null, "an unedited resealed save decodes");
        });

        T.Add("BIV3-11 slot list: a built-in v3 slot is 'valid' in its own stand and 'incompatible' (never 'corrupt') while another stand or Money On is open", () =>
        {
            // The page's slot list (src/Ui/MultiApi.Saves.cs ReadMultiSavesAsync) lives in the UI project, which this runner
            // does not reference. It is reached here the way the other Save tests reach it: the same slot store calls in the
            // same order (Inspect, Load, then RequireBuiltInV3Loadable for a built-in slot), with the list's status rule read
            // from that file, so a change to either side fails this test. The real route is exercised end to end by
            // tests/UnityBridge.Tests/SaveSlotGuardTests.cs.
            string source = File.ReadAllText(Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "..",
                "src", "Ui", "MultiApi.Saves.cs")));
            foreach (string anchor in new[]
            {
                "if (loadedV3.BuiltInStand is not null)\n                            activeSession.RequireBuiltInV3Loadable(loadedV3.V3!);",
                "status = IsIdentityRefusal(failure.Code) ? \"incompatible\" : \"corrupt\";",
                "slots.Add(new MultiSlotInfo(slot, label, year, savedUtc, models, status, status == \"valid\",",
            })
                T.True(source.Replace("\r\n", "\n").Contains(anchor, StringComparison.Ordinal), "slot list rule present: " + anchor.Split('\n')[0].Trim());
            int rule = source.IndexOf("private static bool IsIdentityRefusal(string code) =>", StringComparison.Ordinal);
            T.True(rule > 0, "the slot list's identity rule is present");
            string ruleText = source[rule..source.IndexOf(';', rule)];
            var identityCodes = System.Text.RegularExpressions.Regex.Matches(ruleText, "\"([A-Za-z0-9]+)\"").Select(m => m.Groups[1].Value).ToHashSet();

            string slotDir = newSlotDir();
            new SaveV3Slots(new Phase1SaveSlots(slotDir)).Save("ma1", ValidMa1Save(), replaceExisting: false);
            var slots = new SaveV3Slots(new Phase1SaveSlots(slotDir));
            (string Status, string? Refusal) Listed(MultiAreaContinuation active)
            {
                var inspection = slots.Inspect("ma1");
                T.True(inspection.PrimaryExists && inspection.PrimaryRefusal is null && inspection.PrimarySchemaVersion == SaveV3Format.SchemaVersionV3,
                    "the slot inspects as a valid Save v3 file whatever stand is open");
                try
                {
                    var loaded = slots.Load("ma1", v2Expectation: null);
                    T.True(loaded.BuiltInStand is not null, "the slot is a built-in stand save");
                    active.RequireBuiltInV3Loadable(loaded.V3!);
                    return ("valid", null);
                }
                catch (P1Refusal failure)
                {
                    return (identityCodes.Contains(failure.Code) ? "incompatible" : "corrupt", failure.Code);
                }
            }

            T.Eq(("valid", (string?)null), Listed(Ma1()), "MA-1 open (Money Off): valid and loadable");
            T.Eq(("incompatible", (string?)"SaveBuiltInStandMismatch"), Listed(Ma1Mixed()), "MA-1-MIXED open: incompatible");
            T.Eq(("incompatible", (string?)"SaveBuiltInStandMismatch"), Listed(Starter()), "Forest Maker woodland open: incompatible");
            T.Eq(("incompatible", (string?)"SaveEconomyRequiresV3"),
                Listed(new MultiAreaContinuation(MultiAreaGenerator.Generate(), MultiAreaModelSelection.Phase2WithEconomy)),
                "MA-1 with Money On: incompatible");
            T.Eq(("incompatible", (string?)"SaveModelMismatch"),
                Listed(new MultiAreaContinuation(MultiAreaGenerator.Generate(), MultiAreaModelSelection.Stage5)),
                "MA-1 under other model settings: incompatible");
            // Nothing about the slot changed while it was listed.
            T.Eq(("valid", (string?)null), Listed(Ma1()), "MA-1 open again: still valid");
        });
    }
}
