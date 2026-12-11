namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>Fence specifications from locked Pack 3.</summary>
public enum FenceKind
{
    /// <summary>Stock fence (1.15 m): boundary marking only. It never excludes deer.</summary>
    PostAndWire = 0,

    /// <summary>Deer mesh (1.90 m): protects its interior only as a closed, intact enclosure with every gate closed.</summary>
    DeerMesh = 1,
}

public enum FenceCondition
{
    Intact = 0,
    Breached = 1,
}

public enum GateState
{
    Closed = 0,
    Open = 1,
}

public enum FenceElementKind
{
    Segment = 0,
    Gate = 1,
}

/// <summary>
/// A fence line to plan. Vertices form an open polyline, or a closed ring when <paramref name="Closed"/> is true
/// (or the last vertex repeats the first). Breach stations are distances in metres along the fence from its first
/// vertex; any breach marks the whole fence <see cref="FenceCondition.Breached"/>.
/// </summary>
public sealed record FenceLineRequest(
    FenceKind Kind,
    IReadOnlyList<LandPoint> Vertices,
    bool Closed,
    int InstallationYear,
    IReadOnlyList<double>? BreachStationsM = null);

/// <summary>
/// Minimal local description of an extraction rack centreline, used only for gate snapping and boundary
/// gateways. Rack planning itself belongs to the corridor module; this module does not depend on it.
/// </summary>
public sealed record RackCentrelineInput(string RackId, IReadOnlyList<LandPoint> Centreline, double WidthM);

public sealed record FencePlanRequest(
    IReadOnlyList<FenceLineRequest> Fences,
    IReadOnlyList<LinearFeature> LinearFeatures,
    IReadOnlyList<RackCentrelineInput> Racks,
    int CurrentYear,
    IReadOnlyDictionary<string, GateState>? GateStates = null);

/// <summary>
/// One renderable placement along a fence: a fence segment (at most 4.0 m) or a gate. Each post position is drawn
/// by exactly one element (<see cref="PostStart"/>/<see cref="PostEnd"/>), so a renderer can draw straight from
/// this list without double posts. <see cref="YawRadians"/> is the compass yaw of Start→End.
/// </summary>
public sealed record FenceElement(
    string FenceId,
    int Index,
    FenceElementKind Kind,
    int EdgeIndex,
    LandPoint Start,
    LandPoint End,
    double LengthM,
    double HeightM,
    bool PostStart,
    bool PostEnd,
    double YawRadians,
    string? GateId);

/// <summary>A woodland access gate (3.95 m clear opening, 4.45 m post-to-post) where a road or rack meets a fence.</summary>
public sealed record WoodlandAccessGate(
    string Id,
    string FenceId,
    string ServedFeatureId,
    string ServedFeatureKind,
    LandPoint Centre,
    LandPoint PostStartPosition,
    LandPoint PostEndPosition,
    double ClearOpeningM,
    double PostToPostM,
    GateState State,
    double YawRadians);

/// <summary>
/// A walking-path stile (1.385 m wide) built over a fence segment. It has no posts of its own and does not break
/// the fence, so a deer-fence enclosure stays closed.
/// </summary>
public sealed record WalkingPathStile(
    string Id,
    string FenceId,
    string PathId,
    LandPoint PathCrossingPoint,
    LandPoint Centre,
    double WidthM,
    int HostElementIndex,
    double YawRadians);

/// <summary>Read-only advice to inspect fence posts. Never deletes or degrades the fence.</summary>
public sealed record PostInspectionAdvisory(string FenceId, int AgeYears, int ServiceLifeHorizonYears, string Message);

/// <summary>A fence, gate, stile or enclosure that could not be planned, with its typed reason.</summary>
public sealed record FenceRefusal(int RequestIndex, string? FenceId, string? FeatureId, LandscapeRefusalCode Code);
