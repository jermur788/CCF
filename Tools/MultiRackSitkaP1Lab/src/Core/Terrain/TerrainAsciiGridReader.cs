using System.Buffers.Text;
using System.Globalization;
using System.Text;

namespace SitkaP1.Core.Terrain;

/// <summary>What to do with NODATA samples.</summary>
public enum TerrainNoDataFill
{
    /// <summary>Default: any sample equal to the NODATA value refuses the import; it is never silently turned into 0 m.</summary>
    Refuse = 0,

    /// <summary>
    /// Opt-in: each NODATA sample takes the value of the nearest valid sample (straight-line distance in cells, at most
    /// <see cref="TerrainAsciiReadOptions.MaxFillDistanceCells"/>). Equally near samples are averaged. Only original
    /// valid samples are used as sources. If any NODATA sample has no valid sample within reach, the import is refused.
    /// This fills exact NODATA samples only; a near-match (<see cref="TerrainImportIssueCode.NoDataNearMatch"/>) is still
    /// refused. A real height that happens to equal the NODATA value cannot be told from a gap, so it is replaced too.
    /// </summary>
    NearestValid = 1,
}

public sealed record TerrainAsciiReadOptions
{
    public const int MaxAllowedFillDistanceCells = 8;

    public static TerrainAsciiReadOptions Default { get; } = new();

    /// <summary>
    /// Put the south-west node at (0, 0) instead of at the source coordinates. A successful import still reports the source
    /// position in <see cref="TerrainImportResult.OriginalOriginX"/> and <see cref="TerrainImportResult.OriginalOriginY"/>.
    /// </summary>
    public bool RecentreToOrigin { get; init; }

    public TerrainNoDataFill NoDataFill { get; init; } = TerrainNoDataFill.Refuse;

    /// <summary>Reach of <see cref="TerrainNoDataFill.NearestValid"/>, 1..8 cells.</summary>
    public int MaxFillDistanceCells { get; init; } = 3;
}

/// <summary>
/// Pure reader for ESRI ASCII Grid (.asc) elevation rasters, such as national LiDAR DTM tiles.
/// <para>
/// Format: header lines <c>NCOLS</c>, <c>NROWS</c>, an origin pair (<c>XLLCORNER</c>/<c>YLLCORNER</c> or
/// <c>XLLCENTER</c>/<c>YLLCENTER</c>), <c>CELLSIZE</c> and optional <c>NODATA_VALUE</c> (default -9999), keys in any
/// letter case and any order, followed by NROWS x NCOLS numbers. The first data row is the NORTHERNMOST row.
/// </para>
/// <para>
/// Mapping to the engine: each .asc value is the height at the CENTRE of a raster cell, and becomes one engine node.
/// With corner headers the south-west node is therefore half a cell in from the stated corner
/// (<c>xllcorner + cellsize / 2</c>). Source northing (Y) becomes engine Z, so north stays +Z, and data row 1 becomes
/// the last engine row. The engine grid spans node to node, i.e. half a cell less than the raster footprint on every
/// side. Numbers always use a '.' decimal point, whatever the machine's culture, and are read from their complete
/// original text however long it is; only the copy quoted in an issue message is shortened.
/// </para>
/// <para>
/// NODATA: a sample is a gap only when it equals the NODATA value exactly (the same double, however it is spelled). A
/// sample that differs from it, but becomes the same number once both are rounded to single precision, refuses the
/// whole import (<see cref="TerrainImportIssueCode.NoDataNearMatch"/>) under every fill policy. An exporter that writes
/// the header and the samples at different precision can cause this, and the gap would otherwise become a false pit or
/// spike. A real height next to the NODATA value causes it too, and the reader cannot tell which it is. Never edit the
/// header or the samples to make them match: real heights with that value would then be read as gaps. Export again from
/// the source with a NODATA value well outside the site's heights, written identically in the header and the samples.
/// </para>
/// <para>
/// <b>Not detected:</b> a sentinel that differs from the header value by more than that, and is still within
/// +/-<see cref="TerrainElevationGrid.MaxAbsElevationM"/> m (for example header -9999 but samples -9999.9), is read as
/// terrain. After an import, compare <see cref="TerrainElevationGrid.Summarize"/>'s lowest and highest elevations with
/// what the site should have. A sentinel that is a believable height does not stand out there, so also compare the gaps
/// with the source's own.
/// </para>
/// <para>
/// Safety: input is capped at 32 MiB and the grid at 2048 x 2048 values; both are checked before the sample array is
/// allocated. Input that is refused gives <see cref="TerrainImportIssue"/>s; the reader does not throw for bad input.
/// Invalid options throw, and so do errors from the caller's own stream other than I/O, not-supported and disposed
/// errors (those three give <see cref="TerrainImportIssueCode.ReadFailed"/>).
/// </para>
/// </summary>
public static class TerrainAsciiGridReader
{
    /// <summary>The NODATA value when the file has no <c>NODATA_VALUE</c> line. The same matching rules apply to it.</summary>
    public const double DefaultNoDataValue = -9999.0;

    /// <summary>
    /// Reads a whole .asc stream (up to the 32 MiB cap). Bad input gives an unsuccessful result with issues; invalid
    /// <paramref name="options"/> (an undefined <see cref="TerrainNoDataFill"/> value or a fill distance outside 1..8)
    /// are a caller error and throw <see cref="ArgumentOutOfRangeException"/> before anything is read.
    /// </summary>
    public static TerrainImportResult Read(Stream input, TerrainAsciiReadOptions? options = null)
    {
        ValidateOptions(options);
        byte[]? bytes = TerrainBoundedInput.ReadAll(input, TerrainBoundedInput.MaxInputBytes, out var issue);
        return bytes is null ? TerrainImportResult.Refused(issue!) : Parse(bytes, options ?? TerrainAsciiReadOptions.Default);
    }

    public static TerrainImportResult Read(ReadOnlySpan<byte> bytes, TerrainAsciiReadOptions? options = null)
    {
        ValidateOptions(options);
        if (bytes.Length > TerrainBoundedInput.MaxInputBytes) return TooLarge();
        return Parse(bytes, options ?? TerrainAsciiReadOptions.Default);
    }

    public static TerrainImportResult ReadText(string text, TerrainAsciiReadOptions? options = null)
    {
        ArgumentNullException.ThrowIfNull(text);
        ValidateOptions(options);
        // UTF-8 never has fewer bytes than characters, so an over-long string is refused before encoding it.
        if (text.Length > TerrainBoundedInput.MaxInputBytes) return TooLarge();
        return Read(Encoding.UTF8.GetBytes(text), options);
    }

    private static TerrainImportResult TooLarge() => TerrainImportResult.Refused(new TerrainImportIssue(
        TerrainImportIssueCode.InputTooLarge, TerrainElevationGrid.Invariant($"terrain input is larger than the {TerrainBoundedInput.MaxInputBytes} byte limit")));

    /// <summary>
    /// Refuses option values the reader does not define. Only <see cref="TerrainNoDataFill.NearestValid"/> may authorise
    /// filling; any other number cast to the enum (for example <c>(TerrainNoDataFill)42</c>) is refused, never treated
    /// as a request to fill.
    /// </summary>
    private static void ValidateOptions(TerrainAsciiReadOptions? options)
    {
        if (options is null) return;
        if (options.NoDataFill is not (TerrainNoDataFill.Refuse or TerrainNoDataFill.NearestValid))
        {
            throw new ArgumentOutOfRangeException(nameof(options),
                Invariant($"NoDataFill {(int)options.NoDataFill} is not a defined fill policy; use Refuse or NearestValid"));
        }
        if (options.MaxFillDistanceCells < 1 || options.MaxFillDistanceCells > TerrainAsciiReadOptions.MaxAllowedFillDistanceCells)
        {
            throw new ArgumentOutOfRangeException(nameof(options), "MaxFillDistanceCells must be between 1 and 8");
        }
    }

    private static TerrainImportResult Parse(ReadOnlySpan<byte> bytes, TerrainAsciiReadOptions options)
    {
        var tokens = new Tokenizer(bytes);
        var header = ReadHeader(ref tokens, out var firstData, out var issues);
        if (issues.Count > 0) return TerrainImportResult.Refused(issues);

        var h = header!;
        int count = h.Cols * h.Rows;
        // N values need at least 2N - 1 bytes (one character each plus separators); refuse a file that cannot hold them
        // before allocating the sample array.
        long remaining = bytes.Length - firstData.Start;
        if (2L * count - 1 > remaining)
        {
            return Refuse(TerrainImportIssueCode.TooFewValues, Invariant($"the file is too short to hold {count} values"), firstData.Line, h);
        }

        double[] values = new double[count];
        bool[] isNoData = new bool[count];
        int noData = 0;
        Token token = firstData;
        for (int i = 0; i < count; i++)
        {
            if (i > 0 && !tokens.TryNext(out token))
            {
                return Refuse(TerrainImportIssueCode.TooFewValues, Invariant($"expected {count} values, found {i}"), 0, h, noData);
            }
            ReadOnlySpan<byte> text = bytes.Slice(token.Start, token.Length);
            bool parsed = TryParseNumber(text, out double v);
            if (!parsed && IsNonFiniteWord(text))
            {
                return Refuse(TerrainImportIssueCode.NonFiniteValue, Invariant($"value {i + 1} is not a finite number"), token.Line, h, noData);
            }
            if (!parsed)
            {
                return i == 0 && IsAsciiLetter(text[0])
                    ? Refuse(TerrainImportIssueCode.UnknownHeader, "unknown header '" + Printable(text) + "'", token.Line, h)
                    : Refuse(TerrainImportIssueCode.InvalidValue, Invariant($"value {i + 1} ('{Printable(text)}') is not a number"), token.Line, h, noData);
            }
            if (!double.IsFinite(v))
            {
                return Refuse(TerrainImportIssueCode.NonFiniteValue, Invariant($"value {i + 1} is not a finite number"), token.Line, h, noData);
            }

            // Row 1 of the file is the northernmost; engine row 0 is the southernmost.
            int fileRow = i / h.Cols;
            int col = i - fileRow * h.Cols;
            int index = (h.Rows - 1 - fileRow) * h.Cols + col;
            if (v == h.NoDataValue)
            {
                isNoData[index] = true;
                noData++;
                continue;
            }
            // Before the range check, so that very large sentinels such as -3.4e38 get this clearer message too.
            if (AlmostMatchesNoData(v, h.NoDataValue))
            {
                return Refuse(TerrainImportIssueCode.NoDataNearMatch,
                    Invariant($"value {i + 1} ({v:R}) almost matches the NODATA value {h.NoDataValue:R}: the two differ, but are the same number in single precision, so this may be a gap or a real height. An exporter that writes the header and the samples at different precision can cause this. Do not edit the header or the samples to make them match, because real heights could then be read as gaps. Export again from the source with a NODATA value well outside the site's heights, written identically in the header and the samples"),
                    token.Line, h, noData);
            }
            if (Math.Abs(v) > TerrainElevationGrid.MaxAbsElevationM)
            {
                return Refuse(TerrainImportIssueCode.ElevationOutOfRange,
                    Invariant($"value {i + 1} ({v:R} m) is outside +/-{TerrainElevationGrid.MaxAbsElevationM:R} m"), token.Line, h, noData);
            }
            values[index] = v;
        }
        if (tokens.TryNext(out var extra))
        {
            return Refuse(TerrainImportIssueCode.TooManyValues, Invariant($"more than the expected {count} values"), extra.Line, h, noData);
        }

        int filled = 0;
        if (noData > 0)
        {
            // Filling happens only for the one explicit opt-in value; ValidateOptions has already refused anything undefined.
            if (options.NoDataFill != TerrainNoDataFill.NearestValid)
            {
                return Refuse(TerrainImportIssueCode.NoDataRefused,
                    Invariant($"{noData} sample(s) equal the NODATA value, so the import is refused. Filling must be requested explicitly and replaces them with nearby heights, so first check in the source that they are all real gaps"), 0, h, noData);
            }
            int unfilled = FillNearestValid(values, isNoData, h.Cols, h.Rows, options.MaxFillDistanceCells, out filled);
            if (unfilled > 0)
            {
                return Refuse(TerrainImportIssueCode.NoDataGapTooLarge,
                    Invariant($"{unfilled} NODATA sample(s) have no valid sample within {options.MaxFillDistanceCells} cells"), 0, h, noData);
            }
        }

        double originX = options.RecentreToOrigin ? 0.0 : h.NodeOriginX;
        double originZ = options.RecentreToOrigin ? 0.0 : h.NodeOriginY;
        if (!TerrainElevationGrid.TryCreate(originX, originZ, h.CellSize, h.Cols, h.Rows, values, out var grid, out string? error))
        {
            return Refuse(TerrainImportIssueCode.InvalidValue, error!, 0, h, noData);
        }
        return TerrainImportResult.Success(grid!, noData, filled, h.NodeOriginX, h.NodeOriginY);
    }

    /// <summary>
    /// For a sample already known not to equal the NODATA value: true when both become the same single-precision number.
    /// This is that exact rule, not a tolerance; at -9999 it reaches about 0.0005 m either side, at 100 about 0.000004 m.
    /// Values too large for single precision all round to infinity, which is not a number they share, so they are left
    /// to the elevation range check.
    /// </summary>
    private static bool AlmostMatchesNoData(double sample, double noDataValue)
    {
        float single = (float)noDataValue;
        return float.IsFinite(single) && (float)sample == single;
    }

    /// <summary>Returns how many NODATA samples could not be filled.</summary>
    private static int FillNearestValid(double[] values, bool[] isNoData, int cols, int rows, int maxDistance, out int filled)
    {
        filled = 0;
        int unfilled = 0;
        long maxD2 = (long)maxDistance * maxDistance;
        for (int r = 0; r < rows; r++)
        {
            for (int c = 0; c < cols; c++)
            {
                if (!isNoData[r * cols + c]) continue;
                long bestD2 = long.MaxValue;
                double sum = 0.0;
                int ties = 0;
                for (int d = 1; d <= maxDistance; d++)
                {
                    // Every sample on square ring d is at least d cells away; once d^2 exceeds the best, stop.
                    if ((long)d * d > bestD2) break;
                    foreach (var (dc, dr) in Ring(d))
                    {
                        int nc = c + dc, nr = r + dr;
                        if ((uint)nc >= (uint)cols || (uint)nr >= (uint)rows || isNoData[nr * cols + nc]) continue;
                        long d2 = (long)dc * dc + (long)dr * dr;
                        if (d2 > maxD2 || d2 > bestD2) continue;
                        if (d2 < bestD2) { bestD2 = d2; sum = 0.0; ties = 0; }
                        sum += values[nr * cols + nc];
                        ties++;
                    }
                }
                if (ties == 0) { unfilled++; continue; }
                values[r * cols + c] = sum / ties;
                filled++;
            }
        }
        return unfilled;
    }

    /// <summary>The cells on the square ring at Chebyshev distance d, in a fixed order (so tie averages are reproducible).</summary>
    private static IEnumerable<(int Dc, int Dr)> Ring(int d)
    {
        for (int dc = -d; dc <= d; dc++) yield return (dc, -d);
        for (int dc = -d; dc <= d; dc++) yield return (dc, d);
        for (int dr = -d + 1; dr <= d - 1; dr++) yield return (-d, dr);
        for (int dr = -d + 1; dr <= d - 1; dr++) yield return (d, dr);
    }

    // ------------------------------------------------------------------ header

    private sealed record Header(int Cols, int Rows, double CellSize, double NodeOriginX, double NodeOriginY, double NoDataValue);

    private static readonly string[] KnownKeys = { "ncols", "nrows", "xllcorner", "yllcorner", "xllcenter", "yllcenter", "cellsize", "nodata_value" };

    private static Header? ReadHeader(ref Tokenizer tokens, out Token firstData, out List<TerrainImportIssue> issues)
    {
        issues = new List<TerrainImportIssue>();
        firstData = default;
        // Holds where each value is in the input, never a cleaned or shortened copy of it.
        var raw = new Dictionary<string, Token>(StringComparer.Ordinal);

        while (true)
        {
            if (!tokens.TryNext(out var token))
            {
                // End of input inside the header: report what is missing (or that no values follow).
                if (HasAllRequired(raw)) { firstData = new Token(tokens.Length, 0, 0); break; }
                AddMissing(raw, issues);
                return null;
            }
            string? key = KnownKey(tokens.Text(token));
            if (key is null)
            {
                if (HasAllRequired(raw)) { firstData = token; break; }
                if (IsAsciiLetter(tokens.Text(token)[0]))
                    issues.Add(new TerrainImportIssue(TerrainImportIssueCode.UnknownHeader, "unknown header '" + Printable(tokens.Text(token)) + "'", token.Line));
                else
                    AddMissing(raw, issues);
                return null;
            }
            if (!tokens.TryNext(out var valueToken) || valueToken.Line != token.Line)
            {
                issues.Add(new TerrainImportIssue(TerrainImportIssueCode.MalformedHeader, key.ToUpperInvariant() + " has no value on its line", token.Line));
                return null;
            }
            if (raw.ContainsKey(key))
            {
                issues.Add(new TerrainImportIssue(TerrainImportIssueCode.DuplicateHeader, key.ToUpperInvariant() + " appears more than once", token.Line));
                return null;
            }
            raw[key] = valueToken;
        }

        bool corner = raw.ContainsKey("xllcorner") || raw.ContainsKey("yllcorner");
        bool centre = raw.ContainsKey("xllcenter") || raw.ContainsKey("yllcenter");
        if (corner && centre)
        {
            issues.Add(new TerrainImportIssue(TerrainImportIssueCode.MixedOriginHeaders,
                "the origin headers mix XLLCORNER/YLLCORNER with XLLCENTER/YLLCENTER; export again with one matching pair, because renaming a header by hand would move the ground by half a cell"));
            return null;
        }

        int cols = ParseCount(tokens, raw, "ncols", issues);
        int rows = ParseCount(tokens, raw, "nrows", issues);
        double cellSize = ParseNumber(tokens, raw, "cellsize", issues);
        double x = ParseNumber(tokens, raw, corner ? "xllcorner" : "xllcenter", issues);
        double y = ParseNumber(tokens, raw, corner ? "yllcorner" : "yllcenter", issues);
        double noData = raw.ContainsKey("nodata_value") ? ParseNumber(tokens, raw, "nodata_value", issues) : DefaultNoDataValue;
        if (issues.Count > 0) return null;

        if (cellSize <= 0.0)
        {
            issues.Add(new TerrainImportIssue(TerrainImportIssueCode.InvalidHeaderValue, "CELLSIZE must be greater than zero", raw["cellsize"].Line));
            return null;
        }
        if (cellSize < TerrainElevationGrid.MinCellSizeM || cellSize > TerrainElevationGrid.MaxCellSizeM)
        {
            issues.Add(new TerrainImportIssue(TerrainImportIssueCode.CellSizeOutOfRange,
                Invariant($"CELLSIZE {cellSize:R} m is outside the engine range {TerrainElevationGrid.MinCellSizeM:R}..{TerrainElevationGrid.MaxCellSizeM:R} m"),
                raw["cellsize"].Line));
            return null;
        }
        if (cols < TerrainElevationGrid.MinNodesPerAxis || rows < TerrainElevationGrid.MinNodesPerAxis)
        {
            issues.Add(new TerrainImportIssue(TerrainImportIssueCode.GridTooSmall, "NCOLS and NROWS must both be at least 2"));
            return null;
        }
        if (cols > TerrainElevationGrid.MaxNodesPerAxis || rows > TerrainElevationGrid.MaxNodesPerAxis)
        {
            issues.Add(new TerrainImportIssue(TerrainImportIssueCode.GridTooLarge,
                Invariant($"{cols} x {rows} is larger than the {TerrainElevationGrid.MaxNodesPerAxis} x {TerrainElevationGrid.MaxNodesPerAxis} limit")));
            return null;
        }

        // Corner headers locate the outer corner of the south-west cell; its value belongs to the cell centre.
        double originX = corner ? x + cellSize / 2.0 : x;
        double originY = corner ? y + cellSize / 2.0 : y;
        if (Math.Abs(originX) > TerrainElevationGrid.MaxAbsOriginM || Math.Abs(originY) > TerrainElevationGrid.MaxAbsOriginM)
        {
            issues.Add(new TerrainImportIssue(TerrainImportIssueCode.OriginOutOfRange,
                Invariant($"origin must be within +/-{TerrainElevationGrid.MaxAbsOriginM:R} m")));
            return null;
        }
        return new Header(cols, rows, cellSize, originX, originY, noData);
    }

    private static bool HasAllRequired(Dictionary<string, Token> raw) =>
        raw.ContainsKey("ncols") && raw.ContainsKey("nrows") && raw.ContainsKey("cellsize") &&
        ((raw.ContainsKey("xllcorner") && raw.ContainsKey("yllcorner")) || (raw.ContainsKey("xllcenter") && raw.ContainsKey("yllcenter")));

    private static void AddMissing(Dictionary<string, Token> raw, List<TerrainImportIssue> issues)
    {
        foreach (string key in new[] { "ncols", "nrows", "cellsize" })
        {
            if (!raw.ContainsKey(key))
                issues.Add(new TerrainImportIssue(TerrainImportIssueCode.MissingHeader, key.ToUpperInvariant() + " is missing"));
        }
        bool corner = raw.ContainsKey("xllcorner") || raw.ContainsKey("yllcorner");
        bool centre = raw.ContainsKey("xllcenter") || raw.ContainsKey("yllcenter");
        if (corner && centre)
            issues.Add(new TerrainImportIssue(TerrainImportIssueCode.MixedOriginHeaders, "the origin headers mix XLLCORNER/YLLCORNER with XLLCENTER/YLLCENTER; export again with one matching pair, because renaming a header by hand would move the ground by half a cell"));
        else if (corner && !(raw.ContainsKey("xllcorner") && raw.ContainsKey("yllcorner")))
            issues.Add(new TerrainImportIssue(TerrainImportIssueCode.MissingHeader, "XLLCORNER and YLLCORNER must both be given"));
        else if (centre && !(raw.ContainsKey("xllcenter") && raw.ContainsKey("yllcenter")))
            issues.Add(new TerrainImportIssue(TerrainImportIssueCode.MissingHeader, "XLLCENTER and YLLCENTER must both be given"));
        else if (!corner && !centre)
            issues.Add(new TerrainImportIssue(TerrainImportIssueCode.MissingHeader, "an origin (XLLCORNER/YLLCORNER or XLLCENTER/YLLCENTER) is missing"));
        if (issues.Count == 0)
            issues.Add(new TerrainImportIssue(TerrainImportIssueCode.TooFewValues, "the header is complete but no values follow"));
    }

    private static int ParseCount(Tokenizer tokens, Dictionary<string, Token> raw, string key, List<TerrainImportIssue> issues)
    {
        ReadOnlySpan<byte> text = tokens.Text(raw[key]);
        // The digits-only test is needed because int.TryParse ignores NUL bytes at the end ("2\0" would read as 2).
        if (text.IndexOfAnyExceptInRange((byte)'0', (byte)'9') < 0 &&
            int.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out int value)) return value;
        issues.Add(new TerrainImportIssue(TerrainImportIssueCode.InvalidHeaderValue,
            key.ToUpperInvariant() + " must be digits only and at most 2147483647, not '" + Printable(text) + "'", raw[key].Line));
        return 0;
    }

    private static double ParseNumber(Tokenizer tokens, Dictionary<string, Token> raw, string key, List<TerrainImportIssue> issues)
    {
        ReadOnlySpan<byte> text = tokens.Text(raw[key]);
        if (TryParseNumber(text, out double value) && double.IsFinite(value)) return value;
        issues.Add(new TerrainImportIssue(TerrainImportIssueCode.InvalidHeaderValue,
            key.ToUpperInvariant() + " must be a finite number, not '" + Printable(text) + "'", raw[key].Line));
        return 0.0;
    }

    /// <summary>
    /// The one place this reader turns text into a real number, for header values, NODATA and samples alike. The whole
    /// token must be a number ('.' decimal point, optional sign and exponent). The result is the nearest double, or
    /// infinity when the number is too large; callers refuse non-finite results.
    /// <para>
    /// Why <see cref="Utf8Parser"/>, which the JSON reader also uses, and not <c>double.TryParse</c>: on .NET 8 the
    /// latter ignores NUL bytes after a number, and it replaces any exponent above about 1000 with 9999, so a 3
    /// followed by 10000 zeros and "e-10000" silently reads as 30 instead of 3.
    /// </para>
    /// </summary>
    private static bool TryParseNumber(ReadOnlySpan<byte> text, out double value) =>
        Utf8Parser.TryParse(text, out value, out int used) && used == text.Length;

    private static string? KnownKey(ReadOnlySpan<byte> token)
    {
        if (token.Length > 16) return null;
        Span<char> lower = stackalloc char[token.Length];
        for (int i = 0; i < token.Length; i++)
        {
            byte b = token[i];
            if (b >= 0x80) return null;
            lower[i] = char.ToLowerInvariant((char)b);
        }
        foreach (string key in KnownKeys)
        {
            if (lower.SequenceEqual(key)) return key;
        }
        return null;
    }

    private static TerrainImportResult Refuse(TerrainImportIssueCode code, string message, int line, Header h, int noData = 0) =>
        TerrainImportResult.Refused(new TerrainImportIssue(code, message, line), noData, h.NodeOriginX, h.NodeOriginY);

    /// <summary>NaN and infinity spellings that some exporters write; refused as non-finite whatever their letter case.</summary>
    private static bool IsNonFiniteWord(ReadOnlySpan<byte> token)
    {
        if (token.Length > 0 && (token[0] == (byte)'+' || token[0] == (byte)'-')) token = token[1..];
        if (token.Length > 8) return false;
        string word = Encoding.ASCII.GetString(token).ToLowerInvariant();
        return word is "nan" or "inf" or "infinity" or "1.#inf" or "1.#qnan" or "1.#ind";
    }

    private static bool IsAsciiLetter(byte b) => (b | 0x20) is >= (byte)'a' and <= (byte)'z';

    /// <summary>A short, safe echo of an input token for messages (non-printable bytes become '?').</summary>
    private static string Printable(ReadOnlySpan<byte> token)
    {
        int n = Math.Min(token.Length, 40);
        var sb = new StringBuilder(n + 3);
        for (int i = 0; i < n; i++) sb.Append(token[i] is >= 0x20 and < 0x7F ? (char)token[i] : '?');
        if (token.Length > n) sb.Append("...");
        return sb.ToString();
    }

    private static string Invariant(FormattableString text) => TerrainElevationGrid.Invariant(text);

    // ------------------------------------------------------------------ tokens

    private readonly record struct Token(int Start, int Length, int Line);

    /// <summary>Splits ASCII text on whitespace, tracking 1-based line numbers. One forward pass; it cannot loop.</summary>
    private ref struct Tokenizer
    {
        private readonly ReadOnlySpan<byte> bytes;
        private int position;
        private int line;

        public Tokenizer(ReadOnlySpan<byte> bytes)
        {
            this.bytes = bytes;
            // Skip a UTF-8 byte-order mark if an editor added one.
            position = bytes.StartsWith("\uFEFF"u8) ? 3 : 0;
            line = 1;
        }

        public int Length => bytes.Length;

        public ReadOnlySpan<byte> Text(Token t) => bytes.Slice(t.Start, t.Length);

        public bool TryNext(out Token token)
        {
            while (position < bytes.Length && IsSpace(bytes[position]))
            {
                if (bytes[position] == (byte)'\n') line++;
                position++;
            }
            if (position >= bytes.Length)
            {
                token = default;
                return false;
            }
            int start = position;
            while (position < bytes.Length && !IsSpace(bytes[position])) position++;
            token = new Token(start, position - start, line);
            return true;
        }

        private static bool IsSpace(byte b) => b is (byte)' ' or (byte)'\t' or (byte)'\r' or (byte)'\n' or (byte)'\f' or (byte)'\v';
    }
}
