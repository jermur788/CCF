namespace SitkaP1.Core.Terrain;

/// <summary>What the shape of the ground does with water at one cell, compared with typical ground on the same grid cell size.</summary>
public enum TerrainWaterPosition
{
    /// <summary>High ground that little water reaches: it drains drier.</summary>
    Shedding = -1,

    Typical = 0,

    /// <summary>A hollow or valley floor that water runs into: it stays moister.</summary>
    Gathering = 1,
}

/// <summary>
/// The site readings of one elevation grid, one per cell, all worked out from the ground shape alone: where water sheds and
/// gathers, how exposed or sheltered the ground is, and how much sun its slope faces. Pure, deterministic and immutable.
/// <para>
/// These are simplified terrain rules with [Calibration] thresholds, not measurements. They know nothing about soil, rock,
/// ditches or the land beyond the grid. What each reading does to trees or machines is decided elsewhere.
/// </para>
/// </summary>
public sealed class TerrainSiteAnalysis
{
    /// <summary>[Calibration] Radius of the surroundings a cell's height is compared with (metres).</summary>
    public const double PositionRadiusM = 20.0;

    /// <summary>[Calibration] Standing this far above (below) the surroundings' mean height is fully exposed (sheltered).</summary>
    public const double FullExposureM = 3.0;

    /// <summary>[Calibration] A cell sheds water when its wetness ratio is at most this and it stands above its surroundings.</summary>
    public const double SheddingMaxRatio = 60.0;

    /// <summary>[Calibration] The least height above the surroundings that counts as high ground for shedding (metres).</summary>
    public const double SheddingMinPositionM = 1.5;

    /// <summary>[Calibration] A cell gathers water when its wetness ratio is at least this and it lies in a hollow.</summary>
    public const double GatheringMinRatio = 600.0;

    /// <summary>[Calibration] The least <see cref="HollowDepthM"/> that counts as a hollow for gathering (metres).</summary>
    public const double GatheringMinDepthM = 0.25;

    /// <summary>[Calibration] Share of growing-season light that comes straight from the sun; the rest comes from the whole sky.</summary>
    public const double DirectSunShare = 0.4;

    /// <summary>[Calibration] Cotangent of the representative sun height, 50 degrees above the southern horizon.</summary>
    public const double SunHeightCotangent = 0.83909963117728;

    private readonly TerrainElevationGrid grid;
    private readonly double[] position;
    private readonly double[] hollowDepth;
    private readonly double[] sun;
    private readonly TerrainWaterPosition[] water;

    private TerrainSiteAnalysis(TerrainElevationGrid grid, TerrainDrainage drainage, double[] position, double[] hollowDepth,
        double[] sun, TerrainWaterPosition[] water)
    {
        this.grid = grid;
        Drainage = drainage;
        this.position = position;
        this.hollowDepth = hollowDepth;
        this.sun = sun;
        this.water = water;
    }

    public TerrainDrainage Drainage { get; }
    public int Cols => Drainage.Cols;
    public int Rows => Drainage.Rows;
    public int Count => Drainage.Count;

    /// <summary>
    /// The cell holding (x, z), clamped to the grid. A point on a shared border belongs to the cell to its east or north.
    /// </summary>
    public int CellAt(double x, double z)
    {
        if (!double.IsFinite(x) || !double.IsFinite(z)) throw new ArgumentException("terrain query coordinates must be finite numbers");
        int c = (int)Math.Clamp(Math.Floor((x - grid.OriginX) / grid.CellSizeM), 0.0, Cols - 1);
        int r = (int)Math.Clamp(Math.Floor((z - grid.OriginZ) / grid.CellSizeM), 0.0, Rows - 1);
        return r * Cols + c;
    }

    public double CentreX(int cell) => grid.OriginX + (cell % Cols + 0.5) * grid.CellSizeM;
    public double CentreZ(int cell) => grid.OriginZ + (cell / Cols + 0.5) * grid.CellSizeM;

    public TerrainWaterPosition WaterPosition(int cell) => water[cell];

    /// <summary>
    /// Height above (positive) or below (negative) the mean height of the cells within <see cref="PositionRadiusM"/>. Near the
    /// grid's edge only the ground inside the grid counts, so the top of a plain slope reads as high ground and its foot as low.
    /// </summary>
    public double PositionM(int cell) => position[cell];

    /// <summary>
    /// How far the cell lies below the middle of the straight lines joining opposite neighbours within
    /// <see cref="PositionRadiusM"/>, on average (negative on a ridge). Only pairs with both ends inside the grid count, so a
    /// plain slope reads zero right to its foot: the grid ending there is not evidence of a hollow.
    /// </summary>
    public double HollowDepthM(int cell) => hollowDepth[cell];

    /// <summary>-1 (fully sheltered) through 0 (typical) to +1 (fully exposed): <see cref="PositionM"/> over <see cref="FullExposureM"/>, clamped.</summary>
    public double Exposure(int cell) => Math.Clamp(position[cell] / FullExposureM, -1.0, 1.0);

    /// <summary>
    /// Growing-season light on this slope relative to level open ground (exactly 1 on level ground, above 1 facing south,
    /// below 1 facing north). It is about the way the slope faces only; shade from trees or from other hills is not included.
    /// </summary>
    public double SunFactor(int cell) => sun[cell];

    public static TerrainSiteAnalysis Analyse(TerrainElevationGrid grid)
    {
        var drainage = TerrainDrainage.Analyse(grid);
        int count = drainage.Count;
        var position = new double[count];
        var hollowDepth = new double[count];
        var sun = new double[count];
        var water = new TerrainWaterPosition[count];
        int reach = (int)Math.Floor(PositionRadiusM / grid.CellSizeM);
        double reachSquared = PositionRadiusM / grid.CellSizeM * (PositionRadiusM / grid.CellSizeM);
        for (int cell = 0; cell < count; cell++)
        {
            int c = cell % drainage.Cols, r = cell / drainage.Cols;
            // Summing height differences (not heights) keeps level ground at exactly zero.
            double height = drainage.ElevationM(cell), sum = 0.0, pairSum = 0.0;
            int near = 0, pairs = 0;
            for (int dr = -reach; dr <= reach; dr++)
            {
                if (r + dr < 0 || r + dr >= drainage.Rows) continue;
                for (int dc = -reach; dc <= reach; dc++)
                {
                    if (c + dc < 0 || c + dc >= drainage.Cols || dr * dr + dc * dc > reachSquared) continue;
                    double difference = height - drainage.ElevationM((r + dr) * drainage.Cols + c + dc);
                    sum += difference;
                    near++;
                    if (r - dr < 0 || r - dr >= drainage.Rows || c - dc < 0 || c - dc >= drainage.Cols) continue;
                    pairSum += difference; // the opposite neighbour is visited too, so both ends of the pair are counted
                    pairs++;
                }
            }
            position[cell] = sum / near;
            hollowDepth[cell] = 0.0 - pairSum / pairs;

            var normal = grid.GetSurfaceNormal(grid.OriginX + (c + 0.5) * grid.CellSizeM, grid.OriginZ + (r + 0.5) * grid.CellSizeM);
            // The sun stands to the south (-Z): the dot product of the normal with its direction, over the level-ground value.
            double direct = Math.Max(0.0, normal.Y - normal.Z * SunHeightCotangent);
            double sky = (1.0 + normal.Y) / 2.0;
            sun[cell] = 1.0 + DirectSunShare * (direct - 1.0) + (1.0 - DirectSunShare) * (sky - 1.0);

            double ratio = drainage.WetnessRatio(cell);
            water[cell] = ratio <= SheddingMaxRatio && position[cell] >= SheddingMinPositionM ? TerrainWaterPosition.Shedding
                : ratio >= GatheringMinRatio && hollowDepth[cell] >= GatheringMinDepthM ? TerrainWaterPosition.Gathering
                : TerrainWaterPosition.Typical;
        }
        return new TerrainSiteAnalysis(grid, drainage, position, hollowDepth, sun, water);
    }
}
