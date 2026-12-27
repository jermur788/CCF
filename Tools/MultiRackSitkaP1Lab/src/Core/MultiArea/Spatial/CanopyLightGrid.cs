namespace SitkaP1.Core;

/// <summary>
/// Lattice-aligned padded spatial grid for <see cref="CanopyLightEvaluator"/> light and cell-cover queries.
/// Each living tree is stamped into the lattice cells within its padded shade reach
/// (<c>reach * (1 + 1e-4) + 0.25 m</c>) in original woodland order, so every cell slice is already in
/// ascending original index order (no per-cell sort). Any tree outside a cell's padded reach is proven
/// to have float32 distance &gt; reach and therefore influence == +0f (factor 1f, bit-identical product).
/// Non-finite/invalid trees, out-of-range coordinates or oversized stamps fall back via an ascending
/// overflow array or full-woodland scan.
/// </summary>
internal sealed class CanopyLightGrid
{
    private const double MaxSafeCoordM = 1e6;
    private const long MaxGridCells = 65_536;
    private const long MaxStampCellsPerTree = 2_048;

    private readonly bool useFallback;
    private readonly int c0;
    private readonly int c1;
    private readonly int r0;
    private readonly int r1;
    private readonly int cols;
    private readonly int[] cellStart;
    private readonly int[] entries;
    private readonly int[] overflowIndices;

    internal static CanopyLightGrid Build(
        IReadOnlyList<AnnualTree> woodland,
        double cellM,
        int c0,
        int c1,
        int r0,
        int r1,
        bool includeCellCorners = false) =>
        new(woodland, cellM, c0, c1, r0, r1, includeCellCorners);

    private CanopyLightGrid(
        IReadOnlyList<AnnualTree> woodland,
        double cellM,
        int c0,
        int c1,
        int r0,
        int r1,
        bool includeCellCorners)
    {
        this.c0 = c0;
        this.c1 = c1;
        this.r0 = r0;
        this.r1 = r1;

        long spanCols = (long)c1 - c0 + 1;
        long spanRows = (long)r1 - r0 + 1;
        bool boundsSafe = spanCols > 0 && spanRows > 0 &&
            spanCols <= MaxGridCells && spanRows <= MaxGridCells &&
            spanCols * spanRows <= MaxGridCells &&
            Math.Abs((double)c0 * cellM) <= MaxSafeCoordM &&
            Math.Abs((c1 + 1.0) * cellM) <= MaxSafeCoordM &&
            Math.Abs((double)r0 * cellM) <= MaxSafeCoordM &&
            Math.Abs((r1 + 1.0) * cellM) <= MaxSafeCoordM;

        if (!boundsSafe || woodland.Count == 0)
        {
            useFallback = woodland.Count > 0;
            cols = 0;
            cellStart = Array.Empty<int>();
            entries = Array.Empty<int>();
            overflowIndices = Array.Empty<int>();
            return;
        }

        cols = (int)spanCols;
        int rows = (int)spanRows;
        int totalCells = cols * rows;
        var starts = new int[totalCells + 1];
        List<int>? overflow = null;

        // Precompute per-tree stamp boxes once so the count and fill passes stay identical.
        int n = woodland.Count;
        var boxes = new (int Ca, int Cb, int Ra, int Rb, double Tx, double Tz, double PadReach2)[n];
        var stamped = new bool[n];

        for (int i = 0; i < n; i++)
        {
            var tree = woodland[i];
            if (!tree.IsLiving) continue;
            if (!float.IsFinite(tree.XM) || !float.IsFinite(tree.ZM) ||
                !float.IsFinite(tree.CrownRadiusM) || !float.IsFinite(tree.HeightM) ||
                tree.CrownRadiusM < 0f || tree.HeightM < 0f ||
                Math.Abs(tree.XM) > MaxSafeCoordM || Math.Abs(tree.ZM) > MaxSafeCoordM)
            {
                (overflow ??= new List<int>()).Add(i);
                continue;
            }

            float reach = tree.CrownRadiusM * CanopyLightEvaluator.ShadeReachPerCrownRadius + CanopyLightEvaluator.ShadeBufferM;
            if (!float.IsFinite(reach))
            {
                (overflow ??= new List<int>()).Add(i);
                continue;
            }

            // Pad strictly above reach to cover float32 cell-centre rounding (<= 0.045 m at |coord| <= 1e6),
            // dx/dz subtraction and sqrt rounding. For CellCover (includeCellCorners = true), reach = r + 2.5 m
            // already exceeds r + CoverMicroCellM (0.25 m), so the box covers all touching micro-cells too.
            double padReach = (double)reach * (1.0 + 1e-4) + 0.25;
            double tx = tree.XM;
            double tz = tree.ZM;
            // Clip to the grid as doubles and convert only what is left: a huge crown's bounds do not fit an int.
            double left = Math.Max(c0, Math.Floor((tx - padReach) / cellM));
            double right = Math.Min(c1, Math.Floor((tx + padReach) / cellM));
            double bottom = Math.Max(r0, Math.Floor((tz - padReach) / cellM));
            double top = Math.Min(r1, Math.Floor((tz + padReach) / cellM));
            if (left > right || bottom > top) continue;
            int ca = (int)left, cb = (int)right, ra = (int)bottom, rb = (int)top;

            long cellCount = (long)(cb - ca + 1) * (rb - ra + 1);
            if (cellCount > MaxStampCellsPerTree)
            {
                (overflow ??= new List<int>()).Add(i);
                continue;
            }

            double padReach2 = padReach * padReach;
            boxes[i] = (ca, cb, ra, rb, tx, tz, padReach2);
            stamped[i] = true;

            if (includeCellCorners)
            {
                for (int r = ra; r <= rb; r++)
                {
                    int rowBase = (r - r0) * cols - c0;
                    for (int c = ca; c <= cb; c++)
                        starts[rowBase + c + 1]++;
                }
            }
            else
            {
                for (int r = ra; r <= rb; r++)
                {
                    double dz = (r + 0.5) * cellM - tz;
                    double dz2 = dz * dz;
                    if (dz2 > padReach2) continue;
                    int rowBase = (r - r0) * cols - c0;
                    for (int c = ca; c <= cb; c++)
                    {
                        double dx = (c + 0.5) * cellM - tx;
                        if (dx * dx + dz2 <= padReach2)
                            starts[rowBase + c + 1]++;
                    }
                }
            }
        }

        overflowIndices = overflow is null ? Array.Empty<int>() : overflow.ToArray();

        for (int k = 0; k < totalCells; k++) starts[k + 1] += starts[k];
        int totalEntries = starts[totalCells];
        var filled = totalEntries == 0 ? Array.Empty<int>() : new int[totalEntries];

        if (totalEntries > 0)
        {
            var cursor = (int[])starts.Clone();
            for (int i = 0; i < n; i++)
            {
                if (!stamped[i]) continue;
                var (ca, cb, ra, rb, tx, tz, padReach2) = boxes[i];
                if (includeCellCorners)
                {
                    for (int r = ra; r <= rb; r++)
                    {
                        int rowBase = (r - r0) * cols - c0;
                        for (int c = ca; c <= cb; c++)
                            filled[cursor[rowBase + c]++] = i;
                    }
                }
                else
                {
                    for (int r = ra; r <= rb; r++)
                    {
                        double dz = (r + 0.5) * cellM - tz;
                        double dz2 = dz * dz;
                        if (dz2 > padReach2) continue;
                        int rowBase = (r - r0) * cols - c0;
                        for (int c = ca; c <= cb; c++)
                        {
                            double dx = (c + 0.5) * cellM - tx;
                            if (dx * dx + dz2 <= padReach2)
                                filled[cursor[rowBase + c]++] = i;
                        }
                    }
                }
            }
        }

        cellStart = starts;
        entries = filled;
    }

    internal bool TryGetCellSpan(int column, int row, out ReadOnlySpan<int> cellIndices, out ReadOnlySpan<int> overflow)
    {
        if (useFallback || column < c0 || column > c1 || row < r0 || row > r1)
        {
            cellIndices = default;
            overflow = default;
            return false;
        }
        if (cellStart.Length == 0)
        {
            cellIndices = ReadOnlySpan<int>.Empty;
            overflow = ReadOnlySpan<int>.Empty;
            return true;
        }
        int cell = (row - r0) * cols + (column - c0);
        int start = cellStart[cell];
        int len = cellStart[cell + 1] - start;
        cellIndices = len == 0 ? ReadOnlySpan<int>.Empty : entries.AsSpan(start, len);
        overflow = overflowIndices;
        return true;
    }
}
