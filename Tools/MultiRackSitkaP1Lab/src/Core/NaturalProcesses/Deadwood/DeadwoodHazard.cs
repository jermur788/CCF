using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.NaturalProcesses.Deadwood;

/// <summary>Broad snag-fall group. Durable species stand longer than pioneers at every trunk diameter.</summary>
public enum SnagFallGroup
{
    Pioneer = 0,
    Intermediate = 1,
    Durable = 2,
}

/// <summary>
/// Read-only per-species snag-fall profile so tests and Part 2 can inspect parameters without duplicating literals.
/// The group ordering is a qualitative inference ([I]); every numeric hazard is gameplay calibration ([C]).
/// </summary>
public sealed record SnagFallSpeciesProfile(
    string SpeciesId,
    SnagFallGroup Group,
    double MinimumAnnualHazard,
    double MaximumAnnualHazard,
    EvidenceTag Evidence);

/// <summary>
/// Annual chance that a standing snag falls (SPEC-multi-2d-standing-snags-decay-v1).
///
/// The owner-locked shape is gentle and inside 3-10% per year. Thicker stems stand longer than thin suppressed stems,
/// and broad species groups order the risk: birch and alder fall fastest; oak and conifers stand longest; beech is a
/// deliberate intermediate simplification. Hazards depend only on species and diameter, never on year, seed, position,
/// volume or decay stage.
///
/// No fitted Irish snag-fall dataset was supplied. The ordering is qualitative ([I]) and every number is calibration
/// ([C]), not a measured Irish hazard curve.
/// </summary>
public static class DeadwoodHazard
{
    /// <summary>Diameter at and below which the group maximum applies.</summary>
    public const double ThinDiameterCm = 10.0;

    /// <summary>Diameter at and above which the group minimum applies.</summary>
    public const double ThickDiameterCm = 60.0;

    private static readonly EvidenceTag Calibration = EvidenceTag.Of(EvidenceClass.Calibration);

    public static SnagFallSpeciesProfile CommonAlder { get; } = new(
        SpeciesMoistureTable.CommonAlder, SnagFallGroup.Pioneer, MinimumAnnualHazard: 0.04,
        MaximumAnnualHazard: 0.10, Calibration);

    public static SnagFallSpeciesProfile DownyBirch { get; } = new(
        SpeciesMoistureTable.DownyBirch, SnagFallGroup.Pioneer, MinimumAnnualHazard: 0.04,
        MaximumAnnualHazard: 0.10, Calibration);

    public static SnagFallSpeciesProfile EuropeanBeech { get; } = new(
        SpeciesMoistureTable.EuropeanBeech, SnagFallGroup.Intermediate, MinimumAnnualHazard: 0.035,
        MaximumAnnualHazard: 0.075, Calibration);

    public static SnagFallSpeciesProfile SitkaSpruce { get; } = new(
        SpeciesMoistureTable.SitkaSpruce, SnagFallGroup.Durable, MinimumAnnualHazard: 0.03,
        MaximumAnnualHazard: 0.055, Calibration);

    public static SnagFallSpeciesProfile ScotsPine { get; } = new(
        SpeciesMoistureTable.ScotsPine, SnagFallGroup.Durable, MinimumAnnualHazard: 0.03,
        MaximumAnnualHazard: 0.055, Calibration);

    public static SnagFallSpeciesProfile SessileOak { get; } = new(
        SpeciesMoistureTable.SessileOak, SnagFallGroup.Durable, MinimumAnnualHazard: 0.03,
        MaximumAnnualHazard: 0.055, Calibration);

    /// <summary>All six profiles in the stable <see cref="SpeciesMoistureTable.SpeciesIds"/> order.</summary>
    public static IReadOnlyList<SnagFallSpeciesProfile> Profiles { get; } = Array.AsReadOnly(new[]
    {
        SitkaSpruce, SessileOak, EuropeanBeech, ScotsPine, DownyBirch, CommonAlder,
    });

    /// <summary>All six supported species IDs (reused directly from <see cref="SpeciesMoistureTable"/>).</summary>
    public static IReadOnlyList<string> SupportedSpecies { get; } = SpeciesMoistureTable.SpeciesIds;

    private static readonly IReadOnlyDictionary<string, SnagFallSpeciesProfile> ProfilesById =
        new Dictionary<string, SnagFallSpeciesProfile>(StringComparer.Ordinal)
        {
            [SitkaSpruce.SpeciesId] = SitkaSpruce,
            [SessileOak.SpeciesId] = SessileOak,
            [EuropeanBeech.SpeciesId] = EuropeanBeech,
            [ScotsPine.SpeciesId] = ScotsPine,
            [DownyBirch.SpeciesId] = DownyBirch,
            [CommonAlder.SpeciesId] = CommonAlder,
        };

    public static bool IsSupportedSpecies(string? speciesId) =>
        speciesId is not null && ProfilesById.ContainsKey(speciesId);

    public static SnagFallSpeciesProfile GetProfile(string speciesId)
    {
        if (speciesId is null || !ProfilesById.TryGetValue(speciesId, out SnagFallSpeciesProfile? profile))
            throw new ArgumentException($"Unknown deadwood species id '{speciesId}'.", nameof(speciesId));
        return profile;
    }

    /// <summary>
    /// Linear protection from trunk diameter: 1.0 at or below 10 cm, 0.0 at or above 60 cm, strictly between in the band.
    /// A thicker stem therefore receives a lower annual snag-fall hazard.
    /// </summary>
    public static double DiameterFactor(double dbhCm)
    {
        if (!double.IsFinite(dbhCm))
            throw new ArgumentOutOfRangeException(nameof(dbhCm), dbhCm, "Diameter must be finite.");
        if (dbhCm <= 0.0)
            throw new ArgumentOutOfRangeException(nameof(dbhCm), dbhCm, "Diameter must be greater than zero.");
        if (dbhCm <= ThinDiameterCm) return 1.0;
        if (dbhCm >= ThickDiameterCm) return 0.0;
        return (ThickDiameterCm - dbhCm) / (ThickDiameterCm - ThinDiameterCm);
    }

    /// <summary>Annual snag-fall probability for a species and trunk diameter, inside the locked [0.03, 0.10] band.</summary>
    public static double AnnualSnagFallHazard(string speciesId, double dbhCm)
    {
        SnagFallSpeciesProfile profile = GetProfile(speciesId);
        double factor = DiameterFactor(dbhCm);
        return profile.MinimumAnnualHazard + (profile.MaximumAnnualHazard - profile.MinimumAnnualHazard) * factor;
    }

    /// <summary>The broad snag-fall group for a supported species.</summary>
    public static SnagFallGroup GroupFor(string speciesId) => GetProfile(speciesId).Group;
}
