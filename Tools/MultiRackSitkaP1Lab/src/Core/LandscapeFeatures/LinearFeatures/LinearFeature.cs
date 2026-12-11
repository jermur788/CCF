using System.Text;

namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>A request to add one linear feature. A null width means the kind's default.</summary>
public sealed record LinearFeatureRequest(LinearFeatureKind Kind, IReadOnlyList<LandPoint> Centreline, double? WidthM = null);

/// <summary>Outcome of <see cref="LandscapeCorridorPlanner.TryAdd"/>. Refusals never consume an id.</summary>
public sealed record LinearFeatureResult(
    bool Accepted,
    LinearFeature? Feature,
    LandscapeRefusalCode Refusal,
    string? ConflictingFeatureId);

/// <summary>4.0 m module metadata for one original centreline segment.</summary>
public sealed record SnapRun(int SegmentIndex, double LengthM, int FullModules, double RemainderM, bool IsOnGrid);

/// <summary>Bend metadata at an interior centreline vertex (streams snap to a 30 degree bend grid).</summary>
public sealed record BendSnap(int VertexIndex, double TurnDegrees, double NearestGridTurnDegrees, bool IsOnGrid);

/// <summary>
/// One accepted linear feature. Immutable. Geometry is kept both as entered and clipped to the woodland boundary.
/// </summary>
public sealed class LinearFeature
{
    internal LinearFeature(
        string id,
        int sequence,
        LinearFeatureKind kind,
        StripGeometry corridor,
        StripGeometry exclusion,
        IReadOnlyList<IReadOnlyList<LandPoint>> clippedPieces,
        double corridorFootprintWithinM2,
        double exclusionFootprintWithinM2,
        double woodlandM2)
    {
        LinearFeatureProfile profile = LinearFeatureRules.For(kind);
        Id = id;
        Sequence = sequence;
        Kind = kind;
        Corridor = corridor;
        Exclusion = exclusion;
        Centreline = corridor.Points;
        WidthM = corridor.WidthM;
        InnerWidthM = profile.InnerWidthM;
        ExclusionHalfWidthM = exclusion.HalfWidthM;
        SnapPitchM = profile.SnapPitchM;
        IsBuiltInfrastructure = profile.IsBuiltInfrastructure;
        PermanentlyExcludesRegeneration = profile.PermanentlyExcludesRegeneration;
        LengthM = corridor.LengthM;
        ClippedPieces = clippedPieces;
        ClippedLengthM = clippedPieces.Sum(LandMath.PolylineLength);
        CorridorFootprintWithinWoodlandM2 = corridorFootprintWithinM2;
        ExclusionFootprintWithinWoodlandM2 = exclusionFootprintWithinM2;
        CorridorPercentOfWoodland = woodlandM2 > 0.0 ? 100.0 * corridorFootprintWithinM2 / woodlandM2 : 0.0;
        SnapRuns = BuildSnapRuns(corridor.Points, profile.SnapPitchM);
        BendSnaps = kind == LinearFeatureKind.Stream ? BuildBendSnaps(corridor.Points) : Array.Empty<BendSnap>();
    }

    public string Id { get; }

    /// <summary>Acceptance order (1-based); canonical ordering uses it.</summary>
    public int Sequence { get; }

    public LinearFeatureKind Kind { get; }

    /// <summary>The centreline as entered (not clipped).</summary>
    public IReadOnlyList<LandPoint> Centreline { get; }

    /// <summary>Total corridor width (path verge, road corridor, stream corridor).</summary>
    public double WidthM { get; }

    /// <summary>Path tread, road running surface or stream water channel width.</summary>
    public double InnerWidthM { get; }

    /// <summary>Half-width of the tree-exclusion footprint (stream: 1.72 m floor mask).</summary>
    public double ExclusionHalfWidthM { get; }

    public double SnapPitchM { get; }

    /// <summary>True for forest roads: their corridor is recorded as ground lost to built infrastructure.</summary>
    public bool IsBuiltInfrastructure { get; }

    /// <summary>Roads and streams permanently exclude trees and regeneration from their exclusion footprint.</summary>
    public bool PermanentlyExcludesRegeneration { get; }

    public double LengthM { get; }

    /// <summary>The centreline clipped to the woodland boundary (possibly several pieces on a concave boundary).</summary>
    public IReadOnlyList<IReadOnlyList<LandPoint>> ClippedPieces { get; }

    public double ClippedLengthM { get; }

    /// <summary>Full-width corridor footprint inside the woodland, square metres. For roads this is the built-infrastructure loss.</summary>
    public double CorridorFootprintWithinWoodlandM2 { get; }

    public double CorridorPercentOfWoodland { get; }

    /// <summary>Tree-exclusion footprint inside the woodland, square metres.</summary>
    public double ExclusionFootprintWithinWoodlandM2 { get; }

    /// <summary>Built-infrastructure loss in square metres (roads only; zero for other kinds).</summary>
    public double BuiltInfrastructureLossM2 => IsBuiltInfrastructure ? CorridorFootprintWithinWoodlandM2 : 0.0;

    /// <summary>Built-infrastructure loss as a percentage of the woodland (roads only).</summary>
    public double BuiltInfrastructureLossPercent => IsBuiltInfrastructure ? CorridorPercentOfWoodland : 0.0;

    public IReadOnlyList<SnapRun> SnapRuns { get; }

    /// <summary>Stream bend snap metadata (empty for other kinds).</summary>
    public IReadOnlyList<BendSnap> BendSnaps { get; }

    internal StripGeometry Corridor { get; }
    internal StripGeometry Exclusion { get; }

    /// <summary>True when p is inside this feature's tree-exclusion footprint or within the margin of it.</summary>
    public bool ExcludesTreesAt(LandPoint p, double marginM = 0.0) => Exclusion.ContainsWithin(p, marginM);

    private static IReadOnlyList<SnapRun> BuildSnapRuns(IReadOnlyList<LandPoint> pts, double pitch)
    {
        var runs = new List<SnapRun>();
        for (int i = 0; i + 1 < pts.Count; i++)
        {
            double length = LandMath.Distance(pts[i], pts[i + 1]);
            int full = (int)Math.Floor(length / pitch + 1e-9);
            double remainder = Math.Max(0.0, length - full * pitch);
            if (remainder <= LandscapeTolerances.LengthToleranceM)
            {
                remainder = 0.0;
            }
            runs.Add(new SnapRun(i, length, full, remainder, remainder == 0.0));
        }
        return runs;
    }

    private static IReadOnlyList<BendSnap> BuildBendSnaps(IReadOnlyList<LandPoint> pts)
    {
        var bends = new List<BendSnap>();
        for (int i = 1; i + 1 < pts.Count; i++)
        {
            double turn = StripGeometry.TurnDegrees(pts[i - 1], pts[i], pts[i + 1]);
            double grid = LinearFeatureRules.StreamBendGridDegrees;
            double nearest = Math.Round(turn / grid, MidpointRounding.AwayFromZero) * grid;
            bool onGrid = Math.Abs(turn - nearest) <= 1e-6;
            bends.Add(new BendSnap(i, turn, nearest, onGrid));
        }
        return bends;
    }

    internal void AppendCanonical(StringBuilder sb)
    {
        sb.Append("feature ").Append(Id).Append(" kind=").Append(Kind).Append(" w=").Append(LandscapeCanonical.F(WidthM))
          .Append(" inner=").Append(LandscapeCanonical.F(InnerWidthM))
          .Append(" exclHalf=").Append(LandscapeCanonical.F(ExclusionHalfWidthM))
          .Append(" len=").Append(LandscapeCanonical.F(LengthM))
          .Append(" clipLen=").Append(LandscapeCanonical.F(ClippedLengthM))
          .Append(" corridorM2=").Append(LandscapeCanonical.F(CorridorFootprintWithinWoodlandM2))
          .Append(" corridorPct=").Append(LandscapeCanonical.F(CorridorPercentOfWoodland))
          .Append(" exclM2=").Append(LandscapeCanonical.F(ExclusionFootprintWithinWoodlandM2))
          .Append(" builtLossM2=").Append(LandscapeCanonical.F(BuiltInfrastructureLossM2))
          .Append(" permanent=").Append(LandscapeCanonical.B(PermanentlyExcludesRegeneration))
          .Append('\n');
        sb.Append("  centreline");
        foreach (LandPoint p in Centreline)
        {
            sb.Append(' ').Append(LandscapeCanonical.P(p));
        }
        sb.Append('\n');
        for (int i = 0; i < ClippedPieces.Count; i++)
        {
            sb.Append("  clipped[").Append(LandscapeCanonical.I(i)).Append(']');
            foreach (LandPoint p in ClippedPieces[i])
            {
                sb.Append(' ').Append(LandscapeCanonical.P(p));
            }
            sb.Append('\n');
        }
        foreach (SnapRun r in SnapRuns)
        {
            sb.Append("  snap seg=").Append(LandscapeCanonical.I(r.SegmentIndex)).Append(" len=").Append(LandscapeCanonical.F(r.LengthM))
              .Append(" modules=").Append(LandscapeCanonical.I(r.FullModules)).Append(" rem=").Append(LandscapeCanonical.F(r.RemainderM))
              .Append(" onGrid=").Append(LandscapeCanonical.B(r.IsOnGrid)).Append('\n');
        }
        foreach (BendSnap b in BendSnaps)
        {
            sb.Append("  bend v=").Append(LandscapeCanonical.I(b.VertexIndex)).Append(" turn=").Append(LandscapeCanonical.F(b.TurnDegrees))
              .Append(" grid=").Append(LandscapeCanonical.F(b.NearestGridTurnDegrees)).Append(" onGrid=").Append(LandscapeCanonical.B(b.IsOnGrid)).Append('\n');
        }
    }
}
