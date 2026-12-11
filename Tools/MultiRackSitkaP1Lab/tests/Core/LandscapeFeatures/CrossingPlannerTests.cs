using static SitkaP1.Core.LandscapeFeatures.Tests.Fixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.TestRunner;

namespace SitkaP1.Core.LandscapeFeatures.Tests;

internal static class CrossingPlannerTests
{
    private const string Suite = "crossings";

    private static CrossingPlan PlanWithPath(params LandPoint[] path)
    {
        var planner = new LandscapeCorridorPlanner(Rect());
        Add(planner, LinearFeatureKind.Stream, null, P(10, 40), P(90, 40));
        Add(planner, LinearFeatureKind.WalkingPath, null, path);
        return CrossingPlanner.Plan(planner.Boundary, planner.Features);
    }

    public static void Register()
    {
        Add(Suite, "perpendicular path x stream gives a 3.9 m x 1.4 m footbridge with yaw 0 and stream tangent +X", () =>
        {
            CrossingPlan plan = PlanWithPath(P(50, 5), P(50, 75));
            Eq(1, plan.Footbridges.Count, "one bridge");
            Eq(0, plan.Refusals.Count, "no refusals");
            FootbridgeRecord b = plan.Footbridges[0];
            Eq("FB-001", b.Id, "id");
            Eq("WP-001", b.PathId, "path");
            Eq("ST-001", b.StreamId, "stream");
            ApproxEq(50.0, b.Centre.X, 1e-12, "centre X");
            ApproxEq(40.0, b.Centre.Z, 1e-12, "centre Z");
            ApproxEq(3.9, b.SpanM, 0, "span");
            ApproxEq(1.4, b.DeckWidthM, 0, "deck");
            ApproxEq(1.0, b.StreamTangent.X, 1e-12, "tangent X");
            ApproxEq(0.0, b.StreamTangent.Z, 1e-12, "tangent Z");
            ApproxEq(Math.PI / 2.0, b.CrossingAngleRadians, 1e-12, "90 degrees");
            ApproxEq(0.0, b.YawRadians, 1e-12, "deck along +Z");
        });

        Add(Suite, "oblique 60-degree crossing yaw is exact (pi/6) and independent of path direction", () =>
        {
            double c = Math.Cos(Math.PI / 3);
            double s = Math.Sin(Math.PI / 3);
            CrossingPlan forward = PlanWithPath(P(50 - 20 * c, 40 - 20 * s), P(50 + 20 * c, 40 + 20 * s));
            CrossingPlan reverse = PlanWithPath(P(50 + 20 * c, 40 + 20 * s), P(50 - 20 * c, 40 - 20 * s));
            Eq(1, forward.Footbridges.Count, "bridge");
            ApproxEq(Math.PI / 6.0, forward.Footbridges[0].YawRadians, 1e-12, "compass yaw 30 degrees");
            ApproxEq(Math.PI / 3.0, forward.Footbridges[0].CrossingAngleRadians, 1e-12, "60 degrees to stream axis");
            ApproxEq(forward.Footbridges[0].YawRadians, reverse.Footbridges[0].YawRadians, 1e-12, "symmetric deck yaw");
            ApproxEq(50.0, forward.Footbridges[0].Centre.X, 1e-9, "centre X");
            ApproxEq(40.0, forward.Footbridges[0].Centre.Z, 1e-9, "centre Z");
        });

        Add(Suite, "exactly 45 degrees is bridged; 30-degree grazing crossing is refused with no footbridge", () =>
        {
            CrossingPlan at45 = PlanWithPath(P(30, 20), P(60, 50));
            Eq(1, at45.Footbridges.Count, "45 degrees bridged");
            ApproxEq(Math.PI / 4.0, at45.Footbridges[0].CrossingAngleRadians, 1e-12, "45 degrees");
            ApproxEq(Math.PI / 4.0, at45.Footbridges[0].YawRadians, 1e-12, "yaw 45 degrees");

            double c = Math.Cos(Math.PI / 6);
            double s = Math.Sin(Math.PI / 6);
            CrossingPlan grazing = PlanWithPath(P(50 - 30 * c, 40 - 30 * s), P(50 + 30 * c, 40 + 30 * s));
            Eq(0, grazing.Footbridges.Count, "no bridge");
            Eq(1, grazing.Refusals.Count, "one refusal");
            Eq(LandscapeRefusalCode.GrazingCrossingAngle, grazing.Refusals[0].Code, "grazing code");
            ApproxEq(30.0, grazing.Refusals[0].CrossingAngleDegrees, 1e-9, "30 degrees reported");
        });

        Add(Suite, "road x stream is refused as needing a culvert or road bridge, never a footbridge", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            Add(planner, LinearFeatureKind.Stream, null, P(10, 40), P(90, 40));
            Add(planner, LinearFeatureKind.ForestRoad, null, P(50, 5), P(50, 75));
            CrossingPlan plan = CrossingPlanner.Plan(planner.Boundary, planner.Features);
            Eq(0, plan.Footbridges.Count, "no footbridge");
            Eq(1, plan.Refusals.Count, "one refusal");
            Eq(LandscapeRefusalCode.RequiresCulvertOrRoadBridge, plan.Refusals[0].Code, "culvert code");
            Eq("FR-001", plan.Refusals[0].CrossingFeatureId, "road id");
            Eq(LinearFeatureKind.ForestRoad, plan.Refusals[0].CrossingFeatureKind, "kind");
        });

        Add(Suite, "a crossing outside the woodland boundary is refused cleanly", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            Add(planner, LinearFeatureKind.Stream, null, P(-30, 40), P(90, 40));
            Add(planner, LinearFeatureKind.WalkingPath, null, P(-10, 30), P(-10, 45), P(20, 45));
            CrossingPlan plan = CrossingPlanner.Plan(planner.Boundary, planner.Features);
            Eq(0, plan.Footbridges.Count, "no bridge");
            Eq(LandscapeRefusalCode.CrossingOutsideBoundary, plan.Refusals.Single().Code, "outside code");
            ApproxEq(-10.0, plan.Refusals[0].Position.X, 1e-12, "at x = -10");
        });

        Add(Suite, "a bridge whose deck end would leave the woodland is refused as outside", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            Add(planner, LinearFeatureKind.Stream, null, P(10, 1), P(90, 1));
            Add(planner, LinearFeatureKind.WalkingPath, null, P(50, -10), P(50, 30));
            CrossingPlan plan = CrossingPlanner.Plan(planner.Boundary, planner.Features);
            Eq(LandscapeRefusalCode.CrossingOutsideBoundary, plan.Refusals.Single().Code, "deck end at z = -0.95 is outside");
        });

        Add(Suite, "multiple crossings are ordered by station along the path with sequential ids", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            Add(planner, LinearFeatureKind.Stream, null, P(10, 60), P(90, 60));
            Add(planner, LinearFeatureKind.Stream, null, P(10, 20), P(90, 20));
            Add(planner, LinearFeatureKind.WalkingPath, null, P(50, 5), P(50, 75));
            CrossingPlan plan = CrossingPlanner.Plan(planner.Boundary, planner.Features);
            Eq("FB-001:ST-001,FB-002:ST-002", string.Join(",", plan.Footbridges.Select(b => b.Id + ":" + b.StreamId)), "ids by stream order then station");
        });
    }
}
