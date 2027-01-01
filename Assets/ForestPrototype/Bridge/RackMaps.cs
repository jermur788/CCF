using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;

internal interface IRackMapSummaryProvider
{
    IReadOnlyList<RackMapSummary> Summaries { get; }
    int Count { get; }
    int RackCount { get; }
    RackMapSummary Get(int rack);
    void Confirm(string id, string mark);
}

internal readonly struct RackCrown
{
    public readonly string Id, Species, Mark, VisualForm;
    public readonly bool MapOnly;
    public readonly Vector2 Point;
    // Crown radius and height in metres, and stem diameter at breast height in cm (0 when a summary omits it).
    public readonly float Radius, Dbh, Height, CrownBase;
    // The engine's own words for the stem, or null when a summary omits them: defect note, timber class, crown class.
    public readonly string Defect, Quality, Vigour;
    public RackCrown(string id, string species, string mark, Vector2 point, float radius, float dbh = 0, float height = 0,
        string defect = null, string quality = null, string vigour = null, bool mapOnly = false, string visualForm = null, float crownBase = 0) =>
        (Id, Species, Mark, Point, Radius, Dbh, Height, Defect, Quality, Vigour, MapOnly, VisualForm, CrownBase) =
        (id, species, mark, point, radius, dbh, height, defect, quality, vigour, mapOnly, visualForm, crownBase);

    public RackCrown WithCrownBase(float metres) => new(Id, Species, Mark, Point, Radius, Dbh, Height,
        Defect, Quality, Vigour, MapOnly, VisualForm, metres);

    public RackCrown WithMark(string mark) => new(Id, Species, mark, Point, Radius, Dbh, Height, Defect, Quality, Vigour, MapOnly, VisualForm, CrownBase);
}

internal sealed class RackMapSummary
{
    public readonly int Rack;
    public readonly Rect Bounds;
    // A rack outline can be known even when the walk ends partway through its trees.
    public readonly bool Partial, WalkLimited;
    readonly Vector2[] polygon;
    // Shared by successive mark edits, replaced with the snapshot.
    internal IReadOnlyList<Vector2> Outline { get; private set; }
    public readonly IReadOnlyList<RackCrown> Crowns;
    public readonly RackCounts Counts;
    public readonly IReadOnlyList<RackCrown> Draft;

    // RackMaps has already filtered out snags. Seedlings and planting orders
    // are separate lists. Painting a crown never changes its species.
    string speciesMix;
    public string SpeciesMix => Crowns.Count == 0 || Partial ? null : speciesMix ??= Mix();

    string Mix()
    {
        static string Short(string id) => id switch {
            "sitka-spruce" => "Sitka", "sessile-oak" => "Oak", "beech" => "Beech",
            "scots-pine" => "Scots pine", "downy-birch" => "Birch", "common-alder" => "Alder",
            _ => "other"
        };
        var groups = Crowns.GroupBy(t => Short(t.Species)).Where(g => g.Key != "other")
            .Select(g => (name: g.Key, stems: g.Count())).OrderByDescending(g => g.stems)
            .ThenBy(g => g.name, StringComparer.Ordinal).Take(3).ToList();
        int other = Crowns.Count - groups.Sum(g => g.stems);
        if (other > 0) groups.Add(("other", other));

        // Largest remainders give exactly 100%, with ties in display order.
        var shares = groups.Select(g => g.stems * 100 / Crowns.Count).ToArray();
        foreach (int i in Enumerable.Range(0, groups.Count)
            .OrderByDescending(i => groups[i].stems * 100 % Crowns.Count).Take(100 - shares.Sum()))
            shares[i]++;
        return string.Join(" · ", groups.Select((g, i) => $"{shares[i]}% {g.name}"));
    }

    // Face away from the half containing most existing marks. This is only
    // an arrival bearing. It never limits where a player may walk or paint.
    public int ForwardSign => Draft.Count(t => t.Point.y > Bounds.center.y) > Draft.Count / 2 ? -1 : 1;

    public RackMapSummary(int rack, Rect bounds, IEnumerable<RackCrown> trees, Vector2[] polygon = null, bool partial = false)
    {
        Rack = rack;
        Bounds = bounds;
        this.polygon = polygon;
        Outline = polygon ?? new[] { bounds.min, new Vector2(bounds.xMax, bounds.yMin),
            bounds.max, new Vector2(bounds.xMin, bounds.yMax) };
        Crowns = Array.AsReadOnly(trees.ToArray());
        Partial = partial;
        WalkLimited = partial || Crowns.Any(t => t.MapOnly);
        Draft = Array.AsReadOnly(Crowns.Where(t => t.Mark is "CropTree" or "HabitatTree" or "PendingFell").ToArray());
        Counts = new RackCounts(Crowns.Count(t => t.Mark == "CropTree"),
            Crowns.Count(t => t.Mark == "HabitatTree"), Crowns.Count(t => t.Mark == "PendingFell"));
    }
    public RackMapSummary WithMark(string id, string mark) => new(Rack, Bounds,
        Crowns.Select(t => t.Id == id ? t.WithMark(mark) : t), polygon, Partial) { Outline = Outline, speciesMix = speciesMix };

    public RackMapSummary WithPruning(IReadOnlyDictionary<string, float> heights) => new(Rack, Bounds,
        Crowns.Select(t => heights.TryGetValue(t.Id, out float metres) ? t.WithCrownBase(metres) : t), polygon, Partial);

    // Keep the walker's previous rack within a small distance of a shared edge.
    // Ground cells and plant sites use the actual edge, without the walking margin.
    public bool Contains(Vector2 point, float margin = 0)
    {
        if (polygon == null)
            return margin == 0 ? Bounds.Contains(point) :
                point.x >= Bounds.xMin - margin && point.x <= Bounds.xMax + margin &&
                point.y >= Bounds.yMin - margin && point.y <= Bounds.yMax + margin;

        bool inside = false;
        Vector2 a = polygon[^1];
        foreach (var b in polygon)
        {
            if (margin > 0)
            {
                var edge = b - a;
                float t = edge.sqrMagnitude == 0 ? 0 : Mathf.Clamp01(Vector2.Dot(point - a, edge) / edge.sqrMagnitude);
                if ((point - (a + edge * t)).sqrMagnitude <= margin * margin) return true;
            }
            // An odd number of crossings to the right puts the point inside.
            if ((a.y > point.y) != (b.y > point.y) &&
                point.x < a.x + (point.y - a.y) * (b.x - a.x) / (b.y - a.y)) inside = !inside;
            a = b;
        }
        return inside;
    }

}

internal sealed class RackMaps : IRackMapSummaryProvider
{
    readonly Dictionary<int, RackMapSummary> maps = new();
    readonly Dictionary<int, RackMapSummary> partial = new();
    readonly int occupied;
    public int RackCount { get; }
    public IReadOnlyList<RackMapSummary> Summaries { get; private set; }

    void Publish() => Summaries = Array.AsReadOnly(maps.Keys.OrderBy(i => i).Select(Get).ToArray());

    public int Count => maps.Count;
    public RackMapSummary Get(int rack) => maps[rack];
    public void Confirm(string id, string mark)
    {
        maps[occupied] = maps[occupied].WithMark(id, mark);
        Publish();
    }

    internal static Rect Bounds(JToken data) => Rect.MinMaxRect(RackStand.Number(data, "minXM"),
        RackStand.Number(data, "minZM"), RackStand.Number(data, "maxXM"), RackStand.Number(data, "maxZM"));

    static RackCrown Crown(JToken tree) => Crown(tree, false, RackSession.Mark(tree));

    // Compact map rows omit false flags. Keep the full walk's strict validation.
    static string SummaryMark(JToken tree) =>
        (bool?)tree["approvedFell"] == true ? "ApprovedFell" :
        (bool?)tree["pendingFell"] == true ? "PendingFell" :
        (bool?)tree["habitatTree"] == true ? "HabitatTree" :
        (bool?)tree["cropTree"] == true ? "CropTree" : "";

    static RackCrown Crown(JToken tree, bool mapOnly, string mark) => new(RackStand.Text(tree, "treeId"), RackStand.Text(tree, "speciesId"),
        mark, new Vector2(RackStand.Number(tree, "xM"), RackStand.Number(tree, "zM")),
        // Optional neighbouring summaries may omit dimensions and form.
        Dimension(tree, "crownRadiusM"),
        Dimension(tree, "dbhCm"),
        Dimension(tree, "heightM"),
        Words(tree, "defectNote"), Words(tree, "timberQualityClass"), Words(tree, "crownVigor"), mapOnly,
        (string)tree["sitkaVisualForm"], Dimension(tree, "crownBaseM"));

    static float Dimension(JToken tree, string key) =>
        tree[key] == null || tree[key].Type == JTokenType.Null ? 0 : RackStand.Number(tree, key);

    static string Words(JToken tree, string key) => tree["form"] is JObject form && form[key]?.Type == JTokenType.String ? (string)form[key] : null;

    static Vector2[] Polygon(JToken rack, Rect bounds)
    {
        if (rack["polygon"] is not JArray { Count: >= 3 } points) return null;
        var shape = points.Select(p => new Vector2(RackStand.Number(p, "xM"), RackStand.Number(p, "zM"))).ToArray();
        if (shape.Length == 4 && shape.All(p => (p.x == bounds.xMin || p.x == bounds.xMax) &&
            (p.y == bounds.yMin || p.y == bounds.yMax))) return null;
        return shape;
    }

    // Only the original snapshot's trees have trunks in this walk. An extra
    // reading gives us the true rack footprint, not additional pin targets.
    public void CompleteWalk(JArray trees, JObject[] readings, IReadOnlyDictionary<string, float> prunedHeights)
    {
        foreach (var pair in partial) maps.TryAdd(pair.Key, pair.Value);
        foreach (var other in readings)
        {
            if (other == null) continue;
            var rack = other["rack"];
            int index = (int)rack["index"];
            var bounds = Bounds(rack["bounds"]);
            var crowns = maps.TryGetValue(index, out var map) ? map.Crowns :
                trees.Where(t => (int)t["rackIndex"] == index && RackStand.Flag(t, "isLiving")).Select(Crown);
            maps[index] = new RackMapSummary(index, bounds, crowns, Polygon(rack, bounds), map == null || map.Partial);
        }
        // The Stand Map reads crown base from the same completed lifts already
        // fetched for the walk. No separate request or change to the snapshot.
        if (prunedHeights?.Count > 0)
            foreach (int index in maps.Keys.ToArray())
                maps[index] = maps[index].WithPruning(prunedHeights);
        Publish();
    }

    internal static bool ValidFootprint(JToken rack)
    {
        if (rack["bounds"] is not JObject box) return false;
        var bounds = Bounds(box);
        if (bounds.width <= 0 || bounds.height <= 0) return false;
        if (rack["polygon"] == null) return true;
        if (rack["polygon"] is not JArray { Count: >= 3 }) return false;
        Polygon(rack, bounds);
        return true;
    }

    public RackMaps(JObject data)
    {
        occupied = (int)data["rack"]["index"];
        var active = Bounds(data["rack"]["bounds"]);
        var stand = Bounds(data["stand"]["bounds"]);
        int count = (int)data["stand"]["rackCount"];
        if (count < 1 || occupied < 0 || occupied >= count || active.width <= 0 || active.height <= 0)
            throw new FormatException();
        RackCount = count;
        var trees = ((JArray)data["trees"]).Where(t => RackStand.Flag(t, "isLiving")).ToArray();
        maps.Add(occupied, new RackMapSummary(occupied, active,
            trees.Where(t => (int)t["rackIndex"] == occupied && !RackStand.Flag(t, "inBuffer")).Select(Crown), Polygon(data["rack"], active)));

        // Contract 2 supplies only the occupied polygon. A complete rectangular
        // stand can be proved from its outer bounds, never from the last visible
        // stem. Custom polygons without explicit summaries stay conservative.
        float width = stand.width / count;
        bool regular = Math.Abs(active.xMin - stand.xMin - occupied * width) < .002f &&
            Math.Abs(active.width - width) < .002f && active.yMin == stand.yMin && active.yMax == stand.yMax &&
            data["rack"]["polygon"] is JArray { Count: 4 } polygon && polygon.All(p =>
                ((float)p["xM"] == active.xMin || (float)p["xM"] == active.xMax) &&
                ((float)p["zM"] == active.yMin || (float)p["zM"] == active.yMax));
        if (regular)
        {
            for (int i = 0; i < count; i++)
            {
                if (i == occupied) continue;
                var area = new Rect(stand.xMin + i * width, stand.yMin, width, stand.height);
                bool complete = Math.Max(active.xMin - area.xMin, area.xMax - active.xMax) <= (float)data["bufferM"];
                var neighbours = trees.Where(t => (int)t["rackIndex"] == i).ToArray();
                if (neighbours.All(t => RackStand.Flag(t, "inBuffer") && area.Contains(Crown(t).Point)))
                    (complete ? maps : partial).Add(i, new RackMapSummary(i, area, neighbours.Select(Crown), partial: !complete));
            }
        }
        // Optional additive summaries are display data only, never aim targets.
        if (data["rackSummaries"] is JArray summaries)
        {
            var present = trees.ToDictionary(t => (string)t["treeId"]);
            RackCrown SummaryCrown(JToken row)
            {
                string mark = SummaryMark(row);
                // Keep the measured form and dimensions when the same tree is in the walk buffer.
                return present.TryGetValue((string)row["treeId"], out var full)
                    ? Crown(full, false, mark) : Crown(row, true, mark);
            }
            foreach (var item in summaries)
            {
                int i = (int)item["index"];
                if (i != occupied && i >= 0 && i < count && (bool?)item["complete"] == true)
                    maps[i] = new RackMapSummary(i, Bounds(item["bounds"]), item["trees"].Where(t =>
                        RackStand.Flag(t, "isLiving")).Select(SummaryCrown));
            }
        }
        Publish();
    }
}

// Only the small, optional HUD readout survives the summary request. The trees
// themselves come from the already validated walk snapshot, even on old servers.
internal sealed class RackJournalFigures
{
    readonly Dictionary<int, (string value, string label)> deadwood = new();
    public string Cash { get; private set; }
    public string Hours { get; private set; }
    public (string value, string label) Deadwood(int rack) => deadwood.TryGetValue(rack, out var reading) ? reading : default;

    internal static RackJournalFigures Read(JObject reply)
    {
        if (reply["hud"] is not JObject hud) return null;
        var figures = new RackJournalFigures();
        if (hud["economy"] is JObject money)
        {
            if (money["cashBalanceDisplay"]?.Type == JTokenType.String)
                figures.Cash = (string)money["cashBalanceDisplay"];
            if (money["remainingLandownerMinutes"]?.Type == JTokenType.Integer &&
                (int?)money["remainingLandownerMinutes"] is int minutes && minutes >= 0)
                figures.Hours = FormattableString.Invariant($"{minutes / 60m:0.##} h");
        }
        if (hud["racks"] is not JArray rows || reply["racks"] is not JArray racks) return figures;
        foreach (var row in rows.OfType<JObject>())
        {
            if (row["index"]?.Type != JTokenType.Integer) continue;
            int index = (int)row["index"];
            if (index < 0 || index >= racks.Count || (int?)racks[index]["index"] != index ||
                row["areaId"]?.Type != JTokenType.String || !JToken.DeepEquals(row["areaId"], racks[index]["areaId"])) continue;
            var volume = row["deadwoodVolumeM3"];
            var area = row["areaM2"];
            if (Number(volume) && Number(area) && (double)area > 0 && (double)volume >= 0)
            {
                double perHa = (double)volume / ((double)area / 10000);
                if (double.IsFinite(perHa))
                    figures.deadwood[index] = (FormattableString.Invariant($"{perHa:0.##} m³/ha"), "deadwood");
            }
            else if (volume?.Type == JTokenType.Null && area?.Type == JTokenType.Null &&
                row["deadwoodLogCount"]?.Type == JTokenType.Integer && (int)row["deadwoodLogCount"] >= 0)
            {
                int count = (int)row["deadwoodLogCount"];
                figures.deadwood[index] = (count.ToString(UiKit.Inv), count == 1 ? "deadwood log" : "deadwood logs");
            }
        }
        return figures;
    }

    static bool Number(JToken value) => value?.Type is JTokenType.Integer or JTokenType.Float;
}
