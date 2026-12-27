using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UIElements;

// How much of the stand the tablet map frames: the rack the player is in, that rack and its
// neighbour, or the whole plantation.
internal enum TabletScope { Rack, Neighbours, Plantation }

// A press on the map. Released close to where it began it picks a tree; moved further it is a
// drag that carries the map with the pointer and picks nothing. The drag includes the first few
// units, so the point first pressed stays under the pointer.
internal struct MapGesture
{
    public const float DragStart = 6;
    Vector2? pressedAt;
    Vector2 last;
    public bool Dragging { get; private set; }
    public bool Held => pressedAt.HasValue;

    public void Press(Vector2 point)
    {
        pressedAt = last = point;
        Dragging = false;
    }

    // While the button is held: how far the map should move this frame, in panel units.
    public Vector2 Hold(Vector2 point)
    {
        if (!pressedAt.HasValue) return Vector2.zero;
        if (!Dragging && Vector2.Distance(point, pressedAt.Value) > DragStart)
        {
            Dragging = true;
            last = pressedAt.Value;
        }
        var moved = Dragging ? point - last : Vector2.zero;
        last = point;
        return moved;
    }

    // Released: true when the press never became a drag, so it picks.
    public bool Release()
    {
        bool pick = pressedAt.HasValue && !Dragging;
        Cancel();
        return pick;
    }

    public void Cancel()
    {
        pressedAt = null;
        Dragging = false;
    }
}

// This screen receives display summaries only. A map pick is local to the
// tablet and can never become a physics target or a proposal.
//
// The stand map is the tablet's main content, drawn north up like the Woodland Map. It opens
// on the rack the player is in; "Wider view" (or − at the widest zoom) shows the neighbouring rack
// or the whole plantation. While the tablet is raised with the cursor free: the wheel zooms about
// the pointer, a drag or arrow keys pan, and pointing at a crown shows that tree in the details
// on the page (a click keeps it). Zoom and pan stay inside the racks.
internal sealed class RackTablet
{
    internal const TabletScope OpeningScope = TabletScope.Rack;

    readonly RackTabletBody body = new();
    public RenderTexture ScreenImage => body.ScreenImage;
    readonly VisualElement plot, canvas, content, plan;
    readonly Label inspectTab, planTab, entries, previous, nextPage, pageNumber;
    bool showPlan;
    int page;
    const int PageSize = 5;
    readonly Label scope, coverage, selection, facts, badge, form, back, draft, zoomOut, zoomIn, facing, rankedTitle;
    readonly Label[] numbers = new Label[5], names = new Label[5];
    readonly VisualElement halfKey;
    readonly Label[] rankBadges = new Label[5], distances = new Label[12];
    readonly VisualElement suggestedKey;
    RackHudState state;
    RackMapSummary[] visible;
    RackCrown[] drawOrder = Array.Empty<RackCrown>();
    Rect bounds;
    RackTabletView view;
    string picked, hovered;
    TabletScope framing = OpeningScope;
    MapGesture gesture;
    // Set when the racks shown change or the tablet turns between upright and sideways: the
    // opening frame needs the map's new laid-out size, which arrives a frame or two later.
    bool frameOnLayout;
    bool? framedUpright;
    float widthBeforeTurn;
    // The engine's best (lowest) rank for each competitor of a Crop Tree in this rack.
    object rankedFrom;
    readonly Dictionary<string, (int Rank, string Crop)> competitorRank = new();
    object drawn;
    string laidOut;

    // A click that picked a tree on the map, with the tree's position in metres (x, z). The
    // second-half walk's tablet job asks for one inside the half still to mark.
    public event Action<Vector2> Picked;

    // The left edge of the guide card as a fraction of the window width; the tablet stays left of it.
    public float GuideLeft { get; set; } = 1;

    public RackTablet()
    {
        var root = body.Root;
        root.AddToClassList("tablet");
        var header = Row(root, "tablet-head");
        UiKit.Add(header, "Field Tablet", "tablet-title", "tablet-brand");
        inspectTab = UiKit.Add(header, "Inspect", "tablet-action");
        planTab = UiKit.Add(header, "Work Plan", "tablet-action");
        UiKit.Add(header, "T / Esc to lower", "tablet-lower");
        var footer = UiKit.Box("tablet-footer");
        draft = UiKit.Add(footer, "", "tablet-plan");
        UiKit.Add(footer, "READ ONLY", "tablet-accent");
        content = Row(root, "tablet-content");
        var map = UiKit.Box("tablet-map");
        content.Add(map);
        // One slim row of small controls above the map, so nothing covers a crown.
        var tools = Row(map, "tablet-maptools");
        coverage = UiKit.Add(tools, "", "tablet-caption");
        var buttons = Row(tools, "tablet-buttons");
        scope = UiKit.Add(buttons, "", "tablet-action", "tablet-small");
        zoomOut = UiKit.Add(buttons, "−", "tablet-action", "tablet-zoom");
        zoomIn = UiKit.Add(buttons, "+", "tablet-action", "tablet-zoom");
        var north = UiKit.Add(buttons, "N", "tablet-accent", "tablet-north");
        north.generateVisualContent += ctx =>
        {
            var c = new Vector2(north.layout.width - 12, north.layout.height / 2);
            var d = RackTabletView.North;
            var side = new Vector2(-d.y, d.x);
            RackInk.Stroke(ctx.painter2D, RackMapInk.Tag, 0,
                c + d * 11, c - d * 9 + side * 7, c - d * 5, c - d * 9 - side * 7);
        };
        plot = UiKit.Box("tablet-plot");
        map.Add(plot);
        // The drawing lives on a child, so the plot's overflow clip trims it when zoomed in.
        canvas = new VisualElement { pickingMode = PickingMode.Ignore };
        canvas.style.position = Position.Absolute;
        canvas.style.left = canvas.style.top = canvas.style.right = canvas.style.bottom = 0;
        plot.Add(canvas);
        canvas.generateVisualContent += Draw;
        for (int i = 0; i < rankBadges.Length; i++)
        {
            rankBadges[i] = UiKit.Add(plot, "", "tablet-rank");
            rankBadges[i].pickingMode = PickingMode.Ignore;
        }
        // Distance along the rack, as the Woodland Map's edge tags show it.
        for (int i = 0; i < distances.Length; i++)
        {
            distances[i] = UiKit.Add(plot, "", "tablet-distance");
            distances[i].pickingMode = PickingMode.Ignore;
        }
        // A fixed space for the readout keeps a hover from moving the map under the pointer.
        var caption = Row(map, "tablet-selection");
        selection = UiKit.Add(caption, "", "tablet-accent");
        facing = UiKit.Add(caption, "", "tablet-bearing");
        form = UiKit.Add(map, "", "tablet-facts");
        var card = Row(content, "tablet-card");
        var info = Row(card, "tablet-info");
        var line = Row(info, "tablet-selection");
        facts = UiKit.Add(line, "", "tablet-title");
        back = UiKit.Add(line, "Clear pick", "tablet-action", "tablet-small");
        badge = UiKit.Add(info, "", "tablet-facts");
        var key = Row(card, "tablet-key");
        foreach (var (kind, text) in new[] { ("Crop", "Crop Tree"), ("Habitat", "Habitat Tree"), ("Fell", "Fell"),
            ("Competitor", "Competitors"), ("Half", "Active half"), ("Candidate", "Suggested") })
        {
            var entry = Row(key, "tablet-key-entry");
            var icon = Row(entry, "tablet-key-icon");
            icon.generateVisualContent += ctx => RackMapInk.Key(ctx.painter2D, icon.contentRect, kind);
            UiKit.Add(entry, text, "tablet-key-text");
            if (kind == "Candidate") suggestedKey = entry;
            if (kind == "Half") halfKey = entry;
        }
        rankedTitle = UiKit.Add(card, "", "tablet-ranked-title");
        var rankings = Row(card, "tablet-rankings");
        for (int i = 0; i < numbers.Length; i++)
        {
            var row = Row(rankings, "tablet-competitor");
            numbers[i] = UiKit.Add(row, "", "tablet-number");
            names[i] = UiKit.Add(row, "", "tablet-name");
        }
        plan = UiKit.Box("tablet-page");
        root.Add(plan);
        UiKit.Add(plan, "Staged marks", "title", "tablet-title");
        entries = UiKit.Add(plan, "", "tablet-facts");
        entries.style.flexGrow = 1;
        var pages = Row(plan, "tablet-tools");
        previous = UiKit.Add(pages, "Previous", "tablet-action");
        pageNumber = UiKit.Add(pages, "", "tablet-caption");
        nextPage = UiKit.Add(pages, "Next", "tablet-action");
        root.Add(footer);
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
        gesture.Cancel();
        laidOut = null;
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

    // The maps a scope frames. The plantation needs every rack's summary; without them it shows the neighbours.
    internal static RackMapSummary[] Framed(IReadOnlyList<RackMapSummary> maps, int occupied, TabletScope scope, bool complete) =>
        scope == TabletScope.Rack ? maps.Where(m => m.Rack == occupied).ToArray() :
            VisibleMaps(maps, occupied, scope == TabletScope.Plantation && complete);

    // One step out from the rack, and back.
    internal static TabletScope Wider(TabletScope scope, bool complete) =>
        scope != TabletScope.Rack ? TabletScope.Rack : complete ? TabletScope.Plantation : TabletScope.Neighbours;

    // The first view of a set of racks. A single rack fills the map across its narrow side, up to
    // four times the whole-rack zoom, centred on the player; − or the wider view show all of it. Wider
    // views start whole.
    internal static RackTabletView Opening(TabletScope scope, Rect area, Rect bounds, Vector2 player)
    {
        if (scope != TabletScope.Rack || area.width <= 22 || area.height <= 22 || bounds.width <= 0 || bounds.height <= 0)
            return RackTabletView.Fit(bounds);
        float across = (area.width - 22) / bounds.width, along = (area.height - 22) / bounds.height;
        float zoom = Mathf.Clamp(Mathf.Max(across, along) / Mathf.Min(across, along), RackTabletView.MinZoom, OpeningZoomLimit);
        return new RackTabletView(zoom, player).Clamped(bounds);
    }

    internal const float OpeningZoomLimit = 4;

    // A drag of `moved` panel units carries the map with it: what was under the pointer stays under it.
    internal static RackTabletView Dragged(RackTabletView view, Vector2 moved, Rect area, Rect bounds)
    {
        float s = Mathf.Max(view.Scale(area, bounds), 1e-4f);
        return view.Pan(new Vector2(-moved.x / s, moved.y / s), bounds);
    }

    bool Complete => state.Available == state.RackCount;

    void Fit()
    {
        visible = Framed(state.Summaries, state.Occupied, framing, Complete);
        if (visible.Length == 0) visible = VisibleMaps(state.Summaries, state.Occupied, false);
        // Small crowns first, so the dominant crowns lie on top as they do in the canopy.
        drawOrder = visible.SelectMany(m => m.Crowns).OrderBy(t => t.Radius).ToArray();
        var next = Rect.MinMaxRect(visible.Min(m => m.Bounds.xMin), visible.Min(m => m.Bounds.yMin),
            visible.Max(m => m.Bounds.xMax), visible.Max(m => m.Bounds.yMax));
        // A new mark keeps the view; a different set of racks starts from the opening frame.
        if (next != bounds)
        {
            view = RackTabletView.Fit(next);
            frameOnLayout = true;
            widthBeforeTurn = float.NaN;
        }
        bounds = next;
        view = view.Clamped(bounds);
        if (picked != null && Find(picked) == null) picked = null;
        if (hovered != null && Find(hovered) == null) hovered = null;
    }

    void Frame(TabletScope next)
    {
        if (next == framing) return;
        framing = next;
        Fit();
    }

    readonly bool logFrames = Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") == "1";

    public void Render(in RackHudState next)
    {
        bool changed = state.Summaries != next.Summaries;
        state = next;
        if (state.Expanded) body.FullMap();
        else body.Present(state.Hold, true, GuideLeft);
        if (changed || visible == null) Fit();
        if (!ReferenceEquals(rankedFrom, state.Ranks)) IndexCompetitors();
        bool upright = !state.Expanded && state.Hold == TabletHold.Portrait;
        if (framedUpright.HasValue && framedUpright != upright)
        {
            frameOnLayout = true;
            widthBeforeTurn = canvas.contentRect.width;
        }
        framedUpright = upright;
        // Upright and sideways maps differ in width by hundreds of panel units; wait for the new one.
        bool laidOutAfresh = !(Mathf.Abs(canvas.contentRect.width - widthBeforeTurn) < 50);
        if (frameOnLayout && laidOutAfresh && canvas.contentRect.width > 0 && canvas.contentRect.height > 0)
        {
            view = Opening(framing, canvas.contentRect, bounds, state.Position);
            frameOnLayout = false;
        }
        var staged = state.Summaries.First(m => m.Rack == state.Occupied).Draft;
        int lastPage = Mathf.Max(0, (staged.Count - 1) / PageSize);
        page = Mathf.Min(page, lastPage);
        bool complete = Complete;
        var mouse = Mouse.current;
        var point = mouse == null ? new Vector2(-1, -1) : body.Hit(mouse.position.ReadValue());
        bool pointer = Application.isFocused && mouse != null;
        if (pointer && mouse.leftButton.wasPressedThisFrame)
        {
            if (planTab.worldBound.Contains(point)) showPlan = true;
            else if (inspectTab.worldBound.Contains(point)) showPlan = false;
            else if (showPlan)
            {
                if (page > 0 && previous.worldBound.Contains(point)) page--;
                if (page < lastPage && nextPage.worldBound.Contains(point)) page++;
            }
            else if (scope.worldBound.Contains(point)) Frame(Wider(framing, complete));
            else if (zoomIn.worldBound.Contains(point)) ZoomBy(RackTabletView.WheelStep, null);
            else if (zoomOut.worldBound.Contains(point))
            {
                // At the widest zoom of one rack, − steps out to the wider view.
                if (view.Zoom <= RackTabletView.MinZoom && framing == TabletScope.Rack) Frame(Wider(framing, complete));
                else ZoomBy(1 / RackTabletView.WheelStep, null);
            }
            else if (picked != null && back.worldBound.Contains(point)) picked = null;
            else if (plot.worldBound.Contains(point)) gesture.Press(point);
        }
        if (!showPlan) MapInput(pointer, mouse, point);
        if (logFrames)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_MAP_VIEW {0:F3} {1:F3} {2:F3} {3} {4}",
                view.Centre.x, view.Centre.y, view.Zoom, picked ?? "-", showPlan);
        scope.text = framing == TabletScope.Rack ? "Wider view" : "This rack";
        coverage.text = (framing == TabletScope.Rack ? $"Rack {state.Occupied + 1}" :
                visible.Length == state.RackCount && visible.Length > 1 ? "All racks" :
                "Racks " + string.Join(" and ", visible.Select(m => m.Rack + 1)))
            + $"  ·  ×{view.Zoom:0.0}";
        var d = state.Draft;
        draft.text = $"Draft   Crop {d.Crop} · Habitat {d.Habitat} · Fell {d.Fell}";
        content.style.display = showPlan ? DisplayStyle.None : DisplayStyle.Flex;
        plan.style.display = showPlan ? DisplayStyle.Flex : DisplayStyle.None;
        inspectTab.EnableInClassList("tablet-selected", !showPlan);
        planTab.EnableInClassList("tablet-selected", showPlan);
        if (showPlan)
        {
            entries.text = staged.Count == 0 ? "No marks in this rack yet." :
                string.Join("\n", staged.Skip(page * PageSize).Take(PageSize).Select(t =>
                    RackStand.Name(state.Occupied + 1, t.Id) + "   ·   " + RackInspection.Status(t.Mark)));
            previous.style.opacity = page > 0 ? 1 : .4f;
            nextPage.style.opacity = page < lastPage ? 1 : .4f;
            pageNumber.text = $"{page + 1} / {lastPage + 1}";
            return;
        }
        zoomIn.style.opacity = view.Zoom < RackTabletView.MaxZoom ? 1 : .4f;
        zoomOut.style.opacity = view.Zoom > RackTabletView.MinZoom || framing == TabletScope.Rack ? 1 : .4f;
        Inspect();
        halfKey.style.display = state.Guide.HasSection ? DisplayStyle.Flex : DisplayStyle.None;
        facing.text = RackTabletView.Bearing(state.Heading);
        string focus = FocusCrop();
        PlaceRankBadges(focus);
        PlaceDistances();
        suggestedKey.style.display = state.Suggested?.Count > 0 ? DisplayStyle.Flex : DisplayStyle.None;
        LogLayout();
        // Redraw only when something on the map changed; the canopy is many paths.
        var key = (view.Zoom, view.Centre, canvas.contentRect, state.Position, state.Heading, hovered, picked,
            state.Summaries, state.Ranks, state.Guide.Section, visible, focus, state.Suggested);
        if (!key.Equals(drawn))
        {
            drawn = key;
            canvas.MarkDirtyRepaint();
        }
    }

    void MapInput(bool pointer, Mouse mouse, Vector2 point)
    {
        Rect area = canvas.contentRect;
        bool over = pointer && plot.worldBound.Contains(point);
        var local = canvas.WorldToLocal(point);
        if (pointer && gesture.Held && mouse.leftButton.isPressed)
        {
            if (point.x >= 0)
            {
                var moved = gesture.Hold(point);
                if (moved != Vector2.zero) Move(Dragged(view, moved, area, bounds));
            }
        }
        else if (gesture.Held)
        {
            // Released: a press that never became a drag picks the tree under it (or clears the pick).
            if (gesture.Release() && pointer && over)
            {
                picked = Nearest(local, area);
                if (picked != null && Find(picked) is { } hit) Picked?.Invoke(hit.Tree.Point);
            }
        }
        if (over)
        {
            float wheel = mouse.scroll.ReadValue().y;
            if (wheel != 0) ZoomBy(wheel > 0 ? RackTabletView.WheelStep : 1 / RackTabletView.WheelStep, local);
            string next = gesture.Dragging ? hovered : Nearest(local, area);
            hovered = next;
        }
        else hovered = null;
        // WASD belongs to the walker, including when a map tree is selected.
        var keys = Keyboard.current;
        if (Application.isFocused && keys != null)
        {
            var axis = new Vector2(
                Key(keys.rightArrowKey) - Key(keys.leftArrowKey),
                Key(keys.upArrowKey) - Key(keys.downArrowKey));
            if (axis != Vector2.zero)
            {
                float window = Mathf.Max(bounds.width, bounds.height) / view.Zoom;
                Move(view.Pan(Vector2.ClampMagnitude(axis, 1) * (window * RackTabletView.KeysPerSecond * Time.unscaledDeltaTime), bounds));
            }
        }
    }

    static float Key(UnityEngine.InputSystem.Controls.KeyControl key) => key.isPressed ? 1 : 0;

    void Move(RackTabletView next)
    {
        view = next;
    }

    // Zoom about the pointer, or about the middle of the map for the buttons.
    void ZoomBy(float factor, Vector2? local)
    {
        Rect area = canvas.contentRect;
        var anchor = local.HasValue ? view.Unproject(local.Value, area, bounds) : view.Centre;
        var next = view.ZoomAt(factor, anchor, bounds);
        view = next;
    }

    void IndexCompetitors()
    {
        rankedFrom = state.Ranks;
        competitorRank.Clear();
        if (state.Ranks == null) return;
        foreach (var pair in state.Ranks)
            foreach (var row in pair.Value)
                if (!competitorRank.TryGetValue(row.Id, out var known) || row.Rank < known.Rank)
                    competitorRank[row.Id] = (row.Rank, pair.Key);
    }

    (RackMapSummary Map, RackCrown Tree)? Find(string id)
    {
        foreach (var map in visible)
            foreach (var tree in map.Crowns)
                if (tree.Id == id) return (map, tree);
        return null;
    }

    // The Crop Tree whose ranked competitors get number badges: the one pointed at or picked, then the one
    // whose list is open on the walk, otherwise the one nearest the player in this rack.
    string FocusCrop()
    {
        if (state.Ranks == null) return null;
        foreach (var id in new[] { hovered, picked })
            if (id != null && Find(id) is { } f && f.Tree.Mark == "CropTree" && f.Map.Rack == state.Occupied)
                return id;
        if (state.Competitors != null && state.Ranks.ContainsKey(state.Competitors.CropId)) return state.Competitors.CropId;
        var here = visible.FirstOrDefault(m => m.Rack == state.Occupied);
        return here?.Crowns.Where(t => t.Mark == "CropTree" && state.Ranks.ContainsKey(t.Id))
            .OrderBy(t => (t.Point - state.Position).sqrMagnitude).Select(t => t.Id).FirstOrDefault();
    }

    // The arrow comes first, then paint symbols, then the numbers already placed.
    readonly List<Vector2> occupied = new();
    readonly Vector2?[] rankTrunks = new Vector2?[5], rankCentres = new Vector2?[5];
    const float NumberRadius = 14; // Half the tablet-rank style's diameter.
    static readonly Vector2[] Directions = Enumerable.Range(0, 24)
        .Select(i => new Vector2(Mathf.Cos(i * Mathf.PI / 12), Mathf.Sin(i * Mathf.PI / 12))).ToArray();

    static float ArrowRadius(float scale) => Mathf.Clamp(scale * 1.1f, 9, 19);
    static float NumberSize(float scale) => Mathf.Clamp(scale, 10, NumberRadius);

    internal static void PlaceNumbers(Rect area, float scale, Vector2?[] trunks, List<Vector2> occupied, Vector2?[] centres)
    {
        int symbolCount = occupied.Count;
        for (int i = 0; i < trunks.Length; i++)
        {
            centres[i] = null;
            if (trunks[i] is not Vector2 trunk || !area.Contains(trunk)) continue;
            var point = NumberPosition(area, scale, trunks, i, occupied, symbolCount);
            occupied.Add(point);
            centres[i] = point;
        }
    }

    static Vector2 NumberPosition(Rect area, float scale, Vector2?[] trunks, int index,
        List<Vector2> occupied, int symbolCount)
    {
        Vector2 trunk = trunks[index].Value;
        float radius = NumberSize(scale), paint = BadgeRadius(scale), arrow = ArrowRadius(scale);
        var origin = OnPage(trunk, area, radius);
        var ownMark = OnPage(trunk, area, paint);
        var best = origin;
        float bestCost = float.PositiveInfinity;

        // Start on the trunk. Search outwards only as far as necessary to clear the
        // actual discs. Prefer a position closer to this trunk than any other competitor.
        for (int distance = 0; distance < area.size.magnitude && distance < bestCost; distance += 2)
        {
            foreach (var direction in Directions)
            {
                var point = origin + direction * distance;
                if (point.x < radius || point.y < radius || point.x > area.width - radius || point.y > area.height - radius)
                    continue;
                float offset = Vector2.Distance(point, trunk);
                float nearest = float.PositiveInfinity;
                bool clear = true;
                for (int j = 0; j < occupied.Count; j++)
                {
                    float gap = Vector2.Distance(point, occupied[j]);
                    float other = j == 0 ? arrow : j < symbolCount ? paint : radius;
                    if (gap < radius + other + 1)
                    {
                        clear = false;
                        break;
                    }
                    if (j > 0 && j < symbolCount && occupied[j] != ownMark) nearest = Mathf.Min(nearest, gap);
                }
                if (!clear) continue;
                for (int j = 0; j < trunks.Length; j++)
                    if (j != index && trunks[j] is Vector2 neighbour)
                        nearest = Mathf.Min(nearest, Vector2.Distance(point, neighbour));

                // At whole-stand scale there may be no clear space on this tree's side
                // of the halfway line. Keep the nearest clear alternative and draw a link.
                float cost = distance + 2 * Mathf.Max(0, offset + 5 - nearest);
                if (cost >= bestCost) continue;
                best = point;
                bestCost = cost;
                if (cost == distance) return point;
            }
        }
        return best;
    }

    // Keep each symbol on its trunk. At small scales, the crown itself can span several neighbours.
    static float Marker(float radius, float factor, float scale) =>
        Mathf.Min(RackMapInk.OnGlass(radius, factor, scale), Mathf.Max(6, scale * .98f));

    // At whole-rack scale the centres of adjacent marks can be only two metres apart.
    static float BadgeRadius(float scale) =>
        Mathf.Min(Mathf.Max(9, SymbolSize(scale)) + 3.5f, Mathf.Max(6, scale * .85f));

    // Keep the entire glyph just inside the plot even if its halo crosses an edge.
    static Vector2 OnPage(Vector2 centre, Rect area, float radius) => new(
        Mathf.Clamp(centre.x, radius + 1, area.width - radius - 1),
        Mathf.Clamp(centre.y, radius + 1, area.height - radius - 1));

    bool Clear(Vector2 centre, float radius)
    {
        for (int i = 0; i < occupied.Count; i++)
            if (Vector2.Distance(centre, occupied[i]) < radius + (i == 0 ? 21 : 16)) return false;
        return true;
    }

    void PlaceRankBadges(string crop)
    {
        Rect area = canvas.contentRect;
        float scale = view.Scale(area, bounds);
        occupied.Clear();
        occupied.Add(view.Project(state.Position, area, bounds));
        foreach (var tree in drawOrder)
        {
            if (string.IsNullOrEmpty(tree.Mark)) continue;
            var centre = view.Project(tree.Point, area, bounds);
            if (area.Contains(centre)) occupied.Add(OnPage(centre, area, BadgeRadius(scale)));
        }
        IReadOnlyList<RackRank> rows = null;
        if (crop != null) state.Ranks.TryGetValue(crop, out rows);
        rankedTitle.text = crop == null ? "" : rows == null ? "Competitors still being ranked" :
            rows.Count == 0 ? "No ranked competitors" : "Competitors · " + RackStand.Name(state.Occupied + 1, crop);
        for (int i = 0; i < rankBadges.Length; i++)
        {
            rankTrunks[i] = null;
            var label = rankBadges[i];
            bool shown = rows != null && i < rows.Count;
            numbers[i].parent.style.display = shown ? DisplayStyle.Flex : DisplayStyle.None;
            if (!shown) continue;
            var row = rows[i];
            RackMapInk.Number(numbers[i], row.Rank);
            RackMapInk.Number(label, row.Rank);
            var found = Find(row.Id);
            names[i].text = found.HasValue ? RackStand.Name(found.Value.Map.Rack + 1, row.Id) :
                RackStand.Name(0, row.Id).Replace("Rack 0 · ", "");
            if (found.HasValue) rankTrunks[i] = view.Project(found.Value.Tree.Point, area, bounds);
        }

        PlaceNumbers(area, scale, rankTrunks, occupied, rankCentres);
        for (int i = 0; i < rankBadges.Length; i++)
        {
            var label = rankBadges[i];
            label.style.display = rankCentres[i].HasValue ? DisplayStyle.Flex : DisplayStyle.None;
            if (rankCentres[i] is not Vector2 point) continue;
            label.style.scale = new Scale(Vector3.one * (NumberSize(scale) / NumberRadius));
            label.style.left = point.x - NumberRadius + canvas.layout.x;
            label.style.top = point.y - NumberRadius + canvas.layout.y;
        }
    }

    // A tag every 10 m up the left edge, held inside the glass when the map is zoomed in.
    void PlaceDistances()
    {
        Rect area = canvas.contentRect;
        for (int i = 0; i < distances.Length; i++)
        {
            float metres = i * 10;
            var at = view.Project(new Vector2(bounds.xMin, bounds.yMin + metres), area, bounds);
            bool shown = area.width > 0 && metres <= bounds.height + .01f && at.y > 14 && at.y < area.height - 14;
            float left = Mathf.Max(2, at.x - 58);
            shown &= left + 58 < area.width && Clear(new Vector2(left + 29, at.y), 30);
            distances[i].style.display = shown ? DisplayStyle.Flex : DisplayStyle.None;
            if (!shown) continue;
            distances[i].text = FormattableString.Invariant($"{metres:0} m");
            distances[i].style.left = left + canvas.layout.x;
            distances[i].style.top = at.y - 13 + canvas.layout.y;
        }
    }

    // A record of the map's share of the page in each hold and size, for checking the layout in a player.
    void LogLayout()
    {
        var page = body.Root.layout;
        var map = plot.layout;
        if (!(map.width > 0) || !(page.width > 0)) return;
        string line = FormattableString.Invariant(
            $"CCF_TABLET_LAYOUT hold={state.Hold} expanded={state.Expanded} page={page.width:0}x{page.height:0} map={map.width:0}x{map.height:0} share={map.width * map.height / (page.width * page.height):0.00} glass={body.GlassPixels.x:0}x{body.GlassPixels.y:0} screen={Screen.width}x{Screen.height}");
        if (line == laidOut) return;
        laidOut = line;
        Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "{0}", line);
    }

    void Inspect()
    {
        string shown = hovered ?? picked;
        back.style.display = picked == null ? DisplayStyle.None : DisplayStyle.Flex;
        bool showForm = state.Expanded;
        // Reserve the same two lines below the map for hover, pick and aim.
        form.style.display = showForm ? DisplayStyle.Flex : DisplayStyle.None;
        form.text = shown == null && state.Form != null ? state.Form :
            "Click a crown to keep its details. Drag or use the arrow keys to pan.";
        if (shown != null && Find(shown) is { } found)
        {
            var (map, tree) = found;
            selection.text = shown == picked ? "MAP PICK" : "ON THE MAP";
            facts.text = RackStand.Name(map.Rack + 1, tree.Id);
            badge.text = RackStand.Species(tree.Species) + " · " + RackInspection.Status(tree.Mark);
            if (tree.Dbh > 0) badge.text += FormattableString.Invariant($"\nDBH {tree.Dbh:F1} cm");
            if (map.Rack == state.Occupied && competitorRank.TryGetValue(tree.Id, out var competitor))
                badge.text += $"\nCompetitor {competitor.Rank} of {RackStand.Name(map.Rack + 1, competitor.Crop)}";
            return;
        }
        selection.text = "IN SIGHT";
        facts.text = state.Name ?? "Stand map";
        badge.text = state.Name == null ? "Point at a tree on the map." :
            state.Species + " · " + (state.Badge ?? "No mark") + "\n" + state.Details;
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

    // Marker sizes in panel units for a map scale (panel units per metre). They never shrink below
    // a size that reads at 1280x720, and never swamp a crown when zoomed in.
    internal static float RingRadius(float scale) => Mathf.Clamp(scale * .95f, 11, 26);
    internal static float SymbolSize(float scale) => Mathf.Clamp(scale * .48f, 6.5f, 12);
    internal static bool Chipped(string mark) => !string.IsNullOrEmpty(mark) && mark != "CropTree";

    static int Seed(string id)
    {
        unchecked
        {
            int h = 17;
            foreach (char c in id) h = h * 31 + c;
            return h & 0x7fffffff;
        }
    }

    // Drawn from the ground up in the Woodland Map's order: floor, crowns, rack edges, then marks,
    // with the tree in question on top. RackMapInk holds the colours and where they come from.
    void Draw(MeshGenerationContext ctx)
    {
        var p = ctx.painter2D;
        Rect area = canvas.contentRect;
        if (visible == null || view.Scale(area, bounds) <= 0) return;
        float scale = view.Scale(area, bounds);
        Vector2 Project(Vector2 point) => view.Project(point, area, bounds);
        Color gold = new Color32(247, 217, 131, 255);
        Vector2[] Corners(Rect r)
        {
            var a = Project(r.min);
            var b = Project(r.max);
            return new[] { a, new Vector2(a.x, b.y), b, new Vector2(b.x, a.y), a };
        }
        // Bare brown earth between the crowns, darker in a rack the player is not in.
        foreach (var map in visible)
            RackInk.Stroke(p, map.Rack == state.Occupied ? new Color32(58, 43, 29, 255) : new Color32(38, 31, 23, 255), 0,
                Corners(map.Bounds).Take(4).ToArray());
        // Crowns at their real size, shaded by species with a little variety, each with a dark rim and
        // a soft shadow so neighbours stay separate where they overlap.
        foreach (var tree in drawOrder)
        {
            float r = Mathf.Max(2.5f, tree.Radius * scale);
            RackInk.Disc(p, Project(tree.Point) + new Vector2(.2f, .26f) * r, r, new Color32(3, 12, 8, 150));
        }
        foreach (var tree in drawOrder)
        {
            float r = Mathf.Max(2.5f, tree.Radius * scale);
            RackInk.TabletCrown(p, Project(tree.Point), r, tree.Species, Seed(tree.Id));
            // A tree to be felled turns golden, as its crown does on the Woodland Map.
            if (tree.Mark is "PendingFell") RackInk.Disc(p, Project(tree.Point), r * .9f, new Color(.93f, .78f, .3f, .3f));
        }
        // Rack edges: thin and pale. The rack in use is clear, the others step back.
        foreach (var map in visible.OrderBy(m => m.Rack == state.Occupied))
        {
            bool here = map.Rack == state.Occupied;
            var line = Corners(map.Bounds);
            RackInk.Stroke(p, new Color32(8, 14, 12, 170), here ? 6 : 4, line);
            Color edge = here ? RackMapInk.ActiveRack : RackMapInk.OtherRack;
            edge.a = here ? .95f : .55f;
            RackInk.Stroke(p, edge, here ? 2.6f : 1.8f, line);
            if (!here) continue;
            for (float z = 10; z < map.Bounds.height; z += 10)
            {
                var tick = Project(new Vector2(map.Bounds.xMin, map.Bounds.yMin + z));
                RackInk.Stroke(p, edge, 2.6f, tick, tick + Vector2.right * 12);
            }
        }
        // The section the guide is asking about.
        if (state.Guide.HasSection)
        {
            var a = Project(state.Guide.Section.min);
            var b = Project(state.Guide.Section.max);
            var box = Rect.MinMaxRect(Mathf.Min(a.x, b.x), Mathf.Min(a.y, b.y), Mathf.Max(a.x, b.x), Mathf.Max(a.y, b.y));
            RackInk.Stroke(p, new Color(1, .84f, .48f, .05f), 0, box.min, new Vector2(box.xMin, box.yMax), box.max, new Vector2(box.xMax, box.yMin));
            RackInk.Dashed(p, RackMapInk.Tag, 8, box, 15, 8);
            RackInk.Dashed(p, gold, 4, box, 15, 8);
        }
        // Selection brackets sit behind the symbols so a pick cannot cross out a letter or the arrow.
        foreach (var (id, width) in new[] { (picked, 4f), (hovered, 2.5f) })
            if (id != null && Find(id) is { } found)
                RackMapInk.Brackets(p, Project(found.Tree.Point),
                    RackMapInk.OnGlass(found.Tree.Radius, RackMapInk.BracketScale, scale), width);
        // The way the player faces, as a soft cone under every mark so it washes none of them out.
        var at = Project(state.Position);
        var d = RackTabletView.Arrow(state.Heading);
        var side = new Vector2(-d.y, d.x);
        float arrow = ArrowRadius(scale);
        RackInk.Stroke(p, new Color(1, .84f, .48f, .3f), 0, at,
            at + (d * 4.7f + side * 3) * arrow, at + (d * 4.7f - side * 3) * arrow);
        // The engine's Crop Candidates still to look at in that section, quieter than any mark.
        if (state.Suggested != null)
            foreach (var id in state.Suggested)
                if (Find(id) is { } hint)
                    RackMapInk.Solid(p, Project(hint.Tree.Point),
                        Marker(hint.Tree.Radius, RackMapInk.CandidateScale, scale), RackMapInk.CandidateAmber, 2);
        // Removals first and Crop Trees last, so the trees that stay stand out.
        var marked = visible.SelectMany(m => m.Crowns).Where(t => !string.IsNullOrEmpty(t.Mark))
            .OrderBy(t => t.Mark switch { "CropTree" => 2, "HabitatTree" => 1, _ => 0 }).ToArray();
        foreach (var tree in marked)
        {
            var c = Project(tree.Point);
            float Size(float factor) => Marker(tree.Radius, factor, scale);
            switch (tree.Mark)
            {
                case "CropTree": RackMapInk.Crop(p, c, Size(RackMapInk.CropScale)); break;
                case "HabitatTree": RackMapInk.Solid(p, c, Size(RackMapInk.HabitatScale), RackMapInk.HabitatGreen); break;
                case "ApprovedFell": RackMapInk.Solid(p, c, Size(RackMapInk.FellScale), RackMapInk.ApprovedBlue); break;
                default: RackMapInk.Dashed(p, c, Size(RackMapInk.FellScale), RackMapInk.PendingAmber); break;
            }
        }
        // The competitors of the Crop Tree in question; their numbers are labels over the drawing.
        string focus = FocusCrop();
        if (focus != null && state.Ranks.TryGetValue(focus, out var competitors))
            foreach (var row in competitors)
                if (Find(row.Id) is { } rival && string.IsNullOrEmpty(rival.Tree.Mark))
                    RackMapInk.Dotted(p, Project(rival.Tree.Point),
                        Marker(rival.Tree.Radius, RackMapInk.CompetitorScale, scale), RackMapInk.Neutral);
        // A displaced number points back to its trunk. Draw under the paint and arrow.
        for (int i = 0; i < rankCentres.Length; i++)
        {
            if (rankCentres[i] is not Vector2 point || rankTrunks[i] is not Vector2 trunk ||
                Vector2.Distance(point, trunk) <= NumberSize(scale)) continue;
            RackInk.Stroke(p, RackMapInk.Rim, 5, point, trunk);
            RackInk.Stroke(p, RackMapInk.Neutral, 2, point, trunk);
        }
        // Each mark can be read without colour, including the C at the centre of a Crop Tree.
        float radius = BadgeRadius(scale);
        foreach (var tree in marked)
        {
            var c = Project(tree.Point);
            if (!area.Contains(c)) continue;
            c = OnPage(c, area, radius);
            if (!Chipped(tree.Mark)) RackMapInk.CropBadge(p, c, radius);
            else if (tree.Mark == "HabitatTree") RackMapInk.HabitatBadge(p, c, radius);
            else
            {
                RackInk.Disc(p, c, radius, RackMapInk.Tag);
                RackMapInk.Slashes(p, c, radius * .8f);
            }
        }
        // The player: a gold arrow on a dark chip, pointing the way they face.
        RackInk.Disc(p, at, arrow, new Color32(23, 19, 15, 235));
        RackInk.Disc(p, at, arrow, gold, 2);
        RackInk.Stroke(p, gold, 0, at + d * (.85f * arrow), at + (side * .62f - d * .58f) * arrow,
            at - d * (.21f * arrow), at - (side * .62f + d * .58f) * arrow);
    }
}
