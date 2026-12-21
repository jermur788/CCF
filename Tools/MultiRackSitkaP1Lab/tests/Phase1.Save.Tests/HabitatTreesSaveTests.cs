using System.Globalization;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using SitkaP1.Core;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;

namespace SitkaP1.Phase1Save.Tests;

/// <summary>
/// Habitat Tree marks in Save v3 (<c>blocks.habitatTrees</c>): a Save, a fresh slot store and a Load bring the marks back;
/// a woodland with no mark saves byte-identically to before; an older v3 save with no block loads with no mark; a save
/// that marks a Crop Tree, an unknown or dead tree, or a tree in a saved Fell order as Habitat is refused whole; and
/// Save v2 is unchanged (it cannot carry marks).
/// </summary>
internal static class HabitatTreesSaveTests
{
    private const string FixedUtc = "2026-12-19T00:00:00Z";

    private static readonly FieldInfo RootField =
        typeof(MultiAreaContinuation).GetField("root", BindingFlags.Instance | BindingFlags.NonPublic)!;

    private static MultiAreaRoot Root(MultiAreaContinuation c) => (MultiAreaRoot)RootField.GetValue(c)!;

    private static MultiAreaFence FenceOf(MultiAreaContinuation c)
    {
        var v = c.ReadView();
        return new(v.SessionId, v.Source, v.PlanStateRevision);
    }

    /// <summary>The exact Scenario 1 tutorial starter woodland (40 x 40 m, 2 racks, pure Sitka spruce): a Save v3 stand.</summary>
    private static MultiAreaContinuation Starter(bool versionTwo = false)
    {
        var recipe = new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, null, 40, 40, 2, 25,
            1_800, Year0RackClearance.StarterSeed, ForestMakerSpeciesMix.PureSitka, 0, 0);
        return ForestMakerGenerator.CreateSession(versionTwo ? ScenarioOneStand.ForFreshStart(recipe) : recipe).Session;
    }

    private static string[] LivingIds(MultiAreaContinuation c, int areaIndex) =>
        c.ReadView().Areas[areaIndex].Trees.Where(t => t.IsLiving).Select(t => t.TreeId).ToArray();

    // Save v3 bytes with a fixed saved time, so two encodes of the same root can be compared byte for byte.
    private static byte[] FixedBytes(MultiAreaContinuation c, MultiAreaRoot? root = null)
    {
        var capture = c.CaptureSave(FenceOf(c), "habitat v3", 1);
        var header = capture.Header with { SavedUtc = FixedUtc };
        return SaveV3Codec.Encode(new Phase1SaveEnvelope(header, capture.State), root ?? Root(c));
    }

    private static string BlocksJson(IEnumerable<KeyValuePair<string, SaveV3Block>> blocks)
    {
        var sb = new StringBuilder("{");
        bool first = true;
        foreach (var (key, block) in blocks.OrderBy(b => b.Key, StringComparer.Ordinal))
        {
            if (!first) sb.Append(',');
            first = false;
            sb.Append('"').Append(key).Append("\":{\"blockVersion\":")
                .Append(block.BlockVersion.ToString(CultureInfo.InvariantCulture)).Append(",\"data\":").Append(block.CanonicalDataJson).Append('}');
        }
        return sb.Append('}').ToString();
    }

    /// <summary>
    /// Rewrites a valid v3 save with its <c>habitatTrees</c> block set to <paramref name="habitatData"/> (or removed when
    /// null), at <paramref name="blockVersion"/>, and re-signs the checksum, so only the block's own rules can refuse it.
    /// </summary>
    private static byte[] WithHabitatBlock(byte[] valid, string? habitatData, int blockVersion = 1)
    {
        string json = Encoding.UTF8.GetString(valid);
        var blocks = SaveV3Codec.Decode(valid).Envelope.Blocks;
        int checksumAt = json.LastIndexOf(",\"checksum\":{", StringComparison.Ordinal);
        string oldTail = ",\"blocks\":" + BlocksJson(blocks);
        T.True(json[..checksumAt].EndsWith(oldTail, StringComparison.Ordinal), "blocks object located");
        string prefix = json[..(checksumAt - oldTail.Length)];
        var next = blocks.Where(b => b.Key != SaveV3Format.HabitatTreesBlockKey).ToList();
        if (habitatData is not null)
            next.Add(new(SaveV3Format.HabitatTreesBlockKey, new SaveV3Block(blockVersion, habitatData)));
        string body = prefix + ",\"blocks\":" + BlocksJson(next);
        string sum = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(body))).ToLowerInvariant();
        return Encoding.UTF8.GetBytes(body + ",\"checksum\":{\"alg\":\"" + SaveV3Format.ChecksumAlgorithm + "\",\"value\":\"" + sum + "\"}}");
    }

    private static string Data(params (string AreaId, string[] TreeIds)[] areas) =>
        "{\"areas\":[" + string.Join(",", areas.Select(a =>
            "{\"areaId\":" + JsonSerializer.Serialize(a.AreaId) + ",\"treeIds\":[" +
            string.Join(",", a.TreeIds.Select(id => JsonSerializer.Serialize(id))) + "]}")) + "]}";

    /// <summary>A refused load leaves the live session exactly as it was: same root object, same session ID, same marks.</summary>
    private static void RefusedAndLiveUnchanged(MultiAreaContinuation live, string ruleFragment, byte[] bytes)
    {
        var rootBefore = Root(live);
        var viewBefore = live.ReadView();
        T.RefusesRule(ruleFragment, () => SaveV3Codec.Decode(bytes));
        T.True(ReferenceEquals(rootBefore, Root(live)), "live root not replaced");
        var viewAfter = live.ReadView();
        T.Eq(viewBefore.SessionId, viewAfter.SessionId, "live session ID unchanged");
        T.Eq(viewBefore.PlanStateRevision, viewAfter.PlanStateRevision, "live plan-state revision unchanged");
        T.True(viewBefore.Areas.Zip(viewAfter.Areas).All(p => p.First.HabitatTreeIds.SequenceEqual(p.Second.HabitatTreeIds) &&
            p.First.CropTreeIds.SequenceEqual(p.Second.CropTreeIds)), "live Habitat and Crop marks unchanged");
    }

    internal static void Register(Func<string> newSlotDir)
    {
        T.Add("Stand v2: Save v3 preserves the twelve forms and exact sizes at creation and after growth", () =>
        {
            var control = Starter(versionTwo: true);
            control.MarkHabitat(FenceOf(control), "MA-A", "MA-A-0093");
            var expected = control.Definition.StartingForms!;
            T.Eq(12, expected.Count, "genesis forms");
            var live = control;
            for (int year = 0; year <= 3; year++)
            {
                var bytes = FixedBytes(live);
                var decoded = SaveV3Codec.Decode(bytes);
                T.Eq(2, decoded.GenesisRecipe!.Recipe.StartingStandVersion!.Value, "version");
                T.Eq(1, decoded.Envelope.Blocks["genesisRecipe"].BlockVersion, "unchanged block version");
                var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
                T.True(result.RefusalCode is null, "restored");
                T.True(control.ReadView().Areas.SelectMany(a => a.Trees).SequenceEqual(
                    restored.ReadView().Areas.SelectMany(a => a.Trees)), "all tree dimensions match uninterrupted growth");
                var assessment = restored.ReadMarteloscope();
                T.True(assessment.Find("MA-A-0093") is { IsHabitatTree: true, IsHabitatCandidate: true }, "protection");
                foreach (var (id, note) in expected)
                {
                    var row = assessment.Find(id);
                    T.True(row?.DefectNote == note && row.Quality == TimberQualityClass.ClassC, "persistent form " + id);
                }
                live = restored;
                if (year == 3) break;
                live.Advance(FenceOf(live), false);
                control.Advance(FenceOf(control), false);
            }
        });

        T.Add("Stand v2: unsupported recipe in a signed Save v3 refuses without fallback", () =>
        {
            var live = Starter(versionTwo: true);
            var original = Root(live);
            string json = Encoding.UTF8.GetString(FixedBytes(live));
            string body = json[..json.LastIndexOf(",\"checksum\":", StringComparison.Ordinal)];
            foreach (int invalid in new[] { -1, 0, 1, 3 })
            {
                string changed = body.Replace("\"startingStandVersion\":2", "\"startingStandVersion\":" + invalid, StringComparison.Ordinal);
                string digest = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(changed))).ToLowerInvariant();
                byte[] bytes = Encoding.UTF8.GetBytes(changed + ",\"checksum\":{\"alg\":\"" +
                    SaveV3Format.ChecksumAlgorithm + "\",\"value\":\"" + digest + "\"}}");
                T.Refuses("StartingStandUnsupported", () => SaveV3Codec.Decode(bytes));
                T.True(ReferenceEquals(original, Root(live)), "live root unchanged");
            }
        });

        T.Add("HT-1 v3 habitat: Save -> fresh slot store -> RestoreFromV3 brings back every Habitat mark in both racks", () =>
        {
            var session = Starter();
            var view = session.ReadView();
            T.True(view.Areas.Count >= 2, "the starter has two racks");
            string areaA = view.Areas[0].AreaId, areaB = view.Areas[1].AreaId;
            var a = LivingIds(session, 0);
            var b = LivingIds(session, 1);
            // Marked out of order on purpose: the block is written in ordinal order whatever the marking order.
            session.MarkHabitat(FenceOf(session), areaA, a[5]);
            session.MarkHabitat(FenceOf(session), areaA, a[1]);
            session.MarkHabitat(FenceOf(session), areaB, b[3]);
            var marked = Root(session).Records.HabitatTreeIdsByArea;

            var (schema, bytes) = session.CaptureSaveBytes(FenceOf(session), "habitat v3", 1);
            T.Eq(3, schema, "saved as schema v3");
            var decoded = SaveV3Codec.Decode(bytes);
            string expected = Data((areaA, new[] { a[1], a[5] }.Order(StringComparer.Ordinal).ToArray()), (areaB, new[] { b[3] }));
            T.Eq(expected, decoded.Envelope.Blocks[SaveV3Format.HabitatTreesBlockKey].CanonicalDataJson, "canonical habitatTrees block");

            string slotDir = newSlotDir();
            var commit = new SaveV3Slots(new Phase1SaveSlots(slotDir)).Save("habitat-v3", bytes, replaceExisting: false);
            T.Eq(Phase1SlotCommitStatus.DurablyCommitted, commit.Status, "slot committed");
            // A fresh slot store over the same directory stands in for a restarted game.
            var loaded = new SaveV3Slots(new Phase1SaveSlots(slotDir)).Load("habitat-v3", v2Expectation: null);
            var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(loaded.V3!);
            T.True(result.RefusalCode is null, "RestoreFromV3 succeeded");
            var after = Root(restored).Records;
            T.Eq(3, after.HabitatCount, "three marks restored");
            foreach (var (areaId, ids) in marked)
                T.True(after.HabitatOf(areaId).SequenceEqual(ids), "marks of " + areaId + " restored exactly");
            T.True(result.View.Areas.Single(x => x.AreaId == areaA).HabitatTreeIds.ToHashSet().SetEquals(new[] { a[1], a[5] }) &&
                   result.View.Areas.Single(x => x.AreaId == areaB).HabitatTreeIds.SequenceEqual(new[] { b[3] }), "the loaded view shows the marks");
            T.Eq(1, after.GrowthCheckpoints.Count, "the other stand records still start fresh");
            T.Eq(0, after.ThinningBaselines.Count, "no baseline restored");

            // The restored marks behave like live ones: a Habitat Tree still refuses Fell, and re-saving gives the same block.
            T.Refuses("HabitatTreeRetained", () => restored.AddPending(FenceOf(restored), areaA, a[1], "test"));
            var (_, resaved) = restored.CaptureSaveBytes(FenceOf(restored), "habitat v3", 2);
            T.Eq(expected, SaveV3Codec.Decode(resaved).Envelope.Blocks[SaveV3Format.HabitatTreesBlockKey].CanonicalDataJson,
                "re-saved block identical");
        });

        T.Add("HT-2 v3 habitat: no mark means no block and byte-identical save bytes (also after mark then unmark)", () =>
        {
            var session = Starter();
            byte[] plain = FixedBytes(session);
            T.True(!Encoding.UTF8.GetString(plain).Contains("habitatTrees", StringComparison.Ordinal), "no habitatTrees block");
            T.Bytes(FixedBytes(session, Root(session) with { StandRecords = null }), plain, "same bytes as a root with no stand records");
            string areaA = session.ReadView().Areas[0].AreaId;
            string tree = LivingIds(session, 0)[0];
            session.MarkHabitat(FenceOf(session), areaA, tree);
            session.UnmarkHabitat(FenceOf(session), areaA, tree);
            byte[] afterUnmark = FixedBytes(session);
            T.True(!SaveV3Codec.Decode(afterUnmark).Envelope.Blocks.ContainsKey(SaveV3Format.HabitatTreesBlockKey), "no block after unmark");
            T.Bytes(FixedBytes(session, Root(session) with { StandRecords = null }), afterUnmark, "unmarked save equals a no-records save");
        });

        T.Add("HT-3 v3 habitat: a Version 3 save with no habitatTrees block (older save) loads with no Habitat Tree", () =>
        {
            var session = Starter();
            var (_, older) = session.CaptureSaveBytes(FenceOf(session), "older v3", 1);
            T.True(!SaveV3Codec.Decode(older).Envelope.Blocks.ContainsKey(SaveV3Format.HabitatTreesBlockKey), "no block");
            var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(older));
            T.True(result.RefusalCode is null, "older save loads");
            T.Eq(0, Root(restored).Records.HabitatCount, "no Habitat Tree");
            T.True(result.View.Areas.All(a => a.HabitatTreeIds.Count == 0), "the view shows no Habitat Tree");

            // Removing the block from a marked save gives the same older shape, which also loads with no mark.
            string areaA = session.ReadView().Areas[0].AreaId;
            session.MarkHabitat(FenceOf(session), areaA, LivingIds(session, 0)[0]);
            byte[] stripped = WithHabitatBlock(FixedBytes(session), null);
            var (strippedSession, _, strippedResult) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(stripped));
            T.True(strippedResult.RefusalCode is null && Root(strippedSession).Records.HabitatCount == 0, "block removed -> no mark");
        });

        T.Add("HT-4 v3 habitat: a tree marked both Crop Tree and Habitat refuses the whole load; the live session is unchanged", () =>
        {
            var session = Starter();
            string areaA = session.ReadView().Areas[0].AreaId;
            var ids = LivingIds(session, 0);
            session.MarkCrop(FenceOf(session), areaA, ids[2]);
            session.MarkHabitat(FenceOf(session), areaA, ids[4]);
            byte[] valid = FixedBytes(session);
            T.True(SaveV3Codec.Decode(valid).Envelope.Blocks.ContainsKey(SaveV3Format.HabitatTreesBlockKey), "control save decodes");
            byte[] conflict = WithHabitatBlock(valid, Data((areaA, new[] { ids[2] })));
            RefusedAndLiveUnchanged(session, "both a Crop Tree and a Habitat Tree", conflict);
            // A save is never written with that state either.
            var both = Root(session).Records.WithHabitat(areaA, new[] { ids[2] });
            T.RefusesRule("both a Crop Tree and a Habitat Tree", () => FixedBytes(session, Root(session) with { StandRecords = both }));
        });

        T.Add("HT-5 v3 habitat: an unknown tree, a tree of another rack or an unknown area refuses the whole load; live unchanged", () =>
        {
            var session = Starter();
            var view = session.ReadView();
            string areaA = view.Areas[0].AreaId, areaB = view.Areas[1].AreaId;
            session.MarkHabitat(FenceOf(session), areaA, LivingIds(session, 0)[0]);
            byte[] valid = FixedBytes(session);
            RefusedAndLiveUnchanged(session, "names unknown tree", WithHabitatBlock(valid, Data((areaA, new[] { "no-such-tree" }))));
            RefusedAndLiveUnchanged(session, "names unknown tree", WithHabitatBlock(valid, Data((areaA, new[] { LivingIds(session, 1)[0] }))));
            RefusedAndLiveUnchanged(session, "names unknown area", WithHabitatBlock(valid, Data(("no-such-area", new[] { LivingIds(session, 0)[0] }))));
            T.True(areaA != areaB, "two distinct racks");
        });

        T.Add("HT-6 v3 habitat: a dead tree refuses the whole load; the live session is unchanged", () =>
        {
            var session = Starter();
            string areaA = session.ReadView().Areas[0].AreaId;
            var ids = LivingIds(session, 0);
            session.AddPending(FenceOf(session), areaA, ids[0], "Fell to make a dead stem for the test");
            var plan = session.Approve(FenceOf(session)).View.Approved!;
            var exec = session.Execute(FenceOf(session), plan.PlanId, plan.ExecutionKey);
            T.True(exec.RefusalCode is null, "fell executed: " + exec.RefusalCode);
            T.True(session.ReadView().Areas[0].Trees.Any(t => t.TreeId == ids[0] && !t.IsLiving), "the felled tree is dead in the roster");
            session.MarkHabitat(FenceOf(session), areaA, ids[1]);
            byte[] valid = FixedBytes(session);
            T.True(SaveV3Codec.Decode(valid).Envelope.Blocks.ContainsKey(SaveV3Format.HabitatTreesBlockKey), "control save decodes");
            RefusedAndLiveUnchanged(session, "names dead tree", WithHabitatBlock(valid, Data((areaA, new[] { ids[0] }))));
        });

        T.Add("HT-7 v3 habitat: a Habitat Tree named by a saved Fell (pending or approved) or Prune order refuses the whole load", () =>
        {
            var session = Starter();
            string areaA = session.ReadView().Areas[0].AreaId;
            var ids = LivingIds(session, 0);
            session.AddPending(FenceOf(session), areaA, ids[3], "Pending Fell for the test");
            session.MarkHabitat(FenceOf(session), areaA, ids[6]);
            byte[] valid = FixedBytes(session);
            RefusedAndLiveUnchanged(session, "named by a saved Fell order", WithHabitatBlock(valid, Data((areaA, new[] { ids[3] }))));
            // The same order inside an approved plan (saved apart from the root) is refused too.
            session.Approve(FenceOf(session));
            byte[] approved = FixedBytes(session);
            RefusedAndLiveUnchanged(session, "named by a saved Fell order", WithHabitatBlock(approved, Data((areaA, new[] { ids[3] }))));

            // A pending Prune order names a tree that the edited save also marks as Habitat.
            var pruning = Starter();
            var pruneIds = LivingIds(pruning, 0);
            pruning.AddScheduledPrune(FenceOf(pruning), areaA, pruneIds[7]);
            pruning.MarkHabitat(FenceOf(pruning), areaA, pruneIds[8]);
            byte[] pruneSave = FixedBytes(pruning);
            RefusedAndLiveUnchanged(pruning, "named by a saved Prune order", WithHabitatBlock(pruneSave, Data((areaA, new[] { pruneIds[7] }))));
        });

        T.Add("HT-8 v3 habitat: non-canonical or malformed habitatTrees blocks are refused", () =>
        {
            var session = Starter();
            string areaA = session.ReadView().Areas[0].AreaId;
            var ids = LivingIds(session, 0).Order(StringComparer.Ordinal).ToArray();
            session.MarkHabitat(FenceOf(session), areaA, ids[0]);
            byte[] valid = FixedBytes(session);
            T.Refuses("SaveNotCanonical", () => SaveV3Codec.Decode(WithHabitatBlock(valid, Data((areaA, new[] { ids[1], ids[0] })))));
            T.Refuses("SaveNotCanonical", () => SaveV3Codec.Decode(WithHabitatBlock(valid, Data((areaA, new[] { ids[0], ids[0] })))));
            T.Refuses("SaveNotCanonical", () => SaveV3Codec.Decode(WithHabitatBlock(valid, Data((areaA, Array.Empty<string>())))));
            T.Refuses("SaveNotCanonical", () => SaveV3Codec.Decode(WithHabitatBlock(valid, Data())));
            T.Refuses("SaveNotCanonical", () => SaveV3Codec.Decode(WithHabitatBlock(valid, Data((areaA, new[] { ids[0] }), (areaA, new[] { ids[1] })))));
            T.Refuses("SaveNotCanonical", () => SaveV3Codec.Decode(WithHabitatBlock(valid, Data((areaA, new[] { ids[0] })).Replace(":[", ": [", StringComparison.Ordinal))));
            T.Refuses("UnknownKey", () => SaveV3Codec.Decode(WithHabitatBlock(valid, Data((areaA, new[] { ids[0] })).Replace("{\"areas\":", "{\"extra\":1,\"areas\":", StringComparison.Ordinal))));
            T.Refuses("SaveBlockVersionUnsupported", () => SaveV3Codec.Decode(WithHabitatBlock(valid, Data((areaA, new[] { ids[0] })), blockVersion: 2)));
            // Control: the helper itself produces a save that decodes when the block is legal.
            T.True(SaveV3Codec.Decode(WithHabitatBlock(valid, Data((areaA, new[] { ids[1] })))).Envelope.Blocks.ContainsKey(
                SaveV3Format.HabitatTreesBlockKey), "a legal rewritten block decodes");
        });

        T.Add("HT-9 v2 habitat: an old-format built-in Save v2 file is unchanged — marks are not written and a load has none", () =>
        {
            var (mixedExp, mixedP2, _) = MultiAreaDemoExperiments.CreateMixedDemo();
            var builtIn = new MultiAreaContinuation(mixedExp, MultiAreaModelSelection.Phase2, null, null, mixedP2);
            var view = builtIn.ReadView();
            string area = view.Areas[0].AreaId;
            builtIn.MarkHabitat(FenceOf(builtIn), area, view.Areas[0].Trees.First(t => t.IsLiving).TreeId);
            T.Eq(1, Root(builtIn).Records.HabitatCount, "marked live");
            var capture = builtIn.CaptureSave(FenceOf(builtIn), "v2 habitat", 1);
            var header = capture.Header with { SavedUtc = FixedUtc };
            byte[] withMarks = Phase1SaveCodec.Encode(new Phase1SaveEnvelope(header, capture.State));
            RootField.SetValue(builtIn, Root(builtIn) with { StandRecords = null });
            var plainCapture = builtIn.CaptureSave(FenceOf(builtIn), "v2 habitat", 1);
            T.Bytes(Phase1SaveCodec.Encode(new Phase1SaveEnvelope(plainCapture.Header with { SavedUtc = FixedUtc }, plainCapture.State)),
                withMarks, "v2 bytes do not depend on Habitat marks");
            T.Eq(2, SaveV3Codec.DecodeAny(withMarks).SchemaVersion, "still schema 2");
            T.Eq(2, Phase1SaveFormat.SchemaVersion, "v2 schema constant unchanged");
            var fresh = new MultiAreaContinuation(mixedExp, MultiAreaModelSelection.Phase2, null, null, mixedP2);
            var load = fresh.Restore(FenceOf(fresh), Phase1SaveCodec.Decode(withMarks, fresh.SaveExpectation()));
            T.Eq(null, load.RefusalCode, "v2 load accepted");
            T.Eq(0, Root(fresh).Records.HabitatCount, "a v2 load has no Habitat Tree");
        });
    }
}
