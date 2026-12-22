namespace SitkaP1.Core.Terrain;

/// <summary>Why a terrain import was refused. Importers report these instead of throwing.</summary>
public enum TerrainImportIssueCode
{
    InputTooLarge = 1,
    ReadFailed = 2,
    MalformedHeader = 3,
    UnknownHeader = 4,
    DuplicateHeader = 5,
    MissingHeader = 6,
    MixedOriginHeaders = 7,
    InvalidHeaderValue = 8,
    GridTooLarge = 9,
    GridTooSmall = 10,
    CellSizeOutOfRange = 11,
    OriginOutOfRange = 12,
    TooFewValues = 13,
    TooManyValues = 14,
    InvalidValue = 15,
    NonFiniteValue = 16,
    ElevationOutOfRange = 17,
    NoDataRefused = 18,
    NoDataGapTooLarge = 19,
    MalformedJson = 20,
    UnknownMember = 21,
    DuplicateMember = 22,
    MissingMember = 23,
    WrongFormat = 24,
    WrongValueCount = 25,

    /// <summary>
    /// A sample differs from the NODATA value but is the same number in single precision, so it is probably a gap that
    /// was written at a different precision. Refused under every fill policy.
    /// </summary>
    NoDataNearMatch = 26,
}

/// <summary>One refusal reason. <see cref="Line"/> is the 1-based text line when known, otherwise 0.</summary>
public sealed record TerrainImportIssue(TerrainImportIssueCode Code, string Message, int Line = 0);

/// <summary>
/// Outcome of a terrain import. On success <see cref="Grid"/> is set and <see cref="Issues"/> is empty; on refusal
/// <see cref="Grid"/> is null and <see cref="Issues"/> says why. Nothing is ever partly imported.
/// </summary>
public sealed class TerrainImportResult
{
    private TerrainImportResult(
        TerrainElevationGrid? grid, int noDataCellCount, int filledNoDataCount, TerrainImportIssue[] ownedIssues,
        double originalOriginX, double originalOriginY)
    {
        Grid = grid;
        NoDataCellCount = noDataCellCount;
        FilledNoDataCount = filledNoDataCount;
        Issues = new TerrainReadOnlyList<TerrainImportIssue>(ownedIssues);
        OriginalOriginX = originalOriginX;
        OriginalOriginY = originalOriginY;
    }

    public bool IsSuccess => Grid is not null;
    public TerrainElevationGrid? Grid { get; }

    /// <summary>
    /// How many input samples were exactly equal to the NODATA value. Reported on refusal too; when a sample refused the
    /// import part-way, it counts only the samples before that one.
    /// </summary>
    public int NoDataCellCount { get; }

    /// <summary>How many NODATA samples were filled because the caller explicitly asked for filling.</summary>
    public int FilledNoDataCount { get; }

    /// <summary>Why the import was refused; empty on success. Read-only: it cannot be cast to an array or list.</summary>
    public TerrainReadOnlyList<TerrainImportIssue> Issues { get; }

    /// <summary>
    /// Source-coordinate position of the south-west node (the centre of the south-west raster cell for .asc), for
    /// example Irish Grid eastings/northings. Kept even when the grid itself was recentred to (0, 0).
    /// </summary>
    public double OriginalOriginX { get; }

    /// <summary>Source northing of the south-west node; becomes Z in the engine (north = +Z).</summary>
    public double OriginalOriginY { get; }

    internal static TerrainImportResult Success(TerrainElevationGrid grid, int noDataCellCount, int filledNoDataCount, double originalX, double originalY) =>
        new(grid, noDataCellCount, filledNoDataCount, Array.Empty<TerrainImportIssue>(), originalX, originalY);

    internal static TerrainImportResult Refused(TerrainImportIssue issue, int noDataCellCount = 0, double originalX = 0.0, double originalY = 0.0) =>
        new(null, noDataCellCount, 0, new[] { issue }, originalX, originalY);

    internal static TerrainImportResult Refused(IReadOnlyList<TerrainImportIssue> issues) =>
        new(null, 0, 0, issues.ToArray(), 0.0, 0.0);
}

/// <summary>Reads a whole input into memory without ever accepting more than a fixed number of bytes.</summary>
internal static class TerrainBoundedInput
{
    /// <summary>Largest accepted input, 32 MiB, for both .asc and JSON.</summary>
    public const int MaxInputBytes = 32 * 1024 * 1024;

    /// <summary>
    /// Returns the bytes, or null with an issue. A seekable input whose remaining length is already over the limit is
    /// refused before reading anything; any other input is read in chunks and refused as soon as it passes the limit,
    /// so a stream of unknown (or endless) length can never make us hold more than the limit plus one chunk.
    /// </summary>
    public static byte[]? ReadAll(Stream input, int maxBytes, out TerrainImportIssue? issue)
    {
        ArgumentNullException.ThrowIfNull(input);
        issue = null;
        try
        {
            if (input.CanSeek && input.Length - input.Position > maxBytes)
            {
                issue = TooLarge(maxBytes);
                return null;
            }
            using var buffer = new MemoryStream();
            byte[] chunk = new byte[64 * 1024];
            int read;
            while ((read = input.Read(chunk, 0, chunk.Length)) > 0)
            {
                if (buffer.Length + read > maxBytes)
                {
                    issue = TooLarge(maxBytes);
                    return null;
                }
                buffer.Write(chunk, 0, read);
            }
            return buffer.ToArray();
        }
        catch (Exception e) when (e is IOException or NotSupportedException or ObjectDisposedException)
        {
            issue = new TerrainImportIssue(TerrainImportIssueCode.ReadFailed, "could not read the terrain input: " + e.GetType().Name);
            return null;
        }
    }

    private static TerrainImportIssue TooLarge(int maxBytes) =>
        new(TerrainImportIssueCode.InputTooLarge, TerrainElevationGrid.Invariant($"terrain input is larger than the {maxBytes} byte limit"));
}
