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
    public bool Right { get; private set; }

    public void Press(Vector2 point, bool right = false)
    {
        Right = right;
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

// What the pointer names on the map, and which Crop Tree's competitors the map ranks. Pointing never changes
// the ranked Crop Tree: if it did, pointing at a badge whose tree is itself a Crop Tree would replace the badges
// under a still pointer, and the next frame could point at another tree. A click picks; until the pointer then
// moves a few units it names nothing new, so a badge that the new pick brings under it does not take the card.
internal sealed class MapPointer
{
    public string Hovered { get; private set; }
    public string Picked { get; private set; }
    Vector2? clickedAt;

    // The tree under the pointer this frame, or null.
    public void Point(string under, Vector2 at)
    {
        if (clickedAt is Vector2 click && Vector2.Distance(click, at) <= MapGesture.DragStart)
        {
            Hovered = null;
            return;
        }
        clickedAt = null;
        Hovered = under;
    }

    public void Click(string under, Vector2 at)
    {
        Picked = under;
        Hovered = null;
        clickedAt = at;
    }

    public void Away()
    {
        Hovered = null;
        clickedAt = null;
    }

    public void ClearPick() => Picked = null;

    public void Reset()
    {
        Picked = Hovered = null;
        clickedAt = null;
    }

    // Forget a tree the map no longer shows.
    public void Keep(Predicate<string> shown)
    {
        if (Picked != null && !shown(Picked)) Picked = null;
        if (Hovered != null && !shown(Hovered)) Hovered = null;
    }

    // The Crop Tree whose ranked competitors get badges: the picked tree if it is a ranked Crop Tree here,
    // otherwise `fallback` (the one whose list is open on the walk, or the one nearest the player).
    public string Focus(Predicate<string> rankedCropHere, Func<string> fallback) =>
        Picked != null && rankedCropHere(Picked) ? Picked : fallback();
}

// This screen receives display summaries only. A map pick is local to the
// tablet and can never become a physics target or a proposal.
//
// The stand map is the tablet's main content, drawn north up like the Woodland Map, with the 2D game's
// own crown pictures over the bare floor. It opens on the rack the player is in; "Wider view" (or − at
// the widest zoom) shows the neighbouring rack or the whole plantation. While the tablet is raised with
// the cursor free: the wheel zooms about the pointer, a drag or arrow keys pan, and pointing at a
// crown or a competitor badge shows that tree on the right of the page (a click keeps it, and a click on a
// Crop Tree badges its own competitors). Zoom and pan stay inside the racks.
internal sealed class RackTablet
{
    internal const TabletScope OpeningScope = TabletScope.Rack;

    readonly RackTabletBody body = new();
    public RenderTexture ScreenImage => body.ScreenImage;
    readonly VisualElement plot, ground, grain, crowns, canvas, content, plan, mapTools, northPill;
    readonly Label inspectTab, planTab, entries, previous, nextPage, pageNumber;
    bool showPlan;
    int page;
    const int PageSize = 5;
    readonly Label coverage, zoomLabel, scope, zoomOut, zoomIn, draftCounts, facing;
    readonly TabletCard card;
    readonly VisualElement halfKey, suggestedKey;
    readonly RackFieldTag[] tags = new RackFieldTag[5];
    readonly Label[] distances = new Label[12];
    RackHudState state;
    RackMapSummary[] visible;
    RackCrown[] drawOrder = Array.Empty<RackCrown>();
    Rect bounds;
    RackTabletView view;
    readonly MapPointer pointing = new();
    // The Crop Tree the map ranks this frame, worked out once so the badges, rings, lines and list all agree.
    string focused;
    TabletScope framing = OpeningScope;
    MapGesture gesture;
    // Choose the initial scale after layout. Expanding or rotating the same
    // map keeps the player's centre, zoom and selection.
    bool frameOnLayout;
    // The engine's best (lowest) rank for each competitor of a Crop Tree in this rack.
    object rankedFrom;
    readonly Dictionary<string, (int Rank, string Crop)> competitorRank = new();
    object drawn, grounded, placedFor;
    string laidOut, fitLogged;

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
        Text(header, "Field Tablet", "tablet-title");
        inspectTab = Text(header, "Inspect", "tablet-tab");
        planTab = Text(header, "Work Plan", "tablet-tab");
        Row(header, "tablet-gap");
        RackWalkHud.Prompt(Row(header, "tablet-lower"), "[T] / [Esc] Lower");
        content = Row(root, "tablet-content");
        var map = Row(content, "tablet-map");
        plot = Row(map, "tablet-plot");
        // Floor, grain, crowns, then marks: each on its own layer, so the drawing order never depends
        // on how one element mixes pictures and vector strokes. The plot's overflow clip trims them all.
        ground = Layer(DrawGround);
        grain = Layer(DrawGrain);
        crowns = Layer(DrawCrowns);
        canvas = Layer(Draw);
        for (int i = 0; i < tags.Length; i++)
        {
            tags[i] = new RackFieldTag();
            tags[i].AddToClassList("tablet-map-tag");
            plot.Add(tags[i]);
        }
        // Distance along the rack, as the Woodland Map's edge tags show it.
        for (int i = 0; i < distances.Length; i++)
        {
            distances[i] = Text(plot, "", "tablet-distance");
            distances[i].pickingMode = PickingMode.Ignore;
        }
        // The map's controls float on it in two pills, so the map keeps the whole column.
        mapTools = Row(plot, "tablet-pill", "tablet-tools-pill");
        coverage = Text(mapTools, "", "tablet-pill-text");
        zoomLabel = Text(mapTools, "", "tablet-pill-gold");
        scope = Text(mapTools, "", "tablet-pill-button");
        zoomOut = Text(mapTools, "−", "tablet-pill-button", "tablet-zoom");
        zoomIn = Text(mapTools, "+", "tablet-pill-button", "tablet-zoom");
        northPill = Row(plot, "tablet-pill", "tablet-north");
        Text(northPill, "N", "tablet-pill-text");
        var arrow = Row(northPill, "tablet-north-arrow");
        arrow.generateVisualContent += ctx =>
        {
            var r = arrow.contentRect;
            var c = r.center;
            float s = Mathf.Min(r.width, r.height) / 2;
            var d = RackTabletView.North;
            var side = new Vector2(-d.y, d.x);
            RackInk.Stroke(ctx.painter2D, RackMapInk.TagText, 0, c + d * s, c - d * s * .7f + side * s * .8f, c - d * s * .7f - side * s * .8f);
        };
        var key = Row(map, "tablet-key");
        foreach (var (kind, text) in new[] { ("Crop", "Crop"), ("Habitat", "Habitat"), ("Fell", "Fell"),
            ("Competitor", "Competitors"), ("Half", "Active half"), ("Candidate", "Suggested") })
        {
            var entry = Row(key, "tablet-key-entry");
            var icon = Row(entry, "tablet-key-icon");
            icon.generateVisualContent += ctx => RackMapInk.Key(ctx.painter2D, icon.contentRect, kind);
            Text(entry, text, "tablet-key-text");
            if (kind == "Candidate") suggestedKey = entry;
            if (kind == "Half") halfKey = entry;
        }
        card = new TabletCard(Row(content, "tablet-card"));
        plan = Row(root, "tablet-page");
        Text(plan, "Draft marks", "tablet-page-title");
        entries = Text(plan, "", "tablet-entries");
        entries.style.flexGrow = 1;
        var pages = Row(plan, "tablet-pages");
        previous = Text(pages, "Previous", "tablet-pill-button", "tablet-page-button");
        pageNumber = Text(pages, "", "tablet-page-number");
        nextPage = Text(pages, "Next", "tablet-pill-button", "tablet-page-button");
        var footer = Row(root, "tablet-footer");
        var draftLine = Row(footer, "tablet-draft");
        Text(draftLine, "Draft", "tablet-muted");
        draftCounts = Text(draftLine, "", "tablet-strong");
        facing = Text(footer, "", "tablet-muted");
    }

    static VisualElement Row(VisualElement parent, params string[] style)
    {
        var row = UiKit.Box(style);
        parent.Add(row);
        return row;
    }

    static Label Text(VisualElement parent, string value, params string[] style)
    {
        var label = UiKit.Add(parent, value, style);
        label.enableRichText = false;
        return label;
    }

    VisualElement Layer(Action<MeshGenerationContext> draw)
    {
        var layer = new VisualElement { pickingMode = PickingMode.Ignore };
        layer.AddToClassList("tablet-layer");
        plot.Add(layer);
        layer.generateVisualContent += draw;
        return layer;
    }

    public void Hide()
    {
        pointing.Reset();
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

    // The tool and north pills sit over the top of the map (9 units down, 30 tall in WalkOverlays.uss).
    // The map is fitted and centred in the part below them, so at the whole-map zoom every rack and its
    // marks are clear of the pills. Zoomed in, the map may still pass under them.
    internal const float PillBand = 44;
    internal static Rect UnderPills(Rect plot) => plot.height > PillBand + 44
        ? Rect.MinMaxRect(plot.xMin, plot.yMin + PillBand, plot.xMax, plot.yMax)
        : plot;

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
        // Short trees first, so the taller crowns lie on top as they do in the canopy.
        drawOrder = visible.SelectMany(m => m.Crowns).OrderBy(t => t.Height > 0 ? t.Height : t.Radius * 6).ThenBy(t => t.Radius).ToArray();
        var next = Rect.MinMaxRect(visible.Min(m => m.Bounds.xMin), visible.Min(m => m.Bounds.yMin),
            visible.Max(m => m.Bounds.xMax), visible.Max(m => m.Bounds.yMax));
        // A new mark keeps the view; a different set of racks starts from the opening frame.
        if (next != bounds)
        {
            view = RackTabletView.Fit(next);
            frameOnLayout = true;
        }
        bounds = next;
        view = view.Clamped(bounds);
        pointing.Keep(id => Find(id) != null);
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
        // Before this frame changes any text, so the texts and the layout checked belong together.
        LogFit();
        bool changed = state.Summaries != next.Summaries || state.Occupied != next.Occupied;
        if (state.Occupied != next.Occupied) { page = 0; gesture.Cancel(); }
        state = next;
        if (state.Expanded) body.FullMap();
        else body.Present(state.Hold, true, GuideLeft);
        if (changed) state.Waypoint.Check(state.Summaries);
        if (changed || visible == null) Fit();
        if (!ReferenceEquals(rankedFrom, state.Ranks)) IndexCompetitors();
        if (frameOnLayout && canvas.contentRect.width > 0 && canvas.contentRect.height > 0)
        {
            view = Opening(framing, UnderPills(canvas.contentRect), bounds, state.Position);
            frameOnLayout = false;
        }
        var staged = state.Summaries.First(m => m.Rack == state.Occupied).Draft;
        int lastPage = state.PartialRack ? 0 : Mathf.Max(0, (staged.Count - 1) / PageSize);
        page = Mathf.Min(page, lastPage);
        bool complete = Complete;
        var mouse = Mouse.current;
        var point = mouse == null ? new Vector2(-1, -1) : body.Hit(mouse.position.ReadValue());
        bool pointer = state.Free && Application.isFocused && mouse != null;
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
            else if (pointing.Picked != null && card.Clear.worldBound.Contains(point))
            {
                pointing.ClearPick();
                state.Waypoint.Clear();
            }
            else if (OverMap(point)) gesture.Press(point);
        }
        if (!showPlan && pointer && mouse.rightButton.wasPressedThisFrame && OverMap(point))
            gesture.Press(point, right: true);
        if (!showPlan) MapInput(pointer, mouse, point);
        else gesture.Cancel();
        if (logFrames)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_TABLET_PIN {0} {1}", state.Waypoint.Id ?? "-", state.TabletHelp);
        if (logFrames)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_MAP_VIEW {0:F3} {1:F3} {2:F3} {3} {4}",
                view.Centre.x, view.Centre.y, view.Zoom, pointing.Picked ?? "-", showPlan);
        scope.text = framing == TabletScope.Rack ? "Wider view" : "This rack";
        bool partial = visible.Any(m => m.Partial);
        coverage.text = framing == TabletScope.Rack ? $"Rack {state.Occupied + 1}" + (partial ? " · Partial" : "") :
            partial ? "Partial map" :
            visible.Length == state.RackCount && visible.Length > 1 ? "All racks" :
            "Racks " + string.Join(" and ", visible.Select(m => m.Rack + 1));
        zoomLabel.text = FormattableString.Invariant($"×{view.Zoom:0.0}");
        var d = state.Draft;
        draftCounts.text = state.PartialRack ? "Marks unavailable" : $"Crop {d.Crop} · Habitat {d.Habitat} · Fell {d.Fell}";
        facing.text = partial && !showPlan ? "Stripes · trees not fully loaded" : RackTabletView.Bearing(state.Heading) + " · Read only";
        content.style.display = showPlan ? DisplayStyle.None : DisplayStyle.Flex;
        plan.style.display = showPlan ? DisplayStyle.Flex : DisplayStyle.None;
        inspectTab.EnableInClassList("tablet-selected", !showPlan);
        planTab.EnableInClassList("tablet-selected", showPlan);
        if (showPlan)
        {
            entries.text = state.PartialRack ?
                $"Rack {state.Occupied + 1} is not fully loaded in this walk. Start a walk there to see all its marks." :
                staged.Count == 0 ? "No marks in this rack yet." :
                string.Join("\n", staged.Skip(page * PageSize).Take(PageSize).Select(t =>
                    RackStand.Name(state.Occupied + 1, t.Id) + "  ·  " + RackInspection.Status(t.Mark)));
            previous.style.opacity = page > 0 ? 1 : .4f;
            nextPage.style.opacity = page < lastPage ? 1 : .4f;
            pageNumber.text = $"{page + 1} / {lastPage + 1}";
            return;
        }
        zoomIn.style.opacity = view.Zoom < RackTabletView.MaxZoom ? 1 : .4f;
        zoomOut.style.opacity = view.Zoom > RackTabletView.MinZoom || framing == TabletScope.Rack ? 1 : .4f;
        halfKey.style.display = state.Guide.HasSection ? DisplayStyle.Flex : DisplayStyle.None;
        suggestedKey.style.display = state.Suggested?.Count > 0 ? DisplayStyle.Flex : DisplayStyle.None;
        string focus = focused = FocusCrop();
        PlaceTags(focus);
        PlaceDistances();
        ShowCard(focus);
        LogLayout();
        // Redraw only when something on the map changed; the canopy is many pictures.
        var floorKey = (view.Zoom, view.Centre, canvas.contentRect, visible, state.Summaries);
        if (!floorKey.Equals(grounded))
        {
            grounded = floorKey;
            ground.MarkDirtyRepaint();
            grain.MarkDirtyRepaint();
            crowns.MarkDirtyRepaint();
        }
        var key = (view.Zoom, view.Centre, canvas.contentRect, state.Position, state.Heading, pointing.Hovered, pointing.Picked, state.Waypoint.Id,
            state.Summaries, state.Ranks, state.Guide.Section, visible, focus, state.Suggested);
        if (!key.Equals(drawn))
        {
            drawn = key;
            canvas.MarkDirtyRepaint();
        }
    }

    // The plot, less the two pills that float on it.
    bool OverMap(Vector2 point) => plot.worldBound.Contains(point) && !mapTools.worldBound.Contains(point) && !northPill.worldBound.Contains(point);

    void MapInput(bool pointer, Mouse mouse, Vector2 point)
    {
        Rect area = canvas.contentRect, mapArea = UnderPills(area);
        bool over = pointer && OverMap(point);
        var local = canvas.WorldToLocal(point);
        if (pointer && gesture.Held && (gesture.Right ? mouse.rightButton : mouse.leftButton).isPressed)
        {
            if (point.x >= 0)
            {
                var moved = gesture.Hold(point);
                if (moved != Vector2.zero) Move(Dragged(view, moved, mapArea, bounds));
            }
        }
        else if (gesture.Held)
        {
            // Released: a press that never became a drag picks the tree under it (or clears the pick).
            // The final movement and release may arrive in the same frame.
            if (pointer) gesture.Hold(point);
            if (gesture.Release() && pointer && over)
            {
                pointing.Click(Nearest(local, area), point);
                if (pointing.Picked != null && Find(pointing.Picked) is { } hit)
                {
                    state.Waypoint.Set(hit.Map.Rack, hit.Tree);
                    Picked?.Invoke(hit.Tree.Point);
                }
            }
        }
        if (over)
        {
            float wheel = mouse.scroll.ReadValue().y;
            if (wheel != 0) ZoomBy(wheel > 0 ? RackTabletView.WheelStep : 1 / RackTabletView.WheelStep, local);
            if (!gesture.Dragging) pointing.Point(Nearest(local, area), point);
        }
        else pointing.Away();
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
        Rect area = canvas.contentRect, mapArea = UnderPills(area);
        var anchor = local.HasValue ? view.Unproject(local.Value, mapArea, bounds) : view.Centre;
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
        if (id == null) return null;
        foreach (var map in visible)
            foreach (var tree in map.Crowns)
                if (tree.Id == id) return (map, tree);
        return null;
    }

    // Any rack's summary, shown or not: a competitor list can name a tree in the rack next door.
    (RackMapSummary Map, RackCrown Tree)? FindAnywhere(string id)
    {
        if (Find(id) is { } shown) return shown;
        foreach (var map in state.Summaries)
            foreach (var tree in map.Crowns)
                if (tree.Id == id) return (map, tree);
        return null;
    }

    // The Crop Tree whose ranked competitors get badges: the one picked, then the one whose list is open on
    // the walk, otherwise the one nearest the player in this rack. Pointing alone never changes it (MapPointer).
    string FocusCrop()
    {
        if (state.Ranks == null) return null;
        return pointing.Focus(id => Find(id) is { } f && f.Tree.Mark == "CropTree" && f.Map.Rack == state.Occupied, () =>
        {
            if (state.Competitors != null && state.Ranks.ContainsKey(state.Competitors.CropId)) return state.Competitors.CropId;
            var here = visible.FirstOrDefault(m => m.Rack == state.Occupied);
            return here?.Crowns.Where(t => t.Mark == "CropTree" && state.Ranks.ContainsKey(t.Id))
                .OrderBy(t => (t.Point - state.Position).sqrMagnitude).Select(t => t.Id).FirstOrDefault();
        });
    }

    // ---- Competitor badges on the map -----------------------------------------------------------------------
    readonly Vector2?[] rankTrunks = new Vector2?[5];
    readonly Rect?[] tagBoxes = new Rect?[5];
    readonly string[] tagIds = new string[5];
    readonly Vector2[] tagSizes = new Vector2[5];
    readonly List<(Vector2 Centre, float Radius)> discs = new();
    readonly List<Rect> blocks = new();
    static readonly Vector2[] Directions = Enumerable.Range(0, 24)
        .Select(i => new Vector2(Mathf.Cos(i * Mathf.PI / 12), Mathf.Sin(i * Mathf.PI / 12))).ToArray();

    internal static float ArrowRadius(float scale) => Mathf.Clamp(scale * 1.1f, 9, 15);
    // The C, H and Fell badges at a trunk: 15 of the 2D map's units across at full size.
    internal static float BadgeRadius(float scale) => Mathf.Clamp(scale * .55f, 6, 11.7f);
    // A badge on the map is 26 drawing units high in the 2D game; here it shrinks a little when zoomed out.
    internal static float TagHeight(float scale) => Mathf.Clamp(14 + scale * .45f, 18, 22);

    static float Gap(Rect r, Vector2 p) => Vector2.Distance(p, new Vector2(Mathf.Clamp(p.x, r.xMin, r.xMax), Mathf.Clamp(p.y, r.yMin, r.yMax)));

    // Places each visible competitor's badge beside its own trunk: never over a trunk, the arrow, a paint
    // badge, a pill or an earlier badge, inside the map, and nearer its own trunk than any other competitor's
    // where the space allows. A trunk off the map gets no badge; a trunk on it always gets one.
    internal static void PlaceTags(Rect area, Vector2?[] trunks, Vector2[] sizes, IReadOnlyList<(Vector2 Centre, float Radius)> discs,
        IReadOnlyList<Rect> blocks, Rect?[] boxes)
    {
        var placed = new List<Rect>();
        for (int i = 0; i < trunks.Length; i++)
        {
            boxes[i] = null;
            if (trunks[i] is not Vector2 trunk || !area.Contains(trunk)) continue;
            var box = TagPosition(area, trunks, i, sizes[i], discs, blocks, placed);
            placed.Add(box);
            boxes[i] = box;
        }
    }

    static Rect TagPosition(Rect area, Vector2?[] trunks, int index, Vector2 size, IReadOnlyList<(Vector2 Centre, float Radius)> discs,
        IReadOnlyList<Rect> blocks, List<Rect> placed)
    {
        Vector2 trunk = trunks[index].Value;
        Rect Around(Vector2 c) => new(c - size / 2, size);
        Rect fallback = Around(new Vector2(Mathf.Clamp(trunk.x + size.x / 2 + 4, size.x / 2 + 1, area.width - size.x / 2 - 1),
            Mathf.Clamp(trunk.y, size.y / 2 + 1, area.height - size.y / 2 - 1)));
        Rect best = fallback;
        float bestCost = float.PositiveInfinity;
        for (float distance = 0; distance < area.size.magnitude && distance < bestCost; distance += 2)
        {
            // At no distance every direction gives the same box, so it is tried once.
            for (int k = 0; k < (distance == 0 ? 1 : Directions.Length); k++)
            {
                var box = Around(trunk + Directions[k] * distance);
                if (box.xMin < 1 || box.yMin < 1 || box.xMax > area.width - 1 || box.yMax > area.height - 1) continue;
                bool clear = true;
                // No badge covers a listed trunk, its own included, so each stays visible under its ring.
                for (int j = 0; j < trunks.Length && clear; j++)
                    if (trunks[j] is Vector2 other && Gap(box, other) < 3) clear = false;
                for (int j = 0; j < discs.Count && clear; j++)
                    if (Gap(box, discs[j].Centre) < discs[j].Radius + 1.5f) clear = false;
                for (int j = 0; j < blocks.Count && clear; j++)
                    if (box.Overlaps(new Rect(blocks[j].position - Vector2.one * 2, blocks[j].size + Vector2.one * 4))) clear = false;
                for (int j = 0; j < placed.Count && clear; j++)
                    if (box.Overlaps(new Rect(placed[j].position - Vector2.one * 2, placed[j].size + Vector2.one * 4))) clear = false;
                if (!clear) continue;
                // A badge should read as its own tree's: closer to that trunk than to another listed one.
                float own = Gap(box, trunk), nearest = float.PositiveInfinity;
                for (int j = 0; j < trunks.Length; j++)
                    if (j != index && trunks[j] is Vector2 other) nearest = Mathf.Min(nearest, Gap(box, other));
                float cost = distance + 2 * Mathf.Max(0, own + 5 - nearest);
                if (cost >= bestCost) continue;
                best = box;
                bestCost = cost;
                if (cost == distance) return box;
            }
        }
        return best;
    }

    // The tree a point on the map names: a competitor badge first, wherever it has moved to, then the
    // nearest crown within reach.
    internal static string Pick(Vector2 local, Rect?[] boxes, string[] ids, IEnumerable<(string Id, Vector2 At, float Reach)> trees)
    {
        for (int i = boxes.Length - 1; i >= 0; i--)
            if (boxes[i] is Rect box && ids[i] != null && box.Contains(local)) return ids[i];
        string best = null;
        float nearest = float.MaxValue;
        foreach (var (id, at, reach) in trees)
        {
            float distance = Vector2.Distance(local, at);
            if (distance >= reach || distance >= nearest) continue;
            best = id;
            nearest = distance;
        }
        return best;
    }

    // Keep each symbol on its trunk. At small scales, the crown itself can span several neighbours.
    static float Marker(float radius, float factor, float scale) =>
        Mathf.Min(RackMapInk.OnGlass(radius, factor, scale), Mathf.Max(6, scale * .98f));

    // Keep the entire glyph just inside the plot even if its halo crosses an edge.
    static Vector2 OnPage(Vector2 centre, Rect area, float radius) => new(
        Mathf.Clamp(centre.x, radius + 1, area.width - radius - 1),
        Mathf.Clamp(centre.y, radius + 1, area.height - radius - 1));

    // The pills, in the map's own coordinates.
    void PillBlocks(List<Rect> into)
    {
        into.Clear();
        foreach (var pill in new[] { mapTools, northPill })
        {
            var r = pill.worldBound;
            if (!(r.width > 0)) continue;
            var a = canvas.WorldToLocal(r.min);
            var b = canvas.WorldToLocal(r.max);
            into.Add(Rect.MinMaxRect(a.x, a.y, b.x, b.y));
        }
    }

    void PlaceTags(string crop)
    {
        Rect area = canvas.contentRect, mapArea = UnderPills(area);
        float scale = view.Scale(mapArea, bounds);
        IReadOnlyList<RackRank> rows = null;
        if (crop != null) state.Ranks.TryGetValue(crop, out rows);
        var cropTree = crop == null ? null : Find(crop);
        float height = TagHeight(scale);
        var placeKey = (view.Zoom, view.Centre, area, state.Position, rows, state.Summaries, visible, height, mapTools.layout, northPill.layout, state.Waypoint.Id);
        bool again = !placeKey.Equals(placedFor);
        placedFor = placeKey;
        for (int i = 0; i < tags.Length; i++)
        {
            rankTrunks[i] = null;
            tagIds[i] = null;
            bool shown = rows != null && i < rows.Count;
            if (!shown) continue;
            var row = rows[i];
            tagIds[i] = row.Id;
            var found = Find(row.Id);
            var tag = found is { } f && cropTree is { } c
                ? RackMapInk.TagOf(row.Rank, f.Tree.Quality, f.Tree.Defect, f.Tree.Height, c.Tree.Height)
                : new FieldTag(row.Rank, StemIcon.Unrecorded, HeightIcon.None);
            tags[i].Set(tag, height);
            tagSizes[i] = new Vector2(tags[i].Width, height);
            if (found.HasValue) rankTrunks[i] = view.Project(found.Value.Tree.Point, mapArea, bounds);
        }
        if (again)
        {
            discs.Clear();
            discs.Add((view.Project(state.Position, mapArea, bounds), ArrowRadius(scale)));
            if (state.Waypoint.Id != null)
                discs.Add((view.Project(state.Waypoint.Point, mapArea, bounds) + Vector2.down * 19, 12));
            float badge = BadgeRadius(scale);
            foreach (var tree in drawOrder)
            {
                if (string.IsNullOrEmpty(tree.Mark)) continue;
                var centre = view.Project(tree.Point, mapArea, bounds);
                if (area.Contains(centre)) discs.Add((OnPage(centre, area, badge), badge));
            }
            PillBlocks(blocks);
            PlaceTags(area, rankTrunks, tagSizes, discs, blocks, tagBoxes);
        }
        for (int i = 0; i < tags.Length; i++)
        {
            bool shown = tagIds[i] != null && tagBoxes[i].HasValue && rankTrunks[i].HasValue;
            tags[i].style.display = shown ? DisplayStyle.Flex : DisplayStyle.None;
            if (!shown) continue;
            var box = tagBoxes[i].Value;
            tags[i].style.left = box.x + canvas.layout.x;
            tags[i].style.top = box.y + canvas.layout.y;
        }
    }

    // A tag every 10 m up the left edge, held inside the glass when the map is zoomed in.
    void PlaceDistances()
    {
        Rect area = canvas.contentRect, mapArea = UnderPills(area);
        for (int i = 0; i < distances.Length; i++)
        {
            float metres = i * 10;
            var at = view.Project(new Vector2(bounds.xMin, bounds.yMin + metres), mapArea, bounds);
            bool shown = area.width > 0 && metres <= bounds.height + .01f && at.y > 14 && at.y < area.height - 14;
            float left = Mathf.Max(6, at.x - 50);
            var label = new Rect(left, at.y - 11, 46, 22);
            shown &= label.xMax < area.width && Clear(label);
            distances[i].style.display = shown ? DisplayStyle.Flex : DisplayStyle.None;
            if (!shown) continue;
            distances[i].text = FormattableString.Invariant($"{metres:0} m");
            distances[i].style.left = left + canvas.layout.x;
            distances[i].style.top = at.y - 11 + canvas.layout.y;
        }
    }

    bool Clear(Rect label)
    {
        foreach (var (centre, radius) in discs)
            if (Gap(label, centre) < radius + 3) return false;
        foreach (var block in blocks)
            if (label.Overlaps(block)) return false;
        foreach (var box in tagBoxes)
            if (box is Rect r && label.Overlaps(r)) return false;
        return true;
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

    // A record of whether the details side fits, each time what it shows or its size changes: what it shows, the
    // faults FitFaults finds, the space left under the last part, and the lines the stem form and the symbol key take.
    void LogFit()
    {
        if (showPlan || visible == null || Time.frameCount % 15 != 0) return;
        var root = card.Root;
        if (root.resolvedStyle.display == DisplayStyle.None || !(root.layout.height > 0)) return;
        string what = FormattableString.Invariant($"hold={state.Hold} expanded={state.Expanded} card={root.layout.width:0}x{root.layout.height:0} ") + card.Describe();
        if (what == fitLogged) return;
        fitLogged = what;
        var faults = TabletCard.FitFaults(root);
        float bottom = root.Children().Where(e => e.resolvedStyle.display != DisplayStyle.None)
            .Select(e => e.layout.yMax + e.resolvedStyle.marginBottom).DefaultIfEmpty(0).Max();
        string line = "CCF_TABLET_FIT " + what + FormattableString.Invariant(
            $" bottom={bottom:0.0} spare={root.layout.height - bottom:0.0} formLines={card.FormLines} keyLines={card.KeyLines} faults={faults.Count}") +
            (faults.Count > 0 ? " first=" + string.Join(" | ", faults.Take(3)) : "");
        Debug.LogFormat(faults.Count > 0 ? LogType.Warning : LogType.Log, LogOption.NoStacktrace, null, "{0}", line);
    }

    // The right of the page: the tree pointed at, picked or in sight, then the competitors of the Crop Tree in question.
    void ShowCard(string focus)
    {
        string picked = pointing.Picked, shown = pointing.Hovered ?? picked;
        var found = shown != null ? Find(shown) : state.Sighted != null ? Find(state.Sighted) : null;
        string where = shown == null ? "In sight" : shown == picked ? "Map pick" : "On the map";
        IReadOnlyList<RackRank> rows = null;
        if (focus != null) state.Ranks.TryGetValue(focus, out rows);
        if (found is { } f)
        {
            // Which Crop Tree this tree competes with. The list below already says so when it is that Crop
            // Tree's list: its row is outlined there instead.
            string note = null;
            bool listed = rows != null && rows.Any(r => r.Id == f.Tree.Id);
            if (!listed && f.Map.Rack == state.Occupied && competitorRank.TryGetValue(f.Tree.Id, out var competitor))
                note = $"Competitor {competitor.Rank} of {RackCoach.Short(RackStand.Name(f.Map.Rack + 1, competitor.Crop))}";
            card.Tree(f.Map.Rack + 1, f.Tree, f.Tree.MapOnly ? "Outside this walk" : where, note, picked != null);
        }
        else if (shown == null && state.Name != null)
            // In sight but not on the map, such as a standing dead tree: the walk's own words.
            card.Words(where, state.Species, state.Name, string.Join("\n", new[] { state.Form, state.Badge ?? "No mark", state.Details }
                .Where(line => !string.IsNullOrEmpty(line))), picked != null);
        else if (state.PartialRack)
            card.Words("", null, $"Rack {state.Occupied + 1}", "Trees and marks are not fully loaded. Start a walk here to see them all.", picked != null);
        else card.Words("", null, "Stand map", "Point at a tree on the map.", picked != null);

        var crop = focus == null ? null : FindAnywhere(focus);
        string title = focus == null ? null : focus == (found?.Tree.Id) ? "Competitors" : "Competitors of " + RackCoach.Short(RackStand.Name(state.Occupied + 1, focus));
        card.List(title, rows, found?.Tree.Id, row =>
        {
            var other = FindAnywhere(row.Id);
            if (other is not { } o || crop is not { } c)
                return (new FieldTag(row.Rank, StemIcon.Unrecorded, HeightIcon.None), RackStand.Name(0, row.Id).Replace("Rack 0 · ", ""), "—", "—");
            float metres = Vector2.Distance(o.Tree.Point, c.Tree.Point);
            return (RackMapInk.TagOf(row.Rank, o.Tree.Quality, o.Tree.Defect, o.Tree.Height, c.Tree.Height),
                RackStand.Name(o.Map.Rack + 1, row.Id),
                o.Tree.Dbh > 0 ? FormattableString.Invariant($"{o.Tree.Dbh:F1} cm") : "—",
                FormattableString.Invariant($"{metres:F1} m"));
        });
    }

    string Nearest(Vector2 local, Rect area)
    {
        Rect mapArea = UnderPills(area);
        // Within a crown, or near a small one: a fixed reach in panel units.
        float scale = view.Scale(mapArea, bounds);
        return Pick(local, tagBoxes, tagIds, visible.SelectMany(map => map.Crowns).Select(tree =>
            (tree.Id, view.Project(tree.Point, mapArea, bounds), Mathf.Max(14, tree.Radius * scale))));
    }

    // Marker sizes in panel units for a map scale (panel units per metre). They never shrink below
    // a size that reads at 1280x720, and never swamp a crown when zoomed in.
    internal static float RingRadius(float scale) => Mathf.Clamp(scale * .95f, 11, 26);
    internal static bool Chipped(string mark) => !string.IsNullOrEmpty(mark) && mark != "CropTree";

    internal static int Seed(string id)
    {
        unchecked
        {
            int h = 17;
            foreach (char c in id) h = h * 31 + c;
            return h & 0x7fffffff;
        }
    }

    Vector2[] Corners(Rect r)
    {
        Rect area = canvas.contentRect, mapArea = UnderPills(area);
        var a = view.Project(r.min, mapArea, bounds);
        var b = view.Project(r.max, mapArea, bounds);
        return new[] { a, new Vector2(a.x, b.y), b, new Vector2(b.x, a.y), a };
    }

    // The extraction racks run along the edges two racks share. The 3D floor wears a strip there with two
    // wheel ruts (RackRelief: 1.65 m to each side, ruts 0.68 m from the middle); the map draws the same.
    internal static IEnumerable<(float X, float Bottom, float Top)> SharedEdges(IReadOnlyList<RackMapSummary> maps)
    {
        foreach (var a in maps)
            foreach (var b in maps)
                if (a.Rack < b.Rack && Mathf.Abs(a.Bounds.xMax - b.Bounds.xMin) < .01f)
                    yield return (a.Bounds.xMax, Mathf.Max(a.Bounds.yMin, b.Bounds.yMin), Mathf.Min(a.Bounds.yMax, b.Bounds.yMax));
                else if (a.Rack < b.Rack && Mathf.Abs(b.Bounds.xMax - a.Bounds.xMin) < .01f)
                    yield return (a.Bounds.xMin, Mathf.Max(a.Bounds.yMin, b.Bounds.yMin), Mathf.Min(a.Bounds.yMax, b.Bounds.yMax));
    }

    internal const float WornHalfWidth = 1.65f, RutOffset = .68f, RutHalfWidth = .25f;

    void DrawGround(MeshGenerationContext ctx)
    {
        var p = ctx.painter2D;
        Rect area = canvas.contentRect, mapArea = UnderPills(area);
        if (visible == null || view.Scale(mapArea, bounds) <= 0) return;
        Vector2 Project(Vector2 point) => view.Project(point, mapArea, bounds);
        // A striped rack shows only the trunks present in this walk. Keep the
        // stripe spacing in screen pixels so a close zoom cannot look like empty soil.
        foreach (var map in visible)
        {
            var corners = Corners(map.Bounds);
            Color soil = map.Rack == state.Occupied ? RackMapInk.Soil : new Color32(60, 48, 31, 255);
            RackInk.Stroke(p, map.Partial ? new Color32(37, 57, 70, 255) : soil, 0, corners.Take(4).ToArray());
            if (!map.Partial) continue;
            var topLeft = corners[1];
            float width = corners[2].x - topLeft.x, height = corners[0].y - topLeft.y;
            for (float offset = 16; offset < width + height; offset += 16)
                RackInk.Stroke(p, new Color32(71, 96, 109, 255), 3,
                    topLeft + new Vector2(Mathf.Max(0, offset - height), Mathf.Min(height, offset)),
                    topLeft + new Vector2(Mathf.Min(width, offset), Mathf.Max(0, offset - width)));
        }
        void Strip(float left, float right, float bottom, float top, Color colour)
        {
            var a = Project(new Vector2(left, bottom));
            var b = Project(new Vector2(right, top));
            RackInk.Stroke(p, colour, 0, a, new Vector2(a.x, b.y), b, new Vector2(b.x, a.y));
        }
        foreach (var (x, bottom, top) in SharedEdges(state.Summaries))
        {
            if (!visible.Any(m => m.Bounds.xMin - .01f <= x && x <= m.Bounds.xMax + .01f)) continue;
            Strip(x - WornHalfWidth, x + WornHalfWidth, bottom, top, RackMapInk.Worn);
            foreach (float side in new[] { -RutOffset, RutOffset })
                Strip(x + side - RutHalfWidth, x + side + RutHalfWidth, bottom, top, RackMapInk.Rut);
        }
    }

    // Fine grain over the soil, from a small seamless noise picture laid in 6 m tiles that move with the map.
    const float GrainTileM = 6;
    static Texture2D grainPicture;

    static Texture2D GrainPicture()
    {
        if (grainPicture) return grainPicture;
        const int size = 128;
        var picture = new Texture2D(size, size, TextureFormat.RGBA32, true) {
            name = "Tablet soil grain", wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear, hideFlags = HideFlags.DontSave
        };
        var pixels = new Color32[size * size];
        // Value noise on lattices that repeat across the picture, so neighbouring tiles join without a seam.
        static float Lattice(int x, int y, int period)
        {
            unchecked
            {
                int h = ((x % period + period) % period) * 374761393 + ((y % period + period) % period) * 668265263 + period * 982451653;
                h = (h ^ (h >> 13)) * 1274126177;
                return ((h ^ (h >> 16)) & 0xffff) / 65535f;
            }
        }
        static float Noise(float u, float v, int period)
        {
            float x = u * period, y = v * period;
            int x0 = Mathf.FloorToInt(x), y0 = Mathf.FloorToInt(y);
            float fx = x - x0, fy = y - y0;
            fx = fx * fx * (3 - 2 * fx);
            fy = fy * fy * (3 - 2 * fy);
            return Mathf.Lerp(Mathf.Lerp(Lattice(x0, y0, period), Lattice(x0 + 1, y0, period), fx),
                Mathf.Lerp(Lattice(x0, y0 + 1, period), Lattice(x0 + 1, y0 + 1, period), fx), fy);
        }
        for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++)
            {
                float u = (float)x / size, v = (float)y / size;
                float n = Noise(u, v, 8) * .5f + Noise(u, v, 16) * .3f + Noise(u, v, 32) * .2f;
                byte alpha = (byte)(Mathf.Clamp01(n * 1.6f - .55f) * 150);
                pixels[y * size + x] = new Color32(13, 18, 8, alpha);
            }
        picture.SetPixels32(pixels);
        picture.Apply(true, true);
        return grainPicture = picture;
    }

    static void Quad(MeshGenerationContext ctx, Texture2D texture, Vector2 centre, float radius, float angle, Color32 tint)
    {
        // UI Toolkit remaps these 0 to 1 texture coordinates itself if it packs the picture into an atlas.
        var mesh = ctx.Allocate(4, 6, texture);
        var x = new Vector2(Mathf.Cos(angle), Mathf.Sin(angle)) * radius;
        var y = new Vector2(-x.y, x.x);
        void Corner(Vector2 at, float u, float v) =>
            mesh.SetNextVertex(new Vertex { position = new Vector3(at.x, at.y, Vertex.nearZ), tint = tint, uv = new Vector2(u, v) });
        Corner(centre - x - y, 0, 1);
        Corner(centre + x - y, 1, 1);
        Corner(centre + x + y, 1, 0);
        Corner(centre - x + y, 0, 0);
        mesh.SetNextIndex(0); mesh.SetNextIndex(1); mesh.SetNextIndex(2);
        mesh.SetNextIndex(2); mesh.SetNextIndex(3); mesh.SetNextIndex(0);
    }

    void DrawGrain(MeshGenerationContext ctx)
    {
        Rect area = canvas.contentRect, mapArea = UnderPills(area);
        if (visible == null || view.Scale(mapArea, bounds) <= 0) return;
        var picture = GrainPicture();
        float scale = view.Scale(mapArea, bounds);
        var lo = view.Unproject(Vector2.zero, mapArea, bounds);
        var hi = view.Unproject(area.size, mapArea, bounds);
        var seen = Rect.MinMaxRect(Mathf.Max(bounds.xMin, Mathf.Min(lo.x, hi.x)), Mathf.Max(bounds.yMin, Mathf.Min(lo.y, hi.y)),
            Mathf.Min(bounds.xMax, Mathf.Max(lo.x, hi.x)), Mathf.Min(bounds.yMax, Mathf.Max(lo.y, hi.y)));
        for (float x = Mathf.Floor(seen.xMin / GrainTileM) * GrainTileM; x < seen.xMax; x += GrainTileM)
            for (float z = Mathf.Floor(seen.yMin / GrainTileM) * GrainTileM; z < seen.yMax; z += GrainTileM)
                Quad(ctx, picture, view.Project(new Vector2(x + GrainTileM / 2, z + GrainTileM / 2), mapArea, bounds), GrainTileM * scale / 2, 0, new Color32(255, 255, 255, 255));
    }

    // Each crown is the 2D game's own picture for its species, at its real radius, turned by the tree so
    // neighbours differ, with a soft shadow in its own shape. A species without pictures gets a plain crown.
    void DrawCrowns(MeshGenerationContext ctx)
    {
        Rect area = canvas.contentRect, mapArea = UnderPills(area);
        if (visible == null || view.Scale(mapArea, bounds) <= 0) return;
        float scale = view.Scale(mapArea, bounds);
        var cull = new Rect(area.position - Vector2.one * 80, area.size + Vector2.one * 160);
        // The pictures leave a little transparent margin round the crown, as on the 2D map.
        const float Margin = 1.12f;
        var shadow = new Vector2(.12f, .16f);
        foreach (var tree in drawOrder)
        {
            var picture = RackMapInk.CrownPicture(tree.Species, Seed(tree.Id));
            if (!picture) continue;
            float r = Mathf.Max(2.5f, tree.Radius * scale * Margin);
            var at = view.Project(tree.Point, mapArea, bounds);
            if (!cull.Contains(at)) continue;
            Quad(ctx, picture, at + shadow * r, r, Seed(tree.Id) * 67 % 360 * Mathf.Deg2Rad, new Color32(0, 0, 0, 150));
        }
        foreach (var tree in drawOrder)
        {
            var picture = RackMapInk.CrownPicture(tree.Species, Seed(tree.Id));
            if (!picture) continue;
            float r = Mathf.Max(2.5f, tree.Radius * scale * Margin);
            var at = view.Project(tree.Point, mapArea, bounds);
            if (!cull.Contains(at)) continue;
            Quad(ctx, picture, at, r, Seed(tree.Id) * 67 % 360 * Mathf.Deg2Rad, RackMapInk.CrownTint(tree.Species));
        }
    }

    // Drawn over the crowns in the Woodland Map's order: rack edges, then marks, with the tree in question
    // on top. RackMapInk holds the colours and where they come from.
    void Draw(MeshGenerationContext ctx)
    {
        var p = ctx.painter2D;
        Rect area = canvas.contentRect, mapArea = UnderPills(area);
        if (visible == null || view.Scale(mapArea, bounds) <= 0) return;
        float scale = view.Scale(mapArea, bounds);
        Vector2 Project(Vector2 point) => view.Project(point, mapArea, bounds);
        Color gold = RackMapInk.CropGold;
        // Crowns of a species without pictures.
        foreach (var tree in drawOrder)
            if (RackMapInk.CrownPath(tree.Species, 0) == null)
                RackMapInk.PlainCrown(p, Project(tree.Point), Mathf.Max(2.5f, tree.Radius * scale));
        // Rack edges: dashed and pale. The rack in use is clear, the others step back.
        foreach (var map in visible.OrderBy(m => m.Rack == state.Occupied))
        {
            bool here = map.Rack == state.Occupied;
            var corners = Corners(map.Bounds);
            var box = Rect.MinMaxRect(Mathf.Min(corners[0].x, corners[2].x), Mathf.Min(corners[0].y, corners[2].y),
                Mathf.Max(corners[0].x, corners[2].x), Mathf.Max(corners[0].y, corners[2].y));
            Color edge = RackMapInk.RackLine;
            edge.a = here ? .95f : .5f;
            RackInk.Dashed(p, new Color(0, 0, 0, .35f), here ? 4.5f : 3.5f, box, 7.8f, 4.7f);
            RackInk.Dashed(p, edge, here ? 2 : 1.4f, box, 7.8f, 4.7f);
        }
        // The section the guide is asking about.
        if (state.Guide.HasSection)
        {
            var a = Project(state.Guide.Section.min);
            var b = Project(state.Guide.Section.max);
            var box = Rect.MinMaxRect(Mathf.Min(a.x, b.x), Mathf.Min(a.y, b.y), Mathf.Max(a.x, b.x), Mathf.Max(a.y, b.y));
            RackInk.Stroke(p, new Color(1, .84f, .48f, .06f), 0, box.min, new Vector2(box.xMin, box.yMax), box.max, new Vector2(box.xMax, box.yMin));
            RackInk.Dashed(p, RackMapInk.Tag, 7, box, 15, 8);
            RackInk.Dashed(p, gold, 3.5f, box, 15, 8);
        }
        // Selection brackets sit behind the symbols so a pick cannot cover a mark or the arrow.
        foreach (var (id, width) in new[] { (pointing.Picked, 3.5f), (pointing.Hovered, 2.2f) })
            if (id != null && Find(id) is { } found)
                RackMapInk.Brackets(p, Project(found.Tree.Point),
                    RackMapInk.OnGlass(found.Tree.Radius, RackMapInk.BracketScale, scale), width);
        // The way the player faces, as a soft cone under every mark so it washes none of them out.
        var at = Project(state.Position);
        var d = RackTabletView.Arrow(state.Heading);
        var side = new Vector2(-d.y, d.x);
        float arrow = ArrowRadius(scale);
        RackInk.Stroke(p, new Color(.95f, .83f, .45f, .19f), 0, at,
            at + (d * 6.3f + side * 3.2f) * arrow, at + (d * 6.3f - side * 3.2f) * arrow);
        // The engine's Crop Candidates still to look at in that section, quieter than any mark.
        if (state.Suggested != null)
            foreach (var id in state.Suggested)
                if (Find(id) is { } hint)
                    RackMapInk.Solid(p, Project(hint.Tree.Point),
                        Marker(hint.Tree.Radius, RackMapInk.CandidateScale, scale), RackMapInk.CandidateAmber, 2);
        // The competitors of the Crop Tree in question: a line from the Crop Tree and a dashed ring in the rank's colour.
        string focus = focused;
        if (focus != null && state.Ranks != null && state.Ranks.TryGetValue(focus, out var competitors) && Find(focus) is { } crop)
        {
            var from = Project(crop.Tree.Point);
            foreach (var row in competitors.Reverse())
                if (Find(row.Id) is { } rival)
                {
                    var to = Project(rival.Tree.Point);
                    Color colour = RackMapInk.CompetitorColour(row.Rank);
                    RackInk.Stroke(p, new Color(.03f, .09f, .07f, .9f), 3.6f, from, to);
                    RackInk.Stroke(p, colour, 1.8f, from, to);
                    RackMapInk.Dashed(p, to, Marker(rival.Tree.Radius, RackMapInk.CompetitorScale, scale), colour);
                }
        }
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
        // A badge that had to move off its trunk points back to it.
        for (int i = 0; i < tagBoxes.Length; i++)
        {
            if (tagBoxes[i] is not Rect box || rankTrunks[i] is not Vector2 trunk || tagIds[i] == null || Gap(box, trunk) <= 6) continue;
            var end = new Vector2(Mathf.Clamp(trunk.x, box.xMin, box.xMax), Mathf.Clamp(trunk.y, box.yMin, box.yMax));
            RackInk.Stroke(p, RackMapInk.Tag, 4, end, trunk);
            RackInk.Stroke(p, RackMapInk.TagText, 1.6f, end, trunk);
        }
        // Leave the canopy visible inside the gold Crop Tree ring.
        float radius = BadgeRadius(scale);
        foreach (var tree in marked)
        {
            var c = Project(tree.Point);
            if (!area.Contains(c)) continue;
            c = OnPage(c, area, radius);
            if (!Chipped(tree.Mark)) continue;
            if (tree.Mark == "HabitatTree") RackMapInk.HabitatBadge(p, c, radius);
            else RackMapInk.FellBadge(p, c, radius);
        }
        if (state.Waypoint.Id != null && Find(state.Waypoint.Id) is { } pin)
            RackMapInk.Waypoint(p, Project(pin.Tree.Point));
        // The player: a gold arrow on a dark chip, pointing the way they face.
        RackInk.Disc(p, at, arrow, RackMapInk.Tag);
        RackInk.Disc(p, at, arrow, gold, 2.4f);
        RackInk.Stroke(p, gold, 0, at + d * (.65f * arrow), at + (side * .48f - d * .5f) * arrow,
            at - d * (.24f * arrow), at - (side * .48f + d * .5f) * arrow);
    }
}

// The right of the tablet page: one tree's facts in the 2D game's tree panel, then the ranked competitors.
internal sealed class TabletCard
{
    readonly VisualElement root, portrait, chip, stats, form, listHead, symbols;
    readonly Label where, kicker, name, letter, dot, status, note, listTitle, listColumns, message;
    readonly Label[] figures = new Label[3], units = new Label[3];
    // Stem form, its class, crown, its class, the defect note, and which Crop Tree it competes with.
    readonly Label[] formWords = new Label[6];
    readonly (VisualElement Row, RackFieldTag Tag, Label Name, Label Dbh, Label Distance)[] rows = new (VisualElement, RackFieldTag, Label, Label, Label)[5];
    public readonly Label Clear;
    public VisualElement Root => root;
    string symbolKey;
    // A badge in the list: the 2D panel's 26-unit badge at 1.06, on a page of 800 units for 1023 pixels.
    const float TagSize = 21.5f;

    static Label Text(VisualElement parent, string value, params string[] style)
    {
        var label = UiKit.Add(parent, value, style);
        label.enableRichText = false;
        return label;
    }

    static VisualElement Box(VisualElement parent, params string[] style)
    {
        var box = UiKit.Box(style);
        parent.Add(box);
        return box;
    }

    static void Show(VisualElement element, bool shown) => element.style.display = shown ? DisplayStyle.Flex : DisplayStyle.None;

    public TabletCard(VisualElement card)
    {
        root = card;
        var head = Box(card, "tablet-tree");
        portrait = Box(head, "tablet-portrait");
        var identity = Box(head, "tablet-identity");
        kicker = Text(identity, "", "tablet-kicker");
        name = Text(identity, "", "tablet-tree-name");
        chip = Box(identity, "tablet-chip");
        letter = Text(chip, "", "tablet-chip-text");
        dot = Text(chip, "·", "tablet-chip-text");
        status = Text(chip, "", "tablet-chip-text");
        var side = Box(head, "tablet-where");
        where = Text(side, "", "tablet-kicker");
        Clear = Text(side, "Clear pick", "tablet-pill-button", "tablet-clear");
        stats = Box(card, "tablet-stats");
        string[] heads = { "DIAMETER", "HEIGHT", "CROWN R." };
        for (int i = 0; i < 3; i++)
        {
            var cell = Box(stats, "tablet-stat");
            Text(cell, heads[i], "tablet-kicker");
            var value = Box(cell, "tablet-stat-value");
            figures[i] = Text(value, "", "tablet-figure");
            units[i] = Text(value, "", "tablet-unit");
        }
        form = Box(card, "tablet-form");
        for (int i = 0; i < formWords.Length; i++)
            formWords[i] = Text(form, "", i % 2 == 1 ? "tablet-form-strong" : "tablet-form-text");
        note = Text(card, "", "tablet-note");
        listHead = Box(card, "tablet-list-head");
        listTitle = Text(listHead, "", "tablet-list-title");
        listColumns = Text(listHead, "Diameter · Distance", "tablet-kicker", "tablet-columns");
        message = Text(card, "", "tablet-note");
        for (int i = 0; i < rows.Length; i++)
        {
            var row = Box(card, "tablet-row");
            var tag = new RackFieldTag();
            row.Add(tag);
            rows[i] = (row, tag, Text(row, "", "tablet-row-name"), Text(row, "", "tablet-row-figure"), Text(row, "", "tablet-row-figure", "tablet-row-distance"));
        }
        symbols = Box(card, "tablet-symbols");
    }

    void Mark(string mark)
    {
        bool marked = !string.IsNullOrEmpty(mark);
        letter.text = mark switch { "CropTree" => "C", "HabitatTree" => "H", "PendingFell" or "ApprovedFell" => "X", _ => "" };
        Show(letter, marked);
        Show(dot, marked);
        status.text = RackInspection.Status(mark);
        chip.EnableInClassList("chip-crop", mark == "CropTree");
        chip.EnableInClassList("chip-habitat", mark == "HabitatTree");
        chip.EnableInClassList("chip-fell", mark is "PendingFell" or "ApprovedFell");
        chip.EnableInClassList("chip-none", !marked);
    }

    static (string Value, string Unit) Figure(float value, string unit) =>
        value > 0 ? (FormattableString.Invariant($"{value:F1}"), unit) : ("—", "");

    public void Tree(int rack, RackCrown tree, string seen, string competitorNote, bool canClear)
    {
        string path = RackInspection.PortraitPath(tree.Species, true, tree.Mark == "HabitatTree", tree.Mark == "CropTree", 0);
        var picture = path == null ? null : Resources.Load<Texture2D>(path);
        Show(portrait, picture);
        if (picture) portrait.style.backgroundImage = picture;
        kicker.text = (RackStand.Species(tree.Species) + " · Living").ToUpperInvariant();
        Show(kicker, true);
        name.text = RackStand.Name(rack, tree.Id);
        Show(chip, true);
        Mark(tree.Mark);
        where.text = seen.ToUpperInvariant();
        Show(Clear, canClear);
        Show(stats, true);
        var values = new[] { Figure(tree.Dbh, "cm"), Figure(tree.Height, "m"), Figure(tree.Radius, "m") };
        for (int i = 0; i < 3; i++) (figures[i].text, units[i].text) = values[i];
        bool assessed = tree.Quality != null || tree.Vigour != null || tree.Defect != null;
        Show(form, true);
        // One flowing line, as the mockup draws it. Each separator starts the words after it, so a wrap never
        // leaves a lone dot at a line end; the competitor note rides at the end rather than taking a line of its own.
        string after = competitorNote == null ? "" : "· " + competitorNote;
        string[] words = assessed
            ? new[] { "Trunk form", tree.Quality?.Replace("Class", "Class ") ?? "—", "· Crown", tree.Vigour?.Replace("CoDominant", "Co-dominant") ?? "—",
                tree.Defect == null ? "" : "· " + RackStand.PlainForm(tree.Defect), after }
            : new[] { "Form not assessed", "", "", "", "", after };
        for (int i = 0; i < formWords.Length; i++)
        {
            formWords[i].text = words[i];
            Show(formWords[i], words[i] != "");
        }
        Show(note, false);
    }

    // A card without the map's facts: the stand map's own prompt, or a tree in sight that the map does not show.
    public void Words(string seen, string species, string title, string details, bool canClear)
    {
        Show(portrait, false);
        kicker.text = species == null ? "" : species.ToUpperInvariant();
        Show(kicker, species != null);
        name.text = title;
        Show(chip, false);
        where.text = seen.ToUpperInvariant();
        Show(Clear, canClear);
        Show(stats, false);
        Show(form, false);
        note.text = details;
        Show(note, true);
    }

    // shownId: the tree on the card above, whose row (if listed) is outlined.
    public void List(string title, IReadOnlyList<RackRank> ranked, string shownId, Func<RackRank, (FieldTag Tag, string Name, string Dbh, string Distance)> row)
    {
        bool any = title != null;
        Show(listHead, any);
        listTitle.text = title ?? "";
        bool listed = any && ranked != null && ranked.Count > 0;
        Show(listColumns, listed);
        message.text = !any ? "" : ranked == null ? "Competitors still being ranked." : ranked.Count == 0 ? "No ranked competitors." : "";
        Show(message, message.text != "");
        var stems = new HashSet<StemIcon>();
        var heights = new HashSet<HeightIcon>();
        for (int i = 0; i < rows.Length; i++)
        {
            bool shown = listed && i < ranked.Count;
            Show(rows[i].Row, shown);
            if (!shown) continue;
            var (tag, label, dbh, distance) = row(ranked[i]);
            rows[i].Row.EnableInClassList("tablet-row-shown", shownId != null && ranked[i].Id == shownId);
            rows[i].Tag.Set(tag, TagSize);
            rows[i].Name.text = label;
            rows[i].Dbh.text = dbh;
            rows[i].Distance.text = distance;
            stems.Add(tag.Stem);
            heights.Add(tag.Height);
        }
        Show(symbols, listed);
        if (listed) Symbols(symbols, stems, heights, ref symbolKey);
    }

    // The small key under a competitor list: every stem and height icon the list uses, each with its name, and
    // no other, so the key stays one short line where it can.
    internal static void Symbols(VisualElement into, ICollection<StemIcon> stemsUsed, ICollection<HeightIcon> heightsUsed, ref string drawnKey)
    {
        var stems = Enum.GetValues(typeof(StemIcon)).Cast<StemIcon>().Where(stemsUsed.Contains).ToArray();
        var heights = Enum.GetValues(typeof(HeightIcon)).Cast<HeightIcon>().Where(h => h != HeightIcon.None && heightsUsed.Contains(h)).ToArray();
        string key = string.Join(",", stems) + "|" + string.Join(",", heights);
        if (key == drawnKey) return;
        drawnKey = key;
        into.Clear();
        foreach (var stem in stems)
        {
            var icon = SymbolEntry(into, RackMapInk.Name(stem));
            icon.generateVisualContent += ctx => RackMapInk.DrawStem(ctx.painter2D, Vector2.zero, icon.contentRect.height / 20, stem, RackMapInk.TagText);
        }
        foreach (var height in heights)
        {
            var icon = SymbolEntry(into, RackMapInk.Name(height));
            icon.generateVisualContent += ctx => RackMapInk.DrawHeight(ctx.painter2D, Vector2.zero, icon.contentRect.height / 20, height, RackMapInk.TagText);
        }
    }

    // What does not fit on the details side as it is laid out now: a label too narrow or too short for its text
    // (cut, wrapped out of sight or squeezed), two parts on top of each other, or a part reaching past the card.
    // Empty when everything shown fits. Used by the player's CCF_TABLET_FIT line and by RackTabletFitTests.
    internal static List<string> FitFaults(VisualElement card)
    {
        var faults = new List<string>();
        var edge = card.worldBound;
        if (!(edge.width > 0) || !(edge.height > 0))
        {
            faults.Add("not laid out");
            return faults;
        }
        // The parts a player can see: every shown label, badge, icon and portrait. A badge's own number sits inside it.
        var parts = card.Query<VisualElement>().Where(e => e != card && Shown(e, card) && !(e.parent is RackFieldTag) &&
            (e is Label { text: { Length: > 0 } } || e is RackFieldTag || e.ClassListContains("symbol-icon") || e.ClassListContains("tablet-portrait"))).ToList();
        foreach (var part in parts)
        {
            var r = part.worldBound;
            string what = Describe(part);
            if (float.IsNaN(r.x) || float.IsNaN(r.height)) faults.Add(what + " not laid out");
            else if (r.yMax > edge.yMax + .5f || r.xMax > edge.xMax + .5f || r.xMin < edge.xMin - .5f || r.yMin < edge.yMin - .5f)
                faults.Add(what + " past the card");
            if (part is Label label)
            {
                bool wraps = label.resolvedStyle.whiteSpace == WhiteSpace.Normal;
                var box = label.contentRect;
                var need = label.MeasureTextSize(label.text, wraps ? box.width : float.NaN, wraps ? VisualElement.MeasureMode.Exactly : VisualElement.MeasureMode.Undefined,
                    float.NaN, VisualElement.MeasureMode.Undefined);
                if (need.y > box.height + .5f) faults.Add(FormattableString.Invariant($"{what} squeezed ({box.height:0.0} for {need.y:0.0})"));
                if (!wraps && need.x > box.width + .5f) faults.Add(FormattableString.Invariant($"{what} cut ({box.width:0.0} for {need.x:0.0})"));
            }
        }
        for (int i = 0; i < parts.Count; i++)
            for (int j = i + 1; j < parts.Count; j++)
            {
                if (parts[i].Contains(parts[j]) || parts[j].Contains(parts[i])) continue;
                var a = parts[i].worldBound;
                var b = parts[j].worldBound;
                float across = Mathf.Min(a.xMax, b.xMax) - Mathf.Max(a.xMin, b.xMin), down = Mathf.Min(a.yMax, b.yMax) - Mathf.Max(a.yMin, b.yMin);
                if (across > .5f && down > .5f) faults.Add(Describe(parts[i]) + " over " + Describe(parts[j]));
            }
        return faults;
    }

    static bool Shown(VisualElement element, VisualElement card)
    {
        for (var e = element; e != null && e != card; e = e.parent)
            if (e.resolvedStyle.display == DisplayStyle.None || e.resolvedStyle.visibility == Visibility.Hidden) return false;
        return true;
    }

    static string Describe(VisualElement e) => e is Label label ? $"\"{label.text}\"" : e is RackFieldTag tag ? $"badge {tag.Value.Rank}" : e.GetClasses().FirstOrDefault() ?? "part";

    // How many lines the shown children of a wrapping row take.
    internal static int Lines(VisualElement row) =>
        row.Children().Where(c => c.resolvedStyle.display != DisplayStyle.None && c.layout.width > 0).Select(c => Mathf.Round(c.layout.y)).Distinct().Count();

    public int FormLines => Lines(form);

    // What the card shows, in one line for the player log.
    public string Describe()
    {
        static string Words(IEnumerable<VisualElement> parts) => string.Join(" ", parts.OfType<Label>()
            .Where(l => l.resolvedStyle.display != DisplayStyle.None && l.text != "").Select(l => l.text.Replace("\n", " / ")));
        bool shown(VisualElement e) => e.resolvedStyle.display != DisplayStyle.None;
        int listed = rows.Count(r => shown(r.Row));
        int outlined = Array.FindIndex(rows, r => shown(r.Row) && r.Row.ClassListContains("tablet-row-shown")) + 1;
        return $"where=\"{(shown(where) ? where.text : "")}\" tree=\"{name.text}\" chip=\"{(shown(chip) ? status.text : "")}\" " +
            $"form=\"{(shown(form) ? Words(form.Children()) : "")}\" note=\"{(shown(note) ? note.text.Replace("\n", " / ") : "")}\" " +
            $"list=\"{(shown(listHead) ? listTitle.text : "")}\" message=\"{(shown(message) ? message.text : "")}\" rows={listed} outlined={outlined} " +
            $"key=\"{(shown(symbols) ? Words(symbols.Query<Label>().ToList()) : "")}\"";
    }
    public int KeyLines => Lines(symbols);

    static VisualElement SymbolEntry(VisualElement into, string text)
    {
        var entry = UiKit.Box("symbol-entry");
        into.Add(entry);
        var icon = UiKit.Box("symbol-icon");
        entry.Add(icon);
        var label = UiKit.Add(entry, text, "symbol-text");
        label.enableRichText = false;
        return icon;
    }
}
