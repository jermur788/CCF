using System;
using UnityEngine;
using UnityEngine.UIElements;

// Field Frame is a projection of a walk. Buttons issue navigation or colour
// commands only. Neither the view nor the map has access to a session.
internal sealed class RackWalkHud : IRackHudView
{
    public event Action<RackCommand> Command;
    readonly VisualElement layer, top, bottom, notes, map, selectors, reticle, drawing, scale;
    readonly Label rack, objective, draft, species, identity, detail, controls, notice, location, you;
    readonly VisualElement guide, guideBody, checklist;
    readonly Label guideHeading, guideTitle, guideCopy, guideHint;
    readonly Button fold, treeTips;
    readonly Label[] checks = new Label[3];
    readonly VisualElement[] ticks = new VisualElement[3];
    readonly Label[] counts = new Label[3];
    readonly Button[] colours = new Button[3];
    readonly Button previous, next;
    static readonly string[] Kinds = { "CropTree", "HabitatTree", "PendingFell" };
    static readonly string[] Names = { "Crop", "Habitat", "Fell" };
    readonly VisualElement tabletBar;
    readonly Label sight, sightTool, sightKeys;
    readonly Button grip, size, hud;
    RackTablet tablet;
    Label tabletHint;
    RackCanister canister;
    RackHudState state;
    string noteKey;
    readonly bool logFrames = Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") == "1";
    // The extra Crop Tree note. M opens and closes it without freeing the cursor.
    internal const string ShowMore = "[M] Show me more", ShowLess = "[M] Show less";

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
        Text(selectors, "U / Backspace\nUndo", "field-clear");
        controls = Text(bottom, "", "field-controls");

        reticle = Box(layer, "field-reticle");
        reticle.generateVisualContent += ctx => RackInk.Reticle(ctx.painter2D, state.InReach, state.Spray);
        guide = Box(layer, "field-notes", "walk-guide");
        var heading = Box(guide, "field-row", "field-spread");
        guideHeading = Text(heading, "", "field-gold");
        fold = Action(heading, "Hide", RackCommand.ToggleGuide, "field-fold");
        guideBody = Box(guide, "guide-body");
        guideTitle = Text(guideBody, "", "title", "guide-title");
        guideCopy = Text(guideBody, "", "field-copy");
        checklist = Box(guideBody, "field-row", "field-spread", "guide-checks");
        for (int i = 0; i < checks.Length; i++)
        {
            var item = Box(checklist, "field-row");
            ticks[i] = Box(item, "guide-tick");
            ticks[i].generateVisualContent += ctx => RackInk.Stroke(ctx.painter2D, new Color32(158,232,174,255),
                2.5f, new Vector2(1,7), new Vector2(6,12), new Vector2(15,2));
            checks[i] = Text(item, "");
        }
        guideHint = Text(guideBody, "", "guide-hint");
        treeTips = Action(guideBody, ShowMore, RackCommand.TreeTips, "field-secondary");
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
        tabletHint = Text(tabletBar, "", "tablet-hint");
        Visible(tabletBar, false);
        root.RegisterCallback<DetachFromPanelEvent>(_ =>
        {
            tablet?.Dispose();
            canister?.Dispose();
        });
        // Never flash marking controls before the first state arrives.
        Visible(selectors, false);
        Visible(notes, false);
        Visible(reticle, false);
        Visible(guide, false);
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
        if (visible) return;
        tablet?.Hide();
        canister?.Hide();
    }

    public bool ContainsPointer(Vector2 screenPosition)
    {
        var point = RuntimePanelUtils.ScreenToPanel(layer.panel,
            new Vector2(screenPosition.x, Screen.height - screenPosition.y));
        bool Over(VisualElement item) => item.resolvedStyle.display != DisplayStyle.None && item.worldBound.Contains(point);
        return Over(top) || Over(bottom) || Over(map) || Over(notes) || Over(guide) || Over(notice) ||
            Over(sight) || Over(sightTool) || Over(sightKeys);
    }

    public void Render(in RackHudState s)
    {
        if (logFrames && !s.Free && s.Page != RackPage.Inspect && Application.isFocused && UnityEngine.Cursor.lockState == CursorLockMode.Locked)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_WALK_FRAME {0} {1} {2} {3} {4} {5}",
                Time.frameCount, Time.unscaledDeltaTime, s.Position.x, s.Position.y, s.Heading.x, s.Heading.y);

        Visible(tabletBar, s.Raised);
        if (s.Raised)
        {
            if (tablet == null)
            {
                tablet = new RackTablet();
                tablet.Used += () => Command?.Invoke(RackCommand.TabletUsed);
            }
            // Keep the tablet left of the guide card, which sits on the right while the tablet is up.
            float width = layer.worldBound.width;
            tablet.GuideLeft = guide.resolvedStyle.display == DisplayStyle.Flex && width > 0 && guide.worldBound.width > 0
                ? guide.worldBound.xMin / width : 1;
            tablet.Render(s);
            tabletHint.text = s.TabletWalk ? "T  Lower  ·  Tab  Use the map  ·  WASD  Walk"
                : "T  Lower  ·  Tab  Walk  ·  Wheel  Zoom  ·  Drag / WASD  Pan";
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
        if (s.Marking && !s.Raised && s.Spray != null)
        {
            canister ??= new RackCanister();
            canister.Hold(s.Spray, s.Hud == FootHud.FieldFrame);
            if (s.Strokes != state.Strokes) canister.Spray(s.Spray, s.Aimed);
        }
        else canister?.Hide();
        state = s;
        bool frame = s.Hud == FootHud.FieldFrame;
        bool minimal = s.Hud == FootHud.MinimalSight;
        Visible(top, frame || !s.Marking);
        Visible(bottom, frame && !s.Raised);
        Visible(map, frame && !s.Raised);
        Visible(sight, !frame && !s.Raised && s.Name != null);
        Visible(sightTool, minimal && !s.Raised && s.Marking);
        Visible(sightKeys, minimal && !s.Raised);
        string status = s.Name == null ? "" : (s.Badge ?? "No mark") + "  ·  " + s.Eligibility;
        sight.text = s.Species + "   ·   " + s.Name + "\n" + s.Details + "\n" + status;
        sightTool.text = "C   Crop     H   Habitat     X   Fell" + (s.Spray == null ? "" : "    ·    " + RackStand.Label(s.Spray));
        sightKeys.text = (s.Marking ? "Left   Spray    Right   Clear    U / Backspace   Undo    ·    " : "") +
            "E   Inspect    T   Tablet    Tab   Cursor    R   HUD    Esc   " + RackCoach.ReturnLabel;
        rack.text = $"Rack {s.Occupied + 1}";
        objective.text = ObjectiveLine(s.Marking, s.Step, s.Replicate);
        draft.text = s.Marking ? $"DRAFT WORK PLAN     Crop {s.Draft.Crop}    Habitat {s.Draft.Habitat}    Fell {s.Draft.Fell}" :
            s.ReadOnlyReason ?? "E   Inspect   ·   T   Tablet";
        species.text = s.Species;
        identity.text = s.Name == null ? "" : s.Name + "  ·  " + status;
        detail.text = s.Details;
        bool offer = s.Marking && s.Page != RackPage.Inspect;
        Visible(selectors, offer && !s.Raised);
        Visible(reticle, s.Reticle);
        Guide(s);
        for (int i = 0; i < 3; i++)
        {
            bool chosen = s.Spray == Kinds[i];
            colours[i].EnableInClassList("in-hand", chosen);
            colours[i].EnableInClassList("guide-next", s.Teaching && !s.Collapsed && RackCoach.Kind(s.Step, null) == Kinds[i]);
            colours[i].text = "CHX"[i] + "   " + Names[i] + "\n" +
                (i == 0 ? "Blue ring" : i == 1 ? "White triangle" : "Orange slashes");
        }
        string spray = s.Spray switch {
            "CropTree" => "C stow · Left spray", "HabitatTree" => "H stow · Left spray",
            "PendingFell" => "X stow · Left spray", _ => "C / H / X equip or stow"
        };
        controls.text = (offer ? spray + " · Right clear\n" : "") +
            (s.Free ? "Tab Resume look" : "Tab Free cursor") + " · E Inspect\nT Tablet · R HUD · Esc " + RackCoach.ReturnLabel;
        Visible(notice, !s.Raised && (s.Notice != null || s.Sending));
        notice.text = s.Sending ? "Checking with the Woodland Map…" : s.Notice ?? "";
        location.text = $"Rack {s.Map.Rack + 1} of {s.RackCount}";
        previous.SetEnabled(s.Available > 1);
        next.SetEnabled(s.Available > 1);
        you.text = s.Map.Rack == s.Occupied ? "You" : $"In Rack {s.Occupied + 1}";
        if (drawing.contentRect.width > 0)
            scale.style.width = 5 * RackInk.Scale(drawing.contentRect, s.Map.Bounds);
        counts[0].text = s.Map.Counts.Crop.ToString();
        counts[1].text = s.Map.Counts.Habitat.ToString();
        counts[2].text = s.Map.Counts.Fell.ToString();
        bool showNotes = !s.Raised && (s.Page == RackPage.Inspect || s.TreeTips && s.Teaching);
        Visible(notes, showNotes);
        if (!showNotes) return;
        string key = $"{s.Page}|{s.LessonTree}|{s.LessonMark}|{s.Draft.Crop}|{s.Free}";
        if (s.Page == RackPage.Inspect) key += s.Inspection;
        if (noteKey == key) return;
        noteKey = key;
        Notes(s);
    }

    // The top bar's line agrees with the guide's step. The tablet is a sequence, never "tablet or
    // return": the way back is offered only at Review, after the tablet check. The key legends still
    // say what Esc does, so the player can always leave.
    internal static string ObjectiveLine(bool marking, RackStep step, bool replicate) =>
        !marking ? "Read only   ·   Check the Work Plan on the Woodland Map" : step switch {
            RackStep.Review => "Draft ready   ·   Esc → " + RackCoach.ReturnLabel,
            RackStep.Tablet => "Draft ready   ·   Press T to open your Field Tablet",
            RackStep.TabletInspect => "Draft ready   ·   Check your marks on the tablet",
            RackStep.HalfHabitat => "Draft ready   ·   Keep a Habitat Tree in this half too",
            RackStep.Free => "Mark trees   ·   Draft only",
            _ => replicate ? "Finish the second half   ·   Draft only" : "Mark trees   ·   Draft only"
        };

    void Guide(in RackHudState s)
    {
        bool inspecting = s.Page == RackPage.Inspect && !s.Raised;
        bool tips = s.TreeTips && s.Teaching && !s.Raised && !inspecting;
        Visible(guide, !inspecting && !tips);
        guide.EnableInClassList("guide-raised", s.Raised);
        guideHeading.text = !s.Marking ? "READ ONLY" : s.Step == RackStep.Free ? "FREE MARKING" :
            s.Replicate ? $"FINISH RACK {s.Occupied + 1}" : "YOUR FIRST TREES";
        fold.text = s.Collapsed ? "Show guide" : "Hide";
        Visible(guideBody, !s.Collapsed);
        Visible(treeTips, s.Teaching && !s.Raised);
        treeTips.text = s.TreeTips ? ShowLess : ShowMore;
        Visible(checklist, s.Marking);
        if (s.Collapsed || inspecting || tips) return;
        var g = s.Guide;
        if (s.Marking && g.Checks != null)
        {
            // The second-half checks are whole phrases, too long to share one row.
            checklist.EnableInClassList("guide-stack", g.HasSection);
            for (int i = 0; i < checks.Length; i++)
            {
                checks[i].text = g.Checks[i];
                Visible(ticks[i], g.Done[i]);
                checks[i].EnableInClassList("guide-done", g.Done[i]);
            }
        }
        guideTitle.text = g.Title ?? "";
        guideCopy.text = g.Copy ?? "";
        guideHint.text = s.Raised ? (s.Step == RackStep.TabletInspect ? "T   Lower the tablet" :
                s.TabletWalk ? "Read only   ·   WASD to walk   ·   Tab for the map" : "Read only   ·   Tab to walk") :
            s.Free ? "Tab to resume looking" :
            s.Step is RackStep.Review or RackStep.Tablet ? "Draft only   ·   No trees cut" :
            s.Step is RackStep.Habitat or RackStep.HalfHabitat ? "Green dotted rings suggest trees to check." :
            s.Step is RackStep.HalfRival or RackStep.Competitors ? "Ticked rings show its competitors: the deepest red is the strongest." :
            s.Marking ? "Amber dashed rings suggest trees to check." : "Tab   Free cursor";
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
            Text(notes, "Tree Inspector", "title", "field-heading");
            Text(notes, s.Inspection, "field-copy");
            Action(notes, "E   Close inspection", RackCommand.CloseInspect, "field-primary");
            return;
        }
        var header = Box(notes, "field-row", "field-spread");
        int step = s.Page == RackPage.Check ? 3 : s.Page is RackPage.Mark or RackPage.Correct ? 2 : 1;
        Text(header, "FIELD NOTES    " + step + " of 3", "field-gold");
        Action(header, ShowLess, RackCommand.TreeTips, "field-fold");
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
            Action(row, "Back to the walk", RackCommand.TreeTips, "field-primary");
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
            Text(notes, "2    Press C to hold the blue can. Left-click the trunk to spray a ring.", "field-copy");
            Text(notes, "Right-click to clear the ring. Press C again to put the can away.", "field-copy");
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
