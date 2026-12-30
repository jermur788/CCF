using System.Globalization;
using System.Text;
using SitkaP1.Core.Corridors;

namespace SitkaP1.Core.Establishment;

/// <summary>
/// SHA-256 of the full state in one fixed text form. Used by tests to prove two states are exactly the same.
/// The boundary, bearing, spacing and first offset are whole numbers and fix the racks exactly. The rack lines are only a rounded
/// extra check on the generator: rounding them alone would hide differences that change which stems are in a rack.
/// </summary>
public static class EstablishmentFingerprint
{
    public const string FormatVersion = "establishment-state-v2";

    public static string Compute(EstablishmentState state) => DerivedManifest.Sha256Hex(Encoding.UTF8.GetBytes(CanonicalText(state)));

    internal static string CanonicalText(EstablishmentState state)
    {
        ArgumentNullException.ThrowIfNull(state);
        BareGroundSite site = state.Site;
        var text = new StringBuilder();
        void Line(FormattableString line) => text.Append(line.ToString(CultureInfo.InvariantCulture)).Append('\n');

        Line($"{FormatVersion}");
        Line($"year|{state.Year}");
        Line($"site|{site.Soil}|{site.Moisture}|{site.Exposure}");
        Line($"regrowth|{site.RegrowthChancePermille}|{string.Join(",", site.RegrowthSpeciesIds)}");
        Line($"racks|{EstablishmentRules.RackWidthMm}|{site.RackBearingDegrees}|{site.RackSpacingMm}|{site.FirstRackOffsetHalfMm}");
        foreach (GroundPointMm p in site.Boundary) Line($"boundary|{p.XMm}|{p.ZMm}");
        foreach (CorridorRecord rack in site.RackLayout.Records)
        {
            CorridorPoint2D a = rack.Geometry.Centreline[0], b = rack.Geometry.Centreline[^1];
            Line($"rack|{rack.Id}|{rack.Status}|{BareGroundSite.ToMm(a.X)}|{BareGroundSite.ToMm(a.Z)}|{BareGroundSite.ToMm(b.X)}|{BareGroundSite.ToMm(b.Z)}");
        }
        foreach (EstablishmentStem s in state.Stems)
            Line($"stem|{s.StemId}|{s.SpeciesId}|{s.Origin}|{s.XMm}|{s.ZMm}|{(s.InRack ? 1 : 0)}|{s.StartYear}|{s.HeightMm}|{s.GrassPermille}|{s.BramblePermille}|{s.Fate}|{s.EndYear ?? -1}");
        return text.ToString();
    }
}
