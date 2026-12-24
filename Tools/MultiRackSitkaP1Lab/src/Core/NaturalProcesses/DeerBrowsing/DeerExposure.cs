using SitkaP1.Core.LandscapeFeatures.Authoring;

namespace SitkaP1.Core.NaturalProcesses.DeerBrowsing;

/// <summary>
/// Whether deer can reach a leading shoot, and how likely a bite then is. Every height and chance is read from the existing
/// browse rules of the species; none is defined here.
/// </summary>
internal static class DeerExposure
{
    /// <summary>
    /// Only <see cref="DeerEnclosureStatus.EnclosedProtected"/> protects the whole woodland. Partial fencing, an open gate or
    /// a breach lets deer in, so it protects nothing. The first reason that applies is reported.
    /// </summary>
    public static LeaderExposure Of(string speciesId, float heightM, bool shelterEffective, DeerEnclosureStatus enclosure)
    {
        float escapeHeightM = EscapeHeightM(speciesId);
        RequireHeight(heightM);
        if (!Enum.IsDefined(enclosure))
            throw new ArgumentOutOfRangeException(nameof(enclosure), enclosure, "Unknown deer enclosure status.");

        if (enclosure == DeerEnclosureStatus.EnclosedProtected) return LeaderExposure.ProtectedByEnclosure;
        if (shelterEffective) return LeaderExposure.ProtectedByShelter;
        return heightM >= escapeHeightM ? LeaderExposure.AboveBrowseReach : LeaderExposure.Exposed;
    }

    /// <summary>The existing height at and above which deer no longer reach the leading shoot of this species.</summary>
    public static float EscapeHeightM(string speciesId)
    {
        string liveId = StemFormSensitivity.For(speciesId).SpeciesId;
        if (liveId == Phase2Species.SitkaId) return Stage5Constants.BrowseEscapeHeightM;
        return Phase2Species.BroadleafOrNull(liveId)?.BrowseEscapeHeightM ?? LiveLoopGlue.BrowseEscapeHeightM;
    }

    /// <summary>
    /// The chance that an unprotected leader is bitten this year, from the species' existing rule. For Scots pine, Downy birch
    /// and Common alder that rule is a certainty: every exposed tree is bitten each year when there is any browse pressure.
    /// </summary>
    public static double BiteChance(string speciesId, float heightM, float browsePressure)
    {
        string liveId = StemFormSensitivity.For(speciesId).SpeciesId;
        RequireHeight(heightM);
        // Written as "not inside the range" so that NaN is refused too.
        if (!(browsePressure >= 0f && browsePressure <= 1f))
            throw new ArgumentOutOfRangeException(nameof(browsePressure), browsePressure, "Browse pressure must be from 0 to 1.");

        if (liveId == Phase2Species.SitkaId) return Stage5Juvenile.BrowseProbability(browsePressure, heightM);
        if (Phase2Species.BroadleafOrNull(liveId) is { } broadleaf)
            return Phase2Juvenile.BrowseProbability(broadleaf, browsePressure, heightM, access: 1f);

        // Full light, no undergrowth and a neutral site: only the browse outcome of the live rule is read.
        bool bitten = ScotsPineLive.IsPine(liveId)
            ? ScotsPineAnnual.Juvenile(heightM, light: 1f, exposure: 0f, sheltered: false, browsePressure, growthMultiplier: 1f).Browsed
            : BirchAlderAnnual.Juvenile(heightM, light: 1f, exposure: 0f, sheltered: false, browsePressure, growthMultiplier: 1f).Browsed;
        return bitten ? 1.0 : 0.0;
    }

    private static void RequireHeight(float heightM)
    {
        if (!float.IsFinite(heightM) || heightM <= 0f)
            throw new ArgumentOutOfRangeException(nameof(heightM), heightM, "Tree height must be a finite number above zero.");
    }
}
