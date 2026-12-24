using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.NaturalProcesses.DeerBrowsing;

internal enum StemFormGroup
{
    Conifer = 0,
    Broadleaf = 1,
}

/// <summary>How one species' stem reacts to a bitten leader.</summary>
/// <param name="KinkChance">The chance that a bitten leader which has not grown out yet is kinked.</param>
/// <param name="Evidence">The label of the number itself.</param>
/// <param name="EvidenceNote">What the project does and does not know for this species.</param>
internal sealed record StemFormSensitivityProfile(string SpeciesId, StemFormGroup Group, double KinkChance, EvidenceTag Evidence,
    string EvidenceNote);

/// <summary>
/// Form sensitivity: what a bite DOES to the stem. It says nothing about how often a species is bitten. That is browse
/// palatability, which stays in the existing browse rules and must never be multiplied in here, or it would count twice.
///
/// Both numbers are Calibration: the project records no measured rate of kinks after browsing for any species. Only the order "Sitka spruce high, oak and beech moderate" is recorded in the project
/// (Docs/BrowseHistoryFormDamageV16Proposal.md, "Candidate rule"). It was recorded for lasting damage after repeated leader
/// loss; using it for the kink after a bite is an inference. The other three species borrow the value of their group,
/// so no difference inside a group is claimed.
/// </summary>
internal static class StemFormSensitivity
{
    /// <summary>[Calibration] "High" in the project's proposal.</summary>
    public const double ConiferKinkChance = 0.7;

    /// <summary>[Calibration] "Moderate" in the project's proposal.</summary>
    public const double BroadleafKinkChance = 0.4;

    /// <summary>All six species, under the IDs the live simulation uses.</summary>
    public static IReadOnlyList<StemFormSensitivityProfile> Profiles { get; } = Array.AsReadOnly(new[]
    {
        Conifer(Phase2Species.SitkaId,
            "The project records multiple leaders and forks after repeated leader loss in Sitka spruce, transferred from outside Ireland. It records no measured kink rate after browsing."),
        Broadleaf(Phase2Species.OakId,
            "The project's proposal rates oak as moderate. It records no measured kink rate after browsing."),
        Broadleaf(Phase2Species.BeechId,
            "The project's proposal rates beech as moderate. It records no measured kink rate after browsing."),
        Conifer(SpeciesMoistureTable.ScotsPine,
            "No measured kink rate after browsing is recorded for Scots pine. It borrows the conifer value from Sitka spruce."),
        Broadleaf(SpeciesMoistureTable.DownyBirch,
            "No measured kink rate after browsing is recorded for Downy birch. It borrows the broadleaf value from oak and beech."),
        Broadleaf(SpeciesMoistureTable.CommonAlder,
            "Evidence gap: no measured kink rate after browsing and no alder-specific browse palatability are recorded for Common alder. It borrows the broadleaf value from oak and beech."),
    });

    /// <summary>The profile of a species. Beech is accepted under both IDs the project uses for it.</summary>
    public static StemFormSensitivityProfile For(string speciesId)
    {
        string liveId = speciesId == SpeciesMoistureTable.EuropeanBeech ? Phase2Species.BeechId : speciesId;
        return Profiles.FirstOrDefault(p => p.SpeciesId == liveId)
            ?? throw new ArgumentException($"Unknown species id '{speciesId}'.", nameof(speciesId));
    }

    private static StemFormSensitivityProfile Conifer(string speciesId, string note) =>
        new(speciesId, StemFormGroup.Conifer, ConiferKinkChance, EvidenceTag.Of(EvidenceClass.Calibration), note);

    private static StemFormSensitivityProfile Broadleaf(string speciesId, string note) =>
        new(speciesId, StemFormGroup.Broadleaf, BroadleafKinkChance, EvidenceTag.Of(EvidenceClass.Calibration), note);
}
