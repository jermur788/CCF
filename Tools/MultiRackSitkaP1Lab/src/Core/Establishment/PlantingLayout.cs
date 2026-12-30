using SitkaP1.Core.Corridors;

namespace SitkaP1.Core.Establishment;

/// <summary>How many of one species the player asks for.</summary>
public sealed record SpeciesOrder(string SpeciesId, int RequestedStems);

/// <summary>The size of one single-species group: how many planting rows wide and how many stems along the row.</summary>
public sealed record GroupSize(int Rows, int StemsAlongRow);

/// <summary>
/// A planting plan. Rows always run parallel to the racks. Spacing has no default, because no planting density is approved.
/// </summary>
public sealed record PlantingPlan
{
    public int RowSpacingMm { get; init; }
    public int StemSpacingMm { get; init; }

    /// <summary>Distance from the site's outer extent to the first row. Null means half the row spacing.</summary>
    public int? FirstRowOffsetMm { get; init; }

    /// <summary>Null = whole rows of one species. Set = blocks of one species.</summary>
    public GroupSize? Group { get; init; }

    /// <summary>
    /// The repeating species order. In rows it repeats row by row. In groups it repeats from group to group in both directions,
    /// so two species make a chequerboard. Repeat a species to give it a larger share. This order is part of the design.
    /// </summary>
    public IReadOnlyList<string> SpeciesPattern { get; init; } = Array.Empty<string>();

    /// <summary>One order for each species in the pattern. The order of this list does not matter.</summary>
    public IReadOnlyList<SpeciesOrder> Orders { get; init; } = Array.Empty<SpeciesOrder>();
}

/// <summary>What happened to one species' order. Shortfall means the layout had too few places for it.</summary>
public sealed record SpeciesPlantingReport(string SpeciesId, int Requested, int PlacesAvailable, int Placed, SpeciesSiteReport SiteFit)
{
    public int Shortfall => Requested - Placed;
}

/// <summary>The planted state and an honest count of every place on the planting grid.</summary>
public sealed record PlantingResult(
    EstablishmentState State,
    IReadOnlyList<SpeciesPlantingReport> Species,
    int GridPlacesInsideBoundary,
    int PlacesLostToRacks,
    int PlacesLeftEmpty)
{
    public int TotalPlaced => Species.Sum(s => s.Placed);
    public double StemsPerHectareOfWholeSite => TotalPlaced / State.Site.GrossHectares;
}

/// <summary>Plants bare ground at Year 0 in rows or groups. It uses no random draws.</summary>
public static class PlantingLayout
{
    public const int MinSpacingMm = 1000;
    public const int MaxSpacingMm = 10_000;
    public const int MaxGridPlaces = 100_000;

    public static PlantingResult Plant(EstablishmentState state, PlantingPlan plan)
    {
        ArgumentNullException.ThrowIfNull(state);
        ArgumentNullException.ThrowIfNull(plan);
        if (state.Year != 0)
            throw new P1Refusal(EstablishmentRefusals.PlantingNotAtYearZero, "planting happens at Year 0");
        if (state.Stems.Count > 0)
            throw new P1Refusal(EstablishmentRefusals.AlreadyPlanted, "this site is already planted");
        SpeciesOrder[] orders = Validate(plan);

        BareGroundSite site = state.Site;
        string[] speciesIds = orders.Select(o => o.SpeciesId).ToArray();
        int[] pattern = plan.SpeciesPattern.Select(id => Array.IndexOf(speciesIds, id)).ToArray();
        int[] available = new int[orders.Length], placed = new int[orders.Length];
        int inside = 0, inRacks = 0;
        int grass = EstablishmentRules.GrassTargetPermille(site.Soil) * EstablishmentRules.GrassStartShareOfTargetPermille / 1000;
        var stems = new List<EstablishmentStem>();

        foreach ((int row, int place, int x, int z) in GridPlaces(site, plan))
        {
            if (!site.Contains(x, z)) continue;
            inside++;
            if (site.IsInRack(x, z))
            {
                inRacks++;
                continue;
            }
            int step = plan.Group is { } group ? row / group.Rows + place / group.StemsAlongRow : row;
            int species = pattern[step % pattern.Length];
            available[species]++;
            if (placed[species] >= orders[species].RequestedStems) continue;
            placed[species]++;
            stems.Add(new EstablishmentStem
            {
                StemId = FormattableString.Invariant($"S3-P-{stems.Count + 1:D6}"),
                SpeciesId = speciesIds[species],
                Origin = StemOrigin.Planted,
                XMm = x,
                ZMm = z,
                HeightMm = EstablishmentRules.PlantedHeightMm,
                GrassPermille = grass,
            });
        }

        var reports = new SpeciesPlantingReport[orders.Length];
        for (int i = 0; i < orders.Length; i++)
            reports[i] = new SpeciesPlantingReport(speciesIds[i], orders[i].RequestedStems, available[i], placed[i], site.Evaluate(speciesIds[i]));
        return new PlantingResult(new EstablishmentState(site, 0, stems), Array.AsReadOnly(reports), inside, inRacks,
            inside - inRacks - stems.Count);
    }

    /// <summary>Every grid place, row by row and then along the row, rounded to a whole millimetre.</summary>
    private static IEnumerable<(int Row, int Place, int X, int Z)> GridPlaces(BareGroundSite site, PlantingPlan plan)
    {
        (double sin, double cos) = CorridorMath.SinCosDegrees(site.RackBearingDegrees);
        double acrossMin = double.PositiveInfinity, acrossMax = double.NegativeInfinity;
        double alongMin = double.PositiveInfinity, alongMax = double.NegativeInfinity;
        foreach (GroundPointMm v in site.Boundary)
        {
            double across = v.XMm * cos - v.ZMm * sin;
            double along = v.XMm * sin + v.ZMm * cos;
            acrossMin = Math.Min(acrossMin, across);
            acrossMax = Math.Max(acrossMax, across);
            alongMin = Math.Min(alongMin, along);
            alongMax = Math.Max(alongMax, along);
        }

        int firstRow = plan.FirstRowOffsetMm ?? plan.RowSpacingMm / 2;
        int firstPlace = plan.StemSpacingMm / 2;
        // Half a millimetre of slack, so a rounded sine or cosine cannot drop a row that lies exactly on the far edge.
        int rows = CountSteps(acrossMax - acrossMin + 0.5 - firstRow, plan.RowSpacingMm);
        int places = CountSteps(alongMax - alongMin + 0.5 - firstPlace, plan.StemSpacingMm);
        if ((long)rows * places > MaxGridPlaces)
            throw new P1Refusal(EstablishmentRefusals.PlantingTooLarge, $"the planting grid has more than {MaxGridPlaces} places");

        for (int row = 0; row < rows; row++)
        {
            double o = acrossMin + firstRow + (double)row * plan.RowSpacingMm;
            for (int place = 0; place < places; place++)
            {
                double t = alongMin + firstPlace + (double)place * plan.StemSpacingMm;
                yield return (row, place, Round(o * cos + t * sin), Round(-o * sin + t * cos));
            }
        }
    }

    private static int CountSteps(double lengthMm, int spacingMm) => lengthMm < 0.0 ? 0 : (int)Math.Floor(lengthMm / spacingMm) + 1;

    private static int Round(double mm) => (int)Math.Round(mm, MidpointRounding.AwayFromZero);

    /// <summary>Checks the plan and returns the orders in species-id order.</summary>
    private static SpeciesOrder[] Validate(PlantingPlan plan)
    {
        if (plan.RowSpacingMm is < MinSpacingMm or > MaxSpacingMm || plan.StemSpacingMm is < MinSpacingMm or > MaxSpacingMm)
            throw new P1Refusal(EstablishmentRefusals.PlantingLayoutInvalid, "row and stem spacing must each be stated, from 1 m to 10 m");
        if (plan.FirstRowOffsetMm is < 0 or > MaxSpacingMm)
            throw new P1Refusal(EstablishmentRefusals.PlantingLayoutInvalid, "the first row offset must be 0 to 10 m");
        if (plan.Group is { } group && (group.Rows is < 2 or > 1000 || group.StemsAlongRow is < 2 or > 1000))
            throw new P1Refusal(EstablishmentRefusals.PlantingLayoutInvalid, "a group must be at least 2 rows by 2 stems");
        if (plan.SpeciesPattern is null || plan.SpeciesPattern.Count == 0 || plan.Orders is null)
            throw new P1Refusal(EstablishmentRefusals.PlantingLayoutInvalid, "the plan needs a species pattern and orders");
        foreach (string id in plan.SpeciesPattern) SiteCompatibility.RequireSpecies(id);

        SpeciesOrder[] orders = plan.Orders.ToArray();
        foreach (SpeciesOrder order in orders)
        {
            SiteCompatibility.RequireSpecies(order?.SpeciesId);
            if (order!.RequestedStems is < 1 or > MaxGridPlaces)
                throw new P1Refusal(EstablishmentRefusals.PlantingLayoutInvalid, "each order must ask for 1 to 100,000 stems");
        }
        Array.Sort(orders, (a, b) => string.CompareOrdinal(a.SpeciesId, b.SpeciesId));
        for (int i = 1; i < orders.Length; i++)
            if (orders[i].SpeciesId == orders[i - 1].SpeciesId)
                throw new P1Refusal(EstablishmentRefusals.DuplicateSpecies, $"{orders[i].SpeciesId} is ordered twice");
        string[] inPattern = plan.SpeciesPattern.Distinct(StringComparer.Ordinal).OrderBy(id => id, StringComparer.Ordinal).ToArray();
        if (!inPattern.SequenceEqual(orders.Select(o => o.SpeciesId), StringComparer.Ordinal))
            throw new P1Refusal(EstablishmentRefusals.PlantingLayoutInvalid, "the pattern and the orders must name the same species");
        return orders;
    }
}
