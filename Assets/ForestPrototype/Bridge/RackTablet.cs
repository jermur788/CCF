using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UIElements;

// This screen receives display summaries only. A map pick is local to the
// tablet and can never become a physics target or a proposal.
internal sealed class RackTablet
{
    readonly RackTabletBody body = new();
    readonly VisualElement plot, content, plan;
    readonly Label inspectTab, planTab, entries, previous, nextPage, pageNumber;
    bool showPlan;
    int page;
    const int PageSize = 5;
    readonly Label scope, coverage, selection, facts, badge, back, draft;
    RackHudState state;
    RackMapSummary[] visible;
    Rect bounds;
    string picked;
    bool whole;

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
        UiKit.Add(tools, "N  ↑", "tablet-accent");
        plot = UiKit.Box("tablet-plot");
        map.Add(plot);
        plot.generateVisualContent += ctx => Draw(ctx.painter2D);
        coverage = UiKit.Add(map, "", "tablet-caption");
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
        picked = null;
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
        bounds = Rect.MinMaxRect(visible.Min(m => m.Bounds.xMin), visible.Min(m => m.Bounds.yMin),
            visible.Max(m => m.Bounds.xMax), visible.Max(m => m.Bounds.yMax));
        if (picked != null && !visible.Any(m => m.Crowns.Any(t => t.Id == picked))) picked = null;
    }

    public void Render(in RackHudState next)
    {
        bool changed = state.Summaries != next.Summaries;
        state = next;
        body.Present(state.Hold, state.Expanded);
        if (changed) Fit();
        var staged = state.Summaries.First(m => m.Rack == state.Occupied).Draft;
        int lastPage = Mathf.Max(0, (staged.Count - 1) / PageSize);
        page = Mathf.Min(page, lastPage);
        bool complete = state.Available == state.RackCount;
        var mouse = Mouse.current;
        if (Application.isFocused && mouse?.leftButton.wasPressedThisFrame == true)
        {
            var point = body.Hit(mouse.position.ReadValue());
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
            else if (back.worldBound.Contains(point)) picked = null;
            else if (plot.worldBound.Contains(point)) Pick(plot.WorldToLocal(point));
        }
        scope.text = !complete ? "Whole view unavailable" : whole ? "Show two racks" : "Show whole plantation";
        coverage.text = (whole && complete ? "Whole plantation" : visible.Length == 1 ? "One rack" : "Two racks")
            + $"   ·   {visible.Length} of {state.RackCount}";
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
        Inspect();
        plot.MarkDirtyRepaint();
    }

    void Inspect()
    {
        back.style.display = picked == null ? DisplayStyle.None : DisplayStyle.Flex;
        if (picked != null)
            foreach (var map in visible)
                foreach (var tree in map.Crowns)
                    if (tree.Id == picked)
                    {
                        selection.text = "MAP PICK";
                        facts.text = RackStand.Species(tree.Species);
                        badge.text = RackStand.Name(map.Rack + 1, tree.Id) + "\n" + (RackStand.Label(tree.Mark) ?? "No mark");
                        return;
                    }
        selection.text = "IN YOUR SIGHTS";
        facts.text = state.Species;
        badge.text = state.Name == null ? "Pick a tree on the map." :
            state.Name + "\n" + (state.Badge ?? "No mark") + "\n" + state.Details.Replace(" · Height", "\nHeight");
        if (state.Expanded && state.Hold != TabletHold.Portrait && state.Name != null)
            badge.text += "\n\n" + state.Form;
    }

    float Scale => RackInk.Scale(plot.contentRect, bounds);
    Vector2 Project(Vector2 point) => plot.contentRect.center +
        Vector2.Scale(point - bounds.center, new Vector2(Scale, -Scale));

    void Pick(Vector2 point)
    {
        float nearest = 16;
        foreach (var map in visible)
            foreach (var tree in map.Crowns)
            {
                float distance = Vector2.Distance(point, Project(tree.Point));
                if (distance >= nearest) continue;
                picked = tree.Id;
                nearest = distance;
            }
    }

    void Draw(Painter2D p)
    {
        if (visible == null || Scale <= 0) return;
        Color gold = new Color32(247,217,131,255);
        Vector2? highlight = null;
        foreach (var map in visible)
        {
            var a = Project(map.Bounds.min);
            var b = Project(map.Bounds.max);
            RackInk.Stroke(p, map.Rack == state.Occupied ? gold : Color.gray, 2,
                a, new Vector2(a.x,b.y), b, new Vector2(b.x,a.y), a);
            foreach (var tree in map.Crowns)
            {
                var point = Project(tree.Point);
                if (tree.Id == picked) highlight = point;
                var colour = tree.Species == "sitka-spruce" ? new Color32(116,173,140,255) : new Color32(190,193,113,255);
                RackInk.Disc(p, point, Mathf.Clamp(Scale * .65f, 2, 8), colour);
            }
        }
        foreach (var map in visible)
            foreach (var tree in map.Crowns)
                if (!string.IsNullOrEmpty(tree.Mark))
                {
                    var point = Project(tree.Point);
                    RackInk.Disc(p, point, 13, Color.black);
                    RackInk.Symbol(p, point, tree.Mark, 8);
                }
        var c = Project(state.Position);
        var d = new Vector2(state.Heading.x, -state.Heading.y);
        var side = new Vector2(-d.y, d.x);
        RackInk.Stroke(p, gold, 0, c + d * 17, c - d * 10 + side * 11, c - d * 4, c - d * 10 - side * 11);
        if (highlight.HasValue) RackInk.Disc(p, highlight.Value, 16, gold, 4);
    }
}
