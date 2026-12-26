namespace SitkaP1.Core;

/// <summary>
/// Uniform-cell spatial index for 8 m Hegyi competition queries.
/// Uses a cell size strictly greater than 8.0 m (default 8.1 m) so every pair whose float32 distance
/// rounds to &lt;= 8.0 m lies in the 3x3 cell neighbourhood, and restores original tree array order before
/// float32 accumulation. A tree at a non-finite or very distant position is a candidate for every query, and a
/// woodland too spread out for the grid is scanned whole, so results are bit-identical to the brute-force scan in
/// <see cref="AnnualRules.Competition"/>.
/// </summary>
internal sealed class CompetitionSpatialGrid
{
    // Strictly greater than SpeciesProfile.Sitka.HegyiCutoffM (8.0f) so float32 rounding can never
    // place a pair with distance <= 8.0f two cells apart.
    internal const double DefaultCellSizeM = 8.1;

    // Far beyond any real woodland; at any cell size above 1 mm the cell index and its neighbours fit an int.
    private const float MaxGridCoordM = 1_000_000f;

    // A woodland of about 2 km x 2 km at 8.1 m cells.
    private const long MaxCells = 65_536;

    private static readonly float CutoffM = SpeciesProfile.Sitka.HegyiCutoffM;
    private static readonly float DistanceFloorM = SpeciesProfile.Sitka.HegyiDistanceFloorM;

    private readonly AnnualTree[]? trees;
    private readonly double cellSizeM;
    private readonly int minCx;
    private readonly int minCz;
    private readonly int cols;
    private readonly int rows;
    private readonly int[] cellStart;      // empty when no tree is in the grid
    private readonly int[] cellIndices;    // tree indices by cell, ascending within each cell
    private readonly int[] alwaysIndices;  // ascending; candidates of every query
    private readonly int indexedCount;

    /// <summary>Indexes the living trees of <paramref name="trees"/> by their array position.</summary>
    internal CompetitionSpatialGrid(AnnualTree[] trees, double cellSizeM = DefaultCellSizeM)
        : this(LivingIndices(trees), i => trees[i].XM, i => trees[i].ZM, cellSizeM)
    {
        this.trees = trees;
    }

    private CompetitionSpatialGrid(IReadOnlyList<int> indices, Func<int, float> xOf, Func<int, float> zOf, double cellSizeM)
    {
        if (!double.IsFinite(cellSizeM) || cellSizeM < 0.001)
            throw new ArgumentOutOfRangeException(nameof(cellSizeM));
        this.cellSizeM = cellSizeM;
        indexedCount = indices.Count;

        var inGrid = new List<(int Index, int Cx, int Cz)>(indices.Count);
        var always = new List<int>();
        int minX = int.MaxValue, maxX = int.MinValue;
        int minZ = int.MaxValue, maxZ = int.MinValue;
        foreach (int index in indices)
        {
            float x = xOf(index), z = zOf(index);
            if (!IsGridSafe(x, z))
            {
                always.Add(index);
                continue;
            }
            int cx = CellOf(x, cellSizeM), cz = CellOf(z, cellSizeM);
            minX = Math.Min(minX, cx);
            maxX = Math.Max(maxX, cx);
            minZ = Math.Min(minZ, cz);
            maxZ = Math.Max(maxZ, cz);
            inGrid.Add((index, cx, cz));
        }

        long spanX = (long)maxX - minX + 1;
        long spanZ = (long)maxZ - minZ + 1;
        if (inGrid.Count == 0 || spanX > MaxCells || spanZ > MaxCells || spanX * spanZ > MaxCells)
        {
            cellStart = Array.Empty<int>();
            cellIndices = Array.Empty<int>();
            alwaysIndices = indices.ToArray();
            return;
        }

        alwaysIndices = always.ToArray();
        minCx = minX;
        minCz = minZ;
        cols = (int)spanX;
        rows = (int)spanZ;
        cellStart = new int[cols * rows + 1];
        foreach (var (_, cx, cz) in inGrid) cellStart[(cz - minCz) * cols + (cx - minCx) + 1]++;
        for (int c = 0; c < cols * rows; c++) cellStart[c + 1] += cellStart[c];

        cellIndices = new int[inGrid.Count];
        var cursor = (int[])cellStart.Clone();
        foreach (var (index, cx, cz) in inGrid) cellIndices[cursor[(cz - minCz) * cols + (cx - minCx)]++] = index;
    }

    private static int[] LivingIndices(AnnualTree[] trees)
    {
        ArgumentNullException.ThrowIfNull(trees);
        var living = new List<int>(trees.Length);
        for (int i = 0; i < trees.Length; i++)
            if (trees[i].IsLiving) living.Add(i);
        return living.ToArray();
    }

    /// <summary>Indexes the given positions (ascending) of parallel coordinate arrays.</summary>
    internal static CompetitionSpatialGrid FromPositions(IReadOnlyList<int> sourceIndices, float[] xs, float[] zs,
        double cellSizeM = DefaultCellSizeM) => new(sourceIndices, i => xs[i], i => zs[i], cellSizeM);

    internal int LivingCount => indexedCount;

    /// <summary>False when no tree could be placed in a cell or the woodland is too spread out, so every query scans it whole.</summary>
    internal bool UsesCells => cellStart.Length > 0;

    internal (float Ci, int Neighbours) Competition(AnnualTree target, ref int[] scratch)
    {
        if (indexedCount == 0) return (0f, 0);
        if (!IsGridSafe(target.XM, target.ZM))
            return AnnualRules.Competition(target, trees!);

        int count = CollectSorted(target.XM, target.ZM, ref scratch);
        float ci = 0f;
        int neighbours = 0;
        float targetX = target.XM, targetZ = target.ZM;
        float targetDbh = MathF.Max(1f, target.DbhCm);
        string targetId = target.TreeId;
        var source = trees!;

        for (int k = 0; k < count; k++)
        {
            var tree = source[scratch[k]];
            if (tree.TreeId == targetId) continue;
            float dx = targetX - tree.XM;
            float dz = targetZ - tree.ZM;
            float distance = (float)Math.Sqrt(dx * dx + dz * dz);
            if (distance > CutoffM) continue;
            ci += (tree.DbhCm / targetDbh) / MathF.Max(DistanceFloorM, distance);
            neighbours++;
        }
        return (ci, neighbours);
    }

    internal (float Ci, int Neighbours, int CrossBorder) CompetitionWithCrossBorder(
        AnnualTree target, IReadOnlyDictionary<string, string> owner, ref int[] scratch)
    {
        if (indexedCount == 0) return (0f, 0, 0);
        string targetOwner = owner[target.TreeId];
        if (!IsGridSafe(target.XM, target.ZM))
        {
            var (fallbackCi, fallbackN) = AnnualRules.Competition(target, trees!);
            int fallbackCross = 0;
            foreach (var other in trees!)
            {
                if (!other.IsLiving || other.TreeId == target.TreeId || owner[other.TreeId] == targetOwner) continue;
                float dx = target.XM - other.XM;
                float dz = target.ZM - other.ZM;
                if ((float)Math.Sqrt(dx * dx + dz * dz) <= CutoffM) fallbackCross++;
            }
            return (fallbackCi, fallbackN, fallbackCross);
        }

        int count = CollectSorted(target.XM, target.ZM, ref scratch);
        float ci = 0f;
        int neighbours = 0;
        int crossBorder = 0;
        float targetX = target.XM, targetZ = target.ZM;
        float targetDbh = MathF.Max(1f, target.DbhCm);
        string targetId = target.TreeId;
        var source = trees!;

        for (int k = 0; k < count; k++)
        {
            var tree = source[scratch[k]];
            if (tree.TreeId == targetId) continue;
            float dx = targetX - tree.XM;
            float dz = targetZ - tree.ZM;
            float distance = (float)Math.Sqrt(dx * dx + dz * dz);
            if (distance > CutoffM) continue;
            ci += (tree.DbhCm / targetDbh) / MathF.Max(DistanceFloorM, distance);
            neighbours++;
            // The original cross-border test, stated its own way round: a NaN distance is a neighbour but not cross-border.
            if (distance <= CutoffM && owner[tree.TreeId] != targetOwner) crossBorder++;
        }
        return (ci, neighbours, crossBorder);
    }

    /// <summary>
    /// Collects all candidate indices in ascending index order for (xM, zM). Sets <paramref name="scanAll"/>
    /// when the query position is non-finite or outside the safe grid bound so callers fall back to a full scan.
    /// </summary>
    internal void CollectCandidateIndices(float xM, float zM, ref int[] scratch, out int count, out bool scanAll)
    {
        if (!IsGridSafe(xM, zM))
        {
            count = 0;
            scanAll = true;
            return;
        }
        scanAll = false;
        count = CollectSorted(xM, zM, ref scratch);
    }

    /// <summary>
    /// Single-target connected-woodland Hegyi CI without sorting the entire woodland: pre-filters living trees
    /// within the 8.1 m axis box, sorts only the surviving neighbours stably by ordinal TreeId (matching
    /// <see cref="CrownModel.Woodland"/>), and sums in the exact float32 order.
    /// </summary>
    internal static (float Ci, int Neighbours) CompetitionSingleTarget(AnnualTree target, IEnumerable<AnnualTree> trees)
    {
        if (!IsGridSafe(target.XM, target.ZM))
            return AnnualRules.Competition(target, CrownModel.Woodland(trees));

        float targetX = target.XM, targetZ = target.ZM;
        string targetId = target.TreeId;
        var nearby = new List<(AnnualTree Tree, float Distance, int Order)>();
        int order = 0;
        foreach (var tree in trees)
        {
            if (!tree.IsLiving) continue;
            int myOrder = order++;
            if (tree.TreeId == targetId) continue;
            if (!IsGridSafe(tree.XM, tree.ZM))
                return AnnualRules.Competition(target, CrownModel.Woodland(trees));
            if (Math.Abs((double)targetX - tree.XM) > DefaultCellSizeM ||
                Math.Abs((double)targetZ - tree.ZM) > DefaultCellSizeM)
                continue;
            float dx = targetX - tree.XM;
            float dz = targetZ - tree.ZM;
            float distance = (float)Math.Sqrt(dx * dx + dz * dz);
            if (distance > CutoffM) continue;
            nearby.Add((tree, distance, myOrder));
        }
        if (nearby.Count == 0) return (0f, 0);

        nearby.Sort((a, b) =>
        {
            int cmp = string.CompareOrdinal(a.Tree.TreeId, b.Tree.TreeId);
            return cmp != 0 ? cmp : a.Order.CompareTo(b.Order);
        });

        float ci = 0f;
        float targetDbh = MathF.Max(1f, target.DbhCm);
        for (int i = 0; i < nearby.Count; i++)
        {
            var (tree, distance, _) = nearby[i];
            ci += (tree.DbhCm / targetDbh) / MathF.Max(DistanceFloorM, distance);
        }
        return (ci, nearby.Count);
    }

    private int CollectSorted(float xM, float zM, ref int[] scratch)
    {
        int cx = CellOf(xM, cellSizeM);
        int cz = CellOf(zM, cellSizeM);
        int count = 0;

        if (UsesCells)
        {
            int r0 = Math.Max(0, cz - minCz - 1);
            int r1 = Math.Min(rows - 1, cz - minCz + 1);
            int c0 = Math.Max(0, cx - minCx - 1);
            int c1 = Math.Min(cols - 1, cx - minCx + 1);
            for (int r = r0; r <= r1; r++)
            {
                for (int c = c0; c <= c1; c++)
                {
                    int start = cellStart[r * cols + c];
                    int len = cellStart[r * cols + c + 1] - start;
                    if (len == 0) continue;
                    EnsureCapacity(ref scratch, count + len);
                    Array.Copy(cellIndices, start, scratch, count, len);
                    count += len;
                }
            }
        }

        if (alwaysIndices.Length > 0)
        {
            EnsureCapacity(ref scratch, count + alwaysIndices.Length);
            Array.Copy(alwaysIndices, 0, scratch, count, alwaysIndices.Length);
            count += alwaysIndices.Length;
        }

        if (count > 1) Array.Sort(scratch, 0, count);
        return count;
    }

    private static void EnsureCapacity(ref int[] buffer, int required)
    {
        if (buffer.Length >= required) return;
        int next = buffer.Length == 0 ? 64 : buffer.Length * 2;
        while (next < required) next *= 2;
        Array.Resize(ref buffer, next);
    }

    private static bool IsGridSafe(float x, float z) =>
        MathF.Abs(x) <= MaxGridCoordM && MathF.Abs(z) <= MaxGridCoordM; // false for NaN and infinity

    private static int CellOf(float coord, double cellSize) =>
        (int)Math.Floor((double)coord / cellSize);
}
