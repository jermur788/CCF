using SitkaP1.Core.Terrain;

namespace SitkaP1.Core.WoodlandImport.Uploads;

/// <summary>Read the retained source text after validation and horizontal translation. Never change inventory evidence.</summary>
internal static class SurveyTerrainReader
{
    internal static TerrainImportResult? Read(WoodlandImportStand stand, IEnumerable<string> columns, bool drone)
    {
        var names = new HashSet<string>(columns, StringComparer.Ordinal);
        string[] accepted = drone ? ["ground_elevation_m"] : ["ground_elevation_m", "elevation_m", "elev_m"];
        var present = accepted.Where(names.Contains).ToArray();
        if (present.Length > 1)
            return Refuse("Supply just one ground elevation column in metres.");
        if (present.Length == 0)
        {
            if (names.Contains("z") || names.Any(IsElevationColumn) ||
                (drone && stand.Trees.Any(t => t.ExtraAttributes.ContainsKey("pointThirdOrdinate"))))
                return Refuse("Ground elevation is unclear. Use ground_elevation_m in metres. A treetop Z or third ordinate can describe the canopy.");
            return null;
        }

        string key = "upload:" + present[0];
        var readings = new Dictionary<LocalPoint2D, double>();
        double width = 0, length = 0;
        if (stand.Boundary is { } boundary)
        {
            width = boundary.VerticesLocalM.Max(p => p.XM);
            length = boundary.VerticesLocalM.Max(p => p.YM);
        }

        foreach (var tree in stand.Trees)
        {
            if (tree.PositionLocalM.IsMissing) continue;
            var position = tree.PositionLocalM.Value;
            width = Math.Max(width, position.XM);
            length = Math.Max(length, position.YM);
            if (!tree.ExtraAttributes.TryGetValue(key, out var raw) ||
                raw.Equals("NA", StringComparison.OrdinalIgnoreCase) || raw.Equals("N/A", StringComparison.OrdinalIgnoreCase))
                continue;
            if (!UploadFieldParsing.TryParseFiniteDouble(raw, out double elevation))
                return Refuse($"Tree '{tree.SourceTreeId}' needs a finite ground elevation in metres with a decimal point, or a blank.");
            if (elevation == -9999) continue; // Same default NODATA code as the ASCII terrain reader.
            if (Math.Abs(elevation) > TerrainElevationGrid.MaxAbsElevationM)
                return Refuse($"Tree '{tree.SourceTreeId}' ground elevation exceeds +/-20000 m.", TerrainImportIssueCode.ElevationOutOfRange);
            if (!readings.TryAdd(position, elevation) && readings[position] != elevation)
                return Refuse("Conflicting ground elevations at the same horizontal position.");
        }

        // Stable summation order independent of the upload order and tree identifiers.
        var points = readings.Select(pair => new SurveyPoint(pair.Key.XM, pair.Key.YM, pair.Value))
            .OrderBy(p => p.X).ThenBy(p => p.Z).ToArray();
        return TerrainSurveyGrid.Build(points, width, length,
            stand.CoordinateOrigin!.OriginXM, stand.CoordinateOrigin.OriginYM);
    }

    private static bool IsElevationColumn(string name) =>
        name is "elevation" or "elev" or "ground_elevation" ||
        name.StartsWith("elevation_", StringComparison.Ordinal) ||
        name.StartsWith("elev_", StringComparison.Ordinal) ||
        name.StartsWith("ground_elevation_", StringComparison.Ordinal);

    private static TerrainImportResult Refuse(string message, TerrainImportIssueCode code = TerrainImportIssueCode.InvalidValue) =>
        TerrainImportResult.Refused(new TerrainImportIssue(code, message));
}
