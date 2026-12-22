using System.Collections.ObjectModel;

namespace SitkaP1.Core.Terrain;

/// <summary>A point on a contour line in local metres (+X east, +Z north).</summary>
public readonly record struct TerrainContourPoint(double X, double Z);

/// <summary>
/// One stitched contour polyline. A closed loop repeats its first point at the end
/// (<see cref="IsClosed"/> is then true); an open line starts and ends on the grid boundary.
/// </summary>
public sealed class TerrainContourLine
{
    internal TerrainContourLine(double elevationM, bool isMajor, bool isClosed, TerrainContourPoint[] points)
    {
        ElevationM = elevationM;
        IsMajor = isMajor;
        IsClosed = isClosed;
        Points = Array.AsReadOnly(points);
    }

    public double ElevationM { get; }
    public bool IsMajor { get; }
    public bool IsClosed { get; }
    public ReadOnlyCollection<TerrainContourPoint> Points { get; }
}

/// <summary>
/// Deterministic marching-squares contour extraction over the node grid.
/// <para>
/// Levels are whole multiples of the interval, <c>k x intervalM</c>; level k is major when k is divisible by
/// <c>majorEvery</c> (so 0 m is always major, and negative levels work the same way).
/// </para>
/// <para>
/// Rules that keep the output clean:
/// <list type="bullet">
/// <item>A node exactly on a level counts as ABOVE it. Every node is therefore strictly on one side, so lines never
/// branch, and a level equal to the grid minimum produces nothing.</item>
/// <item>Ambiguous (saddle) cells are resolved with the cell-centre value (mean of the four corners): if the centre is
/// on or above the level, the two high corners are joined through the middle; otherwise the two low corners are.</item>
/// <item>Crossing points are computed once per grid edge and segments are stitched by edge identity, not by comparing
/// coordinates, so neighbouring cells always share the identical point. Where a line runs exactly through nodes, the
/// resulting repeated points and there-and-back spikes are removed, lines that collapse to a single point are dropped,
/// and a line identical to one already found at the same level is dropped. Separate lines can still touch where the
/// ground lies exactly on the level along a ridge, because that is where the level really is.</item>
/// <item>Output order is fixed: by level, then open lines (from the lower edge id end), then closed loops.</item>
/// </list>
/// </para>
/// </summary>
public static class TerrainContours
{
    public const double MinIntervalM = 0.01;
    public const int MaxLevels = 2000;

    /// <summary>Refuse before extraction when the lines would hold more points than this (about 64 MiB of points).</summary>
    public const long MaxTotalPoints = 4_000_000;

    public static IReadOnlyList<TerrainContourLine> ExtractContours(TerrainElevationGrid grid, double intervalM, int majorEvery = 5)
    {
        ArgumentNullException.ThrowIfNull(grid);
        if (!double.IsFinite(intervalM) || intervalM < MinIntervalM)
            throw new ArgumentOutOfRangeException(nameof(intervalM), TerrainElevationGrid.Invariant($"contour interval must be at least {MinIntervalM:R} m"));
        if (majorEvery < 1) throw new ArgumentOutOfRangeException(nameof(majorEvery), "majorEvery must be at least 1");

        var heights = grid.ElevationsM;
        double min = heights.Min(), max = heights.Max();
        if (min == max) return Array.Empty<TerrainContourLine>();

        long firstLevel = (long)Math.Floor(min / intervalM);
        long lastLevel = (long)Math.Ceiling(max / intervalM);
        if (lastLevel - firstLevel + 1 > MaxLevels)
            throw new ArgumentOutOfRangeException(nameof(intervalM), TerrainElevationGrid.Invariant(
                $"a {intervalM:R} m interval over {max - min:R} m of relief would need more than {MaxLevels} contour levels"));

        long estimate = EstimateCrossings(grid, intervalM);
        if (estimate > MaxTotalPoints)
            throw new ArgumentOutOfRangeException(nameof(intervalM), TerrainElevationGrid.Invariant(
                $"a {intervalM:R} m interval would produce about {estimate} contour points (limit {MaxTotalPoints})"));

        var segmentsByLevel = CollectSegments(grid, intervalM);
        var lines = new List<TerrainContourLine>();
        foreach (var (level, segments) in segmentsByLevel)
        {
            double elevation = level * intervalM;
            bool isMajor = level % majorEvery == 0;
            var kept = new List<TerrainContourPoint[]>();
            foreach (var (edges, closed) in Stitch(segments))
            {
                var points = Clean(edges.Select(e => CrossingPoint(grid, e, elevation)).ToList(), closed);
                if (points is null || kept.Any(other => SameLine(other, points))) continue;
                kept.Add(points);
                lines.Add(new TerrainContourLine(elevation + 0.0, isMajor, closed, points));
            }
        }
        return lines.AsReadOnly();
    }

    /// <summary>
    /// Counts crossing points (levels crossed per grid edge, so roughly the points the lines will hold) without
    /// allocating any lines. A level L crosses an edge when exactly one end is at or above L, i.e. L is in (low, high].
    /// </summary>
    private static long EstimateCrossings(TerrainElevationGrid grid, double intervalM)
    {
        long total = 0;
        for (int r = 0; r < grid.Rows; r++)
        {
            for (int c = 0; c < grid.Cols; c++)
            {
                double h = grid.GetNodeElevationM(c, r);
                if (c + 1 < grid.Cols) total += LevelsBetween(h, grid.GetNodeElevationM(c + 1, r), intervalM);
                if (r + 1 < grid.Rows) total += LevelsBetween(h, grid.GetNodeElevationM(c, r + 1), intervalM);
            }
        }
        return total;
    }

    private static long LevelsBetween(double a, double b, double intervalM) =>
        Math.Abs((long)Math.Floor(a / intervalM) - (long)Math.Floor(b / intervalM));

    // ------------------------------------------------------------------ marching squares

    // Edge ids: horizontal edge (c,r)-(c+1,r) is r*(cols-1)+c; vertical edge (c,r)-(c,r+1) follows all horizontals.
    private static int HorizontalEdge(TerrainElevationGrid g, int c, int r) => r * (g.Cols - 1) + c;
    private static int VerticalEdge(TerrainElevationGrid g, int c, int r) => g.Rows * (g.Cols - 1) + r * g.Cols + c;

    private static SortedDictionary<long, List<(int A, int B)>> CollectSegments(TerrainElevationGrid grid, double intervalM)
    {
        var byLevel = new SortedDictionary<long, List<(int, int)>>();
        for (int r = 0; r < grid.Rows - 1; r++)
        {
            for (int c = 0; c < grid.Cols - 1; c++)
            {
                double sw = grid.GetNodeElevationM(c, r), se = grid.GetNodeElevationM(c + 1, r);
                double nw = grid.GetNodeElevationM(c, r + 1), ne = grid.GetNodeElevationM(c + 1, r + 1);
                double lo = Math.Min(Math.Min(sw, se), Math.Min(nw, ne));
                double hi = Math.Max(Math.Max(sw, se), Math.Max(nw, ne));
                if (lo == hi) continue;

                int south = HorizontalEdge(grid, c, r), north = HorizontalEdge(grid, c, r + 1);
                int west = VerticalEdge(grid, c, r), east = VerticalEdge(grid, c + 1, r);

                // Only levels inside this cell's height range can cross it.
                for (long k = (long)Math.Floor(lo / intervalM); k <= (long)Math.Ceiling(hi / intervalM); k++)
                {
                    double level = k * intervalM;
                    int mask = (sw >= level ? 1 : 0) | (se >= level ? 2 : 0) | (ne >= level ? 4 : 0) | (nw >= level ? 8 : 0);
                    if (mask is 0 or 15) continue;
                    if (!byLevel.TryGetValue(k, out var list)) byLevel[k] = list = new List<(int, int)>();
                    switch (mask)
                    {
                        case 1: case 14: list.Add((south, west)); break;
                        case 2: case 13: list.Add((south, east)); break;
                        case 3: case 12: list.Add((west, east)); break;
                        case 4: case 11: list.Add((north, east)); break;
                        case 6: case 9: list.Add((south, north)); break;
                        case 7: case 8: list.Add((west, north)); break;
                        case 5:
                        case 10:
                            bool centreHigh = (sw + se + ne + nw) / 4.0 >= level;
                            // mask 5 = SW and NE high. Joining the high corners means cutting off the low corners (SE, NW).
                            bool cutSeAndNw = (mask == 5) == centreHigh;
                            if (cutSeAndNw) { list.Add((south, east)); list.Add((west, north)); }
                            else { list.Add((south, west)); list.Add((north, east)); }
                            break;
                    }
                }
            }
        }
        return byLevel;
    }

    /// <summary>Joins segments that share an edge into polylines, in a fixed order.</summary>
    private static IEnumerable<(List<int> Edges, bool Closed)> Stitch(List<(int A, int B)> segments)
    {
        // Each crossed edge is shared by at most two cells, so it has at most two neighbours.
        var neighbours = new Dictionary<int, (int First, int Second)>();
        void Link(int from, int to)
        {
            if (neighbours.TryGetValue(from, out var n)) neighbours[from] = (n.First, to);
            else neighbours[from] = (to, -1);
        }
        foreach (var (a, b) in segments)
        {
            Link(a, b);
            Link(b, a);
        }

        var visited = new HashSet<int>();
        var ordered = neighbours.Keys.OrderBy(e => e).ToList();

        // Open lines first: they start at an edge with only one neighbour (the grid boundary).
        foreach (int start in ordered)
        {
            if (visited.Contains(start) || neighbours[start].Second != -1) continue;
            yield return (Walk(start, neighbours, visited), false);
        }
        // Whatever is left forms closed loops.
        foreach (int start in ordered)
        {
            if (visited.Contains(start)) continue;
            var loop = Walk(start, neighbours, visited);
            loop.Add(start);
            yield return (loop, true);
        }
    }

    private static List<int> Walk(int start, Dictionary<int, (int First, int Second)> neighbours, HashSet<int> visited)
    {
        var path = new List<int> { start };
        visited.Add(start);
        int current = start;
        while (true)
        {
            var (first, second) = neighbours[current];
            int next = !visited.Contains(first) ? first : (second != -1 && !visited.Contains(second) ? second : -1);
            if (next == -1) return path;
            path.Add(next);
            visited.Add(next);
            current = next;
        }
    }

    private static TerrainContourPoint CrossingPoint(TerrainElevationGrid g, int edge, double level)
    {
        int horizontalCount = g.Rows * (g.Cols - 1);
        int c0, r0, c1, r1;
        if (edge < horizontalCount)
        {
            r0 = r1 = edge / (g.Cols - 1);
            c0 = edge - r0 * (g.Cols - 1);
            c1 = c0 + 1;
        }
        else
        {
            int v = edge - horizontalCount;
            r0 = v / g.Cols;
            c0 = c1 = v - r0 * g.Cols;
            r1 = r0 + 1;
        }
        double a = g.GetNodeElevationM(c0, r0), b = g.GetNodeElevationM(c1, r1);
        double t = (level - a) / (b - a);
        // Exact node coordinates at t = 0 or 1, so a line through a node gives bit-identical points from every cell.
        if (t <= 0.0) return new TerrainContourPoint(g.NodeX(c0), g.NodeZ(r0));
        if (t >= 1.0) return new TerrainContourPoint(g.NodeX(c1), g.NodeZ(r1));
        return c0 == c1
            ? new TerrainContourPoint(g.NodeX(c0), g.NodeZ(r0) + t * g.CellSizeM)
            : new TerrainContourPoint(g.NodeX(c0) + t * g.CellSizeM, g.NodeZ(r0));
    }

    /// <summary>
    /// True when two lines have identical points, forwards or backwards. This happens only when a one-node-wide ridge
    /// lies exactly on the level, which gives the same line from the cells on either side.
    /// </summary>
    private static bool SameLine(TerrainContourPoint[] a, TerrainContourPoint[] b)
    {
        if (a.Length != b.Length) return false;
        bool forwards = true, backwards = true;
        for (int i = 0; i < a.Length && (forwards || backwards); i++)
        {
            forwards &= a[i] == b[i];
            backwards &= a[i] == b[a.Length - 1 - i];
        }
        return forwards || backwards;
    }

    /// <summary>
    /// Removes repeated points and there-and-back spikes (both only arise where a line runs exactly through nodes).
    /// Returns null when nothing with length is left.
    /// </summary>
    private static TerrainContourPoint[]? Clean(List<TerrainContourPoint> points, bool closed)
    {
        if (closed) points.RemoveAt(points.Count - 1);
        var kept = new List<TerrainContourPoint>(points.Count);
        foreach (var p in points)
        {
            if (kept.Count > 0 && kept[^1] == p) continue;
            if (kept.Count > 1 && kept[^2] == p) { kept.RemoveAt(kept.Count - 1); continue; }
            kept.Add(p);
        }
        if (closed)
        {
            // The same clean-up across the join between the last and first point.
            while (kept.Count >= 3)
            {
                if (kept[^1] == kept[0]) kept.RemoveAt(kept.Count - 1);
                else if (kept[^1] == kept[1]) { kept.RemoveAt(0); kept.RemoveAt(kept.Count - 1); }
                else if (kept[^2] == kept[0]) { kept.RemoveAt(kept.Count - 1); kept.RemoveAt(kept.Count - 1); }
                else break;
            }
            if (kept.Count < 3) return null;
            kept.Add(kept[0]);
            return kept.ToArray();
        }
        return kept.Count >= 2 ? kept.ToArray() : null;
    }
}
