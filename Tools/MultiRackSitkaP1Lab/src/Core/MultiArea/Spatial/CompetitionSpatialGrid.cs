namespace SitkaP1.Core;

/// <summary>
/// Uniform-cell spatial index for 8 m Hegyi competition queries.
/// Uses a cell size strictly greater than 8.0 m (default 8.1 m) so every pair whose float32 distance
/// rounds to &lt;= 8.0 m lies in the 3x3 cell neighbourhood, restores original tree array order before
/// float32 accumulation, and keeps non-finite or very large coordinates in an overflow fallback list
/// so results are bit-identical to the brute-force scan in <see cref="AnnualRules.Competition"/>.
/// </summary>
internal sealed class CompetitionSpatialGrid
{
    // Strictly greater than SpeciesProfile.Sitka.HegyiCutoffM (8.0f) so float32 rounding can never
    // place a pair with distance <= 8.0f two cells apart.
    internal const double DefaultCellSizeM = 8.1;

    // Coordinates above this bound (or non-finite) use the overflow list / brute-force fallback so
    // Math.Floor(coord / cellSize) can never overflow int32 or lose double integer precision.
    private const double MaxGridCoordM = 1e9;

    // Stands up to ~2 km x 2 km at 8.1 m cells use a flat CSR array with zero dictionary overhead.
    private const long MaxDenseCells = 65_536;

    private static readonly float CutoffM = SpeciesProfile.Sitka.HegyiCutoffM;
    private static readonly float DistanceFloorM = SpeciesProfile.Sitka.HegyiDistanceFloorM;

    private readonly AnnualTree[]? trees;
    private readonly double cellSizeM;
    private readonly int minCx;
    private readonly int minCz;
    private readonly int cols;
    private readonly int rows;
    private readonly int[]? denseCellStart;
    private readonly Dictionary<(int Cx, int Cz), (int Start, int Count)>? sparseCells;
    private readonly int[] sortedIndices;
    private readonly int[] overflowIndices;
    private readonly int indexedCount;

    internal CompetitionSpatialGrid(AnnualTree[] trees, double cellSizeM = DefaultCellSizeM)
    {
        ArgumentNullException.ThrowIfNull(trees);
        if (!double.IsFinite(cellSizeM) || cellSizeM <= 0.0)
            throw new ArgumentOutOfRangeException(nameof(cellSizeM));

        this.trees = trees;
        this.cellSizeM = cellSizeM;

        int n = trees.Length;
        if (n == 0)
        {
            sortedIndices = Array.Empty<int>();
            overflowIndices = Array.Empty<int>();
            return;
        }

        // First pass: classify living trees into in-bounds vs overflow and find cell extents.
        int inBounds = 0;
        int minX = int.MaxValue, maxX = int.MinValue;
        int minZ = int.MaxValue, maxZ = int.MinValue;
        List<int>? overflow = null;

        for (int i = 0; i < n; i++)
        {
            var tree = trees[i];
            if (!tree.IsLiving) continue;
            indexedCount++;
            if (!IsGridSafe(tree.XM, tree.ZM))
            {
                (overflow ??= new List<int>()).Add(i);
                continue;
            }
            int cx = CellOf(tree.XM, cellSizeM);
            int cz = CellOf(tree.ZM, cellSizeM);
            if (cx < minX) minX = cx;
            if (cx > maxX) maxX = cx;
            if (cz < minZ) minZ = cz;
            if (cz > maxZ) maxZ = cz;
            inBounds++;
        }

        overflowIndices = overflow is null ? Array.Empty<int>() : overflow.ToArray();
        if (inBounds == 0)
        {
            sortedIndices = Array.Empty<int>();
            return;
        }

        long spanX = (long)maxX - minX + 1;
        long spanZ = (long)maxZ - minZ + 1;
        sortedIndices = new int[inBounds];

        if (spanX <= MaxDenseCells && spanZ <= MaxDenseCells && spanX * spanZ <= MaxDenseCells)
        {
            minCx = minX;
            minCz = minZ;
            cols = (int)spanX;
            rows = (int)spanZ;
            int totalCells = cols * rows;
            var starts = new int[totalCells + 1];

            for (int i = 0; i < n; i++)
            {
                var tree = trees[i];
                if (!tree.IsLiving || !IsGridSafe(tree.XM, tree.ZM)) continue;
                int cell = (CellOf(tree.ZM, cellSizeM) - minCz) * cols + (CellOf(tree.XM, cellSizeM) - minCx);
                starts[cell + 1]++;
            }
            for (int c = 0; c < totalCells; c++) starts[c + 1] += starts[c];

            var cursor = (int[])starts.Clone();
            for (int i = 0; i < n; i++)
            {
                var tree = trees[i];
                if (!tree.IsLiving || !IsGridSafe(tree.XM, tree.ZM)) continue;
                int cell = (CellOf(tree.ZM, cellSizeM) - minCz) * cols + (CellOf(tree.XM, cellSizeM) - minCx);
                sortedIndices[cursor[cell]++] = i;
            }
            denseCellStart = starts;
        }
        else
        {
            var counts = new Dictionary<(int Cx, int Cz), int>();
            for (int i = 0; i < n; i++)
            {
                var tree = trees[i];
                if (!tree.IsLiving || !IsGridSafe(tree.XM, tree.ZM)) continue;
                var key = (CellOf(tree.XM, cellSizeM), CellOf(tree.ZM, cellSizeM));
                counts[key] = counts.GetValueOrDefault(key) + 1;
            }
            var cells = new Dictionary<(int Cx, int Cz), (int Start, int Count)>(counts.Count);
            var writePos = new Dictionary<(int Cx, int Cz), int>(counts.Count);
            int offset = 0;
            foreach (var (key, count) in counts)
            {
                cells[key] = (offset, count);
                writePos[key] = offset;
                offset += count;
            }
            for (int i = 0; i < n; i++)
            {
                var tree = trees[i];
                if (!tree.IsLiving || !IsGridSafe(tree.XM, tree.ZM)) continue;
                var key = (CellOf(tree.XM, cellSizeM), CellOf(tree.ZM, cellSizeM));
                int pos = writePos[key];
                sortedIndices[pos] = i;
                writePos[key] = pos + 1;
            }
            sparseCells = cells;
        }
    }

    private CompetitionSpatialGrid(IReadOnlyList<int> sourceIndices, float[] xs, float[] zs, double cellSizeM)
    {
        this.cellSizeM = cellSizeM;
        int n = sourceIndices.Count;
        if (n == 0)
        {
            sortedIndices = Array.Empty<int>();
            overflowIndices = Array.Empty<int>();
            return;
        }

        int inBounds = 0;
        int minX = int.MaxValue, maxX = int.MinValue;
        int minZ = int.MaxValue, maxZ = int.MinValue;
        List<int>? overflow = null;

        for (int k = 0; k < n; k++)
        {
            int idx = sourceIndices[k];
            indexedCount++;
            float x = xs[idx], z = zs[idx];
            if (!IsGridSafe(x, z))
            {
                (overflow ??= new List<int>()).Add(idx);
                continue;
            }
            int cx = CellOf(x, cellSizeM);
            int cz = CellOf(z, cellSizeM);
            if (cx < minX) minX = cx;
            if (cx > maxX) maxX = cx;
            if (cz < minZ) minZ = cz;
            if (cz > maxZ) maxZ = cz;
            inBounds++;
        }

        overflowIndices = overflow is null ? Array.Empty<int>() : overflow.ToArray();
        if (inBounds == 0)
        {
            sortedIndices = Array.Empty<int>();
            return;
        }

        long spanX = (long)maxX - minX + 1;
        long spanZ = (long)maxZ - minZ + 1;
        sortedIndices = new int[inBounds];

        if (spanX <= MaxDenseCells && spanZ <= MaxDenseCells && spanX * spanZ <= MaxDenseCells)
        {
            minCx = minX;
            minCz = minZ;
            cols = (int)spanX;
            rows = (int)spanZ;
            int totalCells = cols * rows;
            var starts = new int[totalCells + 1];

            for (int k = 0; k < n; k++)
            {
                int idx = sourceIndices[k];
                float x = xs[idx], z = zs[idx];
                if (!IsGridSafe(x, z)) continue;
                int cell = (CellOf(z, cellSizeM) - minCz) * cols + (CellOf(x, cellSizeM) - minCx);
                starts[cell + 1]++;
            }
            for (int c = 0; c < totalCells; c++) starts[c + 1] += starts[c];

            var cursor = (int[])starts.Clone();
            for (int k = 0; k < n; k++)
            {
                int idx = sourceIndices[k];
                float x = xs[idx], z = zs[idx];
                if (!IsGridSafe(x, z)) continue;
                int cell = (CellOf(z, cellSizeM) - minCz) * cols + (CellOf(x, cellSizeM) - minCx);
                sortedIndices[cursor[cell]++] = idx;
            }
            denseCellStart = starts;
        }
        else
        {
            var counts = new Dictionary<(int Cx, int Cz), int>();
            for (int k = 0; k < n; k++)
            {
                int idx = sourceIndices[k];
                float x = xs[idx], z = zs[idx];
                if (!IsGridSafe(x, z)) continue;
                var key = (CellOf(x, cellSizeM), CellOf(z, cellSizeM));
                counts[key] = counts.GetValueOrDefault(key) + 1;
            }
            var cells = new Dictionary<(int Cx, int Cz), (int Start, int Count)>(counts.Count);
            var writePos = new Dictionary<(int Cx, int Cz), int>(counts.Count);
            int offset = 0;
            foreach (var (key, count) in counts)
            {
                cells[key] = (offset, count);
                writePos[key] = offset;
                offset += count;
            }
            for (int k = 0; k < n; k++)
            {
                int idx = sourceIndices[k];
                float x = xs[idx], z = zs[idx];
                if (!IsGridSafe(x, z)) continue;
                var key = (CellOf(x, cellSizeM), CellOf(z, cellSizeM));
                int pos = writePos[key];
                sortedIndices[pos] = idx;
                writePos[key] = pos + 1;
            }
            sparseCells = cells;
        }
    }

    internal static CompetitionSpatialGrid FromPositions(IReadOnlyList<int> sourceIndices, float[] xs, float[] zs,
        double cellSizeM = DefaultCellSizeM) => new(sourceIndices, xs, zs, cellSizeM);

    internal int LivingCount => indexedCount;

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
            if (owner[tree.TreeId] != targetOwner) crossBorder++;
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

        if (denseCellStart is not null)
        {
            int r0 = Math.Max(0, cz - minCz - 1);
            int r1 = Math.Min(rows - 1, cz - minCz + 1);
            int c0 = Math.Max(0, cx - minCx - 1);
            int c1 = Math.Min(cols - 1, cx - minCx + 1);
            for (int r = r0; r <= r1; r++)
            {
                int rowBase = r * cols;
                for (int c = c0; c <= c1; c++)
                {
                    int cell = rowBase + c;
                    int start = denseCellStart[cell];
                    int end = denseCellStart[cell + 1];
                    int len = end - start;
                    if (len == 0) continue;
                    EnsureCapacity(ref scratch, count + len);
                    Array.Copy(sortedIndices, start, scratch, count, len);
                    count += len;
                }
            }
        }
        else if (sparseCells is not null)
        {
            for (int dz = -1; dz <= 1; dz++)
            {
                for (int dx = -1; dx <= 1; dx++)
                {
                    if (!sparseCells.TryGetValue((cx + dx, cz + dz), out var slice)) continue;
                    EnsureCapacity(ref scratch, count + slice.Count);
                    Array.Copy(sortedIndices, slice.Start, scratch, count, slice.Count);
                    count += slice.Count;
                }
            }
        }

        if (overflowIndices.Length > 0)
        {
            EnsureCapacity(ref scratch, count + overflowIndices.Length);
            Array.Copy(overflowIndices, 0, scratch, count, overflowIndices.Length);
            count += overflowIndices.Length;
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
        float.IsFinite(x) && float.IsFinite(z) && Math.Abs(x) <= MaxGridCoordM && Math.Abs(z) <= MaxGridCoordM;

    private static int CellOf(float coord, double cellSize) =>
        (int)Math.Floor((double)coord / cellSize);
}
