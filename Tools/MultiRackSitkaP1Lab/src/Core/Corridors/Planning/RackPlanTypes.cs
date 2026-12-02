namespace SitkaP1.Core.Corridors.Planning;

/// <summary>
/// A living stem as the planner sees it. Read-only input: the planner never changes a stem, never fells it and
/// never changes <see cref="IsCropTree"/>.
/// </summary>
public sealed record LivingStem(string TreeId, double X, double Z, double DbhCm, string SpeciesId, bool IsCropTree)
{
    public CorridorPoint2D Position => new(X, Z);
}

/// <summary>Explicit outcome codes for planner operations. Refusals never change the plan.</summary>
public enum RackPlanReason
{
    Ok = 0,
    UnknownCorridor = 1,
    CorridorCancelled = 2,

    /// <summary>The rack has at least one executed removal: move, rotate, resize, delete and reopen are refused.</summary>
    GeometryLockedAfterExecution = 3,

    /// <summary>The edit would cancel approved-but-unexecuted work and consent was not given. Nothing changed.</summary>
    ConsentRequiredToCancelApprovedWork = 4,

    InvalidGeometry = 5,
    WidthOutOfRange = 6,
    InvalidParallelSet = 7,
    InvalidYear = 8,
    TreeNotPending = 9,
    TreeNotApproved = 10,
    ExecutionReportWhileReopened = 11,
    EmptyReport = 12,
}

/// <summary>Hard validation problems that block <see cref="ExtractionRackPlan.ConfirmPlan"/>.</summary>
public enum RackValidationIssueCode
{
    /// <summary>minClearance (centreline-to-centreline) is less than the mean of the two widths.</summary>
    OverlappingRacks = 0,

    /// <summary>No part of the centreline lies inside the stand boundary.</summary>
    ZeroClippedLength = 1,
}

/// <summary>One hard validation problem. ValueM is the measured value; RequiredM the threshold it failed.</summary>
public sealed record RackValidationIssue(string CorridorId, string? OtherCorridorId, RackValidationIssueCode Code, double ValueM, double RequiredM);

/// <summary>Advisory spacing between a rack and its nearest neighbour (centreline to centreline, inside the stand).</summary>
public sealed record RackSpacingReading(string CorridorIdA, string CorridorIdB, double CentrelineSpacingM, SpacingAdvisory Advisory);

public sealed record RackPlanValidation(IReadOnlyList<RackValidationIssue> Issues, IReadOnlyList<RackSpacingReading> Spacing)
{
    public bool IsValid => Issues.Count == 0;
}

/// <summary>Result of an edit or a Work Plan report. When <see cref="Succeeded"/> is false, <see cref="Plan"/> is the unchanged input plan.</summary>
public sealed record RackEditResult(
    bool Succeeded,
    RackPlanReason Reason,
    ExtractionRackPlan Plan,
    IReadOnlyList<string> CreatedCorridorIds,
    bool RequiresConsentToCancelApprovedWork,
    IReadOnlyList<string> ApprovedTreeIdsToCancel,
    CorridorGeometryReason GeometryReason);

/// <summary>Exact stems inside one rack (inside the stand boundary), with Crop Trees flagged as warnings.</summary>
public sealed record RackIntersectionPreview(
    string CorridorId,
    IReadOnlyList<LivingStem> IntersectingStems,
    IReadOnlyList<string> CropTreeWarningTreeIds);

/// <summary>
/// Pending-removal changes for one corridor. Ids are sorted ordinally. Crop Trees are never placed in a pending
/// set; a Crop Tree inside the rack is reported in <see cref="CropTreeConflictTreeIds"/> as an advisory warning.
/// </summary>
public sealed record CorridorWorkOrderDelta(
    string CorridorId,
    IReadOnlyList<string> PendingFellTreeIdsToAdd,
    IReadOnlyList<string> PendingFellTreeIdsToRemove,
    IReadOnlyList<string> UnchangedTreeIds,
    IReadOnlyList<string> ApprovedTreeIdsToCancel,
    IReadOnlyList<string> CropTreeConflictTreeIds);

/// <summary>
/// What <see cref="ExtractionRackPlan.ConfirmPlan"/> hands to the Work Plan, keyed by corridor id and ordered by
/// sequence number. It contains pending changes only: there is deliberately no approve or execute field.
/// </summary>
public sealed record RackWorkOrderDelta(IReadOnlyList<CorridorWorkOrderDelta> Corridors)
{
    public static RackWorkOrderDelta Empty { get; } = new(Array.Empty<CorridorWorkOrderDelta>());

    public CorridorWorkOrderDelta? For(string corridorId) =>
        Corridors.FirstOrDefault(c => string.Equals(c.CorridorId, corridorId, StringComparison.Ordinal));
}

public sealed record RackConfirmResult(bool Succeeded, ExtractionRackPlan Plan, RackPlanValidation Validation, RackWorkOrderDelta Delta);
