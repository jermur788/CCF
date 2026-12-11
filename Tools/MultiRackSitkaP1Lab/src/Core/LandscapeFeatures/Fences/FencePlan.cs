using System.Text;

namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>One accepted fence line with its renderable elements.</summary>
public sealed record FenceLine(
    string Id,
    FenceKind Kind,
    IReadOnlyList<LandPoint> Vertices,
    bool Closed,
    double HeightM,
    double PitchM,
    int InstallationYear,
    int AgeYears,
    FenceCondition Condition,
    IReadOnlyList<double> BreachStationsM,
    double LengthM,
    IReadOnlyList<FenceElement> Elements)
{
    /// <summary>A post-and-wire stock fence never excludes deer; only a deer-mesh enclosure can.</summary>
    public bool CanExcludeDeer => Kind == FenceKind.DeerMesh;
}

/// <summary>
/// A closed, non-self-intersecting deer-mesh ring. It protects its interior only when the fence is intact and every
/// attached access gate is closed; otherwise the whole enclosure is exposed (never a partial percentage).
/// </summary>
public sealed class ProtectedEnclosure
{
    internal ProtectedEnclosure(
        string id,
        string fenceId,
        IReadOnlyList<LandPoint> ring,
        double perimeterM,
        double areaM2,
        int installationYear,
        FenceCondition condition,
        IReadOnlyList<WoodlandAccessGate> gates)
    {
        Id = id;
        FenceId = fenceId;
        Ring = ring;
        PerimeterM = perimeterM;
        AreaM2 = areaM2;
        InstallationYear = installationYear;
        Condition = condition;
        Gates = gates;
    }

    public string Id { get; }
    public string FenceId { get; }

    /// <summary>The enclosure ring, counter-clockwise from the smallest-X vertex.</summary>
    public IReadOnlyList<LandPoint> Ring { get; }

    public double PerimeterM { get; }
    public double AreaM2 { get; }
    public int InstallationYear { get; }
    public FenceCondition Condition { get; }
    public IReadOnlyList<WoodlandAccessGate> Gates { get; }

    /// <summary>True only when intact and every attached gate is closed.</summary>
    public bool IsProtecting => Condition == FenceCondition.Intact && Gates.All(g => g.State == GateState.Closed);

    /// <summary>Exact edge-inclusive point-in-polygon test, gated by <see cref="IsProtecting"/>.</summary>
    public bool Protects(LandPoint p) => IsProtecting && LandMath.RingContains(Ring, p);
}

public sealed class FencePlan
{
    internal FencePlan(
        IReadOnlyList<FenceLine> fences,
        IReadOnlyList<WoodlandAccessGate> gates,
        IReadOnlyList<WalkingPathStile> stiles,
        IReadOnlyList<ProtectedEnclosure> enclosures,
        IReadOnlyList<PostInspectionAdvisory> advisories,
        IReadOnlyList<FenceRefusal> refusals)
    {
        Fences = fences;
        Gates = gates;
        Stiles = stiles;
        Enclosures = enclosures;
        Advisories = advisories;
        Refusals = refusals;
    }

    public IReadOnlyList<FenceLine> Fences { get; }
    public IReadOnlyList<WoodlandAccessGate> Gates { get; }
    public IReadOnlyList<WalkingPathStile> Stiles { get; }
    public IReadOnlyList<ProtectedEnclosure> Enclosures { get; }
    public IReadOnlyList<PostInspectionAdvisory> Advisories { get; }
    public IReadOnlyList<FenceRefusal> Refusals { get; }

    /// <summary>
    /// True only inside (edge-inclusive) a closed deer-mesh enclosure that is intact with every gate closed.
    /// Post-and-wire fences never count.
    /// </summary>
    public bool IsProtectedFromDeer(double x, double z)
    {
        var p = new LandPoint(x, z);
        return Enclosures.Any(e => e.Protects(p));
    }

    public string ToCanonicalText()
    {
        var sb = new StringBuilder();
        foreach (FenceLine f in Fences)
        {
            sb.Append("fence ").Append(f.Id).Append(" kind=").Append(f.Kind).Append(" closed=").Append(LandscapeCanonical.B(f.Closed))
              .Append(" h=").Append(LandscapeCanonical.F(f.HeightM)).Append(" pitch=").Append(LandscapeCanonical.F(f.PitchM))
              .Append(" installed=").Append(LandscapeCanonical.I(f.InstallationYear)).Append(" age=").Append(LandscapeCanonical.I(f.AgeYears))
              .Append(" cond=").Append(f.Condition).Append(" len=").Append(LandscapeCanonical.F(f.LengthM))
              .Append(" deer=").Append(LandscapeCanonical.B(f.CanExcludeDeer)).Append('\n');
            foreach (FenceElement e in f.Elements)
            {
                sb.Append("  el ").Append(LandscapeCanonical.I(e.Index)).Append(' ').Append(e.Kind).Append(" edge=").Append(LandscapeCanonical.I(e.EdgeIndex))
                  .Append(' ').Append(LandscapeCanonical.P(e.Start)).Append("->").Append(LandscapeCanonical.P(e.End))
                  .Append(" len=").Append(LandscapeCanonical.F(e.LengthM)).Append(" ps=").Append(LandscapeCanonical.B(e.PostStart))
                  .Append(" pe=").Append(LandscapeCanonical.B(e.PostEnd)).Append(" yaw=").Append(LandscapeCanonical.F(e.YawRadians))
                  .Append(e.GateId is null ? string.Empty : " gate=" + e.GateId).Append('\n');
            }
        }
        foreach (WoodlandAccessGate g in Gates)
        {
            sb.Append("gate ").Append(g.Id).Append(" fence=").Append(g.FenceId).Append(" serves=").Append(g.ServedFeatureId)
              .Append('/').Append(g.ServedFeatureKind).Append(" c=").Append(LandscapeCanonical.P(g.Centre))
              .Append(" posts=").Append(LandscapeCanonical.P(g.PostStartPosition)).Append(LandscapeCanonical.P(g.PostEndPosition))
              .Append(" clear=").Append(LandscapeCanonical.F(g.ClearOpeningM)).Append(" p2p=").Append(LandscapeCanonical.F(g.PostToPostM))
              .Append(" state=").Append(g.State).Append(" yaw=").Append(LandscapeCanonical.F(g.YawRadians)).Append('\n');
        }
        foreach (WalkingPathStile s in Stiles)
        {
            sb.Append("stile ").Append(s.Id).Append(" fence=").Append(s.FenceId).Append(" path=").Append(s.PathId)
              .Append(" cross=").Append(LandscapeCanonical.P(s.PathCrossingPoint)).Append(" c=").Append(LandscapeCanonical.P(s.Centre))
              .Append(" w=").Append(LandscapeCanonical.F(s.WidthM)).Append(" host=").Append(LandscapeCanonical.I(s.HostElementIndex))
              .Append(" yaw=").Append(LandscapeCanonical.F(s.YawRadians)).Append('\n');
        }
        foreach (ProtectedEnclosure e in Enclosures)
        {
            sb.Append("enclosure ").Append(e.Id).Append(" fence=").Append(e.FenceId).Append(" perim=").Append(LandscapeCanonical.F(e.PerimeterM))
              .Append(" area=").Append(LandscapeCanonical.F(e.AreaM2)).Append(" installed=").Append(LandscapeCanonical.I(e.InstallationYear))
              .Append(" cond=").Append(e.Condition).Append(" gates=").Append(string.Join(",", e.Gates.Select(g => g.Id)))
              .Append(" protecting=").Append(LandscapeCanonical.B(e.IsProtecting)).Append('\n');
        }
        foreach (PostInspectionAdvisory a in Advisories)
        {
            sb.Append("advisory ").Append(a.FenceId).Append(" age=").Append(LandscapeCanonical.I(a.AgeYears))
              .Append(" horizon=").Append(LandscapeCanonical.I(a.ServiceLifeHorizonYears)).Append('\n');
        }
        foreach (FenceRefusal r in Refusals)
        {
            sb.Append("fence-refused req=").Append(LandscapeCanonical.I(r.RequestIndex)).Append(" fence=").Append(r.FenceId ?? "-")
              .Append(" feature=").Append(r.FeatureId ?? "-").Append(" code=").Append(r.Code).Append('\n');
        }
        return sb.ToString();
    }
}
