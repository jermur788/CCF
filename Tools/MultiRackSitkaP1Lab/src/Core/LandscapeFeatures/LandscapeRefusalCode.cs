namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>
/// Typed reasons a landscape feature, crossing, gate, stile or fence was refused. Values are stable and
/// appear in canonical output; new codes are appended, never renumbered.
/// </summary>
public enum LandscapeRefusalCode
{
    None = 0,

    // Linear feature geometry and domain rules.
    NullRequest = 1,
    UnknownFeatureKind = 2,
    TooFewPoints = 3,
    NonFiniteCoordinate = 4,
    ZeroLengthSegment = 5,
    BendTooSharp = 6,
    SegmentTooShortForBend = 7,
    SelfOverlappingFootprint = 8,
    WidthOutOfRange = 9,
    OutsideBoundary = 10,
    OverlapsBuiltInfrastructure = 11,

    // Crossings.
    GrazingCrossingAngle = 20,
    CrossingOutsideBoundary = 21,
    RequiresCulvertOrRoadBridge = 22,

    // Fences, gates and stiles.
    FenceTooFewPoints = 30,
    FenceNonFiniteCoordinate = 31,
    FenceZeroLengthEdge = 32,
    FenceInvalidInstallationYear = 33,
    BreachStationOutOfRange = 34,
    GateDoesNotFitOnEdge = 35,
    GateOverlapsGatewayOrStile = 36,
    StileDoesNotFitOnSegment = 37,
    StileOverlapsGatewayOrStile = 38,
    EnclosureNotClosed = 39,
    EnclosureSelfIntersecting = 40,
    EnclosureZeroSize = 41,
}
