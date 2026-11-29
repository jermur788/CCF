using SitkaP1.Core.NaturalProcesses.Deadwood;
using static SitkaP1.Core.Deadwood.Tests.Fixtures;
using static SitkaP1.Core.Deadwood.Tests.TestRunner;

namespace SitkaP1.Core.Deadwood.Tests;

/// <summary>AC-3: gradual decay, stage boundaries and the Stage 5 exit with no permanent floor.</summary>
internal static class DecayTests
{
    private const string Suite = "Decay";

    public static void Register()
    {
        TestRunner.Add(Suite, "DEC-01 the first standing year loses exactly 1% and stays Fresh", () =>
        {
            DeadwoodYearResult result = Run(1, new[] { Snag("DW0001", Oak) });
            DeadwoodStem stem = result.Active[0];
            BitEq(0.99, stem.RemainingVolumeM3, "remaining after one standing year");
            ApproxEq(0.01, stem.LossFraction, 1e-15, "loss fraction");
            Eq(DeadwoodDecayStage.Fresh, stem.DecayStage, "stage");
        });

        TestRunner.Add(Suite, "DEC-02 the first fallen year loses exactly 6% and is faster than standing", () =>
        {
            DeadwoodYearResult fallen = Run(1, new[] { Fallen("DW0001", Oak) });
            DeadwoodYearResult standing = Run(1, new[] { Snag("DW0001", Oak) });
            BitEq(0.94, fallen.Active[0].RemainingVolumeM3, "remaining after one fallen year");
            True(fallen.Active[0].RemainingVolumeM3 < standing.Active[0].RemainingVolumeM3, "fallen decays faster");
        });

        TestRunner.Add(Suite, "DEC-03 the five active stage boundaries are exact", () =>
        {
            Eq(DeadwoodDecayStage.Fresh, DeadwoodDecay.StageForLossFraction(0.0), "0% loss");
            Eq(DeadwoodDecayStage.Fresh, DeadwoodDecay.StageForLossFraction(0.099999), "just below 10%");
            Eq(DeadwoodDecayStage.Early, DeadwoodDecay.StageForLossFraction(0.10), "10% loss");
            Eq(DeadwoodDecayStage.Early, DeadwoodDecay.StageForLossFraction(0.249999), "just below 25%");
            Eq(DeadwoodDecayStage.Moderate, DeadwoodDecay.StageForLossFraction(0.25), "25% loss");
            Eq(DeadwoodDecayStage.Advanced, DeadwoodDecay.StageForLossFraction(0.50), "50% loss");
            Eq(DeadwoodDecayStage.VeryAdvanced, DeadwoodDecay.StageForLossFraction(0.75), "75% loss");
            Eq(DeadwoodDecayStage.VeryAdvanced, DeadwoodDecay.StageForLossFraction(0.949999), "just below 95%");
            Eq(DeadwoodDecayStage.CompleteBreakdown, DeadwoodDecay.StageForLossFraction(0.95), "95% loss");
            Eq(DeadwoodDecayStage.CompleteBreakdown, DeadwoodDecay.StageForLossFraction(1.0), "100% loss");
        });

        TestRunner.Add(Suite, "DEC-04 stage is monotone non-decreasing across a 300-year fallen/standing life", () =>
        {
            foreach (DeadwoodPosture posture in new[] { DeadwoodPosture.Fallen, DeadwoodPosture.Standing })
            {
                DeadwoodStem stem = posture == DeadwoodPosture.Fallen
                    ? Fallen("DW0001", Birch)
                    : Snag("DW0001", Birch);
                int previous = -1;
                List<DeadwoodStem> active = new() { stem };
                for (int year = 1; year <= 400 && active.Count > 0; year++)
                {
                    DeadwoodYearResult result = Run(year, active);
                    if (result.Active.Count > 0)
                    {
                        int stage = (int)result.Active[0].DecayStage;
                        True(stage >= previous, posture + " stage must not go backwards in year " + year);
                        previous = stage;
                    }
                    active = result.Active.ToList();
                }
            }
        });

        TestRunner.Add(Suite, "DEC-05 a stem passes below 12% remaining while still active at Very advanced", () =>
        {
            List<DeadwoodStem> active = new() { Fallen("DW0001", Oak) };
            bool sawBelowTwelve = false;
            for (int year = 1; year <= 100 && active.Count > 0; year++)
            {
                DeadwoodYearResult result = Run(year, active);
                if (result.Active.Count > 0)
                {
                    DeadwoodStem stem = result.Active[0];
                    double fraction = stem.RemainingVolumeM3 / stem.OriginalVolumeM3;
                    if (fraction < 0.12)
                    {
                        sawBelowTwelve = true;
                        True(fraction > 0.05, "still active means above the 5% completion threshold");
                        Eq(DeadwoodDecayStage.VeryAdvanced, stem.DecayStage, "below 12% is still Very advanced");
                    }
                }
                active = result.Active.ToList();
            }
            True(sawBelowTwelve, "the old 12% floor must not stop decay");
        });

        TestRunner.Add(Suite, "DEC-06 a fallen stem completes at or below 5% and leaves the active count", () =>
        {
            List<DeadwoodStem> active = new() { Fallen("DW0001", Oak) };
            var completed = new List<DeadwoodStem>();
            for (int year = 1; year <= 100 && completed.Count == 0; year++)
            {
                DeadwoodYearResult result = Run(year, active);
                completed.AddRange(result.Completed);
                active = result.Active.ToList();
            }

            Eq(1, completed.Count, "exactly one completed record");
            Eq(0, active.Count, "nothing active after completion");
            DeadwoodStem done = completed[0];
            Eq(DeadwoodDecayStage.CompleteBreakdown, done.DecayStage, "stage 5");
            BitEq(0.0, done.RemainingVolumeM3, "remaining volume zero");
            True(done.VolumeReturnedToFloorM3 > 0.0, "volume returned to the floor");
            True(done.VolumeReturnedToFloorM3 <= 0.05 * done.OriginalVolumeM3 + 1e-15, "returned at or below 5%");
            Eq("DW0001", done.DeadwoodId, "identity preserved");
            True(done.CompletionYear is not null, "completion year set");
            True(done.FallYear is not null, "a completed stem is recorded as fallen");
        });

        TestRunner.Add(Suite, "DEC-07 standing decay is much slower than fallen decay over ten years", () =>
        {
            List<DeadwoodStem> standing = RunYears(new List<DeadwoodStem> { Snag("DW0001", Pine) }, 1, 10);
            List<DeadwoodStem> fallen = RunYears(new List<DeadwoodStem> { Fallen("DW0001", Pine) }, 1, 10);
            True(standing[0].RemainingVolumeM3 > fallen[0].RemainingVolumeM3 + 0.3,
                "standing retains much more volume after ten years");
        });

        TestRunner.Add(Suite, "DEC-08 decay never increases volume and never changes stem identity or size", () =>
        {
            DeadwoodStem original = Fallen("DW0001", Beech, dbhCm: 44.0, volumeM3: 2.5);
            List<DeadwoodStem> active = new() { original };
            double previous = original.RemainingVolumeM3;
            for (int year = 1; year <= 20 && active.Count > 0; year++)
            {
                DeadwoodYearResult result = Run(year, active);
                if (result.Active.Count > 0)
                {
                    DeadwoodStem stem = result.Active[0];
                    True(stem.RemainingVolumeM3 < previous, "volume decreases each year");
                    Eq(original.DeadwoodId, stem.DeadwoodId, "deadwood id");
                    Eq(original.TreeId, stem.TreeId, "tree id");
                    Eq(original.DbhCm, stem.DbhCm, "dbh");
                    Eq(original.HeightM, stem.HeightM, "height");
                    Eq(original.OriginalVolumeM3, stem.OriginalVolumeM3, "original volume");
                    previous = stem.RemainingVolumeM3;
                }
                active = result.Active.ToList();
            }
        });

        TestRunner.Add(Suite, "DEC-09 completion removes the stem from active counts and reports its returned volume", () =>
        {
            List<DeadwoodStem> active = new() { Fallen("DW0001", Oak) };
            DeadwoodYearResult? completionYear = null;
            for (int year = 1; year <= 100 && completionYear is null; year++)
            {
                DeadwoodYearResult result = Run(year, active);
                if (result.Completed.Count > 0)
                    completionYear = result;
                active = result.Active.ToList();
            }
            True(completionYear is not null, "completed");
            Eq(0, completionYear!.Habitat.TotalCount, "no active count");
            BitEq(0.0, completionYear.Habitat.TotalVolumeM3, "no active volume");
            Eq(1, completionYear.Habitat.CompletedThisYearCount, "one completed this year");
            True(completionYear.Habitat.CompletedThisYearVolumeM3 > 0.0, "returned volume reported");
            Eq(1, completionYear.Events.Count(e => e.Kind == DeadwoodEventKind.CompleteBreakdown), "one completion event");
        });
    }
}
