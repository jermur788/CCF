namespace SitkaP1.Core.LandscapeFeatures.Authoring;

/// <summary>
/// Why an authoring change (or a loaded layout) was refused. Values are stable; new codes are appended.
/// </summary>
public enum PlacementReasonCode
{
    None = 0,

    // Inputs and context.
    MissingBoundary = 1,
    InvalidRackInput = 2,
    MissingLayout = 3,
    MissingRequest = 4,
    UnknownFeatureId = 5,
    InvalidEnumValue = 6,
    IdSpaceExhausted = 7,
    InputLayoutInvalid = 8,

    // Shapes and sizes.
    TooFewPoints = 10,
    NonFiniteValue = 11,
    ZeroLengthSegment = 12,
    SelfIntersecting = 13,
    BendTooSharp = 14,
    SizeOutOfRange = 15,
    NothingInsideWoodland = 16,
    OutsideWoodland = 17,
    StreamsOverlap = 18,

    // Footbridges.
    BridgeNotOverStream = 30,
    BridgeSpanTooShort = 31,
    BridgeTooSkewed = 32,
    BridgeAbutmentInChannel = 33,
    BridgesOverlap = 34,
    BridgePathMismatch = 35,
    BridgeAbutmentOnRack = 36,
    BridgeNotAcrossStream = 37,

    // Fences, gate openings and stiles.
    NotOnFence = 40,
    OpeningWiderThanSegment = 41,
    OpeningsOverlap = 42,
    FenceBlocksRack = 43,
    FenceRunsAlongRack = 44,
    FenceCornerInRack = 45,
    GateFenceMismatch = 46,

    // Dependants.
    HasDependants = 50,
    BreaksDependant = 51,

    // Paths.
    PathCannotBeMachineRoute = 60,

    // Layout integrity (mainly loaded layouts).
    InvalidId = 70,
    DuplicateId = 71,
    DanglingReference = 72,
    IdCounterBehind = 73,
}

/// <summary>
/// Outcome of every planner add, move or remove. When <see cref="Accepted"/> is true, <see cref="Layout"/> is the
/// new layout (the input is never changed). When refused, <see cref="Layout"/> is null and <see cref="Message"/> is a
/// plain-English sentence a player can read.
/// </summary>
public sealed record LandscapePlacementResult(
    bool Accepted,
    LandscapeFeatureLayout? Layout,
    PlacementReasonCode ReasonCode,
    string Message,
    string? FeatureId,
    string? ConflictingFeatureId)
{
    internal static LandscapePlacementResult Accept(LandscapeFeatureLayout layout, string? featureId, string message) =>
        new(true, layout, PlacementReasonCode.None, message, featureId, null);

    internal static LandscapePlacementResult Refuse(PlacementReasonCode code, string message, string? featureId = null, string? conflictingId = null) =>
        new(false, null, code, message, featureId, conflictingId);
}
