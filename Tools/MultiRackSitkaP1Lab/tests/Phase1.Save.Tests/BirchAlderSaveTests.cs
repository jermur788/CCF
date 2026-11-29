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
            T.Eq(before.BirchAlder!.Site, after.BirchAlder!.Site, "wet-valley site restored");
            T.True(after.BirchAlder.Recruits.SequenceEqual(before.BirchAlder.Recruits), "natural recruits identical");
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
            var (schema, bytes) = session.CaptureSaveBytes(FenceOf(v), "v2 mixed", 1);
            T.Eq(2, schema, "built-in stand saves as Version 2");
            var decoded = Phase1SaveCodec.Decode(bytes, session.SaveExpectation());
            var fresh = new MultiAreaContinuation(mixedExp, MultiAreaModelSelection.Phase2, null, null, mixedP2);
            var load = fresh.Restore(FenceOf(fresh.ReadView()), decoded);
            T.True(load.RefusalCode is null && Root(fresh).BirchAlder is null, "v2 load: no native broadleaf state");
            T.True(fresh.ReadBirchAlderView().Site.IsNeutral &&
                   fresh.ReadBirchAlderView().Site.WholeStandLabel.StartsWith("Neutral", StringComparison.Ordinal),
                "v2 load defaults to NeutralLegacy");
        });

        T.Add("BA2-S4 refuse: tampered birchAlder block (bad version, unknown/missing member, bad hash length, hash mismatch, bad class, bad index)", () =>
        {
            var (session, _) = BuildNativeWoodland();
            var v = session.ReadView();
            var (_, bytes) = session.CaptureSaveBytes(FenceOf(v), "tamper", 1);
            string json = Encoding.UTF8.GetString(bytes);
            string block = SaveV3Codec.Decode(bytes).Envelope.Blocks[SaveV3Format.BirchAlderBlockKey].CanonicalDataJson;

            T.Refuses("SaveBlockVersionUnsupported", () => SaveV3Codec.Decode(ResealV3(json.Replace(
                "\"birchAlder\":{\"blockVersion\":1", "\"birchAlder\":{\"blockVersion\":2", StringComparison.Ordinal))));
            T.Refuses("UnknownKey", () => SaveV3Codec.Decode(ResealV3(json.Replace(block, block.Replace("{\"site\":", "{\"extra\":1,\"site\":",
                StringComparison.Ordinal), StringComparison.Ordinal))));
            T.Refuses("MissingKey", () => SaveV3Codec.Decode(ResealV3(json.Replace(block, block.Replace(",\"nextRecruitNumber\":",
                ",\"nextRecruitNumberX\":", StringComparison.Ordinal), StringComparison.Ordinal))));
            string hash = block[^66..^2];
            T.Refuses("SaveBirchAlderHashInvalid", () => SaveV3Codec.Decode(ResealV3(json.Replace(block,
                block.Replace(hash, hash[..63], StringComparison.Ordinal), StringComparison.Ordinal))));
            T.Refuses("SaveBirchAlderHashMismatch", () => SaveV3Codec.Decode(ResealV3(json.Replace(block,
                block.Replace("\"wholeClass\":\"NeutralLegacy\"", "\"wholeClass\":\"DryFreeDraining\"", StringComparison.Ordinal)
                    .Replace("\"mode\":\"WetValleyAndSlope\"", "\"mode\":\"Whole\"", StringComparison.Ordinal), StringComparison.Ordinal))));
            T.Refuses("SiteMoistureInvalid", () => SaveV3Codec.Decode(ResealV3(json.Replace(block,
                block.Replace("\"wholeClass\":\"NeutralLegacy\"", "\"wholeClass\":\"Swamp\"", StringComparison.Ordinal), StringComparison.Ordinal))));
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

            // One site state per woodland is enforced on load too: a birchAlder block applied over a root that already owns the
            // site with Scots pine is refused, and the symmetric direction is refused by the pine codec.
            var (_, pineSession) = ForestMakerGenerator.CreateSession(ForestMakerPresets.ScotsPineTwoZone064);
            T.Refuses("SaveInconsistent", () => new BirchAlderFeatureBlockCodec().Decode(block, 1, Root(pineSession)));
            var pineBytes = pineSession.CaptureSaveBytes(FenceOf(pineSession.ReadView()), "pine", 1).Bytes;
            string pineBlock = SaveV3Codec.Decode(pineBytes).Envelope.Blocks[SaveV3Format.ScotsPineBlockKey].CanonicalDataJson;
            T.Refuses("SaveInconsistent", () => new ScotsPineFeatureBlockCodec().Decode(pineBlock, 1, Root(session)));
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
            T.True(after.BirchAlder!.Site.IsNeutral && after.Phase2!.Juveniles.Any(j => j.SpeciesId == Birch),
                "the neutral site and the planted native sapling survive the round trip");
            Advance(c);
            Advance(restored);
            T.True(Root(c).Phase2!.Juveniles.SequenceEqual(Root(restored).Phase2!.Juveniles), "the next native year is identical after load");
        });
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
