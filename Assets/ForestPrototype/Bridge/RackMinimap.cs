using System.Linq;
using UnityEngine;
using UnityEngine.UIElements;

// A north-up window over the same crowns as the tablet. Keep the canopy cached
// while only the player's position and heading change.
internal sealed class RackMinimap : VisualElement
{
    readonly RackOverhead overhead;
    RackMapSummary[] maps;
    readonly VisualElement symbols;
    RackHudState state;
    RackCrown[] trees;
    Rect bounds;
    RackTabletView view;

    public RackMinimap(RackOverhead overhead)
    {
        this.overhead = overhead;
        AddToClassList("corner-map");
        pickingMode = PickingMode.Ignore;
        generateVisualContent += ctx =>
        {
            if (trees != null) overhead.Paint(ctx, contentRect, view, bounds);
        };
        symbols = new VisualElement { pickingMode = PickingMode.Ignore };
        symbols.AddToClassList("tablet-layer");
        symbols.generateVisualContent += Draw;
        Add(symbols);
    }

    public void Render(in RackHudState next)
    {
        bool show = next.Minimap && !next.Raised && next.Hud != FootHud.Hidden && next.Competitors == null &&
            next.Page != RackPage.Inspect && next.Summaries?.Count > 0;
        style.display = show ? DisplayStyle.Flex : DisplayStyle.None;
        if (!show) return;
        if (state.Summaries != next.Summaries || state.Occupied != next.Occupied)
        {
            maps = RackTablet.VisibleMaps(next.Summaries, next.Occupied, false);
            if (maps.Length == 0) return;
            bounds = Rect.MinMaxRect(maps.Min(m => m.Bounds.xMin), maps.Min(m => m.Bounds.yMin),
                maps.Max(m => m.Bounds.xMax), maps.Max(m => m.Bounds.yMax));
            view = RackTabletView.Fit(bounds);
            trees = maps.SelectMany(m => m.Crowns).ToArray();
            MarkDirtyRepaint();
        }
        if (overhead.Update(contentRect, view, bounds, maps, next.Summaries, next.Occupied, 2)) MarkDirtyRepaint();
        state = next;
        symbols.MarkDirtyRepaint();
    }

    void Draw(MeshGenerationContext context)
    {
        if (trees == null) return;
        var p = context.painter2D;
        Vector2 At(Vector2 point) => view.Project(point, symbols.contentRect, bounds);
        foreach (var t in trees)
        {
            if (t.Mark == "CropTree") RackMapInk.Crop(p, At(t.Point), 6);
            else if (t.Mark == "HabitatTree") RackMapInk.HabitatBadge(p, At(t.Point), 6);
            else if (t.Mark is "PendingFell" or "ApprovedFell") RackMapInk.FellBadge(p, At(t.Point), 6);
        }
        if (state.Cue.Shown && bounds.Contains(state.Cue.Point)) RackMapInk.Waypoint(p, At(state.Cue.Point));
        RackTablet.PlayerArrow(p, At(state.Position), RackTabletView.Arrow(state.Heading), 9);
    }
}
