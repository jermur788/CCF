using System.Text;
using SitkaP1.Core.LandscapeFeatures.Authoring;
using static SitkaP1.Core.LandscapeFeatures.Tests.Fixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.TestRunner;

namespace SitkaP1.Core.LandscapeFeatures.Tests;

/// <summary>Shared helpers and the Scenario 3-style reference layout for the authoring-layer suites.</summary>
internal static class AuthoringFixtures
{
    /// <summary>Irregular five-sided "new farm woodland", roughly 1.0 ha.</summary>
    public static LandscapeBoundary Scenario3Boundary() =>
        Boundary(P(0, 0), P(120, 0), P(130, 60), P(70, 95), P(0, 80));

    /// <summary>One extraction rack entering through the south edge at x = 100 and ending inside the woodland.</summary>
    public static RackCentrelineInput Scenario3Rack() => new("R-01", new[] { P(100, -10), P(100, 55) }, 4.0);

    public static readonly LandPoint[] Scenario3Stream = { P(-10, 30), P(50, 40), P(140, 35) };
    public static readonly LandPoint[] Scenario3Path = { P(60, -5), P(60, 50), P(55, 100) };

    /// <summary>Where the path leaves through the north-west edge (a stile goes here).</summary>
    public static readonly LandPoint Scenario3NorthStile = P(55.804, 91.958);

    public static LandscapeFeatureLayout Accept(LandscapePlacementResult r, string what)
    {
        True(r.Accepted, $"{what} must be accepted (got {r.ReasonCode}: {r.Message})");
        True(r.Layout is not null, $"{what}: accepted result carries a layout");
        return r.Layout!;
    }

    public static LandscapePlacementResult Refused(LandscapePlacementResult r, PlacementReasonCode code, string what)
    {
        True(!r.Accepted, $"{what} must be refused (it was accepted)");
        True(r.Layout is null, $"{what}: a refusal carries no layout");
        Eq(code, r.ReasonCode, what + " reason (" + r.Message + ")");
        True(!string.IsNullOrWhiteSpace(r.Message) && r.Message.EndsWith('.'), $"{what}: refusal has a readable sentence ('{r.Message}')");
        return r;
    }

    public static LandscapeFeaturePlanner RectPlanner(params RackCentrelineInput[] racks) => new(Rect(), racks);

    /// <summary>A rectangle-woodland layout with one straight west-east stream along z = 40 (default 4.0 m corridor).</summary>
    public static (LandscapeFeaturePlanner Planner, LandscapeFeatureLayout Layout) RectWithStream(double? corridorWidthM = null, params RackCentrelineInput[] racks)
    {
        LandscapeFeaturePlanner planner = RectPlanner(racks);
        LandscapeFeatureLayout layout = Accept(planner.AddStream(LandscapeFeatureLayout.Empty, new[] { P(-10, 40), P(110, 40) }, corridorWidthM), "rect stream");
        return (planner, layout);
    }

    /// <summary>
    /// Builds the reference Scenario 3 layout through the planner only: stream, path, footbridge at the detected
    /// crossing, a closed perimeter deer fence with an entry gate over the rack and two stiles where the path passes.
    /// </summary>
    public static (LandscapeFeaturePlanner Planner, LandscapeFeatureLayout Layout) BuildScenario3()
    {
        LandscapeBoundary boundary = Scenario3Boundary();
        var planner = new LandscapeFeaturePlanner(boundary, new[] { Scenario3Rack() });
        LandscapeFeatureLayout layout = LandscapeFeatureLayout.Empty;
        layout = Accept(planner.AddStream(layout, Scenario3Stream), "scenario stream");
        layout = Accept(planner.AddWalkingPath(layout, Scenario3Path), "scenario path");
        StreamPathCrossing crossing = planner.DetectStreamPathCrossings(layout).Single();
        layout = Accept(planner.AddFootbridge(layout, new FootbridgeRequest(crossing.StreamId, crossing.Point, crossing.SuggestedBridgeBearingDeg, null, crossing.PathId)), "scenario bridge");
        layout = Accept(planner.AddFence(layout, new FenceRequest(
            boundary.Vertices, true, LandscapeFenceKind.DeerFence, LandscapeFenceStatus.Intact,
            new[] { new FenceGateRequest(P(100, 0), EntryGateState.Closed) },
            new[] { P(60, 0), Scenario3NorthStile })), "scenario perimeter fence");
        return (planner, layout);
    }

    /// <summary>Candidate starting trees on a 1 m grid (offset 0.5 m) inside the Scenario 3 woodland, ids in grid order.</summary>
    public static List<LandscapeTreeInput> Scenario3Candidates()
    {
        LandscapeBoundary boundary = Scenario3Boundary();
        var trees = new List<LandscapeTreeInput>();
        int n = 0;
        for (double z = 0.5; z < 95; z += 1.0)
        {
            for (double x = 0.5; x < 130; x += 1.0)
            {
                if (boundary.Contains(P(x, z)))
                {
                    trees.Add(new LandscapeTreeInput("C-" + (++n).ToString("D5", System.Globalization.CultureInfo.InvariantCulture), x, z));
                }
            }
        }
        return trees;
    }

    /// <summary>Digest of the authoring layer's reference outputs: Scenario 3 JSON, crossings, enclosure and tree filtering.</summary>
    public static string Digest()
    {
        (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = BuildScenario3();
        var sb = new StringBuilder();
        sb.Append(LandscapeLayoutSerializer.Serialize(layout));
        foreach (StreamPathCrossing c in planner.DetectStreamPathCrossings(layout))
        {
            sb.Append("crossing ").Append(c.StreamId).Append(' ').Append(c.PathId).Append(' ').Append(LandscapeCanonical.P(c.Point))
              .Append(" bearing=").Append(LandscapeCanonical.F(c.SuggestedBridgeBearingDeg)).Append(" bridged=").Append(c.IsBridged)
              .Append(' ').Append(c.BridgeId ?? "-").Append('\n');
        }
        DeerEnclosureResult enclosure = planner.EvaluateDeerEnclosure(layout);
        sb.Append("enclosure ").Append(enclosure.Status).Append(' ').Append(string.Join(",", enclosure.LoopFenceIds)).Append('\n');
        var service = new LandscapeTreeExclusionService(layout);
        foreach (LandscapeTreeInput t in Scenario3Candidates())
        {
            TreeExclusionReason reason = service.GetExclusionReason(t.X, t.Z);
            if (reason.Kind != TreeExclusionKind.None)
            {
                sb.Append(t.TreeId).Append(' ').Append(reason.Kind).Append(' ').Append(reason.FeatureId).Append('\n');
            }
        }
        return LandscapeCanonical.Sha256Hex(sb.ToString());
    }
}
