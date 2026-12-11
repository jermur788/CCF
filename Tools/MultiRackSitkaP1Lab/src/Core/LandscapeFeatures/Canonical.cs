using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>
/// Invariant-culture formatting for canonical (digestible) text. Numbers are written with six decimals and
/// negative zero is written as zero, so equal geometry always prints identically.
/// </summary>
public static class LandscapeCanonical
{
    public static string F(double value)
    {
        double rounded = Math.Round(value, 6, MidpointRounding.AwayFromZero);
        if (rounded == 0.0)
        {
            rounded = 0.0; // drop negative zero
        }
        return rounded.ToString("0.000000", CultureInfo.InvariantCulture);
    }

    public static string P(LandPoint p) => "(" + F(p.X) + "," + F(p.Z) + ")";

    public static string I(int value) => value.ToString(CultureInfo.InvariantCulture);

    public static string B(bool value) => value ? "1" : "0";

    /// <summary>Lower-case hexadecimal SHA-256 of the UTF-8 text.</summary>
    public static string Sha256Hex(string text)
    {
        byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(text));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}
