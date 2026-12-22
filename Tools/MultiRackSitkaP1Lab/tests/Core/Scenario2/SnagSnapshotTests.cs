using SitkaP1.Core.NaturalProcesses.Deadwood;
using static SitkaP1.Core.Scenario2.Tests.Support;
using static SitkaP1.Core.Scenario2.Tests.WorkingWoodlandTests;

namespace SitkaP1.Core.Scenario2.Tests;

internal static class SnagSnapshotTests
{
    internal static void Register()
    {
        T.Add("Natural deaths enter standing once and follow the same decay and fall years after reload", Lifetime);
        T.Add("Older woodland without lifecycle stays disabled through restore and advancement", () =>
        {
            var (_, session) = ForestMakerGenerator.CreateSession(ForestMakerPresets.PureSitka064);
            session.Advance(Fence(session), false);
            var loaded = Reload(session);
            loaded.Advance(Fence(loaded), false);
            T.True(loaded.ReadDeadwoodLifecycle() == null && loaded.ReadUiSnapshot().Readout.DeadwoodLifecycle == null,
                "no implicit migration");
        });
        T.Add("Completed wood leaves the habitat stock and enters the floor ledger once", () =>
        {
            var done = new DeadwoodLifecycleCompletion("D1", "T1", "MA-A", "sitka-spruce",
                DeadwoodEntryKind.NaturalDeath, 1, DeadwoodPosture.Fallen, 7, 58, 0.049);
            var state = new MultiAreaDeadwoodLifecycleState(DeadwoodModelVersion.SnagDecayV1, [], [done]);
            var now = DeadwoodLifecycleReadouts.Build(state, 58, ["MA-A"]).Woodland;
            T.Eq(0d, now.HabitatPoints, "complete has no active points");
            T.Eq(0, now.TotalCount, "complete excluded");
            T.Eq(1, now.DecayedThisYearCount, "one completion");
            var later = DeadwoodLifecycleReadouts.Build(state, 59, ["MA-A"]).Woodland;
            T.Eq(0, later.DecayedThisYearCount, "never double counted");
            T.Eq(0.049, later.DecayedTotalVolumeM3, "floor ledger preserved");
        });
    }

    private static void Lifetime()
    {
        var (_, session) = WorkingMixedForestPreset.CreateThreeSpeciesSession();
        var initialCash = Root(session).Economy!.CashBalanceCents;
        var seen = new HashSet<string>();
        var previous = new Dictionary<string, DeadwoodStem>();
        MultiAreaContinuation? restored = null;
        int falls = 0;
        for (int year = 1; year <= 30; year++)
        {
            session.Advance(Fence(session), false);
            var state = session.ReadDeadwoodLifecycle()!;
            var deaths = Root(session).AnnualHistory.Last().Areas.SelectMany(a => a.NaturalDeaths)
                .Select(d => d.TreeId).ToHashSet();
            foreach (var stem in state.Active)
            {
                if (!previous.TryGetValue(stem.DeadwoodId, out var before))
                {
                    T.True(deaths.Remove(stem.TreeId) && seen.Add(stem.TreeId), "unique natural death");
                    T.Eq(DeadwoodEntryKind.NaturalDeath, stem.EntryKind, "cause");
                    T.Eq(year, stem.EntryYear, "death year");
                    T.Eq(DeadwoodPosture.Standing, stem.Posture, "starts upright");
                    T.Eq(stem.OriginalVolumeM3, stem.RemainingVolumeM3, "fresh until next step");
                    continue;
                }
                double factor = before.Posture == DeadwoodPosture.Standing ? 0.99 : 0.94;
                T.Eq(before.RemainingVolumeM3 * factor, stem.RemainingVolumeM3, "one decay step");
                if (before.Posture == stem.Posture)
                    T.Eq(before.FallYear, stem.FallYear, "stable fall year");
                else
                {
                    T.Eq(DeadwoodPosture.Fallen, stem.Posture, "no resurrection");
                    T.Eq(year, stem.FallYear, "actual fall year");
                    falls++;
                }
            }
            T.Eq(0, deaths.Count, "every natural death accounted for");
            T.Eq(seen.Count, state.Active.Count, "no missing or duplicate stems before breakdown");
            previous = state.Active.ToDictionary(s => s.DeadwoodId);
            if (year == 12) restored = Reload(session);
            else if (restored != null) restored.Advance(Fence(restored), false);
            if (restored != null)
                T.True(state.Active.SequenceEqual(restored.ReadDeadwoodLifecycle()!.Active), "identical saved continuation");
        }
        var snapshot = session.ReadUiSnapshot().Readout;
        var habitat = snapshot.DeadwoodLifecycle!;
        var wood = habitat.Woodland;
        T.True(wood.StandingCount > 0 && falls > 0 && wood.DecayStageCount > 1, "both postures and multiple stages");
        T.Eq(falls, wood.FallenCount, "one fall per fallen stem");
        T.Eq(seen.Count, wood.TotalCount, "active stock");
        T.Eq(initialCash, Root(session).Economy!.CashBalanceCents, "no harvest income");
        T.Eq(0, Root(session).Events.Count, "no work");
        var rows = snapshot.Areas.SelectMany(a => a.Canopy.FallenDeadwood).ToArray();
        T.Eq(seen.Count, rows.Length, "one snapshot row per death");
        foreach (var row in rows)
        {
            var stem = previous[row.DeadwoodId];
            T.Eq(stem.Posture, row.Life!.Posture, "snapshot posture");
            T.Eq(stem.RemainingVolumeM3 * (stem.Posture == DeadwoodPosture.Standing ? 1.5 : 1),
                row.Life.HabitatPoints, "points per stem");
        }
        T.True(Math.Abs(rows.Sum(r => r.Life!.HabitatPoints) - wood.HabitatPoints) < 1e-9, "stem totals");
        T.True(Math.Abs(habitat.Areas.Sum(a => a.Summary.HabitatPoints) - wood.HabitatPoints) < 1e-9, "rack totals");
        T.Eq(wood.HabitatPoints, restored!.ReadUiSnapshot().Readout.DeadwoodLifecycle!.Woodland.HabitatPoints,
            "restored points");
        Console.WriteLine(FormattableString.Invariant($"  Year 30 standing {wood.StandingCount} fallen {falls} habitat {wood.HabitatPoints:R}"));
    }
}
