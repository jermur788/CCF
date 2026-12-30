using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Establishment;

/// <summary>Soil classes from the project's Sitka site matrix (growth composite, section 6).</summary>
public enum SiteSoilClass
{
    FreelyDrainingMineral,
    MoistMineral,
    WetMineralGley,
    Podzol,
    PeatyGley,
    DeepPeat,
}

/// <summary>How exposed the ground is to wind. The class names are descriptive; no wind-speed limits are claimed.</summary>
public enum SiteExposureClass
{
    Sheltered,
    ModeratelyExposed,
    Exposed,
    SeverelyExposed,
}

public enum SiteFactor
{
    Soil,
    Moisture,
    Exposure,
}

/// <summary>Plain advice read straight from the worst tier and the habitat caution. It is not a score.</summary>
public enum PlantingAdvice
{
    /// <summary>Every factor is good.</summary>
    Suitable,
    /// <summary>The worst factor is moderate.</summary>
    SuitableWithCare,
    /// <summary>The worst factor is limited.</summary>
    Marginal,
    /// <summary>A factor is very poor, or the ground may be peatland habitat that should not be planted.</summary>
    NotRecommended,
}

/// <summary>One factor's result. Establishment and growth stay separate and are never multiplied together.</summary>
public sealed record SiteFactorResult(
    SiteFactor Factor,
    SuitabilityTier EstablishmentTier,
    SuitabilityTier GrowthTier,
    string Reason,
    EvidenceTag Evidence);

/// <summary>
/// How one species fits one site. Soil, moisture and exposure are reported side by side. There is no combined number and
/// no biodiversity score. A limiting list is empty when every factor is good, and lists every factor that ties for worst.
/// </summary>
public sealed record SpeciesSiteReport(
    string SpeciesId,
    SiteFactorResult Soil,
    SiteFactorResult Moisture,
    SiteFactorResult Exposure,
    IReadOnlyList<SiteFactor> LimitingEstablishment,
    IReadOnlyList<SiteFactor> LimitingGrowth,
    bool HabitatCaution,
    PlantingAdvice Advice,
    string AdviceReason)
{
    /// <summary>The worst of the three establishment tiers. The yearly rules use only this one ("weakest link").</summary>
    public SuitabilityTier WorstEstablishmentTier =>
        SiteCompatibility.Worst(Soil.EstablishmentTier, Moisture.EstablishmentTier, Exposure.EstablishmentTier);

    /// <summary>The worst of the three growth tiers.</summary>
    public SuitabilityTier WorstGrowthTier =>
        SiteCompatibility.Worst(Soil.GrowthTier, Moisture.GrowthTier, Exposure.GrowthTier);
}

/// <summary>
/// Species fit for soil, moisture and exposure. Moisture comes unchanged from <see cref="SpeciesMoistureTable"/>.
/// Soil and exposure tiers are new and are Calibration, except that the Sitka soil row is read (as an inference) from the
/// qualitative site matrix in the growth composite, section 6.
/// </summary>
public static class SiteCompatibility
{
    private const SuitabilityTier G = SuitabilityTier.Good;
    private const SuitabilityTier M = SuitabilityTier.Moderate;
    private const SuitabilityTier L = SuitabilityTier.Limited;
    private const SuitabilityTier X = SuitabilityTier.VeryPoor;

    public static EvidenceTag SitkaSoilEvidence { get; } = EvidenceTag.Of(EvidenceClass.Inference, EvidenceClass.Calibration);
    public static EvidenceTag OtherTierEvidence { get; } = EvidenceTag.Of(EvidenceClass.Calibration);

    /// <summary>(establishment, growth) in <see cref="SiteSoilClass"/> order.</summary>
    private static (SuitabilityTier Est, SuitabilityTier Grow)[] SoilRow(string speciesId) => speciesId switch
    {
        SpeciesMoistureTable.SitkaSpruce => new[] { (G, G), (G, G), (G, G), (G, M), (M, M), (L, L) },
        SpeciesMoistureTable.SessileOak => new[] { (G, G), (G, G), (M, M), (M, L), (L, L), (X, X) },
        SpeciesMoistureTable.EuropeanBeech => new[] { (G, G), (G, G), (L, L), (M, M), (X, X), (X, X) },
        SpeciesMoistureTable.ScotsPine => new[] { (G, G), (G, G), (M, L), (G, G), (M, L), (L, L) },
        SpeciesMoistureTable.DownyBirch => new[] { (G, G), (G, G), (G, M), (G, M), (M, M), (M, L) },
        SpeciesMoistureTable.CommonAlder => new[] { (M, M), (G, G), (G, G), (L, L), (M, L), (L, X) },
        _ => throw new P1Refusal(EstablishmentRefusals.UnknownSpecies, $"unknown species '{speciesId}'"),
    };

    /// <summary>(establishment, growth) in <see cref="SiteExposureClass"/> order.</summary>
    private static (SuitabilityTier Est, SuitabilityTier Grow)[] ExposureRow(string speciesId) => speciesId switch
    {
        SpeciesMoistureTable.SitkaSpruce => new[] { (G, G), (G, G), (G, M), (M, L) },
        SpeciesMoistureTable.SessileOak => new[] { (G, G), (G, M), (M, L), (L, X) },
        SpeciesMoistureTable.EuropeanBeech => new[] { (G, G), (G, M), (M, L), (L, X) },
        SpeciesMoistureTable.ScotsPine => new[] { (G, G), (G, G), (M, M), (L, L) },
        SpeciesMoistureTable.DownyBirch => new[] { (G, G), (G, G), (M, M), (M, L) },
        SpeciesMoistureTable.CommonAlder => new[] { (G, G), (G, G), (M, M), (L, L) },
        _ => throw new P1Refusal(EstablishmentRefusals.UnknownSpecies, $"unknown species '{speciesId}'"),
    };

    public static SpeciesSiteReport Evaluate(string speciesId, SiteSoilClass soil, SiteMoistureClass moisture, SiteExposureClass exposure)
    {
        RequireSpecies(speciesId);
        RequireSiteClasses(soil, moisture, exposure);

        var (soilEst, soilGrow) = SoilRow(speciesId)[(int)soil];
        var (expEst, expGrow) = ExposureRow(speciesId)[(int)exposure];
        MoistureCell cell = SpeciesMoistureTable.Cell(speciesId, moisture);
        string name = SpeciesName(speciesId);

        var soilResult = new SiteFactorResult(SiteFactor.Soil, soilEst, soilGrow,
            Reason(name, "the soil is " + SoilWords(soil), soilEst, soilGrow),
            speciesId == SpeciesMoistureTable.SitkaSpruce ? SitkaSoilEvidence : OtherTierEvidence);
        var moistureResult = new SiteFactorResult(SiteFactor.Moisture, cell.EstablishmentTier, cell.GrowthTier,
            Reason(name, "the ground is " + MoistureWords(moisture), cell.EstablishmentTier, cell.GrowthTier), cell.Evidence);
        var exposureResult = new SiteFactorResult(SiteFactor.Exposure, expEst, expGrow,
            Reason(name, "the site is " + ExposureWords(exposure), expEst, expGrow), OtherTierEvidence);

        var factors = new[] { soilResult, moistureResult, exposureResult };
        SuitabilityTier worstEst = Worst(soilEst, cell.EstablishmentTier, expEst);
        SuitabilityTier worstGrow = Worst(soilGrow, cell.GrowthTier, expGrow);
        IReadOnlyList<SiteFactor> limitEst = Limiting(factors, f => f.EstablishmentTier, worstEst);
        IReadOnlyList<SiteFactor> limitGrow = Limiting(factors, f => f.GrowthTier, worstGrow);

        // Deep peat and stagnant bog may be protected peatland, whatever a tree could survive there.
        bool caution = soil == SiteSoilClass.DeepPeat || SpeciesMoistureTable.HabitatProtectionCaution(moisture);
        SuitabilityTier worst = worstEst > worstGrow ? worstEst : worstGrow;
        PlantingAdvice advice = caution || worst == X ? PlantingAdvice.NotRecommended
            : worst == L ? PlantingAdvice.Marginal
            : worst == M ? PlantingAdvice.SuitableWithCare
            : PlantingAdvice.Suitable;
        return new SpeciesSiteReport(speciesId, soilResult, moistureResult, exposureResult, limitEst, limitGrow, caution, advice,
            AdviceText(name, advice, caution, worst, limitEst, limitGrow, worstEst, worstGrow));
    }

    /// <summary>The worst tier. Tiers are declared from good to very poor, so the largest value is the worst.</summary>
    internal static SuitabilityTier Worst(SuitabilityTier a, SuitabilityTier b, SuitabilityTier c)
    {
        SuitabilityTier ab = a > b ? a : b;
        return ab > c ? ab : c;
    }

    /// <summary>The existing tier multiplier as whole permille (1000, 700, 350 or 100).</summary>
    internal static int TierPermille(SuitabilityTier tier) =>
        (int)Math.Round(SpeciesMoistureTable.TierMultiplier(tier) * 1000.0, MidpointRounding.AwayFromZero);

    internal static void RequireSpecies(string? speciesId)
    {
        if (speciesId is null || !SpeciesMoistureTable.SpeciesIds.Contains(speciesId, StringComparer.Ordinal))
            throw new P1Refusal(EstablishmentRefusals.UnknownSpecies, $"unknown species '{speciesId}'");
    }

    internal static void RequireSiteClasses(SiteSoilClass soil, SiteMoistureClass moisture, SiteExposureClass exposure)
    {
        if (!Enum.IsDefined(soil) || !Enum.IsDefined(exposure) || !Enum.IsDefined(moisture))
            throw new P1Refusal(EstablishmentRefusals.SiteClassInvalid, "unknown soil, moisture or exposure class");
        if (moisture == SiteMoistureClass.NeutralLegacy)
            throw new P1Refusal(EstablishmentRefusals.SiteClassInvalid,
                "a bare-ground site must state its real moisture class; NeutralLegacy would report every species as suitable");
    }

    public static string SpeciesName(string speciesId) => speciesId switch
    {
        SpeciesMoistureTable.SitkaSpruce => "Sitka spruce",
        SpeciesMoistureTable.SessileOak => "Sessile oak",
        SpeciesMoistureTable.EuropeanBeech => "European beech",
        SpeciesMoistureTable.ScotsPine => "Scots pine",
        SpeciesMoistureTable.DownyBirch => "Downy birch",
        SpeciesMoistureTable.CommonAlder => "Common alder",
        _ => throw new P1Refusal(EstablishmentRefusals.UnknownSpecies, $"unknown species '{speciesId}'"),
    };

    private static IReadOnlyList<SiteFactor> Limiting(
        SiteFactorResult[] factors, Func<SiteFactorResult, SuitabilityTier> tier, SuitabilityTier worst) =>
        worst == G
            ? Array.Empty<SiteFactor>()
            : Array.AsReadOnly(factors.Where(f => tier(f) == worst).Select(f => f.Factor).ToArray());

    private static string Reason(string name, string ground, SuitabilityTier est, SuitabilityTier grow) =>
        $"{name}: {ground}. Getting started: {TierWords(est)}. Later growth: {TierWords(grow)}.";

    private static string AdviceText(string name, PlantingAdvice advice, bool caution, SuitabilityTier worst,
        IReadOnlyList<SiteFactor> limitEst, IReadOnlyList<SiteFactor> limitGrow, SuitabilityTier worstEst, SuitabilityTier worstGrow)
    {
        if (caution)
            return $"{name} is not recommended here. This may be peatland habitat, and planting could harm it. "
                + "Leaving it unplanted is a sound choice.";
        if (advice == PlantingAdvice.Suitable)
            return $"{name} suits the soil, moisture and exposure here.";
        var weakest = new List<string>();
        foreach (SiteFactor factor in Enum.GetValues<SiteFactor>())
        {
            bool limits = (worstEst == worst && limitEst.Contains(factor)) || (worstGrow == worst && limitGrow.Contains(factor));
            if (limits) weakest.Add(factor.ToString().ToLowerInvariant());
        }
        string text = $"The weakest point for {name} is {string.Join(" and ", weakest)} ({TierWords(worst)}).";
        return advice == PlantingAdvice.NotRecommended
            ? text + " It is not recommended here. Choose another species or leave the ground unplanted."
            : text;
    }

    private static string TierWords(SuitabilityTier tier) => tier switch
    {
        G => "good",
        M => "moderate",
        L => "limited",
        _ => "very poor",
    };

    private static string SoilWords(SiteSoilClass soil) => soil switch
    {
        SiteSoilClass.FreelyDrainingMineral => "a freely draining mineral soil",
        SiteSoilClass.MoistMineral => "a moist mineral soil",
        SiteSoilClass.WetMineralGley => "a wet mineral soil (gley), where roots stay shallow",
        SiteSoilClass.Podzol => "a podzol, which is short of nutrients",
        SiteSoilClass.PeatyGley => "a peaty gley, where roots stay shallow",
        _ => "deep peat, which gives trees very little anchorage",
    };

    private static string MoistureWords(SiteMoistureClass moisture) => moisture switch
    {
        SiteMoistureClass.DryFreeDraining => "dry and free-draining",
        SiteMoistureClass.FreshMoistMineral => "fresh and moist",
        SiteMoistureClass.SeasonallyWetAerated => "wet for part of the year",
        SiteMoistureClass.WetMovingAlluvial => "wet, with moving water",
        _ => "stagnant, poor bog",
    };

    private static string ExposureWords(SiteExposureClass exposure) => exposure switch
    {
        SiteExposureClass.Sheltered => "sheltered",
        SiteExposureClass.ModeratelyExposed => "moderately exposed to wind",
        SiteExposureClass.Exposed => "exposed to wind",
        _ => "severely exposed to wind",
    };
}
