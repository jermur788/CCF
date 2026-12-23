using System.Globalization;

namespace SitkaP1.Core.LandscapeFeatures.Authoring;

/// <summary>One broken rule: its code, a player-readable sentence, the feature it is about and any other feature involved.</summary>
internal sealed record LayoutIssue(PlacementReasonCode Code, string Message, string? FeatureId, string? ConflictingId = null);

/// <summary>
/// Every rule a whole layout must pass, in a fixed order (ids, streams, paths, footbridges, fences, entry gates; each
/// in id order). The planner runs it on every proposed layout and the serializer on every loaded one, so a loaded
/// layout passes exactly the rules a placed one does. The first broken rule is reported.
/// </summary>
internal sealed class LandscapeLayoutRules
{
    private readonly LandscapeBoundary? boundary;
    private readonly List<(RackCentrelineInput Rack, List<LandPoint[]> Pieces)> racks = new();

    public LandscapeLayoutRules(LandscapeBoundary? boundary, IReadOnlyList<RackCentrelineInput>? rackInputs)
    {
        this.boundary = boundary;
        if (boundary is null)
        {
            ContextIssue = new LayoutIssue(PlacementReasonCode.MissingBoundary, "There is no woodland boundary to place features in.", null);
            return;
        }
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (RackCentrelineInput? rack in rackInputs ?? Array.Empty<RackCentrelineInput>())
        {
            string? problem = RackProblem(rack);
            if (problem is null && !seen.Add(rack!.RackId))
            {
                problem = "two extraction racks share the id " + rack.RackId + ".";
            }
            if (problem is not null)
            {
                ContextIssue = new LayoutIssue(PlacementReasonCode.InvalidRackInput, "The extraction rack input is not usable: " + problem, rack?.RackId);
                racks.Clear();
                return;
            }
            racks.Add((rack!, AuthoringGeometry.RackPieces(rack!)));
        }
        racks.Sort((a, b) => string.CompareOrdinal(a.Rack.RackId, b.Rack.RackId));
    }

    /// <summary>Set when the boundary is missing or the rack input is unusable; every check then fails with it.</summary>
    public LayoutIssue? ContextIssue { get; }

    public LandscapeBoundary? Boundary => boundary;

    public IEnumerable<(RackCentrelineInput Rack, List<LandPoint[]> Pieces)> Racks => racks;

    private static string? RackProblem(RackCentrelineInput? rack)
    {
        if (rack is null)
        {
            return "a rack entry is missing.";
        }
        if (string.IsNullOrEmpty(rack.RackId))
        {
            return "a rack has no id.";
        }
        if (rack.Centreline is null || rack.Centreline.Count < 2)
        {
            return "rack " + rack.RackId + " needs at least two centreline points.";
        }
        if (rack.Centreline.Any(p => !p.IsFinite) || !double.IsFinite(rack.WidthM) || rack.WidthM <= 0.0)
        {
            return "rack " + rack.RackId + " has a position or width that is not a real number.";
        }
        for (int i = 0; i + 1 < rack.Centreline.Count; i++)
        {
            if (LandMath.Distance(rack.Centreline[i], rack.Centreline[i + 1]) <= LandscapeTolerances.GeometryEpsilonM)
            {
                return "rack " + rack.RackId + " has two centreline points on top of each other.";
            }
        }
        return null;
    }

    /// <summary>The first broken rule, or null when the whole layout is valid.</summary>
    public LayoutIssue? Check(LandscapeFeatureLayout layout, string? newFeatureId = null)
    {
        if (ContextIssue is not null)
        {
            return ContextIssue;
        }
        var labels = new Labeller(newFeatureId);
        return CheckIds(layout)
            ?? CheckStreams(layout, labels)
            ?? CheckPaths(layout, labels)
            ?? CheckBridges(layout, labels)
            ?? CheckFences(layout, labels)
            ?? CheckGates(layout, labels);
    }

    // Ids and counters ------------------------------------------------------------------------------------------

    private static LayoutIssue? CheckIds(LandscapeFeatureLayout layout)
    {
        var all = new List<(string? Id, string Prefix, string Kind)>();
        all.AddRange(layout.Streams.Select(f => ((string?)f.Id, AuthoringIds.Stream, "stream")));
        all.AddRange(layout.Paths.Select(f => ((string?)f.Id, AuthoringIds.Path, "path")));
        all.AddRange(layout.Footbridges.Select(f => ((string?)f.Id, AuthoringIds.Footbridge, "footbridge")));
        all.AddRange(layout.Fences.Select(f => ((string?)f.Id, AuthoringIds.Fence, "fence")));
        all.AddRange(layout.EntryGates.Select(f => ((string?)f.Id, AuthoringIds.Gate, "entry gate")));
        foreach (FenceFeature fence in layout.Fences)
        {
            all.AddRange(fence.GateOpenings.Select(o => ((string?)o.Id, AuthoringIds.Opening, "gate opening")));
            all.AddRange(fence.StilePoints.Select(s => ((string?)s.Id, AuthoringIds.Stile, "stile")));
        }
        var seen = new HashSet<string>(StringComparer.Ordinal);
        var highest = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach ((string? id, string prefix, string kind) in all)
        {
            if (!AuthoringIds.IsValid(id, prefix, out int number))
            {
                return new LayoutIssue(PlacementReasonCode.InvalidId, $"A {kind} has the id '{id}', which is not a valid {prefix}-### id.", id);
            }
            if (!seen.Add(id!))
            {
                return new LayoutIssue(PlacementReasonCode.DuplicateId, $"The id {id} is used more than once.", id);
            }
            highest[prefix] = Math.Max(highest.GetValueOrDefault(prefix), number);
        }
        LandscapeIdCounters n = layout.NextIds;
        if (n is null)
        {
            return new LayoutIssue(PlacementReasonCode.IdCounterBehind, "The layout has no id counters.", null);
        }
        foreach ((string prefix, int next) in new[]
        {
            (AuthoringIds.Stream, n.Stream), (AuthoringIds.Path, n.Path), (AuthoringIds.Footbridge, n.Footbridge),
            (AuthoringIds.Fence, n.Fence), (AuthoringIds.Gate, n.Gate), (AuthoringIds.Opening, n.Opening), (AuthoringIds.Stile, n.Stile),
        })
        {
            if (next < 1 || next <= highest.GetValueOrDefault(prefix))
            {
                return new LayoutIssue(
                    PlacementReasonCode.IdCounterBehind,
                    $"The next {prefix} number ({I(next)}) must be above every {prefix} id already used, so old ids are never handed out again.",
                    null);
            }
        }
        return null;
    }

    // Streams and paths -----------------------------------------------------------------------------------------

    private LayoutIssue? CheckStreams(LandscapeFeatureLayout layout, Labeller labels)
    {
        for (int i = 0; i < layout.Streams.Count; i++)
        {
            StreamFeature s = layout.Streams[i];
            string label = labels.Of("stream", s.Id);
            LayoutIssue? issue = CheckLinear(label, s.Id, s.Centreline, s.CorridorWidthM,
                AuthoringRules.StreamMinCorridorWidthM, AuthoringRules.StreamMaxCorridorWidthM, "corridor");
            if (issue is not null)
            {
                return issue;
            }
            if (!double.IsFinite(s.WetMarginWidthM))
            {
                return new LayoutIssue(PlacementReasonCode.NonFiniteValue, $"{label} has a wet margin width that is not a number.", s.Id);
            }
            if (s.WetMarginWidthM < AuthoringRules.StreamMinWetMarginWidthM || s.WetMarginWidthM > AuthoringRules.StreamMaxWetMarginWidthM)
            {
                return new LayoutIssue(PlacementReasonCode.SizeOutOfRange,
                    $"{label} needs a wet margin between {F(AuthoringRules.StreamMinWetMarginWidthM)} m and {F(AuthoringRules.StreamMaxWetMarginWidthM)} m (a gameplay choice); {F(s.WetMarginWidthM)} m was given.", s.Id);
            }
            for (int j = 0; j < i; j++)
            {
                StreamFeature other = layout.Streams[j];
                double reach = (s.CorridorWidthM + other.CorridorWidthM) / 2.0;
                if (PolylineDistance(s.Centreline, other.Centreline) < reach - LandscapeTolerances.GeometryEpsilonM)
                {
                    return new LayoutIssue(PlacementReasonCode.StreamsOverlap,
                        $"{label} would run into stream {other.Id}; streams cannot cross or share banks in this version.", s.Id, other.Id);
                }
            }
        }
        return null;
    }

    private LayoutIssue? CheckPaths(LandscapeFeatureLayout layout, Labeller labels)
    {
        foreach (WalkingPathFeature p in layout.Paths)
        {
            LayoutIssue? issue = CheckLinear(labels.Of("walking path", p.Id), p.Id, p.Centreline, p.WidthM,
                AuthoringRules.PathMinWidthM, AuthoringRules.PathMaxWidthM, "path");
            if (issue is not null)
            {
                return issue;
            }
        }
        return null;
    }

    private LayoutIssue? CheckLinear(string label, string id, IReadOnlyList<LandPoint>? points, double widthM, double minM, double maxM, string widthName)
    {
        StripGeometryProblem centreline = StripGeometry.ValidateCentreline(points);
        switch (centreline)
        {
            case StripGeometryProblem.TooFewPoints:
                return new LayoutIssue(PlacementReasonCode.TooFewPoints, $"{label} needs at least two points.", id);
            case StripGeometryProblem.NonFiniteCoordinate:
                return new LayoutIssue(PlacementReasonCode.NonFiniteValue, $"{label} has a point that is not a real position.", id);
            case StripGeometryProblem.ZeroLengthSegment:
                return new LayoutIssue(PlacementReasonCode.ZeroLengthSegment, $"{label} has two points on top of each other.", id);
        }
        if (!double.IsFinite(widthM))
        {
            return new LayoutIssue(PlacementReasonCode.NonFiniteValue, $"{label} has a width that is not a number.", id);
        }
        if (widthM < minM || widthM > maxM)
        {
            return new LayoutIssue(PlacementReasonCode.SizeOutOfRange,
                $"{label} needs a {widthName} width between {F(minM)} m and {F(maxM)} m (a gameplay choice); {F(widthM)} m was given.", id);
        }
        if (AuthoringGeometry.PolylineSelfIntersects(points!))
        {
            return new LayoutIssue(PlacementReasonCode.SelfIntersecting, $"{label} crosses itself.", id);
        }
        switch (StripGeometry.TryCreate(points, widthM, out _))
        {
            case StripGeometryProblem.BendTooSharp:
            case StripGeometryProblem.SegmentTooShortForBend:
                return new LayoutIssue(PlacementReasonCode.BendTooSharp,
                    $"{label} bends more sharply than 90 degrees, or has two bends too close together for its width.", id);
            case StripGeometryProblem.SelfOverlapping:
                return new LayoutIssue(PlacementReasonCode.SelfIntersecting, $"{label} comes back so close to itself that its edges would overlap.", id);
        }
        if (AuthoringGeometry.LengthInside(points!, boundary!) <= LandscapeTolerances.LengthToleranceM)
        {
            return new LayoutIssue(PlacementReasonCode.NothingInsideWoodland, $"{label} does not reach inside the woodland.", id);
        }
        return null;
    }

    private static double PolylineDistance(IReadOnlyList<LandPoint> a, IReadOnlyList<LandPoint> b)
    {
        double best = double.PositiveInfinity;
        for (int i = 0; i + 1 < a.Count; i++)
        {
            for (int j = 0; j + 1 < b.Count; j++)
            {
                best = Math.Min(best, LandMath.SegmentSegmentDistance(a[i], a[i + 1], b[j], b[j + 1]));
            }
        }
        return best;
    }

    // Footbridges -----------------------------------------------------------------------------------------------

    private LayoutIssue? CheckBridges(LandscapeFeatureLayout layout, Labeller labels)
    {
        for (int i = 0; i < layout.Footbridges.Count; i++)
        {
            FootbridgeFeature b = layout.Footbridges[i];
            LayoutIssue? issue = CheckBridge(b, layout, labels.Of("footbridge", b.Id));
            if (issue is not null)
            {
                return issue;
            }
            for (int j = 0; j < i; j++)
            {
                FootbridgeFeature other = layout.Footbridges[j];
                if (b.FullFootprint.Any(p => other.FullFootprint.Any(q => AuthoringGeometry.OverlapM2(p, q) > LandscapeBoundary.MinFootprintM2)))
                {
                    return new LayoutIssue(PlacementReasonCode.BridgesOverlap,
                        $"{labels.Of("footbridge", b.Id)} would overlap footbridge {other.Id}.", b.Id, other.Id);
                }
            }
        }
        return null;
    }

    private LayoutIssue? CheckBridge(FootbridgeFeature b, LandscapeFeatureLayout layout, string label)
    {
        if (!b.Centre.IsFinite || !double.IsFinite(b.BearingDeg) || !double.IsFinite(b.SpanM) || !double.IsFinite(b.DeckWidthM))
        {
            return new LayoutIssue(PlacementReasonCode.NonFiniteValue, $"{label} has a position, bearing or size that is not a real number.", b.Id);
        }
        if (b.BearingDeg < 0.0 || b.BearingDeg >= 180.0)
        {
            return new LayoutIssue(PlacementReasonCode.SizeOutOfRange, $"{label} has a bearing outside 0 to 180 degrees.", b.Id);
        }
        if (b.SpanM < AuthoringRules.BridgeMinSpanM || b.SpanM > AuthoringRules.BridgeMaxSpanM)
        {
            return new LayoutIssue(PlacementReasonCode.SizeOutOfRange,
                $"{label} needs a span between {F(AuthoringRules.BridgeMinSpanM)} m and {F(AuthoringRules.BridgeMaxSpanM)} m (a gameplay choice); {F(b.SpanM)} m was given.", b.Id);
        }
        if (Math.Abs(b.DeckWidthM - AuthoringRules.BridgeDeckWidthM) > AuthoringRules.FixedSizeToleranceM)
        {
            return new LayoutIssue(PlacementReasonCode.SizeOutOfRange, $"{label} must have a {F(AuthoringRules.BridgeDeckWidthM)} m deck.", b.Id);
        }
        StreamFeature? stream = layout.FindStream(b.StreamId);
        if (stream is null)
        {
            return new LayoutIssue(PlacementReasonCode.DanglingReference, $"{label} stands on stream {b.StreamId}, which does not exist.", b.Id, b.StreamId);
        }
        WalkingPathFeature? path = null;
        if (b.PathId is not null)
        {
            path = layout.FindPath(b.PathId);
            if (path is null)
            {
                return new LayoutIssue(PlacementReasonCode.DanglingReference, $"{label} carries walking path {b.PathId}, which does not exist.", b.Id, b.PathId);
            }
        }
        if (!AuthoringGeometry.PiecesInside(b.FullFootprint, boundary!))
        {
            return new LayoutIssue(PlacementReasonCode.OutsideWoodland, $"{label} (deck and abutments) must be wholly inside the woodland.", b.Id);
        }
        (int seg, _, double distance) = AuthoringGeometry.NearestSegment(stream.Centreline, false, b.Centre);
        if (distance > AuthoringRules.BridgeCentreToleranceM + LandscapeTolerances.GeometryEpsilonM)
        {
            return new LayoutIssue(PlacementReasonCode.BridgeNotOverStream,
                $"{label} is on dry ground: its centre is {F(distance)} m from the middle of stream {stream.Id} (at most {F(AuthoringRules.BridgeCentreToleranceM)} m).", b.Id, stream.Id);
        }
        double channel = stream.ChannelWidthM;
        if (b.SpanM < channel - LandscapeTolerances.GeometryEpsilonM)
        {
            return new LayoutIssue(PlacementReasonCode.BridgeSpanTooShort,
                $"{label} spans {F(b.SpanM)} m but stream {stream.Id} has a {F(channel)} m channel.", b.Id, stream.Id);
        }
        LandPoint tangent = LandMath.Direction(stream.Centreline[seg], stream.Centreline[seg + 1]);
        double skew = AuthoringGeometry.SkewFromPerpendicularDeg(b.Axis, tangent);
        if (skew > AuthoringRules.BridgeMaxSkewDegrees + LandscapeTolerances.AngleToleranceDeg)
        {
            return new LayoutIssue(PlacementReasonCode.BridgeTooSkewed,
                $"{label} crosses stream {stream.Id} {F(skew)} degrees off square; at most {F(AuthoringRules.BridgeMaxSkewDegrees)} degrees is allowed.", b.Id, stream.Id);
        }
        foreach (IReadOnlyList<LandPoint> pad in b.AbutmentFootprints)
        {
            if (AuthoringGeometry.ConvexToPolylineDistance(pad, stream.Centreline) < channel / 2.0 - LandscapeTolerances.GeometryEpsilonM)
            {
                return new LayoutIssue(PlacementReasonCode.BridgeAbutmentInChannel,
                    $"{label} would put an abutment in the {F(channel)} m channel of stream {stream.Id}; use a longer span, centre it on the stream or turn it closer to square.", b.Id, stream.Id);
            }
        }
        LayoutIssue? banks = CheckOppositeBanks(b, stream, label);
        if (banks is not null)
        {
            return banks;
        }
        if (path is not null)
        {
            IReadOnlyList<LandPoint> deck = b.DeckFootprint;
            bool carries = AuthoringGeometry.Crossings(path.Centreline, stream.Centreline)
                .Any(h => ConvexPieces.ContainsWithin(deck, h.Point, 0.0));
            if (!carries)
            {
                return new LayoutIssue(PlacementReasonCode.BridgePathMismatch,
                    $"{label} is linked to walking path {path.Id}, but that path does not cross stream {stream.Id} under the deck.", b.Id, path.Id);
            }
        }
        foreach ((RackCentrelineInput rack, List<LandPoint[]> pieces) in racks)
        {
            if (b.AbutmentFootprints.Any(pad => pieces.Any(piece => AuthoringGeometry.OverlapM2(pad, piece) > LandscapeBoundary.MinFootprintM2)))
            {
                return new LayoutIssue(PlacementReasonCode.BridgeAbutmentOnRack,
                    $"{label} would put an abutment on extraction rack {rack.RackId}; abutments must stay off racks.", b.Id, rack.RackId);
            }
        }
        return null;
    }

    /// <summary>
    /// The two abutments must stand on opposite banks: the straight line from one abutment centre to the other must
    /// pass from one side of the stream centreline to the other exactly once, and that crossing must not be at (or
    /// within half a deck width of) either end of the stream. Merely touching a bend corner is not a crossing, so a
    /// deck laid across the outside of a sharp bend, with both abutments on the same bank, is refused.
    /// </summary>
    private static LayoutIssue? CheckOppositeBanks(FootbridgeFeature b, StreamFeature stream, string label)
    {
        double reach = b.SpanM / 2.0 + AuthoringRules.BridgeAbutmentLengthM / 2.0;
        LandPoint axis = b.Axis;
        var minus = new LandPoint(b.Centre.X - axis.X * reach, b.Centre.Z - axis.Z * reach);
        var plus = new LandPoint(b.Centre.X + axis.X * reach, b.Centre.Z + axis.Z * reach);
        List<double> stations = AuthoringGeometry.SideChangeStations(minus, plus, stream.Centreline);
        if (stations.Count == 0)
        {
            return new LayoutIssue(PlacementReasonCode.BridgeNotAcrossStream,
                $"{label} does not cross stream {stream.Id} from one bank to the other: both abutments would be on the same side of it (this happens at a sharp bend or at the end of the stream).", b.Id, stream.Id);
        }
        if (stations.Count > 1)
        {
            return new LayoutIssue(PlacementReasonCode.BridgeNotAcrossStream,
                $"{label} would cross stream {stream.Id} {stations.Count} times; a footbridge must cross it once, with one abutment on each bank.", b.Id, stream.Id);
        }
        double length = LandMath.PolylineLength(stream.Centreline);
        double fromEnd = Math.Min(stations[0], length - stations[0]);
        if (fromEnd < AuthoringRules.BridgeStreamEndClearanceM - LandscapeTolerances.LengthToleranceM)
        {
            return new LayoutIssue(PlacementReasonCode.BridgeNotAcrossStream,
                $"{label} is too close to the end of stream {stream.Id}: the stream passes under it {F(fromEnd)} m from its end (at least {F(AuthoringRules.BridgeStreamEndClearanceM)} m is needed).", b.Id, stream.Id);
        }
        return null;
    }

    // Fences ----------------------------------------------------------------------------------------------------

    private LayoutIssue? CheckFences(LandscapeFeatureLayout layout, Labeller labels)
    {
        foreach (FenceFeature f in layout.Fences)
        {
            LayoutIssue? issue = CheckFence(f, layout, labels.Of("fence", f.Id));
            if (issue is not null)
            {
                return issue;
            }
        }
        return null;
    }

    private LayoutIssue? CheckFence(FenceFeature f, LandscapeFeatureLayout layout, string label)
    {
        if (!Enum.IsDefined(f.Kind) || !Enum.IsDefined(f.Status))
        {
            return new LayoutIssue(PlacementReasonCode.InvalidEnumValue, $"{label} has an unknown fence kind or status.", f.Id);
        }
        if (f.Points.Count < 2)
        {
            return new LayoutIssue(PlacementReasonCode.TooFewPoints, $"{label} needs at least two points.", f.Id);
        }
        if (f.IsClosed && f.Points.Count < 3)
        {
            return new LayoutIssue(PlacementReasonCode.TooFewPoints, $"{label} is closed, so it needs at least three points.", f.Id);
        }
        if (f.Points.Any(p => !p.IsFinite))
        {
            return new LayoutIssue(PlacementReasonCode.NonFiniteValue, $"{label} has a point that is not a real position.", f.Id);
        }
        List<(LandPoint A, LandPoint B)> segments = AuthoringGeometry.Segments(f.Points, f.IsClosed);
        if (segments.Any(s => LandMath.Distance(s.A, s.B) <= LandscapeTolerances.GeometryEpsilonM))
        {
            return new LayoutIssue(PlacementReasonCode.ZeroLengthSegment, $"{label} has two points on top of each other.", f.Id);
        }
        bool crossesItself = f.IsClosed ? LandMath.RingSelfIntersects(f.Points) : AuthoringGeometry.PolylineSelfIntersects(f.Points);
        if (crossesItself)
        {
            return new LayoutIssue(PlacementReasonCode.SelfIntersecting, $"{label} crosses itself.", f.Id);
        }
        if (f.Points.Any(p => !boundary!.Contains(p)))
        {
            return new LayoutIssue(PlacementReasonCode.OutsideWoodland, $"{label} has a point outside the woodland.", f.Id);
        }
        if (segments.Any(s => !AuthoringGeometry.SegmentInside(s.A, s.B, boundary!)))
        {
            return new LayoutIssue(PlacementReasonCode.OutsideWoodland, $"{label} leaves the woodland between two of its points.", f.Id);
        }

        var slots = new List<(int Segment, double Start, double End, string Id)>();
        foreach (FenceGateOpening o in f.GateOpenings)
        {
            LayoutIssue? issue = CheckSlot(label, f, segments, o.Id, "gate opening", o.SegmentIndex, o.CentreStationM, o.WidthM, AuthoringRules.GateClearOpeningM);
            if (issue is not null)
            {
                return issue;
            }
            if (o.GateId is not null)
            {
                EntryGateFeature? gate = layout.FindEntryGate(o.GateId);
                if (gate is null)
                {
                    return new LayoutIssue(PlacementReasonCode.DanglingReference, $"{label} has gate opening {o.Id} filled by gate {o.GateId}, which does not exist.", f.Id, o.GateId);
                }
                if (gate.ParentFenceId != f.Id)
                {
                    return new LayoutIssue(PlacementReasonCode.GateFenceMismatch, $"{label} has gate opening {o.Id} filled by gate {gate.Id}, but that gate does not belong to this fence.", f.Id, gate.Id);
                }
            }
            slots.Add((o.SegmentIndex, o.StartStationM, o.EndStationM, o.Id));
        }
        foreach (PathStile s in f.StilePoints)
        {
            LayoutIssue? issue = CheckSlot(label, f, segments, s.Id, "stile", s.SegmentIndex, s.CentreStationM, s.WidthM, AuthoringRules.StileWidthM);
            if (issue is not null)
            {
                return issue;
            }
            slots.Add((s.SegmentIndex, s.StartStationM, s.EndStationM, s.Id));
        }
        slots.Sort((x, y) => x.Segment != y.Segment ? x.Segment.CompareTo(y.Segment) : x.Start.CompareTo(y.Start));
        for (int k = 1; k < slots.Count; k++)
        {
            if (slots[k].Segment == slots[k - 1].Segment && slots[k].Start < slots[k - 1].End - LandscapeTolerances.GeometryEpsilonM)
            {
                return new LayoutIssue(PlacementReasonCode.OpeningsOverlap,
                    $"{label} has {slots[k - 1].Id} and {slots[k].Id} overlapping; gates and stiles need their own stretch of fence.", f.Id, slots[k].Id);
            }
        }
        return CheckFenceAgainstRacks(f, segments, label);
    }

    private static LayoutIssue? CheckSlot(
        string label, FenceFeature f, List<(LandPoint A, LandPoint B)> segments, string id, string kind,
        int segmentIndex, double centreStationM, double widthM, double requiredWidthM)
    {
        if (segmentIndex < 0 || segmentIndex >= segments.Count)
        {
            return new LayoutIssue(PlacementReasonCode.NotOnFence, $"{label} has {kind} {id} on a fence segment that does not exist.", f.Id, id);
        }
        if (!double.IsFinite(centreStationM) || !double.IsFinite(widthM))
        {
            return new LayoutIssue(PlacementReasonCode.NonFiniteValue, $"{label} has {kind} {id} with a position or width that is not a real number.", f.Id, id);
        }
        if (Math.Abs(widthM - requiredWidthM) > AuthoringRules.FixedSizeToleranceM)
        {
            return new LayoutIssue(PlacementReasonCode.SizeOutOfRange, $"{label} has {kind} {id} {F(widthM)} m wide; it must be {F(requiredWidthM)} m.", f.Id, id);
        }
        double length = LandMath.Distance(segments[segmentIndex].A, segments[segmentIndex].B);
        if (length < widthM - LandscapeTolerances.GeometryEpsilonM)
        {
            return new LayoutIssue(PlacementReasonCode.OpeningWiderThanSegment,
                $"{label} has {kind} {id} ({F(widthM)} m) on a fence segment only {F(length)} m long.", f.Id, id);
        }
        double half = widthM / 2.0;
        if (centreStationM < half - LandscapeTolerances.GeometryEpsilonM || centreStationM > length - half + LandscapeTolerances.GeometryEpsilonM)
        {
            return new LayoutIssue(PlacementReasonCode.NotOnFence, $"{label} has {kind} {id} running off the end of its fence segment.", f.Id, id);
        }
        return null;
    }

    private LayoutIssue? CheckFenceAgainstRacks(FenceFeature f, List<(LandPoint A, LandPoint B)> segments, string label)
    {
        double maxSpannable = AuthoringRules.GateClearOpeningM + 2.0 * AuthoringRules.RackGateShortfallToleranceM;
        foreach ((RackCentrelineInput rack, List<LandPoint[]> pieces) in racks)
        {
            if (f.Points.Any(p => pieces.Any(piece => AuthoringGeometry.StrictlyInsideConvex(piece, p))))
            {
                return new LayoutIssue(PlacementReasonCode.FenceCornerInRack,
                    $"{label} has a corner or end inside extraction rack {rack.RackId}; keep fence corners off racks so one gate can span the rack.", f.Id, rack.RackId);
            }
            for (int s = 0; s < segments.Count; s++)
            {
                (LandPoint a, LandPoint b) = segments[s];
                foreach ((double s0, double s1) in StretchesInside(a, b, pieces))
                {
                    double stretch = s1 - s0;
                    if (stretch <= LandscapeTolerances.LengthToleranceM)
                    {
                        continue; // only touches the rack edge
                    }
                    if (stretch > maxSpannable + LandscapeTolerances.LengthToleranceM)
                    {
                        return new LayoutIssue(PlacementReasonCode.FenceRunsAlongRack,
                            $"{label} runs {F(stretch)} m inside extraction rack {rack.RackId}, more than one {F(AuthoringRules.GateClearOpeningM)} m gate can span; a fence cannot follow a rack, so cross it closer to square.", f.Id, rack.RackId);
                    }
                    bool spanned = f.GateOpenings.Any(o => o.SegmentIndex == s
                        && o.StartStationM <= s0 + AuthoringRules.RackGateShortfallToleranceM + LandscapeTolerances.GeometryEpsilonM
                        && o.EndStationM >= s1 - AuthoringRules.RackGateShortfallToleranceM - LandscapeTolerances.GeometryEpsilonM);
                    if (!spanned)
                    {
                        return new LayoutIssue(PlacementReasonCode.FenceBlocksRack,
                            $"{label} crosses extraction rack {rack.RackId} without a {F(AuthoringRules.GateClearOpeningM)} m gate opening spanning it; machines must be able to get through.", f.Id, rack.RackId);
                    }
                }
            }
        }
        return null;
    }

    /// <summary>Merged stretches (stations in metres from a) of segment ab lying inside any of the rack's pieces.</summary>
    private static List<(double S0, double S1)> StretchesInside(LandPoint a, LandPoint b, List<LandPoint[]> pieces)
    {
        double length = LandMath.Distance(a, b);
        var intervals = new List<(double, double)>();
        foreach (LandPoint[] piece in pieces)
        {
            if (AuthoringGeometry.SegmentIntervalInConvex(a, b, piece, out double t0, out double t1))
            {
                intervals.Add((t0 * length, t1 * length));
            }
        }
        intervals.Sort();
        var merged = new List<(double S0, double S1)>();
        foreach ((double s0, double s1) in intervals)
        {
            if (merged.Count > 0 && s0 <= merged[^1].S1 + LandscapeTolerances.GeometryEpsilonM)
            {
                merged[^1] = (merged[^1].S0, Math.Max(merged[^1].S1, s1));
            }
            else
            {
                merged.Add((s0, s1));
            }
        }
        return merged;
    }

    // Entry gates -----------------------------------------------------------------------------------------------

    private LayoutIssue? CheckGates(LandscapeFeatureLayout layout, Labeller labels)
    {
        foreach (EntryGateFeature g in layout.EntryGates)
        {
            LayoutIssue? issue = CheckGate(g, layout, labels.Of("entry gate", g.Id));
            if (issue is not null)
            {
                return issue;
            }
        }
        return null;
    }

    private LayoutIssue? CheckGate(EntryGateFeature g, LandscapeFeatureLayout layout, string label)
    {
        if (!Enum.IsDefined(g.State))
        {
            return new LayoutIssue(PlacementReasonCode.InvalidEnumValue, $"{label} has an unknown gate state.", g.Id);
        }
        if (!g.Position.IsFinite || !double.IsFinite(g.BearingDeg) || !double.IsFinite(g.ClearOpeningM))
        {
            return new LayoutIssue(PlacementReasonCode.NonFiniteValue, $"{label} has a position, bearing or width that is not a real number.", g.Id);
        }
        if (g.BearingDeg < 0.0 || g.BearingDeg >= 180.0)
        {
            return new LayoutIssue(PlacementReasonCode.SizeOutOfRange, $"{label} has a bearing outside 0 to 180 degrees.", g.Id);
        }
        if (Math.Abs(g.ClearOpeningM - AuthoringRules.GateClearOpeningM) > AuthoringRules.FixedSizeToleranceM)
        {
            return new LayoutIssue(PlacementReasonCode.SizeOutOfRange, $"{label} is {F(g.ClearOpeningM)} m wide; entry gates are {F(AuthoringRules.GateClearOpeningM)} m.", g.Id);
        }
        (LandPoint start, LandPoint end) = g.GateLine;
        if (!boundary!.Contains(g.Position) || !AuthoringGeometry.SegmentInside(start, end, boundary!))
        {
            return new LayoutIssue(PlacementReasonCode.OutsideWoodland, $"{label} must be inside the woodland (on the edge counts as inside).", g.Id);
        }
        if (g.ParentFenceId is null)
        {
            return null;
        }
        FenceFeature? fence = layout.FindFence(g.ParentFenceId);
        if (fence is null)
        {
            return new LayoutIssue(PlacementReasonCode.DanglingReference, $"{label} belongs to fence {g.ParentFenceId}, which does not exist.", g.Id, g.ParentFenceId);
        }
        List<FenceGateOpening> openings = fence.GateOpenings.Where(o => o.GateId == g.Id).ToList();
        if (openings.Count != 1)
        {
            return new LayoutIssue(PlacementReasonCode.GateFenceMismatch,
                $"{label} belongs to fence {fence.Id} but fills {I(openings.Count)} openings there; it must fill exactly one.", g.Id, fence.Id);
        }
        FenceGateOpening opening = openings[0];
        LandPoint expected = fence.PointOnSegment(opening.SegmentIndex, opening.CentreStationM);
        (LandPoint a, LandPoint b) = fence.Segment(opening.SegmentIndex);
        double bearingGap = Math.Abs(AuthoringGeometry.AxisToBearing(LandMath.Direction(a, b)) - g.BearingDeg);
        bearingGap = Math.Min(bearingGap, 180.0 - bearingGap);
        if (LandMath.Distance(expected, g.Position) > AuthoringRules.StoredPositionToleranceM || bearingGap > 1e-6)
        {
            return new LayoutIssue(PlacementReasonCode.GateFenceMismatch, $"{label} is not lined up with its opening {opening.Id} in fence {fence.Id}.", g.Id, fence.Id);
        }
        return null;
    }

    // Formatting ------------------------------------------------------------------------------------------------

    internal static string F(double value) =>
        double.IsFinite(value) ? Math.Round(value, 2, MidpointRounding.AwayFromZero).ToString("0.##", CultureInfo.InvariantCulture) : "not a number";

    internal static string I(int value) => value.ToString(CultureInfo.InvariantCulture);

    /// <summary>Names a feature at the start of a sentence: "The new stream" for the one being added, otherwise "Stream STR-001".</summary>
    internal sealed class Labeller
    {
        private readonly string? newFeatureId;

        public Labeller(string? newFeatureId)
        {
            this.newFeatureId = newFeatureId;
        }

        public string Of(string kind, string id) =>
            id == newFeatureId ? "The new " + kind : char.ToUpperInvariant(kind[0]) + kind[1..] + " " + id;
    }
}
