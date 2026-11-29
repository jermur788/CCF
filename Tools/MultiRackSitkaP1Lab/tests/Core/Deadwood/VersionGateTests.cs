using SitkaP1.Core.NaturalProcesses.Deadwood;
using static SitkaP1.Core.Deadwood.Tests.Fixtures;
using static SitkaP1.Core.Deadwood.Tests.TestRunner;

namespace SitkaP1.Core.Deadwood.Tests;

/// <summary>AC-1: disabled is a byte-preserving no-op; enabled draws exactly once per active standing stem.</summary>
internal static class VersionGateTests
{
    private const string Suite = "VersionGate";

    public static void Register()
    {
        TestRunner.Add(Suite, "VG-01 Disabled returns 1,000 mixed stems unchanged and in caller order with zero draws", () =>
        {
            List<DeadwoodStem> stems = DeterministicShuffle(MixedPopulation(1000), 0xDEADBEEFUL);
            string before = string.Join(",", stems.Select(DescribeStem));
            DeadwoodYearResult result = DeadwoodEngine.Evaluate(
                new DeadwoodYearRequest(12, Seed, DeadwoodModelVersion.Disabled, stems));
            Eq(DeadwoodModelVersion.Disabled, result.Model, "model echoed");
            Eq(before, string.Join(",", result.Active.Select(DescribeStem)), "shuffled active order and content unchanged");
            Eq(0, result.Completed.Count, "no completions");
            Eq(0, result.Events.Count, "no events");
            Eq(0, result.RngDrawCount, "no draws");
            Eq(0, result.StemsEvaluated, "no evaluations");
            Eq(0, result.Habitat.TotalCount, "habitat is empty while disabled");
        });

        TestRunner.Add(Suite, "VG-02 Disabled does not evaluate or reject an unknown species", () =>
        {
            DeadwoodStem legacy = DeadwoodStem.Restore("DW0001", "T1", "A", "unknown-legacy-species", 0.0, 0.0, 1,
                DeadwoodEntryKind.NaturalDeath, 30.0, 20.0, 1.0, DeadwoodPosture.Standing, DeadwoodDecayStage.Fresh, 1.0,
                fallYear: null);
            NoThrow(() => DeadwoodEngine.Evaluate(new DeadwoodYearRequest(1, Seed, new[] { legacy })), "disabled legacy species");
        });

        TestRunner.Add(Suite, "VG-03 Disabled still rejects Year 0 and an undefined model value", () =>
        {
            var stems = new List<DeadwoodStem> { Snag("DW0001", Alder) };
            Throws<ArgumentOutOfRangeException>(
                () => DeadwoodEngine.Evaluate(new DeadwoodYearRequest(0, Seed, DeadwoodModelVersion.Disabled, stems)),
                "year zero");
            Throws<ArgumentOutOfRangeException>(
                () => DeadwoodEngine.Evaluate(new DeadwoodYearRequest(1, Seed, (DeadwoodModelVersion)99, stems)),
                "undefined model");
        });

        TestRunner.Add(Suite, "VG-04 the convenience request constructor defaults to Disabled", () =>
        {
            var request = new DeadwoodYearRequest(5, Seed, new List<DeadwoodStem>());
            Eq(DeadwoodModelVersion.Disabled, request.Model, "default model");
        });

        TestRunner.Add(Suite, "VG-05 SnagDecayV1 draws exactly once per active standing stem and none for fallen stems", () =>
        {
            var stems = new List<DeadwoodStem>();
            for (int i = 0; i < 10; i++)
                stems.Add(Snag($"DW{i:D4}", SixSpecies[i % 6], dbhCm: 30));
            for (int i = 10; i < 20; i++)
                stems.Add(Fallen($"DW{i:D4}", SixSpecies[i % 6], dbhCm: 30));

            DeadwoodYearResult result = Run(1, stems);
            Eq(10, result.RngDrawCount, "one draw per standing stem");
            Eq(20, result.StemsEvaluated, "all stems evaluated");
            Eq(20, result.Active.Count, "all stems still active in the first year");
            True(result.Active.All(s => s.DecayStage == DeadwoodDecayStage.Fresh), "first year stays Fresh");
        });

        TestRunner.Add(Suite, "VG-06 enabled output is one record per input and never loses or duplicates a stem", () =>
        {
            List<DeadwoodStem> stems = MixedPopulation(60);
            DeadwoodYearResult result = Run(1, stems);
            var ids = result.Active.Select(s => s.DeadwoodId).Concat(result.Completed.Select(s => s.DeadwoodId)).ToList();
            Eq(stems.Count, ids.Count, "one output record per input");
            Eq(stems.Count, ids.Distinct(StringComparer.Ordinal).Count(), "no duplicate IDs");
            Eq(string.Join(",", stems.Select(s => s.DeadwoodId).Order(StringComparer.Ordinal)),
                string.Join(",", ids.Order(StringComparer.Ordinal)), "same identity set");
        });

        TestRunner.Add(Suite, "VG-07 the request snapshots its caller collection and never calls the hostile CopyTo", () =>
        {
            var stems = new List<DeadwoodStem> { Snag("DW0002", Alder), Snag("DW0001", Birch) };
            var request = new DeadwoodYearRequest(1, Seed, DeadwoodModelVersion.Disabled, stems);
            stems.Clear();
            stems.Add(Snag("DW9999", Oak));
            DeadwoodYearResult result = DeadwoodEngine.Evaluate(request);
            Eq("DW0002,DW0001", string.Join(",", result.Active.Select(s => s.DeadwoodId)), "snapshot keeps the original order");

            var hostile = new RetainingCollection<DeadwoodStem>(new[] { Snag("DW0003", Pine) });
            var hostileRequest = new DeadwoodYearRequest(1, Seed, DeadwoodModelVersion.Disabled, hostile);
            _ = DeadwoodEngine.Evaluate(hostileRequest);
            Eq(0, hostile.CopyToCalls, "snapshot uses plain enumeration, not CopyTo");
        });
    }
}
