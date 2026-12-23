using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Unicode;

namespace SitkaP1.Core.Terrain;

/// <summary>
/// Strict JSON interchange form of a <see cref="TerrainElevationGrid"/>:
/// <code>{"format":"ccf-terrain-grid-v1","originX":0,"originZ":0,"cellSizeM":2.5,"cols":2,"rows":2,"elevationsM":[0,0,0,0]}</code>
/// <para>
/// Members are case-sensitive; unknown, duplicate or missing members, comments, trailing commas, extra content after
/// the object, a value count other than cols x rows and out-of-range values are all refused with structured issues.
/// Elevations are row-major with row 0 = south, exactly as in the grid. Numbers are written with the shortest
/// round-trip format in the invariant culture, so ToJson then ParseJson returns bit-identical doubles. The same 32 MiB
/// and 2048 x 2048 caps as the .asc reader apply.
/// </para>
/// <para>
/// Every malformed input, including bytes that are not valid UTF-8 and escapes such as <c>\uD800</c> that do not form
/// valid text, returns an unsuccessful <see cref="TerrainImportResult"/> with an issue; parsing does not throw for bad
/// input. Errors from the caller's own stream are handled as in <see cref="TerrainAsciiGridReader"/>.
/// </para>
/// <para>
/// Why not the engine's <c>StrictJson</c>: it deliberately has no floating-point numbers (it stores float bits as
/// integers), and the terrain module must compile on its own. This reader uses the framework's
/// <see cref="Utf8JsonReader"/> with the same strictness rules.
/// </para>
/// </summary>
public sealed class TerrainGridDto
{
    public const string FormatName = "ccf-terrain-grid-v1";

    private static readonly string[] MemberNames = { "format", "originX", "originZ", "cellSizeM", "cols", "rows", "elevationsM" };

    private TerrainGridDto(TerrainElevationGrid grid)
    {
        Grid = grid;
    }

    public double OriginX => Grid.OriginX;
    public double OriginZ => Grid.OriginZ;
    public double CellSizeM => Grid.CellSizeM;
    public int Cols => Grid.Cols;
    public int Rows => Grid.Rows;
    public TerrainReadOnlyList<double> ElevationsM => Grid.ElevationsM;

    /// <summary>The grid this DTO describes (grids are immutable, so sharing it is safe).</summary>
    public TerrainElevationGrid Grid { get; }

    public static TerrainGridDto FromGrid(TerrainElevationGrid grid)
    {
        ArgumentNullException.ThrowIfNull(grid);
        return new TerrainGridDto(grid);
    }

    /// <summary>
    /// The JSON text. Throws <see cref="InvalidOperationException"/> if it would exceed the 32 MiB import limit, so this
    /// method never produces a file that <see cref="ParseJson(string)"/> would refuse.
    /// </summary>
    public string ToJson()
    {
        var sb = new StringBuilder(64 + Grid.ElevationsM.Count * 8);
        sb.Append("{\"format\":\"").Append(FormatName).Append('"');
        sb.Append(",\"originX\":").Append(Number(OriginX));
        sb.Append(",\"originZ\":").Append(Number(OriginZ));
        sb.Append(",\"cellSizeM\":").Append(Number(CellSizeM));
        sb.Append(",\"cols\":").Append(Cols.ToString(CultureInfo.InvariantCulture));
        sb.Append(",\"rows\":").Append(Rows.ToString(CultureInfo.InvariantCulture));
        sb.Append(",\"elevationsM\":[");
        for (int i = 0; i < ElevationsM.Count; i++)
        {
            if (i > 0) sb.Append(',');
            sb.Append(Number(ElevationsM[i]));
        }
        sb.Append("]}");
        if (sb.Length > TerrainBoundedInput.MaxInputBytes)
        {
            throw new InvalidOperationException("this terrain grid's JSON would exceed the 32 MiB import limit");
        }
        return sb.ToString();
    }

    // "R" is the shortest text that parses back to the identical double; the invariant culture always uses '.'.
    private static string Number(double value) => value.ToString("R", CultureInfo.InvariantCulture);

    public static TerrainImportResult ParseJson(string json)
    {
        ArgumentNullException.ThrowIfNull(json);
        if (json.Length > TerrainBoundedInput.MaxInputBytes) return TooLarge();
        return ParseJson(Encoding.UTF8.GetBytes(json));
    }

    public static TerrainImportResult ParseJson(Stream input)
    {
        byte[]? bytes = TerrainBoundedInput.ReadAll(input, TerrainBoundedInput.MaxInputBytes, out var issue);
        return bytes is null ? TerrainImportResult.Refused(issue!) : ParseJson(bytes);
    }

    public static TerrainImportResult ParseJson(ReadOnlySpan<byte> utf8)
    {
        if (utf8.Length > TerrainBoundedInput.MaxInputBytes) return TooLarge();
        // Utf8JsonReader does not check that string contents are valid UTF-8 until a string is decoded, and then it
        // throws InvalidOperationException. Checking the whole input first keeps bad bytes a structured refusal.
        if (!Utf8.IsValid(utf8)) return Refuse(TerrainImportIssueCode.MalformedJson, "terrain JSON is not valid UTF-8 text");
        try
        {
            return ParseStrict(utf8);
        }
        catch (JsonException e)
        {
            return Refuse(TerrainImportIssueCode.MalformedJson, "malformed JSON: " + e.Message, (int)((e.LineNumber ?? 0) + 1));
        }
    }

    private static TerrainImportResult ParseStrict(ReadOnlySpan<byte> utf8)
    {
        var reader = new Utf8JsonReader(utf8, new JsonReaderOptions
        {
            AllowTrailingCommas = false,
            CommentHandling = JsonCommentHandling.Disallow,
            MaxDepth = 4,
        });

        if (!reader.Read() || reader.TokenType != JsonTokenType.StartObject)
            return Refuse(TerrainImportIssueCode.MalformedJson, "terrain JSON must be a single object");

        var seen = new HashSet<string>(StringComparer.Ordinal);
        string? format = null;
        double originX = 0, originZ = 0, cellSize = 0;
        int cols = 0, rows = 0;
        List<double>? values = null;
        const long maxValues = (long)TerrainElevationGrid.MaxNodesPerAxis * TerrainElevationGrid.MaxNodesPerAxis;

        while (reader.Read() && reader.TokenType != JsonTokenType.EndObject)
        {
            if (!TryGetText(ref reader, out string name)) return InvalidText();
            if (!seen.Add(name)) return Refuse(TerrainImportIssueCode.DuplicateMember, "member '" + name + "' appears more than once");
            if (Array.IndexOf(MemberNames, name) < 0) return Refuse(TerrainImportIssueCode.UnknownMember, "unknown member '" + name + "'");
            reader.Read();

            switch (name)
            {
                case "format":
                    if (reader.TokenType != JsonTokenType.String) return Refuse(TerrainImportIssueCode.WrongFormat, "format must be a string");
                    if (!TryGetText(ref reader, out string text)) return InvalidText();
                    format = text;
                    break;
                case "originX":
                case "originZ":
                case "cellSizeM":
                    if (reader.TokenType != JsonTokenType.Number || !reader.TryGetDouble(out double d) || !double.IsFinite(d))
                        return Refuse(TerrainImportIssueCode.InvalidValue, name + " must be a finite number");
                    if (name == "originX") originX = d;
                    else if (name == "originZ") originZ = d;
                    else cellSize = d;
                    break;
                case "cols":
                case "rows":
                    if (reader.TokenType != JsonTokenType.Number || !reader.TryGetInt32(out int n))
                        return Refuse(TerrainImportIssueCode.InvalidValue, name + " must be a whole number written with digits only that fits in 32 bits");
                    if (name == "cols") cols = n; else rows = n;
                    break;
                case "elevationsM":
                    if (reader.TokenType != JsonTokenType.StartArray) return Refuse(TerrainImportIssueCode.InvalidValue, "elevationsM must be an array");
                    values = new List<double>();
                    while (reader.Read() && reader.TokenType != JsonTokenType.EndArray)
                    {
                        if (reader.TokenType != JsonTokenType.Number)
                            return Refuse(TerrainImportIssueCode.InvalidValue, TerrainElevationGrid.Invariant($"elevation {values.Count + 1} is not a number"));
                        // A well-formed JSON number that does not fit a double (such as 1e999) is out of range.
                        if (!reader.TryGetDouble(out double v) || !double.IsFinite(v))
                            return Refuse(TerrainImportIssueCode.NonFiniteValue, TerrainElevationGrid.Invariant($"elevation {values.Count + 1} is not a finite number"));
                        if (values.Count >= maxValues)
                            return Refuse(TerrainImportIssueCode.GridTooLarge, "more elevations than the 2048 x 2048 limit");
                        values.Add(v);
                    }
                    break;
            }
        }
        // Anything after the closing brace other than whitespace makes the reader throw (caught as MalformedJson).
        while (reader.Read()) { }

        var missing = MemberNames.Where(m => !seen.Contains(m)).ToArray();
        if (missing.Length > 0)
        {
            return TerrainImportResult.Refused(missing
                .Select(m => new TerrainImportIssue(TerrainImportIssueCode.MissingMember, "member '" + m + "' is missing"))
                .ToArray());
        }
        if (format != FormatName) return Refuse(TerrainImportIssueCode.WrongFormat, "format must be '" + FormatName + "'");

        if (cellSize < TerrainElevationGrid.MinCellSizeM || cellSize > TerrainElevationGrid.MaxCellSizeM)
            return Refuse(TerrainImportIssueCode.CellSizeOutOfRange, "cellSizeM is outside the engine range 0.5..25 m");
        if (cols < TerrainElevationGrid.MinNodesPerAxis || rows < TerrainElevationGrid.MinNodesPerAxis)
            return Refuse(TerrainImportIssueCode.GridTooSmall, "cols and rows must both be at least 2");
        if (cols > TerrainElevationGrid.MaxNodesPerAxis || rows > TerrainElevationGrid.MaxNodesPerAxis)
            return Refuse(TerrainImportIssueCode.GridTooLarge, "cols and rows must both be at most 2048");
        if (Math.Abs(originX) > TerrainElevationGrid.MaxAbsOriginM || Math.Abs(originZ) > TerrainElevationGrid.MaxAbsOriginM)
            return Refuse(TerrainImportIssueCode.OriginOutOfRange, "origin is out of range");
        if (values!.Count != (long)cols * rows)
            return Refuse(TerrainImportIssueCode.WrongValueCount, TerrainElevationGrid.Invariant($"expected {(long)cols * rows} elevations, got {values.Count}"));

        if (!TerrainElevationGrid.TryCreate(originX, originZ, cellSize, cols, rows, values.ToArray(), out var grid, out string? error))
            return Refuse(TerrainImportIssueCode.ElevationOutOfRange, error!);
        return TerrainImportResult.Success(grid!, 0, 0, grid!.OriginX, grid.OriginZ);
    }

    /// <summary>
    /// Decodes the current string token. Valid UTF-8 can still hold an escape that is not valid text (a lone surrogate
    /// such as <c>\uDC00</c>); the reader reports that by throwing InvalidOperationException, which is turned into false.
    /// </summary>
    private static bool TryGetText(ref Utf8JsonReader reader, out string text)
    {
        try
        {
            text = reader.GetString() ?? string.Empty;
            return true;
        }
        catch (InvalidOperationException)
        {
            text = string.Empty;
            return false;
        }
    }

    private static TerrainImportResult InvalidText() =>
        Refuse(TerrainImportIssueCode.MalformedJson, "terrain JSON contains a string escape that is not valid text (for example a lone \\uD800)");

    private static TerrainImportResult TooLarge() => Refuse(TerrainImportIssueCode.InputTooLarge, "terrain JSON is larger than the 32 MiB limit");

    private static TerrainImportResult Refuse(TerrainImportIssueCode code, string message, int line = 0) =>
        TerrainImportResult.Refused(new TerrainImportIssue(code, message, line));
}
