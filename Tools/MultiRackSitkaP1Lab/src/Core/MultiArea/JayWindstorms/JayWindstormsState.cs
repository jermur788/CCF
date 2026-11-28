using SitkaP1.Core.NaturalProcesses;

namespace SitkaP1.Core;

internal sealed record JayWindstormsOptions(
    bool JayAcornDispersal = false,
    bool NearbyOakWoodland = false,
    OuterEdge NearbyOakWoodlandEdge = OuterEdge.West,
    StormModelVersion StormModel = StormModelVersion.StormFree)
{
    internal static readonly JayWindstormsOptions Off = new();

    internal JayWindstormsOptions RequireValid()
    {
        if (!Enum.IsDefined(StormModel))
            throw new P1Refusal(nameof(NaturalProcessRefusalCode.UnknownStormModel), NaturalProcessText.RefusalUnknownStormModel);
        if (!Enum.IsDefined(NearbyOakWoodlandEdge))
            throw new P1Refusal("InvalidNearbyOakWoodlandEdge", "Choose North, South, East or West for Nearby Oak Woodland.");
        if (NearbyOakWoodland && !JayAcornDispersal)
            throw new P1Refusal(nameof(NaturalProcessRefusalCode.NearbyOakWoodlandRequiresJayDispersal),
                "Nearby Oak Woodland requires Jay Acorn Dispersal.");
        return NearbyOakWoodland ? this : this with { NearbyOakWoodlandEdge = OuterEdge.West };
    }

    internal WoodlandFootprint Footprint(ForestMakerRecipe recipe) => new(new LocalPoint[]
    {
        new(0, 0), new(recipe.WidthM, 0), new(recipe.WidthM, recipe.LengthM), new(0, recipe.LengthM),
    });
}

internal sealed record ResolvedWindstorm(int Year, int SeverityLevel, float DirectionDegrees);
internal sealed record JayMastYear(int Year, int OnMapDiverted, int OnMapDelivered, int NearbyDelivered, int NearbyExported)
{
    internal int OnMapExported => OnMapDiverted - OnMapDelivered;
}

internal sealed record WindthrowSalvageOrder(string DeadwoodId, SalvageChoice Choice);
internal readonly record struct WindOpeningCell(int Column, int Row);

internal sealed record MultiAreaJayWindstormsState(JayWindstormsOptions Options)
{
    internal int? LastResolvedStormYear { get; init; }
    internal IReadOnlyList<ResolvedWindstorm> Storms { get; init; } = Array.Empty<ResolvedWindstorm>();
    internal IReadOnlyList<JayMastYear> JayMastYears { get; init; } = Array.Empty<JayMastYear>();
    internal IReadOnlyDictionary<WindOpeningCell, float> RecentOpenings { get; init; } = new Dictionary<WindOpeningCell, float>();
    internal IReadOnlySet<string> ExtractedDeadwoodIds { get; init; } = new HashSet<string>(StringComparer.Ordinal);
    internal IReadOnlyList<WindthrowSalvageOrder> PendingSalvage { get; init; } = Array.Empty<WindthrowSalvageOrder>();
}
