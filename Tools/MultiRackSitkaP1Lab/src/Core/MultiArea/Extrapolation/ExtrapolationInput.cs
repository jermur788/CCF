using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Extrapolation;

// The neutral, immutable input of the extrapolation engine. It holds plain facts copied from one committed woodland state, so
// the algorithm never touches a session, a UI type or a save. ExtrapolationSessionAdapter builds it from a live session; tests
// may also build it directly.

/// <summary>Where a stem stands in the current year's treatment of its rack.</summary>
internal enum ExtrapolationStemState
{
    /// <summary>Living, with no Fell order.</summary>
    Living = 0,

    /// <summary>Living and named by a pending (not yet approved) Work Plan Fell order.</summary>
    PendingFell = 1,

    /// <summary>Living and named by the approved, not yet executed Work Plan.</summary>
    ApprovedFell = 2,

    /// <summary>Felled by an executed Work Plan in the current simulation year (part of the reconstructed pre-cut stand).</summary>
    FelledThisYear = 3,
}

/// <summary>A tree-level Prune order on a living stem. Pruning removes no stem, so it never counts toward the basal-area cap.</summary>
internal enum ExtrapolationPruneOrder
{
    None = 0,

    /// <summary>Named by a pending (not yet approved) Work Plan Prune order.</summary>
    Pending = 1,

    /// <summary>Named by an approved, not yet executed Work Plan Prune order.</summary>
    Approved = 2,
}

/// <summary>
/// One stem of a rack's reconstructed pre-cut population: every living stem plus every stem felled by the Work Plan in the
/// current year. Dead stems from earlier years or natural deaths are not stems of the pre-cut stand and are never listed.
/// </summary>
internal sealed record ExtrapolationStem(
    string TreeId,
    double XM,
    double ZM,
    double DbhCm,
    double HeightM,
    string SpeciesId,
    SiteMoistureClass Moisture,
    ExtrapolationStemState State,
    bool IsCropMark,
    bool IsHabitatMark,
    bool InExtractionCorridor)
{
    internal MarteloscopeTreeAssessment? Assessment { get; init; }

    /// <summary>The Prune order naming this stem, if any. The proposal never selects a stem with a Prune order.</summary>
    internal ExtrapolationPruneOrder PruneOrder { get; init; }

    /// <summary>Basal area of the stem in square metres (pi/40000 x DBH^2, DBH in cm), the lab's existing formula.</summary>
    internal double BasalAreaM2 => DbhCm * DbhCm * (Math.PI / 40000.0);

    /// <summary>True when the stem is removed, or scheduled to be removed, in the current year.</summary>
    internal bool IsRemovedOrScheduled => State != ExtrapolationStemState.Living;

    /// <summary>True when the stem is still standing now (living, whether or not a Fell order names it).</summary>
    internal bool IsStanding => State != ExtrapolationStemState.FelledThisYear;
}

/// <summary>One rack (area) of the woodland, with its reconstructed pre-cut stems in ordinal TreeId order.</summary>
internal sealed record ExtrapolationAreaSnapshot(string AreaId, double AreaHa, IReadOnlyList<ExtrapolationStem> Stems)
{
    internal bool HasEarlierFell { get; init; }
}

/// <summary>
/// The engine's whole input: the current simulation year, the chosen source (sample) rack, any number of target racks, and
/// a snapshot of every rack the request names. <see cref="TargetAreaIds"/> may hold one, five or ten racks; the result lists
/// them in ordinal AreaId order whatever order they were given in.
/// </summary>
internal sealed record ExtrapolationInput(
    int EcologicalYear,
    string SourceAreaId,
    IReadOnlyList<string> TargetAreaIds,
    IReadOnlyList<ExtrapolationAreaSnapshot> Areas)
{
    /// <summary>The snapshot of one named rack, or a typed refusal when the input does not carry it.</summary>
    internal ExtrapolationAreaSnapshot AreaOf(string areaId)
    {
        foreach (var area in Areas)
            if (string.Equals(area.AreaId, areaId, StringComparison.Ordinal)) return area;
        throw new P1Refusal("ExtrapolationUnknownArea", "no rack of this woodland has the exact ID " + areaId);
    }
}
