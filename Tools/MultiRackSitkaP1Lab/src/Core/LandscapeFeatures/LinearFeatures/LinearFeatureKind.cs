using System.Globalization;

namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>The linear landscape features this module plans.</summary>
public enum LinearFeatureKind
{
    WalkingPath = 0,
    ForestRoad = 1,
    Stream = 2,
}

/// <summary>
/// Per-kind constants. All dimensions are locked owner/art-pack values (gameplay and rendering calibration),
/// not ecological evidence. See the spec, section "Calibration versus evidence".
/// </summary>
public sealed record LinearFeatureProfile(
    LinearFeatureKind Kind,
    string IdPrefix,
    double MinWidthM,
    double MaxWidthM,
    double DefaultWidthM,
    double InnerWidthM,
    double SnapPitchM,
    bool IsBuiltInfrastructure,
    bool PermanentlyExcludesRegeneration);

public static class LinearFeatureRules
{
    /// <summary>Walking path: 1.4 m tread inside a 3.5 m soft verge (valid 3.0–4.0 m).</summary>
    public const double WalkingPathTreadM = 1.4;
    public const double WalkingPathDefaultWidthM = 3.5;
    public const double WalkingPathMinWidthM = 3.0;
    public const double WalkingPathMaxWidthM = 4.0;

    /// <summary>Gravel forest road: 3.5 m running surface inside a 5.5 m corridor (valid 5.0–6.0 m).</summary>
    public const double ForestRoadRunningSurfaceM = 3.5;
    public const double ForestRoadDefaultWidthM = 5.5;
    public const double ForestRoadMinWidthM = 5.0;
    public const double ForestRoadMaxWidthM = 6.0;

    /// <summary>Stream (locked Pack 1): 4.0 m total corridor, 2.2 m water channel, 1.72 m half-width floor mask.</summary>
    public const double StreamCorridorWidthM = 4.0;
    public const double StreamChannelWidthM = 2.2;
    public const double StreamFloorMaskHalfWidthM = 1.72;

    /// <summary>Modular snap pitch shared by every linear feature (art-pack module length).</summary>
    public const double SnapPitchM = 4.0;

    /// <summary>Stream bend snap grid in degrees (locked Pack 1 bend module).</summary>
    public const double StreamBendGridDegrees = 30.0;

    /// <summary>
    /// Width of the read-only riparian moisture-influence strip beyond the water channel edge. Gameplay
    /// calibration only (placeholder pending research); it never changes any moisture class.
    /// </summary>
    public const double RiparianInfluenceWidthM = 10.0;

    private static readonly LinearFeatureProfile WalkingPathProfile = new(
        LinearFeatureKind.WalkingPath, "WP", WalkingPathMinWidthM, WalkingPathMaxWidthM, WalkingPathDefaultWidthM,
        WalkingPathTreadM, SnapPitchM, IsBuiltInfrastructure: false, PermanentlyExcludesRegeneration: false);

    private static readonly LinearFeatureProfile ForestRoadProfile = new(
        LinearFeatureKind.ForestRoad, "FR", ForestRoadMinWidthM, ForestRoadMaxWidthM, ForestRoadDefaultWidthM,
        ForestRoadRunningSurfaceM, SnapPitchM, IsBuiltInfrastructure: true, PermanentlyExcludesRegeneration: true);

    private static readonly LinearFeatureProfile StreamProfile = new(
        LinearFeatureKind.Stream, "ST", StreamCorridorWidthM, StreamCorridorWidthM, StreamCorridorWidthM,
        StreamChannelWidthM, SnapPitchM, IsBuiltInfrastructure: false, PermanentlyExcludesRegeneration: true);

    public static LinearFeatureProfile For(LinearFeatureKind kind) => kind switch
    {
        LinearFeatureKind.WalkingPath => WalkingPathProfile,
        LinearFeatureKind.ForestRoad => ForestRoadProfile,
        LinearFeatureKind.Stream => StreamProfile,
        _ => throw new ArgumentOutOfRangeException(nameof(kind), kind, "Unknown linear feature kind."),
    };

    public static bool IsKnown(LinearFeatureKind kind) =>
        kind is LinearFeatureKind.WalkingPath or LinearFeatureKind.ForestRoad or LinearFeatureKind.Stream;

    /// <summary>True when the width is finite and inside the kind's inclusive range (exact comparison).</summary>
    public static bool IsWidthAllowed(LinearFeatureKind kind, double widthM)
    {
        LinearFeatureProfile p = For(kind);
        return double.IsFinite(widthM) && widthM >= p.MinWidthM && widthM <= p.MaxWidthM;
    }

    /// <summary>
    /// Half-width of the ground where trees are excluded. Paths and roads exclude across the full corridor;
    /// a stream excludes across its channel-and-bank floor mask (1.72 m half-width), matching locked Pack 1.
    /// </summary>
    public static double ExclusionHalfWidthM(LinearFeatureKind kind, double widthM) =>
        kind == LinearFeatureKind.Stream ? StreamFloorMaskHalfWidthM : widthM / 2.0;

    public static string FormatId(LinearFeatureKind kind, int sequence) =>
        For(kind).IdPrefix + "-" + sequence.ToString("D3", CultureInfo.InvariantCulture);

    /// <summary>
    /// Pairs checked for stacking. Every pair that includes a stream, plus road–road. Walking paths may meet
    /// roads and other paths at grade, so path–path and path–road are not checked.
    /// </summary>
    public static bool IsStackingChecked(LinearFeatureKind a, LinearFeatureKind b) =>
        a == LinearFeatureKind.Stream || b == LinearFeatureKind.Stream
        || (a == LinearFeatureKind.ForestRoad && b == LinearFeatureKind.ForestRoad);

    /// <summary>Stream–stream crossings are never allowed (no confluence modelling in this version).</summary>
    public static bool IsCrossingAllowed(LinearFeatureKind a, LinearFeatureKind b) =>
        !(a == LinearFeatureKind.Stream && b == LinearFeatureKind.Stream);
}
