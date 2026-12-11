using System.Text;
using static SitkaP1.Core.LandscapeFeatures.Tests.TestRunner;

namespace SitkaP1.Core.LandscapeFeatures.Tests;

internal static class Fixtures
{
    public static LandPoint P(double x, double z) => new(x, z);

    /// <summary>100 m x 80 m rectangle (8000 m2).</summary>
    public static LandscapeBoundary Rect() =>
        Boundary(P(0, 0), P(100, 0), P(100, 80), P(0, 80));

    /// <summary>L-shaped (concave) woodland, 6000 m2: the north-east quarter block is missing.</summary>
    public static LandscapeBoundary LShape() =>
        Boundary(P(0, 0), P(100, 0), P(100, 40), P(50, 40), P(50, 80), P(0, 80));

    /// <summary>U-shaped (concave) woodland with a notch from z = 30 to 80 between x = 30 and 70.</summary>
    public static LandscapeBoundary UShape() =>
        Boundary(P(0, 0), P(100, 0), P(100, 80), P(70, 80), P(70, 30), P(30, 30), P(30, 80), P(0, 80));

    public static LandscapeBoundary Boundary(params LandPoint[] ring)
    {
        LandscapeBoundaryResult r = LandscapeBoundary.TryCreate(ring);
        True(r.Succeeded, "fixture boundary must be valid");
        return r.Boundary!;
    }

    public static LinearFeature Add(LandscapeCorridorPlanner planner, LinearFeatureKind kind, double? width, params LandPoint[] pts)
    {
        LinearFeatureResult r = planner.TryAdd(new LinearFeatureRequest(kind, pts, width));
        True(r.Accepted, $"fixture {kind} must be accepted (refusal {r.Refusal}, conflict {r.ConflictingFeatureId})");
        return r.Feature!;
    }

    public static LandscapeRefusalCode Refusal(LandscapeCorridorPlanner planner, LinearFeatureKind kind, double? width, params LandPoint[] pts)
    {
        LinearFeatureResult r = planner.TryAdd(new LinearFeatureRequest(kind, pts, width));
        True(!r.Accepted, $"{kind} must be refused");
        return r.Refusal;
    }

    /// <summary>Every post position drawn by a fence's elements.</summary>
    public static List<LandPoint> DrawnPosts(FenceLine fence)
    {
        var posts = new List<LandPoint>();
        foreach (FenceElement e in fence.Elements)
        {
            if (e.PostStart)
            {
                posts.Add(e.Start);
            }
            if (e.PostEnd)
            {
                posts.Add(e.End);
            }
        }
        return posts;
    }

    /// <summary>
    /// Asserts the zero-double-post rule: no two drawn posts coincide, and every element joint (and open end) has a
    /// drawn post.
    /// </summary>
    public static void AssertZeroDoublePosts(FenceLine fence)
    {
        List<LandPoint> posts = DrawnPosts(fence);
        for (int i = 0; i < posts.Count; i++)
        {
            for (int j = i + 1; j < posts.Count; j++)
            {
                True(Dist(posts[i], posts[j]) > 1e-6, $"{fence.Id}: posts {i} and {j} overlap at {posts[i]}");
            }
        }
        foreach (FenceElement e in fence.Elements)
        {
            True(posts.Any(p => Dist(p, e.Start) <= 1e-9), $"{fence.Id}: element {e.Index} start has no post");
            True(posts.Any(p => Dist(p, e.End) <= 1e-9), $"{fence.Id}: element {e.Index} end has no post");
        }
    }

    public static double Dist(LandPoint a, LandPoint b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Z - b.Z) * (a.Z - b.Z));

    /// <summary>
    /// Reference scenarios whose canonical text is hashed into the printed digest: a rectangular and an irregular
    /// layout with every feature kind, crossings, gateways, fences, gates, stiles, enclosure and stem preview.
    /// </summary>
    public static string DeterminismDigest()
    {
        var sb = new StringBuilder();
        foreach (LandscapeBoundary boundary in new[] { Rect(), LShape(), UShape() })
        {
            (LandscapeLayoutPlan plan, IReadOnlyList<LinearFeatureResult> results) = BuildReference(boundary);
            foreach (LinearFeatureResult r in results)
            {
                sb.Append("request accepted=").Append(r.Accepted).Append(" code=").Append(r.Refusal).Append(" conflict=").Append(r.ConflictingFeatureId ?? "-").Append('\n');
            }
            sb.Append(plan.ToCanonicalText());
            foreach (StemIntersectionPreview s in plan.EvaluateStemIntersections(ReferenceStems))
            {
                sb.Append("stem ").Append(s.StemId).Append(' ').Append(string.Join(",", s.FeatureIds)).Append(' ').Append(s.IsCropTree).Append('\n');
            }
        }
        return LandscapeCanonical.Sha256Hex(sb.ToString());
    }

    public static readonly LandscapeStemInput[] ReferenceStems =
    {
        new("T-003", 20, 50, true),
        new("T-001", 50, 10, false),
        new("T-002", 90, 70, true),
    };

    /// <summary>The reference scenario: one stream with a 30-degree bend, two paths, a road, a rack and two fences.</summary>
    public static (LandscapeLayoutPlan Plan, IReadOnlyList<LinearFeatureResult> Results) BuildReference(LandscapeBoundary boundary)
    {
        var planner = new LandscapeCorridorPlanner(boundary);
        var results = new List<LinearFeatureResult>
        {
            planner.TryAdd(new LinearFeatureRequest(LinearFeatureKind.Stream, new[] { P(-10, 20), P(30, 20), P(30 + 40 * Math.Cos(Math.PI / 6), 40) })),
            planner.TryAdd(new LinearFeatureRequest(LinearFeatureKind.WalkingPath, new[] { P(20, -10), P(20, 90) })),
            planner.TryAdd(new LinearFeatureRequest(LinearFeatureKind.ForestRoad, new[] { P(-10, 10), P(110, 10) }, 5.5)),
            planner.TryAdd(new LinearFeatureRequest(LinearFeatureKind.WalkingPath, new[] { P(45, 5), P(55, 60) }, 3.0)),
        };
        var racks = new[] { new RackCentrelineInput("ER-001", new[] { P(80, -5), P(80, 75) }, 4.0) };
        FencePlan fences = FenceAndGatewayPlanner.Plan(new FencePlanRequest(
            new[]
            {
                new FenceLineRequest(FenceKind.DeerMesh, new[] { P(70, 2), P(95, 2), P(95, 30), P(70, 30) }, true, 2010),
                new FenceLineRequest(FenceKind.PostAndWire, new[] { P(5, 50), P(40, 50) }, false, 2020),
            },
            planner.Features,
            racks,
            2026));
        return (LandscapeLayoutPlan.Build(boundary, planner.Features, racks, fences), results);
    }
}
