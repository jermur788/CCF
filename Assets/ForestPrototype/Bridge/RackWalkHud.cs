using System;
using UnityEngine;
using UnityEngine.UIElements;

// Field Frame is a projection of a walk. Buttons issue navigation or colour
// commands only. Neither the view nor the map has access to a session.
internal sealed class RackWalkHud : IRackHudView
{
    public event Action<RackCommand> Command;
    readonly VisualElement layer, top, bottom, notes, selectors, reticle;
    readonly Label rack, objective, draft, species, identity, detail, controls, notice;
    readonly VisualElement guide, guideBody, checklist, guideArt, artCaptions, ringKey;
    RackDiagram? drawnDiagram;
    readonly Label guideHeading, guideTitle, guideCopy, guideHow, guideFeedback, guideHint, captionLeft, captionRight;
    readonly Button fold;
    readonly Label[] checks = new Label[3];
    readonly VisualElement[] ticks = new VisualElement[3];
    readonly Button[] colours = new Button[3];
    // The clicked Crop Tree's competitor list, in the guide's place, and the rank numbers over the trunks.
    readonly VisualElement card, cardRows, badgeLayer;
    readonly Label cardTitle, cardLead, cardHow;
    readonly System.Collections.Generic.List<Label> badgeLabels = new();
    string cardKey;
    static readonly string[] Kinds = { "CropTree", "HabitatTree", "PendingFell" };
    static readonly string[] Names = { "Crop", "Habitat", "Fell" };
    readonly VisualElement tabletBar;
    readonly Label sight, sightTool, sightKeys;
    // The marker to the guided tree.
    readonly VisualElement cue, cueArrow;
    readonly Label cueWords;
    CueSide cueSide;
    readonly Button grip, size, hud;
    RackTablet tablet;
    Label tabletHint;
    internal const string LowerTablet = "Press T to lower the tablet";
    RackCanister canister;
    RackHudState state;
    (RackInspection Tree, string Note, string Paint) noteKey;
    readonly bool logFrames = Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") == "1";
    // The guide panel's one toggle. M or a click folds it to the slim pill and opens it again;
    // neither frees the cursor, and nothing in the panel needs the cursor to be read.
    internal const string HideGuide = "[M] Hide guide", ShowGuide = "[M] Show guide";
    // The competitor ring key, strongest first: the very constants the floor rings use.
    internal static readonly Color32[] KeyColours = { RackRings.RivalColour(1), RackRings.RivalColour(2),
        RackRings.RivalColour(3), RackRings.RivalColour(4), RackRings.RivalColour(5) };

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
        // Under everything else, so a number never covers a panel.
        badgeLayer = Box(layer, "rank-layer");
        badgeLayer.pickingMode = PickingMode.Ignore;
        cue = Box(layer, "tree-cue");
        cue.name = "tree-cue";
        cue.pickingMode = PickingMode.Ignore;
        cueArrow = Box(cue, "cue-arrow");
        cueArrow.pickingMode = PickingMode.Ignore;
        cueArrow.generateVisualContent += ctx => RackInk.Pointer(ctx.painter2D, cueArrow.contentRect, cueSide);
        cueWords = Text(cue, "", "cue-words");
        cueWords.pickingMode = PickingMode.Ignore;
        Visible(cue, false);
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
        // The guide panel: open by default on every new step, everything readable at once.
        guide = Box(layer, "field-notes", "walk-guide");
        guide.name = "walk-guide";
        var heading = Box(guide, "field-row", "field-spread");
        guideHeading = Text(heading, "", "field-gold");
        fold = Action(heading, HideGuide, RackCommand.ToggleGuide, "field-fold");
        guideBody = Box(guide, "guide-body");
        guideTitle = Text(guideBody, "", "title", "guide-title");
        guideArt = Box(guideBody, "field-art", "guide-art");
        guideArt.generateVisualContent += ctx => RackInk.Diagram(ctx.painter2D, guideArt.contentRect, state.Guide.Diagram);
        artCaptions = Box(guideBody, "field-row", "field-spread", "guide-captions");
        captionLeft = Text(artCaptions, "", "guide-caption");
        captionRight = Text(artCaptions, "", "guide-caption", "guide-caption-right");
        ringKey = Box(guideBody, "field-row", "guide-key");
        Text(ringKey, RackCoach.RingKeyStrong, "guide-caption");
        foreach (var colour in KeyColours)
        {
            var swatch = Box(ringKey, "guide-swatch");
            swatch.generateVisualContent += ctx => RackInk.Swatch(ctx.painter2D, swatch.contentRect.center,
                Mathf.Min(swatch.contentRect.width, swatch.contentRect.height) * .32f, colour);
        }
        Text(ringKey, RackCoach.RingKeyWeak, "guide-caption");
        guideCopy = Text(guideBody, "", "field-copy", "guide-copy");
        guideHow = Text(guideBody, "", "guide-how");
        guideFeedback = Text(guideBody, "", "guide-feedback");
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
        card = Box(layer, "field-card");
        card.name = "competitor-card";
        Text(card, "RANKED COMPETITORS", "field-gold");
        cardTitle = Text(card, "", "title", "guide-title");
        cardLead = Text(card, "", "field-copy", "guide-copy");
        cardRows = Box(card, "card-rows");
        cardHow = Text(card, "", "guide-how");
        Action(card, "Esc   Close the list", RackCommand.CloseInspect, "field-primary");
        Visible(card, false);
        notice = Text(layer, "", "field-notice");
        notes = Box(layer, "field-notes", "inspector");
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
        return Over(top) || Over(bottom) || Over(notes) || Over(guide) || Over(card) || Over(notice) ||
            Over(sight) || Over(sightTool) || Over(sightKeys);
    }

    public void Render(in RackHudState s)
    {
        if (logFrames && !s.Free && s.Page != RackPage.Inspect && Application.isFocused && UnityEngine.Cursor.lockState == CursorLockMode.Locked)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_WALK_FRAME {0} {1} {2} {3} {4} {5} {6}",
                Time.frameCount, Time.unscaledDeltaTime, s.Position.x, s.Position.y, s.Heading.x, s.Heading.y, Camera.main.transform.position.y);

        Visible(tabletBar, s.Raised);
        if (s.Raised)
        {
            if (tablet == null)
            {
                tablet = new RackTablet();
                tablet.Picked += point => Command?.Invoke(state.Guide.HasSection && state.Guide.Section.Contains(point)
                    ? RackCommand.TabletPickInSection : RackCommand.TabletPickElsewhere);
            }
            // Keep the tablet left of the guide card, which sits on the right while the tablet is up.
            float width = layer.worldBound.width;
            tablet.GuideLeft = guide.resolvedStyle.display == DisplayStyle.Flex && width > 0 && guide.worldBound.width > 0
                ? guide.worldBound.xMin / width : 1;
            tablet.Render(s);
            tabletHint.text = LowerTablet + (s.TabletWalk ? "  ·  Tab  Map  ·  WASD  Walk"
                : "  ·  Tab  Walk  ·  Wheel  Zoom  ·  Drag  Pan");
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
        Visible(top, frame || !s.Marking || s.Previewing);
        Visible(bottom, frame && !s.Raised);
        bool showNotes = !s.Raised && s.Page == RackPage.Inspect;
        layer.EnableInClassList("inspecting", showNotes);
        Visible(sight, !frame && !s.Raised && !showNotes && s.Name != null);
        Visible(sightTool, minimal && !s.Raised && s.Marking);
        Visible(sightKeys, minimal && !s.Raised);
        string status = s.Name == null ? "" : (s.Badge ?? "No mark") + "  ·  " + s.Eligibility;
        sight.text = s.Species + "   ·   " + s.Name + "\n" + s.Details + "\n" + status;
        sightTool.text = "C   Crop     H   Habitat     X   Fell" + (s.Spray == null ? "" : "    ·    " + RackStand.Label(s.Spray));
        sightKeys.text = (s.Marking ? "Left   Spray    Right   Clear    U / Backspace   Undo    ·    " : "") +
            (s.Lens is RackLens seen ? $"L   Lens: {RackLenses.Name(seen)}    " : "") +
            (s.PreviewKey == null ? "" : s.PreviewKey + "    ") +
            "Left on a Crop Tree   Competitors    E   Inspect    T   Tablet    Tab   Cursor    R   HUD    Esc   " +
            (showNotes ? "Close inspection" : s.Competitors != null ? "Close list" : RackCoach.ReturnLabel);
        rack.text = $"Rack {s.Occupied + 1}";
        objective.text = s.Previewing ? "Canopy gap preview   ·   Q to restore trees   ·   No growth or light forecast" :
            ObjectiveLine(s.Marking, s.Step, s.Replicate, s.Guide.Ready);
        Competitors(s);
        draft.text = s.Marking ? $"DRAFT WORK PLAN     Crop {s.Draft.Crop}    Habitat {s.Draft.Habitat}    Fell {s.Draft.Fell}" :
            s.ReadOnlyReason ?? "E   Inspect   ·   T   Tablet";
        species.text = s.Species;
        identity.text = s.Name == null ? "" : s.Name + "  ·  " + status;
        detail.text = s.Details;
        bool offer = s.Marking;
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
            (s.Lens is RackLens lens ? $"L Lens: {RackLenses.Name(lens)}" : "") +
            (s.PreviewKey == null ? "" : (s.Lens.HasValue ? " · " : "") + s.PreviewKey) +
            (s.Lens.HasValue || s.PreviewKey != null ? "\n" : "") +
            "Left on a Crop Tree: its competitors\n" +
            (s.Free ? "Tab Resume look" : "Tab Free cursor") + " · E Inspect · T Tablet · R HUD\nEsc " +
            (showNotes ? "Close inspection" : s.Competitors != null ? "Close the list" : RackCoach.ReturnLabel);
        Visible(notice, !s.Raised && s.Notice != null);
        notice.text = s.Notice ?? "";
        Cue(s);
        Visible(notes, showNotes);
        if (!showNotes) return;
        var key = (s.Inspection, s.InspectNote, InspectKeys(s));
        if (noteKey.Equals(key)) return;
        noteKey = key;
        Notes(s);
    }

    // The top bar's line agrees with the guide's step. The way back is offered only at Review, after
    // the marks (and on the second-half walk, the tablet job) are done. The key legends still say
    // what Esc does, so the player can always leave.
    internal static string ObjectiveLine(bool marking, RackStep step, bool replicate, bool ready = false) =>
        !marking ? "Read only   ·   Check the Work Plan on the Woodland Map" : step switch {
            RackStep.Review => "Draft ready   ·   Esc → " + RackCoach.ReturnLabel,
            RackStep.Tablet => ready ? "Draft ready   ·   Press T to check the half on your Field Tablet"
                : "Second half   ·   Press T to raise your Field Tablet",
            RackStep.TabletInspect => (ready ? "Draft ready" : "Second half") + "   ·   Click a tree in the tablet's dashed outline",
            // The player decides when the half is finished. The candidates left are only suggestions.
            RackStep.HalfCrop when ready => "Second half   ·   Go on as you like, or Esc → " + RackCoach.ReturnLabel,
            RackStep.HalfHabitat => "Draft ready   ·   A Habitat Tree in this half too, if you like",
            RackStep.Free => "Mark trees   ·   Draft only",
            RackStep.OwnCrop or RackStep.OwnRival => "Your own choice   ·   L  Lens   ·   Draft only",
            _ => replicate ? "Finish the second half   ·   Draft only" : "Mark trees   ·   Draft only"
        };

    // The drawing's captions; the competitor drawing has the ring key instead.
    // ready: the half already passes, so the tablet is a final check rather than a plan.
    internal static (string left, string right) Captions(RackDiagram diagram, bool ready = false) => diagram switch {
        RackDiagram.CropForm => ("Keep: straight stem, full crown", "Pass over: forked, poor stem"),
        RackDiagram.Habitat => ("Holes, cracks, dead limbs", "Heavy side branches"),
        RackDiagram.HalfMap => ("North: first half, marked", ready ? "Dashed: the half you marked" : "Dashed: still to mark"),
        _ => ("", "")
    };

    // The open list takes the guide's place at the left; closing it brings the guide back. It never
    // takes the cursor or the keys, so the player can walk to a listed tree and spray it.
    void Competitors(in RackHudState s)
    {
        bool show = s.Competitors != null && !s.Raised && s.Page != RackPage.Inspect;
        Visible(card, show);
        int used = show && s.Badges != null ? s.Badges.Count : 0;
        while (badgeLabels.Count < used)
        {
            var label = Text(badgeLayer, "", "rank-badge");
            label.pickingMode = PickingMode.Ignore;
            badgeLabels.Add(label);
        }
        for (int i = 0; i < badgeLabels.Count; i++)
        {
            Visible(badgeLabels[i], i < used);
            if (i >= used) continue;
            var badge = s.Badges[i];
            RankStyle(badgeLabels[i], badge.Rank);
            badgeLabels[i].EnableInClassList("rank-behind", badge.Behind);
            badgeLabels[i].style.left = Length.Percent(badge.At.x * 100);
            badgeLabels[i].style.bottom = Length.Percent(badge.At.y * 100);
        }
        if (!show) return;
        var list = s.Competitors;
        cardHow.text = (!s.Marking || !System.Linq.Enumerable.Any(list.Rows, r => r.Open) ? "" : s.Spray == "PendingFell" ? "Orange can in hand   ·   Left-click a listed trunk to mark it to fell\n" :
                "X  Orange can, then left-click a listed trunk to mark it to fell\n") +
            "Click the Crop Tree again or press Esc to go back to the guide";
        if (cardKey == list.Key) return;
        cardKey = list.Key;
        cardTitle.text = list.Title;
        cardLead.text = list.Lead;
        cardRows.Clear();
        foreach (var row in list.Rows)
        {
            var line = Box(cardRows, "field-row", "card-row");
            RankStyle(Text(line, "", "card-rank"), row.Rank);
            var words = Box(line, "card-words");
            var head = Box(words, "field-row", "field-spread");
            Text(head, row.Name, "card-name");
            Text(head, row.Status, "card-status").EnableInClassList("card-open", row.Open);
            if (row.Facts != "") Text(words, row.Facts, "card-facts");
        }
    }

    // A rank number on the very colour of that rank's floor ring.
    static void RankStyle(Label label, int rank)
    {
        label.text = rank.ToString();
        label.style.backgroundColor = (Color)RackRings.RivalColour(rank);
        label.style.color = rank <= 2 ? (Color)new Color32(255, 245, 235, 255) : (Color)new Color32(40, 10, 14, 255);
    }

    void Guide(in RackHudState s)
    {
        // Give the player one panel at a time.
        bool inspecting = (s.Page == RackPage.Inspect || s.Competitors != null) && !s.Raised;
        Visible(guide, !inspecting && RackKeys.GuideShown(s.Hud, s.Teaching));
        guide.EnableInClassList("guide-raised", s.Raised);
        // Folded, the panel is a slim pill at the top left that says how to open it again. Every
        // walk can fold it, with or without a lesson.
        bool folded = s.Collapsed;
        guide.EnableInClassList("guide-collapsed", folded);
        // The floating notice is hidden while the tablet is up, so the folded pill carries it then.
        string raisedNotice = s.Raised ? s.Notice : null;
        guideHeading.text = folded ? raisedNotice ?? "" : !s.Marking ? "READ ONLY" : s.Step == RackStep.Free ? "FREE MARKING" :
            s.Replicate ? $"FINISH RACK {s.Occupied + 1}" :
            s.Guide.Part > 0 ? $"FIRST TREES  ·  STEP {s.Guide.Part} OF 3" : "YOUR FIRST TREES";
        guideHeading.EnableInClassList("guide-pill-notice", folded && raisedNotice != null);
        Visible(guideHeading, !folded || raisedNotice != null);
        fold.text = folded ? ShowGuide : HideGuide;
        Visible(guideBody, !folded);
        Visible(checklist, s.Marking);
        if (folded || inspecting) return;
        var g = s.Guide;
        if (s.Marking && g.Checks != null)
        {
            // The second-half checks are whole phrases, too long to share one row.
            checklist.EnableInClassList("guide-stack", g.HasSection || g.Part > 0);
            for (int i = 0; i < checks.Length; i++)
            {
                checks[i].text = g.Checks[i];
                Visible(ticks[i], g.Done[i]);
                checks[i].EnableInClassList("guide-done", g.Done[i]);
            }
        }
        // state already holds s here, so the drawing remembers which diagram it last asked for.
        if (drawnDiagram != g.Diagram || guideArt.contentRect.width <= 0) guideArt.MarkDirtyRepaint();
        drawnDiagram = g.Diagram;
        // Raised, the tablet needs the room: the drawing steps aside and the words stay.
        bool art = g.Diagram != RackDiagram.None && !s.Raised;
        Visible(guideArt, art);
        var (left, right) = Captions(g.Diagram, g.Ready);
        Visible(artCaptions, art && left != "");
        captionLeft.text = left;
        captionRight.text = right;
        Visible(ringKey, g.Diagram == RackDiagram.Competitors);
        guideTitle.text = g.Title ?? "";
        guideCopy.text = g.Copy ?? "";
        // With no lesson to follow, a walk for looking only still says what a click can do.
        guideHow.text = g.How + (!s.Marking && !s.Raised ? "\nLeft-click a Crop Tree  Its competitors" : "");
        Visible(guideHow, guideHow.text != "");
        string feedback = Feedback(s);
        guideFeedback.text = feedback ?? "";
        Visible(guideFeedback, feedback != null);
        guideHint.text = GuideHint(s);
    }

    internal static string GuideHint(in RackHudState s) =>
        s.Raised ? LowerTablet :
            s.Free ? "Tab to resume looking" :
            s.Step is RackStep.Review ? "Draft only   ·   No trees cut" :
            s.Marking ? "Draft only   ·   Nothing is cut until the plan is approved" : "Tab   Free cursor";

    // The panel's feedback line. While the tablet is up the floating notice box is hidden behind
    // it, so a notice then (such as a tablet click outside the dashed outline) is written here, where
    // the tablet never reaches. A mark that landed on the lesson tree with the wrong colour says how
    // to put it right.
    internal static string Feedback(in RackHudState s) =>
        s.Raised ? s.Notice : s.Guide.Warning ??
        (s.Page == RackPage.Correct && s.LessonTree != null && s.Step == RackStep.Crop
            ? RecoveryText(s.LessonTree, s.LessonMark) : null);

    internal static string RecoveryText(string tree, string badge)
    {
        string status = badge switch {
            "Marked to Fell" => "marked to fell",
            "Habitat" => "marked as a Habitat Tree",
            "Crop Tree" => "marked as a Crop Tree",
            _ => "already marked"
        };
        return $"{tree} is {status}. Aim at it and right-click to clear it first.";
    }

    // Paint goes on with the readout open. The line says so, and which can is in hand. On a Crop Tree the click opens the
    // list instead, and over a guided tree the wrong can names the right one.
    internal static string InspectKeys(in RackHudState s)
    {
        if (!s.Marking) return null;
        if (s.Badge == "Crop Tree") return "Left-click  Its competitors   ·   Right-click  Clear";
        string wanted = RackCoach.Kind(s.Step, null);
        string can = wanted switch {
            "CropTree" => "C  Blue can", "HabitatTree" => "H  White can", "PendingFell" => "X  Orange can", _ => "C / H / X  Choose a can"
        };
        string held = s.Spray switch { "CropTree" => "Blue", "HabitatTree" => "White", "PendingFell" => "Orange", _ => null };
        if (held == null) return can + "   ·   Left-click  Spray";
        return held + " can in hand   ·   " + (s.InspectNote != null && s.Badge == null && wanted != null && wanted != s.Spray
            ? can + " for this tree" : "Left-click  Spray");
    }

    // The marker keeps to the part of the view no panel covers. Everything is measured in the panel's own units.
    const float CueMargin = 14;

    void Cue(in RackHudState s)
    {
        float width = layer.layout.width, height = layer.layout.height;
        bool show = s.Cue.Shown && width > 0 && height > 0;
        Visible(cue, show);
        if (!show) return;
        cueWords.text = RackCues.Words(s.Cue);
        // Its size is known from the second frame on. A guess serves the first.
        var size = new Vector2(cue.layout.width > 0 ? cue.layout.width : 200, cue.layout.height > 0 ? cue.layout.height : 46);
        bool Showing(VisualElement item) => item.resolvedStyle.display != DisplayStyle.None && item.layout.width > 0;
        float left = CueMargin, right = width - CueMargin, bottom = 0;
        foreach (var panel in new[] { guide, card })
            if (Showing(panel) && panel.layout.height > height * .2f) left = Mathf.Max(left, panel.layout.xMax + CueMargin);
        if (Showing(notes)) right = Mathf.Min(right, notes.layout.xMin - CueMargin);
        float ceiling = (Showing(top) ? top.layout.yMax : 0) + CueMargin;
        var free = Rect.MinMaxRect(left / width, bottom / height, right / width, 1 - ceiling / height);
        var (side, centre) = RackCues.Place(s.Cue, cueSide, size / new Vector2(width, height), free);
        if (side != cueSide) cueArrow.MarkDirtyRepaint();
        cueSide = side;
        cue.EnableInClassList("cue-left", side == CueSide.Left);
        cue.EnableInClassList("cue-right", side == CueSide.Right);
        cue.style.left = centre.x * width - size.x / 2;
        cue.style.top = (1 - centre.y) * height - size.y / 2;
    }

    // The Tree Inspector, as the 2D game's tree panel: the portrait and name, three size boxes, the stem
    // form, the ranked competitors with their badges, then the guide's note and what a click does.
    void Notes(in RackHudState s)
    {
        notes.Clear();
        var tree = s.Inspection;
        notes.EnableInClassList("with-coaching", s.InspectNote != null && tree?.Competitors != null);
        var page = Box(notes, "inspection-page");
        if (tree != null)
        {
            var profile = Box(page, "field-row", "inspection-profile");
            if (tree.Portrait != null)
                Box(profile, "inspection-portrait").style.backgroundImage = Resources.Load<Texture2D>(tree.Portrait);
            var identity = Box(profile, "inspection-identity");
            Text(identity, (tree.Species + " · " + (tree.Living ? "Living" : "Standing dead")).ToUpperInvariant(), "inspection-kicker");
            Text(identity, tree.Name, "inspection-name");
            var chip = Box(identity, "field-row", "inspection-chip");
            bool marked = !string.IsNullOrEmpty(tree.Mark);
            chip.AddToClassList(tree.Mark switch {
                "CropTree" => "chip-crop", "HabitatTree" => "chip-habitat", "PendingFell" or "ApprovedFell" => "chip-fell", _ => "chip-none"
            });
            if (marked)
            {
                Text(chip, tree.Mark switch { "CropTree" => "C", "HabitatTree" => "H", _ => "X" }, "inspection-chip-text");
                Text(chip, "·", "inspection-chip-text");
            }
            Text(chip, RackInspection.Status(tree.Mark), "inspection-chip-text");
            var stats = Box(page, "field-row", "inspection-stats");
            Stat(stats, "DIAMETER", tree.Dbh);
            Stat(stats, "HEIGHT", tree.Height);
            Stat(stats, "CROWN RADIUS", tree.Radius);
            var form = Box(page, "field-row", "inspection-form");
            if (tree.Assessed)
            {
                Text(form, "Stem form", "inspection-form-text");
                Text(form, tree.Stem, "inspection-form-strong");
                // Each separator starts the words after it, so a wrap never leaves a lone dot at a line end.
                Text(form, "· Crown", "inspection-form-text");
                Text(form, tree.Crown, "inspection-form-strong");
                if (tree.Defect != "Form not assessed") Text(form, "· " + tree.Defect, "inspection-form-text");
            }
            else Text(form, tree.Defect, "inspection-form-text");
            if (tree.Competitors != null) InspectionRows(page, tree);
        }
        if (s.InspectNote != null)
        {
            // The guide's reason, with its opening words in bold as the 2D panel shows them.
            var note = Text(page, "", "inspect-note");
            int colon = s.InspectNote.IndexOf(':');
            note.enableRichText = colon > 0 && colon < 60;
            note.text = note.enableRichText
                ? "<b><color=#EEF3E6>" + s.InspectNote.Substring(0, colon + 1) + "</color></b>" + s.InspectNote.Substring(colon + 1)
                : s.InspectNote;
        }
        var actions = Box(page, "field-row", "inspection-actions");
        string paint = InspectKeys(s);
        if (paint != null)
        {
            var parts = paint.Split(new[] { "   ·   " }, StringSplitOptions.None);
            for (int i = 0; i < parts.Length; i++)
                Text(actions, parts[i].Replace("  ", " · "), "inspection-paint", i == 0 ? "inspection-paint-first" : "inspection-paint-more");
        }
        Action(actions, "E · Close", RackCommand.CloseInspect, "inspection-close");
    }

    // One size box: the measure's name, then its figure large and its unit small.
    static void Stat(VisualElement stats, string name, string measure)
    {
        var box = Box(stats, "inspection-stat");
        Text(box, name, "inspection-kicker");
        var value = Box(box, "field-row", "inspection-stat-value");
        int space = measure.LastIndexOf(' ');
        Text(value, space > 0 ? measure.Substring(0, space) : measure, "inspection-figure");
        if (space > 0) Text(value, measure.Substring(space + 1), "inspection-unit");
    }

    // A badge in the Inspector's list: the 2D panel's 26-unit badge at 1.25, in session panel units.
    const float InspectorTag = 27;

    static void InspectionRows(VisualElement page, RackInspection tree)
    {
        var list = tree.Competitors;
        var section = Box(page, "inspection-competitors");
        var head = Box(section, "field-row", "field-spread", "inspection-list-head");
        Text(head, "Competitors", "inspection-list-title");
        if (list.State != CompetitorList.Ranked)
        {
            Text(section, list.State == CompetitorList.Waiting ? "Competitors are still being ranked." : "No ranked competitors.", "inspection-message");
            return;
        }
        var columns = Box(head, "field-row", "inspection-columns");
        Text(columns, "Diameter", "inspection-kicker", "inspection-column");
        Text(columns, "Distance", "inspection-kicker", "inspection-column");
        var stems = new System.Collections.Generic.HashSet<StemIcon>();
        var heights = new System.Collections.Generic.HashSet<HeightIcon>();
        foreach (var row in list.Rows)
        {
            var line = Box(section, "field-row", "inspection-row");
            var tag = new RackFieldTag();
            var value = tree.Tags.TryGetValue(row.Id, out var known) ? known : new FieldTag(row.Rank, StemIcon.Unrecorded, HeightIcon.None);
            tag.Set(value, InspectorTag);
            stems.Add(value.Stem);
            heights.Add(value.Height);
            var cell = Box(line, "inspection-rank");
            cell.Add(tag);
            Text(line, row.Name, "inspection-tree");
            var measure = tree.Measurements[row.Id];
            Text(line, measure.Dbh, "inspection-number");
            Text(line, measure.Distance, "inspection-number", "inspection-distance");
        }
        string drawn = null;
        TabletCard.Symbols(Box(section, "inspection-symbols"), stems, heights, ref drawn);
    }
}
