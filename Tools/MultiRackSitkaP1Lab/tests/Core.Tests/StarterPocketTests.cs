using SitkaP1.Core.Calibration;
using static SitkaP1.Core.CropCandidateSpacing;

namespace SitkaP1.Core.Tests;

internal static class StarterPocketTests
{
    internal static void Check()
    {
        var session = HabitatCandidateBarReport.Woodlands().Single(w => w.Name == "S1-starter").Create();
        var view = session.ReadView();
        var labels = view.Areas.SelectMany(a => a.Trees).ToDictionary(t => t.TreeId,
            t => HabitatCandidateBarTests.Label(view, t.TreeId));
        string Id(int n) => labels.Single(p => p.Value == $"R1-{n}").Key;
        MultiAreaFence Fence() => new(view.SessionId, view.Source, view.PlanStateRevision);

        Inspect("Fresh", 116);
        view = session.MarkCrop(Fence(), "MA-A", Id(99)).View;
        view = session.AddPending(Fence(), "MA-A", Id(93), "Release").View;
        view = session.MarkHabitat(Fence(), "MA-A", Id(122)).View;
        Inspect("Opening", 121);
        foreach (int n in new[] { 15, 4 }) view = session.MarkCrop(Fence(), "MA-A", Id(n)).View;
        Inspect("First half", 121);

        void Inspect(string stage, int nearestId)
        {
            var evaluation = CalibrationEvaluation.Read(session, null, []);
            var stems = evaluation.CropStems;
            var selection = evaluation.CropSelection;
            var centre = stems.Single(s => s.TreeId == Id(124));
            var cover = stems.Where(s => s.IsDesignated || selection.IsCandidate(s.TreeId)).ToArray();
            T.True(!centre.IsBaseEligible && IsFallbackEligible(centre), "R1-124 is eligible only for gap filling");
            T.True(!selection.IsCandidate(centre.TreeId), "R1-124 already has cover");
            T.Eq(Id(nearestId), cover.MinBy(c => DistanceM(c, centre))!.TreeId, "nearest cover");
            T.True(selection.CandidateIds.SequenceEqual(Select(stems.Reverse().ToArray()).CandidateIds),
                "input order must not affect suggestions");
            foreach (var mark in stems.Where(t => t.IsDesignated))
                T.True(cover.Where(c => !c.IsDesignated).All(c => !WithinMarkedFloor(c.XM, c.ZM, mark.XM, mark.ZM)),
                    "no suggestion inside a marked Crop Tree’s lock");

            Console.WriteLine($"{stage} cut={evaluation.Raw.CropCandidateMinDbhCm:F2}");
            foreach (var s in stems.Where(t => IsCovered(t, [centre])).OrderBy(t => t.ZM))
            {
                T.True(IsCovered(s, cover), "uncovered pocket stem " + labels[s.TreeId]);
                string id = s.TreeId;
                var nearest = cover.MinBy(c => DistanceM(c, s))!;
                var mark = stems.Where(c => c.IsDesignated).MinBy(c => DistanceM(c, s));
                var reason = s.IsDesignated ? "crop" : s.IsQueuedForFell ? "fell" : s.IsHabitat ? "habitat/structure" :
                    !IsFallbackEligible(s) ? "suppressed" : mark != null && WithinMarkedFloor(s.XM, s.ZM, mark.XM, mark.ZM) ? "locked" :
                    selection.IsCandidate(id) ? "suggested" : selection.StrongerNeighbourIds.TryGetValue(id, out var stronger)
                    ? "weaker than " + labels[stronger] : selection.PocketDropReasons.TryGetValue(id, out var drop)
                    ? drop.ToString() : "fallback";
                string marked = mark == null ? "-" : $"{labels[mark.TreeId]} {DistanceM(mark, s):F2}";
                Console.WriteLine($"{labels[id]} {s.XM:F2} {s.ZM:F2} {s.DbhCm:F2} {s.Quality} {s.Vigor} {reason} | {labels[nearest.TreeId]} {DistanceM(nearest, s):F2} | {marked}");
            }
            foreach (var run in selection.RackGapRuns.Where(r => r.StemIds.Contains(centre.TreeId)))
                Console.WriteLine(string.Join(",", run.StemIds.Select(i => labels[i])) + " => " + (run.PickedId == null ? "-" : labels[run.PickedId]));
        }
    }
}
