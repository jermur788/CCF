namespace SitkaP1.Core.Terrain;

/// <summary>A point on a contour line in local metres (+X east, +Z north).</summary>
public readonly record struct TerrainContourPoint(double X, double Z);

/// <summary>
/// One stitched contour polyline. A closed loop repeats its first point at the end (<see cref="IsClosed"/> is then
/// true). An open line ends on the grid boundary, or at a node that the level passes through (see
/// <see cref="TerrainContours"/>).
/// </summary>
public sealed class TerrainContourLine
{
    internal TerrainContourLine(double elevationM, bool isMajor, bool isClosed, TerrainContourPoint[] ownedPoints)
    {
        ElevationM = elevationM;
        IsMajor = isMajor;
        IsClosed = isClosed;
        Points = new TerrainReadOnlyList<TerrainContourPoint>(ownedPoints);
    }

    public double ElevationM { get; }
    public bool IsMajor { get; }
    public bool IsClosed { get; }

    /// <summary>The polyline's points; read-only, it cannot be cast to an array or list.</summary>
    public TerrainReadOnlyList<TerrainContourPoint> Points { get; }
}

/// <summary>
/// Deterministic marching-squares contour extraction over the node grid.
/// <para>
/// Levels are whole multiples of the interval: level k is at <c>k * intervalM</c> (computed exactly that way, and
/// reported as <see cref="TerrainContourLine.ElevationM"/>). Level k is major when k is divisible by
/// <c>majorEvery</c>, so 0 m is always major and negative levels work the same way.
/// </para>
/// <para>
/// Rules that keep the output clean:
/// <list type="bullet">
/// <item><b>One level test everywhere.</b> A node is on or above level k exactly when <c>k * intervalM &lt;= height</c>.
/// The crossing budget, the choice of levels and the per-cell case table all use this one comparison, so the budget
/// counts exactly the crossings the extraction creates. (Dividing the height by the interval instead can round the
/// other way: 4.3 / 0.1 is just under 43, while 43 * 0.1 is not above 4.3.) A node exactly on a level counts as on or
/// above it, so a level equal to the grid minimum produces nothing.</item>
/// <item>Ambiguous (saddle) cells are resolved with the cell-centre value (mean of the four corners): if the centre is
/// on or above the level, the two high corners are joined through the middle; otherwise the two low corners are.</item>
/// <item><b>Every segment is drawn exactly once.</b> Each crossing point is identified by where it is: a crossing that
/// falls on a node (the node lies on the level, or the crossing is closer to it than the coordinates can resolve) is that
/// node, and any other crossing is the point inside its grid edge. Neighbouring cells therefore produce the identical
/// point. Segments whose two ends are the same point are dropped, a segment produced by two cells (where the level runs exactly along a row or column of nodes) is kept once,
/// and the lines are then traced so that each remaining segment belongs to exactly one line. This replaces comparing
/// whole lines, which missed lines that share only part of their length.</item>
/// <item>Where a crossing falls on a node in this way, several segments can meet there. Lines then join or
/// stop at that node: an open line ends either on the grid boundary or at such a node (for example the end of a level
/// ridge crest, or a junction). A level ridge crest is drawn once, as the line where the ground meets the level.</item>
/// <item>Output order is fixed: by level; within a level, open lines first (each starting from the lowest-numbered free
/// end), then closed loops. At a junction a line continues to the lowest-numbered unused neighbour. Nodes are numbered
/// row-major from the south-west; points inside edges come after all nodes, horizontal edges before vertical ones.</item>
/// </list>
/// </para>
/// <para>
/// Cost: every call scans all N grid nodes, even when there is nothing to draw, and the cells too when at least one
/// level has nodes on both sides. The S segments found then cost O(S log S), because each
/// level's segments and points are sorted to fix the output order. Lines are never compared with each other, so many
/// separate loops do not make the cost quadratic.
/// </para>
/// </summary>
public static class TerrainContours
{
    public const double MinIntervalM = 0.01;
    public const int MaxLevels = 2000;

    /// <summary>
    /// Refuse before extraction when the lines would need more crossing points than this: one per grid edge per level
    /// crossing it, counted with the same level test as the extraction. The output never holds more than twice this
    /// many points (in practice about the same number), so the cap bounds memory at roughly 64 to 128 MiB of points.
    /// </summary>
    public const long MaxCrossings = 4_000_000;

    public static TerrainReadOnlyList<TerrainContourLine> ExtractContours(TerrainElevationGrid grid, double intervalM, int majorEvery = 5)
    {
        ArgumentNullException.ThrowIfNull(grid);
        if (!double.IsFinite(intervalM) || intervalM < MinIntervalM)
            throw new ArgumentOutOfRangeException(nameof(intervalM), TerrainElevationGrid.Invariant($"contour interval must be at least {MinIntervalM:R} m"));
        if (majorEvery < 1) throw new ArgumentOutOfRangeException(nameof(majorEvery), "majorEvery must be at least 1");

        long[] top = NodeLevels(grid, intervalM);
        long lowest = top.Min(), highest = top.Max();
        // Levels lowest+1 .. highest are the only ones with nodes on both sides.
        if (highest == lowest) return TerrainReadOnlyList<TerrainContourLine>.Empty;
        if (highest - lowest > MaxLevels)
            throw new ArgumentOutOfRangeException(nameof(intervalM), TerrainElevationGrid.Invariant(
                $"a {intervalM:R} m interval over this grid's relief would need {highest - lowest} contour levels (limit {MaxLevels})"));

        long crossings = CountCrossings(grid, top);
        if (crossings > MaxCrossings)
            throw new ArgumentOutOfRangeException(nameof(intervalM), TerrainElevationGrid.Invariant(
                $"a {intervalM:R} m interval would produce {crossings} contour crossing points (limit {MaxCrossings})"));

        var lines = new List<TerrainContourLine>();
        foreach (var (k, level) in CollectSegments(grid, intervalM, top))
        {
            double elevation = LevelElevation(k, intervalM) + 0.0;
            bool isMajor = k % majorEvery == 0;
            foreach (var (path, closed) in Trace(level.Segments))
            {
                var points = new TerrainContourPoint[path.Count];
                for (int i = 0; i < points.Length; i++) points[i] = PointOf(grid, path[i], level);
                lines.Add(new TerrainContourLine(elevation, isMajor, closed, points));
            }
        }
        return new TerrainReadOnlyList<TerrainContourLine>(lines.ToArray());
    }

    // ------------------------------------------------------------------ the single level test

    /// <summary>Height of level k. Every comparison against a level uses this exact value.</summary>
    internal static double LevelElevation(long k, double intervalM) => k * intervalM;

    /// <summary>
    /// The highest level k whose height <see cref="LevelElevation"/> is at or below <paramref name="heightM"/>: the node
    /// is on or above every level up to k and below every level above it. The division only gives a first guess;
    /// the answer is settled with the same multiplication the extraction uses.
    /// </summary>
    internal static long HighestLevelAtOrBelow(double heightM, double intervalM)
    {
        long k = (long)Math.Floor(heightM / intervalM);
        while (LevelElevation(k + 1, intervalM) <= heightM) k++;
        while (LevelElevation(k, intervalM) > heightM) k--;
        return k;
    }

    private static long[] NodeLevels(TerrainElevationGrid grid, double intervalM)
    {
        var heights = grid.ElevationsM;
        long[] top = new long[heights.Count];
        for (int i = 0; i < top.Length; i++) top[i] = HighestLevelAtOrBelow(heights[i], intervalM);
        return top;
    }

    /// <summary>
    /// Exact number of (grid edge, level) crossings the extraction will create, without building anything. An edge is
    /// crossed by level k when exactly one end is on or above it, i.e. by |top(a) - top(b)| levels.
    /// </summary>
    internal static long EstimateCrossings(TerrainElevationGrid grid, double intervalM)
    {
        ArgumentNullException.ThrowIfNull(grid);
        return CountCrossings(grid, NodeLevels(grid, intervalM));
    }

    private static long CountCrossings(TerrainElevationGrid grid, long[] top)
    {
        long total = 0;
        int cols = grid.Cols, rows = grid.Rows;
        for (int r = 0; r < rows; r++)
        {
            for (int c = 0; c < cols; c++)
            {
                int i = r * cols + c;
                if (c + 1 < cols) total += Math.Abs(top[i] - top[i + 1]);
                if (r + 1 < rows) total += Math.Abs(top[i] - top[i + cols]);
            }
        }
        return total;
    }

    // ------------------------------------------------------------------ marching squares

    /// <summary>The segments of one level, as pairs of point ids, and the positions of its points inside edges.</summary>
    private sealed class LevelSegments
    {
        public readonly List<(long A, long B)> Segments = new();
        public readonly Dictionary<long, TerrainContourPoint> EdgePoints = new();
    }

    // Edge ids: horizontal edge (c,r)-(c+1,r) is r*(cols-1)+c; vertical edge (c,r)-(c,r+1) follows all horizontals.
    // Point ids: a node is its row-major index; a point inside edge e is nodeCount + e.
    private static int HorizontalEdge(TerrainElevationGrid g, int c, int r) => r * (g.Cols - 1) + c;
    private static int VerticalEdge(TerrainElevationGrid g, int c, int r) => g.Rows * (g.Cols - 1) + r * g.Cols + c;

    private static SortedDictionary<long, LevelSegments> CollectSegments(TerrainElevationGrid grid, double intervalM, long[] top)
    {
        var heights = grid.ElevationsM;
        int cols = grid.Cols;
        var byLevel = new SortedDictionary<long, LevelSegments>();
        for (int r = 0; r < grid.Rows - 1; r++)
        {
            for (int c = 0; c < cols - 1; c++)
            {
                int iSw = r * cols + c, iSe = iSw + 1, iNw = iSw + cols, iNe = iNw + 1;
                long kLow = Math.Min(Math.Min(top[iSw], top[iSe]), Math.Min(top[iNw], top[iNe]));
                long kHigh = Math.Max(Math.Max(top[iSw], top[iSe]), Math.Max(top[iNw], top[iNe]));
                int south = HorizontalEdge(grid, c, r), north = HorizontalEdge(grid, c, r + 1);
                int west = VerticalEdge(grid, c, r), east = VerticalEdge(grid, c + 1, r);

                // Only levels kLow+1 .. kHigh have corners on both sides of them in this cell.
                for (long k = kLow + 1; k <= kHigh; k++)
                {
                    double level = LevelElevation(k, intervalM);
                    int mask = (top[iSw] >= k ? 1 : 0) | (top[iSe] >= k ? 2 : 0) | (top[iNe] >= k ? 4 : 0) | (top[iNw] >= k ? 8 : 0);
                    if (!byLevel.TryGetValue(k, out var segs)) byLevel[k] = segs = new LevelSegments();

                    long S() => Crossing(grid, south, iSw, iSe, true, level, segs);
                    long N() => Crossing(grid, north, iNw, iNe, true, level, segs);
                    long W() => Crossing(grid, west, iSw, iNw, false, level, segs);
                    long E() => Crossing(grid, east, iSe, iNe, false, level, segs);

                    switch (mask)
                    {
                        case 1: case 14: Add(segs, S(), W()); break;
                        case 2: case 13: Add(segs, S(), E()); break;
                        case 3: case 12: Add(segs, W(), E()); break;
                        case 4: case 11: Add(segs, N(), E()); break;
                        case 6: case 9: Add(segs, S(), N()); break;
                        case 7: case 8: Add(segs, W(), N()); break;
                        case 5:
                        case 10:
                            bool centreHigh = (heights[iSw] + heights[iSe] + heights[iNe] + heights[iNw]) / 4.0 >= level;
                            // mask 5 = SW and NE high. Joining the high corners means cutting off the low corners (SE, NW).
                            bool cutSeAndNw = (mask == 5) == centreHigh;
                            if (cutSeAndNw) { Add(segs, S(), E()); Add(segs, W(), N()); }
                            else { Add(segs, S(), W()); Add(segs, N(), E()); }
                            break;
                    }
                }
            }
        }
        return byLevel;
    }

    private static void Add(LevelSegments segs, long a, long b)
    {
        // Both ends on the same node: the segment has no length.
        if (a == b) return;
        segs.Segments.Add(a < b ? (a, b) : (b, a));
    }

    /// <summary>
    /// The point id where a level crosses an edge from node n0 to node n1 (exactly one of them is on or above it).
    /// The position is interpolated between the two node positions exactly as NodeX/NodeZ give them; when it lands on
    /// either node (the node lies on the level, or the crossing is closer to it than the coordinates can resolve) the
    /// crossing IS that node, so equal positions always share one id.
    /// </summary>
    private static long Crossing(TerrainElevationGrid g, int edge, int n0, int n1, bool horizontal, double level, LevelSegments segs)
    {
        double a = g.ElevationsM[n0], b = g.ElevationsM[n1];
        double t = (level - a) / (b - a);
        if (t <= 0.0) return n0;
        if (t >= 1.0) return n1;
        int c0 = n0 % g.Cols, r0 = n0 / g.Cols;
        TerrainContourPoint p;
        if (horizontal)
        {
            double x0 = g.NodeX(c0), x1 = g.NodeX(c0 + 1);
            double x = x0 + t * (x1 - x0);
            if (x <= x0) return n0;
            if (x >= x1) return n1;
            p = new TerrainContourPoint(x, g.NodeZ(r0));
        }
        else
        {
            double z0 = g.NodeZ(r0), z1 = g.NodeZ(r0 + 1);
            double z = z0 + t * (z1 - z0);
            if (z <= z0) return n0;
            if (z >= z1) return n1;
            p = new TerrainContourPoint(g.NodeX(c0), z);
        }
        long id = (long)g.Cols * g.Rows + edge;
        segs.EdgePoints[id] = p;
        return id;
    }

    private static TerrainContourPoint PointOf(TerrainElevationGrid g, long id, LevelSegments level)
    {
        long nodeCount = (long)g.Cols * g.Rows;
        if (id >= nodeCount) return level.EdgePoints[id];
        int c = (int)(id % g.Cols), r = (int)(id / g.Cols);
        return new TerrainContourPoint(g.NodeX(c), g.NodeZ(r));
    }

    // ------------------------------------------------------------------ tracing lines

    private sealed class Vertex
    {
        public readonly List<(long Other, int Segment)> Links = new();
        public int Unused;
    }

    /// <summary>
    /// Splits one level's segments into polylines that use every distinct segment exactly once. Lines start at points
    /// with an odd number of unused segments (grid-boundary ends and some on-level nodes); once none are left, every
    /// remaining point has an even number, so the rest form closed loops.
    /// </summary>
    private static IEnumerable<(List<long> Path, bool Closed)> Trace(List<(long A, long B)> raw)
    {
        // Sort and keep each segment once: two cells give the same segment where the level runs along nodes.
        raw.Sort();
        var segments = new List<(long A, long B)>(raw.Count);
        foreach (var s in raw)
        {
            if (segments.Count == 0 || segments[^1] != s) segments.Add(s);
        }

        var vertices = new Dictionary<long, Vertex>();
        Vertex VertexOf(long id)
        {
            if (!vertices.TryGetValue(id, out var v)) vertices[id] = v = new Vertex();
            return v;
        }
        for (int i = 0; i < segments.Count; i++)
        {
            var (a, b) = segments[i];
            var va = VertexOf(a);
            var vb = VertexOf(b);
            va.Links.Add((b, i));
            vb.Links.Add((a, i));
            va.Unused++;
            vb.Unused++;
        }
        foreach (var v in vertices.Values) v.Links.Sort();
        var order = vertices.Keys.OrderBy(id => id).ToList();
        bool[] used = new bool[segments.Count];

        List<long> Walk(long start)
        {
            var path = new List<long> { start };
            long current = start;
            while (true)
            {
                var v = vertices[current];
                int pick = -1;
                for (int i = 0; i < v.Links.Count; i++)
                {
                    if (!used[v.Links[i].Segment]) { pick = i; break; }
                }
                if (pick < 0) return path;
                var (next, segment) = v.Links[pick];
                used[segment] = true;
                v.Unused--;
                vertices[next].Unused--;
                path.Add(next);
                current = next;
            }
        }

        // Open lines: a walk from a point with an odd number of unused segments can only stop at another such point.
        foreach (long id in order)
        {
            while (vertices[id].Unused % 2 == 1) yield return (Walk(id), false);
        }
        // Every point now has an even number of unused segments, so each walk returns to where it began.
        foreach (long id in order)
        {
            while (vertices[id].Unused > 0) yield return (Walk(id), true);
        }
    }
}
