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
    public readonly string Id, Species, Mark;
    public readonly Vector2 Point;
    // Crown radius and height in metres, and stem diameter at breast height in cm (0 when a summary omits it).
    public readonly float Radius, Dbh, Height;
    // The engine's own words for the stem, or null when a summary omits them: defect note, timber class, crown class.
    public readonly string Defect, Quality, Vigour;
    public RackCrown(string id, string species, string mark, Vector2 point, float radius, float dbh = 0, float height = 0,
        string defect = null, string quality = null, string vigour = null) =>
        (Id, Species, Mark, Point, Radius, Dbh, Height, Defect, Quality, Vigour) =
        (id, species, mark, point, radius, dbh, height, defect, quality, vigour);

    public RackCrown WithMark(string mark) => new(Id, Species, mark, Point, Radius, Dbh, Height, Defect, Quality, Vigour);
}

internal sealed class RackMapSummary
{
    public readonly int Rack;
    public readonly Rect Bounds;
    public readonly IReadOnlyList<RackCrown> Crowns;
    public readonly RackCounts Counts;
    public readonly IReadOnlyList<RackCrown> Draft;

    // Face away from the half containing most existing marks. This is only
    // an arrival bearing. It never limits where a player may walk or paint.
    public int ForwardSign => Draft.Count(t => t.Point.y > Bounds.center.y) > Draft.Count / 2 ? -1 : 1;

    public RackMapSummary(int rack, Rect bounds, IEnumerable<RackCrown> trees)
    {
        Rack = rack;
        Bounds = bounds;
        Crowns = Array.AsReadOnly(trees.ToArray());
        Draft = Array.AsReadOnly(Crowns.Where(t => t.Mark is "CropTree" or "HabitatTree" or "PendingFell").ToArray());
        Counts = new RackCounts(Crowns.Count(t => t.Mark == "CropTree"),
            Crowns.Count(t => t.Mark == "HabitatTree"), Crowns.Count(t => t.Mark == "PendingFell"));
    }
}

internal sealed class RackMaps : IRackMapSummaryProvider
{
    readonly Dictionary<int, RackMapSummary> maps = new();
    readonly int[] order;
    readonly int occupied;
    public int RackCount { get; }
    public IReadOnlyList<RackMapSummary> Summaries { get; private set; }

    void Publish() => Summaries = Array.AsReadOnly(order.Select(Get).ToArray());

    public int Count => order.Length;
    public RackMapSummary Get(int rack) => maps[rack];
    public void Confirm(string id, string mark)
    {
        var old = maps[occupied];
        maps[occupied] = new RackMapSummary(occupied, old.Bounds, old.Crowns.Select(t =>
            t.Id == id ? t.WithMark(mark) : t));
        Publish();
    }

    static Rect Bounds(JToken data) => Rect.MinMaxRect(RackStand.Number(data, "minXM"),
        RackStand.Number(data, "minZM"), RackStand.Number(data, "maxXM"), RackStand.Number(data, "maxZM"));

    static RackCrown Crown(JToken tree) => new(RackStand.Text(tree, "treeId"), RackStand.Text(tree, "speciesId"),
        RackSession.Mark(tree), new Vector2(RackStand.Number(tree, "xM"), RackStand.Number(tree, "zM")),
        // Optional neighbouring summaries may omit dimensions and form.
        tree["crownRadiusM"] == null ? 0 : RackStand.Number(tree, "crownRadiusM"),
        tree["dbhCm"] == null ? 0 : RackStand.Number(tree, "dbhCm"),
        tree["heightM"] == null ? 0 : RackStand.Number(tree, "heightM"),
        Words(tree, "defectNote"), Words(tree, "timberQualityClass"), Words(tree, "crownVigor"));

    static string Words(JToken tree, string key) => tree["form"] is JObject form && form[key]?.Type == JTokenType.String ? (string)form[key] : null;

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
            trees.Where(t => (int)t["rackIndex"] == occupied && !RackStand.Flag(t, "inBuffer")).Select(Crown)));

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
                if (Math.Max(active.xMin - area.xMin, area.xMax - active.xMax) > (float)data["bufferM"]) continue;
                var neighbours = trees.Where(t => (int)t["rackIndex"] == i).ToArray();
                if (neighbours.All(t => RackStand.Flag(t, "inBuffer") && area.Contains(Crown(t).Point)))
                    maps.Add(i, new RackMapSummary(i, area, neighbours.Select(Crown)));
            }
        }
        // Optional additive summaries are display data only, never aim targets.
        if (data["rackSummaries"] is JArray summaries)
            foreach (var item in summaries)
            {
                int i = (int)item["index"];
                if (i != occupied && i >= 0 && i < count && (bool?)item["complete"] == true)
                    maps[i] = new RackMapSummary(i, Bounds(item["bounds"]), item["trees"].Where(t =>
                        RackStand.Flag(t, "isLiving")).Select(Crown));
            }
        order = maps.Keys.OrderBy(i => i).ToArray();
        Publish();
    }
}
