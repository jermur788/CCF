namespace SitkaP1.Core.Corridors;

/// <summary>Lifecycle of a corridor record. Values are explicit so future persistence stays stable.</summary>
public enum CorridorStatus
{
    /// <summary>Being drawn or edited (new, or reopened after confirmation). Creates no work.</summary>
    Draft = 0,

    /// <summary>Confirmed by the planner; its pending removals have been handed to the Work Plan (not approved).</summary>
    Planned = 1,

    /// <summary>Year-0 rack on bare or newly planted ground: kept tree-free, no felling involved.</summary>
    ActiveUnplanted = 2,

    /// <summary>At least one removal has been executed. Geometry is permanently locked.</summary>
    ActiveHarvested = 3,

    /// <summary>Deleted before any execution. Kept so its id is never reused and its pending work can be withdrawn.</summary>
    Cancelled = 4,
}

/// <summary>
/// Recorded surface condition of a corridor. Forward hook only: today nothing records or reads a condition,
/// so every corridor is <see cref="Unrecorded"/>. Future wet-ground machinery rules may add values additively.
/// </summary>
public enum SurfaceConditionBand
{
    Unrecorded = 0,
}

/// <summary>
/// Read-only machinery-traffic metadata attached to a corridor id, so later rutting rules can attach without a
/// schema change. No rutting or traffic logic exists in this module.
/// </summary>
public sealed record CorridorTrafficMetadata(int TrafficPassCount, SurfaceConditionBand SurfaceCondition)
{
    public static CorridorTrafficMetadata Unrecorded { get; } = new(0, SurfaceConditionBand.Unrecorded);
}
