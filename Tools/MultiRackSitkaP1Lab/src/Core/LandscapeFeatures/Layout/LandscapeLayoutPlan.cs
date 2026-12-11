using System.Globalization;
using System.Text;

namespace SitkaP1.Core.LandscapeFeatures;

public enum GatewayFeatureKind
{
    ForestRoad = 0,
    WalkingPath = 1,
    Stream = 2,
    ExtractionRack = 3,
}

/// <summary>
/// Where a road, path, stream or extraction rack touches or crosses the woodland outer boundary.
/// <see cref="OutwardNormal"/> is the unit normal of the boundary pointing out of the woodland (at a boundary
/// vertex, the normalised sum of both edges' outward normals). <see cref="WidthM"/> is the feature's corridor width.
/// </summary>
public sealed record BoundaryGateway(
    string GatewayId,
    GatewayFeatureKind FeatureKind,
    string FeatureId,
    LandPoint Position,
    double WidthM,
    LandPoint OutwardNormal);

/// <summary>Minimal local living-stem input for the read-only intersection preview.</summary>
public sealed record LandscapeStemInput(string StemId, double X, double Z, bool IsCropTree);

/// <summary>
/// A living stem that lies inside a built landscape feature. Preview only: building the feature would require
/// removing the stem, but nothing is removed, unmarked or changed here.
/// </summary>
public sealed record StemIntersectionPreview(
    string StemId,
    LandPoint Position,
    bool IsCropTree,
    IReadOnlyList<string> FeatureIds,
    string? CropTreeAdvisory);

/// <summary>
/// Immutable snapshot of a planned landscape layout: linear features, footbridges, crossing refusals, boundary
/// gateways, optional fences, combined tree exclusion and excluded-ground totals. Everything is in canonical
/// order (feature acceptance order, then station along the feature), formatted with the invariant culture.
/// </summary>
public sealed class LandscapeLayoutPlan
{
    private readonly IReadOnlyList<IReadOnlyList<LandPoint>> footbridgeDecks;

    private LandscapeLayoutPlan(
        LandscapeBoundary boundary,
        IReadOnlyList<LinearFeature> features,
        CrossingPlan crossings,
        IReadOnlyList<BoundaryGateway> gateways,
        FencePlan? fences)
    {
        Boundary = boundary;
        Features = features;
        Crossings = crossings;
        Gateways = gateways;
        Fences = fences;
        footbridgeDecks = crossings.Footbridges.Select(b => b.DeckFootprint).ToList().AsReadOnly();

        var exclusionPieces = new List<IReadOnlyList<LandPoint>>();
        foreach (LinearFeature f in features)
        {
            exclusionPieces.AddRange(f.Exclusion.Pieces);
        }
        exclusionPieces.AddRange(footbridgeDecks);
        TotalExcludedM2 = ConvexPieces.UnionFootprintWithin(boundary.Vertices, exclusionPieces);
        TotalExcludedPercent = 100.0 * TotalExcludedM2 / boundary.FootprintM2;

        var roadPieces = new List<IReadOnlyList<LandPoint>>();
        foreach (LinearFeature f in features.Where(f => f.IsBuiltInfrastructure))
        {
            roadPieces.AddRange(f.Corridor.Pieces);
        }
        BuiltInfrastructureLossM2 = ConvexPieces.UnionFootprintWithin(boundary.Vertices, roadPieces);
        BuiltInfrastructureLossPercent = 100.0 * BuiltInfrastructureLossM2 / boundary.FootprintM2;
    }

    public LandscapeBoundary Boundary { get; }
    public IReadOnlyList<LinearFeature> Features { get; }
    public CrossingPlan Crossings { get; }
    public IReadOnlyList<FootbridgeRecord> Footbridges => Crossings.Footbridges;
    public IReadOnlyList<CrossingRefusal> CrossingRefusals => Crossings.Refusals;
    public IReadOnlyList<BoundaryGateway> Gateways { get; }
    public FencePlan? Fences { get; }

    /// <summary>Union of every tree-exclusion footprint (roads, paths, streams, footbridge decks) inside the woodland.</summary>
    public double TotalExcludedM2 { get; }

    public double TotalExcludedPercent { get; }

    /// <summary>Union of forest-road corridors inside the woodland: ground lost to built infrastructure.</summary>
    public double BuiltInfrastructureLossM2 { get; }

    public double BuiltInfrastructureLossPercent { get; }

    /// <summary>
    /// Builds the snapshot. Crossings are computed here from the features (so they always agree). Racks are only
    /// used for boundary gateways; racks with fewer than two finite points are ignored.
    /// </summary>
    public static LandscapeLayoutPlan Build(
        LandscapeBoundary boundary,
        IEnumerable<LinearFeature> features,
        IEnumerable<RackCentrelineInput>? racks = null,
        FencePlan? fences = null)
    {
        ArgumentNullException.ThrowIfNull(boundary);
        ArgumentNullException.ThrowIfNull(features);
        List<LinearFeature> ordered = features.OrderBy(f => f.Sequence).ToList();
        CrossingPlan crossings = CrossingPlanner.Plan(boundary, ordered);

        var found = new List<(GatewayFeatureKind Kind, string Id, LandPoint Position, double Width, LandPoint Normal)>();
        foreach (LinearFeature f in ordered)
        {
            GatewayFeatureKind kind = f.Kind switch
            {
                LinearFeatureKind.ForestRoad => GatewayFeatureKind.ForestRoad,
                LinearFeatureKind.WalkingPath => GatewayFeatureKind.WalkingPath,
                _ => GatewayFeatureKind.Stream,
            };
            foreach ((LandPoint p, LandPoint n) in BoundaryTouches(boundary, f.Centreline))
            {
                found.Add((kind, f.Id, p, f.WidthM, n));
            }
        }
        foreach (RackCentrelineInput r in (racks ?? Array.Empty<RackCentrelineInput>()).OrderBy(r => r.RackId, StringComparer.Ordinal))
        {
            if (r.Centreline is not { Count: >= 2 } || r.Centreline.Any(p => !p.IsFinite))
            {
                continue;
            }
            foreach ((LandPoint p, LandPoint n) in BoundaryTouches(boundary, r.Centreline))
            {
                found.Add((GatewayFeatureKind.ExtractionRack, r.RackId, p, r.WidthM, n));
            }
        }
        var gateways = new List<BoundaryGateway>(found.Count);
        for (int i = 0; i < found.Count; i++)
        {
            gateways.Add(new BoundaryGateway(
                "BG-" + (i + 1).ToString("D3", CultureInfo.InvariantCulture),
                found[i].Kind, found[i].Id, found[i].Position, found[i].Width, found[i].Normal));
        }
        return new LandscapeLayoutPlan(boundary, ordered.AsReadOnly(), crossings, gateways.AsReadOnly(), fences);
    }

    /// <summary>
    /// True when (x, z) is woodland ground inside, or within <paramref name="marginM"/> of, any road, path or stream
    /// exclusion footprint or footbridge deck (edge-inclusive). Points outside the woodland boundary return false:
    /// this query answers whether a landscape feature excludes planting, and nothing is planted outside anyway.
    /// </summary>
    public bool IsPlantingExcluded(double x, double z, double marginM = 0.0)
    {
        if (!double.IsFinite(marginM) || marginM < 0.0)
        {
            throw new ArgumentOutOfRangeException(nameof(marginM), marginM, "Margin must be finite and non-negative.");
        }
        var p = new LandPoint(x, z);
        if (!Boundary.Contains(p))
        {
            return false;
        }
        return ExcludingFeatureIds(p, marginM).Count > 0;
    }

    /// <summary>Read-only riparian moisture-influence sample at (x, z); see <see cref="RiparianInfluence.Query"/>.</summary>
    public RiparianInfluenceSample QueryRiparianInfluence(double x, double z) =>
        RiparianInfluence.Query(Boundary, Features, new LandPoint(x, z));

    /// <summary>
    /// Read-only preview of living stems standing inside any built feature (margin 0, woodland ground only). Crop
    /// Trees get an advisory. Inputs are only read: no stem is removed, moved or unmarked. Output is ordered by
    /// stem id (ordinal), then input order.
    /// </summary>
    public IReadOnlyList<StemIntersectionPreview> EvaluateStemIntersections(IEnumerable<LandscapeStemInput> livingStems)
    {
        ArgumentNullException.ThrowIfNull(livingStems);
        var previews = new List<StemIntersectionPreview>();
        foreach (LandscapeStemInput stem in livingStems.Where(s => s is not null).OrderBy(s => s.StemId, StringComparer.Ordinal))
        {
            var p = new LandPoint(stem.X, stem.Z);
            if (!p.IsFinite || !Boundary.Contains(p))
            {
                continue;
            }
            IReadOnlyList<string> ids = ExcludingFeatureIds(p, 0.0);
            if (ids.Count == 0)
            {
                continue;
            }
            string? advisory = stem.IsCropTree
                ? "Crop Tree " + stem.StemId + " stands inside " + string.Join(", ", ids)
                  + "; building would require its removal. Advisory only: the Crop Tree mark is unchanged."
                : null;
            previews.Add(new StemIntersectionPreview(stem.StemId, p, stem.IsCropTree, ids, advisory));
        }
        return previews.AsReadOnly();
    }

    private IReadOnlyList<string> ExcludingFeatureIds(LandPoint p, double marginM)
    {
        var ids = new List<string>();
        foreach (LinearFeature f in Features)
        {
            if (f.ExcludesTreesAt(p, marginM))
            {
                ids.Add(f.Id);
            }
        }
        for (int i = 0; i < footbridgeDecks.Count; i++)
        {
            if (ConvexPieces.ContainsWithin(footbridgeDecks[i], p, marginM))
            {
                ids.Add(Crossings.Footbridges[i].Id);
            }
        }
        return ids;
    }

    /// <summary>Boundary touches/crossings of a centreline, deduplicated and ordered by station along it.</summary>
    private static List<(LandPoint Position, LandPoint Normal)> BoundaryTouches(LandscapeBoundary boundary, IReadOnlyList<LandPoint> line)
    {
        var hits = new List<(LandPoint P, double Station, LandPoint N)>();
        IReadOnlyList<LandPoint> ring = boundary.Vertices;
        double stationStart = 0.0;
        for (int i = 0; i + 1 < line.Count; i++)
        {
            double segLength = LandMath.Distance(line[i], line[i + 1]);
            for (int e = 0; e < ring.Count; e++)
            {
                if (!LandMath.TrySegmentIntersection(line[i], line[i + 1], ring[e], ring[(e + 1) % ring.Count], out double t, out _))
                {
                    continue;
                }
                LandPoint x = LandMath.Lerp(line[i], line[i + 1], t);
                if (hits.Any(h => LandMath.Distance(h.P, x) <= 1e-7))
                {
                    continue;
                }
                boundary.TryOutwardNormalAt(x, out LandPoint n);
                hits.Add((x, stationStart + t * segLength, n));
            }
            stationStart += segLength;
        }
        hits.Sort((a, b) => a.Station.CompareTo(b.Station));
        return hits.Select(h => (h.P, h.N)).ToList();
    }

    /// <summary>Canonical text of the whole snapshot (invariant culture, fixed six-decimal numbers).</summary>
    public string ToCanonicalText()
    {
        var sb = new StringBuilder();
        sb.Append("boundary m2=").Append(LandscapeCanonical.F(Boundary.FootprintM2));
        foreach (LandPoint v in Boundary.Vertices)
        {
            sb.Append(' ').Append(LandscapeCanonical.P(v));
        }
        sb.Append('\n');
        foreach (LinearFeature f in Features)
        {
            f.AppendCanonical(sb);
        }
        Crossings.AppendCanonical(sb);
        foreach (BoundaryGateway g in Gateways)
        {
            sb.Append("gateway ").Append(g.GatewayId).Append(' ').Append(g.FeatureKind).Append(' ').Append(g.FeatureId)
              .Append(" at=").Append(LandscapeCanonical.P(g.Position)).Append(" w=").Append(LandscapeCanonical.F(g.WidthM))
              .Append(" n=").Append(LandscapeCanonical.P(g.OutwardNormal)).Append('\n');
        }
        sb.Append("excluded m2=").Append(LandscapeCanonical.F(TotalExcludedM2)).Append(" pct=").Append(LandscapeCanonical.F(TotalExcludedPercent))
          .Append(" builtLoss m2=").Append(LandscapeCanonical.F(BuiltInfrastructureLossM2)).Append(" pct=").Append(LandscapeCanonical.F(BuiltInfrastructureLossPercent))
          .Append('\n');
        if (Fences is not null)
        {
            sb.Append(Fences.ToCanonicalText());
        }
        return sb.ToString();
    }

    public string Sha256() => LandscapeCanonical.Sha256Hex(ToCanonicalText());
}
