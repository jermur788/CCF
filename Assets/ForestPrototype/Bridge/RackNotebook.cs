using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using UnityEngine.UIElements;

// The tablet is a texture on the glass. Its controls use panel coordinates
// from RackTabletBody.Hit, both on the upright glass and in full screen.
internal sealed partial class RackNotebook
{
    internal readonly VisualElement Plot;
    internal readonly Label Scope, ZoomIn, ZoomOut;
    internal TabletPage Page { get; private set; }
    internal bool Planning => Page == TabletPage.Plan;
    internal bool Mapping => Page == TabletPage.Map;
    readonly VisualElement info;
    readonly Label treeTab;
    readonly VisualElement root, ledger, lower, tools, footer, directionText;
    readonly Label lens, bearing, rackCounts, zoomHint;
    Vector2 heading;
    internal event Action ReadPlan;
    readonly VisualElement map, plan, drawer, halfKey, suggestedKey, rivalKey, rows, pages;
    readonly Label mapTab, planTab, title, coverage, zoom, facing, target, clear, set, identity, detail;
    readonly Label impact, planScope, previous, next, pageNumber, countsTitle;
    readonly Label[] counts = new Label[3], totals = new Label[3];
    readonly List<(int Rack, RackCrown Tree)> marks = new();
    readonly string[] kinds = { "Crop", "Habitat", "Fell" };
    const int PageSize = 5;
    int page, shownPage = -1, fells;
    bool complete;
    IReadOnlyList<RackMapSummary> loaded;
    float slide;

    static VisualElement Box(VisualElement parent, params string[] classes)
    {
        var box = UiKit.Box(classes);
        parent.Add(box);
        return box;
    }

    static Label Text(VisualElement parent, string value, params string[] classes)
    {
        var label = UiKit.Add(parent, value, classes);
        label.enableRichText = false;
        return label;
    }

    static void Show(VisualElement item, bool show) => item.style.display = show ? DisplayStyle.Flex : DisplayStyle.None;
    static void Icon(VisualElement parent, string kind)
    {
        var icon = Box(parent, "tablet-key-icon");
        icon.generateVisualContent += ctx => RackMapInk.Key(ctx.painter2D, icon.contentRect, kind);
    }

    internal RackNotebook(VisualElement root)
    {
        root.AddToClassList("tablet");
        this.root = root;
        var index = Box(root, "tablet-index");
        Text(index, "FIELD TABLET", "book-kicker");
        title = Text(index, "", "book-title");
        var tabs = Box(index, "book-line", "book-tabs");
        Label PageTab(string caption, TabletPage tab)
        {
            var label = Text(tabs, caption, "tablet-tab");
            var icon = Box(label, "tab-icon");
            icon.generateVisualContent += ctx =>
            {
                var p = ctx.painter2D;
                var colour = tab == Page ? RackMapInk.Tag : RackMapInk.TagText;
                void Line(params Vector2[] path) => RackInk.Stroke(p, colour, 2, path);
                if (tab == TabletPage.Map)
                {
                    Line(new(1,5), new(8,2), new(15,5), new(22,2), new(22,19), new(15,22), new(8,19), new(1,22), new(1,5));
                    Line(new(8,2), new(8,19)); Line(new(15,5), new(15,22));
                }
                else if (tab == TabletPage.Tree)
                {
                    Line(new(12,2), new(19,11), new(16,11), new(21,18), new(3,18), new(8,11), new(5,11), new(12,2));
                    Line(new(12,18), new(12,23));
                }
                else
                {
                    Line(new(7,5), new(3,5), new(3,22), new(21,22), new(21,5), new(17,5));
                    Line(new(7,2), new(17,2), new(17,7), new(7,7), new(7,2));
                    Line(new(7,12), new(17,12)); Line(new(7,17), new(14,17));
                }
            };
            return label;
        }
        mapTab = PageTab("Map", TabletPage.Map);
        mapTab.AddToClassList("map-tab");
        treeTab = PageTab("Tree Info", TabletPage.Tree);
        planTab = PageTab("Work Plan", TabletPage.Plan);
        ledger = Box(index, "book-grow", "ledger");
        countsTitle = Text(ledger, "", "book-kicker");
        VisualElement Key(string kind, string text)
        {
            var line = Box(ledger, "book-line", "book-key");
            Icon(line, kind);
            Text(line, text, "book-grow");
            return line;
        }
        for (int i = 0; i < kinds.Length; i++)
            counts[i] = Text(Key(kinds[i], kinds[i]), "", "book-bold");
        halfKey = Key("Half", "Active half");
        suggestedKey = Key("Candidate", "Suggested");
        rivalKey = Key("Competitor", "Rivals");
        Box(ledger, "book-grow");
        var north = Box(ledger, "book-line", "book-rule");
        var arrow = Box(north, "book-arrow");
        arrow.generateVisualContent += ctx =>
        {
            var c = arrow.contentRect.center;
            var d = RackTabletView.North;
            RackInk.Stroke(ctx.painter2D, RackMapInk.TagText, 0, c + d * 13, c - d * 10 + Vector2.right * 9,
                c - d * 5, c - d * 10 + Vector2.left * 9);
        };
        facing = Text(north, "", "book-muted", "book-grow");
        target = Text(ledger, "", "book-gold");
        coverage = Text(ledger, "", "book-muted");
        tools = Box(ledger, "book-line", "book-tools");
        Scope = Text(tools, "", "book-button", "book-grow");
        ZoomOut = Text(tools, "−", "book-button");
        zoom = Text(tools, "", "book-gold");
        ZoomIn = Text(tools, "+", "book-button");
        lower = Box(ledger, "book-line", "book-lower");
        Text(lower, "Esc   Lower", "book-grow");

        map = Box(root, "book-grow", "tablet-map");
        var strip = Box(map, "book-line", "map-strip");
        Text(strip, "Stand Map", "book-bold");
        lens = Text(strip, "", "book-gold", "book-grow");
        var northIcon = Box(strip, "book-arrow");
        northIcon.generateVisualContent += ctx => Arrow(ctx.painter2D, northIcon.contentRect.center, RackTabletView.North);
        Text(strip, "N", "book-bold");
        Plot = Box(map, "book-grow", "tablet-plot");
        // All four drawing layers are children of this clip. The drawer and
        // controls stay siblings even while the available height changes.
        Plot.style.overflow = Overflow.Hidden;
        drawer = Box(map, "book-line", "tree-drawer");
        var facts = Box(drawer, "book-grow");
        identity = Text(facts, "", "book-bold");
        detail = Text(facts, "", "book-muted");
        set = Text(drawer, "Set Waypoint", "book-button", "book-active");
        clear = Text(drawer, "×", "book-button", "book-close");
        HideDrawer();
        footer = Box(map, "book-line", "map-footer");
        var direction = Box(footer, "book-arrow");
        direction.generateVisualContent += ctx => Arrow(ctx.painter2D, direction.contentRect.center, RackTabletView.Arrow(heading));
        directionText = Box(footer, "book-grow");
        bearing = Text(directionText, "", "book-bold");
        zoomHint = Text(directionText, "Scroll to zoom", "book-muted", "zoom-hint");
        plan = Box(root, "book-grow", "tablet-plan");
        var head = Box(plan, "book-line", "plan-head");
        Text(head, "Work Plan", "book-title", "book-grow");
        planScope = Text(head, "", "book-gold");
        var proposed = Box(plan, "plan-card");
        Text(proposed, "Proposed Marks", "book-bold");
        var summary = Box(proposed, "book-line");
        for (int i = 0; i < kinds.Length; i++)
        {
            var tile = Box(summary, "book-line", "book-grow", "plan-count");
            Icon(tile, kinds[i]);
            totals[i] = Text(tile, "", "book-bold");
        }
        rackCounts = Text(proposed, "", "rack-counts", "book-muted");
        var stats = Box(plan, "plan-card");
        Text(stats, "Basal Area Impact", "book-bold");
        impact = Text(stats, "", "book-gold", "plan-impact");
        rows = Box(plan, "plan-card", "plan-rows", "book-grow");
        pages = Box(plan, "book-line", "plan-pages");
        previous = Text(pages, "Previous", "book-button");
        pageNumber = Text(pages, "", "book-grow", "book-lower");
        next = Text(pages, "Next", "book-button");
        info = Box(root, "book-grow", "tablet-info");
        Box(root, "glass-rim").pickingMode = PickingMode.Ignore;
        Tab(TabletPage.Map);
    }

    internal void Tab(TabletPage page)
    {
        root.EnableInClassList("reading", page != TabletPage.Map);
        Page = page;
        Show(map, Mapping);
        Show(plan, Planning);
        Show(info, page == TabletPage.Tree);
        mapTab.EnableInClassList("book-active", Mapping);
        treeTab.EnableInClassList("book-active", page == TabletPage.Tree);
        planTab.EnableInClassList("book-active", Planning);
        mapTab[0].MarkDirtyRepaint();
        treeTab[0].MarkDirtyRepaint();
        planTab[0].MarkDirtyRepaint();
        if (Planning) ReadPlan?.Invoke();
    }

    static void Arrow(Painter2D p, Vector2 centre, Vector2 direction)
    {
        var side = new Vector2(-direction.y, direction.x);
        RackInk.Stroke(p, RackMapInk.TagText, 0, centre + direction * 15, centre - direction * 12 + side * 11,
            centre - direction * 7, centre - direction * 12 - side * 11);
    }

    void HideDrawer()
    {
        slide = 0;
        drawer.style.height = 0;
        Show(drawer, false);
    }

    internal void Lower()
    {
        HideDrawer();
        Tab(TabletPage.Map);
    }

    internal void Press(Vector2 point, MapPointer pointer, (RackMapSummary Map, RackCrown Tree)? pick, RackWaypoint pin)
    {
        if (mapTab.worldBound.Contains(point)) Tab(TabletPage.Map);
        else if (treeTab.worldBound.Contains(point)) Tab(TabletPage.Tree);
        else if (planTab.worldBound.Contains(point)) Tab(TabletPage.Plan);
        else if (Planning)
        {
            if (page > 0 && previous.worldBound.Contains(point)) page--;
            if ((page + 1) * PageSize < marks.Count && next.worldBound.Contains(point)) page++;
        }
        else if (Mapping && pick is { } hit)
        {
            if (clear.worldBound.Contains(point)) pointer.ClearPick();
            else if (!hit.Tree.MapOnly && set.worldBound.Contains(point)) pin.Set(hit.Map.Rack, hit.Tree);
        }
    }

    internal void Drawer((RackMapSummary Map, RackCrown Tree)? pick, RackWaypoint pin, float seconds)
    {
        if (pick is not { } hit) { HideDrawer(); return; }
        var tree = hit.Tree;
        identity.text = Short(hit.Map.Rack, tree) + "  ·  " + RackStand.Species(tree.Species);
        detail.text = (tree.Dbh > 0 ? FormattableString.Invariant($"{tree.Dbh:F1} cm DBH   ·   ") : "") +
            (tree.MapOnly ? "Outside this walk" : RackInspection.Status(tree.Mark));
        Show(set, !tree.MapOnly);
        set.text = pin.Id == tree.Id ? "Waypoint set" : "Set Waypoint";
        slide = Mathf.MoveTowards(slide, 1, seconds * 6);
        Show(drawer, true);
        drawer.style.height = Mathf.SmoothStep(0, 76, slide);
    }

    static string Short(int rack, RackCrown tree) => RackCoach.Short(RackStand.Name(rack + 1, tree.Id));

    internal void Index(in RackHudState s, TabletScope scope, float scale, string extent, bool partial, bool rivals)
    {
        bool upright = root.ClassListContains("portrait");
        if (upright && tools.parent != footer)
        {
            footer.Add(tools);
            tools.Insert(0, ZoomOut);
        }
        if (!upright && tools.parent != ledger)
        {
            ledger.Insert(ledger.IndexOf(lower), tools);
            tools.Insert(0, Scope);
        }
        // The hand-held footer has room for two lines. In full screen the controls
        // move to the ledger and the free-look toolbar already includes the hint.
        var hintRow = upright ? directionText : lower;
        if (zoomHint.parent != hintRow) hintRow.Add(zoomHint);
        Show(zoomHint, Mapping && (upright || s.Teaching || !s.Free));
        title.text = $"Rack {s.Occupied + 1}";
        countsTitle.text = s.PartialRack ? "Marks unavailable" : "RACK MARKS";
        counts[0].text = s.PartialRack ? "—" : s.Draft.Crop.ToString();
        counts[1].text = s.PartialRack ? "—" : s.Draft.Habitat.ToString();
        counts[2].text = s.PartialRack ? "—" : s.Draft.Fell.ToString();
        rackCounts.text = title.text + (s.PartialRack ? "  ·  Marks unavailable" :
            $"  ·  {s.Draft.Crop} Crop   {s.Draft.Habitat} Habitat   {s.Draft.Fell} Fell");
        if (s.Heading != heading)
        {
            heading = s.Heading;
            footer[0].MarkDirtyRepaint();
        }
        bearing.text = RackTabletView.Bearing(heading).Replace("North up · ", "");
        lens.text = partial ? "Trees not fully loaded" : s.Lens switch {
            RackLens.On => "Crop Lens · On", RackLens.Habitat => "Habitat Lens · On", _ => "Lens · Off"
        };
        Show(halfKey, s.Guide.HasSection);
        Show(suggestedKey, s.Suggested?.Count > 0);
        Show(rivalKey, rivals);
        facing.text = RackTabletView.Bearing(s.Heading).Replace(" · ", "\n");
        var pin = s.Waypoint;
        target.text = pin.Id == null ? "" : $"{pin.Label}   ·   {Vector2.Distance(pin.Point, s.Position):0} m";
        Show(target, pin.Id != null);
        coverage.text = partial ? "Trees not fully loaded" : extent;
        Scope.text = scope == TabletScope.Rack ? "Wider view" : upright ? title.text : "This rack";
        zoom.text = FormattableString.Invariant($"×{scale:0.0}");
        ZoomIn.style.opacity = scale < RackTabletView.MaxZoom ? 1 : .4f;
        ZoomOut.style.opacity = scale > RackTabletView.MinZoom || scope == TabletScope.Rack ? 1 : .4f;
        Show(tools, Mapping);
        Show(coverage, Mapping);
    }

    internal void Plan(IReadOnlyList<RackMapSummary> maps, int rackCount, RackProjection answer)
    {
        if (loaded != maps)
        {
            loaded = maps;
            marks.Clear();
            complete = maps.Count == rackCount && !maps.Any(m => m.Partial);
            foreach (var map in maps.OrderBy(m => m.Rack))
                foreach (var tree in map.Crowns)
                    if (tree.Mark is "CropTree" or "HabitatTree" or "PendingFell" or "ApprovedFell")
                        marks.Add((map.Rack, tree));
            int crop = marks.Count(t => t.Tree.Mark == "CropTree");
            int habitat = marks.Count(t => t.Tree.Mark == "HabitatTree");
            fells = marks.Count - crop - habitat;
            totals[0].text = $"{crop} Crop";
            totals[1].text = $"{habitat} Habitat";
            totals[2].text = $"{fells} Fell";
            planScope.text = complete ? "Whole woodland" : "Loaded trees only";
            shownPage = -1;
            page = 0;
        }
        impact.text = complete ? answer.Describe(fells) : "Unavailable · racks not fully loaded";
        if (shownPage == page) return;
        shownPage = page;
        rows.Clear();
        if (marks.Count == 0) Text(rows, complete ? "No marks yet." : "No marks on loaded trees.", "book-muted");
        int rack = -1;
        foreach (var (index, tree) in marks.Skip(page * PageSize).Take(PageSize))
        {
            if (rack != index) Text(rows, $"RACK {index + 1}", "book-kicker", "plan-rack");
            rack = index;
            var line = Box(rows, "book-line", "plan-row");
            var (word, tint) = tree.Mark switch {
                "CropTree" => ("Crop", "chip-crop"), "HabitatTree" => ("Habitat", "chip-habitat"),
                "ApprovedFell" => ("Approved fell", "chip-fell"), _ => ("Fell", "chip-fell")
            };
            Text(Box(line, "plan-badge", tint), word, "book-bold");
            Text(line, Short(index, tree), "plan-id", "book-bold");
            Text(line, RackStand.Species(tree.Species), "book-grow", "plan-species");
            Text(line, tree.Dbh > 0 ? FormattableString.Invariant($"{tree.Dbh:F1} cm DBH") : "—", "book-muted");
        }
        int count = Mathf.Max(1, (marks.Count + PageSize - 1) / PageSize);
        Show(pages, count > 1);
        previous.style.opacity = page > 0 ? 1 : .4f;
        next.style.opacity = page + 1 < count ? 1 : .4f;
        pageNumber.text = $"{page + 1} / {count}";
    }
}
