namespace SitkaP1.Core.Establishment;

public enum StemOrigin
{
    Planted,
    NaturalRegrowth,
}

/// <summary>A stem is Living until exactly one of the other things happens to it. After that its record never changes.</summary>
public enum StemFate
{
    Living,
    DiedFromSite,
    DiedFromWeeds,
    RemovedRackClearance,
    RemovedCleaning,
    RemovedThinning,
}

/// <summary>One young tree. Ended stems stay in the state, so an id is never reused and nothing is removed twice.</summary>
public sealed record EstablishmentStem
{
    internal EstablishmentStem() { }

    public string StemId { get; internal init; } = "";
    public string SpeciesId { get; internal init; } = "";
    public StemOrigin Origin { get; internal init; }
    public int XMm { get; internal init; }
    public int ZMm { get; internal init; }

    /// <summary>True only for natural regrowth that seeded into a rack. A planted stem is never in a rack.</summary>
    public bool InRack { get; internal init; }

    /// <summary>The year it was planted (0) or arrived.</summary>
    public int StartYear { get; internal init; }
    public int HeightMm { get; internal init; }

    /// <summary>Grass pressure around a planted stem, 0-1000. Always 0 for natural regrowth, where weeds are not modelled.</summary>
    public int GrassPermille { get; internal init; }
    public int BramblePermille { get; internal init; }

    public StemFate Fate { get; internal init; }
    public int? EndYear { get; internal init; }

    public bool IsLiving => Fate == StemFate.Living;
}

/// <summary>
/// The whole establishment state. It cannot be changed: planting and each yearly step return a new state.
/// <see cref="Year"/> is the number of growing seasons completed; 0 is bare or newly planted ground.
/// </summary>
public sealed class EstablishmentState
{
    internal EstablishmentState(BareGroundSite site, int year, IEnumerable<EstablishmentStem> stems)
    {
        Site = site;
        Year = year;
        EstablishmentStem[] ordered = stems.ToArray();
        Array.Sort(ordered, (a, b) => string.CompareOrdinal(a.StemId, b.StemId));
        Stems = Array.AsReadOnly(ordered);
    }

    public BareGroundSite Site { get; }
    public int Year { get; }

    /// <summary>Every stem that ever stood here, in id order, including the dead and removed.</summary>
    public IReadOnlyList<EstablishmentStem> Stems { get; }

    public IEnumerable<EstablishmentStem> LivingStems => Stems.Where(s => s.IsLiving);

    /// <summary>Natural regrowth standing in the racks. Racks stay unplanted, but they need clearing now and then.</summary>
    public IEnumerable<EstablishmentStem> RackRegrowth => Stems.Where(s => s.IsLiving && s.InRack);

    /// <summary>Year 0: racks marked out, no trees.</summary>
    public static EstablishmentState Begin(BareGroundSite site)
    {
        ArgumentNullException.ThrowIfNull(site);
        return new EstablishmentState(site, 0, Array.Empty<EstablishmentStem>());
    }
}
