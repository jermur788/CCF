namespace SitkaP1.Core.WoodlandImport.Uploads;

/// <summary>
/// Reads a field-survey tree list from UTF-8 CSV or TSV.
/// </summary>
/// <remarks>
/// Required columns: <c>tree_id</c>, <c>x_m</c>, and exactly one of <c>z_m</c> or <c>y_m</c> (both mean the second
/// horizontal axis in local metres, stored as <see cref="LocalPoint2D.YM"/>). Optional columns: <c>species</c>,
/// <c>dbh_cm</c> or <c>dbh_mm</c>, <c>height_m</c>, <c>crown_radius_m</c>, <c>status</c>, <c>microhabitat_notes</c>,
/// one ground reading in metres (<c>elevation_m</c>, <c>elev_m</c> or <c>ground_elevation_m</c>), and
/// <c>provenance</c> (observed / inferred; simulated is refused at Year 0). An absent column defaults to Observed.
/// A blank cell marks supplied values Inferred with a note explaining their unknown provenance. Header names ignore case and surrounding
/// spaces. Every row is kept as a tree; nothing is estimated, substituted or deleted. Other columns are kept verbatim
/// as <c>upload:&lt;column&gt;</c> attributes.
/// </remarks>
public sealed class GenericTreeListCsvReader : IWoodlandImportReader
{
    public const string SourceKind = "tree-list";
    public const string DefaultDatasetTitle = "Local tree-list upload";

    internal const string TreeIdColumn = "tree_id";
    internal const string XColumn = "x_m";
    internal const string ZColumn = "z_m";
    internal const string YColumn = "y_m";
    internal const string SpeciesColumn = "species";
    internal const string DbhCmColumn = "dbh_cm";
    internal const string DbhMmColumn = "dbh_mm";
    internal const string HeightColumn = "height_m";
    internal const string CrownRadiusColumn = "crown_radius_m";
    internal const string StatusColumn = "status";
    internal const string MicrohabitatNotesColumn = "microhabitat_notes";
    internal const string ProvenanceColumn = "provenance";

    private static readonly string[] KnownMeasurementColumns = [DbhCmColumn, DbhMmColumn, HeightColumn, CrownRadiusColumn];

    private static readonly HashSet<string> RecognisedColumns = new(StringComparer.Ordinal)
    {
        TreeIdColumn, XColumn, ZColumn, YColumn, SpeciesColumn, DbhCmColumn, DbhMmColumn, HeightColumn,
        CrownRadiusColumn, StatusColumn, MicrohabitatNotesColumn, ProvenanceColumn,
    };

    public WoodlandImportResult Read(WoodlandImportRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        WoodlandImportOptions options = request.Options ?? WoodlandImportOptions.Default;
        var issues = new List<ImportValidationIssue>();

        if (request.ArchiveBytes.IsEmpty)
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.UploadEmpty, IssueSeverity.Refusal, "The tree list is empty."));
            return UploadStandAssembler.Refused(issues);
        }

        string sha256 = WoodlandImportSerializer.ComputeSha256Hex(request.ArchiveBytes.Span);

        if (request.ArchiveBytes.Length > options.MaxUncompressedBytes)
        {
            issues.Add(new ImportValidationIssue(
                UploadIssueCodes.UploadTooLarge,
                IssueSeverity.Refusal,
                $"The tree list is {request.ArchiveBytes.Length} bytes, more than the {options.MaxUncompressedBytes}-byte cap."));
            return UploadStandAssembler.Refused(issues);
        }

        if (!UploadFieldParsing.TryDecodeUtf8(request.ArchiveBytes.Span, out string text))
        {
            issues.Add(new ImportValidationIssue(UploadIssueCodes.UploadNotUtf8, IssueSeverity.Refusal, "The tree list is not valid UTF-8 text."));
            return UploadStandAssembler.Refused(issues);
        }

        if (!DelimitedTextParser.TryParse(text, options.MaxTotalRecords, issues, out DelimitedTextTable? table) || table is null)
        {
            return UploadStandAssembler.Refused(issues);
        }

        Dictionary<string, int> map = table.HeaderMap;

        string? zColumn = ResolveHeaders(map, issues);
        if (zColumn is null || issues.Any(i => i.Severity == IssueSeverity.Refusal))
        {
            return UploadStandAssembler.Refused(issues);
        }

        WoodlandBoundary? boundary = UploadStandAssembler.ResolveRequestBoundary(request, issues);

        string[] extraColumns = map.Keys.Where(k => !RecognisedColumns.Contains(k)).OrderBy(k => k, StringComparer.Ordinal).ToArray();
        if (extraColumns.Length > 0)
        {
            issues.Add(new ImportValidationIssue(
                UploadIssueCodes.ExtraColumnsRetained,
                IssueSeverity.Info,
                $"Columns not used by the simulator were kept verbatim as tree attributes: {string.Join(", ", extraColumns)}."));
        }

        var trees = new List<ImportedTreeRecord>(table.Rows.Count);
        for (int r = 0; r < table.Rows.Count; r++)
        {
            trees.Add(MapRow(table.Rows[r], table.RowLineNumbers[r], map, zColumn, extraColumns, issues));
        }

        return UploadStandAssembler.AssembleAndValidate(
            request, options, sha256, SourceKind, DefaultDatasetTitle, trees, boundary, map.Keys, table.Rows.Count, issues);
    }

    /// <summary>Checks required and mutually exclusive columns; returns the second-axis column name or null.</summary>
    private static string? ResolveHeaders(Dictionary<string, int> map, List<ImportValidationIssue> issues)
    {
        foreach (string required in new[] { TreeIdColumn, XColumn })
        {
            if (!map.ContainsKey(required))
            {
                issues.Add(new ImportValidationIssue(
                    UploadIssueCodes.MissingRequiredColumn,
                    IssueSeverity.Refusal,
                    $"Required column '{required}' is missing.",
                    FieldName: required));
            }
        }

        bool hasZ = map.ContainsKey(ZColumn);
        bool hasY = map.ContainsKey(YColumn);
        if (hasZ && hasY)
        {
            issues.Add(new ImportValidationIssue(
                UploadIssueCodes.AmbiguousCoordinateColumns,
                IssueSeverity.Refusal,
                "Both 'z_m' and 'y_m' are present. Supply only one: both mean the second horizontal axis in local metres.",
                FieldName: ZColumn));
        }
        else if (!hasZ && !hasY)
        {
            issues.Add(new ImportValidationIssue(
                UploadIssueCodes.MissingRequiredColumn,
                IssueSeverity.Refusal,
                "Required column 'z_m' (or 'y_m') is missing.",
                FieldName: ZColumn));
        }

        if (map.ContainsKey(DbhCmColumn) && map.ContainsKey(DbhMmColumn))
        {
            issues.Add(new ImportValidationIssue(
                UploadIssueCodes.AmbiguousDbhColumns,
                IssueSeverity.Refusal,
                "Both 'dbh_cm' and 'dbh_mm' are present. Supply diameter in one unit only.",
                FieldName: DbhCmColumn));
        }

        UploadFieldParsing.RefuseUnknownUnitColumns(map.Keys, KnownMeasurementColumns, issues);
        return hasZ ? ZColumn : (hasY ? YColumn : null);
    }

    private static ImportedTreeRecord MapRow(
        string[] row,
        int lineNumber,
        Dictionary<string, int> map,
        string zColumn,
        string[] extraColumns,
        List<ImportValidationIssue> issues)
    {
        string treeId = (UploadFieldParsing.Cell(row, map, TreeIdColumn) ?? string.Empty).Trim();
        string label = treeId.Length > 0 ? treeId : $"line {lineNumber}";

        string? rawProvenance = UploadFieldParsing.Cell(row, map, ProvenanceColumn);
        bool blankProvenance = rawProvenance is not null && string.IsNullOrWhiteSpace(rawProvenance);
        FieldProvenance? parsedProvenance = UploadFieldParsing.ParseProvenanceToken(
            rawProvenance, blankProvenance ? FieldProvenance.Inferred : FieldProvenance.Observed);
        if (parsedProvenance is null)
        {
            issues.Add(new ImportValidationIssue(
                UploadIssueCodes.InvalidProvenanceValue,
                IssueSeverity.Refusal,
                $"Tree '{label}' provenance '{rawProvenance!.Trim()}' is not 'observed' or 'inferred'.",
                SourceTreeId: treeId,
                FieldName: ProvenanceColumn));
        }

        FieldProvenance provenance = parsedProvenance ?? FieldProvenance.Observed;

        string? rawSpecies = UploadFieldParsing.Cell(row, map, SpeciesColumn);
        ImportField<string> speciesField = string.IsNullOrWhiteSpace(rawSpecies)
            ? ImportField<string>.Missing(new FieldEvidence(SpeciesColumn, rawSpecies))
            : UploadFieldParsing.WithProvenance(rawSpecies.Trim(), provenance, new FieldEvidence(SpeciesColumn, rawSpecies));

        ImportField<LocalPoint2D> position = UploadFieldParsing.ParsePosition(
            UploadFieldParsing.Cell(row, map, XColumn),
            UploadFieldParsing.Cell(row, map, zColumn),
            XColumn,
            zColumn,
            provenance,
            label,
            issues,
            zColumn == YColumn ? "y_m read as the second horizontal axis (local Z metres)" : null);

        ImportField<double> dbh = map.ContainsKey(DbhMmColumn)
            ? UploadFieldParsing.ParseMeasurement(
                UploadFieldParsing.Cell(row, map, DbhMmColumn), DbhMmColumn, provenance, label,
                nameof(ImportedTreeRecord.DbhCm), issues, divisor: 10.0, note: "converted from millimetres (value / 10)")
            : UploadFieldParsing.ParseMeasurement(
                UploadFieldParsing.Cell(row, map, DbhCmColumn), DbhCmColumn, provenance, label,
                nameof(ImportedTreeRecord.DbhCm), issues);

        ImportField<double> height = UploadFieldParsing.ParseMeasurement(
            UploadFieldParsing.Cell(row, map, HeightColumn), HeightColumn, provenance, label, nameof(ImportedTreeRecord.HeightM), issues);
        ImportField<double> crown = UploadFieldParsing.ParseMeasurement(
            UploadFieldParsing.Cell(row, map, CrownRadiusColumn), CrownRadiusColumn, provenance, label, nameof(ImportedTreeRecord.CrownRadiusM), issues);

        string? rawStatus = UploadFieldParsing.Cell(row, map, StatusColumn);
        if (!UploadFieldParsing.TryParseStatus(rawStatus, StatusColumn, provenance, out ImportField<TreeVitalStatus> status, out string? deadwoodForm))
        {
            issues.Add(new ImportValidationIssue(
                UploadIssueCodes.InvalidStatusValue,
                IssueSeverity.Refusal,
                $"Tree '{label}' status '{rawStatus!.Trim()}' is not one of alive, dead, snag, stump or unknown.",
                SourceTreeId: treeId,
                FieldName: nameof(ImportedTreeRecord.VitalStatus)));
        }

        var extras = new SortedDictionary<string, string>(StringComparer.Ordinal);
        if (deadwoodForm is not null)
        {
            extras["deadwoodForm"] = deadwoodForm;
        }

        string? notes = UploadFieldParsing.Cell(row, map, MicrohabitatNotesColumn);
        if (!string.IsNullOrWhiteSpace(notes))
        {
            extras["microhabitatNotes"] = notes.Trim();
        }

        foreach (string column in extraColumns)
        {
            string value = row[map[column]];
            if (!string.IsNullOrWhiteSpace(value))
            {
                extras["upload:" + column] = value.Trim();
            }
        }

        ImportField<T> WithRowNote<T>(ImportField<T> field)
        {
            if (!blankProvenance || field.IsMissing || field.Evidence is not { } evidence)
            {
                return field;
            }

            const string note = "Provenance is Unknown because the provenance cell was blank.";
            string combined = evidence.Note is null ? note : evidence.Note + ". " + note;
            return field with { Evidence = evidence with { Note = combined } };
        }

        return new ImportedTreeRecord
        {
            SourceTreeId = treeId,
            RawSpeciesName = WithRowNote(speciesField),
            SpeciesMapping = WoodlandSpeciesMapper.Map(rawSpecies),
            VitalStatus = WithRowNote(status),
            PositionLocalM = WithRowNote(position),
            DbhCm = WithRowNote(dbh),
            HeightM = WithRowNote(height),
            CrownRadiusM = WithRowNote(crown),
            AgeYears = ImportField<int>.Missing(new FieldEvidence("age", null, "not supplied by tree-list uploads")),
            ExtraAttributes = UploadStandAssembler.Freeze(extras),
        };
    }
}
