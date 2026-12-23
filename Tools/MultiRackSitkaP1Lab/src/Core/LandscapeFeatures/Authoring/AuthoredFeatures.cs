namespace SitkaP1.Core.LandscapeFeatures.Authoring;

/// <summary>Stock fence marks a boundary only; deer fence can protect the woodland from browsing deer.</summary>
public enum LandscapeFenceKind
{
    StockFence = 0,
    DeerFence = 1,
}

/// <summary>A planned fence is drawn but not built, so it never protects anything.</summary>
public enum LandscapeFenceStatus
{
    Intact = 0,
    Breached = 1,
    Planned = 2,
}

public enum EntryGateState
{
    Closed = 0,
    Open = 1,
}

/// <summary>
/// Base of every authored landscape feature. Features are immutable; the planner returns a new layout for every
/// change. Only this assembly can create features (through the planner or the JSON serializer).
/// </summary>
public abstract class AuthoredFeature
{
    private protected AuthoredFeature(string id)
    {
        Id = id;
    }

    public string Id { get; }
}

/// <summary>A stream: centreline in flat local metres with a corridor (channel plus wet banks).</summary>
public sealed class StreamFeature : AuthoredFeature
{
    internal StreamFeature(string id, IReadOnlyList<LandPoint> centreline, double corridorWidthM, double wetMarginWidthM)
        : base(id)
    {
        Centreline = Array.AsReadOnly(centreline.ToArray());
        CorridorWidthM = corridorWidthM;
        WetMarginWidthM = wetMarginWidthM;
    }

    /// <summary>The centreline as entered. It may run past the woodland edge; rules use the part inside.</summary>
    public IReadOnlyList<LandPoint> Centreline { get; }

    /// <summary>Full corridor width: active channel plus sloping wet banks. Trees are excluded across all of it.</summary>
    public double CorridorWidthM { get; }

    /// <summary>Damp strip beyond each bank edge. Queryable only: it does not exclude trees or change growth maths.</summary>
    public double WetMarginWidthM { get; }

    /// <summary>Active channel width (see <see cref="AuthoringRules.StreamChannelShareOfCorridor"/>).</summary>
    public double ChannelWidthM => AuthoringRules.StreamChannelWidthM(CorridorWidthM);
}

/// <summary>A pedestrian walking path. It is never a machine route.</summary>
public sealed class WalkingPathFeature : AuthoredFeature
{
    internal WalkingPathFeature(string id, IReadOnlyList<LandPoint> centreline, double widthM)
        : base(id)
    {
        Centreline = Array.AsReadOnly(centreline.ToArray());
        WidthM = widthM;
    }

    public IReadOnlyList<LandPoint> Centreline { get; }
    public double WidthM { get; }

    /// <summary>Always false: walking paths are for people, not forestry machines (extraction uses racks).</summary>
    public bool IsMachineRoute => false;
}

/// <summary>
/// A footbridge over a stream. <see cref="BearingDeg"/> is the compass bearing of the deck axis (0 = +Z north,
/// 90 = +X east), folded into [0, 180) because a deck is the same either way round.
/// </summary>
public sealed class FootbridgeFeature : AuthoredFeature
{
    internal FootbridgeFeature(string id, string streamId, string? pathId, LandPoint centre, double bearingDeg, double spanM, double deckWidthM)
        : base(id)
    {
        StreamId = streamId;
        PathId = pathId;
        Centre = centre;
        BearingDeg = bearingDeg;
        SpanM = spanM;
        DeckWidthM = deckWidthM;
    }

    public string StreamId { get; }
    public string? PathId { get; }
    public LandPoint Centre { get; }
    public double BearingDeg { get; }
    public double SpanM { get; }
    public double DeckWidthM { get; }

    /// <summary>Unit vector along the deck axis.</summary>
    public LandPoint Axis => AuthoringGeometry.BearingToAxis(BearingDeg);

    /// <summary>Deck rectangle (span x deck width), counter-clockwise.</summary>
    public IReadOnlyList<LandPoint> DeckFootprint => ConvexPieces.Rectangle(Centre, Axis, SpanM, DeckWidthM);

    /// <summary>The two abutment pads, one beyond each deck end (first on the -axis side, then the +axis side).</summary>
    public IReadOnlyList<IReadOnlyList<LandPoint>> AbutmentFootprints
    {
        get
        {
            LandPoint axis = Axis;
            double reach = SpanM / 2.0 + AuthoringRules.BridgeAbutmentLengthM / 2.0;
            var minus = new LandPoint(Centre.X - axis.X * reach, Centre.Z - axis.Z * reach);
            var plus = new LandPoint(Centre.X + axis.X * reach, Centre.Z + axis.Z * reach);
            return new IReadOnlyList<LandPoint>[]
            {
                ConvexPieces.Rectangle(minus, axis, AuthoringRules.BridgeAbutmentLengthM, DeckWidthM),
                ConvexPieces.Rectangle(plus, axis, AuthoringRules.BridgeAbutmentLengthM, DeckWidthM),
            };
        }
    }

    /// <summary>Deck plus both abutments: the whole ground footprint.</summary>
    public IReadOnlyList<IReadOnlyList<LandPoint>> FullFootprint
    {
        get
        {
            var pieces = new List<IReadOnlyList<LandPoint>> { DeckFootprint };
            pieces.AddRange(AbutmentFootprints);
            return pieces;
        }
    }
}

/// <summary>
/// A 4.0 m opening cut into one fence segment. <see cref="CentreStationM"/> is measured along that segment from its
/// first point. When <see cref="GateId"/> is set, an entry gate fills the opening; otherwise it is a bare gap.
/// </summary>
public sealed class FenceGateOpening
{
    internal FenceGateOpening(string id, int segmentIndex, double centreStationM, double widthM, string? gateId)
    {
        Id = id;
        SegmentIndex = segmentIndex;
        CentreStationM = centreStationM;
        WidthM = widthM;
        GateId = gateId;
    }

    public string Id { get; }
    public int SegmentIndex { get; }
    public double CentreStationM { get; }
    public double WidthM { get; }
    public string? GateId { get; }
    public double StartStationM => CentreStationM - WidthM / 2.0;
    public double EndStationM => CentreStationM + WidthM / 2.0;
}

/// <summary>A 1.0 m pedestrian stile over one fence segment. It does not open the fence.</summary>
public sealed class PathStile
{
    internal PathStile(string id, int segmentIndex, double centreStationM, double widthM)
    {
        Id = id;
        SegmentIndex = segmentIndex;
        CentreStationM = centreStationM;
        WidthM = widthM;
    }

    public string Id { get; }
    public int SegmentIndex { get; }
    public double CentreStationM { get; }
    public double WidthM { get; }
    public double StartStationM => CentreStationM - WidthM / 2.0;
    public double EndStationM => CentreStationM + WidthM / 2.0;
}

/// <summary>4.0 m bay snap metadata for one fence segment (no rendering detail).</summary>
public sealed record FenceBayRun(int SegmentIndex, double LengthM, int FullBays, double RemainderM);

/// <summary>A stock or deer fence: an open polyline, or a closed ring when <see cref="IsClosed"/>.</summary>
public sealed class FenceFeature : AuthoredFeature
{
    internal FenceFeature(
        string id,
        IReadOnlyList<LandPoint> points,
        bool isClosed,
        LandscapeFenceKind kind,
        LandscapeFenceStatus status,
        IReadOnlyList<FenceGateOpening> gateOpenings,
        IReadOnlyList<PathStile> stilePoints)
        : base(id)
    {
        Points = Array.AsReadOnly(points.ToArray());
        IsClosed = isClosed;
        Kind = kind;
        Status = status;
        GateOpenings = Array.AsReadOnly(gateOpenings.ToArray());
        StilePoints = Array.AsReadOnly(stilePoints.ToArray());
    }

    public IReadOnlyList<LandPoint> Points { get; }

    /// <summary>When true the last point joins back to the first (that closing segment has the last index).</summary>
    public bool IsClosed { get; }

    public LandscapeFenceKind Kind { get; }
    public LandscapeFenceStatus Status { get; }
    public IReadOnlyList<FenceGateOpening> GateOpenings { get; }
    public IReadOnlyList<PathStile> StilePoints { get; }

    public double HeightM => Kind == LandscapeFenceKind.DeerFence ? AuthoringRules.DeerFenceHeightM : AuthoringRules.StockFenceHeightM;

    public double BayLengthM => AuthoringRules.FenceBayLengthM;

    public int SegmentCount => Points.Count < 2 ? 0 : (IsClosed ? Points.Count : Points.Count - 1);

    public (LandPoint Start, LandPoint End) Segment(int index) =>
        (Points[index], Points[(index + 1) % Points.Count]);

    /// <summary>The point at a station (metres from the segment's first point) along one segment.</summary>
    public LandPoint PointOnSegment(int index, double stationM)
    {
        (LandPoint a, LandPoint b) = Segment(index);
        return LandMath.Lerp(a, b, stationM / LandMath.Distance(a, b));
    }

    /// <summary>Per-segment 4.0 m bay counts. Metadata only.</summary>
    public IReadOnlyList<FenceBayRun> GetBays()
    {
        var runs = new List<FenceBayRun>();
        for (int i = 0; i < SegmentCount; i++)
        {
            (LandPoint a, LandPoint b) = Segment(i);
            double length = LandMath.Distance(a, b);
            int full = (int)Math.Floor(length / AuthoringRules.FenceBayLengthM + 1e-9);
            double remainder = Math.Max(0.0, length - full * AuthoringRules.FenceBayLengthM);
            runs.Add(new FenceBayRun(i, length, full, remainder <= LandscapeTolerances.LengthToleranceM ? 0.0 : remainder));
        }
        return runs;
    }
}

/// <summary>
/// A 4.0 m forestry/deer entry gate. With a <see cref="ParentFenceId"/> it fills an opening in that fence and its
/// position and bearing follow the fence segment; without one it stands alone. <see cref="BearingDeg"/> is the
/// compass bearing of the gate line, folded into [0, 180).
/// </summary>
public sealed class EntryGateFeature : AuthoredFeature
{
    internal EntryGateFeature(string id, LandPoint position, double bearingDeg, double clearOpeningM, EntryGateState state, string? parentFenceId)
        : base(id)
    {
        Position = position;
        BearingDeg = bearingDeg;
        ClearOpeningM = clearOpeningM;
        State = state;
        ParentFenceId = parentFenceId;
    }

    public LandPoint Position { get; }
    public double BearingDeg { get; }
    public double ClearOpeningM { get; }
    public EntryGateState State { get; }
    public string? ParentFenceId { get; }

    /// <summary>The two gate-post positions at either end of the clear opening.</summary>
    public (LandPoint Start, LandPoint End) GateLine
    {
        get
        {
            LandPoint axis = AuthoringGeometry.BearingToAxis(BearingDeg);
            double h = ClearOpeningM / 2.0;
            return (new LandPoint(Position.X - axis.X * h, Position.Z - axis.Z * h),
                    new LandPoint(Position.X + axis.X * h, Position.Z + axis.Z * h));
        }
    }
}

/// <summary>Next free number for each kind of id. Numbers only ever go up, so a removed id is never handed out again.</summary>
public sealed record LandscapeIdCounters(int Stream, int Path, int Footbridge, int Fence, int Gate, int Opening, int Stile)
{
    public static LandscapeIdCounters Start { get; } = new(1, 1, 1, 1, 1, 1, 1);
}

/// <summary>
/// An immutable set of authored landscape features in flat local metres. Each list is kept in id-number order
/// (creation order). Build layouts with <see cref="LandscapeFeaturePlanner"/> or load them with
/// <see cref="LandscapeLayoutSerializer"/>; both enforce the same rules.
/// </summary>
public sealed class LandscapeFeatureLayout
{
    internal LandscapeFeatureLayout(
        IEnumerable<StreamFeature> streams,
        IEnumerable<WalkingPathFeature> paths,
        IEnumerable<FootbridgeFeature> footbridges,
        IEnumerable<FenceFeature> fences,
        IEnumerable<EntryGateFeature> entryGates,
        LandscapeIdCounters nextIds)
    {
        Streams = Ordered(streams);
        Paths = Ordered(paths);
        Footbridges = Ordered(footbridges);
        Fences = Ordered(fences);
        EntryGates = Ordered(entryGates);
        NextIds = nextIds;
    }

    public static LandscapeFeatureLayout Empty { get; } = new(
        Array.Empty<StreamFeature>(), Array.Empty<WalkingPathFeature>(), Array.Empty<FootbridgeFeature>(),
        Array.Empty<FenceFeature>(), Array.Empty<EntryGateFeature>(), LandscapeIdCounters.Start);

    public IReadOnlyList<StreamFeature> Streams { get; }
    public IReadOnlyList<WalkingPathFeature> Paths { get; }
    public IReadOnlyList<FootbridgeFeature> Footbridges { get; }
    public IReadOnlyList<FenceFeature> Fences { get; }
    public IReadOnlyList<EntryGateFeature> EntryGates { get; }
    public LandscapeIdCounters NextIds { get; }

    /// <summary>Every feature, in the fixed kind order streams, paths, footbridges, fences, entry gates.</summary>
    public IEnumerable<AuthoredFeature> AllFeatures =>
        Streams.Cast<AuthoredFeature>().Concat(Paths).Concat(Footbridges).Concat(Fences).Concat(EntryGates);

    public StreamFeature? FindStream(string? id) => Streams.FirstOrDefault(f => f.Id == id);
    public WalkingPathFeature? FindPath(string? id) => Paths.FirstOrDefault(f => f.Id == id);
    public FootbridgeFeature? FindFootbridge(string? id) => Footbridges.FirstOrDefault(f => f.Id == id);
    public FenceFeature? FindFence(string? id) => Fences.FirstOrDefault(f => f.Id == id);
    public EntryGateFeature? FindEntryGate(string? id) => EntryGates.FirstOrDefault(f => f.Id == id);

    internal LandscapeFeatureLayout With(
        IEnumerable<StreamFeature>? streams = null,
        IEnumerable<WalkingPathFeature>? paths = null,
        IEnumerable<FootbridgeFeature>? footbridges = null,
        IEnumerable<FenceFeature>? fences = null,
        IEnumerable<EntryGateFeature>? entryGates = null,
        LandscapeIdCounters? nextIds = null) =>
        new(streams ?? Streams, paths ?? Paths, footbridges ?? Footbridges, fences ?? Fences, entryGates ?? EntryGates, nextIds ?? NextIds);

    // Ids are validated before a layout is built from outside input; an unparsable id sorts last, by ordinal.
    private static IReadOnlyList<T> Ordered<T>(IEnumerable<T> items) where T : AuthoredFeature =>
        Array.AsReadOnly(items
            .Select((f, i) => (Feature: f, Number: AuthoringIds.NumberOf(f.Id), Index: i))
            .OrderBy(x => x.Number < 0 ? int.MaxValue : x.Number)
            .ThenBy(x => x.Feature.Id, StringComparer.Ordinal)
            .ThenBy(x => x.Index)
            .Select(x => x.Feature)
            .ToArray());
}
