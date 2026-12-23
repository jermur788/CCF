using SitkaP1.Core.LandscapeFeatures.Authoring;
using static SitkaP1.Core.LandscapeFeatures.Tests.AuthoringFixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.Fixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.TestRunner;

namespace SitkaP1.Core.LandscapeFeatures.Tests;

/// <summary>Streams, walking paths, footbridges and crossing detection in the authoring layer.</summary>
internal static class AuthoringPlannerTests
{
    private const string Linear = "authoring-linear";
    private const string Bridges = "authoring-bridges";
    private const string Crossings = "authoring-crossings";

    public static void Register()
    {
        RegisterLinear();
        RegisterBridges();
        RegisterCrossings();
    }

    private static void RegisterLinear()
    {
        Add(Linear, "stream accepted with defaults (4.0 m corridor, 2.2 m channel, 1.5 m wet margin); input layout untouched", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            LandscapePlacementResult r = planner.AddStream(LandscapeFeatureLayout.Empty, new[] { P(10, 40), P(90, 40) });
            LandscapeFeatureLayout layout = Accept(r, "stream");
            Eq("STR-001", r.FeatureId, "first stream id");
            StreamFeature s = layout.Streams.Single();
            Eq(4.0, s.CorridorWidthM, "corridor default");
            ApproxEq(2.2, s.ChannelWidthM, 1e-12, "channel at 4.0 m");
            Eq(1.5, s.WetMarginWidthM, "wet margin default");
            Eq(2, layout.NextIds.Stream, "stream counter advanced");
            Eq(0, LandscapeFeatureLayout.Empty.Streams.Count, "empty layout unchanged");
            ApproxEq(1.1, AuthoringRules.StreamChannelWidthM(2.0), 1e-12, "channel scales down");
            ApproxEq(3.3, AuthoringRules.StreamChannelWidthM(6.0), 1e-12, "channel scales up");
        });

        Add(Linear, "stream refusals: too few points, non-finite, zero-length segment, self-intersecting, sharp bend, sizes out of range", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            LandscapeFeatureLayout e = LandscapeFeatureLayout.Empty;
            Refused(planner.AddStream(e, null), PlacementReasonCode.TooFewPoints, "null centreline");
            Refused(planner.AddStream(e, new[] { P(10, 10) }), PlacementReasonCode.TooFewPoints, "one point");
            Refused(planner.AddStream(e, new[] { P(10, 10), P(double.NaN, 20) }), PlacementReasonCode.NonFiniteValue, "NaN point");
            Refused(planner.AddStream(e, new[] { P(10, 10), P(double.PositiveInfinity, 20) }), PlacementReasonCode.NonFiniteValue, "infinite point");
            Refused(planner.AddStream(e, new[] { P(10, 10), P(10, 10), P(50, 10) }), PlacementReasonCode.ZeroLengthSegment, "zero-length segment");
            Refused(planner.AddStream(e, new[] { P(10, 10), P(60, 60), P(60, 10), P(10, 60) }), PlacementReasonCode.SelfIntersecting, "figure of eight");
            Refused(planner.AddStream(e, new[] { P(10, 10), P(50, 10), P(20, 20) }), PlacementReasonCode.BendTooSharp, "hairpin bend");
            Refused(planner.AddStream(e, new[] { P(10, 40), P(90, 40) }, 1.99), PlacementReasonCode.SizeOutOfRange, "corridor below 2.0");
            Refused(planner.AddStream(e, new[] { P(10, 40), P(90, 40) }, 6.01), PlacementReasonCode.SizeOutOfRange, "corridor above 6.0");
            Refused(planner.AddStream(e, new[] { P(10, 40), P(90, 40) }, double.NaN), PlacementReasonCode.NonFiniteValue, "NaN corridor");
            Refused(planner.AddStream(e, new[] { P(10, 40), P(90, 40) }, null, -0.1), PlacementReasonCode.SizeOutOfRange, "negative wet margin");
            Refused(planner.AddStream(e, new[] { P(10, 40), P(90, 40) }, null, 5.1), PlacementReasonCode.SizeOutOfRange, "wet margin above 5.0");
            Accept(planner.AddStream(e, new[] { P(10, 40), P(90, 40) }, 2.0), "corridor 2.0");
            Accept(planner.AddStream(e, new[] { P(10, 40), P(90, 40) }, 6.0), "corridor 6.0");
        });

        Add(Linear, "stream and path centrelines are clipped to the woodland (several pieces on a concave edge); wholly outside is refused", () =>
        {
            var planner = new LandscapeFeaturePlanner(UShape());
            LandscapeFeatureLayout layout = Accept(planner.AddStream(LandscapeFeatureLayout.Empty, new[] { P(-10, 50), P(110, 50) }), "stream across the U");
            List<List<LandPoint>> pieces = StripGeometry.ClipPolyline(layout.Streams[0].Centreline, planner.Boundary!);
            Eq(2, pieces.Count, "two clipped pieces across the notch");
            ApproxEq(60.0, pieces.Sum(LandMath.PolylineLength), 1e-9, "inside length 2 x 30 m");
            Refused(planner.AddStream(LandscapeFeatureLayout.Empty, new[] { P(40, 50), P(60, 50) }), PlacementReasonCode.NothingInsideWoodland, "stream only in the notch");
            Refused(planner.AddWalkingPath(LandscapeFeatureLayout.Empty, new[] { P(-20, -5), P(-5, -20) }), PlacementReasonCode.NothingInsideWoodland, "path outside");
            Accept(planner.AddWalkingPath(LandscapeFeatureLayout.Empty, new[] { P(-5, 10), P(105, 10) }), "path running past both edges");
        });

        Add(Linear, "walking path: 1.2 m default, 0.8-2.0 m range, never a machine route", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            LandscapeFeatureLayout e = LandscapeFeatureLayout.Empty;
            LandscapePlacementResult r = planner.AddWalkingPath(e, new[] { P(20, -5), P(20, 85) });
            WalkingPathFeature path = Accept(r, "path").Paths.Single();
            Eq("PTH-001", path.Id, "path id");
            Eq(1.2, path.WidthM, "default width");
            Eq(false, path.IsMachineRoute, "not a machine route");
            Accept(planner.AddWalkingPath(e, new[] { P(20, -5), P(20, 85) }, 0.8), "0.8 m");
            Accept(planner.AddWalkingPath(e, new[] { P(20, -5), P(20, 85) }, 2.0), "2.0 m");
            Refused(planner.AddWalkingPath(e, new[] { P(20, -5), P(20, 85) }, 0.79), PlacementReasonCode.SizeOutOfRange, "0.79 m");
            Refused(planner.AddWalkingPath(e, new[] { P(20, -5), P(20, 85) }, 2.01), PlacementReasonCode.SizeOutOfRange, "2.01 m");
            Refused(planner.AddWalkingPath(e, new[] { P(10, 10), P(60, 60), P(60, 10), P(10, 60) }), PlacementReasonCode.SelfIntersecting, "self-crossing path");
        });

        Add(Linear, "streams may not cross or share banks; paths may cross streams and each other", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = RectWithStream();
            Refused(planner.AddStream(layout, new[] { P(50, -5), P(50, 85) }), PlacementReasonCode.StreamsOverlap, "crossing stream");
            Refused(planner.AddStream(layout, new[] { P(-5, 43.9), P(105, 43.9) }), PlacementReasonCode.StreamsOverlap, "stream sharing a bank");
            Accept(planner.AddStream(layout, new[] { P(-5, 44), P(105, 44) }), "stream exactly touching banks");
            layout = Accept(planner.AddWalkingPath(layout, new[] { P(30, -5), P(30, 85) }), "path over stream");
            Accept(planner.AddWalkingPath(layout, new[] { P(-5, 20), P(105, 20) }), "path crossing a path");
        });
    }

    private static void RegisterBridges()
    {
        Add(Bridges, "square footbridge on the stream accepted; centre tolerance 0.5 m; dry ground refused", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = RectWithStream();
            LandscapeFeatureLayout ok = Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), 0.0)), "square bridge");
            FootbridgeFeature b = ok.Footbridges.Single();
            Eq("BRG-001", b.Id, "bridge id");
            Eq(4.0, b.SpanM, "default span");
            Eq(1.4, b.DeckWidthM, "deck width");
            Eq(2, b.AbutmentFootprints.Count, "two abutments");
            Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40.5), 0.0)), "0.5 m off centre");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 41.0), 0.0)), PlacementReasonCode.BridgeNotOverStream, "1 m off centre");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 60), 0.0)), PlacementReasonCode.BridgeNotOverStream, "dry ground");
        });

        Add(Bridges, "bearing must be within 35 degrees of square to the local stream direction", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = RectWithStream();
            foreach (double bearing in new[] { 0.0, 30.0, 35.0, 145.0, 180.0, -35.0, 360.0 })
            {
                Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), bearing)), $"bearing {bearing}");
            }
            foreach (double bearing in new[] { 36.0, 144.0, 90.0, -36.0 })
            {
                Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), bearing)), PlacementReasonCode.BridgeTooSkewed, $"bearing {bearing}");
            }
            LandscapeFeatureLayout folded = Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), -30.0)), "folded");
            ApproxEq(150.0, folded.Footbridges[0].BearingDeg, 1e-9, "bearing folded into [0, 180)");
        });

        Add(Bridges, "abutments sit outside the active channel, skewed decks included; span range 3.5-4.5 m", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = RectWithStream();
            foreach (double bearing in new[] { 0.0, 20.0, 35.0, 145.0 })
            {
                foreach (double span in new[] { 4.0, 4.5 })
                {
                    FootbridgeFeature b = Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), bearing, span)), $"bearing {bearing} span {span}").Footbridges[0];
                    foreach (IReadOnlyList<LandPoint> pad in b.AbutmentFootprints)
                    {
                        True(AuthoringGeometry.ConvexToPolylineDistance(pad, layout.Streams[0].Centreline) >= 1.1 - 1e-9, $"pad clear of the 2.2 m channel at {bearing} deg, span {span}");
                    }
                }
            }
            Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), 0.0, 3.5)), "3.5 m square");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), 35.0, 3.5)), PlacementReasonCode.BridgeAbutmentInChannel, "3.5 m at 35 deg: a pad corner reaches the channel");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), 0.0, 3.49)), PlacementReasonCode.SizeOutOfRange, "span 3.49");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), 0.0, 4.51)), PlacementReasonCode.SizeOutOfRange, "span 4.51");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), double.NaN)), PlacementReasonCode.NonFiniteValue, "NaN bearing");
        });

        Add(Bridges, "wide 6.0 m stream (3.3 m channel): square spans fit, skewed or off-centre abutments in the channel are refused", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = RectWithStream(6.0);
            Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), 0.0, 3.5)), "3.5 m square");
            Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), 0.0, 4.5)), "4.5 m square");
            Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), 20.0, 4.5)), "4.5 m at 20 deg");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), 35.0, 4.5)), PlacementReasonCode.BridgeAbutmentInChannel, "4.5 m at 35 deg");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40.3), 0.0, 3.5)), PlacementReasonCode.BridgeAbutmentInChannel, "3.5 m 0.3 m off centre");
        });

        Add(Bridges, "footbridge refusals: overlap, path mismatch, unknown references, outside woodland, abutment on a rack", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = RectWithStream();
            layout = Accept(planner.AddWalkingPath(layout, new[] { P(20, -5), P(20, 85) }), "path");
            LandscapeFeatureLayout bridged = Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), 0.0)), "first bridge");
            LandscapePlacementResult overlap = Refused(planner.AddFootbridge(bridged, new FootbridgeRequest("STR-001", P(51, 40), 0.0)), PlacementReasonCode.BridgesOverlap, "overlapping bridge");
            Eq("BRG-001", overlap.ConflictingFeatureId, "names the bridge it overlaps");
            Accept(planner.AddFootbridge(bridged, new FootbridgeRequest("STR-001", P(51.4, 40), 0.0)), "touching bridge");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), 0.0, null, "PTH-001")), PlacementReasonCode.BridgePathMismatch, "path does not cross here");
            Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(20, 40), 0.0, null, "PTH-001")), "bridge carrying the path");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-009", P(50, 40), 0.0)), PlacementReasonCode.DanglingReference, "unknown stream");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), 0.0, null, "PTH-009")), PlacementReasonCode.DanglingReference, "unknown path");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest(null, P(50, 40), 0.0)), PlacementReasonCode.MissingRequest, "no stream");
            Refused(planner.AddFootbridge(layout, null), PlacementReasonCode.MissingRequest, "null request");

            LandscapeFeaturePlanner edgePlanner = RectPlanner();
            LandscapeFeatureLayout edge = Accept(edgePlanner.AddStream(LandscapeFeatureLayout.Empty, new[] { P(-10, 2.5), P(110, 2.5) }), "stream by the south edge");
            Refused(edgePlanner.AddFootbridge(edge, new FootbridgeRequest("STR-001", P(50, 2.5), 0.0)), PlacementReasonCode.OutsideWoodland, "abutment outside");

            (LandscapeFeaturePlanner rackPlanner, LandscapeFeatureLayout rackLayout) = RectWithStream(null, new RackCentrelineInput("R-01", new[] { P(50, -10), P(50, 90) }, 4.0));
            LandscapePlacementResult onRack = Refused(rackPlanner.AddFootbridge(rackLayout, new FootbridgeRequest("STR-001", P(50, 40), 0.0)), PlacementReasonCode.BridgeAbutmentOnRack, "abutment on rack");
            Eq("R-01", onRack.ConflictingFeatureId, "names the rack");
            True(onRack.Message.Contains("extraction rack", StringComparison.Ordinal), "message says extraction rack");
            Accept(rackPlanner.AddFootbridge(rackLayout, new FootbridgeRequest("STR-001", P(60, 40), 0.0)), "bridge clear of the rack");
        });

        Add(Bridges, "footbridge on a bend uses the local stream direction", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            LandscapeFeatureLayout layout = Accept(planner.AddStream(LandscapeFeatureLayout.Empty, new[] { P(-10, 20), P(40, 20), P(90, 70) }), "bent stream");
            Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(65, 45), 135.0)), "square to the 45 degree reach");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(65, 45), 0.0)), PlacementReasonCode.BridgeTooSkewed, "square to the first reach is 45 degrees off here");
        });
    }

    private static void RegisterCrossings()
    {
        Add(Crossings, "crossing reports point, ids, tangent and a suggested bridge the planner accepts; then reads as bridged", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = RectWithStream();
            layout = Accept(planner.AddWalkingPath(layout, new[] { P(30, -5), P(30, 85) }), "path");
            StreamPathCrossing c = planner.DetectStreamPathCrossings(layout).Single();
            Eq("STR-001", c.StreamId, "stream id");
            Eq("PTH-001", c.PathId, "path id");
            ApproxEq(30.0, c.Point.X, 1e-9, "x");
            ApproxEq(40.0, c.Point.Z, 1e-9, "z");
            ApproxEq(1.0, c.StreamTangent.X, 1e-12, "tangent x");
            ApproxEq(90.0, c.CrossingAngleDeg, 1e-9, "square crossing");
            ApproxEq(0.0, c.SuggestedBridgeBearingDeg, 1e-9, "deck along the path");
            True(c.SuggestionFollowsPath && !c.IsBridged && c.SuggestedBridgeAccepted, "ordinary crossing: suggestion fits");
            LandscapeFeatureLayout bridged = Accept(planner.AddFootbridge(layout, new FootbridgeRequest(c.StreamId, c.Point, c.SuggestedBridgeBearingDeg, null, c.PathId)), "suggested bridge");
            StreamPathCrossing after = planner.DetectStreamPathCrossings(bridged).Single();
            True(after.IsBridged, "now bridged");
            Eq("BRG-001", after.BridgeId, "bridge id");
            True(!after.SuggestedBridgeAccepted, "no second bridge suggested");
        });

        Add(Crossings, "crossings come in stable order: stream id, path id, then distance along the stream", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = RectWithStream();
            layout = Accept(planner.AddWalkingPath(layout, new[] { P(70, -5), P(70, 85) }), "PTH-001");
            layout = Accept(planner.AddWalkingPath(layout, new[] { P(30, -5), P(30, 85) }), "PTH-002");
            layout = Accept(planner.AddWalkingPath(layout, new[] { P(75, 30), P(80, 50), P(95, 50), P(98, 30) }), "PTH-003 crossing twice");
            IReadOnlyList<StreamPathCrossing> found = planner.DetectStreamPathCrossings(layout);
            SeqEq(new[] { "PTH-001@70", "PTH-002@30", "PTH-003@77.5", "PTH-003@96.5" },
                found.Select(c => c.PathId + "@" + Math.Round(c.Point.X, 6).ToString(System.Globalization.CultureInfo.InvariantCulture)), "order");
            IReadOnlyList<StreamPathCrossing> again = planner.DetectStreamPathCrossings(layout);
            SeqEq(found.Select(c => c.ToString()), again.Select(c => c.ToString()), "repeatable");
        });

        Add(Crossings, "an oblique crossing says so honestly and turns the suggested deck to the 35 degree limit", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = RectWithStream();
            double t = Math.Tan(Math.PI / 6.0);
            layout = Accept(planner.AddWalkingPath(layout, new[] { P(0.5, 40 - 19.5 * t), P(60, 40 + 40 * t) }), "30 degree path");
            StreamPathCrossing c = planner.DetectStreamPathCrossings(layout).Single();
            ApproxEq(30.0, c.CrossingAngleDeg, 1e-9, "crossing angle");
            True(!c.SuggestionFollowsPath, "too oblique to follow the path");
            True(c.Note.Contains("too oblique", StringComparison.Ordinal), "note says too oblique: " + c.Note);
            ApproxEq(35.0, c.SuggestedBridgeBearingDeg, 1e-9, "turned to the limit, towards the path");
            True(c.SuggestedBridgeAccepted, "the turned deck itself fits");
        });

        Add(Crossings, "crossings outside the woodland are not reported", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = RectWithStream();
            layout = Accept(planner.AddWalkingPath(layout, new[] { P(108, 30), P(90, 60) }), "path crossing the stream just outside");
            Eq(0, planner.DetectStreamPathCrossings(layout).Count, "nothing reported");
        });
    }
}
