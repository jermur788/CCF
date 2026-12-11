using static SitkaP1.Core.LandscapeFeatures.Tests.Fixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.TestRunner;

namespace SitkaP1.Core.LandscapeFeatures.Tests;

internal static class FencePlannerTests
{
    private const string Suite = "fences";

    private static readonly LandPoint[] Square = { P(20, 20), P(60, 20), P(60, 60), P(20, 60) };

    private static FencePlan Plan(
        IReadOnlyList<FenceLineRequest> fences,
        IReadOnlyList<LinearFeature>? features = null,
        IReadOnlyList<RackCentrelineInput>? racks = null,
        int currentYear = 2026,
        IReadOnlyDictionary<string, GateState>? states = null) =>
        FenceAndGatewayPlanner.Plan(new FencePlanRequest(
            fences, features ?? Array.Empty<LinearFeature>(), racks ?? Array.Empty<RackCentrelineInput>(), currentYear, states));

    public static void Register()
    {
        Add(Suite, "closed intact deer mesh protects its interior (edge-inclusive) and not the exterior", () =>
        {
            FencePlan plan = Plan(new[] { new FenceLineRequest(FenceKind.DeerMesh, Square, true, 2020) });
            ProtectedEnclosure e = plan.Enclosures.Single();
            Eq("EN-001", e.Id, "id");
            ApproxEq(160.0, e.PerimeterM, 1e-12, "perimeter");
            ApproxEq(1600.0, e.AreaM2, 1e-12, "area");
            Eq(2020, e.InstallationYear, "installation year");
            Eq(FenceCondition.Intact, e.Condition, "intact");
            ApproxEq(1.90, plan.Fences[0].HeightM, 0, "deer mesh height");
            ApproxEq(4.0, plan.Fences[0].PitchM, 0, "pitch");
            True(plan.IsProtectedFromDeer(40, 40), "interior protected");
            True(plan.IsProtectedFromDeer(20, 40), "on the fence line counts as inside");
            True(!plan.IsProtectedFromDeer(20 - 1e-6, 40), "just outside");
            True(!plan.IsProtectedFromDeer(10, 10), "exterior");
        });

        Add(Suite, "a single breach exposes the whole enclosure (no partial protection)", () =>
        {
            FencePlan plan = Plan(new[] { new FenceLineRequest(FenceKind.DeerMesh, Square, true, 2020, new[] { 37.5 }) });
            Eq(FenceCondition.Breached, plan.Enclosures.Single().Condition, "breached");
            True(!plan.Enclosures[0].IsProtecting, "not protecting");
            foreach (LandPoint p in new[] { P(40, 40), P(21, 21), P(59, 59), P(40, 58) })
            {
                True(!plan.IsProtectedFromDeer(p.X, p.Z), $"exposed at {p}");
            }
        });

        Add(Suite, "one open access gate exposes the whole enclosure; closed gate keeps protection", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            Add(planner, LinearFeatureKind.ForestRoad, null, P(40, 5), P(40, 75));
            var fence = new[] { new FenceLineRequest(FenceKind.DeerMesh, Square, true, 2020) };
            FencePlan closed = Plan(fence, planner.Features);
            Eq(2, closed.Gates.Count, "road crosses the south and north edges");
            True(closed.Gates.All(g => g.State == GateState.Closed), "gates default closed");
            Eq("GT-001,GT-002", string.Join(",", closed.Enclosures[0].Gates.Select(g => g.Id)), "gates attached to enclosure");
            True(closed.IsProtectedFromDeer(40, 40), "closed gates: protected");
            FencePlan open = Plan(fence, planner.Features, states: new Dictionary<string, GateState> { ["GT-002"] = GateState.Open });
            Eq(GateState.Open, open.Gates[1].State, "GT-002 open");
            True(!open.IsProtectedFromDeer(40, 40), "one open gate exposes the enclosure");
            True(!open.IsProtectedFromDeer(25, 25), "exposed everywhere, not just near the gate");
        });

        Add(Suite, "post-and-wire stock fence never claims deer exclusion, even when closed", () =>
        {
            FencePlan plan = Plan(new[] { new FenceLineRequest(FenceKind.PostAndWire, Square, true, 2020) });
            Eq(0, plan.Enclosures.Count, "no enclosure");
            True(!plan.Fences[0].CanExcludeDeer, "cannot exclude deer");
            ApproxEq(1.15, plan.Fences[0].HeightM, 0, "stock fence height");
            True(!plan.IsProtectedFromDeer(40, 40), "interior not protected");
            Eq(0, plan.Refusals.Count, "not an error");
        });

        Add(Suite, "post inspection advisory at >= 15 years is read-only", () =>
        {
            FencePlan old = Plan(new[] { new FenceLineRequest(FenceKind.DeerMesh, Square, true, 2011) }, currentYear: 2026);
            FencePlan young = Plan(new[] { new FenceLineRequest(FenceKind.DeerMesh, Square, true, 2012) }, currentYear: 2026);
            Eq(1, old.Advisories.Count, "15 years: advisory");
            Eq(15, old.Advisories[0].AgeYears, "age");
            Eq(15, old.Advisories[0].ServiceLifeHorizonYears, "horizon");
            Eq(0, young.Advisories.Count, "14 years: none");
            Eq(young.Fences[0].Elements.Count, old.Fences[0].Elements.Count, "fence not degraded or removed");
            True(old.IsProtectedFromDeer(40, 40), "advisory does not change protection");
            Eq(FenceCondition.Intact, old.Enclosures[0].Condition, "still intact");
        });

        Add(Suite, "open or self-intersecting deer mesh is not an enclosure (typed codes); bad inputs refused", () =>
        {
            FencePlan open = Plan(new[] { new FenceLineRequest(FenceKind.DeerMesh, Square, false, 2020) });
            Eq(LandscapeRefusalCode.EnclosureNotClosed, open.Refusals.Single().Code, "open");
            True(!open.IsProtectedFromDeer(40, 40), "open ring protects nothing");
            FencePlan bowTie = Plan(new[] { new FenceLineRequest(FenceKind.DeerMesh, new[] { P(0, 0), P(10, 10), P(10, 0), P(0, 10) }, true, 2020) });
            Eq(LandscapeRefusalCode.EnclosureSelfIntersecting, bowTie.Refusals.Single().Code, "bow-tie");
            FencePlan bad = Plan(new[]
            {
                new FenceLineRequest(FenceKind.DeerMesh, new[] { P(0, 0) }, false, 2020),
                new FenceLineRequest(FenceKind.DeerMesh, new[] { P(0, 0), P(0, 0) }, false, 2020),
                new FenceLineRequest(FenceKind.DeerMesh, new[] { P(0, 0), P(5, 0) }, false, 2030),
                new FenceLineRequest(FenceKind.DeerMesh, Square, true, 2020, new[] { 161.0 }),
            });
            SeqEq(new[] { "FenceTooFewPoints", "FenceZeroLengthEdge", "FenceInvalidInstallationYear", "BreachStationOutOfRange" },
                bad.Refusals.Select(r => r.Code.ToString()), "typed fence refusals");
            Eq(0, bad.Fences.Count, "nothing accepted");
        });

        Add(Suite, "open fence lays 4.0 m segments with PostStart only on the first element", () =>
        {
            FencePlan plan = Plan(new[] { new FenceLineRequest(FenceKind.PostAndWire, new[] { P(0, 10), P(10, 10) }, false, 2020) });
            FenceLine f = plan.Fences[0];
            SeqEq(new[] { "4.000000", "4.000000", "2.000000" }, f.Elements.Select(e => LandscapeCanonical.F(e.LengthM)), "lengths");
            SeqEq(new[] { "True", "False", "False" }, f.Elements.Select(e => e.PostStart.ToString()), "PostStart");
            SeqEq(new[] { "True", "True", "True" }, f.Elements.Select(e => e.PostEnd.ToString()), "PostEnd");
            Eq(4, DrawnPosts(f).Count, "posts at 0, 4, 8, 10");
            AssertZeroDoublePosts(f);
        });

        Add(Suite, "closed fence draws exactly one post per joint (no PostStart)", () =>
        {
            FencePlan plan = Plan(new[] { new FenceLineRequest(FenceKind.DeerMesh, new[] { P(0, 0), P(10, 0), P(10, 6), P(0, 6), P(0, 0) }, false, 2020) });
            FenceLine f = plan.Fences[0];
            True(f.Closed, "repeated first vertex closes the ring");
            True(f.Elements.All(e => !e.PostStart), "no PostStart in a ring");
            Eq(f.Elements.Count, DrawnPosts(f).Count, "one post per element");
            Eq(10, f.Elements.Count, "edges 10, 6, 10, 6 m -> 3 + 2 + 3 + 2 segments");
            AssertZeroDoublePosts(f);
        });

        Add(Suite, "road gate snaps 3.95 m clear / 4.45 m post-to-post with gate-owned posts and no doubles", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            Add(planner, LinearFeatureKind.ForestRoad, null, P(10, 5), P(10, 75));
            FencePlan plan = Plan(new[] { new FenceLineRequest(FenceKind.PostAndWire, new[] { P(0, 10), P(20, 10) }, false, 2020) }, planner.Features);
            WoodlandAccessGate g = plan.Gates.Single();
            Eq("GT-001", g.Id, "id");
            Eq("FR-001", g.ServedFeatureId, "serves road");
            ApproxEq(3.95, g.ClearOpeningM, 0, "clear opening");
            ApproxEq(4.45, g.PostToPostM, 0, "post to post");
            ApproxEq(4.45, Dist(g.PostStartPosition, g.PostEndPosition), 1e-12, "posts 4.45 m apart");
            ApproxEq(7.775, g.PostStartPosition.X, 1e-12, "start post");
            ApproxEq(12.225, g.PostEndPosition.X, 1e-12, "end post");
            FenceLine f = plan.Fences[0];
            SeqEq(new[] { "Segment", "Segment", "Gate", "Segment", "Segment" }, f.Elements.Select(e => e.Kind.ToString()), "element kinds");
            SeqEq(new[] { "4.000000", "3.775000", "4.450000", "4.000000", "3.775000" }, f.Elements.Select(e => LandscapeCanonical.F(e.LengthM)), "lengths");
            SeqEq(new[] { "1/1", "0/0", "1/1", "0/1", "0/1" }, f.Elements.Select(e => (e.PostStart ? "1" : "0") + "/" + (e.PostEnd ? "1" : "0")), "post flags");
            Eq(6, DrawnPosts(f).Count, "posts at 0, 4, 7.775, 12.225, 16.225, 20");
            AssertZeroDoublePosts(f);
        });

        Add(Suite, "extraction rack meeting a fence gets a gate; a gate that cannot fit on the edge is refused", () =>
        {
            var racks = new[] { new RackCentrelineInput("ER-001", new[] { P(30, 0), P(30, 80) }, 4.0), new RackCentrelineInput("ER-002", new[] { P(1, 0), P(1, 80) }, 4.0) };
            FencePlan plan = Plan(new[] { new FenceLineRequest(FenceKind.PostAndWire, new[] { P(0, 10), P(40, 10) }, false, 2020) }, racks: racks);
            WoodlandAccessGate g = plan.Gates.Single();
            Eq("ER-001", g.ServedFeatureId, "rack served");
            Eq("ExtractionRack", g.ServedFeatureKind, "rack kind");
            Eq(LandscapeRefusalCode.GateDoesNotFitOnEdge, plan.Refusals.Single().Code, "ER-002 crosses 1 m from the fence end");
            Eq("ER-002", plan.Refusals[0].FeatureId, "refused rack");
            AssertZeroDoublePosts(plan.Fences[0]);
        });

        Add(Suite, "walking-path stile (1.385 m) snaps to the host segment centre, adds no posts and keeps deer closure", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            Add(planner, LinearFeatureKind.WalkingPath, null, P(25, 5), P(25, 75));
            var fence = new[] { new FenceLineRequest(FenceKind.DeerMesh, Square, true, 2020) };
            FencePlan withPath = Plan(fence, planner.Features);
            FencePlan without = Plan(fence);
            Eq(2, withPath.Stiles.Count, "path crosses south and north edges");
            WalkingPathStile s = withPath.Stiles[0];
            Eq("SL-001", s.Id, "id");
            ApproxEq(1.385, s.WidthM, 0, "stile width");
            ApproxEq(25.0, s.PathCrossingPoint.X, 1e-12, "crossing at x = 25");
            ApproxEq(26.0, s.Centre.X, 1e-12, "snapped to the centre of host segment x = [24, 28]");
            ApproxEq(20.0, s.Centre.Z, 1e-12, "on the south edge");
            Eq(1, s.HostElementIndex, "host element");
            Eq(0, withPath.Gates.Count, "no gate");
            Eq(DrawnPosts(without.Fences[0]).Count, DrawnPosts(withPath.Fences[0]).Count, "no extra posts");
            AssertZeroDoublePosts(withPath.Fences[0]);
            True(withPath.IsProtectedFromDeer(40, 40), "stile does not break deer closure");
        });

        Add(Suite, "stile on a gate is refused; zero double posts on a ring with gates and a stile", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            Add(planner, LinearFeatureKind.ForestRoad, null, P(40, 5), P(40, 75));
            Add(planner, LinearFeatureKind.WalkingPath, null, P(41, 5), P(41, 25), P(52, 25), P(52, 75));
            FencePlan plan = Plan(new[] { new FenceLineRequest(FenceKind.DeerMesh, Square, true, 2020) }, planner.Features);
            Eq(2, plan.Gates.Count, "two gates");
            Eq(LandscapeRefusalCode.StileOverlapsGatewayOrStile, plan.Refusals.Single().Code, "path crossing inside the south gate opening");
            Eq(1, plan.Stiles.Count, "north crossing gets a stile");
            ApproxEq(54.0, plan.Stiles[0].Centre.X, 1e-12, "north host segment centre");
            AssertZeroDoublePosts(plan.Fences[0]);
            True(plan.IsProtectedFromDeer(30, 30), "closed gates + stile keep protection");
        });
    }
}
