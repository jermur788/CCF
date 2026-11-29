using SitkaP1.Core.NaturalProcesses.Deadwood;
using static SitkaP1.Core.Deadwood.Tests.Fixtures;
using static SitkaP1.Core.Deadwood.Tests.TestRunner;

namespace SitkaP1.Core.Deadwood.Tests;

/// <summary>AC-4: entry kinds fix posture and one record survives standing-to-fallen without double counting.</summary>
internal static class LifecycleTests
{
    private const string Suite = "Lifecycle";

    public static void Register()
    {
        TestRunner.Add(Suite, "LIFE-01 natural death starts standing; windthrow and retained felling start fallen", () =>
        {
            DeadwoodStem natural = Snag("DW0001", Alder);
            Eq(DeadwoodPosture.Standing, natural.Posture, "natural posture");
            Eq(DeadwoodEntryKind.NaturalDeath, natural.EntryKind, "natural kind");
            True(natural.FallYear is null, "natural snag has not fallen");

            DeadwoodStem wind = Fallen("DW0002", Alder);
            Eq(DeadwoodPosture.Fallen, wind.Posture, "windthrow posture");
            Eq(DeadwoodEntryKind.Windthrow, wind.EntryKind, "windthrow kind");
            Eq(1, wind.FallYear, "windthrow falls in its entry year");

            DeadwoodStem retained = DeadwoodStem.RetainedFelling("DW0003", "T3", "A", Oak, 1.0, 2.0, 4, 40.0, 25.0, 2.0);
            Eq(DeadwoodPosture.Fallen, retained.Posture, "retained felling posture");
            Eq(DeadwoodEntryKind.RetainedFelling, retained.EntryKind, "retained felling kind");
            Eq(4, retained.FallYear, "retained felling falls in its entry year");

            Eq(DeadwoodPosture.Standing, DeadwoodStem.InitialPosture(DeadwoodEntryKind.NaturalDeath), "mapping natural");
            Eq(DeadwoodPosture.Fallen, DeadwoodStem.InitialPosture(DeadwoodEntryKind.Windthrow), "mapping windthrow");
            Eq(DeadwoodPosture.Fallen, DeadwoodStem.InitialPosture(DeadwoodEntryKind.RetainedFelling), "mapping retained");
        });

        TestRunner.Add(Suite, "LIFE-02 a natural snag keeps one continuous record when it falls", () =>
        {
            List<DeadwoodStem> active = new() { Snag("DW0001", Alder, dbhCm: 30.0) };
            string initialId = active[0].DeadwoodId;
            string initialTree = active[0].TreeId;
            double initialVolume = active[0].OriginalVolumeM3;
            DeadwoodStem beforeFall = active[0];
            DeadwoodEvent? fall = null;
            int fallYear = 0;
            List<DeadwoodStem> afterFall = active;

            for (int year = 1; year <= 400 && fall is null; year++)
            {
                beforeFall = active[0];
                DeadwoodYearResult result = Run(year, active);
                DeadwoodEvent? candidate = result.Events.FirstOrDefault(e => e.Kind == DeadwoodEventKind.SnagFell);
                if (candidate is not null)
                {
                    fall = candidate;
                    fallYear = year;
                    afterFall = result.Active.ToList();
                }
                active = result.Active.ToList();
            }

            True(fall is not null, "the snag eventually falls");
            Eq(1, afterFall.Count, "the same single record remains");
            DeadwoodStem fallen = afterFall[0];
            Eq(initialId, fallen.DeadwoodId, "deadwood id preserved");
            Eq(initialTree, fallen.TreeId, "tree id preserved");
            Eq(initialVolume, fallen.OriginalVolumeM3, "original volume preserved");
            Eq(DeadwoodPosture.Fallen, fallen.Posture, "posture changed to fallen");
            Eq(fallYear, fallen.FallYear, "fall year recorded");
            Eq(beforeFall.DecayStage, fallen.DecayStage, "fall does not reset the decay stage");
            BitEq(fall!.VolumeM3, fallen.RemainingVolumeM3, "fall event volume equals the surviving record volume");
            BitEq(beforeFall.RemainingVolumeM3 * 0.99, fallen.RemainingVolumeM3, "the fall year uses standing 1% decay");
            True(fallen.RemainingVolumeM3 < beforeFall.RemainingVolumeM3, "that year's decay still applied");
        });

        TestRunner.Add(Suite, "LIFE-03 falling emits exactly one fall event and never a second record", () =>
        {
            List<DeadwoodStem> active = new() { Snag("DW0001", Birch, dbhCm: 12.0) };
            var events = new List<DeadwoodEvent>();
            var completed = new List<DeadwoodStem>();
            active = RunYears(active, 1, 400, events: events, completed: completed);

            Eq(1, events.Count(e => e.Kind == DeadwoodEventKind.SnagFell), "one fall event");
            Eq(1, events.Where(e => e.Kind == DeadwoodEventKind.SnagFell).Select(e => e.DeadwoodId).Distinct().Count(),
                "one distinct fallen stem");
            Eq(0, active.Count(s => s.DeadwoodId == "DW0001" && s.Posture == DeadwoodPosture.Standing),
                "no standing duplicate remains");
            True(active.Count(s => s.DeadwoodId == "DW0001") + completed.Count(s => s.DeadwoodId == "DW0001") == 1,
                "one record in total");
        });

        TestRunner.Add(Suite, "LIFE-04 a fallen or retained stem draws no fall roll and emits no fall event", () =>
        {
            var stems = new List<DeadwoodStem>
            {
                Fallen("DW0001", Oak), Fallen("DW0002", Beech),
                DeadwoodStem.RetainedFelling("DW0003", "T3", "A", Pine, 0.0, 0.0, 1, 35.0, 20.0, 1.0),
            };
            DeadwoodYearResult result = Run(1, stems);
            Eq(0, result.RngDrawCount, "no draws");
            Eq(0, result.Events.Count(e => e.Kind == DeadwoodEventKind.SnagFell), "no fall events");
            Eq(3, result.Active.Count, "all three still active");
        });

        TestRunner.Add(Suite, "LIFE-05 a completed stem appears only in Completed, never in Active", () =>
        {
            List<DeadwoodStem> active = new() { Fallen("DW0001", Oak) };
            for (int year = 1; year <= 100; year++)
            {
                DeadwoodYearResult result = Run(year, active);
                foreach (DeadwoodStem stem in result.Completed)
                    True(result.Active.All(a => a.DeadwoodId != stem.DeadwoodId), "completed excluded from active");
                if (result.Completed.Count > 0)
                {
                    Eq(1, result.Completed.Count, "one completion");
                    Eq(0, result.Active.Count, "active empty");
                    Eq(1, result.Completed[0].FallYear, "completed record keeps its original fall year");
                    return;
                }
                active = result.Active.ToList();
            }
            throw new InvalidOperationException("Assertion failed: the stem never completed.");
        });

        TestRunner.Add(Suite, "LIFE-06 a restored natural snag can already be fallen but windthrow can never be standing", () =>
        {
            DeadwoodStem naturalFallen = DeadwoodStem.Restore("DW0001", "T1", "A", Oak, 0.0, 0.0, 1,
                DeadwoodEntryKind.NaturalDeath, 40.0, 25.0, 1.0, DeadwoodPosture.Fallen,
                DeadwoodDecayStage.Moderate, 0.60, fallYear: 5);
            Eq(DeadwoodPosture.Fallen, naturalFallen.Posture, "natural record allowed to be fallen after a fall");
            Throws<ArgumentException>(() => DeadwoodStem.Restore("DW0002", "T2", "A", Oak, 0.0, 0.0, 1,
                DeadwoodEntryKind.Windthrow, 40.0, 25.0, 1.0, DeadwoodPosture.Standing,
                DeadwoodDecayStage.Fresh, 1.0, fallYear: null), "windthrow cannot be standing");
            Throws<ArgumentException>(() => DeadwoodStem.Restore("DW0003", "T3", "A", Oak, 0.0, 0.0, 1,
                DeadwoodEntryKind.RetainedFelling, 40.0, 25.0, 1.0, DeadwoodPosture.Standing,
                DeadwoodDecayStage.Fresh, 1.0, fallYear: null), "retained felling cannot be standing");
        });

        TestRunner.Add(Suite, "LIFE-07 a stage advance and a fall can occur in the same year with exact volumes", () =>
        {
            const string id = "DW0001";
            DeadwoodStem stem = DeadwoodStem.Restore(id, "T1", "A", Alder, 0.0, 0.0, 1,
                DeadwoodEntryKind.NaturalDeath, 60.0, 25.0, 1.0, DeadwoodPosture.Standing,
                DeadwoodDecayStage.Fresh, 0.908, fallYear: null);
            double hazard = DeadwoodHazard.AnnualSnagFallHazard(Alder, 60.0);
            int seed = 1;
            while (DeadwoodEngine.RollUniform(Alder, id, 1, seed) >= hazard)
                seed++;
            True(seed < 1000, "found a seed that forces a fall in year 1");

            DeadwoodYearResult result = Run(1, new[] { stem }, seed);
            Eq(1, result.Events.Count(e => e.Kind == DeadwoodEventKind.DecayStageAdvanced
                && e.FromStage == DeadwoodDecayStage.Fresh && e.ToStage == DeadwoodDecayStage.Early), "stage event");
            Eq(1, result.Events.Count(e => e.Kind == DeadwoodEventKind.SnagFell), "fall event");
            DeadwoodStem fallen = result.Active.Single();
            Eq(DeadwoodPosture.Fallen, fallen.Posture, "fallen posture");
            Eq(DeadwoodDecayStage.Early, fallen.DecayStage, "advanced stage survives the fall");
            BitEq(0.908 * 0.99, fallen.RemainingVolumeM3, "exact 1% standing decay");
        });
    }
}
