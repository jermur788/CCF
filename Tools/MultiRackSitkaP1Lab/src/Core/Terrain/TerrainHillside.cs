namespace SitkaP1.Core.Terrain;

/// <summary>
/// One authored hillside: a rounded ridge along the west edge, a steeper shoulder below it, then an easier slope falling
/// east with a small second step, and the whole hill tilted gently to the south. Seeded low undulation makes it uneven.
/// <para>
/// It is a scenario's own ground, not one of the <see cref="TerrainPreset"/> shapes a player can choose. It is a made-up
/// gameplay shape, not surveyed land, and it says nothing about soil, water or wind: those readings are worked out from the
/// finished heights by <see cref="TerrainSiteAnalysis"/>, exactly as for every other ground.
/// </para>
/// <para>
/// The two eased steps are level at both ends, so at one third and two thirds of the width the ground eases to a bench. That
/// is where a three-rack woodland keeps its two extraction racks. Only basic arithmetic is used, so the heights do not depend
/// on the platform's maths library. The lowest node is exactly 0 m.
/// </para>
/// </summary>
public static class TerrainHillside
{
    /// <summary>The size the shape was designed for (metres). Other sizes stretch it in proportion.</summary>
    public const double DesignWidthM = 60.0, DesignLengthM = 80.0;

    /// <summary>[Calibration] Even fall from the west edge to the east edge, and from the north edge to the south edge (metres).</summary>
    public const double FallEastM = 3.0, FallSouthM = 4.0;

    /// <summary>[Calibration] The shoulder below the ridge: its extra fall, and where it starts and ends across the width (metres).</summary>
    public const double ShoulderFallM = 3.5, ShoulderFromM = 2.0, ShoulderToM = 19.0;

    /// <summary>[Calibration] The small second step between the two benches: its extra fall and extent (metres).</summary>
    public const double StepFallM = 0.8, StepFromM = 22.0, StepToM = 38.0;

    /// <summary>[Calibration] Uneven ground: about this many metres up or down, over this wavelength (metres).</summary>
    public const double UndulationM = 0.3, UndulationWavelengthM = 30.0;

    private const ulong Salt = 0x5332_4849_4C4CUL;

    public static TerrainElevationGrid Generate(double widthM, double lengthM, int seed,
        double cellSizeM = TerrainElevationGrid.DefaultCellSizeM)
    {
        var (cols, rows) = TerrainElevationGrid.NodeCountsCovering(widthM, lengthM, cellSizeM);
        ulong key = TerrainNoise.Key(seed, Salt);
        var heights = new double[cols * rows];
        double lowest = double.PositiveInfinity;
        for (int row = 0; row < rows; row++)
        {
            double z = row * cellSizeM, designZ = z / lengthM * DesignLengthM;
            for (int col = 0; col < cols; col++)
            {
                double x = col * cellSizeM, designX = x / widthM * DesignWidthM;
                double height = FallEastM * (1.0 - designX / DesignWidthM)
                    + ShoulderFallM * (1.0 - Ease(designX, ShoulderFromM, ShoulderToM))
                    + StepFallM * (1.0 - Ease(designX, StepFromM, StepToM))
                    + FallSouthM * (designZ / DesignLengthM)
                    + UndulationM * TerrainNoise.Fractal2D(key, x / UndulationWavelengthM, z / UndulationWavelengthM, 2);
                heights[row * cols + col] = height;
                lowest = Math.Min(lowest, height);
            }
        }
        for (int i = 0; i < heights.Length; i++) heights[i] -= lowest;
        return TerrainElevationGrid.Create(0.0, 0.0, cellSizeM, cols, rows, heights);
    }

    // 0 before the step, 1 after it, level at both ends.
    private static double Ease(double x, double from, double to)
    {
        double t = Math.Clamp((x - from) / (to - from), 0.0, 1.0);
        return t * t * (3.0 - 2.0 * t);
    }
}
