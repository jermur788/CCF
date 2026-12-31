namespace SitkaP1.Core.Terrain;

/// <summary>A ground reading in the same local horizontal frame as the grid.</summary>
internal readonly record struct SurveyPoint(double X, double Z, double ElevationM);

/// <summary>Fit a local plane at each node, retaining exact readings and refusing unsupported gaps.</summary>
internal static class TerrainSurveyGrid
{
    private const double MaxGapM = 20;
    private const double RadiusM = 40;
    private const double MaxGrade = 2;
    // With at most 30 cm error per reading, allow at most 1 m error at any fitted node.
    private const double MaxErrorMultiplier = 1.0 / 0.30;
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

            // If a close pair dominates the fit, give the wider neighbourhood an equal say before declining.
            if (!TryFit(nearby, x, z, weightByDistance: true, out double height) &&
                !TryFit(nearby, x, z, weightByDistance: false, out height))
                return Refuse(TerrainImportIssueCode.GridTooSmall,
                    TerrainElevationGrid.Invariant($"Need three or more ground positions spread in two directions within {RadiusM} m of ({x}, {z}) to avoid amplifying survey error."));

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

    private static bool TryFit(List<SurveyPoint> points, double x, double z, bool weightByDistance, out double height)
    {
        height = 0;
        if (points.Count < 3) return false;

        // Work in relative heights so a level survey stays exact even at the engine limit.
        double datum = points[0].ElevationM;
        double total = 0, meanX = 0, meanZ = 0;
        double? exact = null;
        foreach (var p in points)
        {
            double d2 = DistanceSquared(p, x, z);
            if (d2 == 0) exact = p.ElevationM;
            double w = weightByDistance ? Weight(d2) : 1;
            total += w;
            meanX += w * (p.X - x);
            meanZ += w * (p.Z - z);
        }
        meanX /= total;
        meanZ /= total;

        // Horizontal spread around the weighted centre, in coordinates relative to the node.
        double xx = 0, xz = 0, zz = 0;
        foreach (var p in points)
        {
            double w = weightByDistance ? Weight(DistanceSquared(p, x, z)) : 1;
            double dx = (p.X - x) - meanX, dz = (p.Z - z) - meanZ;
            xx += w * dx * dx;
            xz += w * dx * dz;
            zz += w * dz * dz;
        }

        double determinant = xx * zz - xz * xz;
        if (determinant <= 1e-6 * (xx + zz) * (xx + zz)) return false;
        if (exact.HasValue)
        {
            height = exact.Value;
            return true;
        }

        // Solve the same plane for each reading's contribution to the node. Negative coefficients
        // extrapolate. The sum of absolute coefficients bounds the error even if every error adds up.
        double scaleX = (meanZ * xz - meanX * zz) / determinant;
        double scaleZ = (meanX * xz - meanZ * xx) / determinant;
        double change = 0, multiplier = 0, datumCoefficient = 1;
        for (int i = 1; i < points.Count; i++)
        {
            var p = points[i];
            double w = weightByDistance ? Weight(DistanceSquared(p, x, z)) : 1;
            double dx = (p.X - x) - meanX, dz = (p.Z - z) - meanZ;
            double coefficient = w * (1 / total + scaleX * dx + scaleZ * dz);
            datumCoefficient -= coefficient;
            multiplier += Math.Abs(coefficient);
            change += coefficient * (p.ElevationM - datum);
        }
        // Heights were measured relative to the first point, so it carries the remaining weight.
        multiplier += Math.Abs(datumCoefficient);
        if (!double.IsFinite(multiplier) || multiplier > MaxErrorMultiplier) return false;
        height = datum + change;
        return true;
    }
}
