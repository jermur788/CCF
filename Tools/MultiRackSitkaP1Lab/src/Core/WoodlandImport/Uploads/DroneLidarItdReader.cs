using System.Globalization;
using System.Text.Json;

namespace SitkaP1.Core.WoodlandImport.Uploads;

/// <summary>
/// Reads an external individual-tree-detection (ITD) export made from drone LiDAR or photogrammetry by another tool
/// (for example lidR, QGIS, PDAL). It never reads point clouds: <c>.las</c>/<c>.laz</c> content is refused.
/// </summary>
/// <remarks>
/// <para>Accepted inputs: a GeoJSON FeatureCollection of Point features (one per detected tree, optional single Polygon
/// feature with <c>feature_role: "boundary"</c>), or a CSV/TSV with <c>tree_id</c>, <c>x_m</c> and <c>z_m</c>/<c>y_m</c>.</para>
/// <para>Coordinates are flat local metres. A GeoJSON file must say so: either a legacy <c>crs</c> member naming a
/// projected (metre) CRS, or <c>"coordinate_units": "metres"</c>. Geographic degrees are refused.</para>
/// <para>Remote-sensed tree position, height and crown are stored as Observed with a remote-sensing note. A crown radius
/// derived from <c>crown_area_m2</c> as sqrt(area / pi) is stored as Inferred (it assumes a circular crown). DBH,
/// species and status are kept only when the export supplies them, as Inferred by default (external allometry or
/// classification) or Observed when <c>dbh_provenance</c>/<c>species_provenance</c> declares field verification.
/// Nothing absent is filled in: no DBH, species, understorey, age or status is ever invented.</para>
/// </remarks>
public sealed class DroneLidarItdReader : IWoodlandImportReader
{
    public const string SourceKind = "drone-itd";
    public const string DefaultDatasetTitle = "Local drone individual-tree-detection upload";

    public const string RemoteSensingNote = "remote-sensed canopy detection (external ITD export)";

    public const string UnderstoreyCaveat =
        "Drone individual-tree detection sees the canopy from above. Suppressed, understorey and small trees under the canopy are usually missed, so this inventory may under-count stems and young regeneration. Treat it as a canopy-tree list, not a full stand census.";

    public const string CanopyProvenanceCaveat =
        "Tree positions, heights and crowns come from an external remote-sensing tree detection, not a ground survey. They are labelled Observed with a remote-sensing note; values the export derived (DBH, species, crown from area) are labelled Inferred.";

    internal const string CrownAreaColumn = "crown_area_m2";
    internal const string DbhProvenanceColumn = "dbh_provenance";
    internal const string SpeciesProvenanceColumn = "species_provenance";
    internal const string DetectionSourceColumn = "detection_source";
    internal const string FeatureRoleProperty = "feature_role";

    private const int MaxJsonDepth = 64;

    private static readonly string[] KnownMeasurementColumns =
    [
        GenericTreeListCsvReader.DbhCmColumn, GenericTreeListCsvReader.DbhMmColumn, GenericTreeListCsvReader.HeightColumn,
        GenericTreeListCsvReader.CrownRadiusColumn, CrownAreaColumn,
    ];

    private static readonly HashSet<string> RecognisedColumns = new(StringComparer.Ordinal)
    {
        GenericTreeListCsvReader.TreeIdColumn, GenericTreeListCsvReader.XColumn, GenericTreeListCsvReader.ZColumn,
        GenericTreeListCsvReader.YColumn, GenericTreeListCsvReader.SpeciesColumn, GenericTreeListCsvReader.DbhCmColumn,
        GenericTreeListCsvReader.DbhMmColumn, GenericTreeListCsvReader.HeightColumn, GenericTreeListCsvReader.CrownRadiusColumn,
        GenericTreeListCsvReader.StatusColumn, CrownAreaColumn, DbhProvenanceColumn, SpeciesProvenanceColumn,
        DetectionSourceColumn, FeatureRoleProperty,
    };

    /// <summary>Header names that mark a CSV as an ITD export during upload auto-detection.</summary>
    internal static readonly string[] ItdMarkerColumns = [CrownAreaColumn, DbhProvenanceColumn, SpeciesProvenanceColumn, DetectionSourceColumn];

    private static readonly string[] GeographicCrsMarkers = ["crs84", "epsg::4326", "epsg:4326", "epsg::4258", "epsg:4258", "epsg::4979", "epsg:4979", "epsg::4269", "epsg:4269"];

    public WoodlandImportResult Read(WoodlandImportRequest request) => ReadWithMetadata(request).Result;

    /// <summary>Same as <see cref="Read"/>, also returning the detected sub-format and any declared geographic origin.</summary>
    public (WoodlandImportResult Result, WoodlandUploadFormat Format, UploadGeoOrigin? GeoOrigin) ReadWithMetadata(WoodlandImportRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        WoodlandImportOptions options = request.Options ?? WoodlandImportOptions.Default;
        var issues = new List<ImportValidationIssue>();
        ReadOnlySpan<byte> bytes = request.ArchiveBytes.Span;

        if (bytes.IsEmpty)
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.UploadEmpty, IssueSeverity.Refusal, "The detection export is empty."));
            return (UploadStandAssembler.Refused(issues), WoodlandUploadFormat.Unknown, null);
        }

        if (IsLasPointCloud(bytes))
        {
            issues.Add(PointCloudRefusal());
            return (UploadStandAssembler.Refused(issues), WoodlandUploadFormat.Unknown, null);
        }

        if (bytes.Length > options.MaxUncompressedBytes)
        {
            issues.Add(new ImportValidationIssue(
                UploadIssueCodes.UploadTooLarge,
                IssueSeverity.Refusal,
                $"The detection export is {bytes.Length} bytes, more than the {options.MaxUncompressedBytes}-byte cap."));
            return (UploadStandAssembler.Refused(issues), WoodlandUploadFormat.Unknown, null);
        }

        if (!UploadFieldParsing.TryDecodeUtf8(bytes, out string text))
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.UploadNotUtf8, IssueSeverity.Refusal, "The detection export is not valid UTF-8 text."));
            return (UploadStandAssembler.Refused(issues), WoodlandUploadFormat.Unknown, null);
        }

        string sha256 = WoodlandImportSerializer.ComputeSha256Hex(bytes);
        return text.TrimStart().StartsWith('{')
            ? ReadGeoJson(request, options, text, sha256, issues)
            : ReadCsv(request, options, text, sha256, issues);
    }

    internal static bool IsLasPointCloud(ReadOnlySpan<byte> bytes) =>
        bytes.Length >= 4 && bytes[0] == (byte)'L' && bytes[1] == (byte)'A' && bytes[2] == (byte)'S' && bytes[3] == (byte)'F';

    internal static ImportValidationIssue PointCloudRefusal() => new(
        UploadIssueCodes.PointCloudNotSupported,
        IssueSeverity.Refusal,
        "Raw LiDAR point clouds (.las/.laz) are not read. Run individual-tree detection in an external tool (for example lidR, QGIS or PDAL) and upload its GeoJSON or CSV tree list.");

    // ------------------------------------------------------------------
    // CSV
    // ------------------------------------------------------------------
    private static (WoodlandImportResult, WoodlandUploadFormat, UploadGeoOrigin?) ReadCsv(
        WoodlandImportRequest request, WoodlandImportOptions options, string text, string sha256, List<ImportValidationIssue> issues)
    {
        const WoodlandUploadFormat format = WoodlandUploadFormat.DroneLidarItdCsv;
        if (!DelimitedTextParser.TryParse(text, options.MaxTotalRecords, issues, out DelimitedTextTable? table) || table is null)
        {
            return (UploadStandAssembler.Refused(issues), format, null);
        }

        Dictionary<string, int>? map = UploadFieldParsing.BuildHeaderMap(table.Header, issues);
        if (map is null)
        {
            return (UploadStandAssembler.Refused(issues), format, null);
        }

        foreach (string required in new[] { GenericTreeListCsvReader.TreeIdColumn, GenericTreeListCsvReader.XColumn })
        {
            if (!map.ContainsKey(required))
            {
                issues.Add(new ImportValidationIssue(UploadIssueCodes.MissingRequiredColumn, IssueSeverity.Refusal, $"Required column '{required}' is missing.", FieldName: required));
            }
        }

        bool hasZ = map.ContainsKey(GenericTreeListCsvReader.ZColumn);
        bool hasY = map.ContainsKey(GenericTreeListCsvReader.YColumn);
        if (hasZ && hasY)
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.AmbiguousCoordinateColumns, IssueSeverity.Refusal,
                "Both 'z_m' and 'y_m' are present. Supply only one: both mean the second horizontal axis in local metres.", FieldName: GenericTreeListCsvReader.ZColumn));
        }
        else if (!hasZ && !hasY)
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.MissingRequiredColumn, IssueSeverity.Refusal,
                "Required column 'z_m' (or 'y_m') is missing.", FieldName: GenericTreeListCsvReader.ZColumn));
        }

        CheckMeasurementColumns(map.Keys, issues);
        if (issues.Any(i => i.Severity == IssueSeverity.Refusal))
        {
            return (UploadStandAssembler.Refused(issues), format, null);
        }

        WoodlandBoundary? boundary = UploadStandAssembler.ResolveRequestBoundary(request, issues);
        string zColumn = hasZ ? GenericTreeListCsvReader.ZColumn : GenericTreeListCsvReader.YColumn;

        var trees = new List<ImportedTreeRecord>(table.Rows.Count);
        var stats = new ItdStats();
        for (int r = 0; r < table.Rows.Count; r++)
        {
            string[] row = table.Rows[r];
            var props = new Dictionary<string, string?>(StringComparer.Ordinal);
            foreach (var kv in map)
            {
                props[kv.Key] = row[kv.Value];
            }

            string treeId = (props.GetValueOrDefault(GenericTreeListCsvReader.TreeIdColumn) ?? string.Empty).Trim();
            string label = treeId.Length > 0 ? treeId : $"line {table.RowLineNumbers[r]}";
            ImportField<LocalPoint2D> position = UploadFieldParsing.ParsePosition(
                props.GetValueOrDefault(GenericTreeListCsvReader.XColumn),
                props.GetValueOrDefault(zColumn),
                GenericTreeListCsvReader.XColumn,
                zColumn,
                FieldProvenance.Observed,
                label,
                issues,
                RemoteSensingNote);

            trees.Add(MapTree(treeId, label, position, props, extras: new SortedDictionary<string, string>(StringComparer.Ordinal), stats, issues));
        }

        AddAdvisories(stats, issues);
        WoodlandImportResult result = UploadStandAssembler.AssembleAndValidate(
            request, options, sha256, SourceKind, DefaultDatasetTitle, trees, boundary, table.Rows.Count, issues);
        return (result, format, null);
    }

    // ------------------------------------------------------------------
    // GeoJSON
    // ------------------------------------------------------------------
    private static (WoodlandImportResult, WoodlandUploadFormat, UploadGeoOrigin?) ReadGeoJson(
        WoodlandImportRequest request, WoodlandImportOptions options, string text, string sha256, List<ImportValidationIssue> issues)
    {
        const WoodlandUploadFormat format = WoodlandUploadFormat.DroneLidarItdGeoJson;
        JsonDocument document;
        try
        {
            document = JsonDocument.Parse(text, new JsonDocumentOptions
            {
                MaxDepth = MaxJsonDepth,
                CommentHandling = JsonCommentHandling.Disallow,
                AllowTrailingCommas = false,
            });
        }
        catch (JsonException ex)
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.MalformedGeoJson, IssueSeverity.Refusal, "The GeoJSON is not valid JSON: " + ex.Message));
            return (UploadStandAssembler.Refused(issues), format, null);
        }

        using (document)
        {
            JsonElement root = document.RootElement;
            Dictionary<string, JsonElement>? top = root.ValueKind == JsonValueKind.Object
                ? ReadMembers(root, ignoreCase: false, "the top-level object", issues)
                : null;
            if (top is null)
            {
                if (root.ValueKind != JsonValueKind.Object)
                {
                    issues.Add(new ImportValidationIssue(UploadIssueCodes.MalformedGeoJson, IssueSeverity.Refusal, "The GeoJSON top level must be an object."));
                }

                return (UploadStandAssembler.Refused(issues), format, null);
            }

            if (!top.TryGetValue("type", out JsonElement typeEl) || typeEl.ValueKind != JsonValueKind.String || typeEl.GetString() != "FeatureCollection")
            {
                issues.Add(new ImportValidationIssue(UploadIssueCodes.MalformedGeoJson, IssueSeverity.Refusal, "The GeoJSON must be a FeatureCollection (\"type\": \"FeatureCollection\")."));
                return (UploadStandAssembler.Refused(issues), format, null);
            }

            if (!top.TryGetValue("features", out JsonElement featuresEl) || featuresEl.ValueKind != JsonValueKind.Array)
            {
                issues.Add(new ImportValidationIssue(UploadIssueCodes.MalformedGeoJson, IssueSeverity.Refusal, "The FeatureCollection has no \"features\" array."));
                return (UploadStandAssembler.Refused(issues), format, null);
            }

            CheckCoordinateUnits(top, issues);
            UploadGeoOrigin? geoOrigin = ReadGeoOrigin(top, issues);

            int featureCount = featuresEl.GetArrayLength();
            if (featureCount > options.MaxTotalRecords)
            {
                issues.Add(new ImportValidationIssue("CapTotalRecordsExceeded", IssueSeverity.Refusal,
                    $"The FeatureCollection has {featureCount} features, more than the {options.MaxTotalRecords}-record cap."));
            }

            if (issues.Any(i => i.Severity == IssueSeverity.Refusal))
            {
                return (UploadStandAssembler.Refused(issues), format, geoOrigin);
            }

            var trees = new List<ImportedTreeRecord>(featureCount);
            var stats = new ItdStats();
            var allPropertyNames = new SortedSet<string>(StringComparer.Ordinal);
            List<LocalPoint2D>? boundaryRing = null;
            bool boundaryUsable = true;
            int boundaryFeatures = 0;
            int index = 0;

            foreach (JsonElement feature in featuresEl.EnumerateArray())
            {
                index++;
                string where = $"feature {index}";
                Dictionary<string, JsonElement>? members = feature.ValueKind == JsonValueKind.Object
                    ? ReadMembers(feature, ignoreCase: false, where, issues)
                    : null;
                if (members is null)
                {
                    if (feature.ValueKind != JsonValueKind.Object)
                    {
                        issues.Add(new ImportValidationIssue(UploadIssueCodes.MalformedGeoJson, IssueSeverity.Refusal, $"GeoJSON {where} is not an object."));
                    }

                    continue;
                }

                if (!members.TryGetValue("type", out JsonElement fType) || fType.ValueKind != JsonValueKind.String || fType.GetString() != "Feature")
                {
                    issues.Add(new ImportValidationIssue(UploadIssueCodes.MalformedGeoJson, IssueSeverity.Refusal, $"GeoJSON {where} is not a \"Feature\"."));
                    continue;
                }

                Dictionary<string, string?> props = new(StringComparer.Ordinal);
                if (members.TryGetValue("properties", out JsonElement propsEl) && propsEl.ValueKind != JsonValueKind.Null)
                {
                    if (propsEl.ValueKind != JsonValueKind.Object)
                    {
                        issues.Add(new ImportValidationIssue(UploadIssueCodes.MalformedGeoJson, IssueSeverity.Refusal, $"GeoJSON {where} \"properties\" is not an object."));
                        continue;
                    }

                    Dictionary<string, JsonElement>? propMembers = ReadMembers(propsEl, ignoreCase: true, where + " properties", issues);
                    if (propMembers is null)
                    {
                        continue;
                    }

                    foreach (var kv in propMembers)
                    {
                        string name = UploadFieldParsing.NormalizeHeader(kv.Key);
                        props[name] = JsonValueAsText(kv.Value);
                    }
                }

                string role = (props.GetValueOrDefault(FeatureRoleProperty) ?? "tree").Trim().ToLowerInvariant();
                members.TryGetValue("geometry", out JsonElement geometry);

                if (role == "boundary")
                {
                    boundaryFeatures++;
                    if (boundaryFeatures > 1)
                    {
                        issues.Add(new ImportValidationIssue(UploadIssueCodes.MultipleBoundaryFeatures, IssueSeverity.Refusal,
                            "The export has more than one boundary feature; supply exactly one stand boundary polygon.", FieldName: "Boundary"));
                        continue;
                    }

                    boundaryRing = ReadBoundaryRing(geometry, where, issues, ref boundaryUsable);
                    continue;
                }

                if (role != "tree")
                {
                    issues.Add(new ImportValidationIssue(UploadIssueCodes.UnsupportedGeometry, IssueSeverity.Refusal,
                        $"GeoJSON {where} has feature_role '{role}'; only 'tree' (default) and 'boundary' are understood."));
                    continue;
                }

                foreach (string name in props.Keys)
                {
                    allPropertyNames.Add(name);
                }

                var extras = new SortedDictionary<string, string>(StringComparer.Ordinal);
                string treeId = (props.GetValueOrDefault(GenericTreeListCsvReader.TreeIdColumn) ?? string.Empty).Trim();
                string? featureId = members.TryGetValue("id", out JsonElement idEl) ? JsonValueAsText(idEl)?.Trim() : null;
                if (treeId.Length == 0 && !string.IsNullOrEmpty(featureId))
                {
                    treeId = featureId;
                }
                else if (!string.IsNullOrEmpty(featureId))
                {
                    extras["geojsonFeatureId"] = featureId;
                }

                string label = treeId.Length > 0 ? treeId : where;
                ImportField<LocalPoint2D> position = ReadTreePoint(geometry, label, where, issues, extras);
                trees.Add(MapTree(treeId, label, position, props, extras, stats, issues));
            }

            CheckMeasurementColumns(allPropertyNames, issues);

            WoodlandBoundary? fileBoundary = null;
            if (boundaryRing is not null && boundaryUsable)
            {
                if (WoodlandBoundary.TryCreateLocal(boundaryRing, out WoodlandBoundary? created, out IReadOnlyList<ImportValidationIssue> bIssues,
                        projectionNote: "Boundary polygon from the detection export, in the export's local metre frame."))
                {
                    fileBoundary = created;
                }
                else
                {
                    issues.AddRange(bIssues);
                }
            }

            WoodlandBoundary? boundary = fileBoundary;
            if (UploadStandAssembler.HasRequestBoundary(request))
            {
                if (boundaryFeatures > 0)
                {
                    issues.Add(new ImportValidationIssue(UploadIssueCodes.AmbiguousBoundarySource, IssueSeverity.Refusal,
                        "A boundary was supplied both inside the export and with the upload request; supply exactly one.", FieldName: "Boundary"));
                }
                else
                {
                    boundary = UploadStandAssembler.ResolveRequestBoundary(request, issues);
                }
            }

            if (geoOrigin is not null)
            {
                issues.Add(new ImportValidationIssue(UploadIssueCodes.GeoOriginRecorded, IssueSeverity.Info,
                    string.Create(CultureInfo.InvariantCulture,
                        $"The export declares a geographic origin ({geoOrigin.LatitudeDeg}, {geoOrigin.LongitudeDeg}{(geoOrigin.CrsName is null ? string.Empty : ", " + geoOrigin.CrsName)}). It is kept as metadata only; local distances are unchanged.")));
            }

            AddAdvisories(stats, issues);
            if (issues.Any(i => i.Severity == IssueSeverity.Refusal))
            {
                return (UploadStandAssembler.Refused(issues), format, geoOrigin);
            }

            WoodlandImportResult result = UploadStandAssembler.AssembleAndValidate(
                request, options, sha256, SourceKind, DefaultDatasetTitle, trees, boundary, featureCount, issues);
            return (result, format, geoOrigin);
        }
    }

    private static void CheckCoordinateUnits(Dictionary<string, JsonElement> top, List<ImportValidationIssue> issues)
    {
        string? crsName = null;
        if (top.TryGetValue("crs", out JsonElement crs) && crs.ValueKind == JsonValueKind.Object &&
            crs.TryGetProperty("properties", out JsonElement crsProps) && crsProps.ValueKind == JsonValueKind.Object &&
            crsProps.TryGetProperty("name", out JsonElement nameEl) && nameEl.ValueKind == JsonValueKind.String)
        {
            crsName = nameEl.GetString();
        }

        string? units = top.TryGetValue("coordinate_units", out JsonElement unitsEl) && unitsEl.ValueKind == JsonValueKind.String
            ? unitsEl.GetString()?.Trim().ToLowerInvariant()
            : null;

        if (crsName is not null)
        {
            string lowered = crsName.ToLowerInvariant();
            if (GeographicCrsMarkers.Any(m => lowered.EndsWith(m, StringComparison.Ordinal)))
            {
                issues.Add(new ImportValidationIssue(UploadIssueCodes.GeographicCoordinatesNotSupported, IssueSeverity.Refusal,
                    $"The export's coordinates are geographic degrees ({crsName}). Export tree positions in a projected metre CRS or local plot metres."));
                return;
            }
        }

        if (units is not null && units != "metres" && units != "meters" && units != "m")
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.CoordinateUnitsUndeclared, IssueSeverity.Refusal,
                $"\"coordinate_units\" is '{units}'; only metres are supported."));
            return;
        }

        if (crsName is null && units is null)
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.CoordinateUnitsUndeclared, IssueSeverity.Refusal,
                "The GeoJSON does not say its coordinates are metres. Add a projected \"crs\" member or \"coordinate_units\": \"metres\" (plain GeoJSON is longitude/latitude degrees)."));
        }
    }

    private static UploadGeoOrigin? ReadGeoOrigin(Dictionary<string, JsonElement> top, List<ImportValidationIssue> issues)
    {
        if (!top.TryGetValue("geo_origin", out JsonElement origin) || origin.ValueKind == JsonValueKind.Null)
        {
            return null;
        }

        if (origin.ValueKind == JsonValueKind.Object &&
            origin.TryGetProperty("latitude_deg", out JsonElement lat) && lat.ValueKind == JsonValueKind.Number &&
            origin.TryGetProperty("longitude_deg", out JsonElement lon) && lon.ValueKind == JsonValueKind.Number &&
            lat.TryGetDouble(out double latDeg) && lon.TryGetDouble(out double lonDeg) &&
            double.IsFinite(latDeg) && double.IsFinite(lonDeg) &&
            latDeg >= -90.0 && latDeg <= 90.0 && lonDeg >= -180.0 && lonDeg <= 180.0)
        {
            string? crsName = origin.TryGetProperty("crs", out JsonElement crs) && crs.ValueKind == JsonValueKind.String ? crs.GetString() : null;
            return new UploadGeoOrigin(latDeg, lonDeg, crsName);
        }

        issues.Add(new ImportValidationIssue(UploadIssueCodes.InvalidGeoOrigin, IssueSeverity.Refusal,
            "\"geo_origin\" must be an object with finite \"latitude_deg\" (-90..90) and \"longitude_deg\" (-180..180)."));
        return null;
    }

    private static List<LocalPoint2D>? ReadBoundaryRing(JsonElement geometry, string where, List<ImportValidationIssue> issues, ref bool usable)
    {
        if (geometry.ValueKind != JsonValueKind.Object ||
            !geometry.TryGetProperty("type", out JsonElement gType) || gType.ValueKind != JsonValueKind.String ||
            gType.GetString() != "Polygon" ||
            !geometry.TryGetProperty("coordinates", out JsonElement rings) || rings.ValueKind != JsonValueKind.Array)
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.UnsupportedGeometry, IssueSeverity.Refusal,
                $"GeoJSON {where} is a boundary but its geometry is not a single Polygon.", FieldName: "Boundary"));
            usable = false;
            return null;
        }

        if (rings.GetArrayLength() != 1)
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.BoundaryHolesNotSupported, IssueSeverity.InventoryOnlyBlocker,
                "The boundary polygon has holes (or no ring). Only a single outer ring is supported; the stand stays InventoryOnly.", FieldName: "Boundary"));
            usable = false;
            return null;
        }

        var ring = new List<LocalPoint2D>();
        if (rings[0].ValueKind != JsonValueKind.Array)
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.UnsupportedGeometry, IssueSeverity.Refusal,
                $"GeoJSON {where} boundary ring is not an array of positions.", FieldName: "Boundary"));
            usable = false;
            return null;
        }

        foreach (JsonElement position in rings[0].EnumerateArray())
        {
            if (!TryReadPosition(position, out double x, out double y, out _))
            {
                issues.Add(new ImportValidationIssue(UploadIssueCodes.InvalidNumericValue, IssueSeverity.Refusal,
                    $"GeoJSON {where} boundary has a vertex that is not a pair of finite numbers.", FieldName: "Boundary"));
                usable = false;
                return null;
            }

            ring.Add(new LocalPoint2D(x, y));
        }

        return ring;
    }

    private static ImportField<LocalPoint2D> ReadTreePoint(
        JsonElement geometry, string label, string where, List<ImportValidationIssue> issues, SortedDictionary<string, string> extras)
    {
        const string column = "geometry.coordinates";
        if (geometry.ValueKind != JsonValueKind.Object ||
            !geometry.TryGetProperty("type", out JsonElement gType) || gType.ValueKind != JsonValueKind.String ||
            gType.GetString() != "Point" ||
            !geometry.TryGetProperty("coordinates", out JsonElement coords))
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.UnsupportedGeometry, IssueSeverity.Refusal,
                $"GeoJSON {where} (tree '{label}') must have a Point geometry; tree crowns as polygons are not read.",
                SourceTreeId: label, FieldName: nameof(ImportedTreeRecord.PositionLocalM)));
            return ImportField<LocalPoint2D>.Missing(new FieldEvidence(column, null));
        }

        string raw = coords.GetRawText();
        if (!TryReadPosition(coords, out double x, out double y, out string? third))
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.InvalidNumericValue, IssueSeverity.Refusal,
                $"Tree '{label}' Point coordinates {raw} are not finite numbers.", SourceTreeId: label, FieldName: nameof(ImportedTreeRecord.PositionLocalM)));
            return ImportField<LocalPoint2D>.Missing(new FieldEvidence(column, raw));
        }

        if (third is not null)
        {
            extras["pointThirdOrdinate"] = third;
        }

        return ImportField<LocalPoint2D>.Observed(new LocalPoint2D(x, y), new FieldEvidence(column, raw, RemoteSensingNote));
    }

    private static bool TryReadPosition(JsonElement position, out double x, out double y, out string? third)
    {
        x = 0; y = 0; third = null;
        if (position.ValueKind != JsonValueKind.Array)
        {
            return false;
        }

        int length = position.GetArrayLength();
        if (length < 2 || length > 3 ||
            position[0].ValueKind != JsonValueKind.Number || position[1].ValueKind != JsonValueKind.Number ||
            !position[0].TryGetDouble(out x) || !position[1].TryGetDouble(out y) ||
            !double.IsFinite(x) || !double.IsFinite(y))
        {
            return false;
        }

        if (length == 3)
        {
            if (position[2].ValueKind != JsonValueKind.Number)
            {
                return false;
            }

            third = position[2].GetRawText();
        }

        return true;
    }

    // ------------------------------------------------------------------
    // Shared tree mapping
    // ------------------------------------------------------------------
    private sealed class ItdStats
    {
        public int InferredValues;
    }

    private static void CheckMeasurementColumns(IEnumerable<string> names, List<ImportValidationIssue> issues)
    {
        var set = names.ToHashSet(StringComparer.Ordinal);
        if (set.Contains(GenericTreeListCsvReader.DbhCmColumn) && set.Contains(GenericTreeListCsvReader.DbhMmColumn))
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.AmbiguousDbhColumns, IssueSeverity.Refusal,
                "Both 'dbh_cm' and 'dbh_mm' are present. Supply diameter in one unit only.", FieldName: GenericTreeListCsvReader.DbhCmColumn));
        }

        UploadFieldParsing.RefuseUnknownUnitColumns(set, KnownMeasurementColumns, issues);
    }

    private static ImportedTreeRecord MapTree(
        string treeId,
        string label,
        ImportField<LocalPoint2D> position,
        Dictionary<string, string?> props,
        SortedDictionary<string, string> extras,
        ItdStats stats,
        List<ImportValidationIssue> issues)
    {
        string? Prop(string name) => props.GetValueOrDefault(name);

        ImportField<double> height = UploadFieldParsing.ParseMeasurement(
            Prop(GenericTreeListCsvReader.HeightColumn), GenericTreeListCsvReader.HeightColumn, FieldProvenance.Observed, label,
            nameof(ImportedTreeRecord.HeightM), issues, note: RemoteSensingNote);

        // Crown: a supplied radius is used as-is; otherwise an equivalent-circle radius from the crown area.
        ImportField<double> crown;
        string? rawRadius = Prop(GenericTreeListCsvReader.CrownRadiusColumn);
        string? rawArea = Prop(CrownAreaColumn);
        if (!string.IsNullOrWhiteSpace(rawRadius))
        {
            crown = UploadFieldParsing.ParseMeasurement(
                rawRadius, GenericTreeListCsvReader.CrownRadiusColumn, FieldProvenance.Observed, label,
                nameof(ImportedTreeRecord.CrownRadiusM), issues, note: RemoteSensingNote);
            if (!string.IsNullOrWhiteSpace(rawArea))
            {
                extras["crownAreaM2"] = rawArea.Trim();
            }
        }
        else
        {
            ImportField<double> area = UploadFieldParsing.ParseMeasurement(
                rawArea, CrownAreaColumn, FieldProvenance.Observed, label, nameof(ImportedTreeRecord.CrownRadiusM), issues);
            if (area.IsMissing)
            {
                crown = ImportField<double>.Missing(new FieldEvidence(GenericTreeListCsvReader.CrownRadiusColumn, null));
            }
            else
            {
                double radius = Math.Sqrt(area.Value / Math.PI);
                crown = ImportField<double>.Inferred(radius, new FieldEvidence(
                    CrownAreaColumn,
                    rawArea!.Trim(),
                    "crown_radius_m = sqrt(crown_area_m2 / pi): equivalent-circle radius from a remote-sensed crown area"));
                stats.InferredValues++;
            }
        }

        // DBH and species: only when supplied; Inferred unless the export declares field verification.
        FieldProvenance dbhProvenance = ParseDeclared(Prop(DbhProvenanceColumn), DbhProvenanceColumn, label, treeId, issues);
        ImportField<double> dbh = props.ContainsKey(GenericTreeListCsvReader.DbhMmColumn)
            ? UploadFieldParsing.ParseMeasurement(Prop(GenericTreeListCsvReader.DbhMmColumn), GenericTreeListCsvReader.DbhMmColumn, dbhProvenance, label,
                nameof(ImportedTreeRecord.DbhCm), issues, divisor: 10.0, note: DescribeDeclared(dbhProvenance, "DBH") + "; converted from millimetres (value / 10)")
            : UploadFieldParsing.ParseMeasurement(Prop(GenericTreeListCsvReader.DbhCmColumn), GenericTreeListCsvReader.DbhCmColumn, dbhProvenance, label,
                nameof(ImportedTreeRecord.DbhCm), issues, note: DescribeDeclared(dbhProvenance, "DBH"));
        if (!dbh.IsMissing && dbh.Provenance == FieldProvenance.Inferred)
        {
            stats.InferredValues++;
        }

        FieldProvenance speciesProvenance = ParseDeclared(Prop(SpeciesProvenanceColumn), SpeciesProvenanceColumn, label, treeId, issues);
        string? rawSpecies = Prop(GenericTreeListCsvReader.SpeciesColumn);
        ImportField<string> species;
        if (string.IsNullOrWhiteSpace(rawSpecies))
        {
            species = ImportField<string>.Missing(new FieldEvidence(GenericTreeListCsvReader.SpeciesColumn, rawSpecies));
        }
        else
        {
            species = UploadFieldParsing.WithProvenance(rawSpecies.Trim(), speciesProvenance,
                new FieldEvidence(GenericTreeListCsvReader.SpeciesColumn, rawSpecies, DescribeDeclared(speciesProvenance, "species")));
            if (speciesProvenance == FieldProvenance.Inferred)
            {
                stats.InferredValues++;
            }
        }

        // Status: only when supplied. Remote classification of dead crowns is Inferred.
        string? rawStatus = Prop(GenericTreeListCsvReader.StatusColumn);
        if (!UploadFieldParsing.TryParseStatus(rawStatus, GenericTreeListCsvReader.StatusColumn, FieldProvenance.Inferred,
                out ImportField<TreeVitalStatus> status, out string? deadwoodForm))
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.InvalidStatusValue, IssueSeverity.Refusal,
                $"Tree '{label}' status '{rawStatus!.Trim()}' is not one of alive, dead, snag, stump or unknown.",
                SourceTreeId: treeId, FieldName: nameof(ImportedTreeRecord.VitalStatus)));
        }

        if (deadwoodForm is not null)
        {
            extras["deadwoodForm"] = deadwoodForm;
        }

        foreach (var kv in props)
        {
            if (!RecognisedColumns.Contains(kv.Key) && !string.IsNullOrWhiteSpace(kv.Value))
            {
                extras["upload:" + kv.Key] = kv.Value.Trim();
            }
        }

        string? detection = Prop(DetectionSourceColumn);
        if (!string.IsNullOrWhiteSpace(detection))
        {
            extras["detectionSource"] = detection.Trim();
        }

        return new ImportedTreeRecord
        {
            SourceTreeId = treeId,
            RawSpeciesName = species,
            SpeciesMapping = WoodlandSpeciesMapper.Map(rawSpecies),
            VitalStatus = status,
            PositionLocalM = position,
            DbhCm = dbh,
            HeightM = height,
            CrownRadiusM = crown,
            AgeYears = ImportField<int>.Missing(new FieldEvidence("age", null, "not estimated from remote sensing")),
            ExtraAttributes = UploadStandAssembler.Freeze(extras),
        };
    }

    private static FieldProvenance ParseDeclared(string? raw, string column, string label, string treeId, List<ImportValidationIssue> issues)
    {
        FieldProvenance? parsed = UploadFieldParsing.ParseProvenanceToken(raw, FieldProvenance.Inferred);
        if (parsed is null)
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.InvalidProvenanceValue, IssueSeverity.Refusal,
                $"Tree '{label}' {column} '{raw!.Trim()}' is not 'observed' (field-verified) or 'inferred'.", SourceTreeId: treeId, FieldName: column));
            return FieldProvenance.Inferred;
        }

        return parsed.Value;
    }

    private static string DescribeDeclared(FieldProvenance provenance, string what) => provenance == FieldProvenance.Observed
        ? $"{what} declared field-verified by the export"
        : $"{what} from external allometry or classification in the detection export (not field-measured)";

    private static void AddAdvisories(ItdStats stats, List<ImportValidationIssue> issues)
    {
        issues.Add(new ImportValidationIssue(UploadIssueCodes.RemoteSensingUnderstoreyOmission, IssueSeverity.Warning, UnderstoreyCaveat));
        issues.Add(new ImportValidationIssue(UploadIssueCodes.RemoteSensedCanopyProvenance, IssueSeverity.Info, CanopyProvenanceCaveat));
        if (stats.InferredValues > 0)
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.InferredMeasurementsPresent, IssueSeverity.Warning,
                $"{stats.InferredValues} value(s) in this export are Inferred (derived by the detection tool or by crown-area conversion), not measured on the ground."));
        }
    }

    /// <summary>Reads object members, refusing any repeated name (case-insensitive when asked).</summary>
    private static Dictionary<string, JsonElement>? ReadMembers(JsonElement obj, bool ignoreCase, string where, List<ImportValidationIssue> issues)
    {
        var members = new Dictionary<string, JsonElement>(ignoreCase ? StringComparer.OrdinalIgnoreCase : StringComparer.Ordinal);
        foreach (JsonProperty property in obj.EnumerateObject())
        {
            string key = ignoreCase ? property.Name.Trim() : property.Name;
            if (!members.TryAdd(key, property.Value))
            {
                issues.Add(new ImportValidationIssue(UploadIssueCodes.DuplicateProperty, IssueSeverity.Refusal,
                    $"GeoJSON {where} repeats the member '{property.Name}'; the file is ambiguous.", FieldName: property.Name));
                return null;
            }
        }

        return members;
    }

    private static string? JsonValueAsText(JsonElement value) => value.ValueKind switch
    {
        JsonValueKind.Null or JsonValueKind.Undefined => null,
        JsonValueKind.String => value.GetString(),
        JsonValueKind.True => "true",
        JsonValueKind.False => "false",
        _ => value.GetRawText(),
    };
}
