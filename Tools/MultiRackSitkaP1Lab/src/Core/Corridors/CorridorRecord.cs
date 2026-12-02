namespace SitkaP1.Core.Corridors;

/// <summary>Why a corridor record could not be created.</summary>
public enum CorridorRecordReason
{
    None = 0,
    InvalidId = 1,
    MissingGeometry = 2,
    WidthOutOfRange = 3,
    InvalidYear = 4,
    InvalidInitialStatus = 5,
}

public sealed record CorridorRecordResult(bool Succeeded, CorridorRecord? Record, CorridorRecordReason Reason);

/// <summary>
/// One corridor: stable id, kind, lifecycle status, geometry and execution history. Immutable; the planner
/// produces changed copies through internal helpers so the record invariants (id format, width range,
/// execution lock) cannot be bypassed from outside the module.
/// </summary>
public sealed class CorridorRecord
{
    private CorridorRecord(
        string id,
        int sequenceNumber,
        CorridorKind kind,
        CorridorStatus status,
        CorridorGeometry geometry,
        int createdYear,
        int? confirmedYear,
        bool lockedAfterFirstExecution,
        int executedRemovalCount,
        CorridorTrafficMetadata traffic)
    {
        Id = id;
        SequenceNumber = sequenceNumber;
        Kind = kind;
        Status = status;
        Geometry = geometry;
        CreatedYear = createdYear;
        ConfirmedYear = confirmedYear;
        LockedAfterFirstExecution = lockedAfterFirstExecution;
        ExecutedRemovalCount = executedRemovalCount;
        Traffic = traffic;
    }

    /// <summary>Stable id such as ER-001.</summary>
    public string Id { get; }

    /// <summary>The numeric part of <see cref="Id"/>; used for ordering and tie-breaks.</summary>
    public int SequenceNumber { get; }

    public CorridorKind Kind { get; }

    public CorridorStatus Status { get; }

    public CorridorGeometry Geometry { get; }

    public double WidthM => Geometry.WidthM;

    public int CreatedYear { get; }

    /// <summary>Simulation year of the latest confirmation, or null when never confirmed.</summary>
    public int? ConfirmedYear { get; }

    /// <summary>True once any removal has been executed. Never reset.</summary>
    public bool LockedAfterFirstExecution { get; }

    /// <summary>Cumulative executed removals. Never decreases.</summary>
    public int ExecutedRemovalCount { get; }

    /// <summary>Forward hook for future wet-ground machinery rules. Always <see cref="CorridorTrafficMetadata.Unrecorded"/> today.</summary>
    public CorridorTrafficMetadata Traffic { get; }

    /// <summary>
    /// Creates a record. The width must lie in the kind's inclusive range (3.0-5.0 m for extraction racks).
    /// <see cref="CorridorStatus.ActiveHarvested"/> cannot be created directly: it is reached only by reporting an
    /// executed removal.
    /// </summary>
    public static CorridorRecordResult TryCreate(
        string? id,
        CorridorKind kind,
        CorridorStatus status,
        CorridorGeometry? geometry,
        int createdYear,
        int? confirmedYear = null)
    {
        if (!CorridorIdSequence.TryParse(id, kind, out int sequenceNumber))
        {
            return Fail(CorridorRecordReason.InvalidId);
        }
        if (geometry is null)
        {
            return Fail(CorridorRecordReason.MissingGeometry);
        }
        if (!CorridorKindRules.IsWidthAllowed(kind, geometry.WidthM))
        {
            return Fail(CorridorRecordReason.WidthOutOfRange);
        }
        if (createdYear < 0 || (confirmedYear is int confirmed && confirmed < createdYear))
        {
            return Fail(CorridorRecordReason.InvalidYear);
        }
        if (!Enum.IsDefined(status) || status == CorridorStatus.ActiveHarvested)
        {
            return Fail(CorridorRecordReason.InvalidInitialStatus);
        }
        var record = new CorridorRecord(
            id!, sequenceNumber, kind, status, geometry, createdYear, confirmedYear,
            lockedAfterFirstExecution: false, executedRemovalCount: 0, CorridorTrafficMetadata.Unrecorded);
        return new CorridorRecordResult(true, record, CorridorRecordReason.None);
    }

    internal CorridorRecord WithGeometry(CorridorGeometry geometry) => new(
        Id, SequenceNumber, Kind, Status, geometry, CreatedYear, ConfirmedYear, LockedAfterFirstExecution, ExecutedRemovalCount, Traffic);

    internal CorridorRecord WithStatus(CorridorStatus status, int? confirmedYear) => new(
        Id, SequenceNumber, Kind, status, Geometry, CreatedYear, confirmedYear, LockedAfterFirstExecution, ExecutedRemovalCount, Traffic);

    /// <summary>Adds executed removals: locks the geometry permanently and marks the corridor harvested.</summary>
    internal CorridorRecord WithAdditionalExecutedRemovals(int count) => new(
        Id, SequenceNumber, Kind, CorridorStatus.ActiveHarvested, Geometry, CreatedYear, ConfirmedYear,
        lockedAfterFirstExecution: true, ExecutedRemovalCount + count, Traffic);

    private static CorridorRecordResult Fail(CorridorRecordReason reason) => new(false, null, reason);
}
