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
// Every layer and every pointer gesture uses the same north-up plot.
// The notebook gives that plot all the space above the sliding drawer.
internal sealed class RackTablet
{
    internal const TabletScope OpeningScope = TabletScope.Plantation;

    readonly RackTabletBody body = new();
    public RenderTexture ScreenImage => body.ScreenImage;
    public bool Contains(Vector2 pointer) => body.Contains(pointer);
    readonly VisualElement plot, ground, grain, crowns, canvas;
    internal readonly RackNotebook Book;
    readonly RackFieldTag[] tags = new RackFieldTag[5];
    RackHudState state;
    RackMapSummary[] visible;
    RackCrown[] drawOrder = Array.Empty<RackCrown>();
    Rect bounds;
    RackTabletView view;
    readonly MapPointer pointing = new();
    // The Crop Tree the map ranks this frame, worked out once so the badges, rings, lines and list all agree.
    string focused, infoTree;
    TabletScope framing = OpeningScope;
    MapGesture gesture;
    // Choose the initial scale after layout. Expanding or rotating the same
    // map keeps the player's centre, zoom and selection.
    bool frameOnLayout, adjusted;
    object drawn, grounded, placedFor;
    string laidOut;

    // A click that picked a tree on the map, with the tree's position in metres (x, z). The
    // second-half walk's tablet job asks for one inside the half still to mark.
    public event Action<Vector2> Picked;

    // The left edge of the guide card as a fraction of the window width; the tablet stays left of it.
    public float GuideLeft { get; set; } = 1;

    public RackTablet()
    {
        Book = new RackNotebook(body.Root);
        plot = Book.Plot;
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
        Book.Lower();
        pointing.Reset();
        infoTree = null;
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

    // Keep north and east at the same scale. The full plantation remains
    // available to pan, even when the guide frames just the working half.
    internal static RackTabletView UprightOpening(Rect area, Rect bounds, Rect section)
    {
        float fit = RackInk.Scale(area, bounds);
        if (fit <= 0 || section.height <= 0) return RackTabletView.Fit(bounds);
        float zoom = (area.height - 22) / (section.height * fit);
        return new RackTabletView(zoom, section.center).Clamped(bounds);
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
        // Short trees first, so the taller crowns lie on top as they do in the canopy.
        drawOrder = visible.SelectMany(m => m.Crowns).OrderBy(t => t.Height > 0 ? t.Height : t.Radius * 6).ThenBy(t => t.Radius).ToArray();
        var next = Rect.MinMaxRect(visible.Min(m => m.Bounds.xMin), visible.Min(m => m.Bounds.yMin),
            visible.Max(m => m.Bounds.xMax), visible.Max(m => m.Bounds.yMax));
        // A new mark keeps the view; a different set of racks starts from the opening frame.
        if (next != bounds)
        {
            adjusted = false;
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
        bool changed = state.Summaries != next.Summaries || state.Occupied != next.Occupied;
        if (state.Occupied != next.Occupied)
        {
            gesture.Cancel();
            frameOnLayout = true;
        }
        // An untouched map opens to the working section in the hand and
        // all racks in full screen. Keep a deliberate pan or zoom in both.
        if (state.Expanded != next.Expanded && !adjusted) frameOnLayout = true;
        state = next;
        if (state.Expanded) body.FullMap();
        else body.Present(GuideLeft);
        if (state.Display.TakeInspection() is string requested) infoTree = requested;
        if (Book.Page != state.Display.Page)
        {
            Book.Tab(state.Display.Page);
            gesture.Cancel();
        }
        if (changed) state.Waypoint.Check(state.Summaries);
        if (changed || visible == null) Fit();
        bool laidOutForMode = state.Expanded ? canvas.contentRect.width > RackTabletBody.ShortSide + 1 :
            Mathf.Abs(canvas.contentRect.width - RackTabletBody.ShortSide) < 1;
        if (Book.Mapping && frameOnLayout && laidOutForMode && canvas.contentRect.height > 0)
        {
            var rack = visible.FirstOrDefault(m => m.Rack == state.Occupied);
            Rect section = state.Guide.HasSection ? state.Guide.Section : rack?.Bounds ?? bounds;
            view = state.Expanded || framing == TabletScope.Rack
                ? Opening(framing, canvas.contentRect, bounds, state.Position)
                : UprightOpening(canvas.contentRect, bounds, section);
            frameOnLayout = false;
        }
        var mouse = Mouse.current;
        var point = mouse == null ? new Vector2(-1, -1) : body.Hit(mouse.position.ReadValue());
        bool pointer = state.Free && !state.Display.Looking && Application.isFocused && mouse != null;
        if (pointer && mouse.leftButton.wasPressedThisFrame)
        {
            bool hadPick = pointing.Picked != null;
            Book.Press(point, pointing, Find(pointing.Picked), state.Waypoint);
            if (hadPick && pointing.Picked == null) infoTree = null;
            state.Display.Open(Book.Page);
            if (Book.Mapping)
            {
                if (Book.Scope.worldBound.Contains(point)) Frame(Wider(framing, Complete));
                else if (Book.ZoomIn.worldBound.Contains(point)) ZoomBy(RackTabletView.WheelStep, null);
                else if (Book.ZoomOut.worldBound.Contains(point))
                {
                    if (view.Zoom <= RackTabletView.MinZoom && framing == TabletScope.Rack) Frame(Wider(framing, Complete));
                    else ZoomBy(1 / RackTabletView.WheelStep, null);
                }
                else if (plot.worldBound.Contains(point)) gesture.Press(point);
            }
        }
        if (Book.Mapping && pointer && mouse.rightButton.wasPressedThisFrame && plot.worldBound.Contains(point))
            gesture.Press(point, right: true);
        if (Book.Mapping) MapInput(pointer, mouse, point);
        else gesture.Cancel();
        if (logFrames)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_TABLET_PIN {0} {1}", state.Waypoint.Id ?? "-", state.TabletHelp);
        if (logFrames)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_MAP_VIEW {0:F3} {1:F3} {2:F3} {3} {4}",
                view.Centre.x, view.Centre.y, view.Zoom, pointing.Picked ?? "-", Book.Planning);
        bool partial = visible.Any(m => m.Partial);
        string extent = framing == TabletScope.Rack ? $"Rack {state.Occupied + 1}" :
            visible.Length == state.RackCount ? "All racks" :
            "Racks " + string.Join(" and ", visible.Select(m => m.Rack + 1));
        string focus = focused = FocusCrop();
        Book.Index(state, framing, view.Zoom, extent, partial, focus != null);
        if (Book.Planning)
        {
            Book.Plan(state.Summaries, state.RackCount, state.Projection);
            return;
        }
        if (!Book.Mapping)
        {
            string id = infoTree ?? state.InspectedId ?? pointing.Picked ?? state.Sighted;
            Book.TreeInfo(id, state.Summaries, state.Ranks, id == state.InspectedId ? state.Inspection : null,
                state.CandidatesFor, id != null && state.Lifted?.Contains(id) == true);
            return;
        }
        Book.Drawer(Find(pointing.Picked), state.Waypoint, Time.unscaledDeltaTime);
        PlaceTags(focus);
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
            state.Summaries, state.Ranks, state.Guide.Section, visible, focus, state.Suggested, state.Lens, state.Cue.Point, state.Cue.Shown);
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
        if (pointer && gesture.Held && (gesture.Right ? mouse.rightButton : mouse.leftButton).isPressed)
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
            // The final movement and release may arrive in the same frame.
            if (pointer) gesture.Hold(point);
            if (gesture.Release() && pointer && over)
            {
                pointing.Click(Nearest(local, area), point);
                infoTree = pointing.Picked;
                if (pointing.Picked != null && Find(pointing.Picked) is { } hit)
                {
                    // A change of aspect ratio at high zoom can crop the south
                    // edge. Centre the pick before the plot starts shrinking.
                    if (view.Zoom > 1) Move(new RackTabletView(view.Zoom, hit.Tree.Point).Clamped(bounds));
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
        adjusted = true;
        view = next;
    }

    // Zoom about the pointer, or about the middle of the map for the buttons.
    void ZoomBy(float factor, Vector2? local)
    {
        Rect area = canvas.contentRect;
        var anchor = local.HasValue ? view.Unproject(local.Value, area, bounds) : view.Centre;
        Move(view.ZoomAt(factor, anchor, bounds));
    }

    (RackMapSummary Map, RackCrown Tree)? Find(string id)
    {
        if (id == null) return null;
        foreach (var map in visible)
            foreach (var tree in map.Crowns)
                if (tree.Id == id) return (map, tree);
        return null;
    }

    // A quiet map until the player explicitly chooses a Crop Tree.
    string FocusCrop()
    {
        if (state.Ranks == null) return null;
        return pointing.Focus(id => Find(id) is { } f && f.Tree.Mark == "CropTree" &&
            f.Map.Rack == state.Occupied && state.Ranks.ContainsKey(id), () => state.LensCrop ?? state.Competitors?.CropId);
    }

    // ---- Competitor badges on the map -----------------------------------------------------------------------
    readonly Vector2?[] rankTrunks = new Vector2?[5];
    readonly Rect?[] tagBoxes = new Rect?[5];
    readonly string[] tagIds = new string[5];
    readonly Vector2[] tagSizes = new Vector2[5];
    readonly List<(Vector2 Centre, float Radius)> discs = new();
    static readonly Vector2[] Directions = Enumerable.Range(0, 24)
        .Select(i => new Vector2(Mathf.Cos(i * Mathf.PI / 12), Mathf.Sin(i * Mathf.PI / 12))).ToArray();

    internal static float ArrowRadius(float scale) => Mathf.Clamp(scale * 1.1f, 9, 15);
    // Reserve room for a legible C or H even at the full-screen overview scale.
    const float MinRoleRadius = 11;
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
            if (!box.HasValue) continue;
            placed.Add(box.Value);
            boxes[i] = box;
        }
    }

    static Rect? TagPosition(Rect area, Vector2?[] trunks, int index, Vector2 size, IReadOnlyList<(Vector2 Centre, float Radius)> discs,
        IReadOnlyList<Rect> blocks, List<Rect> placed)
    {
        Vector2 trunk = trunks[index].Value;
        Rect Around(Vector2 c) => new(c - size / 2, size);
        Rect? best = null;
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
                    if (trunks[j] is Vector2 other && Gap(box, other) < 6) clear = false;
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
        // Dense marks can block every radial sample. A leader may pass a
        // mark, but a tag must never cover a ranked trunk or another tag.
        if (best.HasValue) return best;
        for (float y = 1; y + size.y < area.height; y += 4)
            for (float x = 1; x + size.x < area.width; x += 4)
            {
                var box = new Rect(new Vector2(x, y), size);
                if (!placed.Any(r => r.Overlaps(box)) && !trunks.Any(t => t.HasValue && Gap(box, t.Value) < 6))
                    return box;
            }
        return null;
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

    void PlaceTags(string crop)
    {
        Rect area = canvas.contentRect;
        float scale = view.Scale(area, bounds);
        IReadOnlyList<RackRank> rows = null;
        if (crop != null) state.Ranks.TryGetValue(crop, out rows);
        var cropTree = crop == null ? null : Find(crop);
        float height = state.Expanded ? TagHeight(scale) : 34;
        var placeKey = (view.Zoom, view.Centre, area, state.Position, rows, state.Summaries, visible, height, state.Waypoint.Id);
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
            if (found.HasValue) rankTrunks[i] = view.Project(found.Value.Tree.Point, area, bounds);
        }
        if (again)
        {
            discs.Clear();
            discs.Add((view.Project(state.Position, area, bounds), ArrowRadius(scale)));
            if (state.Waypoint.Id != null)
                discs.Add((view.Project(state.Waypoint.Point, area, bounds) + Vector2.down * 19, 12));
            float badge = Mathf.Max(MinRoleRadius, BadgeRadius(scale));
            foreach (var tree in drawOrder)
            {
                if (string.IsNullOrEmpty(tree.Mark)) continue;
                var centre = view.Project(tree.Point, area, bounds);
                if (area.Contains(centre)) discs.Add((OnPage(centre, area, badge), badge));
            }
            PlaceTags(area, rankTrunks, tagSizes, discs, Array.Empty<Rect>(), tagBoxes);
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

    // A record of the map's share of the page in each hold and size, for checking the layout in a player.
    void LogLayout()
    {
        var page = body.Root.layout;
        var map = plot.layout;
        if (!(map.width > 0) || !(page.width > 0)) return;
        string line = FormattableString.Invariant(
            $"CCF_TABLET_LAYOUT pageName={Book.Page} expanded={state.Expanded} page={page.width:0}x{page.height:0} map={map.width:0}x{map.height:0} share={map.width * map.height / (page.width * page.height):0.00} glass={body.GlassPixels.x:0}x{body.GlassPixels.y:0} screen={Screen.width}x{Screen.height}");
        if (line == laidOut) return;
        laidOut = line;
        Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "{0}", line);
    }

    string Nearest(Vector2 local, Rect area)
    {
        // Within a crown, or near a small one: a fixed reach in panel units.
        float scale = view.Scale(area, bounds);
        return Pick(local, tagBoxes, tagIds, visible.SelectMany(map => map.Crowns).Select(tree =>
            (tree.Id, view.Project(tree.Point, area, bounds), Mathf.Max(14, tree.Radius * scale))));
    }

    // Marker sizes in panel units for a map scale (panel units per metre). They never shrink below
    // a size that reads at 1280x720, and never swamp a crown when zoomed in.
    internal static float RingRadius(float scale) => Mathf.Clamp(scale * .95f, 11, 26);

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
        Rect area = canvas.contentRect;
        var a = view.Project(r.min, area, bounds);
        var b = view.Project(r.max, area, bounds);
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
        Rect area = canvas.contentRect;
        if (visible == null || view.Scale(area, bounds) <= 0) return;
        Vector2 Project(Vector2 point) => view.Project(point, area, bounds);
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
        Rect area = canvas.contentRect;
        if (visible == null || view.Scale(area, bounds) <= 0) return;
        var picture = GrainPicture();
        float scale = view.Scale(area, bounds);
        var lo = view.Unproject(Vector2.zero, area, bounds);
        var hi = view.Unproject(area.size, area, bounds);
        var seen = Rect.MinMaxRect(Mathf.Max(bounds.xMin, Mathf.Min(lo.x, hi.x)), Mathf.Max(bounds.yMin, Mathf.Min(lo.y, hi.y)),
            Mathf.Min(bounds.xMax, Mathf.Max(lo.x, hi.x)), Mathf.Min(bounds.yMax, Mathf.Max(lo.y, hi.y)));
        for (float x = Mathf.Floor(seen.xMin / GrainTileM) * GrainTileM; x < seen.xMax; x += GrainTileM)
            for (float z = Mathf.Floor(seen.yMin / GrainTileM) * GrainTileM; z < seen.yMax; z += GrainTileM)
                Quad(ctx, picture, view.Project(new Vector2(x + GrainTileM / 2, z + GrainTileM / 2), area, bounds), GrainTileM * scale / 2, 0, new Color32(255, 255, 255, 255));
    }

    // Each crown is the 2D game's own picture for its species, at its real radius, turned by the tree so
    // neighbours differ, with a soft shadow in its own shape. Taller trees shade their neighbours.
    void DrawCrowns(MeshGenerationContext ctx)
    {
        Rect area = canvas.contentRect;
        if (visible == null || view.Scale(area, bounds) <= 0) return;
        DrawCanopy(ctx, area, view, bounds, drawOrder);
    }

    internal static void DrawCanopy(MeshGenerationContext ctx, Rect area, RackTabletView view, Rect bounds, RackCrown[] drawOrder)
    {
        float scale = view.Scale(area, bounds);
        // Paint in height order. A shadow below the entire stand disappears wherever crowns overlap.
        foreach (var tree in drawOrder)
        {
            float radius = Mathf.Max(3, tree.Radius * scale);
            var at = view.Project(tree.Point, area, bounds);
            if (!area.Overlaps(new Rect(at - Vector2.one * (radius * 1.7f), Vector2.one * (radius * 3.4f)))) continue;
            int seed = Seed(tree.Id);
            var picture = RackMapInk.CrownPicture(tree.Species, seed);
            if (!picture) continue;
            float angle = seed % 360 * 67 * Mathf.Deg2Rad;
            Quad(ctx, picture, at + new Vector2(.22f, -.1f) * radius, radius * 1.08f, angle, new Color32(0, 0, 0, 195));
            Crown(ctx, picture, at, radius, angle);
        }
    }

    // The Stand Map's light comes from the west-south-west. Keep it fixed as
    // individual pictures turn. Four triangles share a sunlit tip over darker skirts.
    static void Crown(MeshGenerationContext ctx, Texture2D picture, Vector2 centre, float radius, float angle)
    {
        var mesh = ctx.Allocate(5, 12, picture);
        var x = new Vector2(Mathf.Cos(angle), Mathf.Sin(angle));
        var y = new Vector2(-x.y, x.x);
        void Corner(Vector2 side, float u, float v)
        {
            byte light = (byte)(97 - 42 * side.x + 19 * side.y);
            var point = centre + side * radius;
            mesh.SetNextVertex(new Vertex { position = new Vector3(point.x, point.y, Vertex.nearZ),
                tint = new Color32(light, light, light, 255), uv = new Vector2(u, v) });
        }
        Corner(-x - y, 0, 1);
        Corner(x - y, 1, 1);
        Corner(x + y, 1, 0);
        Corner(-x + y, 0, 0);
        mesh.SetNextVertex(new Vertex { position = new Vector3(centre.x, centre.y, Vertex.nearZ),
            tint = new Color32(255, 255, 244, 255), uv = new Vector2(.5f, .5f) });
        for (ushort i = 0; i < 4; i++)
        {
            mesh.SetNextIndex(i);
            mesh.SetNextIndex((ushort)((i + 1) % 4));
            mesh.SetNextIndex(4);
        }
    }

    // Drawn over the crowns in the Woodland Map's order: rack edges, then marks, with the tree in question
    // on top. RackMapInk holds the colours and where they come from.
    void Draw(MeshGenerationContext ctx)
    {
        var p = ctx.painter2D;
        Rect area = canvas.contentRect;
        if (visible == null || view.Scale(area, bounds) <= 0) return;
        float scale = view.Scale(area, bounds);
        Vector2 Project(Vector2 point) => view.Project(point, area, bounds);
        Color gold = RackMapInk.CropGold;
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
                {
                    float size = Marker(hint.Tree.Radius, RackMapInk.CandidateScale, scale);
                    if (state.HabitatLens) RackMapInk.Dashed(p, Project(hint.Tree.Point), size, RackMapInk.HabitatGreen, 2, 4, 3);
                    else RackMapInk.Solid(p, Project(hint.Tree.Point), size, RackMapInk.CandidateAmber, 2);
                }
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
        float radius = BadgeRadius(scale);
        foreach (var tree in marked)
        {
            var c = Project(tree.Point);
            if (!area.Contains(c)) continue;
            DrawBadge(p, c, area, radius, tree.Mark);
        }
        if (state.Waypoint.Id != null && Find(state.Waypoint.Id) is { } pin)
            RackMapInk.Waypoint(p, Project(pin.Tree.Point));
        else if (state.Cue.Shown && bounds.Contains(state.Cue.Point))
            RackMapInk.Solid(p, Project(state.Cue.Point), 14, gold, 3);
        PlayerArrow(p, at, d, arrow);
    }

    internal static void DrawBadge(Painter2D p, Vector2 c, Rect area, float radius, string mark)
    {
        if (mark is "CropTree" or "HabitatTree")
        {
            radius = Mathf.Max(MinRoleRadius, radius);
            RackMapInk.RoleBadge(p, OnPage(c, area, radius), radius, mark == "CropTree");
        }
        else RackMapInk.FellBadge(p, OnPage(c, area, radius), radius);
    }

    internal static void PlayerArrow(Painter2D p, Vector2 at, Vector2 d, float arrow)
    {
        Color gold = RackMapInk.CropGold;
        var side = new Vector2(-d.y, d.x);
        RackInk.Disc(p, at, arrow, RackMapInk.Tag);
        RackInk.Disc(p, at, arrow, gold, 2.4f);
        RackInk.Stroke(p, gold, 0, at + d * (.65f * arrow), at + (side * .48f - d * .5f) * arrow,
            at - d * (.24f * arrow), at - (side * .48f + d * .5f) * arrow);
    }
}
