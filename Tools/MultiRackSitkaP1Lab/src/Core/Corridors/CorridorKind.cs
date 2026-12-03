using System.Globalization;

namespace SitkaP1.Core.Corridors;

/// <summary>
/// What a corridor is for. Only <see cref="ExtractionRack"/> exists today. Future kinds (for example forest
/// roads, footpaths or watercourses) are added here and in <see cref="CorridorKindRules.For"/>; they reuse the same
/// geometry, clipping and record types and bring their own domain rules. No such rules are built yet.
/// </summary>
public enum CorridorKind
{
    /// <summary>The cleared machine corridor used to extract timber (not a "management rack" planning division).</summary>
    ExtractionRack = 0,
}

/// <summary>Per-kind constants: id prefix and the allowed width range.</summary>
public sealed record CorridorKindProfile(CorridorKind Kind, string IdPrefix, double MinWidthM, double MaxWidthM, double DefaultWidthM);

/// <summary>The extension seam where each corridor kind declares its own rules.</summary>
public static class CorridorKindRules
{
    /// <summary>Smallest valid extraction-rack width in metres (inclusive).</summary>
    public const double ExtractionRackMinWidthM = 3.0;

    /// <summary>Largest valid extraction-rack width in metres (inclusive).</summary>
    public const double ExtractionRackMaxWidthM = 5.0;

    /// <summary>Default extraction-rack width in metres.</summary>
    public const double ExtractionRackDefaultWidthM = 4.0;

    private static readonly CorridorKindProfile ExtractionRackProfile = new(
        CorridorKind.ExtractionRack, "ER", ExtractionRackMinWidthM, ExtractionRackMaxWidthM, ExtractionRackDefaultWidthM);

    public static CorridorKindProfile For(CorridorKind kind) => kind switch
    {
        CorridorKind.ExtractionRack => ExtractionRackProfile,
        _ => throw new ArgumentOutOfRangeException(nameof(kind), kind, "Unknown corridor kind."),
    };

    /// <summary>True when the width is finite and inside the kind's inclusive range (exact comparison, no tolerance).</summary>
    public static bool IsWidthAllowed(CorridorKind kind, double widthM)
    {
        CorridorKindProfile profile = For(kind);
        return double.IsFinite(widthM) && widthM >= profile.MinWidthM && widthM <= profile.MaxWidthM;
    }
}

/// <summary>
/// Stable corridor ids: kind prefix, a hyphen, and a sequence number padded to at least three digits
/// (ER-001, ER-002, ... ER-999, ER-1000). Numbers come from a counter and are never reused.
/// </summary>
public static class CorridorIdSequence
{
    public static string Format(CorridorKind kind, int sequenceNumber)
    {
        if (sequenceNumber < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(sequenceNumber), sequenceNumber, "Sequence numbers start at 1.");
        }
        return CorridorKindRules.For(kind).IdPrefix + "-" + sequenceNumber.ToString("D3", CultureInfo.InvariantCulture);
    }

    /// <summary>Parses an id produced by <see cref="Format"/>; any other spelling (for example "ER-01") is refused.</summary>
    public static bool TryParse(string? id, CorridorKind kind, out int sequenceNumber)
    {
        sequenceNumber = 0;
        string prefix = CorridorKindRules.For(kind).IdPrefix + "-";
        if (id is null || !id.StartsWith(prefix, StringComparison.Ordinal) || id.Length > prefix.Length + 9)
        {
            return false;
        }
        string digits = id.Substring(prefix.Length);
        if (digits.Length < 3 || !digits.All(c => c >= '0' && c <= '9'))
        {
            return false;
        }
        int value = int.Parse(digits, NumberStyles.None, CultureInfo.InvariantCulture);
        if (value < 1 || Format(kind, value) != id)
        {
            return false;
        }
        sequenceNumber = value;
        return true;
    }
}
