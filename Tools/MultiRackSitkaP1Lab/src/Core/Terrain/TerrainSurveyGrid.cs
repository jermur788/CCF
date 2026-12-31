namespace SitkaP1.Core.Terrain;

/// <summary>A ground reading in the same local horizontal frame as the grid.</summary>
internal readonly record struct SurveyPoint(double X, double Z, double ElevationM);

/// <summary>Fit a local plane at each node, retaining exact readings and refusing unsupported gaps.</summary>
internal static class TerrainSurveyGrid
{
    private const double MaxGapM = 20;
    private const double RadiusM = 40;
    private const double MaxGrade = 2;
    private const double CellM = TerrainElevationGrid.DefaultCellSizeM;

    internal static TerrainImportResult Build(
        IReadOnlyList<SurveyPoint> points, double width, double length, double originalX, double originalZ)
    {
        TerrainImportResult Refuse(TerrainImportIssueCode code, string message, int gaps = 0) =>
            TerrainImportResult.Refused(new(code, message), gaps, originalX, originalZ);

        if (points.Count < 3 || width <= 0 || length <= 0)
            return Refuse(TerrainImportIssueCode.GridTooSmall,
                "Ground elevation needs at least three distinct positions spread in two directions.");

        const double maxSize = (TerrainElevationGrid.MaxNodesPerAxis - 1) * CellM;
        if (width > maxSize || length > maxSize)
            return Refuse(TerrainImportIssueCode.GridTooLarge, "Survey extent exceeds 2048 nodes at 2.5 m spacing.");

        // Each point contributes to nearby nodes only. Visit buckets in a fixed order and never enumerate the map.
        var buckets = new Dictionary<(int, int), List<SurveyPoint>>();
        foreach (var point in points)
        {
            var key = (Bucket(point.X), Bucket(point.Z));
            if (!buckets.TryGetValue(key, out var bucket))
                buckets[key] = bucket = new();
            bucket.Add(point);
        }

        var (cols, rows) = TerrainElevationGrid.NodeCountsCovering(width, length, CellM);
        var heights = new double[cols * rows];
        var nearby = new List<SurveyPoint>();
        for (int row = 0; row < rows; row++)
        for (int col = 0; col < cols; col++)
        {
            double x = col * CellM, z = row * CellM;
            nearby.Clear();
            double nearestSquared = double.PositiveInfinity;
            for (int i = Bucket(x) - 1; i <= Bucket(x) + 1; i++)
            for (int j = Bucket(z) - 1; j <= Bucket(z) + 1; j++)
            {
                if (!buckets.TryGetValue((i, j), out var bucket)) continue;
                foreach (var point in bucket)
                {
                    double distanceSquared = DistanceSquared(point, x, z);
                    if (distanceSquared >= RadiusM * RadiusM) continue;
                    nearby.Add(point);
                    nearestSquared = Math.Min(nearestSquared, distanceSquared);
                }
            }

            if (nearestSquared > MaxGapM * MaxGapM)
                return Refuse(TerrainImportIssueCode.NoDataGapTooLarge,
                    TerrainElevationGrid.Invariant($"No ground reading within {MaxGapM} m of node ({x}, {z})."), gaps: 1);

            if (!TryFit(nearby, x, z, out double height))
                return Refuse(TerrainImportIssueCode.GridTooSmall,
                    TerrainElevationGrid.Invariant($"Need three ground positions spread in two directions within {RadiusM} m of ({x}, {z})."));

            if (nearby.Any(p => Math.Abs(p.ElevationM - height) > MaxGrade * Math.Sqrt(DistanceSquared(p, x, z)) + 1e-8))
                return Refuse(TerrainImportIssueCode.InvalidValue,
                    "Ground readings disagree with the fitted surface by more than 2 m rise per metre across.");
            heights[row * cols + col] = height;
        }

        if (!TerrainElevationGrid.TryCreate(0, 0, CellM, cols, rows, heights, out var grid, out var error))
            return Refuse(TerrainImportIssueCode.ElevationOutOfRange, error!);
        return TerrainImportResult.Success(grid!, 0, 0, originalX, originalZ);
    }

    private static int Bucket(double coordinate) => (int)Math.Floor(coordinate / RadiusM);

    private static double DistanceSquared(SurveyPoint p, double x, double z) =>
        (p.X - x) * (p.X - x) + (p.Z - z) * (p.Z - z);

    // Localise the fit to preserve bumps. Cap proximity at 1 cm and taper to zero at the search radius.
    private static double Weight(double distanceSquared)
    {
        double taper = 1 - distanceSquared / (RadiusM * RadiusM);
        double proximity = taper / Math.Max(0.0001, distanceSquared);
        return proximity * proximity;
    }

    private static bool TryFit(List<SurveyPoint> points, double x, double z, out double height)
    {
        height = 0;
        if (points.Count < 3) return false;

        // Work in relative heights so a level survey stays exact even at the engine limit.
        double datum = points[0].ElevationM;
        double total = 0, meanX = 0, meanZ = 0, meanH = 0;
        double? exact = null;
        foreach (var p in points)
        {
            double d2 = DistanceSquared(p, x, z);
            if (d2 == 0) exact = p.ElevationM;
            double w = Weight(d2);
            total += w;
            meanX += w * p.X;
            meanZ += w * p.Z;
            meanH += w * (p.ElevationM - datum);
        }
        meanX /= total;
        meanZ /= total;
        meanH /= total;

        // Centre before solving the two slope equations so a large vertical datum does not dominate the fit.
        double xx = 0, xz = 0, zz = 0, xh = 0, zh = 0;
        foreach (var p in points)
        {
            double w = Weight(DistanceSquared(p, x, z));
            double dx = p.X - meanX, dz = p.Z - meanZ, dh = (p.ElevationM - datum) - meanH;
            xx += w * dx * dx;
            xz += w * dx * dz;
            zz += w * dz * dz;
            xh += w * dx * dh;
            zh += w * dz * dh;
        }

        double determinant = xx * zz - xz * xz;
        // A line or a very narrow strip provides no reliable cross-slope.
        if (determinant <= 1e-6 * (xx + zz) * (xx + zz)) return false;
        double slopeX = (xh * zz - zh * xz) / determinant;
        double slopeZ = (zh * xx - xh * xz) / determinant;
        height = exact ?? (datum + (meanH + slopeX * (x - meanX) + slopeZ * (z - meanZ)));
        return true;
    }
}
