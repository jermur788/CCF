using SitkaP1.Core.NaturalProcesses.Deadwood;
using static SitkaP1.Core.Deadwood.Tests.Fixtures;
using static SitkaP1.Core.Deadwood.Tests.TestRunner;

namespace SitkaP1.Core.Deadwood.Tests;

/// <summary>AC-6: Habitat readout partitions active stems and excludes completed records.</summary>
internal static class ReadoutTests
{
    private const string Suite = "Readout";

    public static void Register()
    {
        TestRunner.Add(Suite, "READ-01 standing and fallen counts and volumes partition every active stem", () =>
        {
            var stems = new List<DeadwoodStem>
            {
                StandingAt("DW0001", 10.0, DeadwoodDecayStage.Fresh, 1.0),
                StandingAt("DW0002", 25.0, DeadwoodDecayStage.Moderate, 0.6),
                FallenAt("DW0003", 40.0, DeadwoodDecayStage.Advanced, 0.4),
                FallenAt("DW0004", 20.0, DeadwoodDecayStage.VeryAdvanced, 0.2),
                FallenAt("DW0005", 19.99, DeadwoodDecayStage.Fresh, 1.0),
            };
            DeadwoodHabitatReadout readout = DeadwoodReadout.From(stems, Array.Empty<DeadwoodStem>());
            Eq(5, readout.TotalCount, "total count");
            Eq(2, readout.StandingCount, "standing count");
            Eq(3, readout.FallenCount, "fallen count");
            Eq(readout.TotalCount, readout.StandingCount + readout.FallenCount, "count partition");
            ApproxEq(readout.TotalVolumeM3, readout.StandingVolumeM3 + readout.FallenVolumeM3, 1e-15, "volume partition");
            ApproxEq(1.6, readout.StandingVolumeM3, 1e-15, "standing volume");
            ApproxEq(1.6, readout.FallenVolumeM3, 1e-15, "fallen volume");
            ApproxEq(3.2, readout.TotalVolumeM3, 1e-15, "total volume");
        });

        TestRunner.Add(Suite, "READ-02 large-diameter deadwood uses >= 20 cm and counts only active stems", () =>
        {
            var stems = new List<DeadwoodStem>
            {
                StandingAt("DW0001", 19.99, DeadwoodDecayStage.Fresh, 1.0),
                StandingAt("DW0002", 20.0, DeadwoodDecayStage.Fresh, 0.95),
                StandingAt("DW0003", 25.0, DeadwoodDecayStage.Early, 0.85),
                StandingAt("DW0004", 60.0, DeadwoodDecayStage.Moderate, 0.6),
            };
            DeadwoodHabitatReadout readout = DeadwoodReadout.From(stems, Array.Empty<DeadwoodStem>());
            Eq(3, readout.LargeDiameterCount, "20 cm inclusive and above");
            ApproxEq(2.4, readout.LargeDiameterVolumeM3, 1e-15, "large-diameter volume");
        });

        TestRunner.Add(Suite, "READ-03 stage counts cover the five active stages and sum to the active total", () =>
        {
            var stems = new List<DeadwoodStem>
            {
                StandingAt("DW0001", 10.0, DeadwoodDecayStage.Fresh, 1.0),
                StandingAt("DW0002", 25.0, DeadwoodDecayStage.Fresh, 0.95),
                StandingAt("DW0003", 25.0, DeadwoodDecayStage.Early, 0.90),
                StandingAt("DW0004", 25.0, DeadwoodDecayStage.Moderate, 0.75),
                StandingAt("DW0005", 25.0, DeadwoodDecayStage.Advanced, 0.50),
                StandingAt("DW0006", 25.0, DeadwoodDecayStage.VeryAdvanced, 0.25),
            };
            DeadwoodHabitatReadout readout = DeadwoodReadout.From(stems, Array.Empty<DeadwoodStem>());
            Eq(5, readout.StageCounts.Count, "five active stages");
            Eq(readout.TotalCount, readout.StageCounts.Sum(), "stage counts sum to total");
            Eq(2, readout.StageCounts[0], "fresh count");
            Eq(1, readout.StageCounts[1], "early count");
            Eq(1, readout.StageCounts[2], "moderate count");
            Eq(1, readout.StageCounts[3], "advanced count");
            Eq(1, readout.StageCounts[4], "very advanced count");
            Eq(5, readout.DecayStageCount, "all five stages present");
        });

        TestRunner.Add(Suite, "READ-04 completed stems are excluded from active totals and their returned volume is reported", () =>
        {
            DeadwoodStem active = StandingAt("DW0001", 30.0, DeadwoodDecayStage.Fresh, 1.0);
            List<DeadwoodStem> running = new() { Fallen("DW0002", Oak) };
            DeadwoodYearResult? completion = null;
            for (int year = 1; year <= 100 && completion is null; year++)
            {
                DeadwoodYearResult result = Run(year, running);
                if (result.Completed.Count > 0) completion = result;
                running = result.Active.ToList();
            }
            True(completion is not null, "fixture completed");
            DeadwoodHabitatReadout readout = DeadwoodReadout.From(new[] { active }, completion!.Completed);
            Eq(1, readout.TotalCount, "only the active stem counts");
            BitEq(1.0, readout.TotalVolumeM3, "only active volume");
            Eq(1, readout.CompletedThisYearCount, "completion reported separately");
            True(readout.CompletedThisYearVolumeM3 > 0.0, "returned volume reported");
            Eq(5, readout.StageCounts.Count, "active stage counts still cover five stages");
        });

        TestRunner.Add(Suite, "READ-05 an empty active list produces an honest zero readout", () =>
        {
            DeadwoodHabitatReadout readout = DeadwoodReadout.From(Array.Empty<DeadwoodStem>(), Array.Empty<DeadwoodStem>());
            Eq(0, readout.TotalCount, "count");
            BitEq(0.0, readout.TotalVolumeM3, "volume");
            Eq(0, readout.DecayStageCount, "stage count");
            Eq(0, readout.StageCounts.Sum(), "stage total");
        });
    }

    private static DeadwoodStem StandingAt(string id, double dbh, DeadwoodDecayStage stage, double remaining) =>
        DeadwoodStem.Restore(id, "T-" + id, "A", Oak, 0.0, 0.0, 1, DeadwoodEntryKind.NaturalDeath, dbh, 20.0, 1.0,
            DeadwoodPosture.Standing, stage, remaining, fallYear: null);

    private static DeadwoodStem FallenAt(string id, double dbh, DeadwoodDecayStage stage, double remaining) =>
        DeadwoodStem.Restore(id, "T-" + id, "A", Oak, 0.0, 0.0, 1, DeadwoodEntryKind.Windthrow, dbh, 20.0, 1.0,
            DeadwoodPosture.Fallen, stage, remaining, fallYear: 1);
}
