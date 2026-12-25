namespace SitkaP1.Core.Terrain;

/// <summary>
/// Where water runs over one elevation grid, worked out per cell (the square between four nodes; its height is their mean).
/// Pure, deterministic and immutable: only basic IEEE arithmetic, no maths-library calls and no hash or thread ordering.
/// <para>
/// Rules, in order:
/// <list type="number">
/// <item><b>Edges.</b> Water may leave the grid at any outer cell. Nothing is known about the land beyond, so no water ever
/// arrives from outside: a small stand grid has no upslope catchment beyond its own boundary.</item>
/// <item><b>Pits.</b> Every pit is filled to the lowest level at which it spills (a priority flood from the outer cells).
/// Cells are taken in order of (level, row-major index), so equal levels always resolve the same way.</item>
/// <item><b>Slopes.</b> A cell shares its water among every strictly lower neighbour of the filled surface, in proportion to
/// gradient times shared contour length. Equal neighbours therefore get equal shares and need no tie-break.</item>
/// <item><b>Flats and filled pits.</b> A cell with no strictly lower neighbour drains to the neighbour it was flooded from,
/// which always leads to the edge. An outer cell with no strictly lower neighbour drains off the grid.</item>
/// </list>
/// Each receiver is flooded before its donor, so the routes can never form a loop.
/// </para>
/// </summary>
public sealed class TerrainDrainage
{
    /// <summary><see cref="MainReceiver"/> of a cell whose water leaves the grid.</summary>
    public const int LeavesGrid = -1;

    /// <summary>Gradient floor of the wetness ratio (2 %), so level ground has a large but finite ratio.</summary>
    public const double MinGradient = 0.02;

    // The eight neighbours in the fixed order S, W, E, N, SW, SE, NW, NE (row 0 is south). The first four share a longer side.
    private static readonly int[] StepCol = { 0, -1, 1, 0, -1, 1, -1, 1 };
    private static readonly int[] StepRow = { -1, 0, 0, 1, -1, -1, 1, 1 };
    private const int SideNeighbours = 4;
    private const double DiagonalDistance = 1.4142135623730951; // in cells
    private const double SideContour = 0.5;                      // contour length shared with a side neighbour, in cells
    private const double DiagonalContour = 0.35355339059327379;  // and with a corner neighbour

    private readonly double[] elevation;
    private readonly double[] filled;
    private readonly double[] upslopeArea;
    private readonly double[] wetness;
    private readonly int[] mainReceiver;

    private TerrainDrainage(int cols, int rows, double[] elevation, double[] filled, double[] upslopeArea, double[] wetness, int[] mainReceiver)
    {
        Cols = cols;
        Rows = rows;
        this.elevation = elevation;
        this.filled = filled;
        this.upslopeArea = upslopeArea;
        this.wetness = wetness;
        this.mainReceiver = mainReceiver;
    }

    /// <summary>Cells east-west (one fewer than the grid's nodes).</summary>
    public int Cols { get; }

    /// <summary>Cells south-north.</summary>
    public int Rows { get; }

    public int Count => elevation.Length;

    /// <summary>Mean height of the cell's four nodes. All cell indices are row-major with row 0 = south.</summary>
    public double ElevationM(int cell) => elevation[cell];

    /// <summary>True when the cell lies in a pit that fills before it spills.</summary>
    public bool IsInPit(int cell) => filled[cell] > elevation[cell];

    /// <summary>Ground inside the grid that drains through this cell, itself included.</summary>
    public double UpslopeAreaM2(int cell) => upslopeArea[cell];

    /// <summary>
    /// a / tan(slope): upslope area per metre of contour over the local gradient. Its natural logarithm is the usual
    /// topographic wetness index; the plain ratio orders cells the same way without a maths-library logarithm.
    /// </summary>
    public double WetnessRatio(int cell) => wetness[cell];

    /// <summary>The cell that gets the largest share (first in the fixed neighbour order when equal), or <see cref="LeavesGrid"/>.</summary>
    public int MainReceiver(int cell) => mainReceiver[cell];

    public static TerrainDrainage Analyse(TerrainElevationGrid grid)
    {
        ArgumentNullException.ThrowIfNull(grid);
        int cols = grid.Cols - 1, rows = grid.Rows - 1, count = cols * rows;
        var elevation = new double[count];
        for (int r = 0; r < rows; r++)
            for (int c = 0; c < cols; c++)
                elevation[r * cols + c] = (grid.GetNodeElevationM(c, r) + grid.GetNodeElevationM(c + 1, r) +
                    grid.GetNodeElevationM(c, r + 1) + grid.GetNodeElevationM(c + 1, r + 1)) * 0.25;

        // Fill pits from the outer cells inwards. floodedFrom always points one step nearer the edge.
        var filled = (double[])elevation.Clone();
        var floodedFrom = new int[count];
        var seen = new bool[count];
        var order = new List<int>(count);
        var queue = new PriorityQueue<int, (double Level, int Cell)>();
        for (int cell = 0; cell < count; cell++)
        {
            int c = cell % cols, r = cell / cols;
            if (c > 0 && c < cols - 1 && r > 0 && r < rows - 1) continue;
            floodedFrom[cell] = LeavesGrid;
            seen[cell] = true;
            queue.Enqueue(cell, (filled[cell], cell));
        }
        while (queue.TryDequeue(out int cell, out _))
        {
            order.Add(cell);
            for (int n = 0; n < StepCol.Length; n++)
            {
                int next = Neighbour(cell, n, cols, rows);
                if (next < 0 || seen[next]) continue;
                seen[next] = true;
                floodedFrom[next] = cell;
                filled[next] = Math.Max(elevation[next], filled[cell]);
                queue.Enqueue(next, (filled[next], next));
            }
        }

        // Pass the water down, last flooded (highest) cell first.
        double cellSize = grid.CellSizeM;
        var area = new double[count];
        Array.Fill(area, cellSize * cellSize);
        var main = new int[count];
        var share = new double[StepCol.Length];
        for (int i = order.Count - 1; i >= 0; i--)
        {
            int cell = order[i];
            double total = 0.0, largest = 0.0;
            main[cell] = floodedFrom[cell];
            for (int n = 0; n < share.Length; n++)
            {
                share[n] = 0.0;
                int next = Neighbour(cell, n, cols, rows);
                if (next < 0 || !(filled[next] < filled[cell])) continue;
                double drop = filled[cell] - filled[next];
                share[n] = n < SideNeighbours ? drop * SideContour : drop / DiagonalDistance * DiagonalContour;
                total += share[n];
                if (share[n] > largest) { largest = share[n]; main[cell] = next; }
            }
            if (total > 0.0)
            {
                for (int n = 0; n < share.Length; n++)
                    if (share[n] > 0.0) area[Neighbour(cell, n, cols, rows)] += area[cell] * (share[n] / total);
            }
            else if (floodedFrom[cell] != LeavesGrid)
                area[floodedFrom[cell]] += area[cell];
        }

        var wetness = new double[count];
        for (int cell = 0; cell < count; cell++)
        {
            // Water stands level in a pit, whatever the slope of its sides.
            double gradient = filled[cell] > elevation[cell] ? 0.0 : TerrainElevationGrid.GradientMagnitude(grid.GetGradient(
                grid.OriginX + (cell % cols + 0.5) * cellSize, grid.OriginZ + (cell / cols + 0.5) * cellSize));
            wetness[cell] = area[cell] / cellSize / Math.Max(MinGradient, gradient);
        }
        return new TerrainDrainage(cols, rows, elevation, filled, area, wetness, main);
    }

    private static int Neighbour(int cell, int n, int cols, int rows)
    {
        int c = cell % cols + StepCol[n], r = cell / cols + StepRow[n];
        return c < 0 || c >= cols || r < 0 || r >= rows ? -1 : r * cols + c;
    }
}
