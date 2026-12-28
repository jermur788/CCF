using System.Globalization;
using System.Text;
using SitkaP1.Core.WoodlandImport;
using SitkaP1.Core.WoodlandImport.Inspection;
using SitkaP1.Core.WoodlandImport.Uploads;

namespace SitkaP1.Ui;

/// <summary>Why a survey file was not opened, already worded for the player. The code is for tests and is never shown.</summary>
internal sealed record SurveyRefusalDto(string Code, string Title, string Message, IReadOnlyList<string> Details);

/// <summary>
/// Plain-English words for the local survey import. The engine's readers decide what is wrong with a file; this class only
/// chooses how to say it. It holds words and no forestry rule.
/// </summary>
internal static class SurveyUploadWords
{
    internal const string AcceptedFiles =
        "CCF reads a tree list (.csv, .tsv or .txt), a drone tree-detection file (.geojson, .json, .csv or .tsv), " +
        "or an Integrate+ / TreMs survey archive (.zip).";

    private const int MaxDetails = 5;
    private const int MaxDetailLength = 240;

    private static readonly IReadOnlyDictionary<string, (string Title, string Message)> Known =
        new Dictionary<string, (string, string)>(StringComparer.Ordinal)
        {
            [UploadIssueCodes.UploadEmpty] = ("The file is empty",
                "There is nothing in this file to read. Check that the export finished, then choose the file again."),
            [UploadIssueCodes.UploadTooLarge] = ("The file is too large",
                "CCF opens survey files of up to 16 MB. Export one plot, or fewer columns, and try again."),
            [UploadIssueCodes.UploadReadFailed] = ("The file could not be read",
                "Save the file again from the program that made it, then choose the new copy."),
            [UploadIssueCodes.UploadInternalError] = ("The file could not be read",
                "CCF could not make sense of this file. Save it again from the program that made it, then choose the new copy."),
            [UploadIssueCodes.UploadBinaryUnsupported] = ("This is not a survey file",
                "The file holds something other than text, such as a picture or a program. " + AcceptedFiles),
            [UploadIssueCodes.UploadNotUtf8] = ("The text in this file cannot be read",
                "Open the tree list in your spreadsheet program, save it as “CSV UTF-8”, then choose the new file."),
            [UploadIssueCodes.UploadFormatUnrecognised] = ("This type of file is not supported",
                AcceptedFiles + " What is inside the file must also match the ending of its name."),
            [UploadIssueCodes.PointCloudNotSupported] = ("This is a raw LiDAR point cloud",
                "CCF cannot pick out trees from raw laser points (.las or .laz files). First run a tree-detection tool, such as " +
                "lidR, QGIS or PDAL. Then import the tree list it makes (.geojson or .csv)."),

            [UploadIssueCodes.MalformedDelimitedText] = ("The table in this file is broken",
                "CCF could not split the file into rows and columns."),
            [UploadIssueCodes.MissingRequiredColumn] = ("A needed column is missing",
                "A tree list needs these columns: tree_id, x_m, and one of z_m or y_m. The positions are metres within the plot."),
            [UploadIssueCodes.DuplicateColumn] = ("Two columns have the same name",
                "CCF cannot tell which one to use. Keep one and remove or rename the other."),
            [UploadIssueCodes.AmbiguousCoordinateColumns] = ("There are two columns for the same position",
                "z_m and y_m mean the same thing here. Keep only one of them."),
            [UploadIssueCodes.AmbiguousDbhColumns] = ("Stem diameter is given twice",
                "Keep either dbh_cm or dbh_mm, not both."),
            [UploadIssueCodes.UnknownMeasurementUnitColumn] = ("A measurement does not say its unit",
                "CCF never guesses units. Use the column names dbh_cm or dbh_mm, height_m, and crown_radius_m. " +
                "Drone files may also use crown_area_m2."),
            [UploadIssueCodes.RowFieldCountMismatch] = ("A row does not match the column names",
                "Every row needs the same number of values as the first line."),
            [UploadIssueCodes.InvalidNumericValue] = ("A number could not be read",
                "Use plain numbers with a dot for decimals, such as 12.5. Leave the cell empty if nothing was measured."),
            [UploadIssueCodes.NegativeMeasurement] = ("A size is below zero",
                "A diameter, height or crown size cannot be negative. Leave the cell empty if nothing was measured."),
            [UploadIssueCodes.InvalidStatusValue] = ("A tree’s status could not be read",
                "Use alive, dead, snag, stump or unknown. Leave the cell empty if the status was not recorded."),
            [UploadIssueCodes.InvalidProvenanceValue] = ("The file does not say clearly what was measured",
                "The columns that say how a value was obtained may only hold observed or inferred (or be empty)."),

            [UploadIssueCodes.MalformedGeoJson] = ("The drone file is not valid GeoJSON",
                "CCF expects a GeoJSON “FeatureCollection” with one point for each tree. The file may be cut short or damaged. " +
                "Export it again, then choose the new copy."),
            [UploadIssueCodes.UnsupportedGeometry] = ("A shape in the drone file cannot be used",
                "Each tree must be a single point. The plot boundary, if there is one, must be a single polygon."),
            [UploadIssueCodes.DuplicateProperty] = ("The drone file repeats a name",
                "The same property appears twice on one item, so CCF cannot tell which value is right."),
            [UploadIssueCodes.MultipleBoundaryFeatures] = ("The file has more than one plot boundary",
                "Keep one boundary polygon in the file."),
            [UploadIssueCodes.AmbiguousBoundarySource] = ("The file has more than one plot boundary",
                "Keep one boundary polygon in the file."),
            [UploadIssueCodes.CoordinateUnitsUndeclared] = ("The file does not say its positions are in metres",
                "CCF never guesses units. Export the trees in a metre-based map projection, or add \"coordinate_units\": \"metres\" " +
                "to the file if the positions already are metres."),
            [UploadIssueCodes.GeographicCoordinatesNotSupported] = ("Positions are in degrees, not metres",
                "This file uses latitude and longitude. Export the trees again in a metre-based map projection."),
            [UploadIssueCodes.InvalidGeoOrigin] = ("The site location in the file cannot be read",
                "The file’s geo_origin needs a valid latitude and longitude. Correct it or remove it."),

            ["SurveyPositionsTooFarApart"] = ("The positions are too far apart to draw on one map",
                "CCF can draw a survey up to 1,000 km across, and this one is wider. A number may be damaged, or some positions may use a " +
                "different map reference. CCF removes no tree to make it fit. Check these two positions, correct the file and choose it again:"),
            ["SurveyPositionsTooLarge"] = ("The positions are too large to be metres on a map",
                "The numbers are larger than any map position in metres, so they may be damaged or use another unit. Correct the file and " +
                "choose it again. For example:"),
            ["CapLivingStemsExceeded"] = (
                FormattableString.Invariant($"More than {WoodlandImportOptions.DefaultMaxLivingStems:N0} living trees in this plot"),
                "Trees with no recorded status count as living. Export a smaller part of the plot and try again."),
            ["CapTotalRecordsExceeded"] = (
                FormattableString.Invariant($"More than {WoodlandImportOptions.DefaultMaxTotalRecords:N0} tree records in this file"),
                "This count includes dead trees. Export fewer records in each file and try again."),
            ["CapUncompressedBytesExceeded"] = (
                FormattableString.Invariant($"The archive exceeds {WoodlandImportOptions.DefaultMaxUncompressedBytes / (1024 * 1024)} MiB after unzipping"),
                "The limit applies to all files inside the ZIP together. Export a smaller archive and try again."),
            [UploadIssueCodes.PlotSelectionRequired] = ("This file holds several plots",
                "Choose one plot from the list to inspect its trees. CCF keeps the plots separate."),
            ["TargetPlotNotFound"] = ("That plot is not in this file",
                "Choose one of the plots listed for the file."),
        };

    // Codes whose engine message is already a plain sentence that says where in the file the problem is. Other messages use
    // the importer's internal names, so for those only the affected trees are listed.
    private static readonly HashSet<string> CodesWithPlainDetail = new(StringComparer.Ordinal)
    {
        UploadIssueCodes.MalformedDelimitedText, UploadIssueCodes.MissingRequiredColumn, UploadIssueCodes.DuplicateColumn,
        UploadIssueCodes.UnknownMeasurementUnitColumn, UploadIssueCodes.RowFieldCountMismatch, UploadIssueCodes.InvalidNumericValue,
        UploadIssueCodes.NegativeMeasurement, UploadIssueCodes.InvalidStatusValue, UploadIssueCodes.InvalidProvenanceValue,
        UploadIssueCodes.UnsupportedGeometry, UploadIssueCodes.DuplicateProperty,
    };

    // The engine's remarks that use its internal labels, said with the words this screen uses for the same things.
    private static readonly IReadOnlyDictionary<string, string> NoteWords = new Dictionary<string, string>(StringComparer.Ordinal)
    {
        [UploadIssueCodes.RemoteSensedCanopyProvenance] =
            "Tree positions, heights and crowns were detected from the air by another program. Nobody measured them on the ground.",
        [UploadIssueCodes.RemoteSensingUnderstoreyOmission] =
            "A drone sees the canopy from above, so small trees under it are usually missed. Treat this as a list of canopy trees, not a full count.",
        [UploadIssueCodes.InferredMeasurementsPresent] =
            "Some values were worked out by the drone program or from the crown area. They are marked “Estimated, not measured”.",
        [UploadIssueCodes.GeoOriginRecorded] =
            "The file gives the site’s location. CCF does not use it, and it moves no tree.",
    };

    internal static string NoteText(string code, string engineMessage) =>
        NoteWords.TryGetValue(code, out var text) ? text : CleanText(engineMessage, 600);

    internal static SurveyRefusalDto ForCode(string code)
    {
        var (title, message) = WordsFor(code);
        return new SurveyRefusalDto(code, title, message, Array.Empty<string>());
    }

    /// <summary>Words for a file the engine refused. Issues arrive in the engine's fixed order, so the reply is repeatable.</summary>
    internal static SurveyRefusalDto ForIssues(IReadOnlyList<ImportValidationIssue> issues)
    {
        var refusals = issues.Where(issue => issue.Severity == IssueSeverity.Refusal).ToArray();
        if (refusals.Length == 0) return ForCode(UploadIssueCodes.UploadInternalError);
        var (title, message) = WordsFor(refusals[0].Code);
        var found = refusals.Select(DetailOf).Where(text => text is not null).Select(text => text!)
            .Distinct(StringComparer.Ordinal).ToArray();
        var details = found.Take(MaxDetails).ToList();
        if (found.Length > MaxDetails)
            details.Add(FormattableString.Invariant($"… and {found.Length - MaxDetails} more like this."));
        return new SurveyRefusalDto(refusals[0].Code, title, message, details);
    }

    private static (string Title, string Message) WordsFor(string code)
    {
        if (Known.TryGetValue(code, out var words)) return words;
        if (BlockerExplanations.IsKnown(code))
            return (BlockerExplanations.TitleFor(code), BlockerExplanations.ExplanationFor(code, ""));
        return ("The file could not be opened", "CCF found a problem it could not describe, so it did not open the file. " + AcceptedFiles);
    }

    /// <summary>One tree and its position exactly as the file wrote it.</summary>
    internal static string TreeAt(string treeId, string? recordedPosition) => "Tree " + CleanText(treeId, 80) +
        (string.IsNullOrWhiteSpace(recordedPosition) ? "" : ", recorded at " + CleanText(recordedPosition, 80));

    private static string? DetailOf(ImportValidationIssue issue)
    {
        if (CodesWithPlainDetail.Contains(issue.Code)) return CleanText(issue.Message, MaxDetailLength);
        return string.IsNullOrWhiteSpace(issue.SourceTreeId) ? null : "Tree " + CleanText(issue.SourceTreeId, 80);
    }

    /// <summary>
    /// Text that came from the player's file, made safe to show in one line: control characters and invisible formatting marks
    /// (which can reverse the reading order of a file name) are dropped, and very long text is cut.
    /// </summary>
    internal static string CleanText(string text, int maxLength)
    {
        var clean = new StringBuilder(Math.Min(text.Length, maxLength));
        foreach (Rune rune in text.EnumerateRunes())
        {
            var category = Rune.GetUnicodeCategory(rune);
            if (category is UnicodeCategory.Control or UnicodeCategory.Format or UnicodeCategory.LineSeparator or UnicodeCategory.ParagraphSeparator)
                continue;
            if (clean.Length + rune.Utf16SequenceLength > maxLength) return clean.Append('…').ToString();
            clean.Append(rune.ToString());
        }
        return clean.ToString();
    }
}
