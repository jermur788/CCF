using System;
using UnityEngine;
using UnityEngine.UIElements;

// Field Frame is a projection of a walk. Buttons issue navigation or colour
// commands only. Neither the view nor the map has access to a session.
internal sealed class RackWalkHud : IRackHudView
{
    public event Action<RackCommand> Command;
    readonly VisualElement layer, top, bottom, notes, map, selectors, reticle, drawing, scale;
    readonly Label rack, objective, draft, species, identity, detail, controls, notice, cue, location, you;
    readonly Label[] counts = new Label[3];
    readonly Button[] colours = new Button[3];
    readonly Button previous, next;
    static readonly string[] Kinds = { "CropTree", "HabitatTree", "PendingFell" };
    static readonly string[] Names = { "Crop", "Habitat", "Fell" };
    readonly VisualElement tabletBar;
    readonly Label sight, sightTool, sightKeys;
    readonly Button grip, size, hud;
    RackTablet tablet;
    RackHudState state;
    string noteKey;
    readonly bool logFrames = Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") == "1";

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

    Button Action(VisualElement parent, string text, RackCommand command, string style)
    {
        var button = new Button(() => Command?.Invoke(command)) { text = text, focusable = false };
        button.AddToClassList("field-button");
        button.AddToClassList(style);
        parent.Add(button);
        return button;
    }

    static void Visible(VisualElement element, bool show) =>
        element.style.display = show ? DisplayStyle.Flex : DisplayStyle.None;

    public RackWalkHud(VisualElement root)
    {
        root.styleSheets.Add(Resources.Load<StyleSheet>("WalkOverlays"));
        layer = Box(root, "rack-hud");
        top = Box(layer, "field-row", "field-band", "field-top");
        rack = Text(top, "", "title", "field-name");
        objective = Text(top, "", "field-objective");
        draft = Text(top, "", "field-draft");

        bottom = Box(layer, "field-row", "field-band", "field-bottom");
        var info = Box(bottom, "field-info");
        species = Text(info, "", "title", "field-name");
        identity = Text(info, "", "field-trait");
        detail = Text(info, "", "field-trait");
        selectors = Box(bottom, "field-row");
        for (int i = 0; i < 3; i++)
        {
            var command = new[] { RackCommand.Crop, RackCommand.Habitat, RackCommand.Fell }[i];
            colours[i] = Action(selectors, "", command, "field-colour");
            colours[i].AddToClassList(Kinds[i]);
            Icon(colours[i], Kinds[i]);
        }
        Text(selectors, "U / Backspace\nClear", "field-clear");
        controls = Text(bottom, "", "field-controls");

        reticle = Box(layer, "field-reticle");
        reticle.generateVisualContent += ctx => RackInk.Reticle(ctx.painter2D, state.InReach, state.Spray);
        cue = Text(layer, "", "field-cue");
        notice = Text(layer, "", "field-notice");
        notes = Box(layer, "field-notes");
        map = Box(layer, "field-map");
        var panel = Box(map, "field-map-panel");
        var head = Box(panel, "field-row", "field-spread");
        Text(head, "Woodland", "title", "field-name");
        Text(head, "N", "field-gold");
        drawing = Box(panel, "field-plot");
        drawing.generateVisualContent += ctx => RackInk.Map(ctx.painter2D, drawing.contentRect, state);
        var key = Box(panel, "field-row", "field-scale");
        you = Text(key, "", "field-flex");
        scale = Box(key, "field-rule");
        Text(key, "5 m");
        for (int i = 0; i < 3; i++)
        {
            var row = Box(panel, "field-row", "field-count");
            Icon(row, Kinds[i]);
            Text(row, Names[i], "field-flex");
            counts[i] = Text(row, "");
        }
        var pager = Box(map, "field-row", "field-pages", "field-spread");
        previous = Action(pager, "<", RackCommand.Previous, "field-arrow");
        previous.tooltip = "Previous rack";
        location = Text(pager, "");
        next = Action(pager, ">", RackCommand.Next, "field-arrow");
        next.tooltip = "Next rack";
        sight = Text(layer, "", "sight-chip", "sight-tree");
        sightTool = Text(layer, "", "sight-chip", "sight-tool");
        sightKeys = Text(layer, "", "sight-chip", "sight-keys");
        Visible(sight, false);
        Visible(sightTool, false);
        Visible(sightKeys, false);
        tabletBar = Box(layer, "field-row", "tablet-bar");
        grip = Action(tabletBar, "", RackCommand.CycleHold, "tablet-switch");
        size = Action(tabletBar, "", RackCommand.ToggleSize, "tablet-size");
        hud = Action(tabletBar, "", RackCommand.CycleHud, "tablet-switch");
        Text(tabletBar, "T  Lower  ·  WASD  Walk", "tablet-hint");
        Visible(tabletBar, false);
        root.RegisterCallback<DetachFromPanelEvent>(_ => tablet?.Dispose());
        // Never flash marking controls before the first state arrives.
        Visible(selectors, false);
        Visible(notes, false);
        Visible(reticle, false);
        Visible(cue, false);
        Visible(notice, false);
    }

    static void Icon(VisualElement parent, string kind)
    {
        var icon = Box(parent, "field-icon");
        icon.generateVisualContent += ctx => RackInk.Symbol(ctx.painter2D, icon.contentRect.center, kind, 6);
    }

    public void Show(bool visible)
    {
        Visible(layer, visible);
        if (!visible) tablet?.Hide();
    }

    public bool ContainsPointer(Vector2 screenPosition)
    {
        var point = RuntimePanelUtils.ScreenToPanel(layer.panel,
            new Vector2(screenPosition.x, Screen.height - screenPosition.y));
        bool Over(VisualElement item) => item.resolvedStyle.display != DisplayStyle.None && item.worldBound.Contains(point);
        return Over(top) || Over(bottom) || Over(map) || Over(notes) || Over(notice) ||
            Over(sight) || Over(sightTool) || Over(sightKeys);
    }

    public void Render(in RackHudState s)
    {
        if (logFrames && !s.Free && s.Page != RackPage.Inspect && Application.isFocused && UnityEngine.Cursor.lockState == CursorLockMode.Locked)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_WALK_FRAME {0} {1}", Time.frameCount, Time.unscaledDeltaTime);

        Visible(tabletBar, s.Raised);
        if (s.Raised)
        {
            tablet ??= new RackTablet();
            tablet.Render(s);
            grip.text = "G    " + (s.Hold switch {
                TabletHold.Portrait => "Portrait 90°", TabletHold.Straight => "Straight on",
                TabletHold.Towards => "Angled towards", _ => "Angled away"
            });
            size.text = s.Expanded ? "B   Compact" : "B   Expand";
            hud.text = "R    " + (s.Hud switch {
                FootHud.FieldFrame => "Field Frame", FootHud.MinimalSight => "Minimal Sight", _ => "Hidden"
            });
        }
        else if (state.Raised) tablet?.Hide();
        if (state.Map != s.Map || state.Position != s.Position || state.Heading != s.Heading)
            drawing.MarkDirtyRepaint();
        if (state.Spray != s.Spray || state.InReach != s.InReach) reticle.MarkDirtyRepaint();
        state = s;
        bool frame = s.Hud == FootHud.FieldFrame;
        bool minimal = s.Hud == FootHud.MinimalSight;
        bool visible = s.Hud != FootHud.Hidden;
        Visible(top, frame);
        Visible(bottom, frame);
        Visible(map, frame && !s.Raised);
        Visible(sight, minimal && !s.Raised && s.Name != null);
        Visible(sightTool, minimal && !s.Raised && s.Marking);
        Visible(sightKeys, minimal);
        sightKeys.EnableInClassList("tablet-keys", s.Raised);
        sight.text = s.Species + "    ·    " + s.Name + "\n" + s.Form + "\n" + (s.Badge ?? "No mark");
        sightTool.text = s.Spray == null ? "C   Crop     H   Habitat     X   Fell" : "Spray    " + RackStand.Label(s.Spray);
        sightKeys.text = s.Raised ? $"Rack {s.Occupied + 1}    ·    Read only" :
            (s.Marking ? "Left   Spray     Right   Clear      ·      " : "") + "E   Inspect     T   Tablet     R   HUD     Esc   Menu";
        rack.text = $"Rack {s.Occupied + 1}" + (s.Marking ? "" : "   ·   View only");
        var p = s.Progress;
        objective.text = !s.Teaching ? "" :
            $"Crop Trees {p.Crop}/1       Habitat Trees {p.Habitat}/1       Competitors {p.Fell}/2" +
            (s.Complete ? "     Esc   Return to Management" : "");
        draft.text = s.Marking ? $"DRAFT WORK PLAN     Crop {s.Draft.Crop}    Habitat {s.Draft.Habitat}    Fell {s.Draft.Fell}" : "";
        species.text = s.Species + (s.Badge == null ? "" : "  ·  " + s.Badge);
        identity.text = s.Name == null ? "" : s.Name + "  ·  " + s.Form;
        detail.text = s.Details;
        bool offer = s.Marking && s.Page != RackPage.Inspect && (s.Name == null || s.InReach);
        Visible(selectors, offer && !s.Raised);
        Visible(reticle, visible && s.Marking && !s.Raised);
        bool showCue = s.Page == RackPage.Mark && s.InReach && s.LessonTree == s.Name;
        Visible(cue, frame && showCue && !s.Raised);
        cue.text = showCue ? s.Name : "";
        for (int i = 0; i < 3; i++)
        {
            bool chosen = s.Spray == Kinds[i];
            colours[i].EnableInClassList("in-hand", chosen);
            colours[i].EnableInClassList("guide-next", i == 0 && s.Page == RackPage.Mark);
            colours[i].text = "CHX"[i] + "   " + Names[i] + "\n" +
                (i == 0 ? "Blue ring" : i == 1 ? "White triangle" : "Orange slashes");
        }
        string spray = s.Spray switch {
            "CropTree" => "Left spray Crop", "HabitatTree" => "Left spray Habitat",
            "PendingFell" => "Left spray Fell", _ => "Left spray · Pick C, H or X"
        };
        controls.text = (offer ? spray + " · Right clear\n" : "") +
            (s.Free ? "Tab Resume look" : "Tab Free cursor") + " · E Inspect · Esc Menu";
        if (s.Raised) controls.text = "Tablet raised   ·   View only\nT   Resume look    ·    Esc   Menu";
        else controls.text += "\nT Tablet · R HUD";
        Visible(notice, visible && !s.Raised && (s.Notice != null || s.Sending));
        notice.text = s.Sending ? "Checking with Management…" : s.Notice ?? "";
        location.text = $"Rack {s.Map.Rack + 1} of {s.RackCount}";
        previous.SetEnabled(s.Available > 1);
        next.SetEnabled(s.Available > 1);
        you.text = s.Map.Rack == s.Occupied ? "You" : $"In Rack {s.Occupied + 1}";
        if (drawing.contentRect.width > 0)
            scale.style.width = 5 * RackInk.Scale(drawing.contentRect, s.Map.Bounds);
        counts[0].text = s.Map.Counts.Crop.ToString();
        counts[1].text = s.Map.Counts.Habitat.ToString();
        counts[2].text = s.Map.Counts.Fell.ToString();
        bool showNotes = !s.Raised && (s.Page == RackPage.Inspect || frame && s.Page != RackPage.Hidden);
        Visible(notes, showNotes);
        if (!showNotes) return;
        string key = $"{s.Page}|{s.LessonTree}|{s.LessonMark}|{s.Draft.Crop}|{s.Free}";
        if (s.Page == RackPage.Inspect) key += $"|{s.Name}|{s.Badge}";
        if (noteKey == key) return;
        noteKey = key;
        Notes(s);
    }

    void Illustration(bool band)
    {
        var art = Box(notes, "field-art");
        art.EnableInClassList("band-art", band);
        art.generateVisualContent += ctx => RackInk.Portrait(ctx.painter2D, art.contentRect, band);
        Text(art, band ? "Blue ring" : "Full crown", "art-label", "art-upper");
        Text(art, band ? "All around the stem,\nabout 2 m up" : "Straight stem", "art-label", "art-lower");
    }

    internal static string RecoveryText(string tree, string badge)
    {
        string status = badge switch {
            "Marked to Fell" => "marked to Fell",
            "Habitat" => "marked as a Habitat Tree",
            "Crop Tree" => "marked as a Crop Tree",
            _ => "already marked"
        };
        return $"{tree} is {status}. Aim at it and right-click to clear it first.";
    }

    void Notes(in RackHudState s)
    {
        notes.Clear();
        Visible(notes, s.Page != RackPage.Hidden);
        if (s.Page == RackPage.Hidden) return;
        if (s.Page == RackPage.Inspect)
        {
            Text(notes, s.Name, "field-gold");
            Text(notes, s.Species, "title", "field-heading");
            Text(notes, s.Form + "\n" + s.Details + "\n" + (s.Badge ?? "No mark"), "field-copy");
            Action(notes, "E   Close inspection", RackCommand.CloseInspect, "field-primary");
            return;
        }
        var header = Box(notes, "field-row", "field-spread");
        int step = s.Page == RackPage.Check ? 3 : s.Page is RackPage.Mark or RackPage.Correct ? 2 : 1;
        Text(header, "FIELD NOTES    " + step + " of 3", "field-gold");
        Action(header, s.Page == RackPage.Folded ? "Show" : "Hide", RackCommand.Fold, "field-fold");
        if (s.Page == RackPage.Folded) return;
        var progress = Box(notes, "field-row", "field-progress");
        for (int i = 0; i < 3; i++) Box(progress, "field-segment").EnableInClassList("filled", i < step);
        if (s.Page == RackPage.Check)
        {
            Text(notes, "Check your mark", "title", "field-heading");
            Text(notes, $"Check the blue ring on the bark of {s.LessonTree}. Find the same ring on its rack map.", "field-copy");
            Text(notes, $"Crop Trees in the draft     {s.Draft.Crop}", "field-result");
            Text(notes, "Nothing has been cut. Look for neighbours crowding its crown. Right-click the trunk to clear its mark.", "field-copy");
            var row = Box(notes, "field-row");
            Action(row, "Back to the walk", RackCommand.Fold, "field-primary");
            Action(row, "Try again", RackCommand.Retry, "field-secondary");
        }
        else if (s.Page is RackPage.Correct or RackPage.Mark)
        {
            Text(notes, "Mark your Crop Tree", "title", "field-heading");
            Illustration(true);
            if (s.Page == RackPage.Correct)
                Text(notes, RecoveryText(s.LessonTree, s.LessonMark), "field-copy");
            else Text(notes, s.LessonTree == null ? "1    Aim at a living trunk within 4 m." :
                "1    In your sights    " + s.LessonTree, "field-copy");
            if (s.Free) Text(notes, "Press Tab to look and mark again.", "field-gold");
            Text(notes, "2    Press C once for a blue ring. Or select Crop and left-click the trunk.", "field-copy");
            Text(notes, "Right-click or press C again to clear the ring.", "field-copy");
            if (s.Page == RackPage.Correct)
                Action(notes, "Choose another tree", RackCommand.Retry, "field-primary");
            else Action(notes, "Back to the tree guide", RackCommand.Guide, "field-primary");
        }
        else
        {
            Text(notes, "What is a Crop Tree?", "title", "field-heading");
            Text(notes, "Choose a tree to keep for high-quality timber. Look for a vigorous tree with a straight stem and a full crown.", "field-copy");
            if (s.Page == RackPage.Why)
                Text(notes, "Nearby crowns compete for light. Marking records your choice. The tree gets more room only when competing trees are removed.", "field-result");
            else Illustration(false);
            Text(notes, (s.LessonTree ?? "Aim at a tree") + "   ·   Press E to inspect it.", "field-copy");
            var row = Box(notes, "field-row");
            Action(row, "Show me how", RackCommand.ShowHow, "field-primary");
            Action(row, s.Page == RackPage.Why ? "Show tree guide" : "Why does this matter?", RackCommand.Explain, "field-secondary");
        }
    }
}
