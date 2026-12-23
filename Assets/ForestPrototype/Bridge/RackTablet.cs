using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UIElements;

// This screen receives display summaries only. A map pick is local to the
// tablet and can never become a physics target or a proposal.
//
// The stand map is drawn north up, like the Field Frame map. While the tablet is raised with
// the cursor free: the wheel zooms about the pointer, a drag or WASD/arrow keys pan, and
// pointing at a crown shows that tree (a click keeps it). Zoom and pan stay inside the racks.
internal sealed class RackTablet
{
    readonly RackTabletBody body = new();
    readonly VisualElement plot, canvas, content, plan;
    readonly Label inspectTab, planTab, entries, previous, nextPage, pageNumber;
    bool showPlan;
    int page;
    const int PageSize = 5;
    readonly Label scope, coverage, selection, facts, badge, back, draft, zoomOut, zoomIn, help;
    RackHudState state;
    RackMapSummary[] visible;
    Rect bounds;
    RackTabletView view;
    string picked, hovered;
    bool whole;
    // A press on the map becomes a drag once it moves this far (panel units); otherwise it is a pick.
    const float DragStart = 6;
    Vector2? pressedAt;
    Vector2 lastPointer;
    bool dragging;
    // The engine's best (lowest) rank for each rival of a Crop Tree in this rack.
    object rankedFrom;
    readonly Dictionary<string, (int Rank, string Crop)> rivalRank = new();

    // Any zoom, pan or pointing at a tree. The tutorial counts it as checking the map.
    public event Action Used;

    public RackTablet()
    {
        var root = body.Root;
        root.AddToClassList("tablet");
        var header = Row(root, "tablet-head");
        inspectTab = UiKit.Add(header, "Inspect", "tablet-action");
        planTab = UiKit.Add(header, "Work Plan", "tablet-action");
        UiKit.Add(header, "READ ONLY", "tablet-accent");
        content = Row(root, "tablet-content");
        var map = UiKit.Box("tablet-map");
        content.Add(map);
        var tools = Row(map, "tablet-tools");
        scope = UiKit.Add(tools, "", "tablet-action");
        zoomOut = UiKit.Add(tools, "−", "tablet-action", "tablet-zoom");
        zoomIn = UiKit.Add(tools, "+", "tablet-action", "tablet-zoom");
        UiKit.Add(tools, "N  ↑", "tablet-accent");
        plot = UiKit.Box("tablet-plot");
        map.Add(plot);
        // The drawing lives on a child, so the plot's overflow clip trims it when zoomed in.
        canvas = new VisualElement { pickingMode = PickingMode.Ignore };
        canvas.style.position = Position.Absolute;
        canvas.style.left = canvas.style.top = canvas.style.right = canvas.style.bottom = 0;
        plot.Add(canvas);
        canvas.generateVisualContent += ctx => Draw(ctx.painter2D);
        coverage = UiKit.Add(map, "", "tablet-caption");
        help = UiKit.Add(map, "", "tablet-help");
        var card = UiKit.Box("tablet-card");
        content.Add(card);
        selection = UiKit.Add(card, "", "tablet-accent");
        facts = UiKit.Add(card, "", "title", "tablet-title");
        badge = UiKit.Add(card, "", "tablet-facts");
        back = UiKit.Add(card, "Return to aim", "tablet-action");
        plan = UiKit.Box("tablet-map");
        root.Add(plan);
        UiKit.Add(plan, "Staged marks", "title", "tablet-title");
        entries = UiKit.Add(plan, "", "tablet-facts");
        entries.style.flexGrow = 1;
        var pages = Row(plan, "tablet-tools");
        previous = UiKit.Add(pages, "Previous", "tablet-action");
        pageNumber = UiKit.Add(pages, "", "tablet-caption");
        nextPage = UiKit.Add(pages, "Next", "tablet-action");
        draft = UiKit.Add(root, "", "tablet-plan");
        foreach (var label in root.Query<Label>().ToList()) label.enableRichText = false;
    }

    static VisualElement Row(VisualElement parent, string style)
    {
        var row = UiKit.Box(style);
        parent.Add(row);
        return row;
    }

    public void Hide()
    {
        picked = hovered = null;
        pressedAt = null;
        dragging = false;
        body.Hide();
    }

    public void Dispose() => body.Dispose();

    internal static RackMapSummary[] VisibleMaps(IReadOnlyList<RackMapSummary> maps, int occupied, bool whole)
    {
        if (whole && maps.Count > 1) return maps.ToArray();
        // Prefer the rack to the right, or the one to the left at the edge.
        int adjacent = maps.Any(m => m.Rack == occupied + 1) ? occupied + 1 : occupied - 1;
        return maps.Where(m => m.Rack == occupied || m.Rack == adjacent).ToArray();
    }

    void Fit()
    {
        visible = VisibleMaps(state.Summaries, state.Occupied, whole && state.Available == state.RackCount);
        var next = Rect.MinMaxRect(visible.Min(m => m.Bounds.xMin), visible.Min(m => m.Bounds.yMin),
            visible.Max(m => m.Bounds.xMax), visible.Max(m => m.Bounds.yMax));
        // A new mark keeps the view; a different set of racks starts from the whole picture.
        if (next != bounds) view = RackTabletView.Fit(next);
        bounds = next;
        view = view.Clamped(bounds);
        if (picked != null && Find(picked) == null) picked = null;
        if (hovered != null && Find(hovered) == null) hovered = null;
    }

    public void Render(in RackHudState next)
    {
        bool changed = state.Summaries != next.Summaries;
        state = next;
        body.Present(state.Hold, state.Expanded);
        if (changed || visible == null) Fit();
        if (!ReferenceEquals(rankedFrom, state.Rivals)) Rank();
        var staged = state.Summaries.First(m => m.Rack == state.Occupied).Draft;
        int lastPage = Mathf.Max(0, (staged.Count - 1) / PageSize);
        page = Mathf.Min(page, lastPage);
        bool complete = state.Available == state.RackCount;
        var mouse = Mouse.current;
        var point = mouse == null ? new Vector2(-1, -1) : body.Hit(mouse.position.ReadValue());
        // With the cursor locked for walking, the pointer is hidden and means nothing on the map.
        bool pointer = Application.isFocused && mouse != null && !state.TabletWalk;
        if (pointer && mouse.leftButton.wasPressedThisFrame)
        {
            if (planTab.worldBound.Contains(point)) showPlan = true;
            else if (inspectTab.worldBound.Contains(point)) showPlan = false;
            else if (showPlan)
            {
                if (page > 0 && previous.worldBound.Contains(point)) page--;
                if (page < lastPage && nextPage.worldBound.Contains(point)) page++;
            }
            else if (scope.worldBound.Contains(point) && complete)
            {
                whole = !whole;
                Fit();
            }
            else if (zoomIn.worldBound.Contains(point)) ZoomBy(RackTabletView.WheelStep, null);
            else if (zoomOut.worldBound.Contains(point)) ZoomBy(1 / RackTabletView.WheelStep, null);
            else if (back.worldBound.Contains(point)) picked = null;
            else if (plot.worldBound.Contains(point))
            {
                pressedAt = lastPointer = point;
                dragging = false;
            }
        }
        if (!showPlan) MapInput(pointer, mouse, point);
        scope.text = !complete ? "Whole view unavailable" : whole ? "Show two racks" : "Show whole plantation";
        coverage.text = (whole && complete ? "Whole plantation" : visible.Length == 1 ? "One rack" : "Two racks")
            + $"   ·   {visible.Length} of {state.RackCount}   ·   Zoom ×{view.Zoom:0.0}";
        help.text = state.TabletWalk ? "Tab  Free the cursor to use the map   ·   WASD  Walk"
            : "Wheel  Zoom   ·   Drag or WASD  Pan   ·   Point at a tree   ·   Tab  Walk";
        var d = state.Draft;
        draft.text = $"Draft Work Plan   ·   Rack {state.Occupied + 1}\nCrop  {d.Crop}       Habitat  {d.Habitat}       Fell  {d.Fell}";
        content.style.display = showPlan ? DisplayStyle.None : DisplayStyle.Flex;
        plan.style.display = showPlan ? DisplayStyle.Flex : DisplayStyle.None;
        inspectTab.EnableInClassList("tablet-selected", !showPlan);
        planTab.EnableInClassList("tablet-selected", showPlan);
        if (showPlan)
        {
            entries.text = staged.Count == 0 ? "No marks in this rack yet." :
                string.Join("\n", staged.Skip(page * PageSize).Take(PageSize).Select(t =>
                    RackStand.Name(state.Occupied + 1, t.Id) + "   ·   " + RackStand.Label(t.Mark)));
            previous.style.opacity = page > 0 ? 1 : .4f;
            nextPage.style.opacity = page < lastPage ? 1 : .4f;
            pageNumber.text = $"{page + 1} / {lastPage + 1}";
            return;
        }
        zoomIn.style.opacity = view.Zoom < RackTabletView.MaxZoom ? 1 : .4f;
        zoomOut.style.opacity = view.Zoom > RackTabletView.MinZoom ? 1 : .4f;
        Inspect();
        canvas.MarkDirtyRepaint();
    }

    void MapInput(bool pointer, Mouse mouse, Vector2 point)
    {
        Rect area = canvas.contentRect;
        bool over = pointer && plot.worldBound.Contains(point);
        var local = canvas.WorldToLocal(point);
        if (pointer && pressedAt.HasValue && mouse.leftButton.isPressed)
        {
            if (!dragging && Vector2.Distance(point, pressedAt.Value) > DragStart) dragging = true;
            if (dragging && point.x >= 0)
            {
                float s = Mathf.Max(view.Scale(area, bounds), 1e-4f);
                var moved = point - lastPointer;
                Move(new Vector2(-moved.x / s, moved.y / s));
            }
            lastPointer = point;
        }
        else if (pressedAt.HasValue)
        {
            // Released: a press that never became a drag picks the tree under it (or clears the pick).
            if (pointer && !dragging && over)
            {
                picked = Nearest(local, area);
                Used?.Invoke();
            }
            pressedAt = null;
            dragging = false;
        }
        if (over)
        {
            float wheel = mouse.scroll.ReadValue().y;
            if (wheel != 0) ZoomBy(wheel > 0 ? RackTabletView.WheelStep : 1 / RackTabletView.WheelStep, local);
            string next = dragging ? hovered : Nearest(local, area);
            if (next != null && next != hovered) Used?.Invoke();
            hovered = next;
        }
        else hovered = null;
        // Keys pan only while the cursor is free: with it locked, WASD walks instead.
        var keys = Keyboard.current;
        if (Application.isFocused && keys != null && !state.TabletWalk)
        {
            var axis = new Vector2(
                Key(keys.dKey) + Key(keys.rightArrowKey) - Key(keys.aKey) - Key(keys.leftArrowKey),
                Key(keys.wKey) + Key(keys.upArrowKey) - Key(keys.sKey) - Key(keys.downArrowKey));
            if (axis != Vector2.zero)
            {
                float window = Mathf.Max(bounds.width, bounds.height) / view.Zoom;
                Move(Vector2.ClampMagnitude(axis, 1) * (window * RackTabletView.KeysPerSecond * Time.unscaledDeltaTime));
            }
        }
    }

    static float Key(UnityEngine.InputSystem.Controls.KeyControl key) => key.isPressed ? 1 : 0;

    void Move(Vector2 metres)
    {
        var next = view.Pan(metres, bounds);
        if (next.Centre != view.Centre) Used?.Invoke();
        view = next;
    }

    // Zoom about the pointer, or about the middle of the map for the buttons.
    void ZoomBy(float factor, Vector2? local)
    {
        Rect area = canvas.contentRect;
        var anchor = local.HasValue ? view.Unproject(local.Value, area, bounds) : view.Centre;
        var next = view.ZoomAt(factor, anchor, bounds);
        if (next.Zoom != view.Zoom) Used?.Invoke();
        view = next;
    }

    void Rank()
    {
        rankedFrom = state.Rivals;
        rivalRank.Clear();
        if (state.Rivals == null) return;
        foreach (var pair in state.Rivals)
            for (int i = 0; i < pair.Value.Count; i++)
                if (!rivalRank.TryGetValue(pair.Value[i], out var known) || i + 1 < known.Rank)
                    rivalRank[pair.Value[i]] = (i + 1, pair.Key);
    }

    (RackMapSummary Map, RackCrown Tree)? Find(string id)
    {
        foreach (var map in visible)
            foreach (var tree in map.Crowns)
                if (tree.Id == id) return (map, tree);
        return null;
    }

    void Inspect()
    {
        string shown = hovered ?? picked;
        back.style.display = picked == null ? DisplayStyle.None : DisplayStyle.Flex;
        if (shown != null && Find(shown) is { } found)
        {
            var (map, tree) = found;
            selection.text = shown == picked && hovered == null ? "MAP PICK" : "ON THE MAP";
            facts.text = RackStand.Species(tree.Species);
            var lines = new List<string> { RackStand.Name(map.Rack + 1, tree.Id) };
            if (tree.Dbh > 0) lines.Add(FormattableString.Invariant($"DBH {tree.Dbh:F1} cm"));
            lines.Add(RackStand.Label(tree.Mark) ?? "No mark");
            if (map.Rack == state.Occupied && rivalRank.TryGetValue(tree.Id, out var rival))
                lines.Add($"Rival #{rival.Rank} of {RackStand.Name(map.Rack + 1, rival.Crop)}");
            badge.text = string.Join("\n", lines);
            return;
        }
        selection.text = "IN YOUR SIGHTS";
        facts.text = state.Species;
        badge.text = state.Name == null ? "Point at a tree on the map." :
            state.Name + "\n" + (state.Badge ?? "No mark") + "\n" + state.Details.Replace(" · Height", "\nHeight");
        if (state.Expanded && state.Hold != TabletHold.Portrait && state.Name != null)
            badge.text += "\n\n" + state.Form;
    }

    string Nearest(Vector2 local, Rect area)
    {
        // Within a crown, or near a small one: a fixed reach in panel units.
        string best = null;
        float scale = view.Scale(area, bounds), nearest = float.MaxValue;
        foreach (var map in visible)
            foreach (var tree in map.Crowns)
            {
                float distance = Vector2.Distance(local, view.Project(tree.Point, area, bounds));
                float reach = Mathf.Max(14, tree.Radius * scale);
                if (distance >= reach || distance >= nearest) continue;
                best = tree.Id;
                nearest = distance;
            }
        return best;
    }

    void Draw(Painter2D p)
    {
        Rect area = canvas.contentRect;
        if (visible == null || view.Scale(area, bounds) <= 0) return;
        float scale = view.Scale(area, bounds);
        Vector2 Project(Vector2 point) => view.Project(point, area, bounds);
        Color gold = new Color32(247, 217, 131, 255);
        foreach (var map in visible)
        {
            var a = Project(map.Bounds.min);
            var b = Project(map.Bounds.max);
            bool here = map.Rack == state.Occupied;
            RackInk.Stroke(p, here ? new Color32(30, 58, 44, 255) : new Color32(22, 40, 33, 255), 0,
                a, new Vector2(a.x, b.y), b, new Vector2(b.x, a.y));
        }
        // Crowns at their real size, shaded by species, with a soft shadow.
        foreach (var map in visible)
            foreach (var tree in map.Crowns)
            {
                float r = Mathf.Max(2.5f, tree.Radius * scale);
                RackInk.Disc(p, Project(tree.Point) + new Vector2(.17f, .22f) * r, .98f * r, new Color32(4, 16, 11, 150));
            }
        foreach (var map in visible)
            foreach (var tree in map.Crowns)
                RackInk.Crown(p, Project(tree.Point), Mathf.Max(2.5f, tree.Radius * scale), tree.Species);
        foreach (var map in visible)
        {
            var a = Project(map.Bounds.min);
            var b = Project(map.Bounds.max);
            bool here = map.Rack == state.Occupied;
            RackInk.Stroke(p, here ? gold : new Color32(150, 160, 150, 255), here ? 3 : 2,
                a, new Vector2(a.x, b.y), b, new Vector2(b.x, a.y), a);
        }
        // The section the guide is asking about, as on the Field Frame map.
        if (state.Guide.HasSection)
        {
            var a = Project(state.Guide.Section.min);
            var b = Project(state.Guide.Section.max);
            var box = Rect.MinMaxRect(Mathf.Min(a.x, b.x), Mathf.Min(a.y, b.y), Mathf.Max(a.x, b.x), Mathf.Max(a.y, b.y));
            RackInk.Stroke(p, new Color(1, .84f, .48f, .12f), 0, box.min, new Vector2(box.xMin, box.yMax), box.max, new Vector2(box.xMax, box.yMin));
            RackInk.Dashed(p, gold, 3, box, 12, 8);
        }
        // Markers on top: the same ring patterns as on the forest floor, then the paint symbol.
        float ring = Mathf.Clamp(scale * .9f, 9, 22);
        foreach (var map in visible)
        {
            bool here = map.Rack == state.Occupied;
            foreach (var tree in map.Crowns)
            {
                var c = Project(tree.Point);
                int rank = here && rivalRank.TryGetValue(tree.Id, out var r) ? r.Rank : 0;
                if (tree.Mark == "CropTree") RackInk.Ring(p, c, ring, RingKind.Crop, RackRings.Colour(RingKind.Crop));
                else if (tree.Mark == "HabitatTree") RackInk.Ring(p, c, ring, RingKind.Habitat, RackRings.Colour(RingKind.Habitat));
                else if (tree.Mark is "PendingFell" or "ApprovedFell")
                    RackInk.Ring(p, c, ring, RingKind.Pending, RackRings.Colour(RingKind.Pending, rank));
                else if (rank > 0) RackInk.Ring(p, c, ring * .85f, RingKind.Competitor, RackRings.Colour(RingKind.Competitor, rank));
            }
        }
        float size = Mathf.Clamp(scale * .45f, 4.6f, 10);
        foreach (var map in visible)
            foreach (var tree in map.Crowns)
                if (!string.IsNullOrEmpty(tree.Mark)) RackInk.Disc(p, Project(tree.Point), size + 3, new Color32(23, 19, 15, 235));
        foreach (var map in visible)
            foreach (var tree in map.Crowns)
                if (!string.IsNullOrEmpty(tree.Mark)) RackInk.Symbol(p, Project(tree.Point), tree.Mark, size);
        // The player, with the way they face and a soft view cone.
        var at = Project(state.Position);
        var d = new Vector2(state.Heading.x, -state.Heading.y);
        if (d.sqrMagnitude < 1e-6f) d = Vector2.down;
        d.Normalize();
        var side = new Vector2(-d.y, d.x);
        RackInk.Stroke(p, new Color(1, .84f, .48f, .28f), 0, at, at + d * 60 + side * 40, at + d * 60 - side * 40);
        RackInk.Stroke(p, new Color32(23, 19, 15, 255), 0, at + d * 21, at - d * 13 + side * 14, at - d * 6, at - d * 13 - side * 14);
        RackInk.Stroke(p, gold, 0, at + d * 17, at - d * 10 + side * 11, at - d * 4, at - d * 10 - side * 11);
        foreach (var (id, width) in new[] { (picked, 4f), (hovered, 2.5f) })
            if (id != null && Find(id) is { } found)
                RackInk.Disc(p, Project(found.Tree.Point), Mathf.Max(16, found.Tree.Radius * scale + 4), gold, width);
    }
}
