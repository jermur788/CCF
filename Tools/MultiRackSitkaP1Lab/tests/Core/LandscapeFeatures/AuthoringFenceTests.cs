using SitkaP1.Core.LandscapeFeatures.Authoring;
using static SitkaP1.Core.LandscapeFeatures.Tests.AuthoringFixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.Fixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.TestRunner;

namespace SitkaP1.Core.LandscapeFeatures.Tests;

/// <summary>Fences, gate openings, stiles, extraction racks, dependants and bad input in the authoring layer.</summary>
internal static class AuthoringFenceTests
{
    private const string Fences = "authoring-fences";
    private const string Racks = "authoring-racks";
    private const string Dependants = "authoring-dependants";
    private const string Robust = "authoring-robustness";

    private static RackCentrelineInput NorthSouthRack() => new("R-01", new[] { P(50, -10), P(50, 90) }, 4.0);

    private static FenceRequest Stock(params LandPoint[] points) => new(points, false, LandscapeFenceKind.StockFence);

    public static void Register()
    {
        RegisterFences();
        RegisterRacks();
        RegisterDependants();
        RegisterRobustness();
    }

    private static void RegisterFences()
    {
        Add(Fences, "stock and deer fences: locked heights, 4.0 m bay metadata, open or closed", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            FenceFeature stock = Accept(planner.AddFence(LandscapeFeatureLayout.Empty, Stock(P(10, 10), P(90, 10), P(90, 15))), "stock fence").Fences[0];
            Eq("FEN-001", stock.Id, "fence id");
            Eq(1.15, stock.HeightM, "stock height (locked art-pack value)");
            Eq(LandscapeFenceStatus.Intact, stock.Status, "default status");
            SeqEq(new[] { "0:80:20:0", "1:5:1:1" }, stock.GetBays().Select(b => $"{b.SegmentIndex}:{b.LengthM}:{b.FullBays}:{b.RemainderM}"), "bays");
            FenceFeature deer = Accept(planner.AddFence(LandscapeFeatureLayout.Empty,
                new FenceRequest(new[] { P(10, 10), P(90, 10), P(90, 70) }, true, LandscapeFenceKind.DeerFence, LandscapeFenceStatus.Planned)), "closed deer fence").Fences[0];
            Eq(1.90, deer.HeightM, "deer height (locked art-pack value)");
            Eq(3, deer.SegmentCount, "closing segment counted");
            Eq(LandscapeFenceStatus.Planned, deer.Status, "planned status kept");
        });

        Add(Fences, "fence refusals: too few points, non-finite, zero-length, self-intersecting, outside the woodland, unknown kind", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            LandscapeFeatureLayout e = LandscapeFeatureLayout.Empty;
            Refused(planner.AddFence(e, Stock(P(10, 10))), PlacementReasonCode.TooFewPoints, "one point");
            Refused(planner.AddFence(e, new FenceRequest(new[] { P(10, 10), P(20, 10) }, true, LandscapeFenceKind.StockFence)), PlacementReasonCode.TooFewPoints, "closed with two points");
            Refused(planner.AddFence(e, Stock(P(10, 10), P(double.NaN, 10))), PlacementReasonCode.NonFiniteValue, "NaN");
            Refused(planner.AddFence(e, Stock(P(10, 10), P(10, 10), P(20, 10))), PlacementReasonCode.ZeroLengthSegment, "repeated point");
            Refused(planner.AddFence(e, Stock(P(10, 10), P(60, 60), P(60, 10), P(10, 60))), PlacementReasonCode.SelfIntersecting, "open fence crossing itself");
            Refused(planner.AddFence(e, new FenceRequest(new[] { P(10, 10), P(60, 60), P(60, 10), P(10, 60) }, true, LandscapeFenceKind.DeerFence)), PlacementReasonCode.SelfIntersecting, "bow-tie ring");
            Refused(planner.AddFence(e, Stock(P(10, 10), P(110, 10))), PlacementReasonCode.OutsideWoodland, "vertex outside");
            Accept(planner.AddFence(e, Stock(P(0, 10), P(100, 10))), "vertices on the edge count as inside");
            Refused(planner.AddFence(e, new FenceRequest(new[] { P(10, 10), P(20, 10) }, false, (LandscapeFenceKind)7)), PlacementReasonCode.InvalidEnumValue, "unknown kind");
            Refused(planner.AddFence(e, new FenceRequest(new[] { P(10, 10), P(20, 10) }, false, LandscapeFenceKind.StockFence, (LandscapeFenceStatus)9)), PlacementReasonCode.InvalidEnumValue, "unknown status");
            var lPlanner = new LandscapeFeaturePlanner(LShape());
            Refused(lPlanner.AddFence(e, Stock(P(45, 60), P(95, 35))), PlacementReasonCode.OutsideWoodland, "segment through the missing corner");
        });

        Add(Fences, "gate on a fence snaps to the nearest segment, lines up with it and records a 4.0 m opening", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            LandscapeFeatureLayout layout = Accept(planner.AddFence(LandscapeFeatureLayout.Empty, Stock(P(10, 10), P(90, 10))), "fence");
            LandscapePlacementResult r = planner.AddEntryGate(layout, new EntryGateRequest(P(30, 10.6), 17.0, EntryGateState.Closed, "FEN-001"));
            LandscapeFeatureLayout gated = Accept(r, "gate");
            EntryGateFeature gate = gated.EntryGates.Single();
            FenceGateOpening opening = gated.Fences[0].GateOpenings.Single();
            Eq("GAT-001", gate.Id, "gate id");
            ApproxEq(30.0, gate.Position.X, 1e-9, "snapped x");
            ApproxEq(10.0, gate.Position.Z, 1e-9, "snapped onto the fence");
            ApproxEq(90.0, gate.BearingDeg, 1e-9, "follows the fence, not the requested bearing");
            Eq(4.0, gate.ClearOpeningM, "4.0 m clear opening");
            Eq("OPN-001", opening.Id, "opening id");
            Eq("GAT-001", opening.GateId, "opening holds the gate");
            ApproxEq(20.0, opening.CentreStationM, 1e-9, "station along the segment");
            EntryGateFeature nearEnd = Accept(planner.AddEntryGate(layout, new EntryGateRequest(P(11, 10.2), 0.0, EntryGateState.Open, "FEN-001")), "gate by the corner").EntryGates.Single();
            ApproxEq(12.0, nearEnd.Position.X, 1e-9, "slid along so the whole opening fits");
            Eq(EntryGateState.Open, nearEnd.State, "state kept");
        });

        Add(Fences, "gate and stile refusals: off the fence, wider than the segment, overlapping", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            LandscapeFeatureLayout layout = Accept(planner.AddFence(LandscapeFeatureLayout.Empty, Stock(P(10, 10), P(90, 10))), "fence");
            layout = Accept(planner.AddFence(layout, Stock(P(10, 20), P(13, 20), P(13, 40))), "fence with a short segment");
            Refused(planner.AddEntryGate(layout, new EntryGateRequest(P(30, 12), 0.0, EntryGateState.Closed, "FEN-001")), PlacementReasonCode.NotOnFence, "2 m off the fence");
            Refused(planner.AddEntryGate(layout, new EntryGateRequest(P(11.5, 20), 0.0, EntryGateState.Closed, "FEN-002")), PlacementReasonCode.OpeningWiderThanSegment, "3 m segment");
            Refused(planner.AddEntryGate(layout, new EntryGateRequest(P(30, 10), 0.0, EntryGateState.Closed, "FEN-404")), PlacementReasonCode.UnknownFeatureId, "unknown fence");
            LandscapeFeatureLayout gated = Accept(planner.AddEntryGate(layout, new EntryGateRequest(P(30, 10), 0.0, EntryGateState.Closed, "FEN-001")), "gate");
            Refused(planner.AddEntryGate(gated, new EntryGateRequest(P(33, 10), 0.0, EntryGateState.Closed, "FEN-001")), PlacementReasonCode.OpeningsOverlap, "overlapping gate");
            Refused(planner.AddFenceOpening(gated, "FEN-001", P(26.5, 10)), PlacementReasonCode.OpeningsOverlap, "overlapping bare opening");
            Refused(planner.AddStile(gated, "FEN-001", P(30, 10)), PlacementReasonCode.OpeningsOverlap, "stile inside the gate");
            Accept(planner.AddEntryGate(gated, new EntryGateRequest(P(34, 10), 0.0, EntryGateState.Closed, "FEN-001")), "gate touching the first");
            LandscapeFeatureLayout stiled = Accept(planner.AddStile(gated, "FEN-001", P(24, 10.3)), "stile beside the gate");
            PathStile stile = stiled.Fences[0].StilePoints.Single();
            Eq("STL-001", stile.Id, "stile id");
            Eq(1.0, stile.WidthM, "1.0 m stile");
            Refused(planner.AddStile(stiled, "FEN-001", P(24.5, 10)), PlacementReasonCode.OpeningsOverlap, "stile on a stile");
            Refused(planner.AddStile(gated, "FEN-001", P(50, 13)), PlacementReasonCode.NotOnFence, "stile off the fence");
        });

        Add(Fences, "free-standing gate: inside accepted (edge counts), any part outside refused", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            EntryGateFeature g = Accept(planner.AddEntryGate(LandscapeFeatureLayout.Empty, new EntryGateRequest(P(2, 40), 200.0)), "free gate").EntryGates[0];
            ApproxEq(20.0, g.BearingDeg, 1e-9, "bearing folded");
            Eq(null, g.ParentFenceId, "no fence");
            Accept(planner.AddEntryGate(LandscapeFeatureLayout.Empty, new EntryGateRequest(P(0, 40), 0.0)), "on the edge");
            Refused(planner.AddEntryGate(LandscapeFeatureLayout.Empty, new EntryGateRequest(P(1, 40), 90.0)), PlacementReasonCode.OutsideWoodland, "gate line crosses the edge");
            Refused(planner.AddEntryGate(LandscapeFeatureLayout.Empty, new EntryGateRequest(P(120, 40), 0.0)), PlacementReasonCode.OutsideWoodland, "outside");
            Refused(planner.AddEntryGate(LandscapeFeatureLayout.Empty, new EntryGateRequest(P(50, 40), double.PositiveInfinity)), PlacementReasonCode.NonFiniteValue, "infinite bearing");
        });

        Add(Fences, "fence, gates, bare openings and stiles placed in one operation get deterministic ids", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            LandscapeFeatureLayout layout = Accept(planner.AddFence(LandscapeFeatureLayout.Empty, new FenceRequest(
                new[] { P(10, 10), P(90, 10), P(90, 70) }, false, LandscapeFenceKind.DeerFence, LandscapeFenceStatus.Intact,
                new[] { new FenceGateRequest(P(30, 10)), new FenceGateRequest(P(90, 40), null), new FenceGateRequest(P(60, 10), EntryGateState.Open) },
                new[] { P(45, 10) })), "fence with everything");
            FenceFeature f = layout.Fences.Single();
            SeqEq(new[] { "OPN-001:0:GAT-001", "OPN-002:1:-", "OPN-003:0:GAT-002" }, f.GateOpenings.Select(o => $"{o.Id}:{o.SegmentIndex}:{o.GateId ?? "-"}"), "openings");
            SeqEq(new[] { "GAT-001:Closed", "GAT-002:Open" }, layout.EntryGates.Select(g => $"{g.Id}:{g.State}"), "gates");
            Eq("STL-001", f.StilePoints.Single().Id, "stile");
            Eq(new LandscapeIdCounters(1, 1, 1, 2, 3, 4, 2), layout.NextIds, "counters");
            Refused(planner.AddFence(LandscapeFeatureLayout.Empty, new FenceRequest(new[] { P(10, 10), P(90, 10) }, false, LandscapeFenceKind.StockFence,
                LandscapeFenceStatus.Intact, new[] { new FenceGateRequest(P(30, 15)) })), PlacementReasonCode.NotOnFence, "gate request off the new fence");
            Refused(planner.AddFence(LandscapeFeatureLayout.Empty, new FenceRequest(new[] { P(10, 10), P(90, 10) }, false, LandscapeFenceKind.StockFence,
                LandscapeFenceStatus.Intact, new[] { new FenceGateRequest(P(30, 10)), new FenceGateRequest(P(32, 10)) })), PlacementReasonCode.OpeningsOverlap, "two overlapping gate requests");
        });
    }

    private static void RegisterRacks()
    {
        Add(Racks, "a fence across an extraction rack is refused unless a 4.0 m opening spans it (placed in the same operation)", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner(NorthSouthRack());
            LandscapePlacementResult blocked = Refused(planner.AddFence(LandscapeFeatureLayout.Empty, Stock(P(10, 20), P(90, 20))), PlacementReasonCode.FenceBlocksRack, "no gate");
            Eq("R-01", blocked.ConflictingFeatureId, "names the rack");
            True(blocked.Message.Contains("extraction rack R-01", StringComparison.Ordinal), "message names the extraction rack");
            Accept(planner.AddFence(LandscapeFeatureLayout.Empty, new FenceRequest(new[] { P(10, 20), P(90, 20) }, false, LandscapeFenceKind.DeerFence,
                LandscapeFenceStatus.Intact, new[] { new FenceGateRequest(P(50, 20)) })), "gate over the rack");
            Accept(planner.AddFence(LandscapeFeatureLayout.Empty, new FenceRequest(new[] { P(10, 20), P(90, 20) }, false, LandscapeFenceKind.DeerFence,
                LandscapeFenceStatus.Planned, new[] { new FenceGateRequest(P(50, 20), null) })), "bare opening over the rack");
            Refused(planner.AddFence(LandscapeFeatureLayout.Empty, new FenceRequest(new[] { P(10, 20), P(90, 20) }, false, LandscapeFenceKind.DeerFence,
                LandscapeFenceStatus.Planned)), PlacementReasonCode.FenceBlocksRack, "planned fence is checked too");
        });

        Add(Racks, "the opening may fall short of the rack edge by at most 0.35 m each side", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner(NorthSouthRack());
            FenceRequest With(double gateX) => new(new[] { P(10, 20), P(90, 20) }, false, LandscapeFenceKind.StockFence, LandscapeFenceStatus.Intact, new[] { new FenceGateRequest(P(gateX, 20)) });
            Accept(planner.AddFence(LandscapeFeatureLayout.Empty, With(50.3)), "0.30 m short");
            Accept(planner.AddFence(LandscapeFeatureLayout.Empty, With(49.65)), "0.35 m short");
            Refused(planner.AddFence(LandscapeFeatureLayout.Empty, With(50.4)), PlacementReasonCode.FenceBlocksRack, "0.40 m short");
            Refused(planner.AddFence(LandscapeFeatureLayout.Empty, With(56)), PlacementReasonCode.FenceBlocksRack, "gate beside the rack");
        });

        Add(Racks, "off-square crossing at 20 degrees fits one gate; at 45 degrees the stretch is too long; a fence along a rack is refused", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner(NorthSouthRack());
            double t20 = Math.Tan(20.0 * Math.PI / 180.0);
            LandPoint crossing = P(50, 20 + 40 * t20);
            Accept(planner.AddFence(LandscapeFeatureLayout.Empty, new FenceRequest(new[] { P(10, 20), P(90, 20 + 80 * t20) }, false, LandscapeFenceKind.StockFence,
                LandscapeFenceStatus.Intact, new[] { new FenceGateRequest(crossing) })), "20 degrees off square, gate centred");
            Refused(planner.AddFence(LandscapeFeatureLayout.Empty, new FenceRequest(new[] { P(20, 10), P(80, 70) }, false, LandscapeFenceKind.StockFence,
                LandscapeFenceStatus.Intact, new[] { new FenceGateRequest(P(50, 40)) })), PlacementReasonCode.FenceRunsAlongRack, "45 degrees: 5.66 m inside the rack");
            Refused(planner.AddFence(LandscapeFeatureLayout.Empty, Stock(P(10, 20), P(50, 25), P(90, 20))), PlacementReasonCode.FenceCornerInRack, "corner inside the rack");
            var shortRack = new RackCentrelineInput("R-02", new[] { P(50, 30), P(50, 60) }, 4.0);
            Refused(RectPlanner(shortRack).AddFence(LandscapeFeatureLayout.Empty, Stock(P(50, 10), P(50, 75))), PlacementReasonCode.FenceRunsAlongRack, "fence running along inside the rack");
        });
    }

    private static void RegisterDependants()
    {
        Add(Dependants, "a stream with a footbridge cannot be removed or moved out from under it; small moves are fine", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = RectWithStream();
            layout = Accept(planner.AddWalkingPath(layout, new[] { P(50, -5), P(50, 85) }), "path");
            layout = Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), 0.0, null, "PTH-001")), "bridge");
            LandscapePlacementResult remove = Refused(planner.RemoveStream(layout, "STR-001"), PlacementReasonCode.HasDependants, "remove stream");
            Eq("BRG-001", remove.ConflictingFeatureId, "names the bridge");
            LandscapePlacementResult move = Refused(planner.MoveStream(layout, "STR-001", new[] { P(-10, 50), P(110, 50) }), PlacementReasonCode.BreaksDependant, "move stream away");
            Eq("BRG-001", move.ConflictingFeatureId, "names the stranded bridge");
            True(move.Message.Contains("BRG-001", StringComparison.Ordinal) && move.Message.Contains("dry ground", StringComparison.Ordinal), "clear message: " + move.Message);
            Accept(planner.MoveStream(layout, "STR-001", new[] { P(-10, 40.3), P(110, 40.3) }), "small move keeps the bridge valid");
            Refused(planner.RemoveWalkingPath(layout, "PTH-001"), PlacementReasonCode.HasDependants, "remove carried path");
            Refused(planner.MoveWalkingPath(layout, "PTH-001", new[] { P(70, -5), P(70, 85) }), PlacementReasonCode.BreaksDependant, "move carried path away");
            LandscapeFeatureLayout noBridge = Accept(planner.RemoveFootbridge(layout, "BRG-001"), "remove bridge");
            Accept(planner.RemoveStream(noBridge, "STR-001"), "then the stream");
        });

        Add(Dependants, "removed ids are never handed out again", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = RectWithStream();
            LandscapeFeatureLayout removed = Accept(planner.RemoveStream(layout, "STR-001"), "remove");
            LandscapePlacementResult again = planner.AddStream(removed, new[] { P(-10, 20), P(110, 20) });
            Accept(again, "new stream");
            Eq("STR-002", again.FeatureId, "a fresh id");
            Eq(3, again.Layout!.NextIds.Stream, "counter keeps rising");
            Refused(planner.RemoveStream(removed, "STR-001"), PlacementReasonCode.UnknownFeatureId, "old id is gone");
        });

        Add(Dependants, "fences with gates, gates that keep a rack open and openings with gates are protected", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner(NorthSouthRack());
            LandscapeFeatureLayout layout = Accept(planner.AddFence(LandscapeFeatureLayout.Empty, new FenceRequest(new[] { P(10, 20), P(90, 20) }, false,
                LandscapeFenceKind.DeerFence, LandscapeFenceStatus.Intact, new[] { new FenceGateRequest(P(50, 20)) }, new[] { P(20, 20) })), "fence with rack gate");
            Refused(planner.RemoveFence(layout, "FEN-001"), PlacementReasonCode.HasDependants, "remove fence holding a gate");
            Refused(planner.MoveFence(layout, "FEN-001", new[] { P(10, 25), P(90, 25) }, false), PlacementReasonCode.HasDependants, "reshape fence with openings");
            LandscapePlacementResult removeGate = Refused(planner.RemoveEntryGate(layout, "GAT-001"), PlacementReasonCode.BreaksDependant, "remove the rack gate");
            True(removeGate.Message.Contains("extraction rack R-01", StringComparison.Ordinal), "says which rack: " + removeGate.Message);
            Refused(planner.MoveEntryGate(layout, "GAT-001", P(70, 20), 0.0), PlacementReasonCode.BreaksDependant, "slide the rack gate off the rack");
            Accept(planner.MoveEntryGate(layout, "GAT-001", P(50.2, 20), 0.0), "small slide keeps the rack open");
            Refused(planner.RemoveFenceOpening(layout, "OPN-001"), PlacementReasonCode.HasDependants, "opening still holds a gate");
            LandscapeFeatureLayout open = Accept(planner.SetEntryGateState(layout, "GAT-001", EntryGateState.Open), "open the gate");
            Eq(EntryGateState.Open, open.EntryGates[0].State, "gate open");
            LandscapeFeatureLayout noStile = Accept(planner.RemoveStile(layout, "STL-001"), "remove the stile");
            Eq(0, noStile.Fences[0].StilePoints.Count, "stile gone");

            LandscapeFeatureLayout bare = Accept(planner.AddFence(LandscapeFeatureLayout.Empty, new FenceRequest(new[] { P(10, 20), P(90, 20) }, false,
                LandscapeFenceKind.StockFence, LandscapeFenceStatus.Intact, new[] { new FenceGateRequest(P(50, 20), null) })), "bare rack opening");
            Refused(planner.RemoveFenceOpening(bare, "OPN-001"), PlacementReasonCode.BreaksDependant, "closing the bare rack opening");
            LandscapeFeatureLayout freeGate = Accept(planner.AddEntryGate(bare, new EntryGateRequest(P(20, 50), 0.0)), "free gate");
            Accept(planner.RemoveEntryGate(freeGate, "GAT-001"), "free gate removal");
            Accept(planner.RemoveFence(Accept(planner.AddFence(LandscapeFeatureLayout.Empty, new FenceRequest(new[] { P(10, 30), P(40, 30) }, false,
                LandscapeFenceKind.StockFence, LandscapeFenceStatus.Intact, null, new[] { P(20, 30) })), "fence with a stile"), "FEN-001"), "a fence with only a stile can go");
        });
    }

    private static void RegisterRobustness()
    {
        Add(Robust, "null layout, null requests and unknown or empty ids are refused, never thrown", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            LandscapeFeatureLayout e = LandscapeFeatureLayout.Empty;
            Refused(planner.AddStream(null, new[] { P(0, 0), P(10, 0) }), PlacementReasonCode.MissingLayout, "null layout");
            Refused(planner.RemoveFence(null, "FEN-001"), PlacementReasonCode.MissingLayout, "null layout remove");
            Refused(planner.ValidateLayout(null), PlacementReasonCode.MissingLayout, "validate null");
            Refused(planner.AddFence(e, null), PlacementReasonCode.MissingRequest, "null fence request");
            Refused(planner.AddEntryGate(e, null), PlacementReasonCode.MissingRequest, "null gate request");
            Refused(planner.AddFence(e, new FenceRequest(new[] { P(10, 10), P(90, 10) }, false, LandscapeFenceKind.StockFence, LandscapeFenceStatus.Intact, new FenceGateRequest[] { null! })), PlacementReasonCode.MissingRequest, "null gate entry");
            foreach (LandscapePlacementResult r in new[]
            {
                planner.MoveStream(e, "STR-404", new[] { P(0, 0), P(1, 0) }), planner.RemoveStream(e, null), planner.MoveWalkingPath(e, "", null),
                planner.RemoveWalkingPath(e, "PTH-001"), planner.MoveFootbridge(e, "BRG-001", P(0, 0), 0), planner.RemoveFootbridge(e, null),
                planner.MoveFence(e, "FEN-001", null, false), planner.SetFenceStatus(e, "FEN-001", LandscapeFenceStatus.Breached), planner.RemoveFence(e, "x"),
                planner.AddFenceOpening(e, "FEN-001", P(0, 0)), planner.RemoveFenceOpening(e, "OPN-001"), planner.AddStile(e, null, P(0, 0)),
                planner.RemoveStile(e, "STL-001"), planner.MoveEntryGate(e, "GAT-001", P(0, 0), 0), planner.SetEntryGateState(e, "GAT-001", EntryGateState.Open),
                planner.RemoveEntryGate(e, "GAT-001"),
            })
            {
                Refused(r, PlacementReasonCode.UnknownFeatureId, "unknown id");
            }
        });

        Add(Robust, "undefined enum values and non-finite numbers are refused", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            LandscapeFeatureLayout layout = Accept(planner.AddFence(LandscapeFeatureLayout.Empty, Stock(P(10, 10), P(90, 10))), "fence");
            layout = Accept(planner.AddEntryGate(layout, new EntryGateRequest(P(30, 10), 0.0, EntryGateState.Closed, "FEN-001")), "gate");
            Refused(planner.SetFenceStatus(layout, "FEN-001", (LandscapeFenceStatus)99), PlacementReasonCode.InvalidEnumValue, "fence status 99");
            Refused(planner.SetEntryGateState(layout, "GAT-001", (EntryGateState)99), PlacementReasonCode.InvalidEnumValue, "gate state 99");
            Refused(planner.AddEntryGate(layout, new EntryGateRequest(P(60, 10), 0.0, (EntryGateState)5, "FEN-001")), PlacementReasonCode.InvalidEnumValue, "new gate state 5");
            Refused(planner.AddFence(LandscapeFeatureLayout.Empty, new FenceRequest(new[] { P(10, 10), P(90, 10) }, false, LandscapeFenceKind.StockFence,
                LandscapeFenceStatus.Intact, new[] { new FenceGateRequest(P(30, 10), (EntryGateState)3) })), PlacementReasonCode.InvalidEnumValue, "gate request state 3");
            Refused(planner.AddEntryGate(layout, new EntryGateRequest(P(double.NaN, 10), 0.0, EntryGateState.Closed, "FEN-001")), PlacementReasonCode.NonFiniteValue, "NaN gate position");
            Refused(planner.AddStile(layout, "FEN-001", P(60, double.NegativeInfinity)), PlacementReasonCode.NonFiniteValue, "infinite stile position");
            Refused(planner.MoveFootbridge(Accept(RectWithStream().Planner.AddFootbridge(RectWithStream().Layout, new FootbridgeRequest("STR-001", P(50, 40), 0)), "bridge"),
                "BRG-001", P(50, double.NaN), 0), PlacementReasonCode.NonFiniteValue, "NaN bridge move");
        });

        Add(Robust, "a planner with no boundary or unusable racks refuses everything and its queries stay safe", () =>
        {
            var noBoundary = new LandscapeFeaturePlanner(null);
            Refused(noBoundary.AddStream(LandscapeFeatureLayout.Empty, new[] { P(0, 0), P(10, 0) }), PlacementReasonCode.MissingBoundary, "no boundary");
            Eq(0, noBoundary.DetectStreamPathCrossings(LandscapeFeatureLayout.Empty).Count, "no crossings");
            Eq(DeerEnclosureStatus.Unfenced, noBoundary.EvaluateDeerEnclosure(LandscapeFeatureLayout.Empty).Status, "enclosure safe");
            foreach (RackCentrelineInput?[] racks in new[]
            {
                new RackCentrelineInput?[] { null },
                new RackCentrelineInput?[] { new("R-1", new[] { P(0, 0), P(0, 10) }, double.NaN) },
                new RackCentrelineInput?[] { new("R-1", new[] { P(0, 0) }, 4.0) },
                new RackCentrelineInput?[] { new("R-1", new[] { P(0, 0), P(0, 0) }, 4.0) },
                new RackCentrelineInput?[] { new("", new[] { P(0, 0), P(0, 10) }, 4.0) },
                new RackCentrelineInput?[] { new("R-1", null!, 4.0) },
                new RackCentrelineInput?[] { new("R-1", new[] { P(0, 0), P(0, 10) }, 4.0), new("R-1", new[] { P(5, 0), P(5, 10) }, 4.0) },
            })
            {
                Refused(new LandscapeFeaturePlanner(Rect(), racks!).AddWalkingPath(LandscapeFeatureLayout.Empty, new[] { P(10, 10), P(20, 10) }), PlacementReasonCode.InvalidRackInput, "bad rack input");
            }
        });

        Add(Robust, "the input layout is never changed, whatever the planner is asked", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = BuildScenario3();
            string before = LandscapeLayoutSerializer.Serialize(layout);
            planner.AddStream(layout, new[] { P(10, 70), P(60, 70) });
            planner.RemoveFootbridge(layout, "BRG-001");
            planner.RemoveEntryGate(layout, "GAT-001");
            planner.SetFenceStatus(layout, "FEN-001", LandscapeFenceStatus.Breached);
            planner.MoveStream(layout, "STR-001", new[] { P(-10, 60), P(140, 60) });
            planner.AddStile(layout, "FEN-001", P(20, 0));
            planner.DetectStreamPathCrossings(layout);
            Eq(before, LandscapeLayoutSerializer.Serialize(layout), "layout unchanged");
            Accept(planner.ValidateLayout(layout), "still valid");
        });
    }
}
