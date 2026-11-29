using SitkaP1.Core.NaturalProcesses.Deadwood;
using static SitkaP1.Core.Deadwood.Tests.Fixtures;
using static SitkaP1.Core.Deadwood.Tests.TestRunner;

namespace SitkaP1.Core.Deadwood.Tests;

/// <summary>Input guards, immutable-contract invariants and clean player-facing wording.</summary>
internal static class ValidationTests
{
    private const string Suite = "Validation";

    public static void Register()
    {
        TestRunner.Add(Suite, "VAL-01 factories reject blank identifiers, non-finite position and non-positive size", () =>
        {
            Throws<ArgumentException>(() => Snag(" ", Alder), "blank deadwood id");
            Throws<ArgumentException>(() => DeadwoodStem.NaturalDeath("DW1", " ", "A", Alder, 0, 0, 1, 20, 10, 1), "blank tree id");
            Throws<ArgumentException>(() => DeadwoodStem.NaturalDeath("DW1", "T1", " ", Alder, 0, 0, 1, 20, 10, 1), "blank area id");
            Throws<ArgumentException>(() => Snag("DW1", "not-a-species"), "unknown species");
            Throws<ArgumentOutOfRangeException>(() => DeadwoodStem.NaturalDeath("DW1", "T1", "A", Alder, double.NaN, 0, 1, 20, 10, 1), "NaN x");
            Throws<ArgumentOutOfRangeException>(() => DeadwoodStem.NaturalDeath("DW1", "T1", "A", Alder, 0, double.PositiveInfinity, 1, 20, 10, 1), "infinite z");
            Throws<ArgumentOutOfRangeException>(() => Snag("DW1", Alder, dbhCm: 0), "zero dbh");
            Throws<ArgumentOutOfRangeException>(() => Snag("DW1", Alder, dbhCm: -1), "negative dbh");
            Throws<ArgumentOutOfRangeException>(() => DeadwoodStem.NaturalDeath("DW1", "T1", "A", Alder, 0, 0, 1, 20, 0, 1), "zero height");
            Throws<ArgumentOutOfRangeException>(() => Snag("DW1", Alder, volumeM3: 0), "zero volume");
            Throws<ArgumentOutOfRangeException>(() => Snag("DW1", Alder, volumeM3: -1), "negative volume");
            Throws<ArgumentOutOfRangeException>(() => Snag("DW1", Alder, entryYear: 0), "entry year zero");
        });

        TestRunner.Add(Suite, "VAL-02 Restore rejects a stage that disagrees with remaining volume", () =>
        {
            Throws<ArgumentException>(() => DeadwoodStem.Restore("DW1", "T1", "A", Oak, 0, 0, 1,
                DeadwoodEntryKind.NaturalDeath, 30, 20, 1.0, DeadwoodPosture.Standing,
                DeadwoodDecayStage.Advanced, 0.90, fallYear: null), "stage mismatch");
        });

        TestRunner.Add(Suite, "VAL-03 Restore enforces FallYear exactly when fallen", () =>
        {
            Throws<ArgumentException>(() => DeadwoodStem.Restore("DW1", "T1", "A", Oak, 0, 0, 1,
                DeadwoodEntryKind.NaturalDeath, 30, 20, 1.0, DeadwoodPosture.Standing,
                DeadwoodDecayStage.Fresh, 1.0, fallYear: 2), "standing with fall year");
            Throws<ArgumentException>(() => DeadwoodStem.Restore("DW1", "T1", "A", Oak, 0, 0, 1,
                DeadwoodEntryKind.NaturalDeath, 30, 20, 1.0, DeadwoodPosture.Fallen,
                DeadwoodDecayStage.Fresh, 1.0, fallYear: null), "fallen without fall year");
            Throws<ArgumentException>(() => DeadwoodStem.Restore("DW1", "T1", "A", Oak, 0, 0, 3,
                DeadwoodEntryKind.NaturalDeath, 30, 20, 1.0, DeadwoodPosture.Fallen,
                DeadwoodDecayStage.Fresh, 1.0, fallYear: 2), "fall before entry");
        });

        TestRunner.Add(Suite, "VAL-04 the enabled engine rejects duplicate deadwood ids and duplicate stems", () =>
        {
            var duplicateId = new List<DeadwoodStem>
            {
                Snag("DW0001", Alder, treeId: "T1"),
                Snag("DW0001", Alder, treeId: "T2"),
            };
            Throws<ArgumentException>(() => Run(1, duplicateId), "duplicate deadwood id");

            var duplicateTree = new List<DeadwoodStem>
            {
                Snag("DW0001", Alder, areaId: "A", treeId: "T1"),
                Snag("DW0002", Alder, areaId: "A", treeId: "T1"),
            };
            Throws<ArgumentException>(() => Run(1, duplicateTree), "duplicate area/tree");

            var sameTreeDifferentArea = new List<DeadwoodStem>
            {
                Snag("DW0001", Alder, areaId: "A", treeId: "T1"),
                Snag("DW0002", Alder, areaId: "B", treeId: "T1"),
            };
            NoThrow(() => Run(1, sameTreeDifferentArea), "the same tree id in another area is a different stem");
        });

        TestRunner.Add(Suite, "VAL-05 the enabled engine rejects a completed record and a null stem list", () =>
        {
            List<DeadwoodStem> running = new() { Fallen("DW0001", Oak) };
            DeadwoodStem? completed = null;
            for (int year = 1; year <= 100 && completed is null; year++)
            {
                DeadwoodYearResult result = Run(year, running);
                if (result.Completed.Count > 0) completed = result.Completed[0];
                running = result.Active.ToList();
            }
            True(completed is not null, "fixture completed");
            Throws<ArgumentException>(() => Run(1, new[] { completed! }), "completed stem passed as active");
            Throws<ArgumentNullException>(() => DeadwoodEngine.Evaluate(
                new DeadwoodYearRequest(1, Seed, DeadwoodModelVersion.SnagDecayV1, null!)), "null stem list");
        });

        TestRunner.Add(Suite, "VAL-06 an undefined model value is rejected before any evaluation", () =>
        {
            Throws<ArgumentOutOfRangeException>(() => DeadwoodEngine.Evaluate(
                new DeadwoodYearRequest(1, Seed, (DeadwoodModelVersion)(-1), new[] { Snag("DW0001", Alder) })), "undefined model");
        });

        TestRunner.Add(Suite, "VAL-07 player-facing labels are exact plain English with no tags or calibration words", () =>
        {
            Eq("Standing deadwood", DeadwoodText.PostureLabel(DeadwoodPosture.Standing), "standing label");
            Eq("Fallen deadwood", DeadwoodText.PostureLabel(DeadwoodPosture.Fallen), "fallen label");
            Eq("Fresh", DeadwoodText.StageLabel(DeadwoodDecayStage.Fresh), "fresh");
            Eq("Early decay", DeadwoodText.StageLabel(DeadwoodDecayStage.Early), "early");
            Eq("Moderate decay", DeadwoodText.StageLabel(DeadwoodDecayStage.Moderate), "moderate");
            Eq("Advanced decay", DeadwoodText.StageLabel(DeadwoodDecayStage.Advanced), "advanced");
            Eq("Very advanced decay", DeadwoodText.StageLabel(DeadwoodDecayStage.VeryAdvanced), "very advanced");
            Eq("Complete breakdown", DeadwoodText.StageLabel(DeadwoodDecayStage.CompleteBreakdown), "complete");

            string[] labels = Enum.GetValues<DeadwoodPosture>().Select(DeadwoodText.PostureLabel)
                .Concat(Enum.GetValues<DeadwoodDecayStage>().Select(DeadwoodText.StageLabel)).ToArray();
            string[] banned = { "[C]", "[E]", "[T]", "[I]", "calibration", "evidence", "disclaimer" };
            foreach (string label in labels)
            foreach (string token in banned)
                True(!label.Contains(token, StringComparison.OrdinalIgnoreCase), label + " must not contain " + token);
        });

        TestRunner.Add(Suite, "VAL-08 posture and stage label lookups reject undefined values", () =>
        {
            Throws<ArgumentOutOfRangeException>(() => DeadwoodText.PostureLabel((DeadwoodPosture)99), "posture");
            Throws<ArgumentOutOfRangeException>(() => DeadwoodText.StageLabel((DeadwoodDecayStage)99), "stage");
        });

        TestRunner.Add(Suite, "VAL-09 enabled evaluation rejects a stem from the future, while disabled still passes it through", () =>
        {
            DeadwoodStem futureEntry = Fallen("DW0001", Oak, entryYear: 5);
            Throws<ArgumentException>(() => Run(4, new[] { futureEntry }), "entry after evaluation year");

            DeadwoodStem futureFall = DeadwoodStem.Restore("DW0002", "T2", "A", Oak, 0.0, 0.0, 1,
                DeadwoodEntryKind.NaturalDeath, 30.0, 20.0, 1.0, DeadwoodPosture.Fallen,
                DeadwoodDecayStage.Fresh, 1.0, fallYear: 5);
            Throws<ArgumentException>(() => Run(4, new[] { futureFall }), "fall after evaluation year");

            NoThrow(() => DeadwoodEngine.Evaluate(new DeadwoodYearRequest(4, Seed, DeadwoodModelVersion.Disabled,
                new[] { futureEntry, futureFall })), "disabled passes historical records through");
        });

        TestRunner.Add(Suite, "VAL-10 mechanical entry kinds must fall in their entry year", () =>
        {
            Throws<ArgumentException>(() => DeadwoodStem.Restore("DW0001", "T1", "A", Oak, 0.0, 0.0, 1,
                DeadwoodEntryKind.Windthrow, 30.0, 20.0, 1.0, DeadwoodPosture.Fallen,
                DeadwoodDecayStage.Fresh, 1.0, fallYear: 2), "windthrow late fall");
            Throws<ArgumentException>(() => DeadwoodStem.Restore("DW0002", "T2", "A", Oak, 0.0, 0.0, 3,
                DeadwoodEntryKind.RetainedFelling, 30.0, 20.0, 1.0, DeadwoodPosture.Fallen,
                DeadwoodDecayStage.Fresh, 1.0, fallYear: 4), "retained felling late fall");
            NoThrow(() => DeadwoodStem.Restore("DW0003", "T3", "A", Oak, 0.0, 0.0, 1,
                DeadwoodEntryKind.NaturalDeath, 30.0, 20.0, 1.0, DeadwoodPosture.Fallen,
                DeadwoodDecayStage.Fresh, 1.0, fallYear: 2), "a natural snag may fall later");
        });
    }
}
