namespace SitkaP1.Core.Establishment;

/// <summary>Weed around planted trees. Null means every living planted tree. The order of the ids does not matter.</summary>
public sealed record WeedingRequest(IReadOnlyList<string>? StemIds = null);

/// <summary>
/// Years 4-5 cleaning and respacing of natural woody regrowth between the racks. Planted trees are never cut.
/// </summary>
/// <param name="ClearanceAroundPlantedMm">Cut natural regrowth this close to a living planted tree, or closer.</param>
/// <param name="RegrowthSpacingMm">Also thin the remaining regrowth to this spacing, keeping the taller. Null = leave it.</param>
public sealed record CleaningRequest(int ClearanceAroundPlantedMm, int? RegrowthSpacingMm = null);

/// <summary>
/// Pre-commercial thinning between the racks: young trees are cut to give the better ones room, and nothing is sold.
/// </summary>
public sealed record PreCommercialThinningRequest
{
    /// <summary>
    /// Where two trees stand closer than this, keep the protected one, then the taller, then the planted one, then the lower id.
    /// Null = cut only the named trees.
    /// </summary>
    public int? MinimumSpacingMm { get; init; }

    /// <summary>Species the spacing rule must never cut, for example a slow minority species.</summary>
    public IReadOnlyList<string> ProtectedSpeciesIds { get; init; } = Array.Empty<string>();

    /// <summary>Trees chosen by the forester. They are cut before the spacing rule runs.</summary>
    public IReadOnlyList<string> NamedStemIds { get; init; } = Array.Empty<string>();
}

/// <summary>One year's work. The jobs are separate properties, so the order they are filled in cannot matter.</summary>
public sealed record EstablishmentActions
{
    public static EstablishmentActions None { get; } = new();

    public WeedingRequest? Weeding { get; init; }

    /// <summary>Cut all natural regrowth standing in the racks. Allowed in any year, so racks can always be kept open.</summary>
    public bool ClearRacks { get; init; }
    public CleaningRequest? Cleaning { get; init; }
    public PreCommercialThinningRequest? Thinning { get; init; }
}

public enum RemovalReason
{
    /// <summary>Natural regrowth standing in a rack.</summary>
    RegrowthInRack,
    /// <summary>Natural regrowth within the stated clearance of a living planted tree.</summary>
    RegrowthNearPlantedTree,
    /// <summary>Natural regrowth closer than the stated spacing to regrowth that is kept.</summary>
    RegrowthTooClose,
    /// <summary>The forester named this tree.</summary>
    NamedByForester,
    /// <summary>Too close to a kept tree, and shorter than it.</summary>
    ShorterThanNearbyKeptTree,
    /// <summary>Too close to a kept tree of a protected species. The cut tree is as tall or taller, so height did not decide it.</summary>
    MakesWayForProtectedTree,
    /// <summary>Too close to a kept tree of exactly the same height. The tie goes to a planted tree, then to the lower id.</summary>
    SameHeightAsKeptTree,
}

/// <summary>One stem cut, by which job and why. <see cref="KeptStemId"/> is the nearby tree that benefits, if there is one.</summary>
public sealed record StemRemoval(string StemId, string SpeciesId, StemFate Job, RemovalReason Reason, string? KeptStemId, int? DistanceMm);

/// <summary>
/// Works out which stems each job would cut. Nothing here changes the state, so a screen can use it as a preview.
/// Every list is in stem-id order.
/// </summary>
public static class EstablishmentOperations
{
    public const int MinOperationSpacingMm = 500;
    public const int MaxOperationSpacingMm = 10_000;

    public static IReadOnlyList<StemRemoval> SelectRackClearance(EstablishmentState state) =>
        Array.AsReadOnly(state.RackRegrowth
            .Select(s => new StemRemoval(s.StemId, s.SpeciesId, StemFate.RemovedRackClearance, RemovalReason.RegrowthInRack, null, null))
            .ToArray());

    public static IReadOnlyList<StemRemoval> SelectCleaning(EstablishmentState state, CleaningRequest request)
    {
        ArgumentNullException.ThrowIfNull(state);
        ArgumentNullException.ThrowIfNull(request);
        int year = state.Year + 1;
        if (year is < EstablishmentRules.CleaningFirstYear or > EstablishmentRules.CleaningLastYear)
            throw new P1Refusal(EstablishmentRefusals.OutsideCleaningWindow, $"cleaning is a Year 4 or Year 5 job; this is Year {year}");
        RequireSpacing(request.ClearanceAroundPlantedMm);
        if (request.RegrowthSpacingMm is int asked) RequireSpacing(asked);

        var planted = new StemNeighbours(request.ClearanceAroundPlantedMm);
        foreach (EstablishmentStem stem in state.LivingStems)
            if (stem.Origin == StemOrigin.Planted) planted.Add(stem);

        var removals = new List<StemRemoval>();
        var remaining = new List<EstablishmentStem>();
        foreach (EstablishmentStem stem in state.LivingStems)
        {
            if (stem.Origin != StemOrigin.NaturalRegrowth || stem.InRack) continue;
            EstablishmentStem? near = planted.Nearest(stem.XMm, stem.ZMm, request.ClearanceAroundPlantedMm, includeLimit: true);
            if (near is null) remaining.Add(stem);
            else removals.Add(Removal(stem, StemFate.RemovedCleaning, RemovalReason.RegrowthNearPlantedTree, near));
        }
        if (request.RegrowthSpacingMm is int spacing)
            Respace(remaining, spacing, _ => false, (cut, kept) => Removal(cut, StemFate.RemovedCleaning, RemovalReason.RegrowthTooClose, kept), removals);
        return InIdOrder(removals);
    }

    public static IReadOnlyList<StemRemoval> SelectThinning(EstablishmentState state, PreCommercialThinningRequest request)
    {
        ArgumentNullException.ThrowIfNull(state);
        ArgumentNullException.ThrowIfNull(request);
        int year = state.Year + 1;
        if (year is < EstablishmentRules.ThinningFirstYear or > EstablishmentRules.ThinningLastYear)
            throw new P1Refusal(EstablishmentRefusals.OutsideThinningWindow,
                $"pre-commercial thinning is allowed in Years {EstablishmentRules.ThinningFirstYear} to {EstablishmentRules.ThinningLastYear}; this is Year {year}");
        if (request.MinimumSpacingMm is int asked) RequireSpacing(asked);
        string[] protectedSpecies = (request.ProtectedSpeciesIds ?? Array.Empty<string>()).ToArray();
        foreach (string id in protectedSpecies) SiteCompatibility.RequireSpecies(id);
        IReadOnlyList<EstablishmentStem> named = FindLiving(state, request.NamedStemIds ?? Array.Empty<string>());
        if (request.MinimumSpacingMm is null && named.Count == 0)
            throw new P1Refusal(EstablishmentRefusals.OperationInvalid, "thinning needs a spacing, named trees, or both");

        var removals = new List<StemRemoval>();
        var namedIds = new HashSet<string>(StringComparer.Ordinal);
        foreach (EstablishmentStem stem in named)
        {
            if (stem.InRack)
                throw new P1Refusal(EstablishmentRefusals.StemInRack, $"{stem.StemId} stands in a rack; use rack clearance");
            namedIds.Add(stem.StemId);
            removals.Add(new StemRemoval(stem.StemId, stem.SpeciesId, StemFate.RemovedThinning, RemovalReason.NamedByForester, null, null));
        }
        if (request.MinimumSpacingMm is int spacing)
        {
            var candidates = state.LivingStems.Where(s => !s.InRack && !namedIds.Contains(s.StemId)).ToList();
            bool IsProtected(EstablishmentStem s) => protectedSpecies.Contains(s.SpeciesId, StringComparer.Ordinal);
            Respace(candidates, spacing, IsProtected,
                (cut, kept) => Removal(cut, StemFate.RemovedThinning, ThinningReason(cut, kept, IsProtected(kept)), kept), removals);
        }
        return InIdOrder(removals);
    }

    /// <summary>Looks up named stems. Each must exist, be living and be named only once.</summary>
    internal static IReadOnlyList<EstablishmentStem> FindLiving(EstablishmentState state, IReadOnlyList<string> stemIds)
    {
        if (stemIds.Count == 0) return Array.Empty<EstablishmentStem>();
        var byId = state.Stems.ToDictionary(s => s.StemId, StringComparer.Ordinal);
        var seen = new HashSet<string>(StringComparer.Ordinal);
        var found = new List<EstablishmentStem>();
        // Sorted first, so the same bad list always gives the same refusal.
        foreach (string id in stemIds.OrderBy(id => id, StringComparer.Ordinal))
        {
            if (id is null || !byId.TryGetValue(id, out EstablishmentStem? stem))
                throw new P1Refusal(EstablishmentRefusals.UnknownStem, $"there is no stem '{id}'");
            if (!seen.Add(id))
                throw new P1Refusal(EstablishmentRefusals.DuplicateStem, $"{id} is named twice");
            if (!stem.IsLiving)
                throw new P1Refusal(EstablishmentRefusals.StemNotLiving, $"{id} is already dead or removed ({stem.Fate})");
            found.Add(stem);
        }
        return found;
    }

    /// <summary>
    /// Walks the stems from best to worst. A stem is kept unless a stem already kept stands closer than the spacing.
    /// Best means protected first, then taller, then planted, then lower id.
    /// </summary>
    private static void Respace(List<EstablishmentStem> stems, int spacingMm, Func<EstablishmentStem, bool> isProtected,
        Func<EstablishmentStem, EstablishmentStem, StemRemoval> removal, List<StemRemoval> removals)
    {
        var kept = new StemNeighbours(spacingMm);
        IEnumerable<EstablishmentStem> bestFirst = stems
            .OrderBy(s => isProtected(s) ? 0 : 1)
            .ThenByDescending(s => s.HeightMm)
            .ThenBy(s => s.Origin == StemOrigin.Planted ? 0 : 1)
            .ThenBy(s => s.StemId, StringComparer.Ordinal);
        foreach (EstablishmentStem stem in bestFirst)
        {
            EstablishmentStem? near = isProtected(stem) ? null : kept.Nearest(stem.XMm, stem.ZMm, spacingMm, includeLimit: false);
            if (near is null) kept.Add(stem);
            else removals.Add(removal(stem, near));
        }
    }

    /// <summary>What decided between two trees that stand too close. An unprotected kept tree is never the shorter one.</summary>
    private static RemovalReason ThinningReason(EstablishmentStem cut, EstablishmentStem kept, bool keptIsProtected) =>
        cut.HeightMm < kept.HeightMm ? RemovalReason.ShorterThanNearbyKeptTree
        : keptIsProtected ? RemovalReason.MakesWayForProtectedTree
        : RemovalReason.SameHeightAsKeptTree;

    private static StemRemoval Removal(EstablishmentStem stem, StemFate job, RemovalReason reason, EstablishmentStem kept) =>
        new(stem.StemId, stem.SpeciesId, job, reason, kept.StemId,
            (int)Math.Sqrt((double)StemNeighbours.DistanceSquared(kept, stem.XMm, stem.ZMm)));

    private static void RequireSpacing(int mm)
    {
        if (mm is < MinOperationSpacingMm or > MaxOperationSpacingMm)
            throw new P1Refusal(EstablishmentRefusals.OperationInvalid, "a clearance or spacing must be 0.5 m to 10 m");
    }

    private static IReadOnlyList<StemRemoval> InIdOrder(List<StemRemoval> removals)
    {
        removals.Sort((a, b) => string.CompareOrdinal(a.StemId, b.StemId));
        return removals.AsReadOnly();
    }
}
