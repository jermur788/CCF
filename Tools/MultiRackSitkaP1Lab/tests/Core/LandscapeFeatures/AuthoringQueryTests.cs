using SitkaP1.Core.LandscapeFeatures.Authoring;
using static SitkaP1.Core.LandscapeFeatures.Tests.AuthoringFixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.Fixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.TestRunner;

namespace SitkaP1.Core.LandscapeFeatures.Tests;

/// <summary>Tree exclusion and deer-enclosure queries.</summary>
internal static class AuthoringQueryTests
{
    private const string Exclusion = "authoring-exclusion";
    private const string Enclosure = "authoring-enclosure";

    public static void Register()
    {
        RegisterExclusion();
        RegisterEnclosure();
    }

    /// <summary>Rectangle layout: stream along z = 40, path along x = 20 with a footbridge, stock fence at x = 70 with a gate at z = 30.</summary>
    private static LandscapeFeatureLayout ExclusionLayout()
    {
        (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = RectWithStream();
        layout = Accept(planner.AddWalkingPath(layout, new[] { P(20, -5), P(20, 85) }), "path");
        layout = Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(20, 40), 0.0, null, "PTH-001")), "bridge");
        layout = Accept(planner.AddFence(layout, new FenceRequest(new[] { P(70, 10), P(70, 70) }, false, LandscapeFenceKind.StockFence,
            LandscapeFenceStatus.Intact, new[] { new FenceGateRequest(P(70, 30)) })), "fence with gate");
        return layout;
    }

    private static void RegisterExclusion()
    {
        Add(Exclusion, "streams, paths, decks, abutments, fence and gate lines exclude trees (edge-inclusive) with the right reason", () =>
        {
            var s = new LandscapeTreeExclusionService(ExclusionLayout());
            void Reason(double x, double z, TreeExclusionKind kind, string? id)
            {
                TreeExclusionReason r = s.GetExclusionReason(x, z);
                Eq(kind, r.Kind, $"reason at ({x}, {z})");
                Eq(id, r.FeatureId, $"feature at ({x}, {z})");
                Eq(kind != TreeExclusionKind.None, s.IsPointExcludedForTree(x, z), $"agrees at ({x}, {z})");
            }
            Reason(50, 40, TreeExclusionKind.Stream, "STR-001");
            Reason(50, 42, TreeExclusionKind.Stream, "STR-001");
            Reason(50, 42.0001, TreeExclusionKind.None, null);
            Reason(20, 10, TreeExclusionKind.WalkingPath, "PTH-001");
            Reason(20.6, 10, TreeExclusionKind.WalkingPath, "PTH-001");
            Reason(20.61, 10, TreeExclusionKind.None, null);
            Reason(20.65, 42.8, TreeExclusionKind.Footbridge, "BRG-001");
            Reason(20.7, 43.0, TreeExclusionKind.Footbridge, "BRG-001");
            Reason(20.65, 43.01, TreeExclusionKind.None, null);
            Reason(70.25, 50, TreeExclusionKind.Fence, "FEN-001");
            Reason(70.26, 50, TreeExclusionKind.None, null);
            Reason(70.1, 30, TreeExclusionKind.EntryGate, "GAT-001");
            Reason(70.0, 9.75, TreeExclusionKind.Fence, "FEN-001");
            Reason(30, 30, TreeExclusionKind.None, null);
        });

        Add(Exclusion, "wet margin is queryable but never excludes trees", () =>
        {
            var s = new LandscapeTreeExclusionService(ExclusionLayout());
            True(!s.IsInStreamWetMargin(50, 41), "inside the corridor is not wet margin");
            True(s.IsInStreamWetMargin(50, 42.5), "beyond the bank: wet margin");
            True(s.IsInStreamWetMargin(50, 43.5), "outer edge of the margin");
            True(!s.IsInStreamWetMargin(50, 43.6), "beyond the margin");
            True(!s.IsPointExcludedForTree(50, 42.5) && !s.IsPointExcludedForTree(50, 43.5), "trees allowed in the wet margin");
            True(!s.IsInStreamWetMargin(double.NaN, 42.5), "NaN safe");
        });

        Add(Exclusion, "clearance margin widens every footprint; NaN, negative and infinite margins count as zero; NaN points are excluded", () =>
        {
            var s = new LandscapeTreeExclusionService(ExclusionLayout());
            True(s.IsPointExcludedForTree(50, 42.5, 0.5), "0.5 m clearance reaches 42.5");
            True(!s.IsPointExcludedForTree(50, 42.5, 0.4), "0.4 m does not");
            True(s.IsPointExcludedForTree(70.6, 50, 0.35), "fence clearance");
            foreach (double bad in new[] { -1.0, double.NaN, double.PositiveInfinity, double.NegativeInfinity })
            {
                True(!s.IsPointExcludedForTree(50, 42.5, bad), $"margin {bad} acts as zero");
            }
            True(s.IsPointExcludedForTree(double.NaN, 10), "NaN x excluded");
            True(s.IsPointExcludedForTree(10, double.PositiveInfinity), "infinite z excluded");
            Eq(TreeExclusionKind.InvalidPosition, s.GetExclusionReason(double.NaN, 10).Kind, "NaN reason");
            True(!new LandscapeTreeExclusionService(null).IsPointExcludedForTree(50, 40), "null layout excludes nothing");
        });

        Add(Exclusion, "IsPointExcludedForTree at margin 0 agrees with GetExclusionReason on a fine grid", () =>
        {
            var s = new LandscapeTreeExclusionService(ExclusionLayout());
            int excluded = 0;
            for (double x = 10; x <= 80; x += 0.25)
            {
                for (double z = 0; z <= 80; z += 0.25)
                {
                    bool a = s.IsPointExcludedForTree(x, z, 0.0);
                    bool b = s.GetExclusionReason(x, z).Kind != TreeExclusionKind.None;
                    if (a != b)
                    {
                        True(false, $"disagree at ({x}, {z})");
                    }
                    excluded += a ? 1 : 0;
                }
            }
            True(excluded > 1000, "grid hits the footprints");
        });

        Add(Exclusion, "FilterStartingTrees keeps the same objects in their original order", () =>
        {
            LandscapeFeatureLayout layout = ExclusionLayout();
            var a = new LandscapeTreeInput("A", 30, 30);
            var inStream = new LandscapeTreeInput("B", 50, 40);
            var c = new LandscapeTreeInput("C", 90, 75);
            var onPath = new LandscapeTreeInput("D", 20, 60);
            var nan = new LandscapeTreeInput("E", double.NaN, 5);
            var f = new LandscapeTreeInput("F", 5, 5, IsAlive: false);
            IReadOnlyList<LandscapeTreeInput> kept = LandscapeTreeExclusionService.FilterStartingTrees(new[] { c, inStream, null, a, onPath, nan, f }, layout);
            Eq(3, kept.Count, "three survivors");
            True(ReferenceEquals(kept[0], c) && ReferenceEquals(kept[1], a) && ReferenceEquals(kept[2], f), "same objects, original order");
            Eq(0, LandscapeTreeExclusionService.FilterStartingTrees(null, layout).Count, "null list");
            Eq(2, LandscapeTreeExclusionService.FilterStartingTrees(new[] { a, inStream }, null).Count, "null layout keeps all");
        });

        Add(Exclusion, "FindConflictingStandingTrees lists exactly the living trees in a proposed footprint and changes nothing", () =>
        {
            LandscapeFeatureLayout layout = ExclusionLayout();
            var trees = new List<LandscapeTreeInput?>
            {
                new("T1", 50, 39), new("T2", 50, 41.9, IsAlive: false), new("T3", 50, 45), null, new("T4", 20.65, 42.8),
                new("T5", double.NaN, 40), new("T6", 69.9, 30), new("T7", 80, 41),
            };
            string snapshot = string.Join(";", trees.Select(t => t?.ToString() ?? "null"));
            SeqEq(new[] { "T1", "T7" }, LandscapeTreeExclusionService.FindConflictingStandingTrees(trees, layout.Streams[0]), "stream");
            SeqEq(new[] { "T4" }, LandscapeTreeExclusionService.FindConflictingStandingTrees(trees, layout.Footbridges[0]), "bridge abutment");
            SeqEq(new[] { "T6" }, LandscapeTreeExclusionService.FindConflictingStandingTrees(trees, layout.EntryGates[0]), "gate");
            SeqEq(new[] { "T6" }, LandscapeTreeExclusionService.FindConflictingStandingTrees(trees, layout.Fences[0]), "fence line");
            SeqEq(Array.Empty<string>(), LandscapeTreeExclusionService.FindConflictingStandingTrees(trees, null), "no feature");
            SeqEq(Array.Empty<string>(), LandscapeTreeExclusionService.FindConflictingStandingTrees(null, layout.Paths[0]), "no trees");
            Eq(snapshot, string.Join(";", trees.Select(t => t?.ToString() ?? "null")), "input unchanged");
        });
    }

    private static LandscapeFeatureLayout AddFences(LandscapeFeaturePlanner planner, params FenceRequest[] fences)
    {
        LandscapeFeatureLayout layout = LandscapeFeatureLayout.Empty;
        foreach (FenceRequest f in fences)
        {
            layout = Accept(planner.AddFence(layout, f), "enclosure fence");
        }
        return layout;
    }

    private static readonly LandPoint[] RectRing = { P(0, 0), P(100, 0), P(100, 80), P(0, 80) };

    private static FenceRequest Deer(bool closed, LandscapeFenceStatus status, params LandPoint[] points) =>
        new(points, closed, LandscapeFenceKind.DeerFence, status);

    private static void RegisterEnclosure()
    {
        Add(Enclosure, "unfenced: no fences, stock fence only, or planned deer fence only", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            Eq(DeerEnclosureStatus.Unfenced, planner.EvaluateDeerEnclosure(LandscapeFeatureLayout.Empty).Status, "empty");
            Eq(DeerEnclosureStatus.Unfenced, planner.EvaluateDeerEnclosure(AddFences(planner, new FenceRequest(RectRing, true, LandscapeFenceKind.StockFence))).Status, "stock perimeter");
            Eq(DeerEnclosureStatus.Unfenced, planner.EvaluateDeerEnclosure(AddFences(planner, Deer(true, LandscapeFenceStatus.Planned, RectRing))).Status, "planned deer perimeter");
            Eq(DeerEnclosureStatus.Unfenced, LandscapeDeerEnclosure.Evaluate(null, Rect()).Status, "null layout");
        });

        Add(Enclosure, "partial: deer fence on two sides, an inner closed ring, or a planned run completing the loop", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            Eq(DeerEnclosureStatus.PartiallyFenced, planner.EvaluateDeerEnclosure(AddFences(planner, Deer(false, LandscapeFenceStatus.Intact, P(0, 80), P(0, 0), P(100, 0)))).Status, "two sides");
            Eq(DeerEnclosureStatus.PartiallyFenced, planner.EvaluateDeerEnclosure(AddFences(planner, Deer(true, LandscapeFenceStatus.Intact, P(20, 20), P(80, 20), P(80, 60), P(20, 60)))).Status, "inner ring");
            Eq(DeerEnclosureStatus.PartiallyFenced, planner.EvaluateDeerEnclosure(AddFences(planner,
                Deer(false, LandscapeFenceStatus.Intact, P(0, 80), P(0, 0), P(100, 0)),
                Deer(false, LandscapeFenceStatus.Planned, P(100, 0), P(100, 80), P(0, 80)))).Status, "planned half");
            Eq(DeerEnclosureStatus.PartiallyFenced, planner.EvaluateDeerEnclosure(AddFences(planner,
                Deer(false, LandscapeFenceStatus.Intact, P(0, 80), P(0, 0), P(100, 0)),
                new FenceRequest(new[] { P(100, 0), P(100, 80), P(0, 80) }, false, LandscapeFenceKind.StockFence))).Status, "stock half never counts");
        });

        Add(Enclosure, "protected: one closed perimeter fence, or separate runs joined end to end within 0.5 m", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            DeerEnclosureResult ring = planner.EvaluateDeerEnclosure(AddFences(planner, Deer(true, LandscapeFenceStatus.Intact, RectRing)));
            Eq(DeerEnclosureStatus.EnclosedProtected, ring.Status, "closed ring");
            SeqEq(new[] { "FEN-001" }, ring.LoopFenceIds, "loop fence");
            DeerEnclosureResult runs = planner.EvaluateDeerEnclosure(AddFences(planner,
                Deer(false, LandscapeFenceStatus.Intact, P(0.3, 0), P(100, 0)),
                Deer(false, LandscapeFenceStatus.Intact, P(100, 0.3), P(100, 80)),
                Deer(false, LandscapeFenceStatus.Intact, P(99.7, 80), P(0, 80)),
                Deer(false, LandscapeFenceStatus.Intact, P(0, 79.7), P(0, 0))));
            Eq(DeerEnclosureStatus.EnclosedProtected, runs.Status, "four joined runs");
            SeqEq(new[] { "FEN-001", "FEN-002", "FEN-003", "FEN-004" }, runs.LoopFenceIds, "loop runs");
            Eq(DeerEnclosureStatus.PartiallyFenced, planner.EvaluateDeerEnclosure(AddFences(planner,
                Deer(false, LandscapeFenceStatus.Intact, P(0.8, 0), P(100, 0), P(100, 80), P(0, 80), P(0, 0)))).Status, "0.8 m gap does not join");
            Eq(DeerEnclosureStatus.EnclosedProtected, planner.EvaluateDeerEnclosure(AddFences(planner,
                Deer(false, LandscapeFenceStatus.Intact, P(0.4, 0), P(100, 0), P(100, 80), P(0, 80), P(0, 0)))).Status, "one run closing on itself within 0.5 m");
        });

        Add(Enclosure, "the loop must follow the whole perimeter within about 2 m", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            Eq(DeerEnclosureStatus.EnclosedProtected, planner.EvaluateDeerEnclosure(AddFences(planner,
                Deer(true, LandscapeFenceStatus.Intact, P(1.2, 1.2), P(98.8, 1.2), P(98.8, 78.8), P(1.2, 78.8)))).Status, "1.2 m inside (corners 1.7 m away)");
            Eq(DeerEnclosureStatus.PartiallyFenced, planner.EvaluateDeerEnclosure(AddFences(planner,
                Deer(true, LandscapeFenceStatus.Intact, P(1.5, 1.5), P(98.5, 1.5), P(98.5, 78.5), P(1.5, 78.5)))).Status, "1.5 m inside leaves the corners 2.12 m away");
            Eq(DeerEnclosureStatus.PartiallyFenced, planner.EvaluateDeerEnclosure(AddFences(planner,
                Deer(true, LandscapeFenceStatus.Intact, P(2.5, 2.5), P(97.5, 2.5), P(97.5, 77.5), P(2.5, 77.5)))).Status, "2.5 m inside");
            Eq(DeerEnclosureStatus.PartiallyFenced, planner.EvaluateDeerEnclosure(AddFences(planner,
                Deer(true, LandscapeFenceStatus.Intact, P(0, 0), P(100, 0), P(100, 80), P(50, 70), P(0, 80)))).Status, "cuts 10 m in on one side");
        });

        Add(Enclosure, "breach, open gate or empty opening on the loop means not protected; closed gates and stiles keep protection", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            DeerEnclosureResult breached = planner.EvaluateDeerEnclosure(AddFences(planner, Deer(true, LandscapeFenceStatus.Breached, RectRing)));
            Eq(DeerEnclosureStatus.EnclosedButGateOpenOrBreached, breached.Status, "breached");
            SeqEq(new[] { "FEN-001" }, breached.ProblemIds, "breach named");
            FenceRequest WithGate(EntryGateState? state) => new(RectRing, true, LandscapeFenceKind.DeerFence, LandscapeFenceStatus.Intact,
                new[] { new FenceGateRequest(P(50, 0), state) }, new[] { P(0, 40) });
            Eq(DeerEnclosureStatus.EnclosedProtected, planner.EvaluateDeerEnclosure(AddFences(planner, WithGate(EntryGateState.Closed))).Status, "closed gate and a stile");
            DeerEnclosureResult open = planner.EvaluateDeerEnclosure(AddFences(planner, WithGate(EntryGateState.Open)));
            Eq(DeerEnclosureStatus.EnclosedButGateOpenOrBreached, open.Status, "open gate");
            SeqEq(new[] { "GAT-001" }, open.ProblemIds, "open gate named");
            DeerEnclosureResult gap = planner.EvaluateDeerEnclosure(AddFences(planner, WithGate(null)));
            Eq(DeerEnclosureStatus.EnclosedButGateOpenOrBreached, gap.Status, "opening with no gate");
            SeqEq(new[] { "OPN-001" }, gap.ProblemIds, "empty opening named");
            LandscapeFeatureLayout closedThenOpened = Accept(planner.SetEntryGateState(AddFences(planner, WithGate(EntryGateState.Closed)), "GAT-001", EntryGateState.Open), "open it");
            Eq(DeerEnclosureStatus.EnclosedButGateOpenOrBreached, planner.EvaluateDeerEnclosure(closedThenOpened).Status, "opened later");
        });
    }
}
