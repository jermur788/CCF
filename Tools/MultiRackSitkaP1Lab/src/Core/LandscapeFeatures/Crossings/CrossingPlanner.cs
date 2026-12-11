using System.Globalization;
using System.Text;

namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>
/// A footbridge carrying a walking path over a stream. The deck axis follows the path at the crossing.
/// <see cref="YawRadians"/> uses compass sense (0 = deck axis along +Z, positive towards +X) and is normalised to
/// [0, pi) because a deck is end-for-end symmetric.
/// </summary>
public sealed record FootbridgeRecord(
    string Id,
    string PathId,
    string StreamId,
    LandPoint Centre,
    double SpanM,
    double DeckWidthM,
    LandPoint StreamTangent,
    double CrossingAngleRadians,
    double YawRadians)
{
    /// <summary>Deck footprint (span x deck width) as a counter-clockwise rectangle; used for tree exclusion.</summary>
    public IReadOnlyList<LandPoint> DeckFootprint =>
        ConvexPieces.Rectangle(Centre, new LandPoint(Math.Sin(YawRadians), Math.Cos(YawRadians)), SpanM, DeckWidthM);
}

/// <summary>A crossing that cannot be built in this version, with the typed reason.</summary>
public sealed record CrossingRefusal(
    string CrossingFeatureId,
    LinearFeatureKind CrossingFeatureKind,
    string StreamId,
    LandPoint Position,
    double CrossingAngleDegrees,
    LandscapeRefusalCode Code);

public sealed record CrossingPlan(IReadOnlyList<FootbridgeRecord> Footbridges, IReadOnlyList<CrossingRefusal> Refusals)
{
    internal void AppendCanonical(StringBuilder sb)
    {
        foreach (FootbridgeRecord b in Footbridges)
        {
            sb.Append("footbridge ").Append(b.Id).Append(" path=").Append(b.PathId).Append(" stream=").Append(b.StreamId)
              .Append(" c=").Append(LandscapeCanonical.P(b.Centre)).Append(" span=").Append(LandscapeCanonical.F(b.SpanM))
              .Append(" deck=").Append(LandscapeCanonical.F(b.DeckWidthM)).Append(" tangent=").Append(LandscapeCanonical.P(b.StreamTangent))
              .Append(" angle=").Append(LandscapeCanonical.F(b.CrossingAngleRadians)).Append(" yaw=").Append(LandscapeCanonical.F(b.YawRadians))
              .Append('\n');
        }
        foreach (CrossingRefusal r in Refusals)
        {
            sb.Append("crossing-refused ").Append(r.CrossingFeatureId).Append(" x ").Append(r.StreamId)
              .Append(" at=").Append(LandscapeCanonical.P(r.Position)).Append(" angleDeg=").Append(LandscapeCanonical.F(r.CrossingAngleDegrees))
              .Append(" code=").Append(r.Code).Append('\n');
        }
    }
}

/// <summary>
/// Detects walking-path x stream and forest-road x stream crossings. A path crossing at 45 degrees or more to the
/// stream axis, wholly inside the woodland, gets a footbridge; shallower ("grazing") or outside crossings are
/// refused. Road crossings always need a future culvert or road bridge and never get a footbridge.
/// </summary>
public static class CrossingPlanner
{
    /// <summary>Footbridge span (locked asset dimension).</summary>
    public const double FootbridgeSpanM = 3.9;

    /// <summary>Footbridge deck width (locked asset dimension, equal to the path tread).</summary>
    public const double FootbridgeDeckWidthM = 1.4;

    /// <summary>Smallest crossing angle to the stream axis for a footbridge, degrees (gameplay/asset calibration).</summary>
    public const double MinFootbridgeAngleDegrees = 45.0;

    public static CrossingPlan Plan(LandscapeBoundary boundary, IEnumerable<LinearFeature> features)
    {
        ArgumentNullException.ThrowIfNull(boundary);
        ArgumentNullException.ThrowIfNull(features);
        List<LinearFeature> ordered = features.OrderBy(f => f.Sequence).ToList();
        List<LinearFeature> streams = ordered.Where(f => f.Kind == LinearFeatureKind.Stream).ToList();
        var bridges = new List<FootbridgeRecord>();
        var refusals = new List<CrossingRefusal>();
        int bridgeNumber = 0;

        foreach (LinearFeature crosser in ordered.Where(f => f.Kind != LinearFeatureKind.Stream))
        {
            foreach (LinearFeature stream in streams)
            {
                foreach (Hit hit in Intersections(crosser.Centreline, stream.Centreline))
                {
                    double angleDeg = LandMath.AcuteAngleDegrees(hit.CrosserDirection, hit.StreamDirection);
                    double yaw = DeckYaw(hit.CrosserDirection);
                    LandPoint axis = new(Math.Sin(yaw), Math.Cos(yaw));
                    double half = FootbridgeSpanM / 2.0;
                    bool inside = boundary.Contains(hit.Point)
                        && boundary.Contains(new LandPoint(hit.Point.X - axis.X * half, hit.Point.Z - axis.Z * half))
                        && boundary.Contains(new LandPoint(hit.Point.X + axis.X * half, hit.Point.Z + axis.Z * half));
                    LandscapeRefusalCode code;
                    if (!inside)
                    {
                        code = LandscapeRefusalCode.CrossingOutsideBoundary;
                    }
                    else if (crosser.Kind == LinearFeatureKind.ForestRoad)
                    {
                        code = LandscapeRefusalCode.RequiresCulvertOrRoadBridge;
                    }
                    else if (angleDeg < MinFootbridgeAngleDegrees - LandscapeTolerances.AngleToleranceDeg)
                    {
                        code = LandscapeRefusalCode.GrazingCrossingAngle;
                    }
                    else
                    {
                        bridgeNumber++;
                        bridges.Add(new FootbridgeRecord(
                            "FB-" + bridgeNumber.ToString("D3", CultureInfo.InvariantCulture),
                            crosser.Id,
                            stream.Id,
                            hit.Point,
                            FootbridgeSpanM,
                            FootbridgeDeckWidthM,
                            hit.StreamDirection,
                            angleDeg * Math.PI / 180.0,
                            yaw));
                        continue;
                    }
                    refusals.Add(new CrossingRefusal(crosser.Id, crosser.Kind, stream.Id, hit.Point, angleDeg, code));
                }
            }
        }
        return new CrossingPlan(bridges.AsReadOnly(), refusals.AsReadOnly());
    }

    private readonly record struct Hit(LandPoint Point, double Station, LandPoint CrosserDirection, LandPoint StreamDirection);

    /// <summary>Distinct crossings ordered by station along the crossing feature.</summary>
    private static List<Hit> Intersections(IReadOnlyList<LandPoint> crosser, IReadOnlyList<LandPoint> stream)
    {
        var hits = new List<Hit>();
        double stationStart = 0.0;
        for (int i = 0; i + 1 < crosser.Count; i++)
        {
            double segLength = LandMath.Distance(crosser[i], crosser[i + 1]);
            for (int j = 0; j + 1 < stream.Count; j++)
            {
                if (!LandMath.TrySegmentIntersection(crosser[i], crosser[i + 1], stream[j], stream[j + 1], out double t, out _))
                {
                    continue;
                }
                LandPoint x = LandMath.Lerp(crosser[i], crosser[i + 1], t);
                if (hits.Any(h => LandMath.Distance(h.Point, x) <= 1e-7))
                {
                    continue; // the same crossing found again at a shared vertex
                }
                hits.Add(new Hit(
                    x,
                    stationStart + t * segLength,
                    LandMath.Direction(crosser[i], crosser[i + 1]),
                    LandMath.Direction(stream[j], stream[j + 1])));
            }
            stationStart += segLength;
        }
        hits.Sort((a, b) => a.Station.CompareTo(b.Station));
        return hits;
    }

    /// <summary>Compass yaw of the deck axis, folded into [0, pi).</summary>
    private static double DeckYaw(LandPoint direction)
    {
        double yaw = LandMath.YawRadians(direction);
        if (yaw >= Math.PI - 1e-12)
        {
            yaw -= Math.PI;
        }
        return Math.Max(0.0, yaw);
    }
}
