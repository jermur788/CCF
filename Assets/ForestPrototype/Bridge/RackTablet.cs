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

// Hovering never changes which Crop Tree is selected.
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
    readonly RackOverhead overhead;
    public RenderTexture ScreenImage => body.ScreenImage;
    public bool Contains(Vector2 pointer) => body.Contains(pointer);
    readonly VisualElement plot, ground, grain, crowns, canvas;
    internal readonly RackNotebook Book;
    RackHudState state;
    RackMapSummary[] visible;
    RackCrown[] drawOrder = Array.Empty<RackCrown>();
    Rect bounds;
    RackTabletView view;
    readonly MapPointer pointing = new();
    // The Crop Tree the map ranks this frame, worked out once so the rings and lines agree.
    string focused, infoTree;
    TabletScope framing = OpeningScope;
    MapGesture gesture;
    // Choose the initial scale after layout. Expanding or rotating the same
    // map keeps the player's centre, zoom and selection.
    bool frameOnLayout, adjusted;
    object drawn, grounded;
    string laidOut;

    // A click that picked a tree on the map, with the tree's position in metres (x, z). The
    // second-half walk's tablet job asks for one inside the half still to mark.
    public event Action<Vector2> Picked;

    public RackTablet(RackOverhead overhead = null)
    {
        this.overhead = overhead ?? new RackOverhead();
        Book = new RackNotebook(body.Root);
        plot = Book.Plot;
        // Floor, grain, crowns, then marks: each on its own layer, so the drawing order never depends
        // on how one element mixes pictures and vector strokes. The plot's overflow clip trims them all.
        ground = Layer(DrawGround);
        grain = Layer(DrawGrain);
        crowns = Layer(DrawCrowns);
        canvas = Layer(Draw);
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

    public void Dispose() { overhead.Dispose(); body.Dispose(); }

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

    // Fit the whole active rack and allow some room for its neighbours. The dashed
    // working half is a guide overlay, never the rectangle that controls the zoom.
    internal static RackTabletView UprightOpening(Rect area, Rect bounds, Rect rack)
    {
        float fit = RackInk.Scale(area, bounds);
        if (fit <= 0 || rack.width <= 0 || rack.height <= 0) return RackTabletView.Fit(bounds);
        float zoom = .9f * RackInk.Scale(area, rack) / fit;
        return new RackTabletView(zoom, rack.center).Clamped(bounds);
    }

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
        drawOrder = visible.SelectMany(m => m.Crowns).ToArray();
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
        // An untouched map opens to the working rack in the hand and
        // all racks in full screen. Keep a deliberate pan or zoom in both.
        if (state.Expanded != next.Expanded && !adjusted) frameOnLayout = true;
        state = next;
        if (state.Expanded) body.FullMap();
        else body.Present();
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
            view = state.Expanded ? RackTabletView.Fit(bounds)
                : UprightOpening(canvas.contentRect, bounds, rack?.Bounds ?? bounds);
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
        LogLayout();
        float density = state.Expanded ? Screen.width / 1080f : body.GlassPixels.x / RackTabletBody.ShortSide;
        if (overhead.Update(canvas.contentRect, view, bounds, visible, state.Summaries, state.Occupied, density)) crowns.MarkDirtyRepaint();
        var floorKey = (view.Zoom, view.Centre, canvas.contentRect, visible, state.Summaries);
        if (!floorKey.Equals(grounded))
        {
            grounded = floorKey;
            ground.MarkDirtyRepaint();
            grain.MarkDirtyRepaint();
            crowns.MarkDirtyRepaint();
        }
        var key = (view.Zoom, view.Centre, canvas.contentRect, state.Position, state.Heading, pointing.Hovered, pointing.Picked, state.Waypoint.Id,
            state.Summaries, state.Ranks, state.Guide.Section, visible, focus, state.Suggested, state.Lens, state.Cue.Point, state.Cue.Shown,
            state.Saplings, state.PlannedPlanting);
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
                    // In the guided second half the map click itself is the waypoint gesture.
                    if (state.Replicate && state.Guide.HasSection && state.Guide.Section.Contains(hit.Tree.Point) && !hit.Tree.MapOnly)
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
            f.Map.Rack == state.Occupied && state.Ranks.ContainsKey(id), () => state.LensCrop);
    }

    internal static float ArrowRadius(float scale) => Mathf.Clamp(scale * 1.1f, 9, 15);
    // Reserve room for a legible C or H even at the full-screen overview scale.
    const float MinRoleRadius = 11;
    internal static float BadgeRadius(float scale) => Mathf.Clamp(scale * .55f, 6, 11.7f);
    // A mark or a rival line never moves a tree's click target away from its crown.
    internal static string Pick(Vector2 local, IEnumerable<(string Id, Vector2 At, float Reach)> trees)
    {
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
        return Pick(local, visible.SelectMany(map => map.Crowns).Select(tree =>
            (tree.Id, view.Project(tree.Point, area, bounds), Mathf.Max(14, tree.Radius * scale))));
    }

    // Marker sizes in panel units for a map scale (panel units per metre). They never shrink below
    // a size that reads at 1280x720, and never swamp a crown when zoomed in.
    internal static float RingRadius(float scale) => Mathf.Clamp(scale * .95f, 11, 26);

    Vector2[] Corners(Rect r)
    {
        Rect area = canvas.contentRect;
        var a = view.Project(r.min, area, bounds);
        var b = view.Project(r.max, area, bounds);
        return new[] { a, new Vector2(a.x, b.y), b, new Vector2(b.x, a.y), a };
    }

    // The extraction racks run along the edges two racks share. The 3D floor wears a strip there with two
    // wheel ruts (RackRelief: 1.65 m to each side, ruts 0.68 m from the middle); the map draws the same.
    // Woodland Builder cuts east-west bands, including across tapered fields.
    // Intersect the actual outline segments so a track ends at the shorter edge.
    internal static IEnumerable<(Vector2 Start, Vector2 End)> SharedEdges(IReadOnlyList<RackMapSummary> maps)
    {
        foreach (var a in maps)
        foreach (var b in maps)
        {
            if (a.Rack >= b.Rack) continue;
            for (int i = 0; i < a.Outline.Count; i++)
            for (int j = 0; j < b.Outline.Count; j++)
            {
                var p = a.Outline[i];
                var q = a.Outline[(i + 1) % a.Outline.Count];
                var r = b.Outline[j];
                var s = b.Outline[(j + 1) % b.Outline.Count];
                int across = Mathf.Abs(q.x - p.x) < .01f ? 0 : 1;
                int along = 1 - across;
                if (Mathf.Abs(q[across] - p[across]) > .01f || Mathf.Abs(r[across] - p[across]) > .01f ||
                    Mathf.Abs(s[across] - p[across]) > .01f) continue;
                float lo = Mathf.Max(Mathf.Min(p[along], q[along]), Mathf.Min(r[along], s[along]));
                float hi = Mathf.Min(Mathf.Max(p[along], q[along]), Mathf.Max(r[along], s[along]));
                if (hi <= lo) continue;
                p[along] = lo;
                q[across] = p[across];
                q[along] = hi;
                yield return (p, q);
            }
        }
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
        foreach (var (start, end) in SharedEdges(state.Summaries))
        {
            var across = start.x == end.x ? Vector2.right : Vector2.up;
            void Strip(float offset, float halfWidth, Color colour)
            {
                var low = across * (offset - halfWidth);
                var high = across * (offset + halfWidth);
                RackInk.Stroke(p, colour, 0, Project(start + low), Project(start + high),
                    Project(end + high), Project(end + low));
            }
            Strip(0, WornHalfWidth, RackMapInk.Worn);
            Strip(-RutOffset, RutHalfWidth, RackMapInk.Rut);
            Strip(RutOffset, RutHalfWidth, RackMapInk.Rut);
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

    void DrawCrowns(MeshGenerationContext ctx) => overhead.Paint(ctx, canvas.contentRect, view, bounds);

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
            RackInk.Dashed(p, new Color(0, 0, 0, .35f), here ? 4.5f : 3.5f, box, 7.8f, 4.7f, area);
            RackInk.Dashed(p, edge, here ? 2 : 1.4f, box, 7.8f, 4.7f, area);
        }
        // The section the guide is asking about.
        if (state.Guide.HasSection)
        {
            var a = Project(state.Guide.Section.min);
            var b = Project(state.Guide.Section.max);
            var box = Rect.MinMaxRect(Mathf.Min(a.x, b.x), Mathf.Min(a.y, b.y), Mathf.Max(a.x, b.x), Mathf.Max(a.y, b.y));
            RackInk.Stroke(p, new Color(1, .84f, .48f, .06f), 0, box.min, new Vector2(box.xMin, box.yMax), box.max, new Vector2(box.xMax, box.yMin));
            RackInk.Dashed(p, RackMapInk.Tag, 7, box, 15, 8, area);
            RackInk.Dashed(p, gold, 3.5f, box, 15, 8, area);
        }
        // Save the Stand Map corners for an explicit pick. Hover stays light over the crowns.
        if (pointing.Picked != null && Find(pointing.Picked) is { } picked)
            RackMapInk.Brackets(p, Project(picked.Tree.Point),
                RackMapInk.OnGlass(picked.Tree.Radius, RackMapInk.BracketScale, scale), 3.5f);
        if (pointing.Hovered != null && pointing.Hovered != pointing.Picked && Find(pointing.Hovered) is { } hover)
            RackInk.Disc(p, Project(hover.Tree.Point),
                RackMapInk.OnGlass(hover.Tree.Radius, RackMapInk.BracketScale, scale), RackMapInk.Bracket, 1.8f);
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
        float radius = BadgeRadius(scale);
        foreach (var tree in marked)
        {
            var c = Project(tree.Point);
            if (!area.Contains(c)) continue;
            DrawBadge(p, c, area, radius, tree.Mark);
        }
        // Saplings have no selectable trunk. Keep their symbols out of the crown hit test.
        void Sapling(Vector2 point, bool planned)
        {
            var c = Project(point);
            if (!area.Contains(c) || !visible.Any(map => map.Contains(point))) return;
            RackInk.Disc(p, c, 7, RackMapInk.Tag);
            RackInk.Stroke(p, RackMapInk.HabitatGreen, 2, c + new Vector2(-4, -3), c, c + new Vector2(4, -3));
            RackInk.Stroke(p, RackMapInk.HabitatGreen, 2, c, c + Vector2.up * 4);
            if (planned) RackMapInk.Dashed(p, c, 8, gold, 2, 4, 3);
        }
        foreach (var point in state.Saplings) Sapling(point, false);
        foreach (var point in state.PlannedPlanting) Sapling(point, true);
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
