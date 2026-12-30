namespace SitkaP1.Core;

/// <summary>
/// Centralised registry of all simulation RNG key prefixes, suffixes and fixed stream keys
/// (SPEC-multi-2d-s0-seam-extraction-V1 §6.4). Every value is frozen byte-for-byte against T0 so
/// no deterministic RNG stream or frozen anchor can drift. Any new family added after S0 must be
/// strictly prefix-free against every existing entry.
/// </summary>
internal static class RngSalts
{
    // Adult density mortality rolls (frozen legacy nested family; see RngSaltsTests.FrozenNestedPrefixes).
    internal const string AdultMortality = "ADULT-MORT-";
    internal const string AdultMortalityGeneric = "ADULT-MORT-GENERIC-";
    internal const string AdultMortalityGenericQuota = "ADULT-MORT-GENERIC-QUOTA-";

    // Phase 2 broadleaf mast and planted juvenile roll keys.
    internal const string Phase2Mast = "PHASE2-MAST-";
    internal const string Phase2Juvenile = "PHASE2-PJ-";
    internal const string Phase2JuvenileVegetationSuffix = "/vegetation";
    internal const string Phase2JuvenileBrowseSuffix = "/browse";

    // Stage 5 Sitka mast (complete key, not a prefix) and cell promotion stream prefix.
    internal const string Stage5Mast = "STAGE5-MAST";
    internal const string Stage5Promotion = "STAGE5-PROMO-";

    // Phase 2A Forest Maker deterministic generation key prefix (independent of SimulationRandom mortality keys;
    // registered here for centralised prefix-freedom and G6 enforcement).
    internal const string ForestMaker = "FOREST-MAKER-";

    // Scots pine Part 2 live wiring (SPEC-multi-2d-scots-pine-moisture-V1): local-seed recruitment in an eligible gap cell and
    // the first-year establishment of a planted pine on a site whose establishment modifier is below 1. Neither is drawn
    // when the woodland has no Scots pine state, no mature local seed tree, a poor seed year, or a neutral site.
    internal const string ScotsPineRecruitment = "SCOTS-PINE-RECRUIT-";
    internal const string ScotsPineEstablishment = "SCOTS-PINE-ESTABLISH-";

    // Downy birch / Common alder Part 2 live wiring (SPEC-multi-2d-birch-alder-v1, T-07): local-seed recruitment in an eligible
    // gap cell (the species id is part of the key, so the two species never share a draw) and the first-year establishment of a
    // planted broadleaf on a site whose establishment modifier is below 1. Neither is drawn without state, local seed or a good
    // seed year, and the establishment draw is skipped on a neutral site.
    internal const string BirchAlderRecruitment = "BIRCH-ALDER-RECRUIT-";
    internal const string BirchAlderEstablishment = "BIRCH-ALDER-ESTABLISH-";

    /// <summary>
    /// The Part 1 good-seed-year salt (<c>ScotsPineEngine.IsGoodSeedYear</c>), registered here under its own name with its
    /// value unchanged so the Part 1 digest stays valid. The Part 1 module keeps its own private copy because its standalone
    /// test project compiles only the Wave 2 sources; a Core test pins the two to the same value.
    /// </summary>
    internal const ulong ScotsPineGoodSeedYear = 0x1A96C03752AE8D4BUL;

    // Natural old-age tree death Part 2 live wiring (SPEC-multi-2d-senescence-late-growth-v1): one keyed roll per living tree per
    // year decides whether an old stem dies. The value stays owned by the Part 1 module (SenescenceStreams.OldAgeTreePrefix) and is
    // registered here unchanged. No draw is made when the woodland does not record the old-age model (Disabled).
    internal const string SenescenceOldAge = NaturalProcesses.Senescence.SenescenceStreams.OldAgeTreePrefix;

    // Standing deadwood & gradual decay Part 2 live wiring (SPEC-multi-2d-standing-snags-decay-v1): one keyed roll per standing
    // snag per year decides whether it falls. The value stays owned by the Part 1 module (SnagFallStreams.StandingPrefix) and is
    // registered here unchanged. No draw is made when the woodland was started without standing deadwood and decay (Disabled).
    internal const string SnagFall = NaturalProcesses.Deadwood.SnagFallStreams.StandingPrefix;

    // Scenario 3 bare-ground establishment (src/Core/Establishment): yearly survival of a planted stem, yearly growth variation of a
    // young stem, and natural woody regrowth arriving in a cell. Drawn only by EstablishmentYear.Advance, which no existing
    // woodland calls. The regrowth family also makes no draw when the scenario states no natural seed arrival.
    internal const string EstablishmentSurvival = "ESTAB-SURVIVAL-";
    internal const string EstablishmentGrowth = "ESTAB-GROWTH-";
    internal const string EstablishmentRegrowth = "ESTAB-REGROWTH-";

    internal const string StormOccurs = NaturalProcesses.NaturalProcessStreams.StormOccurs;
    internal const string StormSeverity = NaturalProcesses.NaturalProcessStreams.StormSeverity;
    internal const string StormDirection = NaturalProcesses.NaturalProcessStreams.StormDirection;
    internal const string Windthrow = NaturalProcesses.NaturalProcessStreams.WindthrowTreePrefix;
    internal const string JayDivert = NaturalProcesses.NaturalProcessStreams.JayDivertPrefix;
    internal const string JayAcorn = NaturalProcesses.NaturalProcessStreams.JayAcornPrefix;

    /// <summary>
    /// Ordered registry of every RNG salt constant for automated uniqueness/prefix checks and G6. The six frozen natural-process
    /// streams stay the registry tail (JW-P2-03 pins that), so a later live family is added immediately before them.
    /// </summary>
    internal static readonly IReadOnlyList<string> Families = Array.AsReadOnly(new[]
    {
        AdultMortality,
        AdultMortalityGeneric,
        AdultMortalityGenericQuota,
        Phase2Mast,
        Phase2Juvenile,
        Phase2JuvenileVegetationSuffix,
        Phase2JuvenileBrowseSuffix,
        Stage5Mast,
        Stage5Promotion,
        ForestMaker,
        ScotsPineRecruitment,
        ScotsPineEstablishment,
        BirchAlderRecruitment,
        BirchAlderEstablishment,
        SenescenceOldAge,
        SnagFall,
        EstablishmentSurvival,
        EstablishmentGrowth,
        EstablishmentRegrowth,
        StormOccurs,
        StormSeverity,
        StormDirection,
        Windthrow,
        JayDivert,
        JayAcorn,
    });
}
