namespace SitkaP1.Core.LandscapeFeatures.Authoring;

/// <summary>A small, neutral tree input: id, ground position in flat local metres, and whether it is alive.</summary>
public sealed record LandscapeTreeInput(string TreeId, double X, double Z, bool IsAlive = true);

public enum TreeExclusionKind
{
    None = 0,
    Stream = 1,
    WalkingPath = 2,
    Footbridge = 3,
    EntryGate = 4,
    Fence = 5,

    /// <summary>The position is not a real number, so no tree can stand there.</summary>
    InvalidPosition = 6,
}

/// <summary>Why a point is closed to trees, and which feature closes it.</summary>
public sealed record TreeExclusionReason(TreeExclusionKind Kind, string? FeatureId)
{
    public static TreeExclusionReason None { get; } = new(TreeExclusionKind.None, null);
}

/// <summary>
/// Answers "may a tree stand here?" for an authored layout. Trees are excluded inside a stream corridor, a walking
/// path, a footbridge deck or abutment, and within <see cref="AuthoringRules.FenceLineHalfWidthM"/> of a fence or
/// gate line (planned fences included, so their line stays clear). The stream wet margin never excludes trees.
/// Every test is edge-inclusive. Queries only: nothing here removes or changes a tree.
/// <para>
/// When a point is closed by more than one feature the reason names the first in this fixed order: stream, walking
/// path, footbridge, entry gate, fence (each kind in id order).
/// </para>
/// </summary>
public sealed class LandscapeTreeExclusionService
{
    private readonly List<Footprint> footprints = new();
    private readonly List<(StreamFeature Stream, Func<LandPoint, double, bool> Corridor)> streams = new();

    public LandscapeTreeExclusionService(LandscapeFeatureLayout? layout)
    {
        if (layout is null)
        {
            return;
        }
        foreach (StreamFeature s in layout.Streams)
        {
            Func<LandPoint, double, bool> corridor = StripTest(s.Centreline, s.CorridorWidthM);
            streams.Add((s, corridor));
            footprints.Add(new Footprint(TreeExclusionKind.Stream, s.Id, corridor));
        }
        foreach (WalkingPathFeature p in layout.Paths)
        {
            footprints.Add(new Footprint(TreeExclusionKind.WalkingPath, p.Id, StripTest(p.Centreline, p.WidthM)));
        }
        foreach (FootbridgeFeature b in layout.Footbridges)
        {
            footprints.Add(FootprintOf(b));
        }
        foreach (EntryGateFeature g in layout.EntryGates)
        {
            footprints.Add(FootprintOf(g));
        }
        foreach (FenceFeature f in layout.Fences)
        {
            footprints.Add(FootprintOf(f));
        }
    }

    /// <summary>
    /// True when a tree may not stand at (x, z) with the given clearance from every excluding footprint. A negative,
    /// NaN or infinite margin counts as zero. A non-finite position is always excluded.
    /// </summary>
    public bool IsPointExcludedForTree(double x, double z, double clearanceMarginM = 0.0) =>
        Find(x, z, clearanceMarginM).Kind != TreeExclusionKind.None;

    /// <summary>The reason a tree may not stand at (x, z) with no extra margin; agrees exactly with <see cref="IsPointExcludedForTree"/> at margin 0.</summary>
    public TreeExclusionReason GetExclusionReason(double x, double z) => Find(x, z, 0.0);

    /// <summary>
    /// True when (x, z) is in a stream's wet margin: beyond its corridor edge but within its wet margin width. This is
    /// information only (for example for a future moisture rule); it does not exclude trees.
    /// </summary>
    public bool IsInStreamWetMargin(double x, double z)
    {
        var p = new LandPoint(x, z);
        if (!p.IsFinite)
        {
            return false;
        }
        return streams.Any(s => !s.Corridor(p, 0.0) && s.Corridor(p, s.Stream.WetMarginWidthM));
    }

    /// <summary>
    /// Drops the candidate starting trees that stand on an excluded point. Survivors are the same objects, in their
    /// original order. Missing entries and trees with a non-finite position are dropped.
    /// </summary>
    public static IReadOnlyList<LandscapeTreeInput> FilterStartingTrees(IEnumerable<LandscapeTreeInput?>? candidates, LandscapeFeatureLayout? layout)
    {
        var service = new LandscapeTreeExclusionService(layout);
        var kept = new List<LandscapeTreeInput>();
        foreach (LandscapeTreeInput? tree in candidates ?? Array.Empty<LandscapeTreeInput?>())
        {
            if (tree is not null && !service.IsPointExcludedForTree(tree.X, tree.Z))
            {
                kept.Add(tree);
            }
        }
        return kept.AsReadOnly();
    }

    /// <summary>
    /// Ids of the living trees standing inside a proposed feature's footprint, in input order. It never removes or
    /// changes a tree; dead trees, missing entries and trees with a non-finite position are not reported.
    /// </summary>
    public static IReadOnlyList<string> FindConflictingStandingTrees(IEnumerable<LandscapeTreeInput?>? existingTrees, AuthoredFeature? proposedFeature)
    {
        var ids = new List<string>();
        Footprint? footprint = proposedFeature switch
        {
            StreamFeature s => new Footprint(TreeExclusionKind.Stream, s.Id, StripTest(s.Centreline, s.CorridorWidthM)),
            WalkingPathFeature p => new Footprint(TreeExclusionKind.WalkingPath, p.Id, StripTest(p.Centreline, p.WidthM)),
            FootbridgeFeature b => FootprintOf(b),
            EntryGateFeature g => FootprintOf(g),
            FenceFeature f => FootprintOf(f),
            _ => null,
        };
        if (footprint is null)
        {
            return ids.AsReadOnly();
        }
        foreach (LandscapeTreeInput? tree in existingTrees ?? Array.Empty<LandscapeTreeInput?>())
        {
            var p = new LandPoint(tree?.X ?? double.NaN, tree?.Z ?? double.NaN);
            if (tree is { IsAlive: true, TreeId: not null } && p.IsFinite && footprint.Contains(p, 0.0))
            {
                ids.Add(tree.TreeId);
            }
        }
        return ids.AsReadOnly();
    }

    private TreeExclusionReason Find(double x, double z, double marginM)
    {
        var p = new LandPoint(x, z);
        if (!p.IsFinite)
        {
            return new TreeExclusionReason(TreeExclusionKind.InvalidPosition, null);
        }
        double margin = double.IsFinite(marginM) && marginM > 0.0 ? marginM : 0.0;
        foreach (Footprint f in footprints)
        {
            if (f.Contains(p, margin))
            {
                return new TreeExclusionReason(f.Kind, f.FeatureId);
            }
        }
        return TreeExclusionReason.None;
    }

    private sealed record Footprint(TreeExclusionKind Kind, string FeatureId, Func<LandPoint, double, bool> Contains);

    /// <summary>
    /// The flat-ended, mitre-joined strip P1 uses. A shape the strip cannot be built for (only possible for a layout
    /// that broke the rules) falls back to "within half the width of the centreline".
    /// </summary>
    private static Func<LandPoint, double, bool> StripTest(IReadOnlyList<LandPoint> centreline, double widthM)
    {
        if (StripGeometry.TryCreate(centreline, widthM, out StripGeometry? strip) == StripGeometryProblem.None)
        {
            return (p, m) => strip!.ContainsWithin(p, m);
        }
        if (centreline.Count < 2 || !double.IsFinite(widthM))
        {
            return (_, _) => false;
        }
        return (p, m) => AuthoringGeometry.DistanceToPolyline(p, centreline, false) <= widthM / 2.0 + m + LandscapeTolerances.GeometryEpsilonM;
    }

    private static Footprint FootprintOf(FootbridgeFeature b)
    {
        IReadOnlyList<IReadOnlyList<LandPoint>> pieces = b.FullFootprint;
        return new Footprint(TreeExclusionKind.Footbridge, b.Id, (p, m) => pieces.Any(piece => ConvexPieces.ContainsWithin(piece, p, m)));
    }

    private static Footprint FootprintOf(EntryGateFeature g)
    {
        (LandPoint a, LandPoint b) = g.GateLine;
        return new Footprint(TreeExclusionKind.EntryGate, g.Id,
            (p, m) => LandMath.PointSegmentDistance(p, a, b) <= AuthoringRules.FenceLineHalfWidthM + m + LandscapeTolerances.GeometryEpsilonM);
    }

    private static Footprint FootprintOf(FenceFeature f)
    {
        if (f.Points.Count < 2)
        {
            return new Footprint(TreeExclusionKind.Fence, f.Id, (_, _) => false);
        }
        return new Footprint(TreeExclusionKind.Fence, f.Id,
            (p, m) => AuthoringGeometry.DistanceToPolyline(p, f.Points, f.IsClosed) <= AuthoringRules.FenceLineHalfWidthM + m + LandscapeTolerances.GeometryEpsilonM);
    }
}
