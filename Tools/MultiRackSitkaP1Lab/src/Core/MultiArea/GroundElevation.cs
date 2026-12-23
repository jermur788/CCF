using System.Globalization;

namespace SitkaP1.Core;

/// <summary>
/// Read-only ground-elevation convention (metres above arbitrary datum) for view and map snapshots.
/// Woodlands are flat (<see cref="DefaultFlatElevationM"/> = 0.0 m everywhere) unless the woodland was created with a hilly
/// <see cref="WoodlandTerrainChoice"/>: then <see cref="ForView"/> reads that woodland's engine terrain grid
/// (<see cref="WoodlandTerrainSurface"/>). The test-only synthetic slope override still wins when it is set.
/// Elevation is strictly a presentation/projection reading: it never changes horizontal coordinates
/// (<c>XM</c>, <c>ZM</c>, <c>U</c>, <c>V</c>), spacing, polygon area, canopy cover, light, ecology, economy, or saves.
/// </summary>
internal sealed class GroundElevationProfile
{
    internal const double DefaultFlatElevationM = 0.0;
    internal const string TestSyntheticSlopeEnvVar = "CCF_TEST_SYNTHETIC_SLOPE";

    internal static GroundElevationProfile Flat { get; } =
        new("flat", isSynthetic: false, DefaultFlatElevationM, 0.0, 0.0, 0.0, 0.0);

    internal string Label { get; }
    internal bool IsSynthetic { get; }
    internal double BaseElevationM { get; }
    internal double OriginXM { get; }
    internal double OriginZM { get; }
    internal double SlopeXPerM { get; }
    internal double SlopeZPerM { get; }
    internal bool IsFlat => Terrain is null && !IsSynthetic && BaseElevationM == 0.0 && SlopeXPerM == 0.0 && SlopeZPerM == 0.0;

    /// <summary>The woodland's engine terrain grid, or null for flat ground and the synthetic test slope.</summary>
    internal WoodlandTerrainSurface? Terrain { get; private init; }

    /// <summary>
    /// True when ground cells and their vertices carry their own elevation: the synthetic test slope only. A woodland terrain
    /// sends its whole node grid instead (the cell corners are its nodes), so its cells stay at their flat shape and size.
    /// </summary>
    internal bool CellsCarryElevation => !IsFlat && Terrain is null;

    private GroundElevationProfile(
        string label,
        bool isSynthetic,
        double baseElevationM,
        double originXM,
        double originZM,
        double slopeXPerM,
        double slopeZPerM)
    {
        Label = label;
        IsSynthetic = isSynthetic;
        BaseElevationM = baseElevationM;
        OriginXM = originXM;
        OriginZM = originZM;
        SlopeXPerM = slopeXPerM;
        SlopeZPerM = slopeZPerM;
    }

    /// <summary>
    /// Test-only synthetic planar slope: <c>elevationM(x, z) = baseElevationM + slopeXPerM * (x - originXM) + slopeZPerM * (z - originZM)</c>.
    /// Explicitly labelled synthetic; never used by production defaults.
    /// </summary>
    internal static GroundElevationProfile SyntheticLinearSlope(
        double slopeXPerM,
        double slopeZPerM = 0.0,
        double baseElevationM = 0.0,
        double originXM = 0.0,
        double originZM = 0.0,
        string label = "synthetic-linear-slope")
    {
        if (!double.IsFinite(slopeXPerM) || !double.IsFinite(slopeZPerM) ||
            !double.IsFinite(baseElevationM) || !double.IsFinite(originXM) || !double.IsFinite(originZM))
            throw new ArgumentOutOfRangeException(nameof(slopeXPerM), "Synthetic slope parameters must be finite.");
        if (string.IsNullOrWhiteSpace(label) || !label.Contains("synthetic", StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("Synthetic slope profile label must explicitly contain 'synthetic'.", nameof(label));
        return new GroundElevationProfile(label, isSynthetic: true, baseElevationM, originXM, originZM, slopeXPerM, slopeZPerM);
    }

    /// <summary>The engine terrain of one hilly woodland; <see cref="Flat"/> when <paramref name="surface"/> is null.</summary>
    internal static GroundElevationProfile FromTerrain(WoodlandTerrainSurface? surface) => surface is null
        ? Flat
        : new GroundElevationProfile("terrain-" + surface.Choice.Wire, isSynthetic: false, 0.0, 0.0, 0.0, 0.0, 0.0) { Terrain = surface };

    /// <summary>
    /// The one elevation source for a view: the test-only synthetic override when <see cref="TestSyntheticSlopeEnvVar"/> is
    /// set (unchanged behaviour), otherwise the view's woodland terrain, otherwise <see cref="Flat"/>.
    /// </summary>
    internal static GroundElevationProfile ForView(MultiAreaSessionView? view)
    {
        var synthetic = FromEnvironment();
        if (!synthetic.IsFlat) return synthetic;
        return FromTerrain(view?.Terrain);
    }

    internal double SampleM(double xM, double zM)
    {
        if (IsFlat) return DefaultFlatElevationM;
        if (Terrain is not null) return Terrain.SampleM(xM, zM);
        if (!double.IsFinite(xM) || !double.IsFinite(zM)) return DefaultFlatElevationM;
        return BaseElevationM + SlopeXPerM * (xM - OriginXM) + SlopeZPerM * (zM - OriginZM);
    }

    /// <summary>
    /// Reads the optional test-only <see cref="TestSyntheticSlopeEnvVar"/> override
    /// (format: <c>slopeX=0.15,slopeZ=-0.05,base=10,originX=0,originZ=0</c>).
    /// When unset or blank (every production run), returns <see cref="Flat"/>.
    /// </summary>
    internal static GroundElevationProfile FromEnvironment() =>
        ParseSyntheticSpec(Environment.GetEnvironmentVariable(TestSyntheticSlopeEnvVar));

    internal static GroundElevationProfile ParseSyntheticSpec(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return Flat;
        double slopeX = 0.0, slopeZ = 0.0, baseM = 0.0, originX = 0.0, originZ = 0.0;
        bool hasAny = false;
        foreach (string part in raw.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            int eq = part.IndexOf('=');
            if (eq <= 0 || eq >= part.Length - 1) return Flat;
            string key = part[..eq].Trim();
            string val = part[(eq + 1)..].Trim();
            if (!double.TryParse(val, NumberStyles.Float, CultureInfo.InvariantCulture, out double parsed) || !double.IsFinite(parsed))
                return Flat;
            switch (key.ToLowerInvariant())
            {
                case "slopex": slopeX = parsed; hasAny = true; break;
                case "slopez": slopeZ = parsed; hasAny = true; break;
                case "base": baseM = parsed; hasAny = true; break;
                case "originx": originX = parsed; hasAny = true; break;
                case "originz": originZ = parsed; hasAny = true; break;
                default: return Flat;
            }
        }
        return hasAny ? SyntheticLinearSlope(slopeX, slopeZ, baseM, originX, originZ, "synthetic-env-linear-slope") : Flat;
    }
}
