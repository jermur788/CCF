namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>
/// Result of a read-only riparian moisture-influence query. <see cref="Weight"/> is 1 at the water channel edge
/// (and inside the channel) and falls linearly to 0 at the outer edge of the influence strip. It is a gameplay
/// calibration signal for other systems to read; nothing in this module changes moisture classes.
/// </summary>
public sealed record RiparianInfluenceSample(
    string? StreamId,
    double DistanceToCentrelineM,
    double DistanceFromChannelEdgeM,
    bool IsInChannel,
    bool IsInInfluenceStrip,
    double Weight)
{
    public static RiparianInfluenceSample None { get; } = new(null, double.PositiveInfinity, double.PositiveInfinity, false, false, 0.0);
}

public static class RiparianInfluence
{
    /// <summary>
    /// Nearest stream within the influence strip (ties broken by canonical feature order). Points outside the
    /// woodland boundary return <see cref="RiparianInfluenceSample.None"/>. Pure query: inputs are never changed.
    /// </summary>
    public static RiparianInfluenceSample Query(LandscapeBoundary boundary, IEnumerable<LinearFeature> features, LandPoint p)
    {
        if (!boundary.Contains(p))
        {
            return RiparianInfluenceSample.None;
        }
        LinearFeature? nearest = null;
        double best = double.PositiveInfinity;
        foreach (LinearFeature f in features.Where(f => f.Kind == LinearFeatureKind.Stream).OrderBy(f => f.Sequence))
        {
            double d = f.Corridor.CentrelineDistance(p);
            if (d < best)
            {
                best = d;
                nearest = f;
            }
        }
        if (nearest is null)
        {
            return RiparianInfluenceSample.None;
        }
        double halfChannel = LinearFeatureRules.StreamChannelWidthM / 2.0;
        double fromEdge = Math.Max(0.0, best - halfChannel);
        bool inChannel = best <= halfChannel + LandscapeTolerances.GeometryEpsilonM;
        double width = LinearFeatureRules.RiparianInfluenceWidthM;
        bool inStrip = fromEdge <= width + LandscapeTolerances.GeometryEpsilonM;
        if (!inStrip)
        {
            return RiparianInfluenceSample.None;
        }
        double weight = inChannel ? 1.0 : Math.Clamp(1.0 - fromEdge / width, 0.0, 1.0);
        return new RiparianInfluenceSample(nearest.Id, best, fromEdge, inChannel, true, weight);
    }
}
