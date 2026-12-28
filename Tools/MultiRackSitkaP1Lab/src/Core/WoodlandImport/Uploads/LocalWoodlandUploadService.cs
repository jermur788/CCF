using System.Security.Cryptography;
using SitkaP1.Core.WoodlandImport.Inspection;

namespace SitkaP1.Core.WoodlandImport.Uploads;

/// <summary>
/// Entry point for a player's local woodland file. Reads the stream with a hard byte cap, computes the stream SHA-256,
/// recognises the format, runs the matching reader and returns the import result together with the existing read-only
/// Year-0 inspection. It never throws: every failure becomes a typed Refusal issue.
/// </summary>
/// <remarks>
/// Caps come from <see cref="WoodlandImportOptions"/>. A caller may tighten them but never loosen them past the
/// importer defaults (3,000 living stems, 20,000 records, 64 MiB), so an upload can never be larger than a built-in import.
/// </remarks>
public sealed class LocalWoodlandUploadService
{
    public const string UnpatternedPlotLabel = "<unpatterned>";

    private const int ReadChunkBytes = 1 << 20;
    private const int BinarySniffBytes = 8192;

    private static readonly HashSet<string> DelimitedExtensions = new(StringComparer.OrdinalIgnoreCase) { ".csv", ".tsv", ".txt" };
    private static readonly HashSet<string> JsonExtensions = new(StringComparer.OrdinalIgnoreCase) { ".geojson", ".json" };
    private static readonly HashSet<string> PointCloudExtensions = new(StringComparer.OrdinalIgnoreCase) { ".las", ".laz" };

    private enum ContentKind
    {
        Delimited,
        Json,
        Zip,
    }

    public LocalWoodlandUploadResult Upload(
        Stream? stream,
        string? fileName,
        WoodlandImportOptions? options = null,
        LocalWoodlandUploadChoices? choices = null)
    {
        string displayName = DisplayNameFor(fileName);
        try
        {
            return UploadCore(stream, displayName, options ?? WoodlandImportOptions.Default, choices ?? new LocalWoodlandUploadChoices());
        }
        catch (Exception ex)
        {
            // Last-resort guard so a reader defect can never crash the caller; the message names the type only.
            return RefusedResult(displayName, WoodlandUploadFormat.Unknown, null, 0,
                new ImportValidationIssue(UploadIssueCodes.UploadInternalError, IssueSeverity.Refusal,
                    $"The upload could not be processed ({ex.GetType().Name}). Nothing was imported."));
        }
    }

    /// <summary>
    /// Lists the plot ids in a Darwin Core zip (ordinal order) without importing anything. Unpatterned tree ids with no
    /// plot column are listed as <see cref="UnpatternedPlotLabel"/>. Returns an empty list when the archive cannot be read.
    /// </summary>
    public static IReadOnlyList<string> DiscoverPlotIds(ReadOnlyMemory<byte> zipBytes, WoodlandImportOptions? options = null)
    {
        DwcArchiveReadResult archive = DarwinCoreArchiveReader.Read(zipBytes, ClampOptions(options ?? WoodlandImportOptions.Default));
        if (!archive.Success)
        {
            return Array.Empty<string>();
        }

        var plots = new SortedSet<string>(StringComparer.Ordinal);
        foreach (DwcJoinedRecord record in archive.Records)
        {
            plots.Add(IntegrateMarteloscopeReader.TryExtractPlotSurveyId(record) ?? UnpatternedPlotLabel);
        }

        return plots.ToArray();
    }

    private static LocalWoodlandUploadResult UploadCore(Stream? stream, string displayName, WoodlandImportOptions requested, LocalWoodlandUploadChoices choices)
    {
        if (requested.MaxLivingStems <= 0 || requested.MaxTotalRecords <= 0 || requested.MaxUncompressedBytes <= 0 || requested.MaxMeasurementRows < 0)
        {
            return RefusedResult(displayName, WoodlandUploadFormat.Unknown, null, 0,
                new ImportValidationIssue(UploadIssueCodes.InvalidImportOptions, IssueSeverity.Refusal, "Import options specify non-positive caps."));
        }

        WoodlandImportOptions options = ClampOptions(requested);

        if (stream is null)
        {
            return RefusedResult(displayName, WoodlandUploadFormat.Unknown, null, 0,
                new ImportValidationIssue(UploadIssueCodes.UploadStreamMissing, IssueSeverity.Refusal, "No file was supplied."));
        }

        string extension = ExtensionOf(displayName);
        if (PointCloudExtensions.Contains(extension))
        {
            return RefusedResult(displayName, WoodlandUploadFormat.Unknown, null, 0, DroneLidarItdReader.PointCloudRefusal());
        }

        if (!TryReadBounded(stream, options.MaxUncompressedBytes, out byte[] bytes, out long bytesRead, out string? sha256, out ImportValidationIssue? readIssue))
        {
            return RefusedResult(displayName, WoodlandUploadFormat.Unknown, null, bytesRead, readIssue!);
        }

        if (bytes.Length == 0)
        {
            return RefusedResult(displayName, WoodlandUploadFormat.Unknown, sha256, 0,
                new ImportValidationIssue(UploadIssueCodes.UploadEmpty, IssueSeverity.Refusal, "The file is empty."));
        }

        if (DroneLidarItdReader.IsLasPointCloud(bytes))
        {
            return RefusedResult(displayName, WoodlandUploadFormat.Unknown, sha256, bytesRead, DroneLidarItdReader.PointCloudRefusal());
        }

        if (!TryClassifyContent(bytes, out ContentKind kind, out string text, out ImportValidationIssue? kindIssue))
        {
            return RefusedResult(displayName, WoodlandUploadFormat.Unknown, sha256, bytesRead, kindIssue!);
        }

        if (!ExtensionAgrees(extension, kind, out ImportValidationIssue? extensionIssue))
        {
            return RefusedResult(displayName, WoodlandUploadFormat.Unknown, sha256, bytesRead, extensionIssue!);
        }

        WoodlandUploadFormat format;
        if (kind == ContentKind.Delimited)
        {
            // Validate just the header using the text already decoded for classification.
            var issues = new List<ImportValidationIssue>();
            if (!DelimitedTextParser.TryParse(text.TrimStart('\r', '\n'), 0, issues, out var header, headerOnly: true))
            {
                return RefusedResult(displayName, WoodlandUploadFormat.GenericTreeListCsv, sha256, bytesRead, issues[0]);
            }

            bool itd = header!.HeaderMap.Keys.Any(h => DroneLidarItdReader.ItdMarkerColumns.Contains(h, StringComparer.Ordinal));
            format = itd ? WoodlandUploadFormat.DroneLidarItdCsv : WoodlandUploadFormat.GenericTreeListCsv;
        }
        else
        {
            format = kind == ContentKind.Zip ? WoodlandUploadFormat.IntegrateMarteloscopeZip : WoodlandUploadFormat.DroneLidarItdGeoJson;
        }
        WoodlandUploadFormat? declared = choices.DeclaredFormat is WoodlandUploadFormat.Unknown ? null : choices.DeclaredFormat;
        if (declared is not null)
        {
            if (KindOf(declared.Value) != kind)
            {
                return RefusedResult(displayName, format, sha256, bytesRead,
                    new ImportValidationIssue(UploadIssueCodes.DeclaredFormatMismatch, IssueSeverity.Refusal,
                        $"The file was declared as {declared.Value} but its content is {kind}."));
            }

            format = declared.Value;
        }

        var request = new WoodlandImportRequest
        {
            ArchiveBytes = bytes,
            TargetPlotId = choices.TargetPlotId,
            SurveyedBoundary = choices.SurveyedBoundary,
            Options = options,
        };

        IReadOnlyList<string> plotIds = Array.Empty<string>();
        UploadGeoOrigin? geoOrigin = null;
        WoodlandImportResult importResult;

        switch (format)
        {
            case WoodlandUploadFormat.GenericTreeListCsv:
                importResult = new GenericTreeListCsvReader().Read(request with { AttributionOverride = LocalAttribution(displayName) });
                break;

            case WoodlandUploadFormat.DroneLidarItdGeoJson:
            case WoodlandUploadFormat.DroneLidarItdCsv:
                (importResult, _, geoOrigin) = new DroneLidarItdReader().ReadWithMetadata(request with { AttributionOverride = LocalAttribution(displayName) });
                break;

            case WoodlandUploadFormat.IntegrateMarteloscopeZip:
                plotIds = DiscoverPlotIds(bytes, options);
                if (string.IsNullOrWhiteSpace(choices.TargetPlotId) && plotIds.Count > 1)
                {
                    var issue = new ImportValidationIssue(UploadIssueCodes.PlotSelectionRequired, IssueSeverity.Refusal,
                        $"This archive holds {plotIds.Count} plots ({string.Join(", ", plotIds)}). Choose one plot to import; separate plots are never merged.");
                    return RefusedResult(displayName, format, sha256, bytesRead, issue) with
                    {
                        AvailablePlotIds = plotIds,
                        RequiresPlotSelection = true,
                    };
                }

                // The existing reader keeps its own Integrate+ attribution; its archive hash is computed from these same bytes.
                importResult = new IntegrateMarteloscopeReader().Read(request);
                break;

            default:
                return RefusedResult(displayName, WoodlandUploadFormat.Unknown, sha256, bytesRead,
                    new ImportValidationIssue(UploadIssueCodes.UploadFormatUnrecognised, IssueSeverity.Refusal, "The file format was not recognised."));
        }

        string? standHash = importResult.Stand?.Attribution.ArchiveSha256;
        if (standHash is not null && !standHash.Equals(sha256, StringComparison.Ordinal))
        {
            return RefusedResult(displayName, format, sha256, bytesRead,
                new ImportValidationIssue(UploadIssueCodes.UploadInternalError, IssueSeverity.Refusal,
                    "The reader's archive hash differs from the stream hash; nothing was imported."));
        }

        return new LocalWoodlandUploadResult
        {
            Format = format,
            StreamSha256 = sha256,
            BytesRead = bytesRead,
            DisplayFileName = displayName,
            AvailablePlotIds = plotIds,
            RequiresPlotSelection = false,
            GeoOrigin = geoOrigin,
            ImportResult = importResult,
            Inspection = WoodlandInspectionProjector.Project(importResult),
        };
    }

    /// <summary>Callers may tighten caps but never loosen them beyond the importer defaults.</summary>
    internal static WoodlandImportOptions ClampOptions(WoodlandImportOptions options) => options with
    {
        MaxLivingStems = Math.Min(options.MaxLivingStems, WoodlandImportOptions.DefaultMaxLivingStems),
        MaxTotalRecords = Math.Min(options.MaxTotalRecords, WoodlandImportOptions.DefaultMaxTotalRecords),
        MaxMeasurementRows = Math.Min(options.MaxMeasurementRows, WoodlandImportOptions.DefaultMaxMeasurementRows),
        MaxUncompressedBytes = Math.Min(options.MaxUncompressedBytes, WoodlandImportOptions.DefaultMaxUncompressedBytes),
    };

    /// <summary>
    /// Reads at most <paramref name="maxBytes"/> + 1 bytes so an oversized stream is detected without reading it all.
    /// The SHA-256 is computed incrementally over exactly the bytes kept.
    /// </summary>
    private static bool TryReadBounded(
        Stream stream,
        long maxBytes,
        out byte[] bytes,
        out long bytesRead,
        out string? sha256,
        out ImportValidationIssue? issue)
    {
        bytes = Array.Empty<byte>();
        bytesRead = 0;
        sha256 = null;
        issue = null;

        try
        {
            if (!stream.CanRead)
            {
                issue = new ImportValidationIssue(UploadIssueCodes.UploadReadFailed, IssueSeverity.Refusal, "The file stream cannot be read.");
                return false;
            }

            if (stream.CanSeek && stream.Length - stream.Position > maxBytes)
            {
                issue = TooLarge(stream.Length - stream.Position, maxBytes);
                return false;
            }

            var chunks = new List<byte[]>();
            using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
            while (true)
            {
                long remainingAllowance = maxBytes + 1 - bytesRead;
                if (remainingAllowance <= 0)
                {
                    break;
                }

                var chunk = new byte[(int)Math.Min(ReadChunkBytes, remainingAllowance)];
                int filled = 0;
                while (filled < chunk.Length)
                {
                    int n = stream.Read(chunk, filled, chunk.Length - filled);
                    if (n <= 0)
                    {
                        break;
                    }

                    filled += n;
                }

                if (filled == 0)
                {
                    break;
                }

                bytesRead += filled;
                if (bytesRead > maxBytes)
                {
                    issue = TooLarge(null, maxBytes);
                    return false;
                }

                hash.AppendData(chunk, 0, filled);
                chunks.Add(filled == chunk.Length ? chunk : chunk.AsSpan(0, filled).ToArray());
                if (filled < chunk.Length)
                {
                    break;
                }
            }

            bytes = new byte[bytesRead];
            int offset = 0;
            foreach (byte[] chunk in chunks)
            {
                Buffer.BlockCopy(chunk, 0, bytes, offset, chunk.Length);
                offset += chunk.Length;
            }

            sha256 = Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant();
            return true;
        }
        catch (Exception ex) when (ex is IOException or NotSupportedException or ObjectDisposedException or UnauthorizedAccessException)
        {
            issue = new ImportValidationIssue(UploadIssueCodes.UploadReadFailed, IssueSeverity.Refusal,
                $"The file could not be read ({ex.GetType().Name}).");
            return false;
        }
    }

    private static ImportValidationIssue TooLarge(long? knownSize, long maxBytes) => new(
        UploadIssueCodes.UploadTooLarge,
        IssueSeverity.Refusal,
        knownSize is null
            ? $"The file is larger than the {maxBytes}-byte upload cap; reading stopped at the cap."
            : $"The file is {knownSize} bytes, larger than the {maxBytes}-byte upload cap.");

    private static bool TryClassifyContent(byte[] bytes, out ContentKind kind, out string text, out ImportValidationIssue? issue)
    {
        kind = ContentKind.Delimited;
        text = string.Empty;
        issue = null;

        if (bytes.Length >= 4 && bytes[0] == (byte)'P' && bytes[1] == (byte)'K' &&
            ((bytes[2] == 3 && bytes[3] == 4) || (bytes[2] == 5 && bytes[3] == 6)))
        {
            kind = ContentKind.Zip;
            return true;
        }

        int sniff = Math.Min(bytes.Length, BinarySniffBytes);
        if (Array.IndexOf(bytes, (byte)0, 0, sniff) >= 0)
        {
            issue = new ImportValidationIssue(UploadIssueCodes.UploadBinaryUnsupported, IssueSeverity.Refusal,
                "The file is binary and is not a supported woodland format (CSV/TSV, GeoJSON, or Darwin Core zip).");
            return false;
        }

        if (!UploadFieldParsing.TryDecodeUtf8(bytes, out text))
        {
            issue = new ImportValidationIssue(UploadIssueCodes.UploadNotUtf8, IssueSeverity.Refusal,
                "The file is not valid UTF-8 text. Save the tree list as UTF-8 CSV.");
            return false;
        }

        string trimmed = text.TrimStart();
        if (trimmed.StartsWith('{'))
        {
            kind = ContentKind.Json;
            return true;
        }

        if (trimmed.StartsWith('[') || trimmed.StartsWith('<'))
        {
            issue = new ImportValidationIssue(UploadIssueCodes.UploadFormatUnrecognised, IssueSeverity.Refusal,
                "The file looks like JSON array or XML content, which is not a supported woodland format.");
            return false;
        }

        kind = ContentKind.Delimited;
        return true;
    }

    private static bool ExtensionAgrees(string extension, ContentKind kind, out ImportValidationIssue? issue)
    {
        issue = null;
        if (extension.Length == 0)
        {
            return true;
        }

        ContentKind? expected = DelimitedExtensions.Contains(extension) ? ContentKind.Delimited
            : JsonExtensions.Contains(extension) ? ContentKind.Json
            : extension.Equals(".zip", StringComparison.OrdinalIgnoreCase) ? ContentKind.Zip
            : null;

        if (expected is null)
        {
            issue = new ImportValidationIssue(UploadIssueCodes.UploadFormatUnrecognised, IssueSeverity.Refusal,
                $"Files ending '{extension}' are not supported. Upload a .csv/.tsv tree list, a .geojson detection export or a Darwin Core .zip.");
            return false;
        }

        if (expected.Value != kind)
        {
            issue = new ImportValidationIssue(UploadIssueCodes.UploadFormatUnrecognised, IssueSeverity.Refusal,
                $"The file name ends '{extension}' but its content is {kind}; the file is refused rather than guessed.");
            return false;
        }

        return true;
    }

    private static ContentKind? KindOf(WoodlandUploadFormat format) => format switch
    {
        WoodlandUploadFormat.GenericTreeListCsv or WoodlandUploadFormat.DroneLidarItdCsv => ContentKind.Delimited,
        WoodlandUploadFormat.DroneLidarItdGeoJson => ContentKind.Json,
        WoodlandUploadFormat.IntegrateMarteloscopeZip => ContentKind.Zip,
        _ => null,
    };

    private static ImportSourceAttribution LocalAttribution(string displayName) => new()
    {
        DatasetTitle = "Local upload: " + displayName,
        Publisher = UploadStandAssembler.DefaultPublisher,
        Licence = UploadStandAssembler.DefaultLicence,
        Citation = UploadStandAssembler.DefaultCitation,
    };

    private static LocalWoodlandUploadResult RefusedResult(
        string displayName,
        WoodlandUploadFormat format,
        string? sha256,
        long bytesRead,
        ImportValidationIssue issue)
    {
        var result = new WoodlandImportResult
        {
            Readiness = WoodlandReadiness.Refused,
            Stand = null,
            Issues = new List<ImportValidationIssue> { issue }.AsReadOnly(),
        };

        return new LocalWoodlandUploadResult
        {
            Format = format,
            StreamSha256 = sha256,
            BytesRead = bytesRead,
            DisplayFileName = displayName,
            AvailablePlotIds = Array.Empty<string>(),
            RequiresPlotSelection = false,
            ImportResult = result,
            Inspection = WoodlandInspectionProjector.Project(result),
        };
    }

    /// <summary>File name without any folder path, so local paths never travel into results.</summary>
    internal static string DisplayNameFor(string? fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName))
        {
            return "upload";
        }

        string trimmed = fileName.Trim();
        int slash = Math.Max(trimmed.LastIndexOf('/'), trimmed.LastIndexOf('\\'));
        string name = slash >= 0 ? trimmed[(slash + 1)..] : trimmed;
        return name.Length == 0 ? "upload" : name;
    }

    private static string ExtensionOf(string displayName)
    {
        int dot = displayName.LastIndexOf('.');
        return dot > 0 ? displayName[dot..].ToLowerInvariant() : string.Empty;
    }
}
