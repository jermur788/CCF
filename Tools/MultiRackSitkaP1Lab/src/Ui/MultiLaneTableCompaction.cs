using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace SitkaP1.Ui;

/// <summary>
/// Lossless column-table compaction for a custom woodland's lane-filtered stand read (<c>GET api/multi/stand?lanes=</c>).
/// A maximum custom woodland (3,000 living trees, 2,304 moisture cells) repeats the same JSON property names, species,
/// life states and moisture classes thousands of times. This tier rewrites only that repetition, never a value:
/// <list type="bullet">
/// <item>An array of at least <see cref="MinTableRows"/> objects (or an object whose values are all such objects, such
/// as a per-tree dictionary) becomes one column table: <c>{"$t":1,"$cols":[names],"$n":count,"$s":[string columns],
/// "$data":[column...],"$keys":[dictionary keys]}</c>.</item>
/// <item>Each column is the shortest of: the plain list of its values; <c>{"r":[value,count,value,count,...]}</c> runs of
/// equal primitive values; or, for a column of whole numbers only, <c>{"a":[start,step,count,...]}</c> runs of whole-number
/// steps (each run holds start, start + step, ... for count values). A <c>null</c> entry means that item does not have that
/// property. Dictionary keys use the same column forms.</item>
/// <item>An array of at least <see cref="MinTableRows"/> arrays of plain numbers (such as the compact ground and moisture
/// cell rows) becomes one numeric row table: <c>{"$rows":1,"$n":count,"$len":[row lengths],"$data":[column...]}</c>. Column
/// <c>c</c> holds element <c>c</c> of every row, or <c>null</c> where that row is shorter.</item>
/// <item>Every string in a string column, and every dictionary key, is an index into the payload's <c>$strings</c> list.</item>
/// </list>
/// Numbers are copied as their exact JSON text and nothing is rounded or dropped, so <c>multi/api.js</c> restores the
/// identical view, scenes, Stage 4 and ecology objects by reshaping alone; it performs no forestry or geometry calculation.
/// An array or dictionary that holds an explicit <c>null</c> is left as it is, because a null entry already means "absent".
/// </summary>
internal static class MultiLaneTableCompaction
{
    internal const int MinTableRows = 8;

    // JavaScript reads JSON numbers as doubles, so only whole numbers within +/- 2^53 are rebuilt exactly by repeated adds.
    private const long MaxExactWholeNumber = 9_007_199_254_740_991;

    // Only the bulky per-tree and per-cell members are reshaped; the fence, recipe and flags stay byte-identical.
    private static readonly string[] CompactedMembers = { "view", "scenes", "stage4", "ecology" };

    internal sealed class StringTable
    {
        private readonly Dictionary<string, int> index = new(StringComparer.Ordinal);
        internal List<string> Values { get; } = new();

        internal int IndexOf(string value)
        {
            if (!index.TryGetValue(value, out int position))
            {
                position = Values.Count;
                Values.Add(value);
                index.Add(value, position);
            }
            return position;
        }

        internal void KeepFirst(int count)
        {
            for (int i = count; i < Values.Count; i++) index.Remove(Values[i]);
            Values.RemoveRange(count, Values.Count - count);
        }
    }

    internal static byte[] Compact(byte[] utf8Json)
    {
        var root = JsonNode.Parse(utf8Json)?.AsObject()
            ?? throw new InvalidOperationException("a lane payload is always a JSON object");
        var strings = new StringTable();
        foreach (string member in CompactedMembers)
        {
            if (root.TryGetPropertyValue(member, out JsonNode? node) && node is not null)
                root[member] = Encode(node, strings);
        }
        root["$strings"] = new JsonArray(strings.Values.Select(value => (JsonNode?)JsonValue.Create(value)).ToArray());
        root["tablesCompacted"] = true;

        using var stream = new MemoryStream(utf8Json.Length);
        using (var writer = new Utf8JsonWriter(stream))
            root.WriteTo(writer);
        return stream.ToArray();
    }

    // ---- Direct streaming Utf8JsonWriter helpers (zero JsonNode parse/clone on hot per-tree / per-cell tables) ----

    internal static void WriteEncodedSubtree<T>(Utf8JsonWriter writer, T value, StringTable strings, JsonSerializerOptions options)
    {
        var node = JsonSerializer.SerializeToNode(value, options);
        if (node is null)
        {
            writer.WriteNullValue();
            return;
        }
        var encoded = Encode(node, strings);
        if (encoded is null) writer.WriteNullValue();
        else encoded.WriteTo(writer);
    }

    internal static void WriteStringsArray(Utf8JsonWriter writer, StringTable strings)
    {
        writer.WriteStartArray();
        var values = strings.Values;
        for (int i = 0; i < values.Count; i++)
            writer.WriteStringValue(values[i]);
        writer.WriteEndArray();
    }

    private static int IntTextLen(long v)
    {
        if (v == 0) return 1;
        int len = v < 0 ? 1 : 0;
        ulong abs = v < 0 ? unchecked((ulong)(-v)) : (ulong)v;
        while (abs >= 10) { abs /= 10; len++; }
        return len + 1;
    }

    internal static void WriteLongColumn(Utf8JsonWriter writer, ReadOnlySpan<long> values)
    {
        int n = values.Length;
        if (n == 0) { writer.WriteStartArray(); writer.WriteEndArray(); return; }

        long plainLen = 0;
        bool allExact = true;
        for (int i = 0; i < n; i++)
        {
            long v = values[i];
            plainLen += IntTextLen(v) + 1;
            if (v < -MaxExactWholeNumber || v > MaxExactWholeNumber) allExact = false;
        }

        // Measure equal-value runs.
        long runLen = 6;
        int runCount = 0;
        for (int i = 0; i < n;)
        {
            long v = values[i];
            int j = i + 1;
            while (j < n && values[j] == v) j++;
            int count = j - i;
            runLen += IntTextLen(v) + IntTextLen(count) + 2;
            runCount++;
            i = j;
        }

        // Measure arithmetic step runs.
        long stepLen = long.MaxValue;
        if (allExact)
        {
            stepLen = 6;
            for (int start = 0; start < n;)
            {
                int end = start + 1;
                long step = 0;
                if (end < n)
                {
                    step = values[end] - values[start];
                    if (Math.Abs(step) > MaxExactWholeNumber)
                        step = 0;
                    else
                        while (end < n && values[end] - values[end - 1] == step) end++;
                }
                if (end == start + 1) step = 0;
                stepLen += IntTextLen(values[start]) + IntTextLen(step) + IntTextLen(end - start) + 3;
                start = end;
            }
        }

        if (stepLen < runLen && stepLen < plainLen)
        {
            writer.WriteStartObject();
            writer.WritePropertyName("a");
            writer.WriteStartArray();
            for (int start = 0; start < n;)
            {
                int end = start + 1;
                long step = 0;
                if (end < n)
                {
                    step = values[end] - values[start];
                    if (Math.Abs(step) > MaxExactWholeNumber)
                        step = 0;
                    else
                        while (end < n && values[end] - values[end - 1] == step) end++;
                }
                if (end == start + 1) step = 0;
                writer.WriteNumberValue(values[start]);
                writer.WriteNumberValue(step);
                writer.WriteNumberValue(end - start);
                start = end;
            }
            writer.WriteEndArray();
            writer.WriteEndObject();
            return;
        }

        if (runLen < plainLen)
        {
            writer.WriteStartObject();
            writer.WritePropertyName("r");
            writer.WriteStartArray();
            for (int i = 0; i < n;)
            {
                long v = values[i];
                int j = i + 1;
                while (j < n && values[j] == v) j++;
                writer.WriteNumberValue(v);
                writer.WriteNumberValue(j - i);
                i = j;
            }
            writer.WriteEndArray();
            writer.WriteEndObject();
            return;
        }

        writer.WriteStartArray();
        for (int i = 0; i < n; i++) writer.WriteNumberValue(values[i]);
        writer.WriteEndArray();
    }

    internal static void WriteIntColumn(Utf8JsonWriter writer, ReadOnlySpan<int> values)
    {
        var longs = new long[values.Length];
        for (int i = 0; i < values.Length; i++) longs[i] = values[i];
        WriteLongColumn(writer, longs);
    }

    // String-index column where -1 means absent (null). Uses step runs when zero nulls exist.
    internal static void WriteNullableIndexColumn(Utf8JsonWriter writer, ReadOnlySpan<int> indices)
    {
        bool anyNull = false;
        for (int i = 0; i < indices.Length; i++)
        {
            if (indices[i] < 0) { anyNull = true; break; }
        }
        if (!anyNull)
        {
            WriteIntColumn(writer, indices);
            return;
        }

        int n = indices.Length;
        long plainLen = 0;
        for (int i = 0; i < n; i++)
            plainLen += (indices[i] < 0 ? 4 : IntTextLen(indices[i])) + 1;

        long runLen = 6;
        for (int i = 0; i < n;)
        {
            int v = indices[i];
            int j = i + 1;
            while (j < n && indices[j] == v) j++;
            runLen += (v < 0 ? 4 : IntTextLen(v)) + IntTextLen(j - i) + 2;
            i = j;
        }

        if (runLen < plainLen)
        {
            writer.WriteStartObject();
            writer.WritePropertyName("r");
            writer.WriteStartArray();
            for (int i = 0; i < n;)
            {
                int v = indices[i];
                int j = i + 1;
                while (j < n && indices[j] == v) j++;
                if (v < 0) writer.WriteNullValue();
                else writer.WriteNumberValue(v);
                writer.WriteNumberValue(j - i);
                i = j;
            }
            writer.WriteEndArray();
            writer.WriteEndObject();
            return;
        }

        writer.WriteStartArray();
        for (int i = 0; i < n; i++)
        {
            if (indices[i] < 0) writer.WriteNullValue();
            else writer.WriteNumberValue(indices[i]);
        }
        writer.WriteEndArray();
    }

    internal static void WriteNullableIntColumn(Utf8JsonWriter writer, ReadOnlySpan<int?> values)
    {
        bool anyNull = false;
        for (int i = 0; i < values.Length; i++)
            if (!values[i].HasValue) { anyNull = true; break; }
        if (!anyNull)
        {
            var longs = new long[values.Length];
            for (int i = 0; i < values.Length; i++) longs[i] = values[i]!.Value;
            WriteLongColumn(writer, longs);
            return;
        }

        int n = values.Length;
        long plainLen = 0;
        for (int i = 0; i < n; i++)
            plainLen += (values[i] is int v ? IntTextLen(v) : 4) + 1;

        long runLen = 6;
        for (int i = 0; i < n;)
        {
            int? v = values[i];
            int j = i + 1;
            while (j < n && values[j] == v) j++;
            runLen += (v is int iv ? IntTextLen(iv) : 4) + IntTextLen(j - i) + 2;
            i = j;
        }

        if (runLen < plainLen)
        {
            writer.WriteStartObject();
            writer.WritePropertyName("r");
            writer.WriteStartArray();
            for (int i = 0; i < n;)
            {
                int? v = values[i];
                int j = i + 1;
                while (j < n && values[j] == v) j++;
                if (v is int iv) writer.WriteNumberValue(iv);
                else writer.WriteNullValue();
                writer.WriteNumberValue(j - i);
                i = j;
            }
            writer.WriteEndArray();
            writer.WriteEndObject();
            return;
        }

        writer.WriteStartArray();
        for (int i = 0; i < n; i++)
        {
            if (values[i] is int iv) writer.WriteNumberValue(iv);
            else writer.WriteNullValue();
        }
        writer.WriteEndArray();
    }

    internal static void WriteBoolColumn(Utf8JsonWriter writer, ReadOnlySpan<bool> values)
    {
        int n = values.Length;
        long plainLen = 0;
        for (int i = 0; i < n; i++) plainLen += (values[i] ? 4 : 5) + 1;

        long runLen = 6;
        for (int i = 0; i < n;)
        {
            bool v = values[i];
            int j = i + 1;
            while (j < n && values[j] == v) j++;
            runLen += (v ? 4 : 5) + IntTextLen(j - i) + 2;
            i = j;
        }

        if (runLen < plainLen)
        {
            writer.WriteStartObject();
            writer.WritePropertyName("r");
            writer.WriteStartArray();
            for (int i = 0; i < n;)
            {
                bool v = values[i];
                int j = i + 1;
                while (j < n && values[j] == v) j++;
                writer.WriteBooleanValue(v);
                writer.WriteNumberValue(j - i);
                i = j;
            }
            writer.WriteEndArray();
            writer.WriteEndObject();
            return;
        }

        writer.WriteStartArray();
        for (int i = 0; i < n; i++) writer.WriteBooleanValue(values[i]);
        writer.WriteEndArray();
    }

    // Optional bool (WhenWritingDefault): true is written as true, false is absent (null).
    internal static void WriteOptionalTrueColumn(Utf8JsonWriter writer, ReadOnlySpan<bool> values)
    {
        int n = values.Length;
        long plainLen = n * 5L; // "true," or "null," are both 5 bytes

        long runLen = 6;
        for (int i = 0; i < n;)
        {
            bool v = values[i];
            int j = i + 1;
            while (j < n && values[j] == v) j++;
            runLen += 4 + IntTextLen(j - i) + 2;
            i = j;
        }

        if (runLen < plainLen)
        {
            writer.WriteStartObject();
            writer.WritePropertyName("r");
            writer.WriteStartArray();
            for (int i = 0; i < n;)
            {
                bool v = values[i];
                int j = i + 1;
                while (j < n && values[j] == v) j++;
                if (v) writer.WriteBooleanValue(true);
                else writer.WriteNullValue();
                writer.WriteNumberValue(j - i);
                i = j;
            }
            writer.WriteEndArray();
            writer.WriteEndObject();
            return;
        }

        writer.WriteStartArray();
        for (int i = 0; i < n; i++)
        {
            if (values[i]) writer.WriteBooleanValue(true);
            else writer.WriteNullValue();
        }
        writer.WriteEndArray();
    }

    private static void WriteFloatValue(Utf8JsonWriter writer, float v)
    {
        if (float.IsFinite(v)) writer.WriteNumberValue(v);
        else if (float.IsNaN(v)) writer.WriteStringValue("NaN");
        else writer.WriteStringValue(float.IsPositiveInfinity(v) ? "Infinity" : "-Infinity");
    }

    private static void WriteDoubleValue(Utf8JsonWriter writer, double v)
    {
        if (double.IsFinite(v)) writer.WriteNumberValue(v);
        else if (double.IsNaN(v)) writer.WriteStringValue("NaN");
        else writer.WriteStringValue(double.IsPositiveInfinity(v) ? "Infinity" : "-Infinity");
    }

    private static bool FloatEqualExact(float a, float b) =>
        BitConverter.SingleToInt32Bits(a) == BitConverter.SingleToInt32Bits(b);

    private static bool DoubleEqualExact(double a, double b) =>
        BitConverter.DoubleToInt64Bits(a) == BitConverter.DoubleToInt64Bits(b);

    internal static void WriteFloatColumn(Utf8JsonWriter writer, ReadOnlySpan<float> values)
    {
        int n = values.Length;
        // Count runs first; only pay run-object overhead if there is meaningful repetition.
        int runs = 0;
        for (int i = 0; i < n;)
        {
            float v = values[i];
            int j = i + 1;
            while (j < n && FloatEqualExact(values[j], v)) j++;
            runs++;
            i = j;
        }
        // Heuristic exact-safe check: only emit {"r":[...]} when runs <= n * 2 / 3 (each run adds ~3 bytes for ",count").
        if (runs * 3 < n * 2)
        {
            writer.WriteStartObject();
            writer.WritePropertyName("r");
            writer.WriteStartArray();
            for (int i = 0; i < n;)
            {
                float v = values[i];
                int j = i + 1;
                while (j < n && FloatEqualExact(values[j], v)) j++;
                WriteFloatValue(writer, v);
                writer.WriteNumberValue(j - i);
                i = j;
            }
            writer.WriteEndArray();
            writer.WriteEndObject();
            return;
        }
        writer.WriteStartArray();
        for (int i = 0; i < n; i++) WriteFloatValue(writer, values[i]);
        writer.WriteEndArray();
    }

    internal static void WriteNullableFloatColumn(Utf8JsonWriter writer, ReadOnlySpan<float?> values)
    {
        int n = values.Length;
        int runs = 0;
        for (int i = 0; i < n;)
        {
            float? v = values[i];
            int j = i + 1;
            while (j < n && NullableFloatEqual(values[j], v)) j++;
            runs++;
            i = j;
        }
        if (runs * 3 < n * 2)
        {
            writer.WriteStartObject();
            writer.WritePropertyName("r");
            writer.WriteStartArray();
            for (int i = 0; i < n;)
            {
                float? v = values[i];
                int j = i + 1;
                while (j < n && NullableFloatEqual(values[j], v)) j++;
                if (v is float fv) WriteFloatValue(writer, fv);
                else writer.WriteNullValue();
                writer.WriteNumberValue(j - i);
                i = j;
            }
            writer.WriteEndArray();
            writer.WriteEndObject();
            return;
        }
        writer.WriteStartArray();
        for (int i = 0; i < n; i++)
        {
            if (values[i] is float fv) WriteFloatValue(writer, fv);
            else writer.WriteNullValue();
        }
        writer.WriteEndArray();
    }

    private static bool NullableFloatEqual(float? a, float? b) =>
        a.HasValue == b.HasValue && (!a.HasValue || FloatEqualExact(a.Value, b!.Value));

    internal static void WriteDoubleColumn(Utf8JsonWriter writer, ReadOnlySpan<double> values)
    {
        int n = values.Length;
        // If all values are exact whole numbers, route through WriteLongColumn to unlock step-run {"a":[...]} compression.
        bool allWhole = n > 0;
        for (int i = 0; i < n; i++)
        {
            double v = values[i];
            if (!double.IsFinite(v) || Math.Truncate(v) != v || Math.Abs(v) > MaxExactWholeNumber || (v == 0.0 && double.IsNegative(v)))
            {
                allWhole = false;
                break;
            }
        }
        if (allWhole)
        {
            var longs = new long[n];
            for (int i = 0; i < n; i++) longs[i] = (long)values[i];
            WriteLongColumn(writer, longs);
            return;
        }

        int runs = 0;
        for (int i = 0; i < n;)
        {
            double v = values[i];
            int j = i + 1;
            while (j < n && DoubleEqualExact(values[j], v)) j++;
            runs++;
            i = j;
        }
        if (runs * 3 < n * 2)
        {
            writer.WriteStartObject();
            writer.WritePropertyName("r");
            writer.WriteStartArray();
            for (int i = 0; i < n;)
            {
                double v = values[i];
                int j = i + 1;
                while (j < n && DoubleEqualExact(values[j], v)) j++;
                WriteDoubleValue(writer, v);
                writer.WriteNumberValue(j - i);
                i = j;
            }
            writer.WriteEndArray();
            writer.WriteEndObject();
            return;
        }
        writer.WriteStartArray();
        for (int i = 0; i < n; i++) WriteDoubleValue(writer, values[i]);
        writer.WriteEndArray();
    }

    internal static void WriteNullableDoubleColumn(Utf8JsonWriter writer, ReadOnlySpan<double?> values)
    {
        int n = values.Length;
        bool anyNull = false;
        for (int i = 0; i < n; i++) if (!values[i].HasValue) { anyNull = true; break; }
        if (!anyNull)
        {
            var doubles = new double[n];
            for (int i = 0; i < n; i++) doubles[i] = values[i]!.Value;
            WriteDoubleColumn(writer, doubles);
            return;
        }

        int runs = 0;
        for (int i = 0; i < n;)
        {
            double? v = values[i];
            int j = i + 1;
            while (j < n && NullableDoubleEqual(values[j], v)) j++;
            runs++;
            i = j;
        }
        if (runs * 3 < n * 2)
        {
            writer.WriteStartObject();
            writer.WritePropertyName("r");
            writer.WriteStartArray();
            for (int i = 0; i < n;)
            {
                double? v = values[i];
                int j = i + 1;
                while (j < n && NullableDoubleEqual(values[j], v)) j++;
                if (v is double dv) WriteDoubleValue(writer, dv);
                else writer.WriteNullValue();
                writer.WriteNumberValue(j - i);
                i = j;
            }
            writer.WriteEndArray();
            writer.WriteEndObject();
            return;
        }
        writer.WriteStartArray();
        for (int i = 0; i < n; i++)
        {
            if (values[i] is double dv) WriteDoubleValue(writer, dv);
            else writer.WriteNullValue();
        }
        writer.WriteEndArray();
    }

    private static bool NullableDoubleEqual(double? a, double? b) =>
        a.HasValue == b.HasValue && (!a.HasValue || DoubleEqualExact(a.Value, b!.Value));

    // Optional double (WhenWritingDefault): 0.0 is omitted (null in column).
    internal static void WriteOptionalNonZeroDoubleColumn(Utf8JsonWriter writer, ReadOnlySpan<double> values)
    {
        var nullable = new double?[values.Length];
        for (int i = 0; i < values.Length; i++)
            nullable[i] = values[i] == 0.0 ? null : values[i];
        WriteNullableDoubleColumn(writer, nullable);
    }

    // Sparse object column (e.g. death on living/dead trees): merges runs of null when shorter.
    internal static void WriteOptionalObjectColumn<T>(Utf8JsonWriter writer, ReadOnlySpan<T?> values, JsonSerializerOptions options)
        where T : class
    {
        int n = values.Length;
        int nullRuns = 0;
        int nonNullCount = 0;
        for (int i = 0; i < n;)
        {
            if (values[i] is null)
            {
                nullRuns++;
                while (i < n && values[i] is null) i++;
            }
            else
            {
                nonNullCount++;
                i++;
            }
        }
        int totalRuns = nullRuns + nonNullCount;
        // Run encoding saves bytes whenever long runs of null shrink the array (each run entry adds ",count").
        if (totalRuns * 3 < n * 2)
        {
            writer.WriteStartObject();
            writer.WritePropertyName("r");
            writer.WriteStartArray();
            for (int i = 0; i < n;)
            {
                if (values[i] is null)
                {
                    int j = i + 1;
                    while (j < n && values[j] is null) j++;
                    writer.WriteNullValue();
                    writer.WriteNumberValue(j - i);
                    i = j;
                }
                else
                {
                    JsonSerializer.Serialize(writer, values[i], options);
                    writer.WriteNumberValue(1);
                    i++;
                }
            }
            writer.WriteEndArray();
            writer.WriteEndObject();
            return;
        }
        writer.WriteStartArray();
        for (int i = 0; i < n; i++)
        {
            if (values[i] is null) writer.WriteNullValue();
            else JsonSerializer.Serialize(writer, values[i], options);
        }
        writer.WriteEndArray();
    }

    // Direct streaming numeric row table ({"$rows":1,"$n":N,"$len":...,"$data":[...]}) for groundCompact / cellsCompact.
    internal static void WriteNumericRowTable(Utf8JsonWriter writer, IReadOnlyList<double[]> rows)
    {
        int n = rows.Count;
        if (n < MinTableRows)
        {
            writer.WriteStartArray();
            for (int i = 0; i < n; i++)
            {
                writer.WriteStartArray();
                var row = rows[i];
                for (int c = 0; c < row.Length; c++) WriteDoubleValue(writer, row[c]);
                writer.WriteEndArray();
            }
            writer.WriteEndArray();
            return;
        }

        int width = 0;
        var lengths = new long[n];
        for (int i = 0; i < n; i++)
        {
            int len = rows[i].Length;
            lengths[i] = len;
            if (len > width) width = len;
        }

        writer.WriteStartObject();
        writer.WriteNumber("$rows", 1);
        writer.WriteNumber("$n", n);
        writer.WritePropertyName("$len");
        WriteLongColumn(writer, lengths);
        writer.WritePropertyName("$data");
        writer.WriteStartArray();
        var colBuf = new double?[n];
        for (int c = 0; c < width; c++)
        {
            for (int i = 0; i < n; i++)
            {
                var row = rows[i];
                colBuf[i] = c < row.Length ? row[c] : null;
            }
            WriteNullableDoubleColumn(writer, colBuf);
        }
        writer.WriteEndArray();
        writer.WriteEndObject();
    }

    // Returns a new, unparented node; the input tree is only read.
    private static JsonNode? Encode(JsonNode? node, StringTable strings)
    {
        switch (node)
        {
            case null:
                return null;
            case JsonArray array:
            {
                JsonObject? rowTable = TryNumericRowTable(array);
                if (rowTable is not null)
                    return rowTable;
                var items = array.Select(item => Encode(item, strings)).ToList();
                return (JsonNode?)TryTable(items, keys: null, strings) ?? new JsonArray(items.ToArray());
            }
            case JsonObject obj:
            {
                var keys = new List<string>(obj.Count);
                var values = new List<JsonNode?>(obj.Count);
                foreach (var (key, value) in obj)
                {
                    keys.Add(key);
                    values.Add(Encode(value, strings));
                }
                bool dictionaryOfRecords = values.All(value => value is JsonObject record && !record.ContainsKey("$t"));
                JsonObject? table = dictionaryOfRecords ? TryTable(values, keys, strings) : null;
                if (table is not null)
                    return table;
                var copy = new JsonObject();
                for (int i = 0; i < keys.Count; i++)
                    copy[keys[i]] = values[i];
                return copy;
            }
            default:
                return node.DeepClone();
        }
    }

    private static JsonObject? TryTable(List<JsonNode?> items, List<string>? keys, StringTable strings)
    {
        if (items.Count < MinTableRows)
            return null;
        foreach (JsonNode? item in items)
        {
            if (item is not JsonObject record)
                return null;
            foreach (var (_, value) in record)
                if (value is null)
                    return null;
        }

        // Union of property names in first-seen order; detach every value so it can move into its column.
        var columns = new List<string>();
        var columnIndex = new Dictionary<string, int>(StringComparer.Ordinal);
        var rows = new List<Dictionary<string, JsonNode>>(items.Count);
        foreach (JsonObject record in items.Cast<JsonObject>())
        {
            var row = new Dictionary<string, JsonNode>(StringComparer.Ordinal);
            foreach (var (name, value) in record.ToList())
            {
                if (!columnIndex.ContainsKey(name))
                {
                    columnIndex.Add(name, columns.Count);
                    columns.Add(name);
                }
                row[name] = value!;
            }
            record.Clear();
            rows.Add(row);
        }

        var data = new JsonArray();
        var stringColumns = new JsonArray();
        for (int c = 0; c < columns.Count; c++)
        {
            var cells = rows.Select(row => row.TryGetValue(columns[c], out JsonNode? value) ? value : null).ToList();
            bool isStringColumn = cells.Any(cell => cell is not null) && cells.All(cell => cell is null || IsString(cell));
            if (isStringColumn)
            {
                stringColumns.Add(c);
                cells = cells.Select(cell => cell is null ? null : (JsonNode)JsonValue.Create(strings.IndexOf(cell.GetValue<string>()))).ToList();
            }
            data.Add(EncodeColumn(cells));
        }

        var table = new JsonObject
        {
            ["$t"] = 1,
            ["$cols"] = new JsonArray(columns.Select(name => (JsonNode?)JsonValue.Create(name)).ToArray()),
            ["$n"] = items.Count,
            ["$s"] = stringColumns,
            ["$data"] = data,
        };
        if (keys is not null)
            table["$keys"] = EncodeColumn(keys.Select(key => (JsonNode?)JsonValue.Create(strings.IndexOf(key))).ToList());
        return table;
    }

    // An array of at least MinTableRows arrays whose every element is a JSON number becomes a numeric row table, but only
    // when that is shorter than the plain array. Anything else (objects, strings, nulls, nested arrays) is left to Encode.
    private static JsonObject? TryNumericRowTable(JsonArray array)
    {
        if (array.Count < MinTableRows)
            return null;
        int width = 0;
        foreach (JsonNode? item in array)
        {
            if (item is not JsonArray row)
                return null;
            foreach (JsonNode? cell in row)
                if (cell is not JsonValue value || value.GetValueKind() != JsonValueKind.Number)
                    return null;
            width = Math.Max(width, row.Count);
        }

        var lengths = array.Select(item => (JsonNode?)JsonValue.Create(((JsonArray)item!).Count)).ToList();
        var data = new JsonArray();
        for (int c = 0; c < width; c++)
        {
            int column = c;
            data.Add(EncodeColumn(array.Select(item =>
            {
                var row = (JsonArray)item!;
                return column < row.Count ? row[column]!.DeepClone() : null;
            }).ToList()));
        }
        var table = new JsonObject
        {
            ["$rows"] = 1,
            ["$n"] = array.Count,
            ["$len"] = EncodeColumn(lengths),
            ["$data"] = data,
        };
        return table.ToJsonString().Length < array.ToJsonString().Length ? table : null;
    }

    private static bool IsString(JsonNode node) => node is JsonValue value && value.GetValueKind() == JsonValueKind.String;

    // The shortest of the plain list, runs of equal primitive values and (whole numbers only) runs of whole-number steps.
    // Objects and arrays never join a run.
    private static JsonNode EncodeColumn(List<JsonNode?> cells)
    {
        JsonNode best = EncodeEqualRunsOrPlain(cells);
        JsonObject? steps = TryStepRuns(cells);
        if (steps is not null && steps.ToJsonString().Length < best.ToJsonString().Length)
            return steps;
        return best;
    }

    private static bool TryWholeNumber(JsonNode? cell, out long value)
    {
        value = 0;
        if (cell is not JsonValue json || json.GetValueKind() != JsonValueKind.Number)
            return false;
        string text = json.ToJsonString();
        // Only the plain integer spelling: "3.0" or "3e0" must come back with its own text, so it is never re-derived.
        for (int i = 0; i < text.Length; i++)
            if (!(char.IsAsciiDigit(text[i]) || (i == 0 && text[i] == '-' && text.Length > 1)))
                return false;
        if (text == "-0" || !long.TryParse(text, NumberStyles.AllowLeadingSign,
                CultureInfo.InvariantCulture, out value))
            return false;
        return value >= -MaxExactWholeNumber && value <= MaxExactWholeNumber;
    }

    // {"a":[start,step,count,...]}: greedy runs in which each value is the previous one plus the run's step. Every start
    // and every value is a whole number within +/- 2^53, so the page rebuilds each value exactly. null when any cell is not.
    private static JsonObject? TryStepRuns(List<JsonNode?> cells)
    {
        if (cells.Count == 0)
            return null;
        var values = new long[cells.Count];
        for (int i = 0; i < cells.Count; i++)
            if (!TryWholeNumber(cells[i], out values[i]))
                return null;

        var flat = new JsonArray();
        int start = 0;
        while (start < values.Length)
        {
            int end = start + 1;
            long step = 0;
            if (end < values.Length)
            {
                step = values[end] - values[start];
                if (Math.Abs(step) > MaxExactWholeNumber)
                    step = 0;
                else
                    while (end < values.Length && values[end] - values[end - 1] == step)
                        end++;
            }
            if (end == start + 1)
                step = 0;
            flat.Add(values[start]);
            flat.Add(step);
            flat.Add(end - start);
            start = end;
        }
        return new JsonObject { ["a"] = flat };
    }

    private static JsonNode EncodeEqualRunsOrPlain(List<JsonNode?> cells)
    {
        var texts = cells.Select(cell => cell?.ToJsonString() ?? "null").ToArray();
        long plainLength = texts.Sum(text => (long)text.Length + 1);

        var runs = new List<(int Start, int Count)>();
        for (int i = 0; i < cells.Count; i++)
        {
            bool primitive = cells[i] is null or JsonValue;
            if (primitive && runs.Count > 0)
            {
                var (start, count) = runs[^1];
                if ((cells[start] is null or JsonValue) && string.Equals(texts[start], texts[i], StringComparison.Ordinal))
                {
                    runs[^1] = (start, count + 1);
                    continue;
                }
            }
            runs.Add((i, 1));
        }
        long runLength = runs.Sum(run => (long)texts[run.Start].Length + run.Count.ToString(CultureInfo.InvariantCulture).Length + 2) + 6;

        if (runLength < plainLength)
        {
            var flat = new JsonArray();
            foreach (var (start, count) in runs)
            {
                flat.Add(cells[start]);
                flat.Add(count);
            }
            return new JsonObject { ["r"] = flat };
        }
        return new JsonArray(cells.ToArray());
    }
}
