using static SitkaP1.Core.LandscapeFeatures.Tests.Fixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.TestRunner;

namespace SitkaP1.Core.LandscapeFeatures.Tests;

internal static class LayoutPlanTests
{
    private const string Suite = "layout";

    private static string Gw(BoundaryGateway g) =>
        $"{g.GatewayId} {g.FeatureKind} {g.FeatureId} {LandscapeCanonical.P(g.Position)} w={LandscapeCanonical.F(g.WidthM)} n={LandscapeCanonical.P(g.OutwardNormal)}";

    private static LandscapeLayoutPlan PathAndStream()
    {
        var planner = new LandscapeCorridorPlanner(Rect());
        Add(planner, LinearFeatureKind.WalkingPath, null, P(50, 5), P(50, 75));
        Add(planner, LinearFeatureKind.Stream, null, P(10, 40), P(90, 40));
        return LandscapeLayoutPlan.Build(planner.Boundary, planner.Features);
    }

    public static void Register()
    {
        Add(Suite, "boundary gateways: exact positions, widths and outward normals for road, path, stream, corner touch and rack", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            Add(planner, LinearFeatureKind.ForestRoad, null, P(-10, 20), P(110, 20));
            Add(planner, LinearFeatureKind.WalkingPath, null, P(30, -10), P(30, 90));
            Add(planner, LinearFeatureKind.Stream, null, P(60, -5), P(60, 85));
            Add(planner, LinearFeatureKind.WalkingPath, null, P(80, 60), P(100, 80));
            var racks = new[] { new RackCentrelineInput("ER-001", new[] { P(-5, 50), P(50, 50) }, 4.0) };
            LandscapeLayoutPlan plan = LandscapeLayoutPlan.Build(planner.Boundary, planner.Features, racks);
            SeqEq(new[]
            {
                "BG-001 ForestRoad FR-001 (0.000000,20.000000) w=5.500000 n=(-1.000000,0.000000)",
                "BG-002 ForestRoad FR-001 (100.000000,20.000000) w=5.500000 n=(1.000000,0.000000)",
                "BG-003 WalkingPath WP-001 (30.000000,0.000000) w=3.500000 n=(0.000000,-1.000000)",
                "BG-004 WalkingPath WP-001 (30.000000,80.000000) w=3.500000 n=(0.000000,1.000000)",
                "BG-005 Stream ST-001 (60.000000,0.000000) w=4.000000 n=(0.000000,-1.000000)",
                "BG-006 Stream ST-001 (60.000000,80.000000) w=4.000000 n=(0.000000,1.000000)",
                "BG-007 WalkingPath WP-002 (100.000000,80.000000) w=3.500000 n=(0.707107,0.707107)",
                "BG-008 ExtractionRack ER-001 (0.000000,50.000000) w=4.000000 n=(-1.000000,0.000000)",
            }, plan.Gateways.Select(Gw), "gateways");
            ApproxEq(Math.Sqrt(0.5), plan.Gateways[6].OutwardNormal.X, 1e-15, "corner normal is the exact bisector");
        });

        Add(Suite, "boundary gateway on an irregular boundary's concave edge points out of the woodland", () =>
        {
            var planner = new LandscapeCorridorPlanner(LShape());
            Add(planner, LinearFeatureKind.WalkingPath, null, P(10, 60), P(70, 60));
            LandscapeLayoutPlan plan = LandscapeLayoutPlan.Build(planner.Boundary, planner.Features);
            SeqEq(new[] { "BG-001 WalkingPath WP-001 (50.000000,60.000000) w=3.500000 n=(1.000000,0.000000)" }, plan.Gateways.Select(Gw), "inner-edge gateway");
        });

        Add(Suite, "total excluded ground is the exact union (path + stream floor mask - crossing overlap, deck inside path)", () =>
        {
            LandscapeLayoutPlan plan = PathAndStream();
            Eq(1, plan.Footbridges.Count, "bridge built");
            double expected = 3.5 * 70 + 3.44 * 80 - 3.5 * 3.44;
            ApproxEq(expected, plan.TotalExcludedM2, 1e-9, "508.16 m2");
            ApproxEq(100.0 * expected / 8000.0, plan.TotalExcludedPercent, 1e-12, "percent of woodland");
            ApproxEq(0.0, plan.BuiltInfrastructureLossM2, 0, "no roads");
        });

        Add(Suite, "built-infrastructure loss is the union of crossing roads, clipped to an irregular boundary", () =>
        {
            var planner = new LandscapeCorridorPlanner(Rect());
            Add(planner, LinearFeatureKind.ForestRoad, null, P(10, 30), P(90, 30));
            Add(planner, LinearFeatureKind.ForestRoad, null, P(40, 5), P(40, 75));
            LandscapeLayoutPlan plan = LandscapeLayoutPlan.Build(planner.Boundary, planner.Features);
            ApproxEq(440 + 385 - 30.25, plan.BuiltInfrastructureLossM2, 1e-9, "X junction counted once");
            ApproxEq(100.0 * 794.75 / 8000.0, plan.BuiltInfrastructureLossPercent, 1e-12, "percent");
            ApproxEq(794.75, plan.TotalExcludedM2, 1e-9, "roads exclude their full corridor");

            var lPlanner = new LandscapeCorridorPlanner(LShape());
            Add(lPlanner, LinearFeatureKind.ForestRoad, null, P(-10, 60), P(110, 60));
            Add(lPlanner, LinearFeatureKind.ForestRoad, null, P(25, -10), P(25, 90));
            LandscapeLayoutPlan lPlan = LandscapeLayoutPlan.Build(lPlanner.Boundary, lPlanner.Features);
            ApproxEq(5.5 * 50 + 5.5 * 80 - 5.5 * 5.5, lPlan.BuiltInfrastructureLossM2, 1e-9, "L: clipped union");
        });

        Add(Suite, "IsPlantingExcluded combines roads, paths, streams and footbridge decks", () =>
        {
            LandscapeLayoutPlan plan = PathAndStream();
            True(plan.IsPlantingExcluded(50, 40), "crossing centre");
            True(plan.IsPlantingExcluded(49.3, 41.95), "deck corner (also path)");
            True(plan.IsPlantingExcluded(20, 41.72), "stream floor mask");
            True(plan.IsPlantingExcluded(51.75, 70), "path verge edge");
            True(!plan.IsPlantingExcluded(70, 60), "open ground");
            True(plan.IsPlantingExcluded(70, 42.5, 0.78), "margin reaches the floor mask");
            True(!plan.IsPlantingExcluded(70, 42.5, 0.77), "margin falls short");
        });

        Add(Suite, "EvaluateStemIntersections flags stems and Crop Trees without mutating the input", () =>
        {
            LandscapeLayoutPlan plan = PathAndStream();
            var stems = new List<LandscapeStemInput>
            {
                new("S-3", 50, 20, true),
                new("S-1", 20, 40, false),
                new("S-2", 80, 70, true),
                new("S-4", 50, 40, true),
                new("S-5", -5, 40, true),
            };
            LandscapeStemInput[] snapshotRefs = stems.ToArray();
            string[] snapshotValues = stems.Select(s => s.ToString()).ToArray();
            string planBefore = plan.ToCanonicalText();

            IReadOnlyList<StemIntersectionPreview> previews = plan.EvaluateStemIntersections(stems);
            SeqEq(new[] { "S-1:ST-001", "S-3:WP-001", "S-4:WP-001+ST-001+FB-001" },
                previews.Select(p => p.StemId + ":" + string.Join("+", p.FeatureIds)), "flagged stems in stem-id order");
            True(previews[0].CropTreeAdvisory is null, "non-crop stem has no advisory");
            True(previews[1].IsCropTree && previews[1].CropTreeAdvisory!.Contains("Crop Tree S-3", StringComparison.Ordinal), "crop advisory");
            True(previews[1].CropTreeAdvisory!.Contains("mark is unchanged", StringComparison.Ordinal), "advisory says nothing is unmarked");

            Eq(snapshotRefs.Length, stems.Count, "input count unchanged");
            for (int i = 0; i < stems.Count; i++)
            {
                True(ReferenceEquals(snapshotRefs[i], stems[i]), $"input order/identity unchanged at {i}");
                Eq(snapshotValues[i], stems[i].ToString(), $"input value unchanged at {i}");
            }
            Eq(planBefore, plan.ToCanonicalText(), "plan unchanged");
            SeqEq(previews.Select(p => p.StemId), plan.EvaluateStemIntersections(stems).Select(p => p.StemId), "repeatable");
        });

        Add(Suite, "digested reference scenario (rectangle) exercises every feature kind, crossing, gate, stile and enclosure", () =>
        {
            (LandscapeLayoutPlan plan, IReadOnlyList<LinearFeatureResult> results) = BuildReference(Rect());
            True(results.All(r => r.Accepted), "all four features accepted");
            Eq("ST-001,WP-001,FR-001,WP-002", string.Join(",", plan.Features.Select(f => f.Id)), "features");
            Eq("FB-001:WP-001,FB-002:WP-002", string.Join(",", plan.Footbridges.Select(b => b.Id + ":" + b.PathId)), "two footbridges");
            Eq(0, plan.CrossingRefusals.Count, "no crossing refusals");
            FencePlan fences = plan.Fences!;
            Eq("FN-001,FN-002", string.Join(",", fences.Fences.Select(f => f.Id)), "fences");
            // Fence edges in ring order: south (rack), east (road), north (rack), west (road).
            Eq("ER-001,FR-001,ER-001,FR-001", string.Join(",", fences.Gates.Select(g => g.ServedFeatureId)), "gates in edge/station order");
            Eq(1, fences.Stiles.Count, "path stile on the stock fence");
            Eq(1, fences.Enclosures.Count, "deer enclosure");
            True(fences.IsProtectedFromDeer(85, 20), "enclosure protects with closed gates");
            Eq("FN-001:16", string.Join(",", fences.Advisories.Select(a => a.FenceId + ":" + a.AgeYears)), "16-year-old deer fence advisory");
            Eq(0, fences.Refusals.Count, "no fence refusals");
            fences.Fences.ToList().ForEach(AssertZeroDoublePosts);
            Eq(2, plan.EvaluateStemIntersections(ReferenceStems).Count, "T-001 (road) and T-003 (path, Crop Tree) flagged");
            True(plan.Gateways.Count >= 6, "gateways for stream, path, road and rack");
        });

        Add(Suite, "snapshot canonical text and SHA-256 are deterministic and boundary-orientation independent", () =>
        {
            static string Build(LandscapeBoundary b)
            {
                var planner = new LandscapeCorridorPlanner(b);
                Add(planner, LinearFeatureKind.Stream, null, P(10, 40), P(90, 40));
                Add(planner, LinearFeatureKind.WalkingPath, null, P(50, -5), P(50, 85));
                Add(planner, LinearFeatureKind.ForestRoad, null, P(-5, 10), P(105, 10));
                return LandscapeLayoutPlan.Build(b, planner.Features).ToCanonicalText();
            }
            string a = Build(Rect());
            string b = Build(Rect());
            string reversed = Build(Boundary(P(0, 80), P(100, 80), P(100, 0), P(0, 0)));
            Eq(a, b, "same input, same text");
            Eq(a, reversed, "reversed/rotated boundary, same text");
            Eq(LandscapeCanonical.Sha256Hex(a), LandscapeCanonical.Sha256Hex(b), "same digest");
            True(a.Contains("crossing-refused FR-001", StringComparison.Ordinal) == false, "road does not cross the stream here");
            True(a.Contains("footbridge FB-001 path=WP-001 stream=ST-001", StringComparison.Ordinal), "bridge in canonical text");
        });
    }
}
