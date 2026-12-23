using System.Globalization;
using System.Text;
using System.Text.Json;

namespace SitkaP1.Core.LandscapeFeatures.Authoring;

public enum LayoutLoadErrorCode
{
    None = 0,
    MissingInput = 1,
    MissingPlanner = 2,
    MalformedJson = 3,
    WrongFormat = 4,
    UnsupportedVersion = 5,
    MissingField = 6,
    UnknownField = 7,
    DuplicateField = 8,
    WrongType = 9,
    UnknownEnumValue = 10,
    NonFiniteNumber = 11,
    InvalidId = 12,
    DuplicateId = 13,
    DanglingReference = 14,

    /// <summary>The JSON is well formed but the layout breaks a placement rule (see <see cref="LandscapeLayoutLoadResult.RuleCode"/>).</summary>
    RuleViolation = 15,
}

/// <summary>Outcome of loading a layout: the layout, or a structured refusal. Loading never throws and never repairs.</summary>
public sealed record LandscapeLayoutLoadResult(
    bool Succeeded,
    LandscapeFeatureLayout? Layout,
    LayoutLoadErrorCode Code,
    string Message,
    PlacementReasonCode RuleCode,
    string? FeatureId);

/// <summary>
/// Version-tagged JSON for <see cref="LandscapeFeatureLayout"/>. Output uses the invariant culture, a fixed field
/// order, features in id order, '\n' line ends and shortest round-trip ("R") doubles, so
/// serialize → deserialize → serialize is byte-identical. Loading is strict: every field is required, unknown or
/// repeated fields are refused, enums must be spelled exactly, numbers must be finite, and the loaded layout must pass
/// the same rules as a placed one (through the planner given, which supplies the boundary and racks).
/// </summary>
public static class LandscapeLayoutSerializer
{
    public const string FormatName = "ccf-landscape-feature-layout";
    public const int CurrentVersion = 1;

    private static readonly string[] RootFields = { "format", "version", "nextIds", "streams", "paths", "footbridges", "fences", "entryGates" };
    private static readonly string[] CounterFields = { "stream", "path", "footbridge", "fence", "gate", "opening", "stile" };
    private static readonly string[] StreamFields = { "id", "corridorWidthM", "wetMarginWidthM", "centreline" };
    private static readonly string[] PathFields = { "id", "widthM", "isMachineRoute", "centreline" };
    private static readonly string[] BridgeFields = { "id", "streamId", "pathId", "centre", "bearingDeg", "spanM", "deckWidthM" };
    private static readonly string[] FenceFields = { "id", "kind", "status", "closed", "points", "gateOpenings", "stilePoints" };
    private static readonly string[] OpeningFields = { "id", "segment", "centreStationM", "widthM", "gateId" };
    private static readonly string[] StileFields = { "id", "segment", "centreStationM", "widthM" };
    private static readonly string[] GateFields = { "id", "position", "bearingDeg", "clearOpeningM", "state", "parentFenceId" };
    private static readonly string[] PointFields = { "x", "z" };

    // Writing ---------------------------------------------------------------------------------------------------

    public static string Serialize(LandscapeFeatureLayout layout)
    {
        ArgumentNullException.ThrowIfNull(layout);
        var sb = new StringBuilder();
        sb.Append("{\n");
        sb.Append("  \"format\": ").Append(Str(FormatName)).Append(",\n");
        sb.Append("  \"version\": ").Append(Int(CurrentVersion)).Append(",\n");
        LandscapeIdCounters n = layout.NextIds;
        sb.Append("  \"nextIds\": { \"stream\": ").Append(Int(n.Stream)).Append(", \"path\": ").Append(Int(n.Path))
          .Append(", \"footbridge\": ").Append(Int(n.Footbridge)).Append(", \"fence\": ").Append(Int(n.Fence))
          .Append(", \"gate\": ").Append(Int(n.Gate)).Append(", \"opening\": ").Append(Int(n.Opening))
          .Append(", \"stile\": ").Append(Int(n.Stile)).Append(" },\n");
        AppendList(sb, "streams", layout.Streams, s =>
            $"{{ \"id\": {Str(s.Id)}, \"corridorWidthM\": {Num(s.CorridorWidthM)}, \"wetMarginWidthM\": {Num(s.WetMarginWidthM)}, \"centreline\": {Points(s.Centreline)} }}", false);
        AppendList(sb, "paths", layout.Paths, p =>
            $"{{ \"id\": {Str(p.Id)}, \"widthM\": {Num(p.WidthM)}, \"isMachineRoute\": false, \"centreline\": {Points(p.Centreline)} }}", false);
        AppendList(sb, "footbridges", layout.Footbridges, b =>
            $"{{ \"id\": {Str(b.Id)}, \"streamId\": {Str(b.StreamId)}, \"pathId\": {Str(b.PathId)}, \"centre\": {Point(b.Centre)}, \"bearingDeg\": {Num(b.BearingDeg)}, \"spanM\": {Num(b.SpanM)}, \"deckWidthM\": {Num(b.DeckWidthM)} }}", false);
        AppendList(sb, "fences", layout.Fences, f =>
            $"{{ \"id\": {Str(f.Id)}, \"kind\": {Str(f.Kind.ToString())}, \"status\": {Str(f.Status.ToString())}, \"closed\": {Bool(f.IsClosed)}, \"points\": {Points(f.Points)}, "
            + $"\"gateOpenings\": [{string.Join(", ", f.GateOpenings.Select(o => $"{{ \"id\": {Str(o.Id)}, \"segment\": {Int(o.SegmentIndex)}, \"centreStationM\": {Num(o.CentreStationM)}, \"widthM\": {Num(o.WidthM)}, \"gateId\": {Str(o.GateId)} }}"))}], "
            + $"\"stilePoints\": [{string.Join(", ", f.StilePoints.Select(s => $"{{ \"id\": {Str(s.Id)}, \"segment\": {Int(s.SegmentIndex)}, \"centreStationM\": {Num(s.CentreStationM)}, \"widthM\": {Num(s.WidthM)} }}"))}] }}", false);
        AppendList(sb, "entryGates", layout.EntryGates, g =>
            $"{{ \"id\": {Str(g.Id)}, \"position\": {Point(g.Position)}, \"bearingDeg\": {Num(g.BearingDeg)}, \"clearOpeningM\": {Num(g.ClearOpeningM)}, \"state\": {Str(g.State.ToString())}, \"parentFenceId\": {Str(g.ParentFenceId)} }}", true);
        sb.Append("}\n");
        return sb.ToString();
    }

    private static void AppendList<T>(StringBuilder sb, string name, IReadOnlyList<T> items, Func<T, string> write, bool last)
    {
        sb.Append("  ").Append(Str(name)).Append(": [");
        if (items.Count > 0)
        {
            sb.Append('\n');
            for (int i = 0; i < items.Count; i++)
            {
                sb.Append("    ").Append(write(items[i])).Append(i + 1 < items.Count ? ",\n" : "\n");
            }
            sb.Append("  ");
        }
        sb.Append(']').Append(last ? "\n" : ",\n");
    }

    private static string Num(double value) => value.ToString("R", CultureInfo.InvariantCulture);

    private static string Int(int value) => value.ToString(CultureInfo.InvariantCulture);

    private static string Bool(bool value) => value ? "true" : "false";

    private static string Point(LandPoint p) => $"{{ \"x\": {Num(p.X)}, \"z\": {Num(p.Z)} }}";

    private static string Points(IReadOnlyList<LandPoint> points) => "[" + string.Join(", ", points.Select(Point)) + "]";

    private static string Str(string? value)
    {
        if (value is null)
        {
            return "null";
        }
        var sb = new StringBuilder("\"");
        foreach (char c in value)
        {
            if (c == '"' || c == '\\')
            {
                sb.Append('\\').Append(c);
            }
            else if (c < ' ')
            {
                sb.Append("\\u").Append(((int)c).ToString("x4", CultureInfo.InvariantCulture));
            }
            else
            {
                sb.Append(c);
            }
        }
        return sb.Append('"').ToString();
    }

    // Reading ---------------------------------------------------------------------------------------------------

    public static LandscapeLayoutLoadResult Deserialize(string? json, LandscapeFeaturePlanner? planner)
    {
        if (json is null)
        {
            return Fail(LayoutLoadErrorCode.MissingInput, "There is no layout text to load.");
        }
        if (planner is null)
        {
            return Fail(LayoutLoadErrorCode.MissingPlanner, "A planner (woodland boundary and racks) is needed to check the loaded layout.");
        }
        JsonDocument document;
        try
        {
            document = JsonDocument.Parse(json, new JsonDocumentOptions { MaxDepth = 16 });
        }
        catch (JsonException ex)
        {
            return Fail(LayoutLoadErrorCode.MalformedJson, "The layout file is not valid JSON: " + ex.Message);
        }
        catch (ArgumentException)
        {
            // A raw lone surrogate in the text cannot even be turned into UTF-8 for the parser.
            return Fail(LayoutLoadErrorCode.MalformedJson, "The layout file is not valid JSON: it contains text that is not valid Unicode.");
        }
        using (document)
        {
            var reader = new Reader();
            LandscapeFeatureLayout? layout = reader.ReadLayout(document.RootElement);
            if (layout is null)
            {
                Reader.Failure f = reader.Problem!;
                return new LandscapeLayoutLoadResult(false, null, f.Code, f.Message, f.RuleCode, f.FeatureId);
            }
            LayoutIssue? issue = planner.CheckLayout(layout);
            if (issue is not null)
            {
                LayoutLoadErrorCode code = issue.Code switch
                {
                    PlacementReasonCode.InvalidId => LayoutLoadErrorCode.InvalidId,
                    PlacementReasonCode.DuplicateId => LayoutLoadErrorCode.DuplicateId,
                    PlacementReasonCode.DanglingReference => LayoutLoadErrorCode.DanglingReference,
                    _ => LayoutLoadErrorCode.RuleViolation,
                };
                return new LandscapeLayoutLoadResult(false, null, code, issue.Message, issue.Code, issue.FeatureId);
            }
            return new LandscapeLayoutLoadResult(true, layout, LayoutLoadErrorCode.None, "Layout loaded.", PlacementReasonCode.None, null);
        }
    }

    private static LandscapeLayoutLoadResult Fail(LayoutLoadErrorCode code, string message) =>
        new(false, null, code, message, PlacementReasonCode.None, null);

    /// <summary>Strict field-by-field reader. The first problem found is kept and every later read fails.</summary>
    private sealed class Reader
    {
        public sealed record Failure(LayoutLoadErrorCode Code, string Message, PlacementReasonCode RuleCode, string? FeatureId);

        public Failure? Problem { get; private set; }

        private bool Fail(LayoutLoadErrorCode code, string message, PlacementReasonCode rule = PlacementReasonCode.None, string? featureId = null)
        {
            Problem ??= new Failure(code, message, rule, featureId);
            return false;
        }

        public LandscapeFeatureLayout? ReadLayout(JsonElement root)
        {
            if (root.ValueKind != JsonValueKind.Object)
            {
                Fail(LayoutLoadErrorCode.WrongType, "The layout must be a JSON object.");
                return null;
            }
            foreach (JsonProperty p in root.EnumerateObject())
            {
                if (!Text(p, "The layout", out _))
                {
                    return null;
                }
            }
            if (!root.TryGetProperty("format", out JsonElement format))
            {
                Fail(LayoutLoadErrorCode.MissingField, "The layout has no \"format\" field.");
                return null;
            }
            if (format.ValueKind == JsonValueKind.String && !Text(format, "format", out _))
            {
                return null;
            }
            if (format.ValueKind != JsonValueKind.String || format.GetString() != FormatName)
            {
                Fail(LayoutLoadErrorCode.WrongFormat, $"This is not a landscape feature layout (format must be \"{FormatName}\").");
                return null;
            }
            if (!root.TryGetProperty("version", out JsonElement version))
            {
                Fail(LayoutLoadErrorCode.MissingField, "The layout has no \"version\" field.");
                return null;
            }
            if (version.ValueKind != JsonValueKind.Number || !version.TryGetInt32(out int v) || v != CurrentVersion)
            {
                Fail(LayoutLoadErrorCode.UnsupportedVersion, $"Only layout version {CurrentVersion} can be loaded.");
                return null;
            }
            if (!Fields(root, "the layout", RootFields, out Dictionary<string, JsonElement> top)
                || !Fields(top["nextIds"], "nextIds", CounterFields, out Dictionary<string, JsonElement> ids))
            {
                return null;
            }
            var counters = new int[CounterFields.Length];
            for (int i = 0; i < CounterFields.Length; i++)
            {
                if (!Int(ids[CounterFields[i]], "nextIds." + CounterFields[i], out counters[i]))
                {
                    return null;
                }
            }
            List<StreamFeature>? streams = List(top["streams"], "streams", ReadStream);
            List<WalkingPathFeature>? paths = streams is null ? null : List(top["paths"], "paths", ReadPath);
            List<FootbridgeFeature>? bridges = paths is null ? null : List(top["footbridges"], "footbridges", ReadBridge);
            List<FenceFeature>? fences = bridges is null ? null : List(top["fences"], "fences", ReadFence);
            List<EntryGateFeature>? gates = fences is null ? null : List(top["entryGates"], "entryGates", ReadGate);
            if (gates is null)
            {
                return null;
            }
            return new LandscapeFeatureLayout(streams!, paths!, bridges!, fences!, gates,
                new LandscapeIdCounters(counters[0], counters[1], counters[2], counters[3], counters[4], counters[5], counters[6]));
        }

        private StreamFeature? ReadStream(JsonElement e, string where)
        {
            if (!Fields(e, where, StreamFields, out var f) || !Id(f["id"], where, AuthoringIds.Stream, out string id)
                || !Num(f["corridorWidthM"], where + ".corridorWidthM", out double width)
                || !Num(f["wetMarginWidthM"], where + ".wetMarginWidthM", out double wet)
                || !PointList(f["centreline"], where + ".centreline", out List<LandPoint> line))
            {
                return null;
            }
            return new StreamFeature(id, line, width, wet);
        }

        private WalkingPathFeature? ReadPath(JsonElement e, string where)
        {
            if (!Fields(e, where, PathFields, out var f) || !Id(f["id"], where, AuthoringIds.Path, out string id)
                || !Num(f["widthM"], where + ".widthM", out double width)
                || !Bool(f["isMachineRoute"], where + ".isMachineRoute", out bool machine)
                || !PointList(f["centreline"], where + ".centreline", out List<LandPoint> line))
            {
                return null;
            }
            if (machine)
            {
                Fail(LayoutLoadErrorCode.RuleViolation, $"Walking path {id} is marked as a machine route; walking paths never are.", PlacementReasonCode.PathCannotBeMachineRoute, id);
                return null;
            }
            return new WalkingPathFeature(id, line, width);
        }

        private FootbridgeFeature? ReadBridge(JsonElement e, string where)
        {
            if (!Fields(e, where, BridgeFields, out var f) || !Id(f["id"], where, AuthoringIds.Footbridge, out string id)
                || !OptionalId(f["streamId"], where + ".streamId", AuthoringIds.Stream, false, out string? streamId)
                || !OptionalId(f["pathId"], where + ".pathId", AuthoringIds.Path, true, out string? pathId)
                || !Point(f["centre"], where + ".centre", out LandPoint centre)
                || !Num(f["bearingDeg"], where + ".bearingDeg", out double bearing)
                || !Num(f["spanM"], where + ".spanM", out double span)
                || !Num(f["deckWidthM"], where + ".deckWidthM", out double deck))
            {
                return null;
            }
            return new FootbridgeFeature(id, streamId!, pathId, centre, bearing, span, deck);
        }

        private FenceFeature? ReadFence(JsonElement e, string where)
        {
            if (!Fields(e, where, FenceFields, out var f) || !Id(f["id"], where, AuthoringIds.Fence, out string id)
                || !Enum(f["kind"], where + ".kind", out LandscapeFenceKind kind)
                || !Enum(f["status"], where + ".status", out LandscapeFenceStatus status)
                || !Bool(f["closed"], where + ".closed", out bool closed)
                || !PointList(f["points"], where + ".points", out List<LandPoint> points))
            {
                return null;
            }
            List<FenceGateOpening>? openings = List(f["gateOpenings"], where + ".gateOpenings", ReadOpening);
            List<PathStile>? stiles = openings is null ? null : List(f["stilePoints"], where + ".stilePoints", ReadStile);
            return stiles is null ? null : new FenceFeature(id, points, closed, kind, status, openings!, stiles);
        }

        private FenceGateOpening? ReadOpening(JsonElement e, string where)
        {
            if (!Fields(e, where, OpeningFields, out var f) || !Id(f["id"], where, AuthoringIds.Opening, out string id)
                || !Int(f["segment"], where + ".segment", out int segment)
                || !Num(f["centreStationM"], where + ".centreStationM", out double station)
                || !Num(f["widthM"], where + ".widthM", out double width)
                || !OptionalId(f["gateId"], where + ".gateId", AuthoringIds.Gate, true, out string? gateId))
            {
                return null;
            }
            return new FenceGateOpening(id, segment, station, width, gateId);
        }

        private PathStile? ReadStile(JsonElement e, string where)
        {
            if (!Fields(e, where, StileFields, out var f) || !Id(f["id"], where, AuthoringIds.Stile, out string id)
                || !Int(f["segment"], where + ".segment", out int segment)
                || !Num(f["centreStationM"], where + ".centreStationM", out double station)
                || !Num(f["widthM"], where + ".widthM", out double width))
            {
                return null;
            }
            return new PathStile(id, segment, station, width);
        }

        private EntryGateFeature? ReadGate(JsonElement e, string where)
        {
            if (!Fields(e, where, GateFields, out var f) || !Id(f["id"], where, AuthoringIds.Gate, out string id)
                || !Point(f["position"], where + ".position", out LandPoint position)
                || !Num(f["bearingDeg"], where + ".bearingDeg", out double bearing)
                || !Num(f["clearOpeningM"], where + ".clearOpeningM", out double opening)
                || !Enum(f["state"], where + ".state", out EntryGateState state)
                || !OptionalId(f["parentFenceId"], where + ".parentFenceId", AuthoringIds.Fence, true, out string? parent))
            {
                return null;
            }
            return new EntryGateFeature(id, position, bearing, opening, state, parent);
        }

        // Primitive readers ---------------------------------------------------------------------------------------

        private bool Fields(JsonElement e, string where, string[] expected, out Dictionary<string, JsonElement> fields)
        {
            fields = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
            if (e.ValueKind != JsonValueKind.Object)
            {
                return Fail(LayoutLoadErrorCode.WrongType, $"{where} must be a JSON object.");
            }
            foreach (JsonProperty p in e.EnumerateObject())
            {
                if (!Text(p, where, out _))
                {
                    return false;
                }
                if (!expected.Contains(p.Name, StringComparer.Ordinal))
                {
                    return Fail(LayoutLoadErrorCode.UnknownField, $"{where} has an unknown field \"{p.Name}\".");
                }
                if (!fields.TryAdd(p.Name, p.Value))
                {
                    return Fail(LayoutLoadErrorCode.DuplicateField, $"{where} has the field \"{p.Name}\" more than once.");
                }
            }
            foreach (string name in expected)
            {
                if (!fields.ContainsKey(name))
                {
                    return Fail(LayoutLoadErrorCode.MissingField, $"{where} is missing the field \"{name}\".");
                }
            }
            return true;
        }

        private List<T>? List<T>(JsonElement e, string where, Func<JsonElement, string, T?> read) where T : class
        {
            if (e.ValueKind != JsonValueKind.Array)
            {
                Fail(LayoutLoadErrorCode.WrongType, $"{where} must be a JSON array.");
                return null;
            }
            var items = new List<T>();
            int index = 0;
            foreach (JsonElement item in e.EnumerateArray())
            {
                T? value = read(item, $"{where}[{index.ToString(CultureInfo.InvariantCulture)}]");
                if (value is null)
                {
                    return null;
                }
                items.Add(value);
                index++;
            }
            return items;
        }

        private bool Num(JsonElement e, string where, out double value)
        {
            value = 0.0;
            if (e.ValueKind != JsonValueKind.Number)
            {
                return Fail(LayoutLoadErrorCode.WrongType, $"{where} must be a number.");
            }
            if (!e.TryGetDouble(out value) || !double.IsFinite(value))
            {
                return Fail(LayoutLoadErrorCode.NonFiniteNumber, $"{where} is not a finite number.");
            }
            return true;
        }

        private bool Int(JsonElement e, string where, out int value)
        {
            value = 0;
            if (e.ValueKind != JsonValueKind.Number || !e.TryGetInt32(out value))
            {
                return Fail(LayoutLoadErrorCode.WrongType, $"{where} must be a whole number.");
            }
            return true;
        }

        private bool Bool(JsonElement e, string where, out bool value)
        {
            value = false;
            if (e.ValueKind is not (JsonValueKind.True or JsonValueKind.False))
            {
                return Fail(LayoutLoadErrorCode.WrongType, $"{where} must be true or false.");
            }
            value = e.GetBoolean();
            return true;
        }

        /// <summary>
        /// Reads a JSON text value. Escaped text such as "\ud800" is valid JSON syntax but decodes to a lone surrogate,
        /// which is not valid Unicode; .NET refuses to turn it into a string, and that is reported as malformed JSON.
        /// </summary>
        private bool Text(JsonElement e, string where, out string text)
        {
            text = string.Empty;
            try
            {
                text = e.GetString() ?? string.Empty;
                return true;
            }
            catch (InvalidOperationException)
            {
                return Fail(LayoutLoadErrorCode.MalformedJson, $"{where} contains text that is not valid Unicode (a lone surrogate).");
            }
        }

        /// <summary>Reads a field name, refusing one that is not valid Unicode (see the text-value overload).</summary>
        private bool Text(JsonProperty p, string where, out string name)
        {
            name = string.Empty;
            try
            {
                name = p.Name;
                return true;
            }
            catch (InvalidOperationException)
            {
                return Fail(LayoutLoadErrorCode.MalformedJson, $"{where} has a field name that is not valid Unicode (a lone surrogate).");
            }
        }

        private bool Enum<T>(JsonElement e, string where, out T value) where T : struct, System.Enum
        {
            value = default;
            if (e.ValueKind != JsonValueKind.String)
            {
                return Fail(LayoutLoadErrorCode.WrongType, $"{where} must be a text value.");
            }
            if (!Text(e, where, out string text))
            {
                return false;
            }
            foreach (T candidate in System.Enum.GetValues<T>())
            {
                if (candidate.ToString() == text)
                {
                    value = candidate;
                    return true;
                }
            }
            return Fail(LayoutLoadErrorCode.UnknownEnumValue, $"{where} has the unknown value \"{text}\".");
        }

        private bool Id(JsonElement e, string where, string prefix, out string id)
        {
            id = string.Empty;
            if (e.ValueKind != JsonValueKind.String)
            {
                return Fail(LayoutLoadErrorCode.WrongType, $"{where}.id must be a text value.");
            }
            if (!Text(e, where, out id))
            {
                return false;
            }
            return AuthoringIds.IsValid(id, prefix, out _)
                || Fail(LayoutLoadErrorCode.InvalidId, $"{where}.id \"{id}\" is not a valid {prefix}-### id.", PlacementReasonCode.InvalidId, id);
        }

        private bool OptionalId(JsonElement e, string where, string prefix, bool allowNull, out string? id)
        {
            id = null;
            if (e.ValueKind == JsonValueKind.Null && allowNull)
            {
                return true;
            }
            if (e.ValueKind != JsonValueKind.String)
            {
                return Fail(LayoutLoadErrorCode.WrongType, $"{where} must be {(allowNull ? "null or " : string.Empty)}a {prefix}-### id.");
            }
            if (!Text(e, where, out id))
            {
                return false;
            }
            return AuthoringIds.IsValid(id, prefix, out _)
                || Fail(LayoutLoadErrorCode.InvalidId, $"{where} \"{id}\" is not a valid {prefix}-### id.", PlacementReasonCode.InvalidId, id);
        }

        private bool Point(JsonElement e, string where, out LandPoint point)
        {
            point = default;
            if (!Fields(e, where, PointFields, out var f) || !Num(f["x"], where + ".x", out double x) || !Num(f["z"], where + ".z", out double z))
            {
                return false;
            }
            point = new LandPoint(x, z);
            return true;
        }

        private bool PointList(JsonElement e, string where, out List<LandPoint> points)
        {
            points = new List<LandPoint>();
            if (e.ValueKind != JsonValueKind.Array)
            {
                return Fail(LayoutLoadErrorCode.WrongType, $"{where} must be a JSON array of points.");
            }
            int index = 0;
            foreach (JsonElement item in e.EnumerateArray())
            {
                if (!Point(item, $"{where}[{index.ToString(CultureInfo.InvariantCulture)}]", out LandPoint p))
                {
                    return false;
                }
                points.Add(p);
                index++;
            }
            return true;
        }
    }
}
