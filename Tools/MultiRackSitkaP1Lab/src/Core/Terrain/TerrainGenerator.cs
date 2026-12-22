namespace SitkaP1.Core.Terrain;

/// <summary>The built-in gameplay terrain shapes.</summary>
public enum TerrainPreset
{
    Flat = 0,
    GentleSlope = 1,
    RollingHills = 2,
    ValleyAndRidge = 3,
    SteepMountainSide = 4,
}

/// <summary>
/// Seeded, pure, deterministic terrain presets for any stand size. Every grid starts at origin (0, 0), covers the
/// stand using <see cref="TerrainElevationGrid.NodeCountsCovering"/>, and has its lowest node at exactly 0.0 m.
/// <para>
/// These are <b>gameplay terrain shapes</b>, not measured or ecologically calibrated landforms. They make no claim about
/// soil, moisture, exposure or tree growth; measured ground should come from a DTM through
/// <see cref="TerrainAsciiGridReader"/>.
/// </para>
/// <para>
/// What each preset guarantees, as measured on the resulting grid:
/// <list type="bullet">
/// <item>GentleSlope and SteepMountainSide: the least-squares plane (<see cref="TerrainElevationGrid.FitPlane"/>) has
/// the requested slope and aspect to within 1e-6 degrees. Bumps (micro-undulation, gullies and spurs) are generated
/// first and then have their own best-fit plane removed, so they never tilt the stand. Without bumps every point has
/// that slope and aspect.</item>
/// <item>RollingHills and ValleyAndRidge: relief (max - min) equals the requested relief to within 1e-9 m.</item>
/// </list>
/// </para>
/// <para>
/// Determinism: the bumps use <see cref="TerrainNoise"/> (IEEE basic arithmetic only). The requested slope and aspect
/// are turned into a gradient with <c>Math.Tan</c>, <c>Math.Sin</c> and <c>Math.Cos</c> once per call; aspects that are
/// whole multiples of 90 degrees use exact 0/1 values. Golden hashes are pinned for .NET 8 on x64; a different maths
/// library could in principle differ in the last bit of those three trigonometric constants.
/// </para>
/// </summary>
public static class TerrainGenerator
{
    public const double MaxGentleSlopeDegrees = 15.0;
    public const double MinSteepSlopeDegrees = 18.0;
    public const double MaxSteepSlopeDegrees = 35.0;
    public const double MaxMicroReliefM = 2.0;
    public const double MinReliefM = 0.5;
    public const double MaxReliefM = 300.0;
    public const double MaxGullyDepthM = 6.0;

    public const double DefaultGentleSlopeDegrees = 6.0;
    public const double DefaultSteepSlopeDegrees = 26.0;
    public const double DefaultAspectDegrees = 180.0;
    public const double DefaultRollingReliefM = 12.0;
    public const double DefaultValleyReliefM = 25.0;
    public const double DefaultGullyDepthM = 2.0;

    // Per-preset salts keep the noise of different presets independent even with the same seed.
    private const ulong GentleSalt = 0x5445525241494E31UL;
    private const ulong RollingSalt = 0x5445525241494E32UL;
    private const ulong ValleySalt = 0x5445525241494E33UL;
    private const ulong SteepGullySalt = 0x5445525241494E34UL;
    private const ulong SteepRoughSalt = 0x5445525241494E35UL;

    /// <summary>Any preset with its default parameters.</summary>
    public static TerrainElevationGrid Generate(TerrainPreset preset, double widthM, double lengthM, int seed, double cellSizeM = TerrainElevationGrid.DefaultCellSizeM) =>
        preset switch
        {
            TerrainPreset.Flat => Flat(widthM, lengthM, cellSizeM),
            TerrainPreset.GentleSlope => GentleSlope(widthM, lengthM, DefaultGentleSlopeDegrees, DefaultAspectDegrees, microReliefM: 0.3, seed, cellSizeM),
            TerrainPreset.RollingHills => RollingHills(widthM, lengthM, seed, DefaultRollingReliefM, cellSizeM: cellSizeM),
            TerrainPreset.ValleyAndRidge => ValleyAndRidge(widthM, lengthM, seed, DefaultValleyReliefM, cellSizeM),
            TerrainPreset.SteepMountainSide => SteepMountainSide(widthM, lengthM, seed, DefaultSteepSlopeDegrees, DefaultAspectDegrees, DefaultGullyDepthM, cellSizeM),
            _ => throw new ArgumentOutOfRangeException(nameof(preset)),
        };

    /// <summary>Exactly 0.0 m everywhere.</summary>
    public static TerrainElevationGrid Flat(double widthM, double lengthM, double cellSizeM = TerrainElevationGrid.DefaultCellSizeM) =>
        TerrainElevationGrid.CreateFlat(widthM, lengthM, cellSizeM);

    /// <summary>
    /// A single tilted plane facing <paramref name="aspectDegrees"/> (downhill compass direction) at
    /// <paramref name="slopeDegrees"/> (0..15), with optional smooth micro-undulation of about
    /// +/-<paramref name="microReliefM"/> metres (0..2; 0 = a perfect plane).
    /// </summary>
    public static TerrainElevationGrid GentleSlope(
        double widthM, double lengthM, double slopeDegrees, double aspectDegrees, double microReliefM = 0.0, int seed = 0,
        double cellSizeM = TerrainElevationGrid.DefaultCellSizeM)
    {
        RequireRange(slopeDegrees, 0.0, MaxGentleSlopeDegrees, nameof(slopeDegrees));
        RequireAspect(aspectDegrees);
        RequireRange(microReliefM, 0.0, MaxMicroReliefM, nameof(microReliefM));
        var lattice = Lattice.Covering(widthM, lengthM, cellSizeM);

        double[] bumps = new double[lattice.Count];
        if (microReliefM > 0.0)
        {
            ulong key = TerrainNoise.Key(seed, GentleSalt);
            lattice.Fill(bumps, (x, z) => microReliefM * TerrainNoise.Fractal2D(key, x / 15.0, z / 15.0, 2));
            lattice.RemoveBestFitPlane(bumps);
        }
        return lattice.AddPlaneAndBuild(bumps, slopeDegrees, aspectDegrees);
    }

    /// <summary>
    /// Smooth seeded hills: three octaves of value noise with a base wavelength of <paramref name="wavelengthM"/>
    /// (10..500 m), scaled so max - min equals <paramref name="reliefM"/> (0.5..300 m).
    /// </summary>
    public static TerrainElevationGrid RollingHills(
        double widthM, double lengthM, int seed, double reliefM = DefaultRollingReliefM, double wavelengthM = 80.0,
        double cellSizeM = TerrainElevationGrid.DefaultCellSizeM)
    {
        RequireRange(reliefM, MinReliefM, MaxReliefM, nameof(reliefM));
        RequireRange(wavelengthM, 10.0, 500.0, nameof(wavelengthM));
        var lattice = Lattice.Covering(widthM, lengthM, cellSizeM);
        ulong key = TerrainNoise.Key(seed, RollingSalt);
        double[] raw = new double[lattice.Count];
        lattice.Fill(raw, (x, z) => TerrainNoise.Fractal2D(key, x / wavelengthM, z / wavelengthM, 3));
        return lattice.ScaleToReliefAndBuild(raw, reliefM);
    }

    /// <summary>
    /// A valley running south-north (along Z) down the middle of the stand, rising to rounded ridges at the east and
    /// west edges. The valley floor falls gently towards the south edge so it drains one way, and subtle seeded noise
    /// breaks up the symmetry. Scaled so max - min equals <paramref name="reliefM"/> (0.5..300 m).
    /// </summary>
    public static TerrainElevationGrid ValleyAndRidge(
        double widthM, double lengthM, int seed, double reliefM = DefaultValleyReliefM, double cellSizeM = TerrainElevationGrid.DefaultCellSizeM)
    {
        RequireRange(reliefM, MinReliefM, MaxReliefM, nameof(reliefM));
        var lattice = Lattice.Covering(widthM, lengthM, cellSizeM);
        ulong key = TerrainNoise.Key(seed, ValleySalt);
        double halfWidth = lattice.WidthM / 2.0;
        double[] raw = new double[lattice.Count];
        lattice.Fill(raw, (x, z) =>
        {
            double across = Math.Abs(x - halfWidth) / halfWidth;       // 0 on the valley line, 1 on the ridges
            double crossProfile = across * across * (3.0 - 2.0 * across); // flat-bottomed, steepest mid-side, rounded top
            double floorFall = 0.2 * (z / lattice.LengthM);             // higher to the north, drains south
            double texture = 0.03 * TerrainNoise.Fractal2D(key, x / 30.0, z / 30.0, 2);
            return crossProfile + floorFall + texture;
        });
        return lattice.ScaleToReliefAndBuild(raw, reliefM);
    }

    /// <summary>
    /// A steep hillside at <paramref name="slopeDegrees"/> (18..35) facing <paramref name="aspectDegrees"/>, with
    /// seeded gullies and spurs (about +/-<paramref name="gullyDepthM"/> m, 0..6) running straight downhill, plus a
    /// little small-scale roughness.
    /// </summary>
    public static TerrainElevationGrid SteepMountainSide(
        double widthM, double lengthM, int seed, double slopeDegrees = DefaultSteepSlopeDegrees, double aspectDegrees = DefaultAspectDegrees,
        double gullyDepthM = DefaultGullyDepthM, double cellSizeM = TerrainElevationGrid.DefaultCellSizeM)
    {
        RequireRange(slopeDegrees, MinSteepSlopeDegrees, MaxSteepSlopeDegrees, nameof(slopeDegrees));
        RequireAspect(aspectDegrees);
        RequireRange(gullyDepthM, 0.0, MaxGullyDepthM, nameof(gullyDepthM));
        var lattice = Lattice.Covering(widthM, lengthM, cellSizeM);

        double[] bumps = new double[lattice.Count];
        if (gullyDepthM > 0.0)
        {
            ulong gullyKey = TerrainNoise.Key(seed, SteepGullySalt);
            ulong roughKey = TerrainNoise.Key(seed, SteepRoughSalt);
            double sin = SinDegrees(aspectDegrees), cos = CosDegrees(aspectDegrees);
            lattice.Fill(bumps, (x, z) =>
            {
                double acrossSlope = x * cos - z * sin; // distance along the contour direction
                double gullies = TerrainNoise.Fractal1D(gullyKey, acrossSlope / 22.0, 2);
                double rough = 0.15 * TerrainNoise.Fractal2D(roughKey, x / 12.0, z / 12.0, 2);
                return gullyDepthM * (gullies + rough);
            });
            lattice.RemoveBestFitPlane(bumps);
        }
        return lattice.AddPlaneAndBuild(bumps, slopeDegrees, aspectDegrees);
    }

    /// <summary>Exact sine for whole multiples of 90 degrees (Math.Sin(PI) is 1.2e-16, not 0).</summary>
    internal static double SinDegrees(double degrees) => degrees switch
    {
        0.0 => 0.0,
        90.0 => 1.0,
        180.0 => 0.0,
        270.0 => -1.0,
        _ => Math.Sin(degrees * (Math.PI / 180.0)),
    };

    internal static double CosDegrees(double degrees) => degrees switch
    {
        0.0 => 1.0,
        90.0 => 0.0,
        180.0 => -1.0,
        270.0 => 0.0,
        _ => Math.Cos(degrees * (Math.PI / 180.0)),
    };

    private static void RequireRange(double value, double min, double max, string name)
    {
        if (!double.IsFinite(value) || value < min || value > max)
        {
            throw new ArgumentOutOfRangeException(name, TerrainElevationGrid.Invariant($"{name} must be between {min:R} and {max:R}"));
        }
    }

    private static void RequireAspect(double aspectDegrees)
    {
        if (!double.IsFinite(aspectDegrees) || aspectDegrees < 0.0 || aspectDegrees >= 360.0)
        {
            throw new ArgumentOutOfRangeException(nameof(aspectDegrees), "aspect must be a compass bearing in [0, 360) degrees");
        }
    }

    /// <summary>The node lattice a preset is being built on (origin 0, 0).</summary>
    private sealed class Lattice
    {
        private Lattice(int cols, int rows, double cellSizeM)
        {
            Cols = cols;
            Rows = rows;
            CellSizeM = cellSizeM;
        }

        public int Cols { get; }
        public int Rows { get; }
        public double CellSizeM { get; }
        public int Count => Cols * Rows;
        public double WidthM => (Cols - 1) * CellSizeM;
        public double LengthM => (Rows - 1) * CellSizeM;

        public static Lattice Covering(double widthM, double lengthM, double cellSizeM)
        {
            var (cols, rows) = TerrainElevationGrid.NodeCountsCovering(widthM, lengthM, cellSizeM);
            return new Lattice(cols, rows, cellSizeM);
        }

        public void Fill(double[] values, Func<double, double, double> heightAt)
        {
            for (int r = 0; r < Rows; r++)
            {
                for (int c = 0; c < Cols; c++)
                {
                    values[r * Cols + c] = heightAt(c * CellSizeM, r * CellSizeM);
                }
            }
        }

        public void RemoveBestFitPlane(double[] values)
        {
            var g = TerrainElevationGrid.FitGradient(values, Cols, Rows, CellSizeM, out double mean);
            double meanCol = (Cols - 1) / 2.0, meanRow = (Rows - 1) / 2.0;
            for (int r = 0; r < Rows; r++)
            {
                for (int c = 0; c < Cols; c++)
                {
                    values[r * Cols + c] -= mean + g.DzDx * ((c - meanCol) * CellSizeM) + g.DzDz * ((r - meanRow) * CellSizeM);
                }
            }
        }

        public TerrainElevationGrid AddPlaneAndBuild(double[] values, double slopeDegrees, double aspectDegrees)
        {
            // Downhill direction is (sin aspect, cos aspect) in (east, north); height falls along it at tan(slope).
            double fall = slopeDegrees == 0.0 ? 0.0 : Math.Tan(slopeDegrees * (Math.PI / 180.0));
            double dzdx = -fall * SinDegrees(aspectDegrees);
            double dzdz = -fall * CosDegrees(aspectDegrees);
            for (int r = 0; r < Rows; r++)
            {
                for (int c = 0; c < Cols; c++)
                {
                    values[r * Cols + c] += dzdx * (c * CellSizeM) + dzdz * (r * CellSizeM);
                }
            }
            return ShiftMinimumToZeroAndBuild(values);
        }

        public TerrainElevationGrid ScaleToReliefAndBuild(double[] raw, double reliefM)
        {
            double min = raw.Min(), max = raw.Max();
            double range = max - min;
            if (!(range > 0.0)) throw new InvalidOperationException("generated terrain has no height variation to scale");
            double scale = reliefM / range;
            for (int i = 0; i < raw.Length; i++) raw[i] = (raw[i] - min) * scale;
            return Build(raw);
        }

        private TerrainElevationGrid ShiftMinimumToZeroAndBuild(double[] values)
        {
            double min = values.Min();
            for (int i = 0; i < values.Length; i++) values[i] -= min;
            return Build(values);
        }

        private TerrainElevationGrid Build(double[] values) => TerrainElevationGrid.Create(0.0, 0.0, CellSizeM, Cols, Rows, values);
    }
}
