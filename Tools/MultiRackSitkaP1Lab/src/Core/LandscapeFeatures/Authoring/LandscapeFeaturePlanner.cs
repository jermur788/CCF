namespace SitkaP1.Core.LandscapeFeatures.Authoring;

/// <summary>A footbridge to add. A null span means the 4.0 m default. The bearing is the deck axis, compass degrees.</summary>
public sealed record FootbridgeRequest(string? StreamId, LandPoint Centre, double BearingDeg, double? SpanM = null, string? PathId = null);

/// <summary>A 4.0 m gate opening to cut into a fence. A null gate state leaves a bare gap with no gate in it.</summary>
public sealed record FenceGateRequest(LandPoint Position, EntryGateState? GateState = EntryGateState.Closed);

/// <summary>A fence to add, optionally with its gate openings and stiles placed in the same operation.</summary>
public sealed record FenceRequest(
    IReadOnlyList<LandPoint>? Points,
    bool IsClosed,
    LandscapeFenceKind Kind,
    LandscapeFenceStatus Status = LandscapeFenceStatus.Intact,
    IReadOnlyList<FenceGateRequest>? GateOpenings = null,
    IReadOnlyList<LandPoint>? StilePoints = null);

/// <summary>
/// An entry gate to add. With a parent fence the gate snaps onto the nearest segment of that fence and follows its
/// direction (the bearing given here is then not used); without one it stands alone at the given bearing.
/// </summary>
public sealed record EntryGateRequest(LandPoint Position, double BearingDeg, EntryGateState State = EntryGateState.Closed, string? ParentFenceId = null);

/// <summary>A place where a walking path crosses a stream inside the woodland, with a suggested footbridge.</summary>
public sealed record StreamPathCrossing(
    string StreamId,
    string PathId,
    LandPoint Point,
    LandPoint StreamTangent,
    double CrossingAngleDeg,
    double SuggestedBridgeBearingDeg,
    bool SuggestionFollowsPath,
    bool IsBridged,
    string? BridgeId,
    bool SuggestedBridgeAccepted,
    string Note);

/// <summary>
/// Adds, moves and removes authored landscape features. Every operation returns a <see cref="LandscapePlacementResult"/>:
/// accepted with a new layout, or refused with a reason code and a plain-English message. The input layout is never
/// changed and no operation throws. After every change the whole layout is re-checked, so dependants (bridges on a
/// moved stream, gates that keep a rack open) are always re-validated.
/// <para>
/// The woodland boundary and the active extraction racks are fixed for one planner. Every rack passed in is treated as
/// active. Racks come in through P1's <see cref="RackCentrelineInput"/>.
/// </para>
/// </summary>
public sealed class LandscapeFeaturePlanner
{
    private readonly LandscapeLayoutRules rules;

    public LandscapeFeaturePlanner(LandscapeBoundary? boundary, IReadOnlyList<RackCentrelineInput>? racks = null)
    {
        Boundary = boundary;
        Racks = Array.AsReadOnly((racks ?? Array.Empty<RackCentrelineInput>()).ToArray());
        rules = new LandscapeLayoutRules(boundary, Racks);
    }

    public LandscapeBoundary? Boundary { get; }
    public IReadOnlyList<RackCentrelineInput> Racks { get; }

    /// <summary>Checks a whole layout against every rule. Accepted results carry the same layout back.</summary>
    public LandscapePlacementResult ValidateLayout(LandscapeFeatureLayout? layout)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        LayoutIssue? issue = rules.Check(layout!);
        return issue is null
            ? LandscapePlacementResult.Accept(layout!, null, "The layout follows every rule.")
            : LandscapePlacementResult.Refuse(issue.Code, issue.Message, issue.FeatureId, issue.ConflictingId);
    }

    internal LayoutIssue? CheckLayout(LandscapeFeatureLayout layout) => rules.Check(layout);

    // Streams ---------------------------------------------------------------------------------------------------

    public LandscapePlacementResult AddStream(LandscapeFeatureLayout? layout, IReadOnlyList<LandPoint>? centreline, double? corridorWidthM = null, double? wetMarginWidthM = null)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        LandscapeIdCounters n = layout!.NextIds;
        if (n.Stream == int.MaxValue)
        {
            return Exhausted("stream");
        }
        string id = AuthoringIds.Format(AuthoringIds.Stream, n.Stream);
        var stream = new StreamFeature(id, centreline ?? Array.Empty<LandPoint>(),
            corridorWidthM ?? AuthoringRules.StreamDefaultCorridorWidthM, wetMarginWidthM ?? AuthoringRules.StreamDefaultWetMarginWidthM);
        LandscapeFeatureLayout candidate = layout.With(streams: layout.Streams.Append(stream), nextIds: n with { Stream = n.Stream + 1 });
        return Commit(layout, candidate, id, true, new[] { id }, "Adding this stream", $"Stream {id} added.");
    }

    /// <summary>Gives a stream a new centreline. Null sizes keep the current ones.</summary>
    public LandscapePlacementResult MoveStream(LandscapeFeatureLayout? layout, string? streamId, IReadOnlyList<LandPoint>? centreline, double? corridorWidthM = null, double? wetMarginWidthM = null)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        StreamFeature? old = layout!.FindStream(streamId);
        if (old is null)
        {
            return Unknown("stream", streamId);
        }
        var moved = new StreamFeature(old.Id, centreline ?? Array.Empty<LandPoint>(),
            corridorWidthM ?? old.CorridorWidthM, wetMarginWidthM ?? old.WetMarginWidthM);
        LandscapeFeatureLayout candidate = layout.With(streams: layout.Streams.Select(s => s.Id == old.Id ? moved : s));
        return Commit(layout, candidate, old.Id, false, new[] { old.Id }, $"Moving stream {old.Id}", $"Stream {old.Id} moved.");
    }

    public LandscapePlacementResult RemoveStream(LandscapeFeatureLayout? layout, string? streamId)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        StreamFeature? old = layout!.FindStream(streamId);
        if (old is null)
        {
            return Unknown("stream", streamId);
        }
        FootbridgeFeature? bridge = layout.Footbridges.FirstOrDefault(b => b.StreamId == old.Id);
        if (bridge is not null)
        {
            return LandscapePlacementResult.Refuse(PlacementReasonCode.HasDependants,
                $"Stream {old.Id} still has footbridge {bridge.Id} over it; remove the footbridge first.", old.Id, bridge.Id);
        }
        LandscapeFeatureLayout candidate = layout.With(streams: layout.Streams.Where(s => s.Id != old.Id));
        return Commit(layout, candidate, old.Id, false, Array.Empty<string>(), $"Removing stream {old.Id}", $"Stream {old.Id} removed.");
    }

    // Walking paths ---------------------------------------------------------------------------------------------

    public LandscapePlacementResult AddWalkingPath(LandscapeFeatureLayout? layout, IReadOnlyList<LandPoint>? centreline, double? widthM = null)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        LandscapeIdCounters n = layout!.NextIds;
        if (n.Path == int.MaxValue)
        {
            return Exhausted("walking path");
        }
        string id = AuthoringIds.Format(AuthoringIds.Path, n.Path);
        var path = new WalkingPathFeature(id, centreline ?? Array.Empty<LandPoint>(), widthM ?? AuthoringRules.PathDefaultWidthM);
        LandscapeFeatureLayout candidate = layout.With(paths: layout.Paths.Append(path), nextIds: n with { Path = n.Path + 1 });
        return Commit(layout, candidate, id, true, new[] { id }, "Adding this walking path", $"Walking path {id} added.");
    }

    public LandscapePlacementResult MoveWalkingPath(LandscapeFeatureLayout? layout, string? pathId, IReadOnlyList<LandPoint>? centreline, double? widthM = null)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        WalkingPathFeature? old = layout!.FindPath(pathId);
        if (old is null)
        {
            return Unknown("walking path", pathId);
        }
        var moved = new WalkingPathFeature(old.Id, centreline ?? Array.Empty<LandPoint>(), widthM ?? old.WidthM);
        LandscapeFeatureLayout candidate = layout.With(paths: layout.Paths.Select(p => p.Id == old.Id ? moved : p));
        return Commit(layout, candidate, old.Id, false, new[] { old.Id }, $"Moving walking path {old.Id}", $"Walking path {old.Id} moved.");
    }

    public LandscapePlacementResult RemoveWalkingPath(LandscapeFeatureLayout? layout, string? pathId)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        WalkingPathFeature? old = layout!.FindPath(pathId);
        if (old is null)
        {
            return Unknown("walking path", pathId);
        }
        FootbridgeFeature? bridge = layout.Footbridges.FirstOrDefault(b => b.PathId == old.Id);
        if (bridge is not null)
        {
            return LandscapePlacementResult.Refuse(PlacementReasonCode.HasDependants,
                $"Walking path {old.Id} is carried by footbridge {bridge.Id}; remove the footbridge first.", old.Id, bridge.Id);
        }
        LandscapeFeatureLayout candidate = layout.With(paths: layout.Paths.Where(p => p.Id != old.Id));
        return Commit(layout, candidate, old.Id, false, Array.Empty<string>(), $"Removing walking path {old.Id}", $"Walking path {old.Id} removed.");
    }

    // Footbridges -----------------------------------------------------------------------------------------------

    public LandscapePlacementResult AddFootbridge(LandscapeFeatureLayout? layout, FootbridgeRequest? request)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        if (request is null || string.IsNullOrEmpty(request.StreamId))
        {
            return LandscapePlacementResult.Refuse(PlacementReasonCode.MissingRequest, "Choose the stream the footbridge crosses.");
        }
        LandscapeIdCounters n = layout!.NextIds;
        if (n.Footbridge == int.MaxValue)
        {
            return Exhausted("footbridge");
        }
        string id = AuthoringIds.Format(AuthoringIds.Footbridge, n.Footbridge);
        var bridge = new FootbridgeFeature(id, request.StreamId, request.PathId, request.Centre,
            AuthoringGeometry.Fold180(request.BearingDeg), request.SpanM ?? AuthoringRules.BridgeDefaultSpanM, AuthoringRules.BridgeDeckWidthM);
        LandscapeFeatureLayout candidate = layout.With(footbridges: layout.Footbridges.Append(bridge), nextIds: n with { Footbridge = n.Footbridge + 1 });
        return Commit(layout, candidate, id, true, new[] { id }, "Adding this footbridge", $"Footbridge {id} added.");
    }

    public LandscapePlacementResult MoveFootbridge(LandscapeFeatureLayout? layout, string? bridgeId, LandPoint centre, double bearingDeg)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        FootbridgeFeature? old = layout!.FindFootbridge(bridgeId);
        if (old is null)
        {
            return Unknown("footbridge", bridgeId);
        }
        var moved = new FootbridgeFeature(old.Id, old.StreamId, old.PathId, centre, AuthoringGeometry.Fold180(bearingDeg), old.SpanM, old.DeckWidthM);
        LandscapeFeatureLayout candidate = layout.With(footbridges: layout.Footbridges.Select(b => b.Id == old.Id ? moved : b));
        return Commit(layout, candidate, old.Id, false, new[] { old.Id }, $"Moving footbridge {old.Id}", $"Footbridge {old.Id} moved.");
    }

    public LandscapePlacementResult RemoveFootbridge(LandscapeFeatureLayout? layout, string? bridgeId)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        FootbridgeFeature? old = layout!.FindFootbridge(bridgeId);
        if (old is null)
        {
            return Unknown("footbridge", bridgeId);
        }
        LandscapeFeatureLayout candidate = layout.With(footbridges: layout.Footbridges.Where(b => b.Id != old.Id));
        return Commit(layout, candidate, old.Id, false, Array.Empty<string>(), $"Removing footbridge {old.Id}", $"Footbridge {old.Id} removed.");
    }

    // Fences ----------------------------------------------------------------------------------------------------

    /// <summary>
    /// Adds a fence. Gate openings and stiles in the request snap onto the nearest segment of the new fence (within
    /// <see cref="AuthoringRules.FenceSnapToleranceM"/>), sliding along it if needed so they fit, so a fence that
    /// crosses an extraction rack can be placed together with the gate opening that keeps the rack open.
    /// </summary>
    public LandscapePlacementResult AddFence(LandscapeFeatureLayout? layout, FenceRequest? request)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        if (request is null)
        {
            return LandscapePlacementResult.Refuse(PlacementReasonCode.MissingRequest, "There is no fence to add.");
        }
        if (!Enum.IsDefined(request.Kind) || !Enum.IsDefined(request.Status))
        {
            return LandscapePlacementResult.Refuse(PlacementReasonCode.InvalidEnumValue, "Choose a stock fence or a deer fence, and whether it is intact, breached or planned.");
        }
        LandscapeIdCounters n = layout!.NextIds;
        int gateRequests = request.GateOpenings?.Count ?? 0;
        int stileRequests = request.StilePoints?.Count ?? 0;
        if (n.Fence == int.MaxValue || n.Gate > int.MaxValue - gateRequests - 1 || n.Opening > int.MaxValue - gateRequests - 1 || n.Stile > int.MaxValue - stileRequests - 1)
        {
            return Exhausted("fence");
        }
        string fenceId = AuthoringIds.Format(AuthoringIds.Fence, n.Fence);
        IReadOnlyList<LandPoint> points = request.Points ?? Array.Empty<LandPoint>();
        var openings = new List<FenceGateOpening>();
        var stiles = new List<PathStile>();
        var gates = new List<EntryGateFeature>();
        var related = new List<string> { fenceId };
        int nextGate = n.Gate;
        int nextOpening = n.Opening;
        int nextStile = n.Stile;

        // Snapping needs usable segments; when the shape itself is broken, the full check below reports that first.
        if (HasUsableSegments(points, request.IsClosed))
        {
            foreach (FenceGateRequest? g in request.GateOpenings ?? Array.Empty<FenceGateRequest>())
            {
                if (g is null)
                {
                    return LandscapePlacementResult.Refuse(PlacementReasonCode.MissingRequest, "One of the gate openings is missing.", fenceId);
                }
                if (g.GateState is { } st && !Enum.IsDefined(st))
                {
                    return LandscapePlacementResult.Refuse(PlacementReasonCode.InvalidEnumValue, "A gate must be open or closed.", fenceId);
                }
                (LayoutIssue? issue, int segment, double station) = Snap(points, request.IsClosed, g.Position, AuthoringRules.GateClearOpeningM, "A gate opening", "the new fence");
                if (issue is not null)
                {
                    return LandscapePlacementResult.Refuse(issue.Code, issue.Message, fenceId);
                }
                string openingId = AuthoringIds.Format(AuthoringIds.Opening, nextOpening++);
                string? gateId = null;
                if (g.GateState is { } state)
                {
                    gateId = AuthoringIds.Format(AuthoringIds.Gate, nextGate++);
                    (LandPoint position, double bearing) = OnSegment(points, request.IsClosed, segment, station);
                    gates.Add(new EntryGateFeature(gateId, position, bearing, AuthoringRules.GateClearOpeningM, state, fenceId));
                    related.Add(gateId);
                }
                openings.Add(new FenceGateOpening(openingId, segment, station, AuthoringRules.GateClearOpeningM, gateId));
            }
            foreach (LandPoint p in request.StilePoints ?? Array.Empty<LandPoint>())
            {
                (LayoutIssue? issue, int segment, double station) = Snap(points, request.IsClosed, p, AuthoringRules.StileWidthM, "A stile", "the new fence");
                if (issue is not null)
                {
                    return LandscapePlacementResult.Refuse(issue.Code, issue.Message, fenceId);
                }
                stiles.Add(new PathStile(AuthoringIds.Format(AuthoringIds.Stile, nextStile++), segment, station, AuthoringRules.StileWidthM));
            }
        }
        var fence = new FenceFeature(fenceId, points, request.IsClosed, request.Kind, request.Status, openings, stiles);
        LandscapeFeatureLayout candidate = layout.With(
            fences: layout.Fences.Append(fence),
            entryGates: layout.EntryGates.Concat(gates),
            nextIds: n with { Fence = n.Fence + 1, Gate = nextGate, Opening = nextOpening, Stile = nextStile });
        return Commit(layout, candidate, fenceId, true, related, "Adding this fence", $"Fence {fenceId} added.");
    }

    /// <summary>Reshapes a fence. Refused while the fence has gate openings or stiles, because they sit on its segments.</summary>
    public LandscapePlacementResult MoveFence(LandscapeFeatureLayout? layout, string? fenceId, IReadOnlyList<LandPoint>? points, bool isClosed)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        FenceFeature? old = layout!.FindFence(fenceId);
        if (old is null)
        {
            return Unknown("fence", fenceId);
        }
        if (old.GateOpenings.Count > 0 || old.StilePoints.Count > 0)
        {
            return LandscapePlacementResult.Refuse(PlacementReasonCode.HasDependants,
                $"Fence {old.Id} has gate openings or stiles on it; remove them before reshaping the fence.", old.Id);
        }
        var moved = new FenceFeature(old.Id, points ?? Array.Empty<LandPoint>(), isClosed, old.Kind, old.Status, old.GateOpenings, old.StilePoints);
        LandscapeFeatureLayout candidate = layout.With(fences: layout.Fences.Select(f => f.Id == old.Id ? moved : f));
        return Commit(layout, candidate, old.Id, false, new[] { old.Id }, $"Moving fence {old.Id}", $"Fence {old.Id} moved.");
    }

    /// <summary>Marks a fence intact, breached or planned.</summary>
    public LandscapePlacementResult SetFenceStatus(LandscapeFeatureLayout? layout, string? fenceId, LandscapeFenceStatus status)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        FenceFeature? old = layout!.FindFence(fenceId);
        if (old is null)
        {
            return Unknown("fence", fenceId);
        }
        if (!Enum.IsDefined(status))
        {
            return LandscapePlacementResult.Refuse(PlacementReasonCode.InvalidEnumValue, "A fence is intact, breached or planned.", old.Id);
        }
        var changed = new FenceFeature(old.Id, old.Points, old.IsClosed, old.Kind, status, old.GateOpenings, old.StilePoints);
        LandscapeFeatureLayout candidate = layout.With(fences: layout.Fences.Select(f => f.Id == old.Id ? changed : f));
        return Commit(layout, candidate, old.Id, false, new[] { old.Id }, $"Changing fence {old.Id}", $"Fence {old.Id} is now {status}.");
    }

    /// <summary>Removes a fence with its bare openings and stiles. Refused while an entry gate still hangs in it.</summary>
    public LandscapePlacementResult RemoveFence(LandscapeFeatureLayout? layout, string? fenceId)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        FenceFeature? old = layout!.FindFence(fenceId);
        if (old is null)
        {
            return Unknown("fence", fenceId);
        }
        EntryGateFeature? gate = layout.EntryGates.FirstOrDefault(g => g.ParentFenceId == old.Id);
        if (gate is not null)
        {
            return LandscapePlacementResult.Refuse(PlacementReasonCode.HasDependants,
                $"Fence {old.Id} still holds entry gate {gate.Id}; remove the gate first.", old.Id, gate.Id);
        }
        LandscapeFeatureLayout candidate = layout.With(fences: layout.Fences.Where(f => f.Id != old.Id));
        return Commit(layout, candidate, old.Id, false, Array.Empty<string>(), $"Removing fence {old.Id}", $"Fence {old.Id} removed.");
    }

    /// <summary>Cuts a bare 4.0 m opening (no gate) into a fence, snapped onto its nearest segment.</summary>
    public LandscapePlacementResult AddFenceOpening(LandscapeFeatureLayout? layout, string? fenceId, LandPoint position)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        FenceFeature? fence = layout!.FindFence(fenceId);
        if (fence is null)
        {
            return Unknown("fence", fenceId);
        }
        LandscapeIdCounters n = layout.NextIds;
        if (n.Opening == int.MaxValue)
        {
            return Exhausted("gate opening");
        }
        (LayoutIssue? issue, int segment, double station) = Snap(fence.Points, fence.IsClosed, position, AuthoringRules.GateClearOpeningM, "The gate opening", "fence " + fence.Id);
        if (issue is not null)
        {
            return LandscapePlacementResult.Refuse(issue.Code, issue.Message, fence.Id);
        }
        string openingId = AuthoringIds.Format(AuthoringIds.Opening, n.Opening);
        var opening = new FenceGateOpening(openingId, segment, station, AuthoringRules.GateClearOpeningM, null);
        LandscapeFeatureLayout candidate = layout.With(
            fences: layout.Fences.Select(f => f.Id == fence.Id ? WithSlots(f, f.GateOpenings.Append(opening), f.StilePoints) : f),
            nextIds: n with { Opening = n.Opening + 1 });
        return Commit(layout, candidate, openingId, false, new[] { openingId, fence.Id }, "Adding this gate opening", $"Gate opening {openingId} cut into fence {fence.Id}.");
    }

    /// <summary>Closes up a bare opening. An opening with a gate in it is removed by removing the gate.</summary>
    public LandscapePlacementResult RemoveFenceOpening(LandscapeFeatureLayout? layout, string? openingId)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        FenceFeature? fence = layout!.Fences.FirstOrDefault(f => f.GateOpenings.Any(o => o.Id == openingId));
        if (fence is null)
        {
            return Unknown("gate opening", openingId);
        }
        FenceGateOpening opening = fence.GateOpenings.First(o => o.Id == openingId);
        if (opening.GateId is not null)
        {
            return LandscapePlacementResult.Refuse(PlacementReasonCode.HasDependants,
                $"Gate opening {opening.Id} holds entry gate {opening.GateId}; remove the gate instead.", opening.Id, opening.GateId);
        }
        LandscapeFeatureLayout candidate = layout.With(
            fences: layout.Fences.Select(f => f.Id == fence.Id ? WithSlots(f, f.GateOpenings.Where(o => o.Id != opening.Id), f.StilePoints) : f));
        return Commit(layout, candidate, opening.Id, false, Array.Empty<string>(), $"Closing gate opening {opening.Id}", $"Gate opening {opening.Id} closed up.");
    }

    /// <summary>Adds a 1.0 m pedestrian stile over a fence, snapped onto its nearest segment.</summary>
    public LandscapePlacementResult AddStile(LandscapeFeatureLayout? layout, string? fenceId, LandPoint position)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        FenceFeature? fence = layout!.FindFence(fenceId);
        if (fence is null)
        {
            return Unknown("fence", fenceId);
        }
        LandscapeIdCounters n = layout.NextIds;
        if (n.Stile == int.MaxValue)
        {
            return Exhausted("stile");
        }
        (LayoutIssue? issue, int segment, double station) = Snap(fence.Points, fence.IsClosed, position, AuthoringRules.StileWidthM, "The stile", "fence " + fence.Id);
        if (issue is not null)
        {
            return LandscapePlacementResult.Refuse(issue.Code, issue.Message, fence.Id);
        }
        string stileId = AuthoringIds.Format(AuthoringIds.Stile, n.Stile);
        var stile = new PathStile(stileId, segment, station, AuthoringRules.StileWidthM);
        LandscapeFeatureLayout candidate = layout.With(
            fences: layout.Fences.Select(f => f.Id == fence.Id ? WithSlots(f, f.GateOpenings, f.StilePoints.Append(stile)) : f),
            nextIds: n with { Stile = n.Stile + 1 });
        return Commit(layout, candidate, stileId, false, new[] { stileId, fence.Id }, "Adding this stile", $"Stile {stileId} added to fence {fence.Id}.");
    }

    public LandscapePlacementResult RemoveStile(LandscapeFeatureLayout? layout, string? stileId)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        FenceFeature? fence = layout!.Fences.FirstOrDefault(f => f.StilePoints.Any(s => s.Id == stileId));
        if (fence is null)
        {
            return Unknown("stile", stileId);
        }
        PathStile stile = fence.StilePoints.First(s => s.Id == stileId);
        LandscapeFeatureLayout candidate = layout.With(
            fences: layout.Fences.Select(f => f.Id == fence.Id ? WithSlots(f, f.GateOpenings, f.StilePoints.Where(s => s.Id != stile.Id)) : f));
        return Commit(layout, candidate, stile.Id, false, Array.Empty<string>(), $"Removing stile {stile.Id}", $"Stile {stile.Id} removed.");
    }

    // Entry gates -----------------------------------------------------------------------------------------------

    public LandscapePlacementResult AddEntryGate(LandscapeFeatureLayout? layout, EntryGateRequest? request)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        if (request is null)
        {
            return LandscapePlacementResult.Refuse(PlacementReasonCode.MissingRequest, "There is no gate to add.");
        }
        if (!Enum.IsDefined(request.State))
        {
            return LandscapePlacementResult.Refuse(PlacementReasonCode.InvalidEnumValue, "A gate must be open or closed.");
        }
        LandscapeIdCounters n = layout!.NextIds;
        if (n.Gate == int.MaxValue || n.Opening == int.MaxValue)
        {
            return Exhausted("entry gate");
        }
        string gateId = AuthoringIds.Format(AuthoringIds.Gate, n.Gate);
        if (request.ParentFenceId is null)
        {
            var free = new EntryGateFeature(gateId, request.Position, AuthoringGeometry.Fold180(request.BearingDeg), AuthoringRules.GateClearOpeningM, request.State, null);
            LandscapeFeatureLayout freeCandidate = layout.With(entryGates: layout.EntryGates.Append(free), nextIds: n with { Gate = n.Gate + 1 });
            return Commit(layout, freeCandidate, gateId, true, new[] { gateId }, "Adding this gate", $"Entry gate {gateId} added.");
        }
        FenceFeature? fence = layout.FindFence(request.ParentFenceId);
        if (fence is null)
        {
            return Unknown("fence", request.ParentFenceId);
        }
        (LayoutIssue? issue, int segment, double station) = Snap(fence.Points, fence.IsClosed, request.Position, AuthoringRules.GateClearOpeningM, "The gate", "fence " + fence.Id);
        if (issue is not null)
        {
            return LandscapePlacementResult.Refuse(issue.Code, issue.Message, fence.Id);
        }
        string openingId = AuthoringIds.Format(AuthoringIds.Opening, n.Opening);
        (LandPoint position, double bearing) = OnSegment(fence.Points, fence.IsClosed, segment, station);
        var gate = new EntryGateFeature(gateId, position, bearing, AuthoringRules.GateClearOpeningM, request.State, fence.Id);
        var opening = new FenceGateOpening(openingId, segment, station, AuthoringRules.GateClearOpeningM, gateId);
        LandscapeFeatureLayout candidate = layout.With(
            fences: layout.Fences.Select(f => f.Id == fence.Id ? WithSlots(f, f.GateOpenings.Append(opening), f.StilePoints) : f),
            entryGates: layout.EntryGates.Append(gate),
            nextIds: n with { Gate = n.Gate + 1, Opening = n.Opening + 1 });
        return Commit(layout, candidate, gateId, true, new[] { gateId, fence.Id }, "Adding this gate", $"Entry gate {gateId} added to fence {fence.Id}.");
    }

    /// <summary>
    /// Moves a gate. A gate in a fence slides to the nearest point of the same fence (its opening moves with it);
    /// the bearing is then taken from the fence. A free-standing gate takes the position and bearing given.
    /// </summary>
    public LandscapePlacementResult MoveEntryGate(LandscapeFeatureLayout? layout, string? gateId, LandPoint position, double bearingDeg)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        EntryGateFeature? old = layout!.FindEntryGate(gateId);
        if (old is null)
        {
            return Unknown("entry gate", gateId);
        }
        if (old.ParentFenceId is null)
        {
            var movedFree = new EntryGateFeature(old.Id, position, AuthoringGeometry.Fold180(bearingDeg), old.ClearOpeningM, old.State, null);
            LandscapeFeatureLayout freeCandidate = layout.With(entryGates: layout.EntryGates.Select(g => g.Id == old.Id ? movedFree : g));
            return Commit(layout, freeCandidate, old.Id, false, new[] { old.Id }, $"Moving entry gate {old.Id}", $"Entry gate {old.Id} moved.");
        }
        FenceFeature? fence = layout.FindFence(old.ParentFenceId);
        FenceGateOpening? opening = fence?.GateOpenings.FirstOrDefault(o => o.GateId == old.Id);
        if (fence is null || opening is null)
        {
            return InvalidInput(layout, old.Id);
        }
        (LayoutIssue? issue, int segment, double station) = Snap(fence.Points, fence.IsClosed, position, AuthoringRules.GateClearOpeningM, "The gate", "fence " + fence.Id);
        if (issue is not null)
        {
            return LandscapePlacementResult.Refuse(issue.Code, issue.Message, old.Id);
        }
        (LandPoint snapped, double bearing) = OnSegment(fence.Points, fence.IsClosed, segment, station);
        var moved = new EntryGateFeature(old.Id, snapped, bearing, old.ClearOpeningM, old.State, fence.Id);
        var movedOpening = new FenceGateOpening(opening.Id, segment, station, opening.WidthM, old.Id);
        LandscapeFeatureLayout candidate = layout.With(
            fences: layout.Fences.Select(f => f.Id == fence.Id ? WithSlots(f, f.GateOpenings.Select(o => o.Id == opening.Id ? movedOpening : o), f.StilePoints) : f),
            entryGates: layout.EntryGates.Select(g => g.Id == old.Id ? moved : g));
        return Commit(layout, candidate, old.Id, false, new[] { old.Id }, $"Moving entry gate {old.Id}", $"Entry gate {old.Id} moved along fence {fence.Id}.");
    }

    public LandscapePlacementResult SetEntryGateState(LandscapeFeatureLayout? layout, string? gateId, EntryGateState state)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        EntryGateFeature? old = layout!.FindEntryGate(gateId);
        if (old is null)
        {
            return Unknown("entry gate", gateId);
        }
        if (!Enum.IsDefined(state))
        {
            return LandscapePlacementResult.Refuse(PlacementReasonCode.InvalidEnumValue, "A gate must be open or closed.", old.Id);
        }
        var changed = new EntryGateFeature(old.Id, old.Position, old.BearingDeg, old.ClearOpeningM, state, old.ParentFenceId);
        LandscapeFeatureLayout candidate = layout.With(entryGates: layout.EntryGates.Select(g => g.Id == old.Id ? changed : g));
        return Commit(layout, candidate, old.Id, false, new[] { old.Id }, $"Changing entry gate {old.Id}", $"Entry gate {old.Id} is now {state}.");
    }

    /// <summary>Removes a gate. A gate in a fence takes its opening with it, so the fence closes up behind it.</summary>
    public LandscapePlacementResult RemoveEntryGate(LandscapeFeatureLayout? layout, string? gateId)
    {
        if (Preflight(layout) is { } refused)
        {
            return refused;
        }
        EntryGateFeature? old = layout!.FindEntryGate(gateId);
        if (old is null)
        {
            return Unknown("entry gate", gateId);
        }
        LandscapeFeatureLayout candidate = layout.With(
            fences: layout.Fences.Select(f => f.GateOpenings.Any(o => o.GateId == old.Id)
                ? WithSlots(f, f.GateOpenings.Where(o => o.GateId != old.Id), f.StilePoints)
                : f),
            entryGates: layout.EntryGates.Where(g => g.Id != old.Id));
        return Commit(layout, candidate, old.Id, false, Array.Empty<string>(), $"Removing entry gate {old.Id}", $"Entry gate {old.Id} removed.");
    }

    // Queries ---------------------------------------------------------------------------------------------------

    /// <summary>
    /// Every place a walking path crosses a stream inside the woodland, ordered by stream id, then path id, then
    /// distance along the stream. Each crossing carries a suggested footbridge bearing (along the path when that is
    /// within 35 degrees of square, otherwise turned to the 35 degree limit) and whether the planner would accept a
    /// default footbridge there, with the reason when it would not.
    /// </summary>
    public IReadOnlyList<StreamPathCrossing> DetectStreamPathCrossings(LandscapeFeatureLayout? layout)
    {
        var found = new List<StreamPathCrossing>();
        if (layout is null || rules.ContextIssue is not null)
        {
            return found;
        }
        foreach (StreamFeature stream in layout.Streams)
        {
            if (StripGeometry.ValidateCentreline(stream.Centreline) != StripGeometryProblem.None)
            {
                continue;
            }
            foreach (WalkingPathFeature path in layout.Paths)
            {
                if (StripGeometry.ValidateCentreline(path.Centreline) != StripGeometryProblem.None)
                {
                    continue;
                }
                var hits = AuthoringGeometry.Crossings(stream.Centreline, path.Centreline)
                    .Select(h => (Hit: h, Station: StationAlong(stream.Centreline, h.SegA, h.TA)))
                    .Where(x => Boundary!.Contains(x.Hit.Point))
                    .OrderBy(x => x.Station);
                foreach (var (hit, _) in hits)
                {
                    found.Add(DescribeCrossing(layout, stream, path, hit.Point, hit.SegA, hit.SegB));
                }
            }
        }
        return found.AsReadOnly();
    }

    /// <summary>
    /// The pieces of a stream's or walking path's centreline that lie inside the woodland, in order along it. The
    /// layout keeps the full centreline as drawn (it may run past the boundary); this read-only query is what a
    /// renderer or a length report should use. Empty for any other feature kind, a null feature, a centreline that
    /// is not a valid shape, or when the planner has no boundary.
    /// </summary>
    public IReadOnlyList<IReadOnlyList<LandPoint>> GetClippedCentrelinePieces(AuthoredFeature? feature)
    {
        IReadOnlyList<LandPoint>? centreline = feature switch
        {
            StreamFeature s => s.Centreline,
            WalkingPathFeature p => p.Centreline,
            _ => null,
        };
        if (centreline is null || Boundary is null || StripGeometry.ValidateCentreline(centreline) != StripGeometryProblem.None)
        {
            return Array.Empty<IReadOnlyList<LandPoint>>();
        }
        return StripGeometry.ClipPolyline(centreline, Boundary).ToList().AsReadOnly();
    }

    /// <summary>Deer protection of the whole woodland. See <see cref="LandscapeDeerEnclosure"/>.</summary>
    public DeerEnclosureResult EvaluateDeerEnclosure(LandscapeFeatureLayout? layout) => LandscapeDeerEnclosure.Evaluate(layout, Boundary);

    private StreamPathCrossing DescribeCrossing(LandscapeFeatureLayout layout, StreamFeature stream, WalkingPathFeature path, LandPoint point, int streamSeg, int pathSeg)
    {
        LandPoint tangent = LandMath.Direction(stream.Centreline[streamSeg], stream.Centreline[streamSeg + 1]);
        LandPoint pathDir = LandMath.Direction(path.Centreline[pathSeg], path.Centreline[pathSeg + 1]);
        double crossingAngle = LandMath.AcuteAngleDegrees(pathDir, tangent);
        double skew = 90.0 - crossingAngle;
        bool followsPath = skew <= AuthoringRules.BridgeMaxSkewDegrees + LandscapeTolerances.AngleToleranceDeg;
        double bearing;
        if (followsPath)
        {
            bearing = AuthoringGeometry.AxisToBearing(pathDir);
        }
        else
        {
            // Turn from square-on towards the path, stopping at the skew limit.
            var normal = new LandPoint(-tangent.Z, tangent.X);
            if (normal.X * pathDir.X + normal.Z * pathDir.Z < 0.0)
            {
                normal = new LandPoint(-normal.X, -normal.Z);
            }
            LandPoint along = tangent.X * pathDir.X + tangent.Z * pathDir.Z < 0.0 ? new LandPoint(-tangent.X, -tangent.Z) : tangent;
            double r = AuthoringRules.BridgeMaxSkewDegrees * Math.PI / 180.0;
            bearing = AuthoringGeometry.AxisToBearing(new LandPoint(normal.X * Math.Cos(r) + along.X * Math.Sin(r), normal.Z * Math.Cos(r) + along.Z * Math.Sin(r)));
        }
        FootbridgeFeature? existing = layout.Footbridges.FirstOrDefault(b => b.StreamId == stream.Id
            && (b.PathId is null || b.PathId == path.Id)
            && ConvexPieces.ContainsWithin(b.DeckFootprint, point, 0.0));
        string oblique = followsPath
            ? string.Empty
            : $"The path crosses {LandscapeLayoutRules.F(crossingAngle)} degrees to the stream, too oblique for a footbridge along it (it must be within {LandscapeLayoutRules.F(AuthoringRules.BridgeMaxSkewDegrees)} degrees of square); the suggested deck is turned to that limit, so the path would need a short bend onto it. ";
        if (existing is not null)
        {
            return new StreamPathCrossing(stream.Id, path.Id, point, tangent, crossingAngle, bearing, followsPath, true, existing.Id, false,
                $"Already bridged by footbridge {existing.Id}.");
        }
        LandscapePlacementResult trial = AddFootbridge(layout, new FootbridgeRequest(stream.Id, point, bearing, null, path.Id));
        string note = trial.Accepted
            ? oblique + "A default footbridge fits here."
            : oblique + "A default footbridge would be refused: " + trial.Message + " " + DescribeAlternative(layout, stream, path, point, bearing);
        return new StreamPathCrossing(stream.Id, path.Id, point, tangent, crossingAngle, bearing, followsPath, false, null, trial.Accepted, note);
    }

    /// <summary>
    /// When the suggested footbridge is refused, looks for any footbridge centred on the same point that would be
    /// accepted (bearings every 5 degrees, the three standard spans), preferring the bearing nearest the suggestion,
    /// and says honestly when there is none (for example on a sharp bend, where no straight deck has one abutment
    /// on each bank).
    /// </summary>
    private string DescribeAlternative(LandscapeFeatureLayout layout, StreamFeature stream, WalkingPathFeature path, LandPoint point, double suggestedBearing)
    {
        double[] spans = { AuthoringRules.BridgeDefaultSpanM, AuthoringRules.BridgeMinSpanM, AuthoringRules.BridgeMaxSpanM };
        double? bestBearing = null;
        double bestSpan = 0.0;
        double bestTurn = double.PositiveInfinity;
        for (int bearing = 0; bearing < 180; bearing += AlternativeBearingStepDeg)
        {
            double turn = Math.Abs(AuthoringGeometry.Fold180(bearing - suggestedBearing));
            turn = Math.Min(turn, 180.0 - turn);
            if (turn >= bestTurn)
            {
                continue;
            }
            foreach (double span in spans)
            {
                if (AddFootbridge(layout, new FootbridgeRequest(stream.Id, point, bearing, span, path.Id)).Accepted)
                {
                    bestBearing = bearing;
                    bestSpan = span;
                    bestTurn = turn;
                    break;
                }
            }
        }
        if (bestBearing is null)
        {
            return $"No footbridge centred on this point fits at any bearing (checked every {AlternativeBearingStepDeg} degrees with spans of {LandscapeLayoutRules.F(AuthoringRules.BridgeMinSpanM)} to {LandscapeLayoutRules.F(AuthoringRules.BridgeMaxSpanM)} m); move the path crossing away from the bend or the stream end.";
        }
        return $"A footbridge at bearing {bestBearing.Value} degrees with a {LandscapeLayoutRules.F(bestSpan)} m span would fit at this point instead.";
    }

    private const int AlternativeBearingStepDeg = 5;

    private static double StationAlong(IReadOnlyList<LandPoint> line, int segment, double t)
    {
        double station = 0.0;
        for (int i = 0; i < segment; i++)
        {
            station += LandMath.Distance(line[i], line[i + 1]);
        }
        return station + t * LandMath.Distance(line[segment], line[segment + 1]);
    }

    // Shared steps ----------------------------------------------------------------------------------------------

    private LandscapePlacementResult? Preflight(LandscapeFeatureLayout? layout)
    {
        if (rules.ContextIssue is { } context)
        {
            return LandscapePlacementResult.Refuse(context.Code, context.Message, context.FeatureId);
        }
        if (layout is null)
        {
            return LandscapePlacementResult.Refuse(PlacementReasonCode.MissingLayout, "There is no layout to change.");
        }
        return null;
    }

    /// <summary>
    /// Accepts the candidate when it passes every rule. A broken rule on the feature being changed (or a feature in
    /// <paramref name="relatedIds"/>) is reported as it is; a broken rule elsewhere means the change would break a
    /// dependant, unless the input layout was already invalid.
    /// </summary>
    private LandscapePlacementResult Commit(
        LandscapeFeatureLayout original, LandscapeFeatureLayout candidate, string featureId, bool isNew,
        IReadOnlyCollection<string> relatedIds, string action, string acceptMessage)
    {
        LayoutIssue? issue = rules.Check(candidate, isNew ? featureId : null);
        if (issue is null)
        {
            return LandscapePlacementResult.Accept(candidate, featureId, acceptMessage);
        }
        if (issue.FeatureId is not null && relatedIds.Contains(issue.FeatureId))
        {
            return LandscapePlacementResult.Refuse(issue.Code, issue.Message, featureId, issue.ConflictingId);
        }
        if (rules.Check(original) is { } before)
        {
            return LandscapePlacementResult.Refuse(PlacementReasonCode.InputLayoutInvalid,
                "The layout already breaks a rule, so it must be fixed first: " + before.Message, featureId, before.FeatureId);
        }
        return LandscapePlacementResult.Refuse(PlacementReasonCode.BreaksDependant,
            $"{action} would leave {issue.FeatureId ?? "the layout"} invalid: {issue.Message}", featureId, issue.FeatureId);
    }

    private LandscapePlacementResult InvalidInput(LandscapeFeatureLayout layout, string featureId)
    {
        LayoutIssue? issue = rules.Check(layout);
        return LandscapePlacementResult.Refuse(PlacementReasonCode.InputLayoutInvalid,
            "The layout already breaks a rule, so it must be fixed first: " + (issue?.Message ?? "a gate and its fence do not match."), featureId, issue?.FeatureId);
    }

    private static LandscapePlacementResult Unknown(string kind, string? id) =>
        LandscapePlacementResult.Refuse(PlacementReasonCode.UnknownFeatureId,
            string.IsNullOrEmpty(id) ? $"Choose which {kind} to change." : $"There is no {kind} called {id}.", id);

    private static LandscapePlacementResult Exhausted(string kind) =>
        LandscapePlacementResult.Refuse(PlacementReasonCode.IdSpaceExhausted, $"No more {kind} ids are left in this layout.");

    private static FenceFeature WithSlots(FenceFeature f, IEnumerable<FenceGateOpening> openings, IEnumerable<PathStile> stiles) =>
        new(f.Id, f.Points, f.IsClosed, f.Kind, f.Status, openings.ToList(), stiles.ToList());

    private static bool HasUsableSegments(IReadOnlyList<LandPoint> points, bool closed)
    {
        if (points.Count < (closed ? 3 : 2) || points.Any(p => !p.IsFinite))
        {
            return false;
        }
        return AuthoringGeometry.Segments(points, closed).All(s => LandMath.Distance(s.A, s.B) > LandscapeTolerances.GeometryEpsilonM);
    }

    /// <summary>
    /// Snaps a gate opening or stile of the given width onto the nearest fence segment: within the snap tolerance,
    /// on a segment at least as long as the width, slid along the segment if needed so it fits.
    /// </summary>
    private static (LayoutIssue? Issue, int Segment, double Station) Snap(
        IReadOnlyList<LandPoint> points, bool closed, LandPoint position, double widthM, string what, string fenceName)
    {
        if (!position.IsFinite)
        {
            return (new LayoutIssue(PlacementReasonCode.NonFiniteValue, $"{what} has a position that is not a real position.", null), -1, 0.0);
        }
        (int segment, double t, double distance) = AuthoringGeometry.NearestSegment(points, closed, position);
        if (segment < 0 || distance > AuthoringRules.FenceSnapToleranceM + LandscapeTolerances.GeometryEpsilonM)
        {
            return (new LayoutIssue(PlacementReasonCode.NotOnFence,
                $"{what} is {LandscapeLayoutRules.F(distance)} m from {fenceName}; it must be within {LandscapeLayoutRules.F(AuthoringRules.FenceSnapToleranceM)} m to snap onto it.", null), -1, 0.0);
        }
        List<(LandPoint A, LandPoint B)> segments = AuthoringGeometry.Segments(points, closed);
        double length = LandMath.Distance(segments[segment].A, segments[segment].B);
        if (length < widthM - LandscapeTolerances.GeometryEpsilonM)
        {
            return (new LayoutIssue(PlacementReasonCode.OpeningWiderThanSegment,
                $"{what} needs {LandscapeLayoutRules.F(widthM)} m but the nearest segment of {fenceName} is only {LandscapeLayoutRules.F(length)} m long.", null), -1, 0.0);
        }
        double station = Math.Clamp(t * length, widthM / 2.0, length - widthM / 2.0);
        return (null, segment, station);
    }

    private static (LandPoint Position, double BearingDeg) OnSegment(IReadOnlyList<LandPoint> points, bool closed, int segment, double station)
    {
        (LandPoint a, LandPoint b) = AuthoringGeometry.Segments(points, closed)[segment];
        return (LandMath.Lerp(a, b, station / LandMath.Distance(a, b)), AuthoringGeometry.AxisToBearing(LandMath.Direction(a, b)));
    }
}
