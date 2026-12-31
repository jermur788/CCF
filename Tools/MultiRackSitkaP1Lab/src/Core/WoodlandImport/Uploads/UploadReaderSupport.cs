using System.Globalization;
using System.Text;

namespace SitkaP1.Core.WoodlandImport.Uploads;

/// <summary>Shared parsing rules for upload readers: headers, finite invariant numbers, status and provenance tokens.</summary>
internal static class UploadFieldParsing
{
    private static readonly UTF8Encoding StrictUtf8 = new(encoderShouldEmitUTF8Identifier: false, throwOnInvalidBytes: true);

    public static string NormalizeHeader(string raw) => raw.Trim().ToLowerInvariant();

    /// <summary>Strict UTF-8 decode with an optional BOM stripped. Returns false for invalid UTF-8 or embedded NUL characters.</summary>
    public static bool TryDecodeUtf8(ReadOnlySpan<byte> bytes, out string text)
    {
        text = string.Empty;
        if (bytes.Length >= 3 && bytes[0] == 0xEF && bytes[1] == 0xBB && bytes[2] == 0xBF)
        {
            bytes = bytes[3..];
        }

        try
        {
            text = StrictUtf8.GetString(bytes);
        }
        catch (DecoderFallbackException)
        {
            return false;
        }

        return !text.Contains('\0');
    }

    /// <summary>Maps normalised header names to column indexes; any repeated name is a refusal.</summary>
    public static Dictionary<string, int>? BuildHeaderMap(IReadOnlyList<string> header, List<ImportValidationIssue> issues)
    {
        var map = new Dictionary<string, int>(StringComparer.Ordinal);
        bool ok = true;
        for (int i = 0; i < header.Count; i++)
        {
            string name = NormalizeHeader(header[i]);
            if (name.Length == 0)
            {
                issues.Add(new ImportValidationIssue(
                    UploadIssueCodes.MissingRequiredColumn,
                    IssueSeverity.Refusal,
                    $"Header column {i + 1} has no name; every column needs a name."));
                ok = false;
                continue;
            }

            if (!map.TryAdd(name, i))
            {
                issues.Add(new ImportValidationIssue(
                    UploadIssueCodes.DuplicateColumn,
                    IssueSeverity.Refusal,
                    $"Column '{name}' appears more than once (names are compared without case); the file is ambiguous.",
                    FieldName: name));
                ok = false;
            }
        }

        return ok ? map : null;
    }

    /// <summary>
    /// Refuses any measurement column whose unit is not one this reader understands, for example <c>dbh</c>,
    /// <c>dbh_in</c>, <c>height_ft</c> or <c>crown_diameter_m</c>, so a value is never read in the wrong unit.
    /// </summary>
    public static void RefuseUnknownUnitColumns(
        IEnumerable<string> headerNames,
        IReadOnlyCollection<string> knownMeasurementColumns,
        List<ImportValidationIssue> issues)
    {
        // A column is a measurement when it is exactly one of these stems or a stem followed by "_<unit>".
        // Descriptive columns such as crown_class keep their place as retained extra attributes.
        string[] measurementStems = ["dbh", "height", "diameter", "crown_radius", "crown_diameter", "crown_width", "crown_area"];
        foreach (string name in headerNames.OrderBy(n => n, StringComparer.Ordinal))
        {
            if (knownMeasurementColumns.Contains(name) || name.EndsWith("_provenance", StringComparison.Ordinal))
            {
                continue;
            }

            foreach (string stem in measurementStems)
            {
                if (name == stem || name.StartsWith(stem + "_", StringComparison.Ordinal))
                {
                    issues.Add(new ImportValidationIssue(
                        UploadIssueCodes.UnknownMeasurementUnitColumn,
                        IssueSeverity.Refusal,
                        $"Column '{name}' looks like a measurement but its unit is not supported. Supported columns: {string.Join(", ", knownMeasurementColumns.OrderBy(n => n, StringComparer.Ordinal))}.",
                        FieldName: name));
                    break;
                }
            }
        }
    }

    public static bool TryParseFiniteDouble(string raw, out double value) =>
        double.TryParse(raw.Trim(), NumberStyles.Float, CultureInfo.InvariantCulture, out value) && double.IsFinite(value);

    /// <summary>
    /// Reads one non-negative measurement. Blank stays Missing (never estimated). An unreadable, non-finite or negative
    /// value is a refusal and the field is left Missing.
    /// </summary>
    public static ImportField<double> ParseMeasurement(
        string? raw,
        string column,
        FieldProvenance provenance,
        string treeId,
        string fieldName,
        List<ImportValidationIssue> issues,
        double divisor = 1.0,
        string? note = null)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return ImportField<double>.Missing(new FieldEvidence(column, raw));
        }

        if (!TryParseFiniteDouble(raw, out double parsed))
        {
            issues.Add(new ImportValidationIssue(
                UploadIssueCodes.InvalidNumericValue,
                IssueSeverity.Refusal,
                $"Tree '{treeId}' column '{column}' value '{raw.Trim()}' is not a finite number (use a dot for decimals).",
                SourceTreeId: treeId,
                FieldName: fieldName));
            return ImportField<double>.Missing(new FieldEvidence(column, raw));
        }

        if (parsed < 0.0)
        {
            issues.Add(new ImportValidationIssue(
                UploadIssueCodes.NegativeMeasurement,
                IssueSeverity.Refusal,
                $"Tree '{treeId}' column '{column}' value '{raw.Trim()}' is negative; a size cannot be negative.",
                SourceTreeId: treeId,
                FieldName: fieldName));
            return ImportField<double>.Missing(new FieldEvidence(column, raw));
        }

        return WithProvenance(parsed / divisor, provenance, new FieldEvidence(column, raw.Trim(), note));
    }

    /// <summary>Reads a local (x, z) position. If either ordinate is blank the position stays Missing.</summary>
    public static ImportField<LocalPoint2D> ParsePosition(
        string? rawX,
        string? rawZ,
        string xColumn,
        string zColumn,
        FieldProvenance provenance,
        string treeId,
        List<ImportValidationIssue> issues,
        string? note = null)
    {
        string sourceColumns = xColumn + "," + zColumn;
        string rawJoined = (rawX ?? string.Empty).Trim() + "," + (rawZ ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(rawX) || string.IsNullOrWhiteSpace(rawZ))
        {
            return ImportField<LocalPoint2D>.Missing(new FieldEvidence(sourceColumns, rawJoined));
        }

        if (!TryParseFiniteDouble(rawX, out double x) || !TryParseFiniteDouble(rawZ, out double z))
        {
            issues.Add(new ImportValidationIssue(
                UploadIssueCodes.InvalidNumericValue,
                IssueSeverity.Refusal,
                $"Tree '{treeId}' position '{rawJoined}' is not a pair of finite numbers.",
                SourceTreeId: treeId,
                FieldName: nameof(ImportedTreeRecord.PositionLocalM)));
            return ImportField<LocalPoint2D>.Missing(new FieldEvidence(sourceColumns, rawJoined));
        }

        return WithProvenance(new LocalPoint2D(x, z), provenance, new FieldEvidence(sourceColumns, rawJoined, note));
    }

    /// <summary>observed / inferred / simulated (case-insensitive). Blank gives <paramref name="defaultValue"/>; anything else is null.</summary>
    public static FieldProvenance? ParseProvenanceToken(string? raw, FieldProvenance defaultValue)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return defaultValue;
        }

        return raw.Trim().ToLowerInvariant() switch
        {
            "observed" => FieldProvenance.Observed,
            "inferred" => FieldProvenance.Inferred,
            // Kept so the shared validator refuses it with its standard SimulatedFieldAtYearZero code.
            "simulated" => FieldProvenance.Simulated,
            _ => null,
        };
    }

    /// <summary>
    /// alive/living/live -&gt; Alive; dead/snag/stump -&gt; Dead (snag/stump kept as a deadwood form); blank or unknown -&gt; Missing.
    /// Returns false for any other word.
    /// </summary>
    public static bool TryParseStatus(
        string? raw,
        string column,
        FieldProvenance provenance,
        out ImportField<TreeVitalStatus> status,
        out string? deadwoodForm)
    {
        deadwoodForm = null;
        if (string.IsNullOrWhiteSpace(raw))
        {
            status = ImportField<TreeVitalStatus>.Missing(new FieldEvidence(column, raw));
            return true;
        }

        string token = raw.Trim().ToLowerInvariant();
        var evidence = new FieldEvidence(column, raw.Trim());
        switch (token)
        {
            case "alive":
            case "living":
            case "live":
                status = WithProvenance(TreeVitalStatus.Alive, provenance, evidence);
                return true;
            case "dead":
                status = WithProvenance(TreeVitalStatus.Dead, provenance, evidence);
                return true;
            case "snag":
            case "stump":
                deadwoodForm = token;
                status = WithProvenance(TreeVitalStatus.Dead, provenance, evidence with { Note = "deadwood form: " + token });
                return true;
            case "unknown":
                status = ImportField<TreeVitalStatus>.Missing(evidence);
                return true;
            default:
                status = ImportField<TreeVitalStatus>.Missing(evidence);
                return false;
        }
    }

    public static ImportField<T> WithProvenance<T>(T value, FieldProvenance provenance, FieldEvidence evidence) => provenance switch
    {
        FieldProvenance.Inferred => ImportField<T>.Inferred(value, evidence),
        FieldProvenance.Simulated => ImportField<T>.Simulated(value, evidence),
        FieldProvenance.Missing => ImportField<T>.Missing(evidence),
        _ => ImportField<T>.Observed(value, evidence),
    };

    public static string? Cell(string[] row, Dictionary<string, int> map, string column) =>
        map.TryGetValue(column, out int index) ? row[index] : null;
}

/// <summary>
/// Shared stand assembly for upload readers: request boundary, declared-hash check, attribution, canonical tree order,
/// translation-only normalisation and the existing <see cref="WoodlandImportValidator"/>.
/// </summary>
internal static class UploadStandAssembler
{
    public const string DefaultPublisher = "Local upload (publisher not declared)";
    public const string DefaultLicence = "Not declared (private local upload)";
    public const string DefaultCitation = "Local upload; no published citation.";

    public static WoodlandImportResult Refused(List<ImportValidationIssue> issues)
    {
        issues.Sort(WoodlandImportValidator.CompareIssues);
        return new WoodlandImportResult
        {
            Readiness = WoodlandReadiness.Refused,
            Stand = null,
            Issues = issues.AsReadOnly(),
        };
    }

    /// <summary>Copies the importer's boundary rules: a boundary is only ever supplied, never inferred from trees.</summary>
    public static bool HasRequestBoundary(WoodlandImportRequest request) =>
        request.SurveyedBoundary is not null ||
        request.RawLocalBoundaryVertices is not null ||
        request.RawGeoBoundaryVertices is not null;

    public static WoodlandBoundary? ResolveRequestBoundary(WoodlandImportRequest request, List<ImportValidationIssue> issues)
    {
        WoodlandBoundary? boundary = null;
        IReadOnlyList<ImportValidationIssue> boundaryIssues = Array.Empty<ImportValidationIssue>();
        bool ok = true;

        if (request.SurveyedBoundary is not null)
        {
            ok = WoodlandBoundary.TryCreateLocal(
                request.SurveyedBoundary.VerticesLocalM,
                out boundary,
                out boundaryIssues,
                request.SurveyedBoundary.CoordinateSource,
                request.SurveyedBoundary.GeographicCentroid,
                request.SurveyedBoundary.ProjectionNote);
        }
        else if (request.RawLocalBoundaryVertices is not null)
        {
            ok = WoodlandBoundary.TryCreateLocal(request.RawLocalBoundaryVertices, out boundary, out boundaryIssues);
        }
        else if (request.RawGeoBoundaryVertices is not null)
        {
            ok = WoodlandBoundary.TryCreateFromGeographic(request.RawGeoBoundaryVertices, out boundary, out boundaryIssues);
        }

        if (!ok)
        {
            issues.AddRange(boundaryIssues);
            return null;
        }

        return boundary;
    }

    public static WoodlandImportResult AssembleAndValidate(
        WoodlandImportRequest request,
        WoodlandImportOptions options,
        string computedSha256,
        string sourceKind,
        string defaultDatasetTitle,
        List<ImportedTreeRecord> trees,
        WoodlandBoundary? boundary,
        IEnumerable<string> columns,
        int totalRowsScanned,
        List<ImportValidationIssue> issues)
    {
        string? verifiedDeclared = VerifyDeclaredSha256(request.AttributionOverride, computedSha256, issues);

        bool anyTreeHasPosition = trees.Any(t => !t.PositionLocalM.IsMissing);
        if (boundary is not null && boundary.CoordinateSource == BoundaryCoordinateSource.GeographicTangentPlane && anyTreeHasPosition)
        {
            // Same rule as the existing importer (F-05): a tangent-plane boundary is not registered to local tree metres.
            issues.Add(new ImportValidationIssue(
                "BoundaryTreeFrameMismatch",
                IssueSeverity.InventoryOnlyBlocker,
                "Geographic tangent-plane boundary cannot be registered to plot-local tree coordinates. Supply a boundary in the same local metre frame; stand retained as InventoryOnly.",
                FieldName: "Boundary"));
            boundary = null;
        }

        int living = 0, dead = 0, unknown = 0;
        foreach (ImportedTreeRecord tree in trees)
        {
            if (tree.IsConservativelyLiving)
            {
                living++;
                if (tree.VitalStatus.IsMissing || tree.VitalStatus.Value == TreeVitalStatus.Unknown)
                {
                    unknown++;
                }
            }
            else
            {
                dead++;
            }
        }

        trees.Sort(static (a, b) => StringComparer.Ordinal.Compare(a.SourceTreeId, b.SourceTreeId));
        var (normalizedBoundary, normalizedTrees, origin) = LocalCoordinateNormalizer.Normalize(boundary, trees);

        ImportSourceAttribution attribution = request.AttributionOverride is not null
            ? request.AttributionOverride with
            {
                // The stand always carries the hash the reader computed; a caller value can only be checked, never stored as fact.
                ArchiveSha256 = computedSha256,
                DeclaredArchiveSha256 = verifiedDeclared,
            }
            : new ImportSourceAttribution
            {
                DatasetTitle = defaultDatasetTitle,
                Publisher = DefaultPublisher,
                Licence = DefaultLicence,
                Citation = DefaultCitation,
                ArchiveSha256 = computedSha256,
            };

        string plotName = attribution.SourcePlotId ?? sourceKind;
        var stand = new WoodlandImportStand
        {
            StandId = $"wu-v1-{sourceKind}-{computedSha256[..12]}",
            PlotName = plotName,
            CountryCode = null,
            Attribution = attribution,
            Boundary = normalizedBoundary,
            CoordinateOrigin = origin,
            Trees = normalizedTrees,
            TotalArchiveRowsScanned = totalRowsScanned,
            TotalMeasurementRowsScanned = 0,
            ArchiveUncompressedBytes = request.ArchiveBytes.Length,
            LivingStemCount = living,
            DeadStemCount = dead,
            UnknownStatusStemCount = unknown,
        };

        var result = WoodlandImportValidator.Validate(stand, options, issues);
        if (result.Stand is null) return result;
        var terrain = SurveyTerrainReader.Read(stand, columns, sourceKind == DroneLidarItdReader.SourceKind);
        return terrain is null ? result : result with { SurveyTerrain = terrain };
    }

    /// <summary>Same declared-hash rule as the existing importer: a declared hash is verified, a mismatch is refused.</summary>
    private static string? VerifyDeclaredSha256(ImportSourceAttribution? attributionOverride, string computed, List<ImportValidationIssue> issues)
    {
        if (attributionOverride is null)
        {
            return null;
        }

        string? declaredA = string.IsNullOrWhiteSpace(attributionOverride.DeclaredArchiveSha256) ? null : attributionOverride.DeclaredArchiveSha256.Trim();
        string? declaredB = string.IsNullOrWhiteSpace(attributionOverride.ArchiveSha256) ? null : attributionOverride.ArchiveSha256.Trim();
        if (declaredA is not null && declaredB is not null && !declaredA.Equals(declaredB, StringComparison.OrdinalIgnoreCase))
        {
            issues.Add(new ImportValidationIssue(
                "ArchiveSha256Mismatch",
                IssueSeverity.Refusal,
                $"Attribution declares two different SHA-256 values ('{declaredB}' and '{declaredA}').",
                FieldName: nameof(ImportSourceAttribution.ArchiveSha256)));
            return null;
        }

        string? declared = declaredA ?? declaredB;
        if (declared is null)
        {
            return null;
        }

        if (!declared.Equals(computed, StringComparison.OrdinalIgnoreCase))
        {
            issues.Add(new ImportValidationIssue(
                "ArchiveSha256Mismatch",
                IssueSeverity.Refusal,
                $"Declared SHA-256 '{declared}' does not match the SHA-256 '{computed}' computed from the uploaded bytes.",
                FieldName: nameof(ImportSourceAttribution.ArchiveSha256)));
            return null;
        }

        return declared.ToLowerInvariant();
    }

    public static IReadOnlyDictionary<string, string> Freeze(SortedDictionary<string, string> extras) =>
        extras.Count == 0
            ? ImportedTreeRecord.EmptyAttributes
            : new System.Collections.ObjectModel.ReadOnlyDictionary<string, string>(new Dictionary<string, string>(extras, StringComparer.Ordinal));
}
