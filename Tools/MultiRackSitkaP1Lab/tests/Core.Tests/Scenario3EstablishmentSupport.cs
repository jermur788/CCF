using SitkaP1.Core.Establishment;
using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Tests;

/// <summary>Shared sites and plans for the Scenario 3 establishment tests.</summary>
internal static class Scenario3EstablishmentSupport
{
    internal const string Sitka = SpeciesMoistureTable.SitkaSpruce;
    internal const string OakId = SpeciesMoistureTable.SessileOak;
    internal const string BeechId = SpeciesMoistureTable.EuropeanBeech;
    internal const string Pine = SpeciesMoistureTable.ScotsPine;
    internal const string Birch = SpeciesMoistureTable.DownyBirch;
    internal const string Alder = SpeciesMoistureTable.CommonAlder;

    /// <summary>A 60 m x 40 m field. Racks run north-south with centrelines at X = -21 m, -3 m and 15 m.</summary>
    internal static readonly GroundPointMm[] Field =
        { new(-30_000, -20_000), new(30_000, -20_000), new(30_000, 20_000), new(-30_000, 20_000) };

    internal static readonly int[] FieldRackCentresX = { -21_000, -3_000, 15_000 };

    internal static BareGroundSiteRequest FieldRequest(int regrowthChance = 0) => new()
    {
        Boundary = Field,
        Soil = SiteSoilClass.MoistMineral,
        Moisture = SiteMoistureClass.FreshMoistMineral,
        Exposure = SiteExposureClass.Sheltered,
        RackBearingDegrees = 0,
        RackSpacingMm = 18_000,
        RegrowthChancePermille = regrowthChance,
        RegrowthSpeciesIds = regrowthChance > 0 ? new[] { Birch, Alder } : Array.Empty<string>(),
    };

    internal static EstablishmentState Bare(int regrowthChance = 0) =>
        EstablishmentState.Begin(BareGroundSite.Create(FieldRequest(regrowthChance)));

    /// <summary>Rows in the order Sitka, Sitka, oak on a 2 m x 2 m grid, asking for more than fits.</summary>
    internal static PlantingPlan Rows(params string[] pattern) => new()
    {
        RowSpacingMm = 2000,
        StemSpacingMm = 2000,
        SpeciesPattern = pattern,
        Orders = pattern.Distinct().Select(id => new SpeciesOrder(id, 5000)).ToArray(),
    };

    internal static EstablishmentState Planted(int regrowthChance = 0, params string[] pattern) =>
        PlantingLayout.Plant(Bare(regrowthChance), Rows(pattern.Length == 0 ? new[] { Sitka, Sitka, OakId } : pattern)).State;

    internal static readonly EstablishmentActions WeedAll = new() { Weeding = new WeedingRequest() };

    internal static EstablishmentState Run(EstablishmentState state, int toYear, int seed, Func<int, EstablishmentActions>? work = null)
    {
        while (state.Year < toYear)
            state = EstablishmentYear.Advance(state, work?.Invoke(state.Year + 1) ?? EstablishmentActions.None, seed).State;
        return state;
    }

    /// <summary>The test's own rack check for the field, written without the engine's helper.</summary>
    internal static bool InFieldRack(EstablishmentStem s) => FieldRackCentresX.Any(c => Math.Abs(s.XMm - c) <= 2000);

    internal static double Distance(EstablishmentStem a, EstablishmentStem b) =>
        Math.Sqrt(Math.Pow((double)a.XMm - b.XMm, 2) + Math.Pow((double)a.ZMm - b.ZMm, 2));

    internal static string Print(EstablishmentState state) => EstablishmentFingerprint.Compute(state);
}
