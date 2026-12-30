using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Establishment;

/// <summary>One rule number with its unit, evidence label and where it came from.</summary>
public sealed record EstablishmentRuleValue(string Name, int Value, string Unit, EvidenceTag Evidence, string Source);

/// <summary>
/// Every number the establishment rules use. Shares and chances are whole parts per thousand ("permille", 1000 = all) and
/// lengths are whole millimetres, so results never depend on floating-point rounding or culture.
/// Almost everything here is Calibration: a gameplay value that still needs owner or research approval.
/// </summary>
public static class EstablishmentRules
{
    // ---- Windows. A window year is the year being simulated: the first growing season after planting is Year 1.
    public const int CleaningFirstYear = 4;
    public const int CleaningLastYear = 5;
    public const int ThinningFirstYear = 8;
    public const int ThinningLastYear = 12;
    public const int FirstCommercialThinningEarliestYear = 15;

    /// <summary>The last year this module simulates. Later years belong to the established-stand model.</summary>
    public const int LastEstablishmentYear = FirstCommercialThinningEarliestYear - 1;

    // ---- Racks and planting.
    public const int RackWidthMm = 4000;
    public const int PlantedHeightMm = 400;

    // ---- Weed pressure on a planted tree. Grass and bramble are separate; the stronger one counts.
    // Grass is quick but low, so a tree soon outgrows it. Bramble is slower but climbs higher, so it takes over on neglected trees.
    public const int GrassStartShareOfTargetPermille = 500;
    public const int GrassGainPermille = 600;
    public const int BrambleGainPermille = 300;
    public const int WeedingLeavesPermille = 100;
    public const int WeedLossStrengthPermille = 350;
    public const int WeedGrowthPenaltyPermille = 400;
    public const int WeedFullEffectHeightMm = 300;
    public const int GrassEscapeHeightMm = 1000;
    public const int BrambleEscapeHeightMm = 1500;

    // ---- Yearly loss of planted trees from the site itself.
    public const int SiteLossYears = 3;
    public const int SiteBackgroundLossPermille = 20;
    public const int SiteLossStrengthPermille = 400;

    // ---- Height growth and crowding.
    public const int GrowthVariationPermille = 100;
    public const int CrowdingPenaltyPermille = 100;
    public const int CrowdingFloorPermille = 400;
    public const int CrowdingReachPerHeightPermille = 500;
    public const int CrowdingReachMinMm = 1000;
    public const int CrowdingReachMaxMm = 3000;

    // ---- Natural woody regrowth.
    public const int RegrowthCellMm = 5000;
    public const int RegrowthClearSpaceMm = 1000;
    public const int RegrowthArrivalHeightMm = 300;

    private static readonly EvidenceTag Cal = EvidenceTag.Of(EvidenceClass.Calibration);
    private const string NeedsApproval = "Gameplay value; needs owner or research approval";
    private const string Trial = "Docs/Research/UnderstoreyRecruitment/Model2Trial.md (candidate for bramble/bracken, itself calibration)";

    /// <summary>All the rule numbers above, for documentation, review and a later calibration screen.</summary>
    public static IReadOnlyList<EstablishmentRuleValue> Values { get; } = Array.AsReadOnly(new EstablishmentRuleValue[]
    {
        new(nameof(CleaningFirstYear), CleaningFirstYear, "year", Cal, "Owner task: cleaning in Years 4-5"),
        new(nameof(CleaningLastYear), CleaningLastYear, "year", Cal, "Owner task: cleaning in Years 4-5"),
        new(nameof(ThinningFirstYear), ThinningFirstYear, "year", Cal, NeedsApproval),
        new(nameof(ThinningLastYear), ThinningLastYear, "year", Cal, NeedsApproval),
        new(nameof(FirstCommercialThinningEarliestYear), FirstCommercialThinningEarliestYear, "year",
            EvidenceTag.Of(EvidenceClass.Transfer, EvidenceClass.Calibration),
            "Growth composite section 4: Irish Sitka first thinning about 15-17 years on the best sites, 25-29 on the poorest. "
            + "The source calls it an anchor, not a game trigger; using it for all six species is a simplification"),
        new(nameof(LastEstablishmentYear), LastEstablishmentYear, "year", Cal, "The year before the earliest first commercial thinning"),
        new(nameof(RackWidthMm), RackWidthMm, "mm", Cal, "Owner task: 4 m racks; same default as Year0RackLayoutGenerator"),
        new(nameof(PlantedHeightMm), PlantedHeightMm, "mm", Cal, NeedsApproval),
        new(nameof(GrassStartShareOfTargetPermille), GrassStartShareOfTargetPermille, "permille", Cal, NeedsApproval),
        new(nameof(GrassGainPermille), GrassGainPermille, "permille per year", Cal, NeedsApproval),
        new(nameof(BrambleGainPermille), BrambleGainPermille, "permille per year", Cal, Trial),
        new(nameof(WeedingLeavesPermille), WeedingLeavesPermille, "permille", Cal, NeedsApproval),
        new(nameof(WeedLossStrengthPermille), WeedLossStrengthPermille, "permille per year", Cal, Trial),
        new(nameof(WeedGrowthPenaltyPermille), WeedGrowthPenaltyPermille, "permille", Cal, NeedsApproval),
        new(nameof(WeedFullEffectHeightMm), WeedFullEffectHeightMm, "mm", Cal, Trial),
        new(nameof(GrassEscapeHeightMm), GrassEscapeHeightMm, "mm", Cal, NeedsApproval),
        new(nameof(BrambleEscapeHeightMm), BrambleEscapeHeightMm, "mm", Cal, Trial),
        new(nameof(SiteLossYears), SiteLossYears, "years", Cal, NeedsApproval),
        new(nameof(SiteBackgroundLossPermille), SiteBackgroundLossPermille, "permille per year", Cal, NeedsApproval),
        new(nameof(SiteLossStrengthPermille), SiteLossStrengthPermille, "permille per year", Cal, NeedsApproval),
        new(nameof(GrowthVariationPermille), GrowthVariationPermille, "permille", Cal, NeedsApproval),
        new(nameof(CrowdingPenaltyPermille), CrowdingPenaltyPermille, "permille per taller neighbour", Cal, NeedsApproval),
        new(nameof(CrowdingFloorPermille), CrowdingFloorPermille, "permille", Cal, NeedsApproval),
        new(nameof(CrowdingReachPerHeightPermille), CrowdingReachPerHeightPermille, "permille of height", Cal, NeedsApproval),
        new(nameof(CrowdingReachMinMm), CrowdingReachMinMm, "mm", Cal, NeedsApproval),
        new(nameof(CrowdingReachMaxMm), CrowdingReachMaxMm, "mm", Cal, NeedsApproval),
        new(nameof(RegrowthCellMm), RegrowthCellMm, "mm", Cal, "Technical grid size; it sets how many arrival chances a site has"),
        new(nameof(RegrowthClearSpaceMm), RegrowthClearSpaceMm, "mm", Cal, NeedsApproval),
        new(nameof(RegrowthArrivalHeightMm), RegrowthArrivalHeightMm, "mm", Cal, NeedsApproval),
    });

    /// <summary>Best-case yearly height growth, before site, weeds and crowding. Calibration for all six species.</summary>
    public static int PotentialHeightGrowthMmPerYear(string speciesId) => speciesId switch
    {
        SpeciesMoistureTable.SitkaSpruce => 500,
        SpeciesMoistureTable.SessileOak => 300,
        SpeciesMoistureTable.EuropeanBeech => 300,
        SpeciesMoistureTable.ScotsPine => 400,
        SpeciesMoistureTable.DownyBirch => 500,
        SpeciesMoistureTable.CommonAlder => 600,
        _ => throw new P1Refusal(EstablishmentRefusals.UnknownSpecies, $"unknown species '{speciesId}'"),
    };

    /// <summary>The grass cover a soil moves towards when nobody weeds. Calibration: richer ground grows more weeds.</summary>
    public static int GrassTargetPermille(SiteSoilClass soil) => soil switch
    {
        SiteSoilClass.FreelyDrainingMineral => 800,
        SiteSoilClass.MoistMineral => 900,
        SiteSoilClass.WetMineralGley => 800,
        SiteSoilClass.Podzol => 500,
        SiteSoilClass.PeatyGley => 600,
        SiteSoilClass.DeepPeat => 400,
        _ => throw new P1Refusal(EstablishmentRefusals.SiteClassInvalid, "unknown soil class"),
    };

    /// <summary>The bramble cover a soil moves towards when nobody weeds. Calibration: none on deep peat, which stays grass only.</summary>
    public static int BrambleTargetPermille(SiteSoilClass soil) => soil switch
    {
        SiteSoilClass.FreelyDrainingMineral => 800,
        SiteSoilClass.MoistMineral => 800,
        SiteSoilClass.WetMineralGley => 500,
        SiteSoilClass.Podzol => 300,
        SiteSoilClass.PeatyGley => 200,
        SiteSoilClass.DeepPeat => 0,
        _ => throw new P1Refusal(EstablishmentRefusals.SiteClassInvalid, "unknown soil class"),
    };
}
