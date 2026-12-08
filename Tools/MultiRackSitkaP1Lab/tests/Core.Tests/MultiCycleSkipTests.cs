using SitkaP1.Core;

namespace SitkaP1.Core.Tests;

/// <summary>
/// CCF Multi 2D — Multi-cycle skip (2 cycles = 8 years, 3 cycles = 12 years) verification suite:
/// MCS-01 byte-for-byte parity with N single-year Advance calls (save bytes, history, per-year annual results, fingerprint),
/// MCS-02 Pending/Approved Work Plan refusal with zero mutation, MCS-03 bounds (cycles outside 2..3 refused; the existing
/// 4-year review gap, 1-year Advance and 5-tick Skip to Review bound unchanged), MCS-04 clean mid-skip stops via the
/// between-year test seam with no partially stepped year committed.
/// </summary>
internal static class MultiCycleSkipTests
{
    private static readonly int[] Cycles = { 2, 3 };

    internal static void Register()
    {
        // ------------------------------------------------------------------ MCS-01: parity with N single-year advances
        T.Add("MCS-01a: 2- and 3-cycle skips from Year 0 equal 8 and 12 single-year advances (Mixed + MA-1)", () =>
        {
            foreach (int cycles in Cycles)
            {
                VerifyCycleParity("Mixed c" + cycles, Phase1TimeHistoryTests.MixedForest, cycles, prepare: null);
                VerifyCycleParity("MA-1 c" + cycles, Phase1TimeHistoryTests.Ma1Forest, cycles, prepare: null);
            }
        });

        T.Add("MCS-01b: cycle skip after a Year-2 Fell (non-zero start, Fell anchor) equals single-year advances", () =>
        {
            foreach (int cycles in Cycles)
            {
                VerifyCycleParity("Mixed post-Fell c" + cycles, Phase1TimeHistoryTests.MixedForest, cycles, prepare: session =>
                {
                    for (int i = 0; i < 2; i++)
                        session.Advance(Fence(session), consentToCancelWork: false);
                    Phase1TimeHistoryTests.ExecuteSingleFell(session, "MA-A", "multi-cycle parity fell");
                });
            }
        });

        // ------------------------------------------------------------------ MCS-02: Work Plan open -> refused, zero mutation
        T.Add("MCS-02: Pending and Approved Work Plan refuse 2- and 3-cycle skips with zero mutation (Fell + Plant)", () =>
        {
            VerifyWorkPlanOpenRefused("Fell", (session, v) =>
            {
                string treeId = v.Areas.Single(a => a.AreaId == "MA-A").Trees.First(t => t.IsLiving).TreeId;
                return session.AddPending(Phase1TimeHistoryTests.Fence(v), "MA-A", treeId, "multi-cycle open work").View;
            });
            VerifyWorkPlanOpenRefused("Plant", (session, v) =>
            {
                var pt = Phase2Support.FindPoint(session, "MA-B", 1.0f);
                return session.AddPlant(Phase1TimeHistoryTests.Fence(v), "MA-B", Phase2Species.OakId, pt.X, pt.Z).View;
            });
        });

        // ------------------------------------------------------------------ MCS-03: bounds and unchanged existing pacing
        T.Add("MCS-03: cycles outside 2..3 refused with zero mutation; review gap 4, 1-year Advance and 5-tick press unchanged", () =>
        {
            var session = Phase1TimeHistoryTests.MixedForest();
            session.Advance(Fence(session), consentToCancelWork: false);
            var rootBefore = Phase1TimeHistoryTests.GetRoot(session);
            byte[] before = Phase1TimeHistoryTests.Canonical(session);
            var fenceBefore = Fence(session);

            foreach (int bad in new[] { int.MinValue, -1, 0, 1, 4, 5, int.MaxValue })
            {
                var r = session.AdvanceCycles(fenceBefore, bad);
                T.Eq(TimePacingStopReason.InvalidTargetYear, r.StopReason, "cycles " + bad + " refused");
                T.True(!r.ReachedTarget && r.CompletedYears.Count == 0 && r.StartYear == 1 && r.DestinationYear == 1,
                    "cycles " + bad + " stepped nothing");
                T.Eq(fenceBefore, r.FreshFence, "cycles " + bad + " fence unchanged");
                T.True(ReferenceEquals(rootBefore, Phase1TimeHistoryTests.GetRoot(session)), "cycles " + bad + " root unchanged");
                Phase1TimeHistoryTests.AssertBytes(before, Phase1TimeHistoryTests.Canonical(session), "cycles " + bad + " zero mutation");
            }

            // The existing controls keep their meaning: the review suggestion is still 4 years with a 5-tick cap, and the
            // per-press AdvanceYears bound still refuses an 8-year target (the multi-cycle skip did not widen it).
            T.Eq(4, MultiAreaTimePacingConstants.SuggestedGapYears, "suggested gap constant = 4");
            T.Eq(5, MultiAreaTimePacingConstants.MaxTicksPerPress, "max ticks constant = 5");
            var preview = session.PreviewNextReviewYear(fenceBefore);
            T.Eq(4, preview.SuggestedGapYears, "preview gap = 4");
            T.Eq(5, preview.MaxTicksPerPress, "preview max ticks = 5");
            T.Eq(5, preview.SuggestedTargetYear, "preview target = current + 4");
            var wide = session.AdvanceYears(fenceBefore, 1 + 8);
            T.Eq(TimePacingStopReason.InvalidTargetYear, wide.StopReason, "AdvanceYears still refuses an 8-year press");
            Phase1TimeHistoryTests.AssertBytes(before, Phase1TimeHistoryTests.Canonical(session), "8-year press zero mutation");
            var one = session.Advance(fenceBefore, consentToCancelWork: false);
            T.Eq(2, one.View.Source.EcologicalYear, "Advance still moves exactly one year");

            // A stale fence is still the existing typed refusal, before any cycle work.
            T.Refuses("PlayerSourceStale", () => session.AdvanceCycles(fenceBefore, 2));
        });

        // ------------------------------------------------------------------ MCS-04: mid-skip stop via the between-year seam
        T.Add("MCS-04a: cancelled between years mid-skip pauses at the exact year with no partial year committed", () =>
        {
            foreach (var (cycles, stopAfter) in new[] { (2, 3), (3, 5), (3, 11) })
            {
                string tag = "c" + cycles + " stop@" + stopAfter;
                var skip = Phase1TimeHistoryTests.MixedForest();
                var control = Phase1TimeHistoryTests.MixedForest();
                var seen = new List<int>();
                AdvanceYearsResult r;
                using (var cts = new CancellationTokenSource())
                {
                    r = skip.AdvanceCycles(Fence(skip), cycles, cts.Token, afterYearCommitted: yearAfter =>
                    {
                        seen.Add(yearAfter);
                        if (yearAfter == stopAfter) cts.Cancel();
                    });
                }
                T.Eq(TimePacingStopReason.CancelledBetweenYears, r.StopReason, tag + " stop reason");
                T.True(!r.ReachedTarget, tag + " not reached");
                T.Eq(0, r.StartYear, tag + " start year");
                T.Eq(stopAfter, r.DestinationYear, tag + " exact year reached");
                T.Eq(cycles * 4, r.RequestedTargetYear, tag + " requested target");
                T.Eq(stopAfter, r.CompletedYears.Count, tag + " completed count");
                T.Eq(string.Join(",", Enumerable.Range(1, stopAfter)), string.Join(",", seen), tag + " committed years in order");
                T.Eq(stopAfter, r.CompletedYears[^1].YearAfter, tag + " last committed YearAfter");
                T.Eq(stopAfter, skip.ReadView().Source.EcologicalYear, tag + " session year");
                T.Eq(stopAfter, Phase1TimeHistoryTests.GetRoot(skip).AnnualHistory.Count, tag + " history rows = committed years");
                T.Eq(Fence(skip), r.FreshFence, tag + " fresh fence is the current fence");

                for (int i = 0; i < stopAfter; i++)
                    control.Advance(Fence(control), consentToCancelWork: false);
                Phase1TimeHistoryTests.AssertBytes(Phase1TimeHistoryTests.Canonical(control), Phase1TimeHistoryTests.Canonical(skip),
                    tag + " paused state equals exactly " + stopAfter + " single-year advances");

                // The pause is clean: a later skip continues from the reached year exactly like further single years.
                var resumed = skip.AdvanceCycles(r.FreshFence, 2);
                T.True(resumed.ReachedTarget && resumed.DestinationYear == stopAfter + 8, tag + " resumed 2-cycle skip reached");
                for (int i = 0; i < 8; i++)
                    control.Advance(Fence(control), consentToCancelWork: false);
                Phase1TimeHistoryTests.AssertBytes(Phase1TimeHistoryTests.Canonical(control), Phase1TimeHistoryTests.Canonical(skip),
                    tag + " resumed state equals single-year advances");
            }
        });

        T.Add("MCS-04b: work queued mid-skip stops the next year as WorkPlanOpen; the work is kept, never cancelled", () =>
        {
            var skip = Phase1TimeHistoryTests.MixedForest();
            var control = Phase1TimeHistoryTests.MixedForest();
            const int stopAfter = 4;
            string treeId = skip.ReadView().Areas.Single(a => a.AreaId == "MA-A").Trees.First(t => t.IsLiving).TreeId;

            // The seam runs inside the skip's lock on the same thread, so queueing work here is exactly "work appeared
            // between two years"; the next authoritative Advance must refuse it rather than cancel it.
            var r = skip.AdvanceCycles(Fence(skip), 3, CancellationToken.None, afterYearCommitted: yearAfter =>
            {
                if (yearAfter == stopAfter)
                    skip.AddPending(Fence(skip), "MA-A", treeId, "queued between years");
            });
            T.Eq(TimePacingStopReason.WorkPlanOpen, r.StopReason, "mid-skip open work stop reason");
            T.True(!r.IsRefusal, "the skip response must report a pause because years were committed");
            T.Eq(MultiAreaTimePacingConstants.WorkPlanOpenLabel, r.StopDetail, "plain-English reason for the pause");
            T.True(!r.ReachedTarget && r.DestinationYear == stopAfter && r.CompletedYears.Count == stopAfter,
                "paused after Year " + stopAfter);
            T.True(r.CompletedYears.Select(y => y.YearAfter).SequenceEqual(Enumerable.Range(1, stopAfter)),
                "reports all and only the committed years");
            T.Eq(12, r.RequestedTargetYear, "requested target 12");
            var view = skip.ReadView();
            T.Eq(1, view.Pending.Count, "queued work kept (not auto-cancelled)");
            T.True(view.Approved is null, "nothing auto-approved");

            for (int i = 0; i < stopAfter; i++)
                control.Advance(Fence(control), consentToCancelWork: false);
            control.AddPending(Fence(control), "MA-A", treeId, "queued between years");
            Phase1TimeHistoryTests.AssertBytes(Phase1TimeHistoryTests.Canonical(control), Phase1TimeHistoryTests.Canonical(skip),
                "paused state equals " + stopAfter + " advances + the same queued work");
        });

        T.Add("MCS-05: cycle skip defers to the annual engine on dead stands and Scots pine- or birch-only regrowth", () =>
        {
            var session = Phase1TimeHistoryTests.Ma1Forest();
            var start = Phase1TimeHistoryTests.GetRoot(session);
            var deadAreas = start.Areas.Select(area => area with
            {
                State = new AnnualState(area.State.EcologicalYear, area.State.Trees.Select(tree => tree with
                {
                    Death = new AnnualDeath(tree.TreeId, 0, "DensitySuppression", "density"),
                }).ToArray()),
            }).ToArray();
            var deadRoot = start with { Areas = deadAreas };
            Phase1TimeHistoryTests.SetRoot(session, deadRoot);
            var dead = session.AdvanceCycles(Fence(session), 2);
            T.True(dead.IsRefusal && dead.DestinationYear == 0, "dead woodland stops at Year 0");
            T.Eq(TimePacingStopReason.StandCannotAdvance, dead.StopReason, "annual engine refuses dead stand");
            T.True(ReferenceEquals(deadRoot, Phase1TimeHistoryTests.GetRoot(session)), "dead woodland unchanged");

            var rack = start.Stage5!.Areas[0];
            var cell = rack.Cells[0];
            var pine = new ScotsPineRecruit(ScotsPineLive.RecruitIdFor(1), rack.AreaId, cell.CentreXM, cell.CentreZM,
                0, 1f, ScotsPineLive.RecruitInitialHeightM, true, null, -1, null, 0);
            string birchSpecies = BirchAlderLive.BirchSpeciesId;
            var birch = new BirchAlderRecruit(BirchAlderLive.RecruitIdFor(birchSpecies, 1), birchSpecies,
                rack.AreaId, cell.CentreXM, cell.CentreZM, 0, 1f, BirchAlderLive.RecruitInitialHeightM, true, null, -1, null, 0);
            foreach (var (species, recruitOnlyRoot) in new[]
            {
                ("Scots pine", deadRoot with
                {
                    ScotsPine = MultiAreaScotsPineState.Create() with { Recruits = new[] { pine }, NextRecruitNumber = 2 },
                }),
                ("Downy birch", deadRoot with
                {
                    BirchAlder = MultiAreaBirchAlderState.Create() with { Recruits = new[] { birch }, NextRecruitNumber = 2 },
                }),
            })
            {
                Phase1TimeHistoryTests.SetRoot(session, recruitOnlyRoot);
                var result = session.AdvanceCycles(Fence(session), 2);
                T.True(!result.IsRefusal && result.DestinationYear >= 1, species + ": recruit-only stand can advance");
                T.Eq(1, result.CompletedYears[0].YearAfter, species + ": the annual engine committed Year 1");
            }
        });
    }

    // ------------------------------------------------------------------------------------------------ helpers

    private static MultiAreaFence Fence(MultiAreaContinuation session) => Phase1TimeHistoryTests.Fence(session.ReadView());

    private static void VerifyCycleParity(string label, Func<MultiAreaContinuation> factory, int cycles,
        Action<MultiAreaContinuation>? prepare)
    {
        var skip = factory();
        var manual = factory();
        prepare?.Invoke(skip);
        prepare?.Invoke(manual);
        Phase1TimeHistoryTests.AssertBytes(Phase1TimeHistoryTests.Canonical(manual), Phase1TimeHistoryTests.Canonical(skip),
            label + ": identical start");

        int startYear = skip.ReadView().Source.EcologicalYear;
        int years = cycles * MultiAreaTimePacingConstants.SuggestedGapYears;
        var r = skip.AdvanceCycles(Fence(skip), cycles);
        T.True(r.ReachedTarget && r.StopReason == TimePacingStopReason.ReachedReviewYear, label + ": reached");
        T.Eq(startYear, r.StartYear, label + ": start year");
        T.Eq(startYear + years, r.RequestedTargetYear, label + ": requested target");
        T.Eq(startYear + years, r.DestinationYear, label + ": destination");
        T.Eq(years, r.CompletedYears.Count, label + ": completed years");

        var manualResults = new List<MultiAreaAnnualResult>(years);
        for (int i = 0; i < years; i++)
            manualResults.Add(manual.Advance(Fence(manual), consentToCancelWork: false).Annual!);

        // 1. Canonical save bytes (stand state, recorded history and every Phase 1/2 block).
        Phase1TimeHistoryTests.AssertBytes(Phase1TimeHistoryTests.Canonical(manual), Phase1TimeHistoryTests.Canonical(skip),
            label + ": " + years + "-year skip matches " + years + " single-year advances byte-for-byte");

        // 2. Every year's annual result, year by year.
        for (int i = 0; i < years; i++)
        {
            var step = r.CompletedYears[i];
            T.Eq(startYear + i, step.YearBefore, label + ": step " + i + " YearBefore");
            T.Eq(startYear + i + 1, step.YearAfter, label + ": step " + i + " YearAfter");
            T.Eq(AnnualFingerprint(manualResults[i]), AnnualFingerprint(step.AnnualResult), label + ": year " + (i + 1) + " annual result");
        }

        // 3. Recorded history index and the fresh fence/source tokens.
        var iSkip = skip.ReadHistoryIndex(pageSize: 50);
        var iManual = manual.ReadHistoryIndex(pageSize: 50);
        T.Eq(iManual.TotalRecordedYears, iSkip.TotalRecordedYears, label + ": history total");
        T.Eq(iManual.Items.Count, iSkip.Items.Count, label + ": history rows");
        for (int i = 0; i < iManual.Items.Count; i++)
            T.Eq(iManual.Items[i], iSkip.Items[i], label + ": history row " + i);
        T.Eq(manual.ReadView().Source, skip.ReadView().Source, label + ": source token");
        T.Eq(manual.ReadView().PlanStateRevision, skip.ReadView().PlanStateRevision, label + ": plan revision");
        T.Eq(Fence(skip), r.FreshFence, label + ": fresh fence");

        // 4. The existing Model 0 fingerprint recipe continues identically from both end states.
        T.Eq(Model0FingerprintTests.MultiAreaFingerprintOf(manual), Model0FingerprintTests.MultiAreaFingerprintOf(skip),
            label + ": Model 0 fingerprint continuation");
    }

    private static string AnnualFingerprint(MultiAreaAnnualResult result)
    {
        var w = new Model0FingerprintTests.Fingerprint();
        w.Text(result.YearBefore + "->" + result.YearAfter);
        foreach (var area in result.Areas)
        {
            w.Text(area.AreaId);
            if (area.Report is { } report) w.Report(report); else w.Text("carried");
        }
        return w.Hash();
    }

    private static void VerifyWorkPlanOpenRefused(string kind,
        Func<MultiAreaContinuation, MultiAreaSessionView, MultiAreaSessionView> queueOrder)
    {
        var session = Phase1TimeHistoryTests.MixedForest();
        var vPending = queueOrder(session, session.ReadView());
        AssertRefusedForBothCycleCounts(session, vPending, kind + " Pending");

        var vApproved = session.Approve(Phase1TimeHistoryTests.Fence(vPending)).View;
        T.True(vApproved.Approved is not null, kind + " approved");
        AssertRefusedForBothCycleCounts(session, vApproved, kind + " Approved");
    }

    private static void AssertRefusedForBothCycleCounts(MultiAreaContinuation session, MultiAreaSessionView view, string tag)
    {
        int year = view.Source.EcologicalYear;
        var fence = Phase1TimeHistoryTests.Fence(view);
        var rootBefore = Phase1TimeHistoryTests.GetRoot(session);
        byte[] before = Phase1TimeHistoryTests.Canonical(session);
        foreach (int cycles in Cycles)
        {
            var r = session.AdvanceCycles(fence, cycles);
            string what = tag + " c" + cycles;
            T.True(r.IsRefusal, what + " the skip response must report a refusal before Year 1");
            T.Eq(TimePacingStopReason.WorkPlanOpen, r.StopReason, what + " refused");
            T.Eq(MultiAreaTimePacingConstants.WorkPlanOpenLabel, r.StopDetail, what + " StopDetail");
            T.True(!r.ReachedTarget && r.CompletedYears.Count == 0, what + " 0 steps");
            T.Eq(year, r.DestinationYear, what + " destination = current year");
            T.Eq(year + cycles * 4, r.RequestedTargetYear, what + " requested target reported");
            T.Eq(fence, r.FreshFence, what + " fence and plan revision unchanged");
            T.True(ReferenceEquals(rootBefore, Phase1TimeHistoryTests.GetRoot(session)), what + " root unchanged");
            Phase1TimeHistoryTests.AssertBytes(before, Phase1TimeHistoryTests.Canonical(session), what + " zero mutation");
        }
    }
}
