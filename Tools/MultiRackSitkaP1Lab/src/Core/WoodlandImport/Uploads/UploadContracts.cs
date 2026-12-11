using SitkaP1.Core.WoodlandImport.Inspection;

namespace SitkaP1.Core.WoodlandImport.Uploads;

/// <summary>The kind of local woodland file the upload service recognised.</summary>
public enum WoodlandUploadFormat
{
    /// <summary>Nothing recognisable was found (the upload is refused).</summary>
    Unknown = 0,

    /// <summary>A field-survey tree list as UTF-8 CSV or TSV (<see cref="GenericTreeListCsvReader"/>).</summary>
    GenericTreeListCsv = 1,

    /// <summary>An external individual-tree-detection export as a GeoJSON FeatureCollection (<see cref="DroneLidarItdReader"/>).</summary>
    DroneLidarItdGeoJson = 2,

    /// <summary>An external individual-tree-detection export as CSV/TSV (<see cref="DroneLidarItdReader"/>).</summary>
    DroneLidarItdCsv = 3,

    /// <summary>An Integrate+ / TreMs Darwin Core Archive zip (existing <see cref="IntegrateMarteloscopeReader"/>).</summary>
    IntegrateMarteloscopeZip = 4,
}

/// <summary>Optional choices a player makes alongside an upload. All of them may be left empty.</summary>
public sealed record LocalWoodlandUploadChoices
{
    /// <summary>
    /// The plot to import from a multi-plot Darwin Core zip. A multi-plot zip without a choice is refused and its
    /// plot list is returned, so separate plots are never silently merged.
    /// </summary>
    public string? TargetPlotId { get; init; }

    /// <summary>A surveyed boundary in the same local metre frame as the trees (CSV uploads; zip uploads).</summary>
    public WoodlandBoundary? SurveyedBoundary { get; init; }

    /// <summary>
    /// Forces the reader when auto-detection would be ambiguous, for example an ITD CSV that has no ITD marker column.
    /// It must agree with the content kind (zip, GeoJSON or delimited text), otherwise the upload is refused.
    /// </summary>
    public WoodlandUploadFormat? DeclaredFormat { get; init; }
}

/// <summary>Optional geographic anchor declared by a drone export. It is metadata only and never moves local distances.</summary>
public sealed record UploadGeoOrigin(
    double LatitudeDeg,
    double LongitudeDeg,
    string? CrsName);

/// <summary>Outcome of one local woodland upload. The service never throws; every failure is a typed issue.</summary>
public sealed record LocalWoodlandUploadResult
{
    public required WoodlandUploadFormat Format { get; init; }

    /// <summary>Lower-case hex SHA-256 of exactly the bytes read from the stream; computed by the service, never supplied.</summary>
    public string? StreamSha256 { get; init; }

    /// <summary>Bytes read from the stream (at most the byte cap plus one, which is how an oversized upload is detected).</summary>
    public required long BytesRead { get; init; }

    /// <summary>The upload's file name with any folder path removed.</summary>
    public required string DisplayFileName { get; init; }

    /// <summary>Plot ids found in a Darwin Core zip, in ordinal order; empty for other formats.</summary>
    public required IReadOnlyList<string> AvailablePlotIds { get; init; }

    /// <summary>True when a multi-plot zip was uploaded without <see cref="LocalWoodlandUploadChoices.TargetPlotId"/>.</summary>
    public required bool RequiresPlotSelection { get; init; }

    /// <summary>Geographic anchor declared by a drone export, if any.</summary>
    public UploadGeoOrigin? GeoOrigin { get; init; }

    /// <summary>The importer result (Refused, InventoryOnly or CandidateForSimulationIntegration).</summary>
    public required WoodlandImportResult ImportResult { get; init; }

    /// <summary>The read-only Year-0 inspection built from <see cref="ImportResult"/> by the existing projector.</summary>
    public required WoodlandInspectionView Inspection { get; init; }

    public WoodlandReadiness Readiness => ImportResult.Readiness;
}

/// <summary>Issue codes introduced by the local upload readers and service (existing importer codes are reused as-is).</summary>
public static class UploadIssueCodes
{
    public const string UploadStreamMissing = "UploadStreamMissing";
    public const string UploadEmpty = "UploadEmpty";
    public const string UploadTooLarge = "UploadTooLarge";
    public const string UploadReadFailed = "UploadReadFailed";
    public const string UploadBinaryUnsupported = "UploadBinaryUnsupported";
    public const string UploadNotUtf8 = "UploadNotUtf8";
    public const string UploadFormatUnrecognised = "UploadFormatUnrecognised";
    public const string DeclaredFormatMismatch = "DeclaredFormatMismatch";
    public const string PointCloudNotSupported = "PointCloudNotSupported";
    public const string PlotSelectionRequired = "PlotSelectionRequired";
    public const string UploadInternalError = "UploadInternalError";
    public const string InvalidImportOptions = "InvalidImportOptions";

    public const string MalformedDelimitedText = "MalformedDelimitedText";
    public const string MissingRequiredColumn = "MissingRequiredColumn";
    public const string DuplicateColumn = "DuplicateColumn";
    public const string AmbiguousCoordinateColumns = "AmbiguousCoordinateColumns";
    public const string AmbiguousDbhColumns = "AmbiguousDbhColumns";
    public const string UnknownMeasurementUnitColumn = "UnknownMeasurementUnitColumn";
    public const string RowFieldCountMismatch = "RowFieldCountMismatch";
    public const string InvalidNumericValue = "InvalidNumericValue";
    public const string NegativeMeasurement = "NegativeMeasurement";
    public const string InvalidStatusValue = "InvalidStatusValue";
    public const string InvalidProvenanceValue = "InvalidProvenanceValue";
    public const string AmbiguousBoundarySource = "AmbiguousBoundarySource";

    public const string MalformedGeoJson = "MalformedGeoJson";
    public const string UnsupportedGeometry = "UnsupportedGeometry";
    public const string DuplicateProperty = "DuplicateProperty";
    public const string MultipleBoundaryFeatures = "MultipleBoundaryFeatures";
    public const string BoundaryHolesNotSupported = "BoundaryHolesNotSupported";
    public const string CoordinateUnitsUndeclared = "CoordinateUnitsUndeclared";
    public const string GeographicCoordinatesNotSupported = "GeographicCoordinatesNotSupported";
    public const string InvalidGeoOrigin = "InvalidGeoOrigin";

    public const string RemoteSensingUnderstoreyOmission = "RemoteSensingUnderstoreyOmission";
    public const string RemoteSensedCanopyProvenance = "RemoteSensedCanopyProvenance";
    public const string InferredMeasurementsPresent = "InferredMeasurementsPresent";
    public const string GeoOriginRecorded = "GeoOriginRecorded";
    public const string ExtraColumnsRetained = "ExtraColumnsRetained";
}
