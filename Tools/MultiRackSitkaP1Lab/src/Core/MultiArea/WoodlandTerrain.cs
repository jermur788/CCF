using SitkaP1.Core.Terrain;

namespace SitkaP1.Core;

/// <summary>
/// What the ground shape does to the simulation. The version is part of the woodland's terrain choice and is saved with it,
/// so a woodland keeps the rules it was started with for life.
/// </summary>
internal enum TerrainEcologyVersion
{
    /// <summary>The first terrain release: the ground changes only how the map looks. Every terrain block v1 save is this, forever.</summary>
    DisplayOnly = 0,

    /// <summary>The ground shape shifts moisture, exposure, ground light and rack access (<see cref="WoodlandTerrainEcology"/>).</summary>
    V1 = 1,
}

/// <summary>
/// The ground shape a Forest Maker woodland was created with: one of the terrain module's gameplay presets, the seed that
/// shaped it and the <see cref="TerrainEcologyVersion"/> it runs under. Saved in the Save v3 <c>terrain</c> block only when
/// it is not Flat, so every flat woodland's save is byte-identical to one written before terrain existed.
/// <para>
/// These are made-up gameplay shapes. A flat woodland and a <see cref="TerrainEcologyVersion.DisplayOnly"/> woodland run
/// exactly as on flat ground. The recipe hash and the generated starting stand never include the terrain.
/// </para>
/// This file, <c>WoodlandTerrainEcology.cs</c> and <c>src/Ui/MultiApi.Terrain.cs</c> are the only files outside
/// <c>src/Core/Terrain</c> that use the terrain module directly (terrain test H-03 holds that allow-list).
/// </summary>
internal sealed record WoodlandTerrainChoice(TerrainPreset Preset, int Seed,
    TerrainEcologyVersion Ecology = TerrainEcologyVersion.DisplayOnly)
{
    internal const int MinSeed = 1;
    internal const int MaxSeed = int.MaxValue;

    /// <summary>The rules every new hilly woodland starts with.</summary>
    internal const TerrainEcologyVersion NewWoodlandEcology = TerrainEcologyVersion.V1;

    /// <summary>What the ground does in a display-only woodland (terrain block v1).</summary>
    internal const string DisplayOnlyNote =
        "Made-up gameplay ground shapes, not surveyed land. They change only how the ground looks: tree growth, light, " +
        "soil moisture, wind and costs are exactly the same as on flat ground.";

    /// <summary>What the ground does in a woodland with terrain ecology V1.</summary>
    internal const string EcologyV1Note =
        "Made-up gameplay ground shapes, not surveyed land. Hilly ground changes the woodland: high ground drains drier and " +
        "hollows gather moisture (only where a soil moisture is chosen), exposed ground slows growth and adds storm risk when " +
        "storms are on, slopes facing the midday sun get more light for seedlings and undergrowth, and steep or wet ground " +
        "makes extraction racks harder to work. Work Plan prices do not change with the ground.";

    /// <summary>The truthful note for one rule version, shown beside the selector and with the map's terrain.</summary>
    internal static string NoteFor(TerrainEcologyVersion ecology) => ecology switch
    {
        TerrainEcologyVersion.DisplayOnly => DisplayOnlyNote,
        TerrainEcologyVersion.V1 => EcologyV1Note,
        _ => throw new P1Refusal("TerrainInvalid", "unknown terrain rules"),
    };

    /// <summary>
    /// True for Scenario 2's own hillside (<see cref="TerrainHillside"/>), which is not one of the presets: it is never offered
    /// in a terrain selector and <see cref="ParsePreset"/> refuses its name. <see cref="Preset"/> stays Flat and is not used.
    /// Only the Scenario 2 version 2 recipe may carry it (<see cref="ForestMakerRecipe.RequireValid"/>).
    /// </summary>
    internal bool IsScenarioTwoHillside { get; init; }

    /// <summary>The saved name of Scenario 2's hillside.</summary>
    internal const string ScenarioTwoHillsideWire = "ScenarioTwoHillside";

    /// <summary>Scenario 2's ground. [Calibration] The seed only places the small undulations.</summary>
    internal static WoodlandTerrainChoice ScenarioTwoGround { get; } =
        new(TerrainPreset.Flat, 20_261_202, TerrainEcologyVersion.V1) { IsScenarioTwoHillside = true };

    internal bool IsFlat => Preset == TerrainPreset.Flat && !IsScenarioTwoHillside;

    internal string Wire => IsScenarioTwoHillside ? ScenarioTwoHillsideWire : Preset.ToString();

    /// <summary>Plain-English name of this ground for the map.</summary>
    internal string Label => IsScenarioTwoHillside ? "Hillside falling east from an upper ridge" : LabelOf(Preset);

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
        return new WoodlandTerrainChoice(preset, Math.Max(MinSeed, recipeSeed), NewWoodlandEcology).RequireValid();
    }

    /// <summary>
    /// Reads a saved ground: a selector preset, or Scenario 2's hillside, which must be exactly
    /// <see cref="ScenarioTwoGround"/>. Anything else is refused with <c>TerrainInvalid</c>.
    /// </summary>
    internal static WoodlandTerrainChoice FromSave(string wire, int seed, TerrainEcologyVersion ecology)
    {
        if (!string.Equals(wire, ScenarioTwoHillsideWire, StringComparison.Ordinal))
            return new WoodlandTerrainChoice(ParsePreset(wire), seed, ecology).RequireValid();
        return (ScenarioTwoGround with { Seed = seed, Ecology = ecology }).RequireValid();
    }

    internal WoodlandTerrainChoice RequireValid()
    {
        if (IsScenarioTwoHillside)
            return this == ScenarioTwoGround
                ? this
                : throw new P1Refusal("TerrainInvalid", "the Scenario 2 hillside has one fixed shape and one set of rules");
        if (!Presets.Contains(Preset) || Preset == TerrainPreset.Flat)
            throw new P1Refusal("TerrainInvalid", "a stored terrain must be one of the hilly shapes");
        if (Seed < MinSeed)
            throw new P1Refusal("TerrainInvalid", "terrain seed must be a positive whole number");
        if (!Enum.IsDefined(Ecology))
            throw new P1Refusal("TerrainInvalid", "unknown terrain rules");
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
        Ecology = choice.Ecology == TerrainEcologyVersion.DisplayOnly ? null : new WoodlandTerrainEcology(grid);
    }

    internal WoodlandTerrainChoice Choice { get; }
    internal TerrainElevationGrid Grid { get; }
    internal TerrainDisplaySet Display { get; }

    /// <summary>What this ground does to the simulation, or null when it is display-only.</summary>
    internal WoodlandTerrainEcology? Ecology { get; }

    internal string Label => Choice.Label;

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
        choice.RequireValid();
        var outlines = rackOutlines.Where(p => p is not null && p.Count >= 3).ToArray();
        if (outlines.Length == 0) return null;
        double minX = outlines.SelectMany(p => p).Min(v => v.XM), maxX = outlines.SelectMany(p => p).Max(v => v.XM);
        double minZ = outlines.SelectMany(p => p).Min(v => v.ZM), maxZ = outlines.SelectMany(p => p).Max(v => v.ZM);
        TerrainElevationGrid grid;
        try
        {
            var shaped = choice.IsScenarioTwoHillside
                ? TerrainHillside.Generate(maxX - minX, maxZ - minZ, choice.Seed, CellSizeM)
                : TerrainGenerator.Generate(choice.Preset, maxX - minX, maxZ - minZ, choice.Seed, CellSizeM);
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
