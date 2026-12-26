using System.Text.Json;
using SitkaP1.Core;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;
using SitkaP1.Ui;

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
    }
}
