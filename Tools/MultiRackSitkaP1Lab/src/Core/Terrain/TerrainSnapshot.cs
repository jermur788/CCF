namespace SitkaP1.Core.Terrain;

/// <summary>What a renderer needs to stand one tree on the ground: height, slope and the unit surface normal.</summary>
public readonly record struct TerrainTreeGrounding(double ElevationM, double SlopeDegrees, double NormalX, double NormalY, double NormalZ);

/// <summary>
/// Immutable, renderer-neutral terrain reading for 2D maps, Three.js draping and Unity. It holds no rendering types:
/// just the node grid (row-major, row 0 = south, +X east, +Z north), its summary and optional contours.
/// <see cref="SampleTreeGrounding"/> asks the source grid directly, so its answers are identical to the grid's own.
/// Every collection it exposes is a <see cref="TerrainReadOnlyList{T}"/>, so no caller can change the grid, the
/// contour list or any contour line through it.
/// </summary>
public sealed class TerrainSnapshot
{
    private readonly TerrainElevationGrid grid;

    private TerrainSnapshot(TerrainElevationGrid grid, TerrainSummary summary, TerrainReadOnlyList<TerrainContourLine>? contours, double? contourIntervalM)
    {
        this.grid = grid;
        Summary = summary;
        Contours = contours;
        ContourIntervalM = contourIntervalM;
    }

    public double OriginX => grid.OriginX;
    public double OriginZ => grid.OriginZ;
    public double CellSizeM => grid.CellSizeM;
    public int Cols => grid.Cols;
    public int Rows => grid.Rows;
    public bool IsFlat => grid.IsFlat;
    public TerrainReadOnlyList<double> ElevationsM => grid.ElevationsM;
    public TerrainSummary Summary { get; }

    /// <summary>Null unless contours were requested.</summary>
    public TerrainReadOnlyList<TerrainContourLine>? Contours { get; }

    public double? ContourIntervalM { get; }

    /// <summary>
    /// Builds a snapshot. Pass <paramref name="contourIntervalM"/> to include contours
    /// (see <see cref="TerrainContours.ExtractContours"/> for its limits).
    /// </summary>
    public static TerrainSnapshot FromGrid(
        TerrainElevationGrid grid, double? contourIntervalM = null, int majorEvery = 5,
        double steepThresholdDegrees = TerrainElevationGrid.DefaultSteepThresholdDegrees)
    {
        ArgumentNullException.ThrowIfNull(grid);
        var contours = contourIntervalM is double interval ? TerrainContours.ExtractContours(grid, interval, majorEvery) : null;
        return new TerrainSnapshot(grid, grid.Summarize(steepThresholdDegrees), contours, contourIntervalM);
    }

    /// <summary>Elevation, slope and normal at (x, z), clamped to the grid exactly like the grid's own queries.</summary>
    public TerrainTreeGrounding SampleTreeGrounding(double x, double z)
    {
        var gradient = grid.GetGradient(x, z);
        var normal = TerrainElevationGrid.NormalOf(gradient);
        return new TerrainTreeGrounding(
            grid.GetElevationM(x, z),
            TerrainElevationGrid.SlopeDegreesOf(gradient),
            normal.X,
            normal.Y,
            normal.Z);
    }
}
