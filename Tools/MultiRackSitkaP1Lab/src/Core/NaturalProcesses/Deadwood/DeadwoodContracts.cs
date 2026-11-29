using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.NaturalProcesses.Deadwood;

/// <summary>
/// Version gate for standing-snag fall and gradual deadwood decay (SPEC-multi-2d-standing-snags-decay-v1).
/// Default is <see cref="Disabled"/> (0), which returns every active stem unchanged, makes zero RNG draws and performs
/// no species, diameter, stage or volume evaluation so all nine frozen baselines and legacy saves stay byte-identical.
/// </summary>
public enum DeadwoodModelVersion
{
    Disabled = 0,
    SnagDecayV1 = 1,
}

/// <summary>
/// How a dead stem entered the deadwood pool. The kind fixes the initial posture and can never be reversed by a caller.
/// </summary>
public enum DeadwoodEntryKind
{
    /// <summary>A non-mechanical biological death (overcrowding or old age). Starts standing.</summary>
    NaturalDeath = 0,

    /// <summary>A windthrow victim. Starts fallen.</summary>
    Windthrow = 1,

    /// <summary>A felled stem deliberately retained as fallen deadwood. Starts fallen.</summary>
    RetainedFelling = 2,
}

/// <summary>Whether a dead stem is still standing or lying on the forest floor.</summary>
public enum DeadwoodPosture
{
    Standing = 0,
    Fallen = 1,
}

/// <summary>
/// Coarse deadwood decay stages. Stages 0-4 are active coarse deadwood; Stage 5 is complete breakdown into the forest
/// floor and exits the active count. The old permanent 12% floor is deliberately not carried over.
/// </summary>
public enum DeadwoodDecayStage
{
    Fresh = 0,
    Early = 1,
    Moderate = 2,
    Advanced = 3,
    VeryAdvanced = 4,
    CompleteBreakdown = 5,
}

/// <summary>One observable change produced by an annual deadwood evaluation.</summary>
public enum DeadwoodEventKind
{
    SnagFell = 0,
    DecayStageAdvanced = 1,
    CompleteBreakdown = 2,
}

/// <summary>
/// One dead stem from death to complete breakdown. Identity, species, position, size and original volume never change.
/// A falling snag keeps this record and only changes <see cref="Posture"/> and <see cref="FallYear"/>.
/// Records are created through the public factories so entry semantics cannot be reversed.
/// </summary>
public sealed record DeadwoodStem
{
    private DeadwoodStem(
        string deadwoodId,
        string treeId,
        string areaId,
        string speciesId,
        double xM,
        double zM,
        int entryYear,
        DeadwoodEntryKind entryKind,
        double dbhCm,
        double heightM,
        double originalVolumeM3,
        DeadwoodPosture posture,
        DeadwoodDecayStage decayStage,
        double remainingVolumeM3,
        double volumeReturnedToFloorM3,
        int? fallYear,
        int? completionYear)
    {
        DeadwoodIds.RequireText(deadwoodId, nameof(deadwoodId));
        DeadwoodIds.RequireText(treeId, nameof(treeId));
        DeadwoodIds.RequireText(areaId, nameof(areaId));
        DeadwoodIds.RequireText(speciesId, nameof(speciesId));
        DeadwoodNumbers.RequireFinite(xM, nameof(xM));
        DeadwoodNumbers.RequireFinite(zM, nameof(zM));
        DeadwoodNumbers.RequirePositiveFinite(dbhCm, nameof(dbhCm));
        DeadwoodNumbers.RequirePositiveFinite(heightM, nameof(heightM));
        DeadwoodNumbers.RequirePositiveFinite(originalVolumeM3, nameof(originalVolumeM3));
        if (entryYear < 1)
            throw new ArgumentOutOfRangeException(nameof(entryYear), entryYear, "Entry year must be at least 1.");
        if (!Enum.IsDefined(entryKind))
            throw new ArgumentOutOfRangeException(nameof(entryKind), entryKind, "Unknown deadwood entry kind.");
        if (!Enum.IsDefined(posture))
            throw new ArgumentOutOfRangeException(nameof(posture), posture, "Unknown deadwood posture.");
        if (!Enum.IsDefined(decayStage))
            throw new ArgumentOutOfRangeException(nameof(decayStage), decayStage, "Unknown deadwood decay stage.");

        bool complete = decayStage == DeadwoodDecayStage.CompleteBreakdown;
        if (complete)
        {
            if (remainingVolumeM3 != 0.0)
                throw new ArgumentException("A completed stem must carry zero remaining volume.", nameof(remainingVolumeM3));
            DeadwoodNumbers.RequireNonNegativeFinite(volumeReturnedToFloorM3, nameof(volumeReturnedToFloorM3));
            if (volumeReturnedToFloorM3 > originalVolumeM3)
                throw new ArgumentException("Returned volume cannot exceed original volume.", nameof(volumeReturnedToFloorM3));
            if (completionYear is null || completionYear < entryYear)
                throw new ArgumentException("A completed stem needs a completion year at or after entry.", nameof(completionYear));
        }
        else
        {
            DeadwoodNumbers.RequirePositiveFinite(remainingVolumeM3, nameof(remainingVolumeM3));
            if (remainingVolumeM3 > originalVolumeM3)
                throw new ArgumentException("Remaining volume cannot exceed original volume.", nameof(remainingVolumeM3));
            if (volumeReturnedToFloorM3 != 0.0)
                throw new ArgumentException("An active stem has not returned volume to the floor.", nameof(volumeReturnedToFloorM3));
            if (completionYear is not null)
                throw new ArgumentException("An active stem cannot carry a completion year.", nameof(completionYear));
            DeadwoodDecayStage derived = DeadwoodDecay.StageForVolumes(originalVolumeM3, remainingVolumeM3);
            if (decayStage != derived)
                throw new ArgumentException(
                    $"Decay stage {decayStage} does not match remaining volume ({derived} expected).", nameof(decayStage));
        }

        bool fallen = posture == DeadwoodPosture.Fallen;
        if (fallen != (fallYear is not null))
            throw new ArgumentException("FallYear must be set exactly when the stem is fallen.", nameof(fallYear));
        if (fallYear is { } fell && fell < entryYear)
            throw new ArgumentException("FallYear cannot be earlier than EntryYear.", nameof(fallYear));
        if (complete && fallen && fallYear > completionYear)
            throw new ArgumentException("FallYear cannot be later than CompletionYear.", nameof(fallYear));
        if (entryKind != DeadwoodEntryKind.NaturalDeath && fallYear != entryYear)
            throw new ArgumentException("Windthrow and retained felling must fall in their entry year.", nameof(fallYear));

        DeadwoodId = deadwoodId;
        TreeId = treeId;
        AreaId = areaId;
        SpeciesId = speciesId;
        XM = xM;
        ZM = zM;
        EntryYear = entryYear;
        EntryKind = entryKind;
        DbhCm = dbhCm;
        HeightM = heightM;
        OriginalVolumeM3 = originalVolumeM3;
        Posture = posture;
        DecayStage = decayStage;
        RemainingVolumeM3 = remainingVolumeM3;
        VolumeReturnedToFloorM3 = volumeReturnedToFloorM3;
        FallYear = fallYear;
        CompletionYear = completionYear;
    }

    public string DeadwoodId { get; }
    public string TreeId { get; }
    public string AreaId { get; }
    public string SpeciesId { get; }
    public double XM { get; }
    public double ZM { get; }
    public int EntryYear { get; }
    public DeadwoodEntryKind EntryKind { get; }
    public double DbhCm { get; }
    public double HeightM { get; }
    public double OriginalVolumeM3 { get; }
    public DeadwoodPosture Posture { get; }
    public DeadwoodDecayStage DecayStage { get; }
    public double RemainingVolumeM3 { get; }
    public double VolumeReturnedToFloorM3 { get; }
    public int? FallYear { get; }
    public int? CompletionYear { get; }

    /// <summary>True once the stem has completely broken down and left the active coarse-deadwood count.</summary>
    public bool IsComplete => DecayStage == DeadwoodDecayStage.CompleteBreakdown;

    /// <summary>Fraction of the original volume lost so far, in [0, 1].</summary>
    public double LossFraction => 1.0 - RemainingVolumeM3 / OriginalVolumeM3;

    /// <summary>The initial posture locked by an entry kind.</summary>
    public static DeadwoodPosture InitialPosture(DeadwoodEntryKind entryKind) => entryKind switch
    {
        DeadwoodEntryKind.NaturalDeath => DeadwoodPosture.Standing,
        DeadwoodEntryKind.Windthrow => DeadwoodPosture.Fallen,
        DeadwoodEntryKind.RetainedFelling => DeadwoodPosture.Fallen,
        _ => throw new ArgumentOutOfRangeException(nameof(entryKind), entryKind, "Unknown deadwood entry kind."),
    };

    /// <summary>A natural (non-mechanical) death, which starts standing as a snag.</summary>
    public static DeadwoodStem NaturalDeath(string deadwoodId, string treeId, string areaId, string speciesId,
        double xM, double zM, int entryYear, double dbhCm, double heightM, double volumeM3) =>
        Create(DeadwoodEntryKind.NaturalDeath, deadwoodId, treeId, areaId, speciesId, xM, zM, entryYear,
            dbhCm, heightM, volumeM3);

    /// <summary>A windthrow victim, which starts fallen.</summary>
    public static DeadwoodStem Windthrow(string deadwoodId, string treeId, string areaId, string speciesId,
        double xM, double zM, int entryYear, double dbhCm, double heightM, double volumeM3) =>
        Create(DeadwoodEntryKind.Windthrow, deadwoodId, treeId, areaId, speciesId, xM, zM, entryYear,
            dbhCm, heightM, volumeM3);

    /// <summary>A felled stem deliberately left on site, which starts fallen.</summary>
    public static DeadwoodStem RetainedFelling(string deadwoodId, string treeId, string areaId, string speciesId,
        double xM, double zM, int entryYear, double dbhCm, double heightM, double volumeM3) =>
        Create(DeadwoodEntryKind.RetainedFelling, deadwoodId, treeId, areaId, speciesId, xM, zM, entryYear,
            dbhCm, heightM, volumeM3);

    /// <summary>
    /// Restores an already-active record with explicit posture and decay state. Used by tests now and by Version 3
    /// persistence in Part 2. Species support is checked by the enabled engine, not here, so a disabled evaluation can
    /// return unknown legacy species unchanged.
    /// </summary>
    public static DeadwoodStem Restore(string deadwoodId, string treeId, string areaId, string speciesId,
        double xM, double zM, int entryYear, DeadwoodEntryKind entryKind, double dbhCm, double heightM,
        double originalVolumeM3, DeadwoodPosture posture, DeadwoodDecayStage decayStage, double remainingVolumeM3,
        int? fallYear) =>
        new(deadwoodId, treeId, areaId, speciesId, xM, zM, entryYear, entryKind, dbhCm, heightM, originalVolumeM3,
            posture, decayStage, remainingVolumeM3, volumeReturnedToFloorM3: 0.0, fallYear, completionYear: null);

    /// <summary>Builds the next year's active record, preserving identity and original stem data.</summary>
    internal DeadwoodStem Advance(DeadwoodPosture posture, DeadwoodDecayStage decayStage, double remainingVolumeM3,
        int? fallYear) =>
        new(DeadwoodId, TreeId, AreaId, SpeciesId, XM, ZM, EntryYear, EntryKind, DbhCm, HeightM, OriginalVolumeM3,
            posture, decayStage, remainingVolumeM3, volumeReturnedToFloorM3: 0.0, fallYear, completionYear: null);

    /// <summary>
    /// Builds the completed record. The remaining volume after this year's decay is returned to the forest floor and the
    /// stem leaves the active count. Completion preserves the posture held at the start of the year: a standing snag
    /// that breaks down in place stays standing with no FallYear, because it never actually fell.
    /// </summary>
    internal DeadwoodStem Complete(int year, double remainingAfterDecayM3)
    {
        DeadwoodNumbers.RequireNonNegativeFinite(remainingAfterDecayM3, nameof(remainingAfterDecayM3));
        if (remainingAfterDecayM3 > RemainingVolumeM3)
            throw new ArgumentOutOfRangeException(nameof(remainingAfterDecayM3), remainingAfterDecayM3,
                "Completion volume cannot exceed the volume at the start of the year.");
        return new DeadwoodStem(DeadwoodId, TreeId, AreaId, SpeciesId, XM, ZM, EntryYear, EntryKind, DbhCm, HeightM,
            OriginalVolumeM3, Posture, DeadwoodDecayStage.CompleteBreakdown, remainingVolumeM3: 0.0,
            volumeReturnedToFloorM3: remainingAfterDecayM3, FallYear, completionYear: year);
    }

    private static DeadwoodStem Create(DeadwoodEntryKind entryKind, string deadwoodId, string treeId, string areaId,
        string speciesId, double xM, double zM, int entryYear, double dbhCm, double heightM, double volumeM3)
    {
        if (!DeadwoodHazard.IsSupportedSpecies(speciesId))
            throw new ArgumentException($"Unknown deadwood species id '{speciesId}'.", nameof(speciesId));

        DeadwoodPosture posture = InitialPosture(entryKind);
        return new DeadwoodStem(deadwoodId, treeId, areaId, speciesId, xM, zM, entryYear, entryKind, dbhCm, heightM,
            volumeM3, posture, DeadwoodDecayStage.Fresh, remainingVolumeM3: volumeM3,
            volumeReturnedToFloorM3: 0.0,
            fallYear: posture == DeadwoodPosture.Fallen ? entryYear : null, completionYear: null);
    }
}

/// <summary>One annual deadwood evaluation request. Caller collections are defensively snapshotted.</summary>
public sealed record DeadwoodYearRequest(
    int Year,
    int Seed,
    DeadwoodModelVersion Model,
    IReadOnlyList<DeadwoodStem> Stems)
{
    private readonly IReadOnlyList<DeadwoodStem> _stems = DeadwoodSnapshot.Of(Stems);

    /// <summary>Convenience constructor defaulting <see cref="Model"/> to <see cref="DeadwoodModelVersion.Disabled"/>.</summary>
    public DeadwoodYearRequest(int year, int seed, IReadOnlyList<DeadwoodStem> stems)
        : this(year, seed, DeadwoodModelVersion.Disabled, stems)
    {
    }

    public IReadOnlyList<DeadwoodStem> Stems
    {
        get => _stems;
        init => _stems = DeadwoodSnapshot.Of(value);
    }
}

/// <summary>One observable deadwood change in a simulation year.</summary>
public sealed record DeadwoodEvent(
    DeadwoodEventKind Kind,
    string DeadwoodId,
    string TreeId,
    DeadwoodDecayStage FromStage,
    DeadwoodDecayStage ToStage,
    DeadwoodPosture ResultingPosture,
    int Year,
    double VolumeM3);

/// <summary>Immutable result of one annual deadwood evaluation.</summary>
public sealed record DeadwoodYearResult(
    DeadwoodModelVersion Model,
    IReadOnlyList<DeadwoodStem> Active,
    IReadOnlyList<DeadwoodStem> Completed,
    IReadOnlyList<DeadwoodEvent> Events,
    int RngDrawCount,
    int StemsEvaluated,
    DeadwoodHabitatReadout Habitat)
{
    private readonly IReadOnlyList<DeadwoodStem> _active = DeadwoodSnapshot.Of(Active);
    private readonly IReadOnlyList<DeadwoodStem> _completed = DeadwoodSnapshot.Of(Completed);
    private readonly IReadOnlyList<DeadwoodEvent> _events = DeadwoodSnapshot.Of(Events);

    public IReadOnlyList<DeadwoodStem> Active
    {
        get => _active;
        init => _active = DeadwoodSnapshot.Of(value);
    }

    public IReadOnlyList<DeadwoodStem> Completed
    {
        get => _completed;
        init => _completed = DeadwoodSnapshot.Of(value);
    }

    public IReadOnlyList<DeadwoodEvent> Events
    {
        get => _events;
        init => _events = DeadwoodSnapshot.Of(value);
    }
}

/// <summary>
/// Plain natural forestry wording. Player-facing text intentionally contains no evidence tags, calibration labels or
/// academic disclaimers.
/// </summary>
public static class DeadwoodText
{
    public const string StandingDeadwood = "Standing deadwood";
    public const string FallenDeadwood = "Fallen deadwood";

    public static string PostureLabel(DeadwoodPosture posture) => posture switch
    {
        DeadwoodPosture.Standing => StandingDeadwood,
        DeadwoodPosture.Fallen => FallenDeadwood,
        _ => throw new ArgumentOutOfRangeException(nameof(posture), posture, "Unknown deadwood posture."),
    };

    public static string StageLabel(DeadwoodDecayStage stage) => stage switch
    {
        DeadwoodDecayStage.Fresh => "Fresh",
        DeadwoodDecayStage.Early => "Early decay",
        DeadwoodDecayStage.Moderate => "Moderate decay",
        DeadwoodDecayStage.Advanced => "Advanced decay",
        DeadwoodDecayStage.VeryAdvanced => "Very advanced decay",
        DeadwoodDecayStage.CompleteBreakdown => "Complete breakdown",
        _ => throw new ArgumentOutOfRangeException(nameof(stage), stage, "Unknown deadwood decay stage."),
    };
}

/// <summary>Shared identifier and numeric guards for the deadwood contracts.</summary>
internal static class DeadwoodIds
{
    public static void RequireText(string? value, string parameterName)
    {
        if (string.IsNullOrWhiteSpace(value))
            throw new ArgumentException("Value must be provided.", parameterName);
    }
}

internal static class DeadwoodNumbers
{
    public static void RequireFinite(double value, string parameterName)
    {
        if (!double.IsFinite(value))
            throw new ArgumentOutOfRangeException(parameterName, value, "Value must be finite.");
    }

    public static void RequirePositiveFinite(double value, string parameterName)
    {
        RequireFinite(value, parameterName);
        if (value <= 0.0)
            throw new ArgumentOutOfRangeException(parameterName, value, "Value must be greater than zero.");
    }

    public static void RequireNonNegativeFinite(double value, string parameterName)
    {
        RequireFinite(value, parameterName);
        if (value < 0.0)
            throw new ArgumentOutOfRangeException(parameterName, value, "Value cannot be negative.");
    }
}

/// <summary>
/// Defensive snapshots for collections crossing the contract boundary. Copies via plain <c>foreach</c> enumeration so a
/// hostile <see cref="ICollection{T}.CopyTo"/> cannot retain or mutate the backing storage.
/// </summary>
internal static class DeadwoodSnapshot
{
    public static IReadOnlyList<T> Of<T>(IEnumerable<T>? source) =>
        source is null ? null! : new DeadwoodSnapshotList<T>(source);

    public static T[] ToArray<T>(IEnumerable<T>? source)
    {
        var items = new List<T>();
        if (source is null)
            return items.ToArray();
        foreach (T item in source)
            items.Add(item);
        return items.ToArray();
    }
}

/// <summary>Immutable read-only list copy implementing only <see cref="IReadOnlyList{T}"/> with sequence equality.</summary>
internal sealed class DeadwoodSnapshotList<T> : IReadOnlyList<T>, IEquatable<DeadwoodSnapshotList<T>>
{
    private readonly T[] _items;

    public DeadwoodSnapshotList(IEnumerable<T> source) => _items = DeadwoodSnapshot.ToArray(source);

    public int Count => _items.Length;

    public T this[int index] => _items[index];

    public IEnumerator<T> GetEnumerator()
    {
        for (int i = 0; i < _items.Length; i++)
            yield return _items[i];
    }

    System.Collections.IEnumerator System.Collections.IEnumerable.GetEnumerator() => GetEnumerator();

    public bool Equals(DeadwoodSnapshotList<T>? other)
    {
        if (other is null) return false;
        if (ReferenceEquals(this, other)) return true;
        if (_items.Length != other._items.Length) return false;
        var comparer = EqualityComparer<T>.Default;
        for (int i = 0; i < _items.Length; i++)
        {
            if (!comparer.Equals(_items[i], other._items[i]))
                return false;
        }
        return true;
    }

    public override bool Equals(object? obj) => Equals(obj as DeadwoodSnapshotList<T>);

    public override int GetHashCode()
    {
        var hash = new HashCode();
        hash.Add(_items.Length);
        var comparer = EqualityComparer<T>.Default;
        foreach (T item in _items)
            hash.Add(item, comparer);
        return hash.ToHashCode();
    }
}
