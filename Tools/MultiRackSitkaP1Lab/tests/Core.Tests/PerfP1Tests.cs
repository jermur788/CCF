using System.Text.Json;
using System.Text.Json.Nodes;
using SitkaP1.Core;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;
using SitkaP1.Ui;
using SitkaP1.Core.CustomWoodlandBuilder;
using SpeciesTable = SitkaP1.Core.SpeciesWave2.SpeciesMoistureTable;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Verification suite for P1 server performance optimizations:
/// - A.3 Marteloscope stand assessment cache (equivalence across all mutations, in-place save/load, refusals, thread safety)
/// - A.1 Direct attempt-1 compact lane-filtered projection (added with A.1)
/// - A.2 Trimmed delta replies (added with A.2)
/// </summary>
internal static class PerfP1Tests
{
    private static readonly JsonSerializerOptions CanonJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    };

    private static string CanonicalAssessment(MarteloscopeStandAssessment a) =>
        JsonSerializer.Serialize(new
        {
            a.MedianCompetitionIndex,
            Trees = a.Trees.Select(t => new
            {
                t.AreaId,
                t.TreeId,
                t.Quality,
                t.DefectNote,
                t.Vigor,
                t.IsCropCandidate,
                t.IsHabitatCandidate,
                t.IsCropTree,
                t.IsHabitatTree,
            }).ToArray(),
            Crop = a.CropCandidates.Select(t => t.TreeId).ToArray(),
            Habitat = a.HabitatCandidates.Select(t => t.TreeId).ToArray(),
        }, CanonJson);

    private static MarteloscopeStandAssessment FreshAssessment(MultiAreaSessionView view) =>
        CropCandidateDisplay.Filter(view, MarteloscopeRules.Assess(MultiAreaContinuation.MarteloscopeInputsOf(view)));

    private static MultiAreaFence Fence(MultiAreaSessionView v) => new(v.SessionId, v.Source, v.PlanStateRevision);

    private static void AssertCachedMatchesFresh(MultiSessionState state, string step)
    {
        var view = state.Adapter.Read();
        var cached = PlayerApi.CachedDisplayMarteloscope(view, state);
        var fresh = FreshAssessment(view);
        T.Eq(CanonicalAssessment(fresh), CanonicalAssessment(cached), step + ": cached assessment equals fresh");
    }

    internal static void Register()
    {
        T.Add("perf-p1 A.3: cache hits on repeated reads and equals fresh across all mutations", () =>
        {
            var recipe = ForestMakerPresets.ByPresetId(ForestMakerPresets.PrimaryPresetId);
            var state = MultiSessionHost.BuildForestMaker(recipe, economyEnabled: false);
            var cache = state.AssessmentCache;

            var view0 = state.Adapter.Read();
            AssertCachedMatchesFresh(state, "initial");
            T.Eq(1L, cache.Misses, "first read is a miss");
            T.Eq(0L, cache.Hits, "no hits yet");

            // Back-to-back reads (e.g. select / candidates / bridge) hit cache.
            AssertCachedMatchesFresh(state, "repeat-1");
            AssertCachedMatchesFresh(state, "repeat-2");
            T.Eq(1L, cache.Misses, "misses unchanged on same revision");
            T.Eq(2L, cache.Hits, "two cache hits");

            // Lane-filtered slice must NEVER poison or read the whole-woodland cache.
            var slice = view0 with { Areas = Array.AsReadOnly(new[] { view0.Areas[0] }) };
            _ = PlayerApi.CachedDisplayMarteloscope(slice, state);
            T.Eq(1L, cache.Misses, "slice bypassed cache without bumping misses");
            T.Eq(2L, cache.Hits, "slice did not hit whole-stand cache");
            AssertCachedMatchesFresh(state, "after-slice");
            T.Eq(3L, cache.Hits, "whole-stand entry intact after slice");

            // Crop mark -> revision bumps -> miss + exact match.
            var area0 = view0.Areas[0];
            var living = area0.Trees.Where(t => t.IsLiving && t.DbhCm >= 12f).Take(4).ToArray();
            var rCrop = state.Adapter.MarkCrop(Fence(view0), area0.AreaId, living[0].TreeId);
            T.True(rCrop.RefusalCode is null, "crop mark ok: " + rCrop.RefusalCode);
            AssertCachedMatchesFresh(state, "crop-mark");
            T.Eq(2L, cache.Misses, "crop mark invalidated by revision");

            // Undo crop mark (unmark) -> revision bumps -> exact match.
            var rUncrop = state.Adapter.UnmarkCrop(Fence(rCrop.View), area0.AreaId, living[0].TreeId);
            T.True(rUncrop.RefusalCode is null, "crop unmark ok: " + rUncrop.RefusalCode);
            AssertCachedMatchesFresh(state, "crop-unmark");

            // Habitat mark + unmark.
            var rHab = state.Session.MarkHabitat(Fence(rUncrop.View), area0.AreaId, living[1].TreeId);
            T.True(rHab.RefusalCode is null, "habitat mark ok: " + rHab.RefusalCode);
            AssertCachedMatchesFresh(state, "habitat-mark");
            var rUnhab = state.Session.UnmarkHabitat(Fence(rHab.View), area0.AreaId, living[1].TreeId);
            T.True(rUnhab.RefusalCode is null, "habitat unmark ok: " + rUnhab.RefusalCode);
            AssertCachedMatchesFresh(state, "habitat-unmark");

            // Pending fell add + remove + add + approve + cancel + approve + execute + advance year.
            var rAdd = state.Adapter.AddPending(Fence(rUnhab.View), area0.AreaId, living[2].TreeId, "perf test");
            T.True(rAdd.RefusalCode is null, "pending add ok: " + rAdd.RefusalCode);
            AssertCachedMatchesFresh(state, "pending-add");
            var rRem = state.Adapter.RemovePending(Fence(rAdd.View), area0.AreaId, living[2].TreeId);
            T.True(rRem.RefusalCode is null, "pending remove ok: " + rRem.RefusalCode);
            AssertCachedMatchesFresh(state, "pending-remove");

            var rAdd2 = state.Adapter.AddPending(Fence(rRem.View), area0.AreaId, living[2].TreeId, "perf test 2");
            T.True(rAdd2.RefusalCode is null, "pending add 2 ok: " + rAdd2.RefusalCode);
            var rApp = state.Adapter.Approve(Fence(rAdd2.View));
            T.True(rApp.RefusalCode is null, "approve ok: " + rApp.RefusalCode);
            AssertCachedMatchesFresh(state, "approve");
            var rCan = state.Adapter.CancelApproved(Fence(rApp.View));
            T.True(rCan.RefusalCode is null, "cancel ok: " + rCan.RefusalCode);
            AssertCachedMatchesFresh(state, "cancel");
            var rAdd3 = state.Adapter.AddPending(Fence(rCan.View), area0.AreaId, living[2].TreeId, "perf test 3");
            T.True(rAdd3.RefusalCode is null, "pending add 3 ok: " + rAdd3.RefusalCode);
            var rApp2 = state.Adapter.Approve(Fence(rAdd3.View));
            T.True(rApp2.RefusalCode is null && rApp2.View.Approved is not null, "approve 2 ok: " + rApp2.RefusalCode);
            var rExec = state.Adapter.Execute(Fence(rApp2.View), rApp2.View.Approved!.PlanId, rApp2.View.Approved.ExecutionKey);
            T.True(rExec.RefusalCode is null, "execute ok: " + rExec.RefusalCode);
            AssertCachedMatchesFresh(state, "execute");

            var rAdv = state.Adapter.Advance(Fence(rExec.View), consentToCancelWork: false);
            T.True(rAdv.RefusalCode is null, "advance ok");
            AssertCachedMatchesFresh(state, "advance-year");

            // Explicit invalidation (as on refused commands).
            long missesBefore = cache.Misses;
            state.InvalidateAssessmentCache();
            AssertCachedMatchesFresh(state, "after-refusal-invalidation");
            T.Eq(missesBefore + 1, cache.Misses, "invalidation forced recompute");
        });

        T.Add("perf-p1 A.3: in-place Save v2 and built-in Save v3 restore invalidate cache cleanly", () =>
        {
            var builtIn = MultiSessionHost.BuildBuiltIn(MultiAreaDemoExperiments.Ma1Key, economyEnabled: false);
            var view0 = builtIn.Adapter.Read();
            var firstTree = view0.Areas[0].Trees.First(t => t.IsLiving);

            // Prime cache at rev 0 and capture Save v3 (built-in) at rev 0.
            AssertCachedMatchesFresh(builtIn, "builtin-initial");
            var (_, saveBytesRev0) = builtIn.Session.CaptureSaveBytes(Fence(view0), "rev0", 1);
            var decodedRev0 = SaveV3Codec.DecodeAny(saveBytesRev0);

            // Mutate (Crop mark -> rev 1) and prime cache at rev 1.
            var rMark = builtIn.Adapter.MarkCrop(Fence(view0), view0.Areas[0].AreaId, firstTree.TreeId);
            T.True(rMark.RefusalCode is null, "crop mark ok");
            AssertCachedMatchesFresh(builtIn, "builtin-marked");

            // Restore in-place back to rev 0 (same SessionId, earlier PlanStateRevision!).
            builtIn.InvalidateAssessmentCache();
            var restored = builtIn.Session.RestoreBuiltInV3(Fence(rMark.View), decodedRev0.V3!);
            builtIn.InvalidateAssessmentCache();
            T.True(restored.RefusalCode is null, "in-place restore ok");
            AssertCachedMatchesFresh(builtIn, "builtin-after-inplace-restore");
            T.True(!builtIn.Adapter.Read().Areas[0].CropTreeIds.Contains(firstTree.TreeId), "crop mark reverted");

            // A reader that took its view before the load may store it after the load's invalidation. The player then reaches
            // the same revision number again with another mark: the restore's new session id must keep that late entry out.
            _ = PlayerApi.CachedDisplayMarteloscope(rMark.View, builtIn);
            var otherTree = view0.Areas[0].Trees.Last(t => t.IsLiving);
            var rOther = builtIn.Adapter.MarkCrop(Fence(builtIn.Adapter.Read()), view0.Areas[0].AreaId, otherTree.TreeId);
            T.True(rOther.RefusalCode is null, "other crop mark ok");
            T.Eq(rMark.View.PlanStateRevision, rOther.View.PlanStateRevision, "same revision number, different marks");
            T.True(rMark.View.SessionId != rOther.View.SessionId, "a restore starts a new session id");
            AssertCachedMatchesFresh(builtIn, "builtin-same-revision-other-mark");

            // Session replacement gets a fresh empty cache.
            var replaced = MultiSessionHost.BuildBuiltIn(MultiAreaDemoExperiments.Ma1MixedKey, economyEnabled: false);
            T.Eq(0L, replaced.AssessmentCache.Hits, "new session starts with 0 hits");
            T.Eq(0L, replaced.AssessmentCache.Misses, "new session starts with 0 misses");
            AssertCachedMatchesFresh(replaced, "replaced-session");
        });

        T.Add("perf-p1 A.3: concurrent readers and invalidators stay thread-safe and match fresh", () =>
        {
            var recipe = ForestMakerPresets.ByPresetId(ForestMakerPresets.PrimaryPresetId);
            var state = MultiSessionHost.BuildForestMaker(recipe, economyEnabled: false);
            var view = state.Adapter.Read();
            string expected = CanonicalAssessment(FreshAssessment(view));

            var errors = new System.Collections.Concurrent.ConcurrentQueue<Exception>();
            var tasks = Enumerable.Range(0, 8).Select(worker => Task.Run(() =>
            {
                try
                {
                    for (int i = 0; i < 15; i++)
                    {
                        if (worker == 0 && i % 3 == 0)
                            state.InvalidateAssessmentCache();
                        var got = PlayerApi.CachedDisplayMarteloscope(view, state);
                        string canon = CanonicalAssessment(got);
                        if (!string.Equals(expected, canon, StringComparison.Ordinal))
                            throw new Exception("cached assessment drifted under concurrency");
                    }
                }
                catch (Exception ex)
                {
                    errors.Enqueue(ex);
                }
            })).ToArray();
            Task.WaitAll(tasks);
            T.Eq(0, errors.Count, "zero concurrency errors");
        });

        T.Add("perf-p1 A.1: direct attempt-1 compact lane projection equals legacy decoded JSON across stands", () =>
        {
            // 1. 2-rack starter -> stays plain on attempt 1.
            var r2 = new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion,
                null, 40, 40, 2, 25, 1800, 20261130, ForestMakerSpeciesMix.PureSitka, 0, 0);
            var s2 = MultiSessionHost.BuildForestMaker(r2, economyEnabled: false);
            AssertLaneParity(s2, new[] { "MA-A", "MA-B" }, expectCompact: false, "2-rack");

            // 2. 5-rack preset -> direct compact on attempt 1, exact decoded parity!
            var r5 = ForestMakerPresets.ByPresetId(ForestMakerPresets.PrimaryPresetId);
            var s5 = MultiSessionHost.BuildForestMaker(r5, economyEnabled: false);
            AssertLaneParity(s5, new[] { "MA-A", "MA-B", "MA-C" }, expectCompact: true, "5-rack-3lanes");
            // Single lane of 5-rack stays plain (under 512 KiB, matching drive-crown-ui fixture).
            AssertLaneParity(s5, new[] { "MA-A" }, expectCompact: false, "5-rack-1lane");

            // 3. 5-rack after Crop mark, Habitat mark, Execute fell, Advance 1 year (dead trees + deadwood + history).
            var v5 = s5.Adapter.Read();
            var eligible = v5.Areas[0].Trees.Where(t => t.IsLiving && t.DbhCm >= 12f).Take(4).ToArray();
            var m1 = s5.Adapter.MarkCrop(Fence(v5), "MA-A", eligible[0].TreeId);
            var m2 = s5.Session.MarkHabitat(Fence(m1.View), "MA-A", eligible[1].TreeId);
            var m3 = s5.Adapter.AddPending(Fence(m2.View), "MA-A", eligible[2].TreeId, "thin");
            AssertLaneParity(s5, new[] { "MA-A", "MA-B", "MA-C" }, expectCompact: true, "5-rack-marks-pending");
            var m4 = s5.Adapter.Approve(Fence(m3.View));
            AssertLaneParity(s5, new[] { "MA-A", "MA-B", "MA-C" }, expectCompact: true, "5-rack-approved");
            var m5 = s5.Adapter.Execute(Fence(m4.View), m4.View.Approved!.PlanId, m4.View.Approved.ExecutionKey);
            var m6 = s5.Adapter.Advance(Fence(m5.View), false);
            T.True(m6.RefusalCode is null, "5-rack advance ok");
            AssertLaneParity(s5, new[] { "MA-A", "MA-B", "MA-C" }, expectCompact: true, "5-rack-post-exec-advance");

            // 4. 8-rack large stand -> direct compact on attempt 1, exact decoded parity!
            var r8 = new ForestMakerRecipe(ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion,
                null, 120, 120, 8, 20, 2000, 8000101, ForestMakerSpeciesMix.SitkaPlusEdgeBroadleaves, 0, 0);
            var s8 = MultiSessionHost.BuildForestMaker(r8, economyEnabled: false);
            AssertLaneParity(s8, new[] { "MA-A", "MA-B", "MA-C" }, expectCompact: true, "8-rack-3lanes");

            // 5. Scenario 2 hillside (hilly terrain + standing deadwood + economy) -> exact decoded parity!
            var sS2 = MultiSessionHost.BuildForestMaker(
                WorkingMixedForestHillsidePreset.RecipeWithFeatureSwitches(StormModelVersion.StormFree),
                economyEnabled: true, deadwoodModel: DeadwoodModelVersion.SnagDecayV1);
            var sS2Areas = sS2.Adapter.Read().Areas.Take(3).Select(a => a.AreaId).ToArray();
            AssertLaneParity(sS2, sS2Areas, expectCompact: true, "scenario2-hillside");
        });

        T.Add("perf-p1 A.1: a lane reply is written once on both sides of the 512 KiB cutoff", () =>
        {
            var lanes = new[] { "MA-A", "MA-B", "MA-C" };
            bool sawPlain = false, sawCompact = false;
            foreach (int stemsPerHa in new[] { 1000, 1500, 1800, 2100, 2400, 2600, 2820, 3000 })
            {
                // 2820 stems/ha with Money On, racks A and B: 524,861 bytes plain, 573 over the cutoff (the review's case).
                var state = MultiSessionHost.BuildForestMaker(new ForestMakerRecipe(ForestMakerBounds.GeneratorId,
                    ForestMakerBounds.GeneratorVersion, null, 80, 80, 5, 20, stemsPerHa, 8000101,
                    ForestMakerSpeciesMix.SitkaPlusEdgeBroadleaves, 0, 0), economyEnabled: true);
                for (int count = 1; count <= 3; count++)
                {
                    AssertLaneParity(state, lanes[..count], null, $"{stemsPerHa} stems/ha, {count} racks");
                    var (_, _, plain, ceiling, _) = PlayerApi.SerializeLaneStandForTest(state, lanes[..count]);
                    if (ceiling <= MultiViewBudget.DefaultViewBytes) sawPlain = true; else sawCompact = true;
                    if (stemsPerHa == 2820 && count == 2) T.Eq(524_861, plain.Length, "the review's reply is just over the cutoff");
                }
            }
            T.True(sawPlain && sawCompact, "the sweep crosses the cutoff");
        });

        T.Add("perf-p1 A.1: a lane reply with many dead trees, logs and years is written once", () =>
        {
            var state = MultiSessionHost.BuildForestMaker(new ForestMakerRecipe(ForestMakerBounds.GeneratorId,
                ForestMakerBounds.GeneratorVersion, null, 100, 100, 4, 30, 2000, 77, ForestMakerSpeciesMix.CustomSplit, 30, 30),
                economyEnabled: true);
            for (int year = 1; year <= 12; year++)
            {
                state.Adapter.Advance(Fence(state.Adapter.Read()), false);
                if (year % 4 == 0) AssertLaneParity(state, new[] { "MA-A" }, null, $"deadwood, year {year}");
            }
        });

        T.Add("perf-p1 A.1: a compact lane reply over its soft target is trimmed without being written again", () =>
        {
            var custom = CustomWoodlandLabels.DefaultRecipe with
            {
                Boundary = WoodlandShapeSpec.Rectangle(100, 100),
                LaneCount = 3, Seed = 9, StartAgeYears = 12, StockingStemsPerHectare = 2900,
                SpeciesMix = CustomWoodlandMix(20, 20, 15, 15, 15, 15),
            };
            var state = MultiSessionHost.BuildForestMaker(new ForestMakerRecipe(ForestMakerBounds.GeneratorId,
                ForestMakerBounds.GeneratorVersion, null, 100, 100, 3, 12, 2900, 9, ForestMakerSpeciesMix.CustomWoodland, 0, 0)
                { CustomWoodland = custom }, economyEnabled: true);
            var lanes = new[] { "MA-A", "MA-B", "MA-C" };
            AssertLaneParity(state, lanes, true, "dense custom, year 0");
            foreach (var tree in state.Adapter.Read().Areas[0].Trees.Take(12).ToArray())
                state.Adapter.AddPending(Fence(state.Adapter.Read()), "MA-A", tree.TreeId, "thin");
            var plan = state.Adapter.Approve(Fence(state.Adapter.Read())).View;
            state.Adapter.Execute(Fence(plan), plan.Approved!.PlanId, plan.Approved.ExecutionKey);
            for (int year = 1; year <= 8; year++) state.Adapter.Advance(Fence(state.Adapter.Read()), false);
            AssertLaneParity(state, lanes, true, "dense custom, year 8", expectTrimmed: true);
        });
    }

    private static void AssertLaneParity(MultiSessionState state, IReadOnlyList<string> lanes, bool? expectCompact, string tag,
        bool expectTrimmed = false)
    {
        var (bytes, attempts, plain, plainCeiling, maxViewBytes) = PlayerApi.SerializeLaneStandForTest(state, lanes);
        T.Eq(1, attempts, tag + ": the whole reply is written once");
        // The format is picked from row counts alone, so a reply they call small must never turn out larger than they said.
        T.True(plain.Length <= plainCeiling, tag + $": plain {plain.Length} B is above its ceiling {plainCeiling} B");

        var reply = JsonNode.Parse(bytes)!.AsObject();
        bool isCompact = reply.TryGetPropertyValue("tablesCompacted", out var tc) && tc?.GetValue<bool>() == true;
        if (expectCompact is bool wanted) T.Eq(wanted, isCompact, tag + ": tablesCompacted");
        T.Eq(expectTrimmed, reply["historyTruncated"]!.GetValue<bool>(), tag + ": historyTruncated");

        var (expected, expectedBytes) = PlainThenCompactReply(plain, maxViewBytes);
        T.Eq(CanonicalizeJson(ExpandLanePayload(expected)), CanonicalizeJson(ExpandLanePayload(bytes)), tag + ": decoded data");
        // Size decides when history is trimmed, so the direct writer must not be meaningfully larger than the old one.
        if (isCompact)
            T.True(bytes.Length <= expectedBytes * 1.01, tag + $": direct {bytes.Length} B vs plain-then-compact {expectedBytes} B");
    }

    private static SpeciesMixEntry[] CustomWoodlandMix(params double[] percents) =>
        new[]
        {
            SpeciesTable.SitkaSpruce, SpeciesTable.SessileOak,
            SpeciesTable.EuropeanBeech, SpeciesTable.ScotsPine,
            SpeciesTable.DownyBirch, SpeciesTable.CommonAlder,
        }.Select((species, i) => new SpeciesMixEntry(species, percents[i])).ToArray();

    // The reply as it was built before A.1: write it plain; if that is over 512 KiB compact it; if that is still over the
    // soft target leave out older history, then the prune log, writing and compacting the whole reply for every try.
    private static (byte[] Reply, int CompactLength) PlainThenCompactReply(byte[] plain, int maxViewBytes)
    {
        var whole = JsonNode.Parse(plain)!.AsObject();
        int events = whole["view"]!["events"]!.AsArray().Count, years = whole["view"]!["annualHistory"]!.AsArray().Count;
        int prunes = whole["stage4"]!["pruneLog"]!.AsArray().Count, most = Math.Max(events, years);
        byte[] Try(int keep, int keepPrunes)
        {
            var root = JsonNode.Parse(plain)!.AsObject();
            bool Trim(JsonNode? list, int count)
            {
                bool trimmed = list!.AsArray().Count > count;
                while (list.AsArray().Count > count) list.AsArray().RemoveAt(0);
                return trimmed;
            }
            bool fewerEvents = Trim(root["view"]!["events"], Math.Max(1, keep)), fewerYears = Trim(root["view"]!["annualHistory"], Math.Max(1, keep));
            root["historyTruncated"] = fewerEvents || fewerYears;
            if (Trim(root["stage4"]!["pruneLog"], keepPrunes)) root["pruneLogTruncated"] = true;
            return MultiLaneTableCompaction.Compact(JsonSerializer.SerializeToUtf8Bytes(root));
        }

        byte[] full = Try(most, prunes);
        if (plain.Length <= MultiViewBudget.DefaultViewBytes) return (plain, full.Length);
        foreach (int keepPrunes in prunes > 0 ? new[] { prunes, 10, 1, 0 } : new[] { 0 })
        {
            byte[] best = Try(most, keepPrunes);
            if (best.Length <= maxViewBytes) return (best, best.Length);
            best = Try(1, keepPrunes);
            if (best.Length > maxViewBytes) continue;
            for (int lo = 1, hi = Math.Max(2, most); lo + 1 < hi;)
            {
                int mid = lo + ((hi - lo) / 2);
                byte[] candidate = Try(mid, keepPrunes);
                if (candidate.Length <= maxViewBytes) (lo, best) = (mid, candidate);
                else hi = mid;
            }
            return (best, best.Length);
        }
        byte[] least = Try(1, 0);
        return (least, least.Length);
    }

    // Mirrors multi/api.js expandCompactLanePayload for exact test verification in C#.
    private static JsonObject ExpandLanePayload(byte[] utf8)
    {
        var root = JsonNode.Parse(utf8)!.AsObject();
        if (!root.TryGetPropertyValue("tablesCompacted", out var tc) || tc?.GetValue<bool>() != true)
            return root;
        var strings = root["$strings"]!.AsArray().Select(n => n!.GetValue<string>()).ToArray();
        foreach (string member in new[] { "view", "scenes", "stage4", "ecology" })
        {
            if (root.TryGetPropertyValue(member, out var node) && node is not null)
                root[member] = ExpandNode(node, strings);
        }
        root.Remove("$strings");
        root.Remove("tablesCompacted");
        return root;
    }

    private static int AsInt(JsonNode? node)
    {
        if (node is JsonValue v)
        {
            if (v.TryGetValue<int>(out int i)) return i;
            if (v.TryGetValue<long>(out long l)) return checked((int)l);
        }
        return node!.GetValue<int>();
    }

    private static List<JsonNode?> ExpandColumn(JsonNode col, int expectedRows)
    {
        if (col is JsonArray arr)
        {
            T.Eq(expectedRows, arr.Count, "plain column length");
            return arr.Select(x => x?.DeepClone()).ToList();
        }
        var obj = col.AsObject();
        if (obj.TryGetPropertyValue("r", out var rNode) && rNode is JsonArray runs)
        {
            var outList = new List<JsonNode?>(expectedRows);
            for (int i = 0; i < runs.Count; i += 2)
            {
                int count = AsInt(runs[i + 1]);
                for (int k = 0; k < count; k++) outList.Add(runs[i]?.DeepClone());
            }
            T.Eq(expectedRows, outList.Count, "run column length");
            return outList;
        }
        if (obj.TryGetPropertyValue("a", out var aNode) && aNode is JsonArray steps)
        {
            var outList = new List<JsonNode?>(expectedRows);
            for (int i = 0; i < steps.Count; i += 3)
            {
                long start = steps[i]!.GetValue<long>();
                long step = steps[i + 1]!.GetValue<long>();
                int count = AsInt(steps[i + 2]);
                for (int k = 0; k < count; k++) outList.Add(JsonValue.Create(start + step * k));
            }
            T.Eq(expectedRows, outList.Count, "step column length");
            return outList;
        }
        throw new Exception("Unknown column encoding: " + col.ToJsonString());
    }

    private static JsonNode? ExpandNode(JsonNode? node, string[] strings)
    {
        if (node is null) return null;
        if (node is JsonArray arr)
            return new JsonArray(arr.Select(x => ExpandNode(x, strings)).ToArray());
        if (node is JsonObject obj)
        {
            if (obj.ContainsKey("$rows"))
            {
                int n = AsInt(obj["$n"]);
                var lens = ExpandColumn(obj["$len"]!, n).Select(AsInt).ToArray();
                var dataCols = obj["$data"]!.AsArray().Select(c => ExpandColumn(c!, n)).ToArray();
                var rows = new JsonArray();
                for (int i = 0; i < n; i++)
                {
                    var row = new JsonArray();
                    for (int c = 0; c < lens[i]; c++) row.Add(dataCols[c][i]?.DeepClone());
                    rows.Add(row);
                }
                return rows;
            }
            if (obj.ContainsKey("$t"))
            {
                int n = AsInt(obj["$n"]);
                var cols = obj["$cols"]!.AsArray().Select(x => x!.GetValue<string>()).ToArray();
                var strCols = obj["$s"]!.AsArray().Select(AsInt).ToHashSet();
                var dataCols = obj["$data"]!.AsArray().Select(c => ExpandColumn(c!, n)).ToArray();
                var items = new JsonObject[n];
                for (int i = 0; i < n; i++)
                {
                    var item = new JsonObject();
                    for (int c = 0; c < cols.Length; c++)
                    {
                        var v = dataCols[c][i];
                        if (v is null) continue;
                        if (strCols.Contains(c))
                            item[cols[c]] = JsonValue.Create(strings[AsInt(v)]);
                        else
                            item[cols[c]] = ExpandNode(v, strings);
                    }
                    items[i] = item;
                }
                if (obj.TryGetPropertyValue("$keys", out var keysNode) && keysNode is not null)
                {
                    var keyIndices = ExpandColumn(keysNode, n);
                    var dict = new JsonObject();
                    for (int i = 0; i < n; i++)
                        dict[strings[AsInt(keyIndices[i])]] = items[i];
                    return dict;
                }
                return new JsonArray(items.Cast<JsonNode?>().ToArray());
            }
            var copy = new JsonObject();
            foreach (var (k, v) in obj)
                copy[k] = ExpandNode(v, strings);
            return copy;
        }
        return node.DeepClone();
    }

    // Sorts object keys recursively and normalizes JSON numbers as JS doubles for exact semantic equality.
    private static string CanonicalizeJson(JsonNode? node)
    {
        using var ms = new MemoryStream();
        using (var w = new Utf8JsonWriter(ms))
            WriteCanonical(w, node);
        return System.Text.Encoding.UTF8.GetString(ms.ToArray());
    }

    private static void WriteCanonical(Utf8JsonWriter w, JsonNode? node)
    {
        if (node is null) { w.WriteNullValue(); return; }
        if (node is JsonObject obj)
        {
            w.WriteStartObject();
            foreach (var key in obj.Select(kv => kv.Key).OrderBy(k => k, StringComparer.Ordinal))
            {
                w.WritePropertyName(key);
                WriteCanonical(w, obj[key]);
            }
            w.WriteEndObject();
            return;
        }
        if (node is JsonArray arr)
        {
            w.WriteStartArray();
            foreach (var item in arr) WriteCanonical(w, item);
            w.WriteEndArray();
            return;
        }
        if (node is JsonValue val && val.GetValueKind() == JsonValueKind.Number)
        {
            double d = val.TryGetValue<double>(out double dv) ? dv
                : val.TryGetValue<long>(out long lv) ? lv
                : val.TryGetValue<int>(out int iv) ? iv
                : double.Parse(val.ToJsonString(), System.Globalization.CultureInfo.InvariantCulture);
            if (d == 0.0) d = 0.0; // normalize -0 to 0 as JS JSON comparison does
            w.WriteNumberValue(d);
            return;
        }
        node.WriteTo(w);
    }
}
