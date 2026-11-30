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
/// <item>Each column is either the plain list of its values or, when shorter, <c>{"r":[value,count,value,count,...]}</c>
/// runs of equal primitive values. A <c>null</c> entry means that item does not have that property.</item>
/// <item>Every string in a string column, and every dictionary key, is an index into the payload's <c>$strings</c> list.</item>
/// </list>
/// Numbers are copied as their exact JSON text and nothing is rounded or dropped, so <c>multi/api.js</c> restores the
/// identical view, scenes, Stage 4 and ecology objects by reshaping alone; it performs no forestry or geometry calculation.
/// An array or dictionary that holds an explicit <c>null</c> is left as it is, because a null entry already means "absent".
/// </summary>
internal static class MultiLaneTableCompaction
{
    internal const int MinTableRows = 8;

    // Only the bulky per-tree and per-cell members are reshaped; the fence, recipe and flags stay byte-identical.
    private static readonly string[] CompactedMembers = { "view", "scenes", "stage4", "ecology" };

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

    private sealed class StringTable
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
            table["$keys"] = new JsonArray(keys.Select(key => (JsonNode?)JsonValue.Create(strings.IndexOf(key))).ToArray());
        return table;
    }

    private static bool IsString(JsonNode node) => node is JsonValue value && value.GetValueKind() == JsonValueKind.String;

    // The plain list, or runs of equal primitive values when that is shorter. Objects and arrays never join a run.
    private static JsonNode EncodeColumn(List<JsonNode?> cells)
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
        long runLength = runs.Sum(run => (long)texts[run.Start].Length + run.Count.ToString(System.Globalization.CultureInfo.InvariantCulture).Length + 2) + 6;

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
