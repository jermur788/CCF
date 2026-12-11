using static SitkaP1.Core.LandscapeFeatures.Tests.Fixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.TestRunner;

namespace SitkaP1.Core.LandscapeFeatures.Tests;

internal static class CorridorPlannerTests
{
    private const string Suite = "corridors";

    public static void Register()
    {
        Add(Suite, "boundary refusals are typed and canonical order ignores rotation/reversal", () =>
        {
            Eq(BoundaryRefusalCode.TooFewVertices, LandscapeBoundary.TryCreate(new[] { P(0, 0), P(1, 0) }).Refusal, "two vertices");
            Eq(BoundaryRefusalCode.SelfIntersecting, LandscapeBoundary.TryCreate(new[] { P(0, 0), P(10, 10), P(10, 0), P(0, 12) }).Refusal, "bow-tie");
            Eq(BoundaryRefusalCode.ZeroSize, LandscapeBoundary.TryCreate(new[] { P(0, 0), P(5, 0), P(10, 0) }).Refusal, "collinear");
            LandscapeBoundary a = Boundary(P(100, 80), P(0, 80), P(0, 0), P(100, 0));
            LandscapeBoundary b = Rect();
            SeqEq(b.Vertices.Select(LandscapeCanonical.P), a.Vertices.Select(LandscapeCanonical.P), "canonical ring");
            ApproxEq(8000.0, a.FootprintM2, 1e-9, "rect footprint");
            ApproxEq(6000.0, LShape().FootprintM2, 1e-9, "L footprint");
        });

        Add(Suite, "walking path defaults: 1.4 m tread inside 3.5 m verge, 4.0 m pitch, id WP-001", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            LinearFeature path = Add(planner, LinearFeatureKind.WalkingPath, null, P(10, 20), P(90, 20));
            Eq("WP-001", path.Id, "id");
            ApproxEq(3.5, path.WidthM, 0, "verge width");
            ApproxEq(1.4, path.InnerWidthM, 0, "tread");
            ApproxEq(4.0, path.SnapPitchM, 0, "pitch");
            ApproxEq(1.75, path.ExclusionHalfWidthM, 0, "path excludes the full verge");
            True(!path.IsBuiltInfrastructure && !path.PermanentlyExcludesRegeneration, "path is soft, not built infrastructure");
            Eq(20, path.SnapRuns[0].FullModules, "80 m = 20 modules");
            True(path.SnapRuns[0].IsOnGrid, "80 m on grid");
        });

        Add(Suite, "forest road defaults: 3.5 m running surface inside 5.5 m corridor, built-infrastructure loss recorded", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            LinearFeature road = Add(planner, LinearFeatureKind.ForestRoad, null, P(-10, 20), P(110, 20));
            Eq("FR-001", road.Id, "id");
            ApproxEq(5.5, road.WidthM, 0, "corridor");
            ApproxEq(3.5, road.InnerWidthM, 0, "running surface");
            True(road.IsBuiltInfrastructure && road.PermanentlyExcludesRegeneration, "road is permanent built infrastructure");
            ApproxEq(100.0, road.ClippedLengthM, 1e-9, "clipped to 100 m");
            ApproxEq(550.0, road.BuiltInfrastructureLossM2, 1e-9, "5.5 x 100 m2");
            ApproxEq(6.875, road.BuiltInfrastructureLossPercent, 1e-12, "550 / 8000 %");
            ApproxEq(120.0, road.LengthM, 1e-9, "as-entered length kept");
        });

        Add(Suite, "stream locked 4.0 m corridor, 2.2 m channel, 1.72 m floor-mask exclusion, 30-degree bend metadata", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            LinearFeature stream = Add(planner, LinearFeatureKind.Stream, null,
                P(10, 10), P(30, 10), P(30 + 20 * Math.Cos(Math.PI / 6), 10 + 20 * Math.Sin(Math.PI / 6)));
            Eq("ST-001", stream.Id, "id");
            ApproxEq(4.0, stream.WidthM, 0, "corridor");
            ApproxEq(2.2, stream.InnerWidthM, 0, "channel");
            ApproxEq(1.72, stream.ExclusionHalfWidthM, 0, "floor mask half-width");
            True(stream.PermanentlyExcludesRegeneration && !stream.IsBuiltInfrastructure, "stream permanently excludes, not built");
            Eq(1, stream.BendSnaps.Count, "one bend");
            ApproxEq(30.0, stream.BendSnaps[0].TurnDegrees, 1e-9, "30 degree turn");
            True(stream.BendSnaps[0].IsOnGrid, "30 degrees on grid");
            True(stream.SnapRuns.All(r => r.FullModules == 5 && r.IsOnGrid), "20 m straights = 5 modules");
            ApproxEq(40.0 * 3.44, stream.ExclusionFootprintWithinWoodlandM2, 1e-9, "exclusion = 3.44 m x 40 m (mitre keeps exact)");
            ApproxEq(40.0 * 4.0, stream.CorridorFootprintWithinWoodlandM2, 1e-9, "corridor = 4.0 m x 40 m");

            LinearFeature offGrid = Add(new LandscapeCorridorPlanner(Rect()), LinearFeatureKind.Stream, null,
                P(10, 10), P(30, 10), P(30 + 10 * Math.Cos(Math.PI / 4), 10 + 10 * Math.Sin(Math.PI / 4)));
            True(!offGrid.BendSnaps[0].IsOnGrid, "45 degrees off grid");
            ApproxEq(60.0, offGrid.BendSnaps[0].NearestGridTurnDegrees, 1e-9, "nearest grid turn (midpoint away from zero)");
            True(!offGrid.SnapRuns[1].IsOnGrid, "10 m is not a 4.0 m multiple");
            ApproxEq(2.0, offGrid.SnapRuns[1].RemainderM, 1e-9, "10 m = 2 modules + 2 m");
        });

        Add(Suite, "width validation: path 3.0-4.0, road 5.0-6.0, stream exactly 4.0 (inclusive, exact)", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            LandPoint[] line = { P(10, 10), P(90, 10) };
            Eq(LandscapeRefusalCode.WidthOutOfRange, Refusal(planner, LinearFeatureKind.WalkingPath, 2.999, line), "path 2.999");
            Eq(LandscapeRefusalCode.WidthOutOfRange, Refusal(planner, LinearFeatureKind.WalkingPath, 4.001, line), "path 4.001");
            Eq(LandscapeRefusalCode.WidthOutOfRange, Refusal(planner, LinearFeatureKind.ForestRoad, 4.999, line), "road 4.999");
            Eq(LandscapeRefusalCode.WidthOutOfRange, Refusal(planner, LinearFeatureKind.ForestRoad, 6.001, line), "road 6.001");
            Eq(LandscapeRefusalCode.WidthOutOfRange, Refusal(planner, LinearFeatureKind.Stream, 3.9, line), "stream 3.9");
            Eq(LandscapeRefusalCode.WidthOutOfRange, Refusal(planner, LinearFeatureKind.Stream, 4.5, line), "stream 4.5");
            Eq(LandscapeRefusalCode.WidthOutOfRange, Refusal(planner, LinearFeatureKind.WalkingPath, double.NaN, line), "NaN");
            Eq(0, planner.Features.Count, "nothing accepted");
            Add(planner, LinearFeatureKind.WalkingPath, 3.0, P(10, 10), P(90, 10));
            Add(planner, LinearFeatureKind.WalkingPath, 4.0, P(10, 20), P(90, 20));
            Add(planner, LinearFeatureKind.ForestRoad, 5.0, P(10, 40), P(90, 40));
            Add(planner, LinearFeatureKind.ForestRoad, 6.0, P(10, 60), P(90, 60));
            Eq("WP-001,WP-002,FR-001,FR-002", string.Join(",", planner.Features.Select(f => f.Id)), "refusals consumed no id");
        });

        Add(Suite, "degenerate, zero-length, non-finite, null, sharp-bend and out-of-bounds requests are refused with typed codes", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            Eq(LandscapeRefusalCode.NullRequest, planner.TryAdd(null).Refusal, "null");
            Eq(LandscapeRefusalCode.UnknownFeatureKind, planner.TryAdd(new LinearFeatureRequest((LinearFeatureKind)99, new[] { P(1, 1), P(5, 5) })).Refusal, "kind");
            Eq(LandscapeRefusalCode.TooFewPoints, Refusal(planner, LinearFeatureKind.WalkingPath, null, P(10, 10)), "one point");
            Eq(LandscapeRefusalCode.ZeroLengthSegment, Refusal(planner, LinearFeatureKind.WalkingPath, null, P(10, 10), P(10, 10)), "zero length");
            Eq(LandscapeRefusalCode.NonFiniteCoordinate, Refusal(planner, LinearFeatureKind.ForestRoad, null, P(10, 10), P(double.NaN, 10)), "NaN point");
            Eq(LandscapeRefusalCode.BendTooSharp, Refusal(planner, LinearFeatureKind.Stream, null, P(10, 10), P(50, 10), P(20, 20)), "bend > 90");
            Eq(LandscapeRefusalCode.SegmentTooShortForBend, Refusal(planner, LinearFeatureKind.ForestRoad, null, P(10, 10), P(50, 10), P(50, 11), P(90, 11)), "mitres collide");
            Eq(LandscapeRefusalCode.OutsideBoundary, Refusal(planner, LinearFeatureKind.ForestRoad, null, P(-50, -10), P(150, -10)), "entirely outside");
            Eq(LandscapeRefusalCode.OutsideBoundary, Refusal(planner, LinearFeatureKind.WalkingPath, null, P(-5, -5), P(0, 0)), "touches a corner only");
            Eq(0, planner.Features.Count, "nothing accepted");
        });

        Add(Suite, "clipping on a rectangle keeps the in-woodland part and exact corridor footprint", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            LinearFeature path = Add(planner, LinearFeatureKind.WalkingPath, null, P(-10, 20), P(110, 20));
            Eq(1, path.ClippedPieces.Count, "one piece");
            SeqEq(new[] { "(0.000000,20.000000)", "(100.000000,20.000000)" }, path.ClippedPieces[0].Select(LandscapeCanonical.P), "clipped ends on boundary");
            ApproxEq(350.0, path.CorridorFootprintWithinWoodlandM2, 1e-9, "3.5 x 100");
            ApproxEq(4.375, path.CorridorPercentOfWoodland, 1e-12, "350 / 8000 %");
        });

        Add(Suite, "clipping on irregular L and U boundaries splits and trims exactly", () =>
        {
            var lPlanner = new LandscapeCorridorPlanner(LShape());
            LinearFeature road = Add(lPlanner, LinearFeatureKind.ForestRoad, null, P(-10, 60), P(110, 60));
            Eq(1, road.ClippedPieces.Count, "L: one piece");
            SeqEq(new[] { "(0.000000,60.000000)", "(50.000000,60.000000)" }, road.ClippedPieces[0].Select(LandscapeCanonical.P), "L: stops at inner edge");
            ApproxEq(275.0, road.BuiltInfrastructureLossM2, 1e-9, "L: 5.5 x 50");
            ApproxEq(100.0 * 275.0 / 6000.0, road.BuiltInfrastructureLossPercent, 1e-12, "L: percent of 6000 m2");

            var uPlanner = new LandscapeCorridorPlanner(UShape());
            LinearFeature path = Add(uPlanner, LinearFeatureKind.WalkingPath, null, P(-10, 60), P(110, 60));
            Eq(2, path.ClippedPieces.Count, "U: two pieces across the notch");
            SeqEq(new[] { "(0.000000,60.000000)", "(30.000000,60.000000)" }, path.ClippedPieces[0].Select(LandscapeCanonical.P), "U: west piece");
            SeqEq(new[] { "(70.000000,60.000000)", "(100.000000,60.000000)" }, path.ClippedPieces[1].Select(LandscapeCanonical.P), "U: east piece");
            ApproxEq(60.0, path.ClippedLengthM, 1e-9, "U: 60 m inside");
            ApproxEq(3.5 * 60.0, path.CorridorFootprintWithinWoodlandM2, 1e-9, "U: footprint only in woodland");

            var bendPlanner = new LandscapeCorridorPlanner(LShape());
            LinearFeature stream = Add(bendPlanner, LinearFeatureKind.Stream, null, P(25, -10), P(25, 20), P(75, 20), P(75, 60));
            Eq(1, stream.ClippedPieces.Count, "L: polyline continues across vertices");
            SeqEq(new[] { "(25.000000,0.000000)", "(25.000000,20.000000)", "(75.000000,20.000000)", "(75.000000,40.000000)" },
                stream.ClippedPieces[0].Select(LandscapeCanonical.P), "L: polyline clipped at both ends");
        });

        Add(Suite, "stacked built infrastructure is refused; touching corridors are accepted", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            Add(planner, LinearFeatureKind.Stream, null, P(10, 40), P(90, 40));
            LinearFeatureResult stacked = planner.TryAdd(new LinearFeatureRequest(LinearFeatureKind.ForestRoad, new[] { P(10, 41), P(90, 41) }));
            Eq(LandscapeRefusalCode.OverlapsBuiltInfrastructure, stacked.Refusal, "road stacked on stream channel");
            Eq("ST-001", stacked.ConflictingFeatureId, "conflict id");
            Eq(LandscapeRefusalCode.OverlapsBuiltInfrastructure,
                Refusal(planner, LinearFeatureKind.ForestRoad, null, P(10, 44.74), P(90, 44.74)), "road 1 cm inside the shared clearance");
            Add(planner, LinearFeatureKind.ForestRoad, null, P(10, 44.75), P(90, 44.75)); // (5.5 + 4.0) / 2 exactly: touching
            Eq(LandscapeRefusalCode.OverlapsBuiltInfrastructure,
                Refusal(planner, LinearFeatureKind.WalkingPath, null, P(20, 39), P(80, 39)), "path running along the stream");
            Eq(LandscapeRefusalCode.OverlapsBuiltInfrastructure,
                Refusal(planner, LinearFeatureKind.Stream, null, P(50, 5), P(50, 75)), "stream crossing stream");
            Eq(LandscapeRefusalCode.OverlapsBuiltInfrastructure,
                Refusal(planner, LinearFeatureKind.ForestRoad, null, P(20, 60), P(20, 75), P(70, 75), P(70, 60), P(30, 60), P(30, 47)), "road ending inside another road's clearance without meeting it (T-junction limit)");
        });

        Add(Suite, "transverse crossings are not stacking (road x stream, path x stream, road x road, oblique path)", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            Add(planner, LinearFeatureKind.Stream, null, P(10, 40), P(90, 40));
            Add(planner, LinearFeatureKind.ForestRoad, null, P(30, 5), P(30, 75));
            Add(planner, LinearFeatureKind.WalkingPath, null, P(60, 5), P(60, 75));
            Add(planner, LinearFeatureKind.ForestRoad, null, P(5, 10), P(95, 10));
            Add(planner, LinearFeatureKind.WalkingPath, null, P(70, 40 - 20 * Math.Sin(Math.PI / 6)), P(70 + 40 * Math.Cos(Math.PI / 6), 40 + 20 * Math.Sin(Math.PI / 6)));
            Eq(5, planner.Features.Count, "all accepted");
            // Paths may meet roads at grade and run beside them (not stacking-checked).
            Add(planner, LinearFeatureKind.WalkingPath, null, P(5, 14), P(25, 14));
        });

        Add(Suite, "IsPlantingExcluded edge checks: path full verge, road full corridor, stream 1.72 m floor mask, margins", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            Add(planner, LinearFeatureKind.WalkingPath, null, P(10, 20), P(90, 20));
            Add(planner, LinearFeatureKind.ForestRoad, null, P(10, 60), P(90, 60));
            Add(planner, LinearFeatureKind.Stream, null, P(10, 40), P(90, 40));
            LandscapeLayoutPlan plan = LandscapeLayoutPlan.Build(planner.Boundary, planner.Features);
            True(plan.IsPlantingExcluded(50, 21.75), "path verge edge is excluded (inclusive)");
            True(!plan.IsPlantingExcluded(50, 21.75 + 1e-6), "1 um beyond the verge is plantable");
            True(plan.IsPlantingExcluded(50, 22.25, 0.5), "within 0.5 m margin");
            True(!plan.IsPlantingExcluded(50, 22.25 + 1e-6, 0.5), "beyond the margin");
            True(plan.IsPlantingExcluded(10, 20), "flat end corner region");
            True(!plan.IsPlantingExcluded(10 - 1e-6, 20), "beyond the flat end");
            True(plan.IsPlantingExcluded(50, 62.75), "road corridor edge");
            True(!plan.IsPlantingExcluded(50, 62.75 + 1e-6), "beyond the road corridor");
            True(plan.IsPlantingExcluded(50, 41.72), "stream floor-mask edge");
            True(!plan.IsPlantingExcluded(50, 41.72 + 1e-6), "stream corridor 1.72..2.0 m is not tree-excluded");
            True(!plan.IsPlantingExcluded(50, 50), "open ground");
            True(!plan.IsPlantingExcluded(-5, 20, 100), "outside the woodland is never reported");
            True(!plan.IsPlantingExcluded(double.NaN, 20), "NaN point fails closed");
            Throws<ArgumentOutOfRangeException>(() => plan.IsPlantingExcluded(50, 20, -0.1), "negative margin");
        });

        Add(Suite, "riparian influence strip is a read-only query with linear weight from the channel edge", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            LinearFeature stream = Add(planner, LinearFeatureKind.Stream, null, P(10, 40), P(90, 40));
            LandscapeLayoutPlan plan = LandscapeLayoutPlan.Build(planner.Boundary, planner.Features);
            string before = plan.ToCanonicalText();
            RiparianInfluenceSample inChannel = plan.QueryRiparianInfluence(50, 40.5);
            True(inChannel.IsInChannel && inChannel.Weight == 1.0, "in channel weight 1");
            RiparianInfluenceSample half = plan.QueryRiparianInfluence(50, 40 + 1.1 + 5.0);
            Eq("ST-001", half.StreamId, "stream id");
            ApproxEq(5.0, half.DistanceFromChannelEdgeM, 1e-12, "5 m from channel edge");
            ApproxEq(0.5, half.Weight, 1e-12, "half weight");
            True(half.IsInInfluenceStrip, "in strip");
            True(!plan.QueryRiparianInfluence(50, 40 + 1.1 + 10.0 + 1e-6).IsInInfluenceStrip, "beyond the 10 m strip");
            True(plan.QueryRiparianInfluence(-5, 40).StreamId is null, "outside woodland");
            Eq(before, plan.ToCanonicalText(), "query changed nothing");
            ApproxEq(4.0, stream.WidthM, 0, "stream untouched");
        });
    }
}
