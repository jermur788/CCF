using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using SitkaP1.Core;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;
using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Phase1Save.Tests;

/// <summary>
/// Downy birch and Common alder, Part 2: Version 3 save round trip (both species' trees, planted and natural juveniles, shelters,
/// native deadwood, pending native work and the wet-valley site), old saves defaulting to NeutralLegacy, and fail-closed
/// refusals for a tampered <c>birchAlder</c> block. The inner v2 payload stays the frozen Phase 1 format (SchemaVersion 2).
/// </summary>
internal static class BirchAlderSaveTests
{
    private const string Pine = ScotsPineLive.SpeciesId;
    private const string Birch = BirchAlderLive.BirchSpeciesId;
    private const string Alder = BirchAlderLive.AlderSpeciesId;
    private static readonly FieldInfo RootField =
        typeof(MultiAreaContinuation).GetField("root", BindingFlags.Instance | BindingFlags.NonPublic)!;

    private static MultiAreaRoot Root(MultiAreaContinuation c) => (MultiAreaRoot)RootField.GetValue(c)!;
    private static MultiAreaFence FenceOf(MultiAreaSessionView v) => new(v.SessionId, v.Source, v.PlanStateRevision);
    private static void Advance(MultiAreaContinuation c) => c.Advance(FenceOf(c.ReadView()), consentToCancelWork: true);

    internal static void Register(Func<string> newSlotDir)
    {
        T.Add("BA2-S1 v3 birch/alder: Save -> named slot -> RestoreFromV3 keeps both species, juveniles, shelters, deadwood, orders and the wet-valley site", () =>
        {
            var (session, felledAlder) = BuildNativeWoodland();
            var before = Root(session);
            T.True(before.Stage4!.Deadwood.Any(d => d.TreeId == felledAlder && d.SpeciesId == Alder), "felled alder left as Common alder deadwood");
            T.True(before.Phase2!.Juveniles.Any(j => j.SpeciesId == Birch) && before.Phase2.Juveniles.Any(j => j.SpeciesId == Alder),
                "planted birch and alder juveniles exist");
            T.True(before.Phase2.PendingOrders.Any(o => o is MultiAreaPlantOrder { SpeciesId: Alder }), "a pending native order exists");

            string slotDir = newSlotDir();
            var view = session.ReadView();
            var (schema, bytes) = session.CaptureSaveBytes(FenceOf(view), "Birch alder v3", 1);
            T.Eq(3, schema, "saved as schema v3");
            var commit = new SaveV3Slots(new Phase1SaveSlots(slotDir)).Save("birch-alder-v3", bytes, replaceExisting: false);
            T.Eq(Phase1SlotCommitStatus.DurablyCommitted, commit.Status, "slot committed");

            // The inner payload is the frozen v2 format and names neither native species anywhere.
            var decoded = SaveV3Codec.Decode(bytes);
            T.True(decoded.Envelope.Blocks.ContainsKey(SaveV3Format.BirchAlderBlockKey), "birchAlder block written");
            T.True(decoded.Envelope.State.Phase2!.TreeSpecies.All(s => s.SpeciesId != Birch && s.SpeciesId != Alder) &&
                   decoded.Envelope.State.Phase2.Juveniles.All(j => j.SpeciesId != Birch && j.SpeciesId != Alder) &&
                   decoded.Envelope.State.Stage4!.Deadwood.All(d => d.SpeciesId != Birch && d.SpeciesId != Alder),
                "v2 payload is the native-free projection");

            var loaded = new SaveV3Slots(new Phase1SaveSlots(slotDir)).Load("birch-alder-v3", v2Expectation: null);
            var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(loaded.V3!);
            T.True(result.RefusalCode is null, "RestoreFromV3 succeeded");
            var after = Root(restored);
            T.True(after.Phase2!.TreeSpecies.OrderBy(kv => kv.Key, StringComparer.Ordinal)
                .SequenceEqual(before.Phase2.TreeSpecies.OrderBy(kv => kv.Key, StringComparer.Ordinal)), "species map identical (both natives included)");
            T.True(after.Phase2.Juveniles.SequenceEqual(before.Phase2.Juveniles), "every juvenile identical and in order");
            T.True(after.Phase2.Shelters.SequenceEqual(before.Phase2.Shelters), "shelters identical");
            T.True(after.Phase2.WorkLog.SequenceEqual(before.Phase2.WorkLog), "planting work log identical");
            T.True(after.Phase2.PendingOrders.ToHashSet().SetEquals(before.Phase2.PendingOrders), "pending orders (natives included) restored");
            T.True(after.Stage4!.Deadwood.SequenceEqual(before.Stage4.Deadwood), "deadwood identical (native species restored)");
            T.Eq(before.SiteMoisture, after.SiteMoisture, "wet-valley site restored");
            T.True(after.BirchAlder!.Recruits.SequenceEqual(before.BirchAlder!.Recruits), "natural recruits identical");
            T.True(after.BirchAlder.Accounts.SequenceEqual(before.BirchAlder.Accounts), "annual accounts identical");
            T.Eq(SiteMoistureLabels.WetValleyTwoZoneLabel, restored.ReadBirchAlderView().Site.WholeStandLabel, "label survives");

            // Re-saving the restored woodland gives the same canonical block, and the next year is identical in both.
            var (_, resaved) = restored.CaptureSaveBytes(FenceOf(result.View), "Birch alder v3", 2);
            T.Eq(decoded.Envelope.Blocks[SaveV3Format.BirchAlderBlockKey].CanonicalDataJson,
                SaveV3Codec.Decode(resaved).Envelope.Blocks[SaveV3Format.BirchAlderBlockKey].CanonicalDataJson, "canonical birchAlder block");
            Advance(session);
            Advance(restored);
            T.True(Root(session).Areas.SelectMany(a => a.State.Trees).SequenceEqual(Root(restored).Areas.SelectMany(a => a.State.Trees)),
                "the year after load is identical to the year without a load");
            T.True(Root(session).Phase2!.Juveniles.SequenceEqual(Root(restored).Phase2!.Juveniles), "juvenile year identical");
        });

        T.Add("BA2-S2 v3 wet valley: a woodland without native state writes no block and restores NeutralLegacy; the preset defaults to its own genesis", () =>
        {
            var (_, plain) = ForestMakerGenerator.CreateSession(ForestMakerPresets.SitkaEdgeBroadleaves064);
            Advance(plain);
            var pv = plain.ReadView();
            var (_, plainBytes) = plain.CaptureSaveBytes(FenceOf(pv), "plain", 1);
            var plainDecoded = SaveV3Codec.Decode(plainBytes);
            T.True(!plainDecoded.Envelope.Blocks.ContainsKey(SaveV3Format.BirchAlderBlockKey), "no birchAlder block on an existing woodland");
            var (plainRestored, _, _) = MultiAreaContinuation.RestoreFromV3(plainDecoded);
            T.True(Root(plainRestored).BirchAlder is null && plainRestored.ReadBirchAlderView().Site.IsNeutral, "absent block = NeutralLegacy");

            // Absent block on the wet-valley preset (stripped and resealed): never a refusal; the recipe's own genesis site and species.
            var (_, wet) = ForestMakerGenerator.CreateSession(ForestMakerPresets.WetValleyBirchAlder064);
            var wv = wet.ReadView();
            var (_, wetBytes) = wet.CaptureSaveBytes(FenceOf(wv), "wet", 1);
            var stripped = ResealV3(RemoveBlock(Encoding.UTF8.GetString(wetBytes), SaveV3Format.BirchAlderBlockKey));
            var (wetRestored, _, wetResult) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(stripped));
            T.True(wetResult.RefusalCode is null && wetRestored.ReadBirchAlderView().Site.Mode == "WetValleyAndSlope",
                "absent block on the wet-valley preset defaults to its genesis site");
            var live = wetRestored.ReadBirchAlderView().Species;
            T.True(live.Single(s => s.SpeciesId == Birch).LivingAdults > 0 && live.Single(s => s.SpeciesId == Alder).LivingAdults > 0,
                "and to its genesis species");
        });

        T.Add("BA2-S3 v2 compatibility: old Version 2 saves keep loading and carry no native broadleaf state (NeutralLegacy)", () =>
        {
            var (mixedExp, mixedP2, _) = MultiAreaDemoExperiments.CreateMixedDemo();
            var session = new MultiAreaContinuation(mixedExp, MultiAreaModelSelection.Phase2, null, null, mixedP2);
            Advance(session);
            var v = session.ReadView();
            // An old Version 2 file, as built-in stands wrote before they moved to Save v3.
            var bytes = Phase1SaveCodec.Encode(session.CaptureSave(FenceOf(v), "v2 mixed", 1));
            T.Eq(2, SaveV3Codec.DecodeAny(bytes).SchemaVersion, "the old built-in file is Version 2");
            string slotDir = newSlotDir();
            var slots = new SaveV3Slots(new Phase1SaveSlots(slotDir));
            slots.Save("v2-mixed", bytes, replaceExisting: false);
            var decoded = slots.Load("v2-mixed", session.SaveExpectation()).V2!;
            var fresh = new MultiAreaContinuation(mixedExp, MultiAreaModelSelection.Phase2, null, null, mixedP2);
            var load = fresh.Restore(FenceOf(fresh.ReadView()), decoded);
            T.True(load.RefusalCode is null && Root(fresh).BirchAlder is null, "v2 load: no native broadleaf state");
            T.True(fresh.ReadBirchAlderView().Site.IsNeutral &&
                   fresh.ReadBirchAlderView().Site.WholeStandLabel.StartsWith("Neutral", StringComparison.Ordinal),
                "v2 load defaults to NeutralLegacy");
            string path = Path.Combine(slotDir, "v2-mixed" + Phase1SaveSlots.Extension);
            T.True(File.ReadAllBytes(path).SequenceEqual(bytes), "v2 load left the actual slot bytes untouched");
            var recaptured = fresh.CaptureSave(FenceOf(fresh.ReadView()), "v2 mixed", 1);
            T.True(Phase1SaveCodec.Encode(new Phase1SaveEnvelope(decoded.Envelope.Header, recaptured.State)).SequenceEqual(bytes),
                "the frozen v2 payload re-encodes identically at the original header");
        });

        T.Add("BA2-S4 refuse: tampered birchAlder block (bad version, unknown/missing member, bad hash length, hash mismatch, bad index)", () =>
        {
            var (session, _) = BuildNativeWoodland();
            var v = session.ReadView();
            var (_, bytes) = session.CaptureSaveBytes(FenceOf(v), "tamper", 1);
            string json = Encoding.UTF8.GetString(bytes);
            string block = SaveV3Codec.Decode(bytes).Envelope.Blocks[SaveV3Format.BirchAlderBlockKey].CanonicalDataJson;

            T.Refuses("SaveBlockVersionUnsupported", () => SaveV3Codec.Decode(ResealV3(json.Replace(
                "\"birchAlder\":{\"blockVersion\":2", "\"birchAlder\":{\"blockVersion\":3", StringComparison.Ordinal))));
            T.Refuses("UnknownKey", () => SaveV3Codec.Decode(ResealV3(json.Replace(block, block.Replace("{\"birchTreeIds\":", "{\"extra\":1,\"birchTreeIds\":",
                StringComparison.Ordinal), StringComparison.Ordinal))));
            T.Refuses("MissingKey", () => SaveV3Codec.Decode(ResealV3(json.Replace(block, block.Replace(",\"nextRecruitNumber\":",
                ",\"nextRecruitNumberX\":", StringComparison.Ordinal), StringComparison.Ordinal))));
            string hash = block[^66..^2];
            T.Refuses("SaveBirchAlderHashInvalid", () => SaveV3Codec.Decode(ResealV3(json.Replace(block,
                block.Replace(hash, hash[..63], StringComparison.Ordinal), StringComparison.Ordinal))));
            T.Refuses("SaveBirchAlderHashMismatch", () => SaveV3Codec.Decode(ResealV3(json.Replace(block,
                block.Replace(hash, (hash[0] == 'a' ? 'b' : 'a') + hash[1..], StringComparison.Ordinal), StringComparison.Ordinal))));
            // A resealed edit with a recomputed inner hash still fails the consistency rules.
            string forged = Rehash(block.Replace("\"birchTreeIds\":[\"", "\"birchTreeIds\":[\"ZZ-NOT-A-TREE\",\"", StringComparison.Ordinal));
            T.Refuses("SaveNotCanonical", () => SaveV3Codec.Decode(ResealV3(json.Replace(block, forged, StringComparison.Ordinal))));
            string unknownTree = Rehash(block.Replace("\"birchTreeIds\":[\"", "\"birchTreeIds\":[\"MA-A-0000\",\"", StringComparison.Ordinal));
            T.Refuses("SaveInconsistent", () => SaveV3Codec.Decode(ResealV3(json.Replace(block, unknownTree, StringComparison.Ordinal))));
            // A resealed edit to a stored list position must also fail: indices are strictly increasing and inside the list.
            var (firstIndex, lastIndex) = (block.IndexOf("\"index\":0", StringComparison.Ordinal), block.LastIndexOf("\"index\":0", StringComparison.Ordinal));
            T.True(firstIndex > 0 && lastIndex > firstIndex, "the block stores at least two placed list items with an index");
            string badIndex = Rehash(block[..lastIndex] + "\"index\":99" + block[(lastIndex + "\"index\":0".Length)..]);
            T.Refuses("SaveInconsistent", () => SaveV3Codec.Decode(ResealV3(json.Replace(block, badIndex, StringComparison.Ordinal))));
            T.Refuses("SaveChecksumMismatch", () => SaveV3Codec.Decode(Encoding.UTF8.GetBytes(json.Replace("\"tamper\"", "\"tampeX\"",
                StringComparison.Ordinal))));

        });

        T.Add("BA2-S5 v3 approved native-only plan: Approve -> Save before Execute -> Load gives one Pending draft that needs a fresh approval", () =>
        {
            var (_, c) = ForestMakerGenerator.CreateSession(ForestMakerPresets.WetValleyBirchAlder064);
            var (x, z) = PlantingPoint(c, "MA-E", 0);
            var v = c.AddPlant(FenceOf(c.ReadView()), "MA-E", Alder, x, z).View;
            var order = (MultiAreaPlantOrder)Root(c).Phase2!.PendingOrders.Single();
            v = c.Approve(FenceOf(v)).View;
            var oldPlan = v.Approved!;

            var (schema, bytes) = c.CaptureSaveBytes(FenceOf(v), "approved native", 1);
            T.Eq(3, schema, "saved as schema v3");
            var decoded = SaveV3Codec.Decode(bytes);
            T.True(decoded.Envelope.State.Approved is null && decoded.Envelope.State.Phase2!.ApprovedOrders.Count == 0 &&
                   decoded.Envelope.State.Phase2.PendingOrders.Count == 0, "inner v2 payload has no approval marker and no orders");

            var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
            T.True(result.RefusalCode is null, "RestoreFromV3 succeeded");
            var after = Root(restored);
            T.True(after.Approved is null && result.View.Approved is null, "the approval is not restored (load policy A)");
            T.True(after.Phase2!.ApprovedOrders.Count == 0 && after.Phase2.PendingOrders.SequenceEqual(new MultiAreaPlantingOrder[] { order }),
                "the native Plant is back as a Pending draft (same order ID, area, species and point)");
            T.Eq(1, result.DraftOrderCount, "one formerly approved order restored as a draft");
            T.Refuses("WorkPlanNotApproved", () => restored.Execute(FenceOf(result.View), oldPlan.PlanId, oldPlan.ExecutionKey));
            var reapproved = restored.Approve(FenceOf(restored.ReadView())).View.Approved!;
            T.True(reapproved.PlanId != oldPlan.PlanId, "a fresh approval mints a new plan");
        });

        T.Add("BA2-S6 v3 native state opened by planting: a pending native order saves, and the restored woodland keeps the same next year", () =>
        {
            var (_, c) = ForestMakerGenerator.CreateSession(ForestMakerPresets.PureSitka064);
            T.True(Root(c).BirchAlder is null, "the plain stand starts with no native state");
            var (x, z) = PlantingPoint(c, "MA-B", 0);
            var v = c.AddPlant(FenceOf(c.ReadView()), "MA-B", Birch, x, z).View;
            T.True(Root(c).BirchAlder is not null, "the Plant order opened the native state");

            // The exact failure mode the first candidate had: save while the native order is still Pending, before Execute.
            var (pendingSchema, pendingBytes) = c.CaptureSaveBytes(FenceOf(v), "native pending", 1);
            T.Eq(3, pendingSchema, "a freshly opened native state saves as v3 without a SaveInconsistent refusal");
            var pendingDecoded = SaveV3Codec.Decode(pendingBytes);
            T.True(pendingDecoded.Envelope.Blocks.ContainsKey(SaveV3Format.BirchAlderBlockKey), "the birchAlder block is present while Pending");
            var (pendingRestored, _, pendingResult) = MultiAreaContinuation.RestoreFromV3(pendingDecoded);
            T.True(pendingResult.RefusalCode is null && Root(pendingRestored).Phase2!.PendingOrders.Any(
                    o => o is MultiAreaPlantOrder { SpeciesId: Birch }),
                "the pending native order survives the round trip as a Pending draft");

            v = c.Approve(FenceOf(v)).View;
            var exec = c.Execute(FenceOf(v), v.Approved!.PlanId, v.Approved.ExecutionKey);
            T.True(exec.RefusalCode is null, "the native plan executed: " + exec.RefusalCode);
            Advance(c);
            var before = Root(c);
            var juvenile = before.Phase2!.Juveniles.Single(j => j.SpeciesId == Birch);
            T.Eq(1, juvenile.LastAssessmentYear, "the native year step assessed the planted sapling");

            var (schema, bytes) = c.CaptureSaveBytes(FenceOf(c.ReadView()), "native on plain", 2);
            T.Eq(3, schema, "saved as schema v3");
            var decoded = SaveV3Codec.Decode(bytes);
            T.True(decoded.Envelope.State.Phase2!.Juveniles.All(j => j.SpeciesId != Birch), "the inner v2 payload stays native-free");

            var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
            T.True(result.RefusalCode is null, "RestoreFromV3 succeeded");
            var after = Root(restored);
            T.True(restored.ReadSiteMoisture().IsNeutral && after.Phase2!.Juveniles.Any(j => j.SpeciesId == Birch),
                "the neutral site and the planted native sapling survive the round trip");
            Advance(c);
            Advance(restored);
            T.True(Root(c).Phase2!.Juveniles.SequenceEqual(Root(restored).Phase2!.Juveniles), "the next native year is identical after load");
        });
        T.Add("BA2-S7 mixed v3 slot restores interleaved state, economy and the exact following year", () =>
        {
            var (_, c) = ForestMakerGenerator.CreateSession(ForestMakerPresets.WetValleyBirchAlder064,
                MultiAreaModelSelection.Phase2WithEconomy);
            QueueMixedPlants(c, "MA-E", withShelters: true);
            var approved = c.Approve(FenceOf(c.ReadView())).View;
            T.True(c.Execute(FenceOf(approved), approved.Approved!.PlanId, approved.Approved.ExecutionKey).RefusalCode is null, "mixed work executed");
            Advance(c);
            QueueMixedPlants(c, "MA-B", withShelters: true);
            var before = Root(c);
            var (schema, bytes) = c.CaptureSaveBytes(FenceOf(c.ReadView()), "mixed families", 1);
            T.Eq(3, schema, "mixed woodland saves as v3");
            string slotDir = newSlotDir();
            var commit = new SaveV3Slots(new Phase1SaveSlots(slotDir)).Save("mixed-v3", bytes, replaceExisting: false);
            T.Eq(Phase1SlotCommitStatus.DurablyCommitted, commit.Status, "mixed slot committed");
            var loaded = new SaveV3Slots(new Phase1SaveSlots(slotDir)).Load("mixed-v3", v2Expectation: null).V3!;
            var blocks = loaded.Envelope.Blocks;
            T.Eq(1, blocks[SaveV3Format.SiteMoistureBlockKey].BlockVersion, "one woodland site block");
            foreach (string key in new[] { SaveV3Format.ScotsPineBlockKey, SaveV3Format.BirchAlderBlockKey })
            {
                T.Eq(2, blocks[key].BlockVersion, "species block version for " + key);
                T.True(!blocks[key].CanonicalDataJson.Contains("\"site\"", StringComparison.Ordinal), "species block carries no site");
            }
            var (fresh, _, _) = MultiAreaContinuation.RestoreFromV3(loaded);
            var after = Root(fresh);
            T.Eq(before.SiteMoisture, after.SiteMoisture, "shared site survived the named slot");
            T.True(before.Phase2!.PendingOrders.SequenceEqual(after.Phase2!.PendingOrders), "interleaved pending order positions");
            T.True(before.Phase2.Juveniles.SequenceEqual(after.Phase2.Juveniles), "interleaved juvenile positions");
            T.True(before.Phase2.Shelters.SequenceEqual(after.Phase2.Shelters), "interleaved shelter positions");
            T.True(before.Phase2.WorkLog.SequenceEqual(after.Phase2.WorkLog), "interleaved work-log positions");
            T.True(FixedHeaderBytes(fresh, loaded.Envelope.Header).SequenceEqual(bytes), "complete mixed save is byte-identical at the original header");
            Advance(c);
            Advance(fresh);
            var header = c.CaptureSave(FenceOf(c.ReadView()), "mixed next", 2).Header;
            T.True(FixedHeaderBytes(fresh, header).SequenceEqual(FixedHeaderBytes(c, header)),
                "the year after load is identical across the complete v3 save (all state, accounts and economy)");
        });

        T.Add("BA2-S8 mixed approval restores all planting drafts in their original order", () =>
        {
            var (_, c) = ForestMakerGenerator.CreateSession(ForestMakerPresets.ScotsPineTwoZone064);
            QueueMixedPlants(c, "MA-E", withShelters: true);
            c.Approve(FenceOf(c.ReadView()));
            var approved = Root(c).Phase2!.ApprovedOrders;
            var (_, bytes) = c.CaptureSaveBytes(FenceOf(c.ReadView()), "mixed approval", 1);
            var (fresh, _, result) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(bytes));
            T.Eq(approved.Count, result.DraftOrderCount, "each saved order returns as a draft");
            var root = Root(fresh);
            T.True(root.Approved is null && root.Phase2!.ApprovedOrders.Count == 0 &&
                root.Phase2.PendingOrders.SequenceEqual(approved), "the complete ordered plant and shelter list is pending");
        });

        T.Add("BA2-S9 v3 reads the original pine/site-only layout and reproduces the old save bytes", () =>
        {
            var (_, pine) = ForestMakerGenerator.CreateSession(ForestMakerPresets.ScotsPineTwoZone064, MultiAreaModelSelection.Phase2WithEconomy);
            var site = SiteMoistureSetting.Whole(SiteMoistureClass.FreshMoistMineral);
            var (_, siteOnly) = ForestMakerGenerator.CreateSession(ForestMakerPresets.PureSitka064, siteMoisture: site);
            var newSite = SaveV3Codec.Decode(siteOnly.CaptureSaveBytes(FenceOf(siteOnly.ReadView()), "shared site only", 1).Bytes);
            T.True(newSite.Envelope.Blocks.ContainsKey(SaveV3Format.SiteMoistureBlockKey) &&
                !newSite.Envelope.Blocks.ContainsKey(SaveV3Format.ScotsPineBlockKey), "new site-only saves carry one woodland block");
            // Generate version 1 data under the fixed header used to record the original writer's digests at 72c5ef3d.
            var fixtures = new[]
            {
                (Session: pine, Name: "pine-legacy", Pin: "4fc9a895d9f118ecd0dd343ee5a6c52604f0db1279a8e6278f0e95e9805af3a3"),
                (Session: siteOnly, Name: "site-legacy", Pin: "888af6cb121d64a6a779fcd561903d18a325d679907e5df9f628244b986c05ee"),
            };
            foreach (var (session, name, pin) in fixtures)
            {
                if (ReferenceEquals(session, siteOnly))
                    RootField.SetValue(session, Root(session) with { ScotsPine = MultiAreaScotsPineState.Create() });
                Advance(session);
                RootField.SetValue(session, Root(session) with { WriteLegacyPineBlock = true });
                var header = session.CaptureSave(FenceOf(session.ReadView()), name, 1).Header with { SavedUtc = "2026-11-29T00:00:00Z" };
                byte[] legacy = FixedHeaderBytes(session, header);
                T.Eq(pin, Convert.ToHexString(SHA256.HashData(legacy)).ToLowerInvariant(), "matches bytes from the pre-change writer");
                var decoded = SaveV3Codec.Decode(legacy);
                T.True(!decoded.Envelope.Blocks.ContainsKey(SaveV3Format.SiteMoistureBlockKey) &&
                    decoded.Envelope.Blocks[SaveV3Format.ScotsPineBlockKey].BlockVersion == 1, "the original placement is inside scotsPine");
                var (fresh, _, _) = MultiAreaContinuation.RestoreFromV3(decoded);
                T.Eq(session.ReadSiteMoisture().Setting, fresh.ReadSiteMoisture().Setting, "legacy site restores to the woodland");
                T.True(FixedHeaderBytes(fresh, header).SequenceEqual(legacy), "legacy re-save is byte-identical at the original header");
                Advance(session);
                Advance(fresh);
                header = session.CaptureSave(FenceOf(session.ReadView()), "legacy next", 2).Header;
                T.True(FixedHeaderBytes(fresh, header).SequenceEqual(FixedHeaderBytes(session, header)), "legacy next-year continuation agrees");
            }
        });

        T.Add("BA2-S9b v3 plain legacy save stays byte-identical", () =>
        {
            var (_, plain) = ForestMakerGenerator.CreateSession(ForestMakerPresets.PureSitka064);
            var header = plain.CaptureSave(FenceOf(plain.ReadView()), "plain-legacy", 1).Header with { SavedUtc = "2026-11-29T00:00:00Z" };
            byte[] bytes = FixedHeaderBytes(plain, header);
            T.Eq("fc5d660b2f07117b1035b6652db37e1821c1776bb57472422c3113e5366e93cf",
                Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant(), "matches bytes from the pre-change writer");
            var (fresh, _, _) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(bytes));
            T.Bytes(bytes, FixedHeaderBytes(fresh, header), "plain legacy re-save is byte-identical at the original header");
        });

        T.Add("BA2-S10 shared site refuses a missing, duplicated, malformed or inconsistent placement", () =>
        {
            var (_, c) = ForestMakerGenerator.CreateSession(ForestMakerPresets.WetValleyBirchAlder064);
            QueueMixedPlants(c, "MA-E", withShelters: false);
            var (_, bytes) = c.CaptureSaveBytes(FenceOf(c.ReadView()), "shared site", 1);
            string json = Encoding.UTF8.GetString(bytes);
            var blocks = SaveV3Codec.Decode(bytes).Envelope.Blocks;
            string site = blocks[SaveV3Format.SiteMoistureBlockKey].CanonicalDataJson;
            byte[] ReplaceSite(string edited) => ResealV3(json.Replace(site, edited, StringComparison.Ordinal));
            T.Refuses("SaveRequiredBlockMissing", () => SaveV3Codec.Decode(ResealV3(RemoveBlock(json, SaveV3Format.SiteMoistureBlockKey))));
            T.Refuses("SaveBlockVersionUnsupported", () => SaveV3Codec.Decode(ResealV3(json.Replace(
                "\"siteMoisture\":{\"blockVersion\":1", "\"siteMoisture\":{\"blockVersion\":2", StringComparison.Ordinal))));
            T.Refuses("UnknownKey", () => SaveV3Codec.Decode(ReplaceSite(site.Replace("{", "{\"extra\":1,", StringComparison.Ordinal))));
            T.Refuses("MissingKey", () => SaveV3Codec.Decode(ReplaceSite(site.Replace(",\"wholeClass\":\"NeutralLegacy\"", "", StringComparison.Ordinal))));
            T.Refuses("SiteMoistureInvalid", () => SaveV3Codec.Decode(ReplaceSite(site.Replace("NeutralLegacy", "Swamp", StringComparison.Ordinal))));
            T.Refuses("SaveNotCanonical", () => SaveV3Codec.Decode(ReplaceSite(site.Replace(":{", ": {", StringComparison.Ordinal))));
            string validWrongSite = site.Replace("WetValleyAndSlope", "DryRidgeMoistSlope", StringComparison.Ordinal);
            T.Refuses("SaveSiteMoistureHashMismatch", () => SaveV3Codec.Decode(ReplaceSite(validWrongSite)));
            T.Refuses("SaveInconsistent", () => SaveV3Codec.Decode(ReplaceSite(Rehash(validWrongSite))));
            string pine = blocks[SaveV3Format.ScotsPineBlockKey].CanonicalDataJson;
            string legacyPine = Rehash("{\"site\":{\"mode\":\"Whole\",\"wholeClass\":\"NeutralLegacy\"}," + pine[1..]);
            string duplicateSite = json.Replace(
                "\"scotsPine\":{\"blockVersion\":2,\"data\":" + pine,
                "\"scotsPine\":{\"blockVersion\":1,\"data\":" + legacyPine, StringComparison.Ordinal);
            T.RefusesRule("only saved site", () => SaveV3Codec.Decode(ResealV3(duplicateSite)));
        });

        T.Add("BA2-S11 v3 rejects all three re-signed legacy Scots pine site swaps at load", () =>
        {
            var (_, pine) = ForestMakerGenerator.CreateSession(ForestMakerPresets.ScotsPineTwoZone064);
            RootField.SetValue(pine, Root(pine) with { WriteLegacyPineBlock = true });
            var (_, bytes) = pine.CaptureSaveBytes(FenceOf(pine.ReadView()), "legacy pine site", 1);
            var block = SaveV3Codec.Decode(bytes).Envelope.Blocks[SaveV3Format.ScotsPineBlockKey];
            T.Eq(1, block.BlockVersion, "fixture uses the original pine-only layout");
            const string genuine = "\"site\":{\"mode\":\"DryRidgeMoistSlope\",\"wholeClass\":\"NeutralLegacy\"}";
            string[] swaps =
            {
                "\"site\":{\"mode\":\"Whole\",\"wholeClass\":\"FreshMoistMineral\"}",
                "\"site\":{\"mode\":\"WetValleyAndSlope\",\"wholeClass\":\"NeutralLegacy\"}",
                "\"site\":{\"mode\":\"Whole\",\"wholeClass\":\"NeutralLegacy\"}",
            };
            string json = Encoding.UTF8.GetString(bytes);
            foreach (string site in swaps)
            {
                string forged = block.CanonicalDataJson.Replace(genuine, site, StringComparison.Ordinal);
                T.True(forged != block.CanonicalDataJson, "the test replaced the original site");
                byte[] resealed = ResealV3(json.Replace(block.CanonicalDataJson, Rehash(forged), StringComparison.Ordinal));
                T.RefusesRule("woodland site disagrees with the Forest Maker recipe", () => SaveV3Codec.Decode(resealed));
            }
        });

        T.Add("BA2-S12 v3 rejects a shared site next to a pine-only legacy block", () =>
        {
            var (_, pine) = ForestMakerGenerator.CreateSession(ForestMakerPresets.ScotsPineTwoZone064);
            var (_, bytes) = pine.CaptureSaveBytes(FenceOf(pine.ReadView()), "pine site duplicate", 1);
            var blocks = SaveV3Codec.Decode(bytes).Envelope.Blocks;
            T.True(!blocks.ContainsKey(SaveV3Format.BirchAlderBlockKey) && blocks.ContainsKey(SaveV3Format.SiteMoistureBlockKey),
                "only pine and a shared site are present");
            string duplicate = InsertLegacySite(Encoding.UTF8.GetString(bytes), SaveV3Format.ScotsPineBlockKey,
                blocks[SaveV3Format.ScotsPineBlockKey].CanonicalDataJson, "DryRidgeMoistSlope");
            T.RefusesRule("only saved site", () => SaveV3Codec.Decode(ResealV3(duplicate)));
        });

        T.Add("BA2-S13 planting natives in a loaded legacy pine woodland upgrades the save layout and round-trips", () =>
        {
            var (_, pine) = ForestMakerGenerator.CreateSession(ForestMakerPresets.ScotsPineTwoZone064);
            var (px, pz) = PlantingPoint(pine, "MA-B", 0);
            var queued = pine.AddPlant(FenceOf(pine.ReadView()), "MA-B", Pine, px, pz).View;
            pine.Approve(FenceOf(queued));
            var approvedPine = Root(pine).Phase2!.ApprovedOrders.Single();
            RootField.SetValue(pine, Root(pine) with { WriteLegacyPineBlock = true });
            var (_, bytes) = pine.CaptureSaveBytes(FenceOf(pine.ReadView()), "legacy pine approval", 1);
            var legacy = SaveV3Codec.Decode(bytes);
            T.Eq(1, legacy.Envelope.Blocks[SaveV3Format.ScotsPineBlockKey].BlockVersion, "original pine placement");
            var (mixed, _, loadResult) = MultiAreaContinuation.RestoreFromV3(legacy);
            T.Eq(1, loadResult.DraftOrderCount, "the legacy approval comes back as a draft");
            T.True(Root(mixed).Phase2!.PendingOrders.SequenceEqual(new[] { approvedPine }), "the original pine order is preserved");
            foreach (var (area, species) in new[] { ("MA-C", Birch), ("MA-D", Alder) })
            {
                var (x, z) = PlantingPoint(mixed, area, 0);
                mixed.AddPlant(FenceOf(mixed.ReadView()), area, species, x, z);
            }
            var approved = mixed.Approve(FenceOf(mixed.ReadView())).View;
            var executed = mixed.Execute(FenceOf(approved), approved.Approved!.PlanId, approved.Approved.ExecutionKey);
            T.True(executed.RefusalCode is null, "pine and both native plantings executed");
            Advance(mixed);

            var (_, upgraded) = mixed.CaptureSaveBytes(FenceOf(mixed.ReadView()), "legacy pine with natives", 2);
            var decoded = SaveV3Codec.Decode(upgraded);
            var blocks = decoded.Envelope.Blocks;
            T.Eq(1, blocks[SaveV3Format.SiteMoistureBlockKey].BlockVersion, "site moved to the woodland block");
            T.Eq(2, blocks[SaveV3Format.ScotsPineBlockKey].BlockVersion, "pine no longer embeds the site");
            T.Eq(2, blocks[SaveV3Format.BirchAlderBlockKey].BlockVersion, "natives use the shared site");
            var (restored, _, _) = MultiAreaContinuation.RestoreFromV3(decoded);
            T.Eq(SiteMoistureSetting.DryRidgeMoistSlope, Root(restored).SiteMoisture, "the original site survived");
            T.True(Root(restored).Phase2!.Juveniles.Select(j => j.SpeciesId).SequenceEqual(new[] { Pine, Birch, Alder }),
                "all three plantings survived in order");
            T.Bytes(upgraded, FixedHeaderBytes(restored, decoded.Envelope.Header), "the complete upgraded state survived the reload");
        });

        T.Add("BA2-S14 native-only v1 fixture restores the same state and re-saves with one woodland site", () =>
        {
            var (_, session) = ForestMakerGenerator.CreateSession(ForestMakerPresets.WetValleyBirchAlder064);
            var header = session.CaptureSave(FenceOf(session.ReadView()), "native-legacy", 1).Header with { SavedUtc = "2026-11-29T00:00:00Z" };
            byte[] shared = FixedHeaderBytes(session, header);
            string json = Encoding.UTF8.GetString(shared);
            string native = SaveV3Codec.Decode(shared).Envelope.Blocks[SaveV3Format.BirchAlderBlockKey].CanonicalDataJson;
            // Rebuild the original wire placement and verify every byte against the fixture emitted at 72c5ef3d.
            byte[] legacy = ResealV3(RemoveBlock(InsertLegacySite(json, SaveV3Format.BirchAlderBlockKey, native, "WetValleyAndSlope"),
                SaveV3Format.SiteMoistureBlockKey));
            T.Eq("29acd1583b09963efac11507754706f1609ec820fb61630d0d3f31183d45aef8",
                Convert.ToHexString(SHA256.HashData(legacy)).ToLowerInvariant(), "matches bytes from the pre-change native writer");
            var (restored, _, _) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(legacy));
            T.Eq(SiteMoistureSetting.WetValleyAndSlope, Root(restored).SiteMoisture, "the native v1 site is restored");
            Deep.Equal(Root(session).Phase2!.TreeSpecies, Root(restored).Phase2!.TreeSpecies, "the native tree roster is restored");
            var before = Root(session).BirchAlder!;
            var after = Root(restored).BirchAlder!;
            T.Eq(before.NextRecruitNumber, after.NextRecruitNumber, "native recruit counter");
            T.True(before.Recruits.SequenceEqual(after.Recruits) && before.Accounts.SequenceEqual(after.Accounts),
                "native recruits and annual accounts");
            byte[] reSaved = FixedHeaderBytes(restored, header);
            var blocks = SaveV3Codec.Decode(reSaved).Envelope.Blocks;
            T.Eq(1, blocks[SaveV3Format.SiteMoistureBlockKey].BlockVersion, "the explicit re-save writes a woodland site");
            T.Eq(2, blocks[SaveV3Format.BirchAlderBlockKey].BlockVersion, "native state uses the site-free block");
            T.Bytes(shared, reSaved, "all saved state matches the original woodland in the new layout");
        });

        T.Add("BA2-S15 v3 rejects two legacy species sites without a shared site", () =>
        {
            var (_, session) = ForestMakerGenerator.CreateSession(ForestMakerPresets.WetValleyBirchAlder064);
            var (x, z) = PlantingPoint(session, "MA-E", 0);
            session.AddPlant(FenceOf(session.ReadView()), "MA-E", Pine, x, z);
            var (_, bytes) = session.CaptureSaveBytes(FenceOf(session.ReadView()), "two legacy sites", 1);
            var blocks = SaveV3Codec.Decode(bytes).Envelope.Blocks;
            string json = RemoveBlock(Encoding.UTF8.GetString(bytes), SaveV3Format.SiteMoistureBlockKey);
            // Use the recipe's own site in both blocks so each site would be consistent on its own.
            foreach (string key in new[] { SaveV3Format.ScotsPineBlockKey, SaveV3Format.BirchAlderBlockKey })
                json = InsertLegacySite(json, key, blocks[key].CanonicalDataJson, "WetValleyAndSlope");
            T.RefusesRule("only saved site", () => SaveV3Codec.Decode(ResealV3(json)));
        });
    }

    private static string InsertLegacySite(string json, string key, string data, string mode)
    {
        string legacy = Rehash("{\"site\":{\"mode\":\"" + mode + "\",\"wholeClass\":\"NeutralLegacy\"}," + data[1..]);
        return json.Replace("\"" + key + "\":{\"blockVersion\":2,\"data\":" + data,
            "\"" + key + "\":{\"blockVersion\":1,\"data\":" + legacy, StringComparison.Ordinal);
    }

    private static byte[] FixedHeaderBytes(MultiAreaContinuation session, Phase1SaveHeader header)
    {
        var capture = session.CaptureSave(FenceOf(session.ReadView()), header.Label, header.SaveGeneration);
        return SaveV3Codec.Encode(new Phase1SaveEnvelope(header, capture.State), Root(session));
    }

    private static void QueueMixedPlants(MultiAreaContinuation session, string area, bool withShelters)
    {
        string[] species = { Pine, Birch, Phase2Species.OakId, Alder, Pine };
        for (int i = 0; i < species.Length; i++)
        {
            var (x, z) = PlantingPoint(session, area, i);
            var view = session.AddPlant(FenceOf(session.ReadView()), area, species[i], x, z).View;
            if (withShelters) session.AddShelter(FenceOf(view), area, x, z);
        }
    }

    /// <summary>
    /// The wet-valley preset with Economy: plant one birch (sheltered with a spot clear) and one alder, fell an alder as deadwood,
    /// advance three years, then leave a pending alder order. Returns the session and the felled alder's ID.
    /// </summary>
    private static (MultiAreaContinuation Session, string FelledAlder) BuildNativeWoodland()
    {
        var (_, c) = ForestMakerGenerator.CreateSession(ForestMakerPresets.WetValleyBirchAlder064, MultiAreaModelSelection.Phase2WithEconomy);
        var root = Root(c);
        var felled = root.Areas[0].State.Trees.First(t => t.IsLiving && root.Phase2!.SpeciesIdOf(t.TreeId) == Alder);
        var (x1, z1) = PlantingPoint(c, "MA-E", 0);
        var (x2, z2) = PlantingPoint(c, "MA-E", 1);
        var v = c.AddPlant(FenceOf(c.ReadView()), "MA-E", Birch, x1, z1).View;
        v = c.AddShelter(FenceOf(v), "MA-E", x1, z1).View;
        v = c.AddSpotClear(FenceOf(v), "MA-E", x1, z1).View;
        v = c.AddPlant(FenceOf(v), "MA-E", Alder, x2, z2).View;
        v = c.AddPending(FenceOf(v), "MA-A", felled.TreeId, "native deadwood").View;
        v = c.SetFellingDisposition(FenceOf(v), "MA-A", felled.TreeId, FellingDisposition.LeaveAsDeadwood).View;
        v = c.Approve(FenceOf(v)).View;
        var exec = c.Execute(FenceOf(v), v.Approved!.PlanId, v.Approved.ExecutionKey);
        T.True(exec.RefusalCode is null, "native plan executed: " + exec.RefusalCode);
        for (int y = 0; y < 3; y++) Advance(c);
        var (x3, z3) = PlantingPoint(c, "MA-D", 0);
        c.AddPlant(FenceOf(c.ReadView()), "MA-D", Alder, x3, z3);
        return (c, felled.TreeId);
    }

    // The n-th open point (0.25 m scan) at least 1.2 m from every living adult and every other planting.
    private static (float X, float Z) PlantingPoint(MultiAreaContinuation c, string areaId, int nth)
    {
        var v = c.ReadView();
        var area = v.Areas.Single(a => a.AreaId == areaId);
        var adults = v.Areas.SelectMany(a => a.Trees).Where(t => t.IsLiving).ToArray();
        var locate = Phase2Annual.Locator(Root(c).Stage5!);
        double minX = area.Polygon.Min(p => p.XM), maxX = area.Polygon.Max(p => p.XM);
        double minZ = area.Polygon.Min(p => p.ZM), maxZ = area.Polygon.Max(p => p.ZM);
        int found = 0;
        var taken = new List<(float, float)>();
        for (double z = Math.Ceiling(minZ) + 0.125; z < maxZ; z += 0.25)
            for (double x = Math.Ceiling(minX) + 0.125; x < maxX; x += 0.25)
            {
                float fx = (float)x, fz = (float)z;
                if (!Stage5Promotion.StrictlyInside(area.Polygon, fx, fz) || locate(fx, fz) is null) continue;
                if (adults.Any(t => (t.XM - fx) * (t.XM - fx) + (t.ZM - fz) * (t.ZM - fz) < 1.44f)) continue;
                if (taken.Any(p => (p.Item1 - fx) * (p.Item1 - fx) + (p.Item2 - fz) * (p.Item2 - fz) < 4f)) continue;
                if (found++ == nth) return (fx, fz);
                taken.Add((fx, fz));
            }
        throw new Exception("no planting point in " + areaId);
    }

    private static string RemoveBlock(string json, string key)
    {
        // The block may be the first member of "blocks" (no leading comma), so match the key itself and drop the comma either side.
        int keyStart = json.IndexOf("\"" + key + "\":{", StringComparison.Ordinal);
        if (keyStart < 0) throw new Exception("block not found: " + key);
        bool hasLeadingComma = keyStart > 0 && json[keyStart - 1] == ',';
        int start = hasLeadingComma ? keyStart - 1 : keyStart;
        int depth = 0, i = json.IndexOf('{', keyStart);
        for (; i < json.Length; i++)
        {
            if (json[i] == '{') depth++;
            else if (json[i] == '}' && --depth == 0) break;
        }
        int end = i + 1;
        if (!hasLeadingComma && end < json.Length && json[end] == ',') end++;
        return json[..start] + json[end..];
    }

    // Re-signs an edited v3 envelope: sha256 over every byte before the checksum object.
    private static byte[] ResealV3(string json)
    {
        const string c = ",\"checksum\":{";
        int ci = json.LastIndexOf(c, StringComparison.Ordinal);
        string sum = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(json[..ci]))).ToLowerInvariant();
        const string v = "\"value\":\"";
        int vi = json.IndexOf(v, ci, StringComparison.Ordinal) + v.Length;
        return Encoding.UTF8.GetBytes(json[..vi] + sum + json[(vi + 64)..]);
    }

    // Recomputes the inner contentHash of an edited block body.
    private static string Rehash(string block)
    {
        int hi = block.LastIndexOf(",\"contentHash\":\"", StringComparison.Ordinal);
        string body = block[..hi] + "}";
        string hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(body))).ToLowerInvariant();
        return block[..hi] + ",\"contentHash\":\"" + hash + "\"}";
    }
}
