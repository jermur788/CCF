using SitkaP1.Core.Terrain;

namespace SitkaP1.Core;

/// <summary>
/// The ground shape a Forest Maker woodland was created with: one of the terrain module's gameplay presets and the seed
/// that shaped it. Saved in the Save v3 <c>terrain</c> block only when it is not Flat, so every flat woodland's save is
/// byte-identical to one written before terrain existed.
/// <para>
/// PRESENTATION ONLY. These are made-up gameplay shapes. They change how the ground looks (and its contour lines) and
/// nothing else: growth, light, competition, moisture, wind, mortality, money and every save field other than this one
/// are exactly as on flat ground. The recipe hash and generated stand do not include it.
/// </para>
/// This file, <c>GroundElevation.cs</c>'s callers and <c>src/Ui/MultiApi.Terrain.cs</c> are the only places outside
/// <c>src/Core/Terrain</c> that use the terrain module (terrain test H-03 holds that allow-list).
/// </summary>
internal sealed record WoodlandTerrainChoice(TerrainPreset Preset, int Seed)
{
    internal const int MinSeed = 1;
    internal const int MaxSeed = int.MaxValue;

    /// <summary>Shown beside the selector and in the handoff: what terrain does and does not do.</summary>
    internal const string Note =
        "Made-up gameplay ground shapes, not surveyed land. They change only how the ground looks: tree growth, light, " +
        "soil moisture, wind and costs are exactly the same as on flat ground.";

    internal bool IsFlat => Preset == TerrainPreset.Flat;

    internal string Wire => Preset.ToString();

    /// <summary>Plain-English name of a preset for the selector and the map.</summary>
    internal static string LabelOf(TerrainPreset preset) => preset switch
    {
        TerrainPreset.Flat => "Flat ground",
        TerrainPreset.GentleSlope => "Gentle south-facing slope",
        TerrainPreset.RollingHills => "Rolling hills",
        TerrainPreset.ValleyAndRidge => "Valley between two ridges",
        TerrainPreset.SteepMountainSide => "Steep south-facing hillside",
        _ => throw new P1Refusal("TerrainInvalid", "unknown terrain shape"),
    };

    /// <summary>Every preset, Flat first (the default).</summary>
    internal static IReadOnlyList<TerrainPreset> Presets { get; } = Array.AsReadOnly(new[]
    {
        TerrainPreset.Flat, TerrainPreset.GentleSlope, TerrainPreset.RollingHills, TerrainPreset.ValleyAndRidge,
        TerrainPreset.SteepMountainSide,
    });

    /// <summary>
    /// Parses a wire name exactly (case-sensitive, no numbers). A missing or blank value is Flat; anything else that is not
    /// one of <see cref="Presets"/> is refused with <c>TerrainInvalid</c>, so the caller changes nothing.
    /// </summary>
    internal static TerrainPreset ParsePreset(string? wire)
    {
        if (string.IsNullOrWhiteSpace(wire)) return TerrainPreset.Flat;
        foreach (var preset in Presets)
        {
            if (string.Equals(preset.ToString(), wire, StringComparison.Ordinal)) return preset;
        }
        throw new P1Refusal("TerrainInvalid", "unknown terrain shape '" + wire + "'; choose one of " +
            string.Join(", ", Presets.Select(p => p.ToString())));
    }

    /// <summary>The choice for a new woodland: null for Flat (nothing is stored), otherwise the preset with the recipe's seed.</summary>
    internal static WoodlandTerrainChoice? ForNewWoodland(string? wire, int recipeSeed)
    {
        var preset = ParsePreset(wire);
        if (preset == TerrainPreset.Flat) return null;
        return new WoodlandTerrainChoice(preset, Math.Max(MinSeed, recipeSeed)).RequireValid();
    }

    internal WoodlandTerrainChoice RequireValid()
    {
        if (!Presets.Contains(Preset) || Preset == TerrainPreset.Flat)
            throw new P1Refusal("TerrainInvalid", "a stored terrain must be one of the hilly shapes");
        if (Seed < MinSeed)
            throw new P1Refusal("TerrainInvalid", "terrain seed must be a positive whole number");
        return this;
    }
}

/// <summary>
/// The engine's ground for one hilly woodland: the preset grid laid over the bounding box of every rack outline (2.5 m
/// cells, so its nodes fall on the 2.5 m ground-cell corners), and its display set (contour interval, clipped contours,
/// labels). Built once per woodland and immutable. Every height the map shows for this woodland comes from here.
/// </summary>
internal sealed class WoodlandTerrainSurface
{
    internal const double CellSizeM = TerrainElevationGrid.DefaultCellSizeM;

    private WoodlandTerrainSurface(WoodlandTerrainChoice choice, TerrainElevationGrid grid, TerrainDisplaySet display)
    {
        Choice = choice;
        Grid = grid;
        Display = display;
    }

    internal WoodlandTerrainChoice Choice { get; }
    internal TerrainElevationGrid Grid { get; }
    internal TerrainDisplaySet Display { get; }
    internal string Label => WoodlandTerrainChoice.LabelOf(Choice.Preset);

    /// <summary>
    /// Bilinear ground height at (x, z), clamped to the grid, reported to the whole millimetre (the precision the map's grid
    /// is sent at, so a renderer reading the grid lands within a millimetre of every engine height); 0.0 m for a non-finite
    /// coordinate.
    /// </summary>
    internal double SampleM(double xM, double zM) =>
        double.IsFinite(xM) && double.IsFinite(zM) ? Math.Round(Grid.GetElevationM(xM, zM), 3, MidpointRounding.AwayFromZero) + 0.0 : 0.0;

    /// <summary>
    /// Builds the surface over the racks' outlines (local metres). Returns null for a Flat or null choice. A preset that
    /// cannot be generated for this woodland size is refused with <c>TerrainInvalid</c>.
    /// </summary>
    internal static WoodlandTerrainSurface? Build(WoodlandTerrainChoice? choice, IEnumerable<IReadOnlyList<MultiAreaVertex>> rackOutlines)
    {
        if (choice is null || choice.IsFlat) return null;
        ArgumentNullException.ThrowIfNull(rackOutlines);
        var outlines = rackOutlines.Where(p => p is not null && p.Count >= 3).ToArray();
        if (outlines.Length == 0) return null;
        double minX = outlines.SelectMany(p => p).Min(v => v.XM), maxX = outlines.SelectMany(p => p).Max(v => v.XM);
        double minZ = outlines.SelectMany(p => p).Min(v => v.ZM), maxZ = outlines.SelectMany(p => p).Max(v => v.ZM);
        TerrainElevationGrid grid;
        try
        {
            var shaped = TerrainGenerator.Generate(choice.Preset, maxX - minX, maxZ - minZ, choice.Seed, CellSizeM);
            grid = TerrainElevationGrid.Create(minX, minZ, CellSizeM, shaped.Cols, shaped.Rows, shaped.CopyElevations());
        }
        catch (ArgumentException e)
        {
            throw new P1Refusal("TerrainInvalid", "this terrain shape cannot be made for this woodland: " + e.Message);
        }
        var clip = outlines.Select(p => (IReadOnlyList<TerrainContourPoint>)p.Select(v => new TerrainContourPoint(v.XM, v.ZM)).ToArray()).ToArray();
        var display = TerrainDisplay.Build(grid, clip)
            ?? throw new P1Refusal("TerrainInvalid", "a hilly terrain shape produced flat ground");
        return new WoodlandTerrainSurface(choice, grid, display);
    }
}
