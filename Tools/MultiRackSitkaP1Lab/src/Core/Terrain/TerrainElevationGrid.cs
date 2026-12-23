using System.Buffers.Binary;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace SitkaP1.Core.Terrain;

/// <summary>Rate of elevation change, in metres of height per metre of ground distance, along +X (east) and +Z (north).</summary>
public readonly record struct TerrainGradient(double DzDx, double DzDz);

/// <summary>Unit surface normal; <see cref="Y"/> always points up (greater than zero).</summary>
public readonly record struct TerrainNormal(double X, double Y, double Z);

/// <summary>
/// An immutable, node-based ground elevation grid in flat local metres.
/// <para>
/// Conventions (shared with the rest of the engine): +X is east, +Z is north, elevation is metres above an arbitrary
/// datum. Samples are <b>nodes</b> (grid intersections), not cells: node (col, row) sits exactly at
/// <c>X = OriginX + col * CellSizeM</c>, <c>Z = OriginZ + row * CellSizeM</c>. Samples are stored row-major with row 0
/// at the southern edge (<see cref="OriginZ"/>) and rows increasing northwards. A cell is the square between four
/// neighbouring nodes, so the grid has <c>(Cols - 1) x (Rows - 1)</c> cells.
/// </para>
/// <para>
/// Height, gradient, slope, aspect and normal queries accept any finite (x, z). Points outside the grid are clamped to the
/// nearest edge, so the answer at an outside point is the answer at the closest point on the boundary. Non-finite
/// coordinates (NaN, infinity) throw <see cref="ArgumentException"/>, because silently clamping them would hide a caller
/// bug. <see cref="IsInsideBounds"/> does not throw; it returns false for them.
/// </para>
/// </summary>
public sealed class TerrainElevationGrid
{
    public const double DefaultCellSizeM = 2.5;
    public const double MinCellSizeM = 0.5;
    public const double MaxCellSizeM = 25.0;
    public const int MinNodesPerAxis = 2;

    /// <summary>Upper bound on nodes per axis; a full grid is 2048 x 2048 doubles = 32 MiB.</summary>
    public const int MaxNodesPerAxis = 2048;

    /// <summary>
    /// Sanity bound on |elevation|. Real ground is within about +/-11 km, so anything beyond this is refused. Note that
    /// a long, steep synthetic stand can reach it: a 26 degree slope rises about 0.49 m per metre, so a 45 km long stand
    /// would climb about 22 km (see <see cref="TerrainGenerator"/>).
    /// </summary>
    public const double MaxAbsElevationM = 20_000.0;

    /// <summary>Sanity bound on |origin|. National grid coordinates (six or seven digits) fit easily.</summary>
    public const double MaxAbsOriginM = 100_000_000.0;

    /// <summary>Slopes below this (degrees) are treated as level ground: aspect is undefined (null).</summary>
    public const double LevelSlopeThresholdDegrees = 1e-6;

    /// <summary>Default machinery-caution slope used by summaries: 20 degrees, about a 36.4% grade.</summary>
    public const double DefaultSteepThresholdDegrees = 20.0;

    private const string HashDomain = "CCF-TERRAIN-ELEVATION-GRID-V1";

    private readonly double[] samples;

    private TerrainElevationGrid(double originX, double originZ, double cellSizeM, int cols, int rows, double[] ownedSamples)
    {
        OriginX = originX;
        OriginZ = originZ;
        CellSizeM = cellSizeM;
        Cols = cols;
        Rows = rows;
        samples = ownedSamples;
        ElevationsM = new TerrainReadOnlyList<double>(ownedSamples);
        IsFlat = Array.TrueForAll(ownedSamples, v => v == 0.0);
    }

    public double OriginX { get; }
    public double OriginZ { get; }
    public double CellSizeM { get; }
    public int Cols { get; }
    public int Rows { get; }

    /// <summary>Easternmost node X.</summary>
    public double MaxX => NodeX(Cols - 1);

    /// <summary>Northernmost node Z.</summary>
    public double MaxZ => NodeZ(Rows - 1);

    public double WidthM => (Cols - 1) * CellSizeM;
    public double LengthM => (Rows - 1) * CellSizeM;

    /// <summary>
    /// Read-only, row-major view of the node elevations (row 0 = south). No cast, interface or member of it reaches the
    /// grid's storage; use <see cref="CopyElevations"/> for an array you may change.
    /// </summary>
    public TerrainReadOnlyList<double> ElevationsM { get; }

    /// <summary>
    /// True when every node is exactly 0.0 m: the engine's existing flat-ground convention. A level plateau at another
    /// height is not "flat" in this sense, because renderers would still have to lift it.
    /// </summary>
    public bool IsFlat { get; }

    /// <summary>Elevation of one node (row 0 = south).</summary>
    public double GetNodeElevationM(int col, int row)
    {
        if ((uint)col >= (uint)Cols) throw new ArgumentOutOfRangeException(nameof(col));
        if ((uint)row >= (uint)Rows) throw new ArgumentOutOfRangeException(nameof(row));
        return samples[row * Cols + col];
    }

    /// <summary>A fresh copy of the row-major node elevations.</summary>
    public double[] CopyElevations() => (double[])samples.Clone();

    public double NodeX(int col) => OriginX + col * CellSizeM;
    public double NodeZ(int row) => OriginZ + row * CellSizeM;

    // ------------------------------------------------------------------ construction

    /// <summary>
    /// Builds a grid from row-major node elevations (row 0 = south). The input is copied, so later changes to the
    /// caller's array have no effect. Throws <see cref="ArgumentException"/> when any value is out of range.
    /// </summary>
    public static TerrainElevationGrid Create(double originX, double originZ, double cellSizeM, int cols, int rows, ReadOnlySpan<double> elevationsM)
    {
        if (!TryCreate(originX, originZ, cellSizeM, cols, rows, elevationsM, out var grid, out string? error))
        {
            throw new ArgumentException(error);
        }
        return grid!;
    }

    /// <summary>Non-throwing form of <see cref="Create"/>: returns false with a plain-English reason when invalid.</summary>
    public static bool TryCreate(
        double originX, double originZ, double cellSizeM, int cols, int rows, ReadOnlySpan<double> elevationsM,
        out TerrainElevationGrid? grid, out string? error)
    {
        grid = null;
        error = ValidateShape(originX, originZ, cellSizeM, cols, rows);
        if (error is null && elevationsM.Length != (long)cols * rows)
        {
            error = Invariant($"expected {(long)cols * rows} elevations ({cols} x {rows}), got {elevationsM.Length}");
        }
        if (error is not null) return false;

        var copy = new double[elevationsM.Length];
        for (int i = 0; i < copy.Length; i++)
        {
            double v = elevationsM[i];
            if (!double.IsFinite(v))
            {
                error = Invariant($"elevation at index {i} (counting from 0) is not a finite number");
                return false;
            }
            if (Math.Abs(v) > MaxAbsElevationM)
            {
                error = Invariant($"elevation at index {i} (counting from 0, {v:R} m) is outside +/-{MaxAbsElevationM:R} m");
                return false;
            }
            // Adding +0.0 turns -0.0 into +0.0, so equal heights always hash identically.
            copy[i] = v + 0.0;
        }
        grid = new TerrainElevationGrid(originX + 0.0, originZ + 0.0, cellSizeM, cols, rows, copy);
        return true;
    }

    /// <summary>
    /// Returns null when the grid shape is acceptable, otherwise a plain-English reason. <see cref="TryCreate"/> uses it. The
    /// importers check the same limits themselves first, so that they can report a specific issue code.
    /// </summary>
    public static string? ValidateShape(double originX, double originZ, double cellSizeM, int cols, int rows)
    {
        if (!double.IsFinite(originX) || !double.IsFinite(originZ)) return "origin must be finite";
        if (Math.Abs(originX) > MaxAbsOriginM || Math.Abs(originZ) > MaxAbsOriginM)
            return Invariant($"origin must be within +/-{MaxAbsOriginM:R} m");
        if (!double.IsFinite(cellSizeM) || cellSizeM < MinCellSizeM || cellSizeM > MaxCellSizeM)
            return Invariant($"cell size must be between {MinCellSizeM:R} and {MaxCellSizeM:R} m");
        if (cols < MinNodesPerAxis || rows < MinNodesPerAxis)
            return Invariant($"a grid needs at least {MinNodesPerAxis} x {MinNodesPerAxis} nodes");
        if (cols > MaxNodesPerAxis || rows > MaxNodesPerAxis)
            return Invariant($"a grid may have at most {MaxNodesPerAxis} x {MaxNodesPerAxis} nodes");
        return null;
    }

    /// <summary>
    /// A grid at exactly 0.0 m everywhere that fully covers a <paramref name="widthM"/> (X) by <paramref name="lengthM"/>
    /// (Z) stand whose south-west corner is at the origin.
    /// </summary>
    public static TerrainElevationGrid CreateFlat(double widthM, double lengthM, double cellSizeM = DefaultCellSizeM, double originX = 0.0, double originZ = 0.0)
    {
        var (cols, rows) = NodeCountsCovering(widthM, lengthM, cellSizeM);
        return Create(originX, originZ, cellSizeM, cols, rows, new double[(long)cols * rows]);
    }

    /// <summary>
    /// Coverage rule: each axis gets the fewest cells that reach the stand edge, measured from the grid origin: the
    /// smallest n (at least 1) with <c>n * cell &gt;= size</c> in double precision. Sizes that are whole
    /// multiples of the cell size get exactly that many cells; otherwise the final cell overhangs the stand and is never
    /// trimmed.
    /// <para>
    /// Some decimal sizes look like whole multiples but are not in double precision: 3 * 4.1 is 12.299999999999999, just
    /// short of 12.3. Those get one more cell, so the overhang is then about a whole cell. The alternative would leave
    /// the stand's own edge outside the grid.
    /// </para>
    /// <para>
    /// The origin does not matter: adding it to both sides cannot reverse the comparison, because rounding never swaps
    /// the order of two numbers. So <c>IsInsideBounds(originX + widthM, originZ + lengthM)</c> is true at any origin.
    /// </para>
    /// </summary>
    public static (int Cols, int Rows) NodeCountsCovering(double widthM, double lengthM, double cellSizeM = DefaultCellSizeM)
    {
        if (!double.IsFinite(cellSizeM) || cellSizeM < MinCellSizeM || cellSizeM > MaxCellSizeM)
            throw new ArgumentOutOfRangeException(nameof(cellSizeM), Invariant($"cell size must be between {MinCellSizeM:R} and {MaxCellSizeM:R} m"));
        return (NodesCovering(widthM, cellSizeM, nameof(widthM)), NodesCovering(lengthM, cellSizeM, nameof(lengthM)));
    }

    private static int NodesCovering(double sizeM, double cellSizeM, string name)
    {
        if (!double.IsFinite(sizeM) || sizeM <= 0.0) throw new ArgumentOutOfRangeException(name, "stand size must be a positive finite number of metres");
        // The division is only a first guess (it can be one off); the product, which places the last node, decides.
        double guess = Math.Ceiling(sizeM / cellSizeM);
        if (guess <= MaxNodesPerAxis)
        {
            int cells = Math.Max(1, (int)guess);
            while (cells > 1 && (cells - 1) * cellSizeM >= sizeM) cells--;
            while (cells * cellSizeM < sizeM) cells++;
            if (cells < MaxNodesPerAxis) return cells + 1;
        }
        throw new ArgumentOutOfRangeException(name, Invariant($"{sizeM:R} m at {cellSizeM:R} m cells needs more than {MaxNodesPerAxis} nodes"));
    }

    // ------------------------------------------------------------------ queries

    /// <summary>True when (x, z) is finite and lies on or inside the outer nodes.</summary>
    public bool IsInsideBounds(double x, double z) =>
        double.IsFinite(x) && double.IsFinite(z) && x >= OriginX && x <= MaxX && z >= OriginZ && z <= MaxZ;

    /// <summary>
    /// Bilinear interpolation over the four nodes around (x, z), clamped to the grid. At a node's own coordinates
    /// (<see cref="NodeX"/>, <see cref="NodeZ"/>) it returns that node's stored height exactly, at any origin.
    /// </summary>
    public double GetElevationM(double x, double z)
    {
        Locate(x, z, out int c, out int r, out double tx, out double tz);
        double h00 = samples[r * Cols + c];
        double h10 = samples[r * Cols + c + 1];
        double h01 = samples[(r + 1) * Cols + c];
        double h11 = samples[(r + 1) * Cols + c + 1];
        return Bilinear(h00, h10, h01, h11, tx, tz);
    }

    /// <summary>
    /// Gradient at (x, z): each node's gradient is a central difference of its neighbours (one-sided at the grid edge),
    /// and the four surrounding node gradients are then blended bilinearly. That keeps slope continuous across cell
    /// borders and, apart from floating-point rounding, is exact for a planar surface everywhere including the edges.
    /// </summary>
    public TerrainGradient GetGradient(double x, double z)
    {
        Locate(x, z, out int c, out int r, out double tx, out double tz);
        var g00 = NodeGradient(c, r);
        var g10 = NodeGradient(c + 1, r);
        var g01 = NodeGradient(c, r + 1);
        var g11 = NodeGradient(c + 1, r + 1);
        return new TerrainGradient(
            Bilinear(g00.DzDx, g10.DzDx, g01.DzDx, g11.DzDx, tx, tz),
            Bilinear(g00.DzDz, g10.DzDz, g01.DzDz, g11.DzDz, tx, tz));
    }

    /// <summary>Slope angle from horizontal, 0..90 degrees.</summary>
    public double GetSlopeDegrees(double x, double z) => SlopeDegreesOf(GetGradient(x, z));

    /// <summary>Slope as a grade: rise over run x 100 (45 degrees = 100%).</summary>
    public double GetSlopePercent(double x, double z) => GradientMagnitude(GetGradient(x, z)) * 100.0;

    /// <summary>
    /// Compass direction the ground faces, i.e. the DOWNHILL direction: 0 = north (+Z), 90 = east (+X), 180 = south,
    /// 270 = west; always in [0, 360). Null on level ground (slope below <see cref="LevelSlopeThresholdDegrees"/>).
    /// </summary>
    public double? GetAspectDegrees(double x, double z) => AspectDegreesOf(GetGradient(x, z));

    /// <summary>Unit surface normal; Y is always positive.</summary>
    public TerrainNormal GetSurfaceNormal(double x, double z) => NormalOf(GetGradient(x, z));

    public static double GradientMagnitude(TerrainGradient g) => Math.Sqrt(g.DzDx * g.DzDx + g.DzDz * g.DzDz);

    public static double SlopeDegreesOf(TerrainGradient g) => Math.Atan(GradientMagnitude(g)) * (180.0 / Math.PI);

    public static double? AspectDegreesOf(TerrainGradient g)
    {
        if (SlopeDegreesOf(g) < LevelSlopeThresholdDegrees) return null;
        // Downhill is the negative gradient. Compass bearing = atan2(east component, north component).
        double degrees = Math.Atan2(-g.DzDx, -g.DzDz) * (180.0 / Math.PI);
        if (degrees < 0.0) degrees += 360.0;
        if (degrees >= 360.0) degrees -= 360.0;
        return degrees + 0.0;
    }

    public static TerrainNormal NormalOf(TerrainGradient g)
    {
        // The surface y = h(x, z) has normal (-dh/dx, 1, -dh/dz); "+ 0.0" removes -0.0 on level ground.
        double length = Math.Sqrt(g.DzDx * g.DzDx + 1.0 + g.DzDz * g.DzDz);
        return new TerrainNormal(-g.DzDx / length + 0.0, 1.0 / length, -g.DzDz / length + 0.0);
    }

    private TerrainGradient NodeGradient(int c, int r)
    {
        double dzdx;
        if (c == 0) dzdx = (samples[r * Cols + 1] - samples[r * Cols]) / CellSizeM;
        else if (c == Cols - 1) dzdx = (samples[r * Cols + c] - samples[r * Cols + c - 1]) / CellSizeM;
        else dzdx = (samples[r * Cols + c + 1] - samples[r * Cols + c - 1]) / (2.0 * CellSizeM);

        double dzdz;
        if (r == 0) dzdz = (samples[Cols + c] - samples[c]) / CellSizeM;
        else if (r == Rows - 1) dzdz = (samples[r * Cols + c] - samples[(r - 1) * Cols + c]) / CellSizeM;
        else dzdz = (samples[(r + 1) * Cols + c] - samples[(r - 1) * Cols + c]) / (2.0 * CellSizeM);

        return new TerrainGradient(dzdx, dzdz);
    }

    private void Locate(double x, double z, out int col, out int row, out double tx, out double tz)
    {
        if (!double.IsFinite(x) || !double.IsFinite(z))
        {
            throw new ArgumentException("terrain query coordinates must be finite numbers");
        }
        LocateAxis(x, OriginX, CellSizeM, Cols, out col, out tx);
        LocateAxis(z, OriginZ, CellSizeM, Rows, out row, out tz);
    }

    /// <summary>
    /// Finds the cell holding coordinate <paramref name="v"/> and the fraction <paramref name="t"/> across it, measured
    /// against the node positions exactly as <see cref="NodeX"/> computes them (<c>origin + index * cell</c>).
    /// <para>
    /// Why not simply <c>(v - origin) / cell</c>: far from zero (real map coordinates such as 712345.5 or 1e8) that
    /// division is rounded, so a query made at a node's own coordinate could land a hair inside the neighbouring cell
    /// and return a blended height and a skewed slope. Comparing with the node positions themselves gives
    /// <c>t == 0</c> exactly at every node (<c>t == 1</c> at the last one, which has no cell after it).
    /// </para>
    /// </summary>
    private static void LocateAxis(double v, double origin, double cell, int nodes, out int index, out double t)
    {
        int lastCell = nodes - 2;
        if (v <= origin) { index = 0; t = 0.0; return; }
        if (v >= origin + (nodes - 1) * cell) { index = lastCell; t = 1.0; return; }

        // First guess from the division, then step until node(index) <= v < node(index + 1) holds exactly.
        index = (int)Math.Clamp(Math.Floor((v - origin) / cell), 0.0, lastCell);
        while (index > 0 && origin + index * cell > v) index--;
        while (index < lastCell && origin + (index + 1) * cell <= v) index++;

        double start = origin + index * cell;
        double end = origin + (index + 1) * cell;
        t = Math.Clamp((v - start) / (end - start), 0.0, 1.0);
    }

    private static double Bilinear(double v00, double v10, double v01, double v11, double tx, double tz)
    {
        // Exact endpoints matter: at t = 0 or 1 this returns the node value itself, not a rounded blend.
        double south = tx == 0.0 ? v00 : tx == 1.0 ? v10 : v00 + (v10 - v00) * tx;
        double north = tx == 0.0 ? v01 : tx == 1.0 ? v11 : v01 + (v11 - v01) * tx;
        return tz == 0.0 ? south : tz == 1.0 ? north : south + (north - south) * tz;
    }

    // ------------------------------------------------------------------ whole-grid readings

    /// <summary>
    /// Whole-grid summary. Elevation statistics use every node. Slope statistics use one reading per cell, taken at
    /// the cell centre with <see cref="GetGradient"/>, so a cell counts as steep when its centre slope is strictly
    /// greater than <paramref name="steepThresholdDegrees"/>.
    /// </summary>
    public TerrainSummary Summarize(double steepThresholdDegrees = DefaultSteepThresholdDegrees)
    {
        if (!double.IsFinite(steepThresholdDegrees) || steepThresholdDegrees <= 0.0 || steepThresholdDegrees >= 90.0)
            throw new ArgumentOutOfRangeException(nameof(steepThresholdDegrees), "threshold must be between 0 and 90 degrees (exclusive)");

        double min = samples[0], max = samples[0], sum = 0.0;
        foreach (double v in samples)
        {
            if (v < min) min = v;
            if (v > max) max = v;
            sum += v;
        }

        int cellCount = (Cols - 1) * (Rows - 1);
        double slopeSum = 0.0, slopeMax = 0.0;
        int steep = 0;
        for (int r = 0; r < Rows - 1; r++)
        {
            double zc = OriginZ + (r + 0.5) * CellSizeM;
            for (int c = 0; c < Cols - 1; c++)
            {
                double slope = GetSlopeDegrees(OriginX + (c + 0.5) * CellSizeM, zc);
                slopeSum += slope;
                if (slope > slopeMax) slopeMax = slope;
                if (slope > steepThresholdDegrees) steep++;
            }
        }

        return new TerrainSummary(
            MinElevationM: min,
            MaxElevationM: max,
            ReliefM: max - min,
            MeanElevationM: sum / samples.Length,
            MeanSlopeDegrees: slopeSum / cellCount,
            MaxSlopeDegrees: slopeMax,
            SteepAreaFraction: (double)steep / cellCount,
            SteepThresholdDegrees: steepThresholdDegrees,
            CellCount: cellCount);
    }

    /// <summary>
    /// Least-squares best-fit plane through all nodes: the stand's overall slope and aspect, ignoring bumps. Because the
    /// nodes form a complete regular lattice, the X and Z terms separate and the fit is a pair of simple sums.
    /// </summary>
    public TerrainPlaneFit FitPlane()
    {
        var gradient = FitGradient(samples, Cols, Rows, CellSizeM, out double mean);
        double centreX = OriginX + (Cols - 1) / 2.0 * CellSizeM;
        double centreZ = OriginZ + (Rows - 1) / 2.0 * CellSizeM;
        return new TerrainPlaneFit(gradient, mean, centreX, centreZ, SlopeDegreesOf(gradient), AspectDegreesOf(gradient));
    }

    /// <summary>
    /// Least-squares gradient and mean of row-major node values. On a complete regular lattice, measured from its
    /// centre, the X and Z terms are independent, so each gradient component is sum(offset x value) / sum(offset^2).
    /// </summary>
    internal static TerrainGradient FitGradient(ReadOnlySpan<double> values, int cols, int rows, double cellSizeM, out double mean)
    {
        double meanCol = (cols - 1) / 2.0, meanRow = (rows - 1) / 2.0;
        double sum = 0.0, sxh = 0.0, szh = 0.0, sxx = 0.0, szz = 0.0;
        for (int r = 0; r < rows; r++)
        {
            double dz = (r - meanRow) * cellSizeM;
            for (int c = 0; c < cols; c++)
            {
                double dx = (c - meanCol) * cellSizeM;
                double h = values[r * cols + c];
                sum += h;
                sxh += dx * h;
                szh += dz * h;
            }
        }
        for (int c = 0; c < cols; c++) { double dx = (c - meanCol) * cellSizeM; sxx += dx * dx; }
        for (int r = 0; r < rows; r++) { double dz = (r - meanRow) * cellSizeM; szz += dz * dz; }
        sxx *= rows;
        szz *= cols;
        mean = sum / values.Length;
        return new TerrainGradient(sxh / sxx + 0.0, szh / szz + 0.0);
    }

    /// <summary>
    /// SHA-256 over a fixed little-endian byte layout: a domain tag, Cols, Rows (int32), then OriginX, OriginZ,
    /// CellSizeM and every sample as IEEE-754 double bits (int64). It never formats numbers as text, so it does not
    /// depend on culture, and it writes bytes explicitly little-endian, so it does not depend on the CPU's byte order.
    /// -0.0 is stored as +0.0 at construction, so -0.0 and +0.0 hash identically. Returns lowercase hex.
    /// </summary>
    public string ComputeDeterministicHash()
    {
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        hash.AppendData(Encoding.ASCII.GetBytes(HashDomain));
        Span<byte> buffer = stackalloc byte[8];
        BinaryPrimitives.WriteInt32LittleEndian(buffer, Cols);
        hash.AppendData(buffer[..4]);
        BinaryPrimitives.WriteInt32LittleEndian(buffer, Rows);
        hash.AppendData(buffer[..4]);
        AppendDouble(hash, buffer, OriginX);
        AppendDouble(hash, buffer, OriginZ);
        AppendDouble(hash, buffer, CellSizeM);
        foreach (double v in samples) AppendDouble(hash, buffer, v);
        return Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant();
    }

    private static void AppendDouble(IncrementalHash hash, Span<byte> buffer, double value)
    {
        BinaryPrimitives.WriteInt64LittleEndian(buffer, BitConverter.DoubleToInt64Bits(value + 0.0));
        hash.AppendData(buffer);
    }

    internal static string Invariant(FormattableString text) => text.ToString(CultureInfo.InvariantCulture);
}

/// <summary>Whole-grid readings; see <see cref="TerrainElevationGrid.Summarize"/> for how each is measured.</summary>
public sealed record TerrainSummary(
    double MinElevationM,
    double MaxElevationM,
    double ReliefM,
    double MeanElevationM,
    double MeanSlopeDegrees,
    double MaxSlopeDegrees,
    double SteepAreaFraction,
    double SteepThresholdDegrees,
    int CellCount);

/// <summary>The least-squares plane through every node; see <see cref="TerrainElevationGrid.FitPlane"/>.</summary>
public sealed record TerrainPlaneFit(
    TerrainGradient Gradient,
    double MeanElevationM,
    double CentreX,
    double CentreZ,
    double SlopeDegrees,
    double? AspectDegrees);
