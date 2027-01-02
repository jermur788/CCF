using System;
using UnityEngine;
using UnityEngine.UIElements;

// Field Frame is a projection of a walk. Buttons issue navigation or colour
// commands only. Neither the view nor the map has access to a session.
internal sealed class RackWalkHud : IRackHudView
{
    public event Action<RackCommand> Command;
    readonly VisualElement layer, bottom, notes, selectors, reticle;
    readonly RackTopLine journal;
    readonly Label plantingChip, wheelAction;
    readonly Label species, identity, detail, notice, cursorHint, previewHint, sprayHint, escapeHint;
    readonly VisualElement previewKeys, wheelKeys;
    readonly VisualElement guide, guideBody, guideArt, artCaptions, ringKey;
    RackDiagram? drawnDiagram;
    readonly Label guideHeading, guideTitle, guideFeedback, objectiveKey, captionLeft, captionRight;
    readonly VisualElement guideCopy, guideHow, guideWords, guideHint;
    readonly Button whyButton;
    readonly VisualElement checks;
    readonly RackObjectiveList objectives;
    readonly Label[] items = new Label[RackObjectiveList.Capacity];
    readonly VisualElement[] ticks = new VisualElement[RackObjectiveList.Capacity];
    readonly Label whyText;
    readonly Button lensButton;
    readonly Label lensState, expandedVisit;
    readonly VisualElement tabletAction, lowerHint;
    readonly Button[] colours = new Button[3];
    static readonly string[] Kinds = { "CropTree", "HabitatTree", "PendingFell" };
    static readonly string[] Names = { "Crop", "Habitat", "Fell" };
    readonly VisualElement tabletBar;
    readonly Label sight;
    readonly VisualElement sightTool, sightKeys, sightActions, sightShortcuts;
    readonly VisualElement compass, scale;
    readonly Label destination, metres, pinName, pinDistance;
    readonly VisualElement pinRow, pinTrack, pinMarker;
    readonly Label[] directions = new Label[8];
    readonly Button clearWaypoint, dismissHelp;
    readonly Button size;
    readonly Image fullMap;
    RackTablet tablet;
    readonly RackOverhead overhead;
    readonly RackMinimap minimap;
    readonly VisualElement tabletHelp, tabletHints;
    readonly Label tabletControls;
    internal const string LowerTablet = "Esc   Lower";
    RackCanister canister;
    RackHudState state;
    RackInspection noteKey;
    bool noteClosesWithE;
    readonly bool logFrames = Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") == "1";
    internal const string Why = "Why does this matter?";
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
        var button = new Button(() => Command?.Invoke(command)) { focusable = false };
        if (text.Contains("[")) Prompt(button, text);
        else button.text = text;
        button.AddToClassList("field-button");
        button.AddToClassList(style);
        parent.Add(button);
        return button;
    }

    // Keep a key and its caption distinct, including on the tablet's second panel.
    // Only the guide wraps within a sentence. Reuse its labels until the advice changes.
    static readonly System.Text.RegularExpressions.Regex Badges = new(@"(\[[a-zA-Z0-9]+\])");
    internal static void Prompt(VisualElement row, string words, bool wrap = false)
    {
        words ??= "";
        if (row.userData is string last && last == words) return;
        row.userData = words;
        row.Clear();
        row.AddToClassList("prompt");
        row.EnableInClassList("prompt-wrap", wrap);
        foreach (var part in Badges.Split(words))
        {
            if (string.IsNullOrWhiteSpace(part)) continue;
            if (part.StartsWith("[") && part.EndsWith("]"))
                Text(row, part.Substring(1, part.Length - 2), "keycap").pickingMode = PickingMode.Ignore;
            else if (!wrap)
                Text(row, part.Trim(), "prompt-text").pickingMode = PickingMode.Ignore;
            else
                foreach (string word in part.Split(' ', StringSplitOptions.RemoveEmptyEntries))
                {
                    var label = Text(row, word, "prompt-text");
                    if (word is "," or "." or "?") label.AddToClassList("punctuation");
                }
        }
    }

    static void Visible(VisualElement element, bool show) =>
        element.style.display = show ? DisplayStyle.Flex : DisplayStyle.None;

    public RackWalkHud(VisualElement root) : this(root, new RackOverhead()) { }

    public RackWalkHud(VisualElement root, RackOverhead overhead)
    {
        this.overhead = overhead;
        root.styleSheets.Add(Resources.Load<StyleSheet>("WalkOverlays"));
        layer = Box(root, "rack-hud");
        // The title and pause card share this panel. They always cover the walk.
        layer.SendToBack();
        // Keep layout active so the map and controls can be measured before the reveal.
        layer.style.visibility = Visibility.Hidden;
        journal = new RackTopLine();
        layer.Add(journal);
        pinMarker = Box(layer, "ground-pin");
        pinMarker.StretchToParentSize();
        pinMarker.pickingMode = PickingMode.Ignore;
        pinMarker.generateVisualContent += DrawGroundPin;
        minimap = new RackMinimap(overhead);
        layer.Add(minimap);
        compass = Box(layer, "field-row", "walk-compass");
        compass.pickingMode = PickingMode.Ignore;
        destination = Text(compass, "", "compass-name");
        scale = Box(compass, "compass-scale");
        scale.generateVisualContent += DrawScale;
        var points = new[] { "N", "NE", "E", "SE", "S", "SW", "W", "NW" };
        for (int i = 0; i < directions.Length; i++)
            directions[i] = Text(scale, points[i], "compass-heading");
        metres = Text(compass, "", "compass-metres");
        pinRow = Box(compass, "field-row", "pin-row");
        pinName = Text(pinRow, "", "pin-label");
        pinTrack = Box(pinRow, "pin-track");
        pinTrack.generateVisualContent += DrawPinBearing;
        pinDistance = Text(pinRow, "", "pin-label");
        bottom = Box(layer, "field-row", "field-band", "field-bottom");
        var info = Box(bottom, "field-info");
        species = Text(info, "", "title", "field-name");
        identity = Text(info, "", "field-trait");
        detail = Text(info, "", "field-trait");
        lensButton = Action(bottom, "", RackCommand.CycleLens, "lens-button");
        Text(lensButton, "F", "keycap");
        lensState = Text(lensButton, "Lens: Off", "lens-name");
        selectors = Box(bottom, "field-row");
        for (int i = 0; i < 3; i++)
        {
            var command = new[] { RackCommand.Crop, RackCommand.Habitat, RackCommand.Fell }[i];
            colours[i] = Action(selectors, "", command, "field-colour");
            colours[i].AddToClassList(Kinds[i]);
            Icon(colours[i], Kinds[i]);
            var line = Box(colours[i], "field-row");
            Text(line, "CHX"[i].ToString(), "keycap");
            Text(line, Names[i], "can-name");
            Text(colours[i], i == 0 ? "Blue ring" : i == 1 ? "White triangle" : "Orange slashes", "can-colour");
        }
        var undo = Box(selectors, "field-clear");
        Text(undo, "U", "keycap");
        Text(undo, "Undo", "can-name");
        plantingChip = Text(bottom, "", "planting-chip");
        var controls = Box(bottom, "field-controls");
        Label Key(VisualElement row, string key, string action)
        {
            Text(row, key, "keycap");
            return Text(row, action, "key-action");
        }
        var look = Box(controls, "field-row");
        Key(look, "E", "Inspect");
        Key(look, "Tab", "Map");
        cursorHint = Key(look, "V", "Cursor");
        Key(look, "R", "HUD");
        var leave = Box(controls, "field-row");
        previewKeys = Box(leave, "field-row");
        previewHint = Key(previewKeys, "Q", "Preview");
        escapeHint = Key(leave, "Esc", "Pause");
        wheelKeys = Box(leave, "field-row");
        wheelAction = Key(wheelKeys, "Scroll", "Cycle cans");
        sprayHint = Text(controls, "", "key-action");

        reticle = Box(layer, "field-reticle");
        reticle.generateVisualContent += ctx => RackInk.Reticle(ctx.painter2D, state.InReach, state.Spray);
        // The guide panel: open by default on every new step, everything readable at once.
        var corner = Box(layer, "guide-corner");
        corner.pickingMode = PickingMode.Ignore;
        guide = Box(corner, "field-notes", "walk-guide");
        guide.name = "walk-guide";
        var heading = Box(guide, "field-row", "field-spread");
        guideHeading = Text(heading, "", "field-gold");
        objectiveKey = Text(heading, "", "objective-key");
        corner.Add(objectives = new RackObjectiveList());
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
        guideCopy = Box(guideBody, "field-copy", "guide-copy");
        checks = Box(guideBody, "guide-checks");
        for (int i = 0; i < items.Length; i++)
        {
            var row = Box(checks, "field-row", "check-row");
            var tick = ticks[i] = Box(row, "guide-tick");
            tick.generateVisualContent += ctx =>
            {
                bool done = tick.ClassListContains("guide-done");
                var colour = done ? new Color32(158, 232, 174, 255) : new Color32(207, 224, 213, 255);
                if (done) RackInk.Stroke(ctx.painter2D, colour, 2, new(1, 7), new(6, 12), new(15, 2));
                else RackInk.Disc(ctx.painter2D, new(8, 7), 5, colour, 1);
            };
            items[i] = Text(row, "", "check-label");
        }
        guideHow = Box(guideBody, "guide-how");
        guideWords = Box(guideHow, "guide-words");
        guideFeedback = Text(guideBody, "", "guide-feedback");
        whyButton = Action(guideBody, "", RackCommand.ToggleGuide, "field-fold");
        whyText = Text(guideBody, "", "guide-why");
        guideHint = Box(guideBody, "guide-hint");
        notice = Text(layer, "", "field-notice");
        notes = Box(layer, "field-notes", "inspector");
        sight = Text(layer, "", "sight-chip", "sight-tree");
        sightTool = Box(layer, "sight-chip", "sight-tool");
        sightKeys = Box(layer, "sight-chip", "sight-keys");
        sightActions = Box(sightKeys);
        sightShortcuts = Box(sightKeys);
        Visible(sight, false);
        Visible(sightTool, false);
        Visible(sightKeys, false);
        fullMap = new Image { scaleMode = ScaleMode.StretchToFill, pickingMode = PickingMode.Ignore };
        fullMap.AddToClassList("full-map");
        fullMap.style.height = Length.Percent(100 * RackTabletBody.MapHeight);
        layer.Add(fullMap);
        Visible(fullMap, false);
        tabletBar = Box(layer, "field-row", "tablet-bar");
        size = Action(tabletBar, "", RackCommand.ToggleSize, "tablet-size");
        tabletHelp = Box(tabletBar, "field-row", "tablet-help");
        Text(tabletHelp, "Drag map to pan · Left-drag outside to look", "tablet-hint");
        tabletHints = Box(tabletBar, "field-row");
        tabletControls = Text(tabletHints, "", "tablet-hint");
        expandedVisit = Text(tabletBar, "", "tablet-hint");
        tabletAction = Box(tabletBar, "tablet-hint");
        Prompt(Box(tabletBar, "tablet-hint"), "[WASD] Walk");
        lowerHint = Box(tabletBar, "tablet-hint");
        Prompt(lowerHint, "[Esc] Lower");
        dismissHelp = Action(tabletBar, "[Enter]  Got it", RackCommand.DismissTabletHelp, "tablet-dismiss");
        clearWaypoint = Action(tabletBar, "[Del]  Clear pin", RackCommand.ClearWaypoint, "clear-pin");
        Visible(tabletBar, false);
        root.RegisterCallback<DetachFromPanelEvent>(_ =>
        {
            if (tablet == null) overhead.Dispose();
            else tablet.Dispose();
            canister?.Dispose();
        });
        // Never flash marking controls before the first state arrives.
        Visible(selectors, false);
        Visible(pinRow, false);
        Visible(pinMarker, false);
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
        if (state.Raised && (state.Expanded || Over(tabletBar) || tablet.Contains(screenPosition))) return true;
        return Over(bottom) || Over(notes) || Over(guide) || Over(notice) ||
            Over(sight) || Over(sightTool) || Over(sightKeys);
    }

    public void Render(in RackHudState s)
    {
        if (logFrames && Application.isFocused)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_WALK_FRAME {0} {1} {2} {3} {4} {5} {6}",
                Time.frameCount, Time.unscaledDeltaTime, s.Position.x, s.Position.y, s.Heading.x, s.Heading.y, Camera.main.transform.position.y);

        overhead.SetStand(s.Summaries);
        Visible(fullMap, s.Raised && s.Expanded);
        Visible(tabletBar, s.Raised);
        tabletBar.EnableInClassList("tablet-full", s.Expanded);
        if (s.Raised)
        {
            if (tablet == null)
            {
                tablet = new RackTablet(overhead);
                tablet.Book.ReadPlan += () => Command?.Invoke(RackCommand.ReadPlan);
                tablet.Picked += point => Command?.Invoke(state.Guide.HasSection && state.Guide.Section.Contains(point)
                    ? RackCommand.TabletPickInSection : RackCommand.TabletPickElsewhere);
            }
            tablet.Render(s);
            fullMap.image = s.Expanded ? tablet.ScreenImage : null;
            Visible(clearWaypoint, s.Waypoint.Id != null);
            bool compactVisit = s.Teaching && s.Expanded;
            Visible(expandedVisit, compactVisit);
            expandedVisit.text = s.Step == RackStep.FollowUp ? $"Rack {s.Occupied + 1} · Stage 2 · Check the crowns" :
                (s.Replicate ? s.Guide.How : s.Guide.Title) + (s.Notice == null ? "" : "\n" + s.Notice);
            bool help = s.TabletHelp && !s.Expanded && tablet.Book.Mapping;
            Visible(tabletHelp, help);
            Visible(dismissHelp, help);
            lowerHint.EnableInClassList("last-hint", !help && s.Waypoint.Id == null);
            Visible(tabletHints, !help && s.Free && !compactVisit && (!s.Expanded || tablet.Book.Mapping));
            tabletControls.text = s.Expanded ? "Click a tree · Drag to pan · Scroll to zoom" :
                "Left-drag to look · Click a trunk to inspect";
            Prompt(tabletAction, "[F] " + RackLenses.Name(s.Lens ?? RackLens.Off));
            size.text = s.Expanded ? "Collapse" : "Expand";
        }
        else if (state.Raised) tablet?.Hide();
        if (state.Spray != s.Spray || state.InReach != s.InReach) reticle.MarkDirtyRepaint();
        bool introduction = s.Step == RackStep.LookAround;
        // A press that starts under the card must not become a button click on release.
        selectors.SetEnabled(!introduction && state.Step != RackStep.LookAround);
        if (!introduction && s.Marking && !s.Raised && s.Spray != null)
        {
            canister ??= new RackCanister();
            canister.Hold(s.Spray, s.Hud == FootHud.FieldFrame, s.Teaching);
            if (s.Strokes != state.Strokes) canister.Spray(s.Spray, s.Aimed);
        }
        else canister?.Hide();
        state = s;
        bool frame = s.Hud == FootHud.FieldFrame;
        bool minimal = s.Hud == FootHud.MinimalSight;
        journal.Render(s);
        Visible(bottom, frame && !s.Raised);
        bool showNotes = !s.Raised && s.Page == RackPage.Inspect;
        layer.EnableInClassList("inspecting", showNotes);
        bool planting = s.PlantingChip != null;
        Visible(sight, !introduction && !planting && !frame && !s.Raised && !showNotes && s.Name != null);
        Visible(sightTool, minimal && !s.Raised && s.Marking);
        Visible(sightKeys, minimal && !s.Raised);
        string status = s.Name == null ? "" : (s.Badge ?? "No mark") + "  ·  " + s.Eligibility;
        sight.text = s.Species + "   ·   " + s.Name + "\n" + s.Details + "\n" + status;
        Prompt(sightTool, planting ? s.PlantingChip.Replace("\n", "    ") : "[C] Crop    [H] Habitat    [X] Fell    ·    Scroll to cycle cans" +
            (s.CanPlant ? "    [P] Plant" : "") + (s.Spray == null ? "" : "    ·    " + RackStand.Label(s.Spray)));
        string rivals = s.Step == RackStep.FollowUp && s.Spray is "HabitatTree" or "PendingFell"
            ? "Stow the can to click for rivals" : "Click a Crop Tree for ground rings";
        Prompt(sightActions, planting ? "Left  Plant    Right  Lift out    Scroll  Species    [U] Undo    [P] Stow" : (s.OfferPaint ? "Left Spray    Right Clear    " : "") + (s.Marking ? "[U] Undo    " : "") +
            $"[F] {RackLenses.Name(s.Lens ?? RackLens.Off)}   " +
            s.PreviewKey);
        Prompt(sightShortcuts, (planting ? "" : rivals) + "    [E] Inspect    [Tab] Map    [N] Minimap    [V] Cursor    [R] HUD    [Esc] Close / pause" +
            (s.ReturnLocked || s.Replicate ? "" : " → Return to Stand Map"));
        species.text = planting ? "Draft planting" : s.Species;
        identity.text = planting ? "Dashed ring · Planned" : s.Name == null ? "" : s.Name + "  ·  " + status;
        detail.text = planting ? "Approve and execute on the Stand Map." : s.Details;
        bool offer = s.Marking;
        Visible(lensButton, s.Lens.HasValue);
        lensButton.EnableInClassList("lit", s.Lens.HasValue && s.Lens != RackLens.Off);
        lensButton.EnableInClassList("wildlife", s.HabitatLens);
        lensState.text = RackLenses.Name(s.Lens ?? RackLens.Off);
        Visible(wheelKeys, offer);
        Visible(selectors, offer && !s.Raised && !planting);
        Visible(plantingChip, planting);
        plantingChip.text = s.PlantingChip ?? "";
        wheelAction.text = planting ? "Species" : "Cycle cans";
        guide.parent.EnableInClassList("guide-introduction", introduction);
        Visible(reticle, s.Reticle && !introduction);
        Guide(s);
        for (int i = 0; i < 3; i++)
        {
            bool chosen = s.Spray == Kinds[i];
            colours[i].EnableInClassList("in-hand", chosen);
            colours[i].EnableInClassList("guide-next", s.Teaching && !s.Replicate && RackCoach.Kind(s.Step, null) == Kinds[i]);
        }
        cursorHint.text = s.Free ? "Resume" : "Cursor";
        escapeHint.text = planting && !s.Display.ReturnRequested ? "Stow" : showNotes ? "Close" : "Pause";
        Visible(previewKeys, s.PreviewKey != null);
        previewHint.text = s.Previewing ? "Hide gaps" : "Preview";
        sprayHint.text = planting ? "Left  Plant   ·   Right  Lift out   ·   U  Undo   ·   P  Stow" :
            showNotes && InspectKeys(s) is string keys ? keys :
            s.CanPlant && s.Spray == null ? "P  Plant   ·   " + rivals :
            s.OfferPaint && s.Spray != null ? "Left-click to spray   ·   Right-click to clear" : rivals;
        Visible(notice, !s.Raised && s.Notice != null);
        notice.text = s.Notice ?? "";
        Visible(notes, showNotes);
        Compass(s.Cue, RackCue.Bearing(s.Heading));
        minimap.Render(s);
        layer.style.visibility = Visibility.Visible;
        if (!showNotes) return;
        if (noteKey == s.Inspection && noteClosesWithE == s.EClosesInspection && notes.childCount > 0) return;
        noteClosesWithE = s.EClosesInspection;
        noteKey = s.Inspection;
        Notes(s);
    }

    // The top line names this visit. Esc remains available throughout.
    internal static string ObjectiveLine(bool marking, RackStep step, bool replicate, bool ready = false) =>
        !marking ? "Look only   ·   [E] Inspect   ·   [Tab] Field Tablet" : step switch {
            RackStep.LookAround => "First thinning   ·   Look around",
            RackStep.FollowUp => "Follow-up thinning   ·   Draft only",
            RackStep.Review => "Draft ready   ·   [Esc] → " + RackCoach.ReturnLabel,
            RackStep.Tablet => ready ? "Draft ready   ·   Press [Tab] to check the half on your Field Tablet"
                : "Second half   ·   Press [Tab] to raise your Field Tablet",
            RackStep.TabletInspect => "Second half   ·   Check the tablet’s dashed outline",
            RackStep.HalfHabitat => "Draft ready   ·   A Habitat Tree in this half too, if you like",
            RackStep.Free => "Mark trees   ·   Draft only",
            RackStep.OwnCrop or RackStep.OwnRival => "Your own choice   ·   [F] Crop Lens   ·   Draft only",
            _ => replicate ? "Second half   ·   Your choice" : "Mark trees   ·   Draft only"
        };

    // The drawing's captions; the competitor drawing has the ring key instead.
    // ready: the half already passes, so the tablet is a final check rather than a plan.
    internal static (string left, string right) Captions(RackDiagram diagram, bool ready = false) => diagram switch {
        RackDiagram.CropForm => ("Straight trunk, full crown", "Forked or crooked trunk"),
        RackDiagram.Habitat => ("Holes, cracks, dead limbs", "Heavy side branches"),
        RackDiagram.HalfMap => ("North: first half, marked", ready ? "Dashed: the half you marked" : "Dashed: still to mark"),
        _ => ("", "")
    };

    // Only decorate the game's own control hints. Host text stays literal.
    static readonly System.Text.RegularExpressions.Regex Keys = new(@"(?<!\[)\b(WASD|Enter|Tab|Esc|[CHXFTEQUGMR])\b");
    internal static string KeyNames(string words) => words == null ? "" : Keys.Replace(words, "[$1]");

    void Guide(in RackHudState s)
    {
        objectives.Render(s);
        bool shown = s.Teaching && !s.Expanded;
        Visible(guide, shown);
        var g = s.Guide;
        string reason = s.Page == RackPage.Inspect && !s.Raised && !string.IsNullOrWhiteSpace(s.InspectNote)
            ? s.InspectNote : g.Why;
        s.Display.FollowExplanation(shown ? reason : null);
        s.Display.ReturnRequested = s.BeechDone && !s.Raised;
        if (!shown) return;
        guideHeading.text = "OBJECTIVES   ·   " + (s.Step switch {
            RackStep.AfterThinning => "AFTER THINNING",
            RackStep.FollowUp => "FOLLOW-UP THINNING",
            RackStep.Gap or RackStep.Shade => "REGENERATION",
            RackStep.Closing => "WOODLAND REVIEW",
            _ => s.Replicate ? "SECOND HALF" : "FIRST THINNING"
        });
        if (drawnDiagram != g.Diagram || guideArt.contentRect.width <= 0) guideArt.MarkDirtyRepaint();
        drawnDiagram = g.Diagram;
        bool art = g.Diagram != RackDiagram.None && !s.Raised && !s.Display.WhyOpen;
        Visible(guideArt, art);
        var (left, right) = Captions(g.Diagram, g.Ready);
        Visible(artCaptions, art && left != "");
        captionLeft.text = left;
        captionRight.text = right;
        Visible(ringKey, g.Diagram == RackDiagram.Competitors);
        guideTitle.text = g.Title ?? "";
        Prompt(guideCopy, g.Copy, true);
        Visible(objectiveKey, g.Checks is { Length: > 0 });
        objectiveKey.text = s.Step == RackStep.FollowUp
            ? (s.ShortObjectives ? "O   Card" : "O   List")
            : (s.ShortObjectives ? "O   Close objectives" : "O   Objectives");
        // Keep the longer second-half explanations available in the full card.
        Visible(checks, g.Checks != null && !s.ShortObjectives && g.Part == 0);
        if (g.Checks != null)
            for (int i = 0; i < items.Length; i++)
            {
                bool present = i < g.Checks.Length;
                Visible(items[i].parent, present);
                if (!present) continue;
                items[i].text = g.Checks[i];
                items[i].EnableInClassList("guide-done", g.Done[i]);
                if (ticks[i].ClassListContains("guide-done") == g.Done[i]) continue;
                ticks[i].EnableInClassList("guide-done", g.Done[i]);
                ticks[i].MarkDirtyRepaint();
            }
        string how = s.Raised && s.Marking && !s.Replicate ? "Press Esc to lower the tablet before marking." : g.How;
        if (!s.Replicate && !s.OfferPaint && how?.Contains("click", StringComparison.OrdinalIgnoreCase) == true)
            how = "Use E to inspect. You can’t mark this tree.";
        if (s.ReturnLocked && s.Step == RackStep.Review) how = null;
        Prompt(guideWords, KeyNames(how), true);
        Visible(guideHow, !string.IsNullOrEmpty(how));
        string feedback = s.ShortObjectives ? null : Feedback(s);
        guideFeedback.text = feedback ?? "";
        Visible(guideFeedback, feedback != null);
        Visible(whyButton, s.Display.CanExplain);
        Prompt(whyButton, "[M] " + Why);
        whyText.text = reason ?? "";
        Visible(whyText, s.Display.WhyOpen);
        string hint = GuideHint(s);
        Prompt(guideHint, KeyNames(hint), true);
        // Follow the displayed objective, excluding general controls and shortcuts.
        static bool RequestsReturn(string text) => text?.Contains(RackCoach.ReturnLabel, StringComparison.Ordinal) == true;
        s.Display.ReturnRequested = how == RackFieldVisit.MarkingChoice || RequestsReturn(how) || RequestsReturn(hint) || RequestsReturn(g.Copy);
    }

    internal static string GuideHint(in RackHudState s) =>
        s.Step is RackStep.AfterThinning or RackStep.FollowUp or RackStep.Gap or RackStep.Shade or RackStep.Closing ? (s.Raised ? LowerTablet + "  ·  " : "") + "[Esc] → Return to Stand Map" :
        s.Raised ? LowerTablet :
            s.Free ? "V to resume looking" :
            s.Step is RackStep.Review ? "Draft only   ·   No trees cut" :
            s.Marking ? "Draft only   ·   No trees cut" : "Tab   Open map";

    // The panel’s feedback line. While the tablet is up the floating notice box is hidden behind
    // it, so a notice then (such as a tablet click outside the dashed outline) is written here, where
    // the tablet never reaches. A mark that landed on the lesson tree with the wrong colour says how
    // to put it right.
    internal static string Feedback(in RackHudState s) =>
        s.Raised ? s.Notice : !s.OfferPaint ? null : s.Guide.Warning ??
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
    // ground rings instead, and over a guided tree the wrong can names the right one.
    internal static string InspectKeys(in RackHudState s)
    {
        if (!s.OfferPaint) return null;
        if (s.Badge == "Crop Tree")
            return s.Step == RackStep.FollowUp && s.Spray is "HabitatTree" or "PendingFell" ? "Left-click  Replace   ·   Right-click  Clear" :
                "Left-click  Its competitors   ·   Right-click  Clear";
        if (s.Step == RackStep.FollowUp && s.InspectNote != null) return null;
        string wanted = s.Replicate ? null : RackCoach.Kind(s.Step, null);
        string can = wanted switch {
            "CropTree" => "C  Blue can", "HabitatTree" => "H  White can", "PendingFell" => "[X]  Orange can", _ => "C / H / X  Choose a can"
        };
        string held = s.Spray switch { "CropTree" => "Blue", "HabitatTree" => "White", "PendingFell" => "Orange", _ => null };
        if (held == null) return can + "   ·   Left-click  Spray";
        return held + " can in hand   ·   " + (s.InspectNote != null && s.Badge == null && wanted != null && wanted != s.Spray
            ? can + " for this tree" : "Left-click  Spray");
    }

    void Compass(RackCue cue, float heading)
    {
        var pin = state.MapPin;
        Visible(pinRow, pin.Shown);
        var foot = state.PinViewport;
        bool onScreen = pin.Shown && !state.Raised && foot.z > 0 &&
            foot.x >= 0 && foot.x <= 1 && foot.y >= 0 && foot.y <= 1;
        Visible(pinMarker, onScreen);
        if (pin.Shown)
        {
            pinName.text = pin.Tree;
            pinDistance.text = pin.DistanceM < 1 ? FormattableString.Invariant($"{pin.DistanceM:F1} m") : pin.Metres;
            pinTrack.MarkDirtyRepaint();
            if (onScreen) pinMarker.MarkDirtyRepaint();
        }
        // Keep the side slots even when empty so the bearing never shifts on pin or clear.
        compass.EnableInClassList("has-destination", cue.Shown);
        destination.text = cue.Tree ?? "";
        metres.text = cue.Shown ? cue.Metres : "";
        for (int i = 0; i < directions.Length; i++)
        {
            float delta = Mathf.DeltaAngle(heading, i * 45);
            Visible(directions[i], Mathf.Abs(delta) < RackCue.HalfSpan - 10);
            directions[i].style.left = Length.Percent(50 + delta * 50 / RackCue.HalfSpan);
        }
        scale.MarkDirtyRepaint();
    }

    void DrawPinBearing(MeshGenerationContext ctx)
    {
        var pin = state.MapPin;
        var r = pinTrack.contentRect;
        if (!pin.Shown || r.width <= 0) return;
        var p = ctx.painter2D;
        Color cyan = RackMapInk.Pin;
        RackInk.Stroke(p, new Color(1, 1, 1, .24f), 1, new Vector2(0, r.center.y), new Vector2(r.width, r.center.y));
        RackInk.Stroke(p, Color.white, 2, r.center - Vector2.up * 7, r.center + Vector2.up * 7);
        // Within a footstep, keep the pointer steady as the player crosses the spot.
        bool arrived = pin.DistanceM < .35f;
        var at = arrived ? r.center : new Vector2(r.width * pin.Fraction, r.center.y);
        if (!arrived && pin.AtEdge)
        {
            float side = Mathf.Sign(pin.Turn);
            RackInk.Stroke(p, cyan, 3, at + new Vector2(-side * 8, -8), at, at + new Vector2(-side * 8, 8));
        }
        else
        {
            RackInk.Disc(p, at, 7, cyan);
            RackInk.Disc(p, at, 3, RackMapInk.Tag);
        }
    }

    // Project the exact litter contact into the HUD. A constant-size pin stays legible
    // through low plants, without adding a collider, light or paintable object.
    void DrawGroundPin(MeshGenerationContext ctx)
    {
        var r = pinMarker.contentRect;
        var foot = state.PinViewport;
        var tip = new Vector2(foot.x * r.width, (1 - foot.y) * r.height);
        var head = tip + Vector2.down * 43;
        var p = ctx.painter2D;
        RackInk.Stroke(p, RackMapInk.Tag, 8, tip, head);
        RackInk.Stroke(p, RackMapInk.Pin, 4, tip, head);
        RackInk.Disc(p, head, 15, RackMapInk.Tag);
        RackInk.Disc(p, head, 12, RackMapInk.Pin);
        RackInk.Disc(p, head, 6, RackMapInk.Tag);
        RackInk.Disc(p, tip, 5, RackMapInk.Tag);
        RackInk.Disc(p, tip, 3, RackMapInk.Pin);
    }

    void DrawScale(MeshGenerationContext ctx)
    {
        var cue = state.Cue;
        var r = scale.contentRect;
        if (r.width <= 0) return;
        float heading = RackCue.Bearing(state.Heading);
        var p = ctx.painter2D;
        Color gold = RackMapInk.CropGold;
        for (int degrees = 0; degrees < 360; degrees += 15)
        {
            float delta = Mathf.DeltaAngle(heading, degrees);
            if (Mathf.Abs(delta) > RackCue.HalfSpan) continue;
            var tick = new Vector2(r.center.x + delta * r.width / (2 * RackCue.HalfSpan), 19);
            RackInk.Stroke(p, Color.white, 1.5f, tick, tick + Vector2.up * (degrees % 45 == 0 ? 7 : 4));
        }
        RackInk.Stroke(p, Color.white, 2, new Vector2(r.center.x, 19), new Vector2(r.center.x, 27));
        if (!cue.Shown) return;
        var at = new Vector2(Mathf.Lerp(0, r.width, cue.Fraction), 34);
        if (cue.AtEdge)
        {
            float side = Mathf.Sign(cue.Turn);
            at.y = r.center.y;
            RackInk.Stroke(p, gold, 3, at + new Vector2(-side * 8, -8), at, at + new Vector2(-side * 8, 8));
        }
        else
            RackInk.Stroke(p, gold, 0, at + Vector2.up * 7, at + new Vector2(7, 0),
                at + Vector2.down * 7, at + new Vector2(-7, 0));
    }

    void Notes(in RackHudState s)
    {
        notes.Clear();
        var tree = s.Inspection;
        var page = Box(notes, "inspection-page");
        if (tree != null)
        {
            var profile = Box(page, "field-row", "field-spread", "inspection-profile");
            var picture = RackNotebook.PortraitFor(tree, s.InspectedId != null && s.Lifted?.Contains(s.InspectedId) == true);
            if (picture) Box(profile, "inspection-portrait").style.backgroundImage = picture;
            var identity = Box(profile, "inspection-identity");
            Text(identity, (tree.Species + " · " + (tree.Living ? "Living" : "Standing dead")).ToUpperInvariant(), "inspection-kicker");
            Text(identity, tree.Name, "inspection-name");
            Action(profile, s.EClosesInspection ? "[E] Close" : "[Esc] Close", RackCommand.CloseInspect, "inspection-close");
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
            Stat(stats, "DBH", tree.Dbh);
            Stat(stats, "HEIGHT", tree.Height);
            Stat(stats, "CROWN RADIUS", tree.Radius).AddToClassList("inspection-radius");
            var form = Box(page, "field-row", "inspection-form");
            if (tree.Assessed)
            {
                Observation(form, "TRUNK FORM", tree.Stem);
                Observation(form, "CROWN", tree.Crown);
                Observation(form, "TRAITS", Traits(tree.Defect)).AddToClassList("inspection-traits");
            }
            else Observation(form, "ASSESSMENT", tree.Defect).AddToClassList("inspection-assessment");
        }
    }

    // Only the inspector uses the short label and the two-line version of the paired note.
    static string Traits(string defect) => RackStand.PlainForm(defect) switch
    {
        "Straight trunk" => "Clean",
        "Coarse branching and forked trunk" => "Coarse branching\nForked trunk",
        "Form not assessed" => "—",
        var note => note
    };

    static VisualElement Observation(VisualElement row, string name, string text)
    {
        var box = Box(row, "inspection-stat");
        Text(box, name, "inspection-kicker");
        Text(box, text, "inspection-form-strong");
        return box;
    }

    // One size box: the measure's name, then its figure large and its unit small.
    static VisualElement Stat(VisualElement stats, string name, string measure)
    {
        var box = Box(stats, "inspection-stat");
        Text(box, name, "inspection-kicker");
        var value = Box(box, "field-row", "inspection-stat-value");
        int space = measure.LastIndexOf(' ');
        Text(value, space > 0 ? measure.Substring(0, space) : measure, "inspection-figure");
        if (space > 0) Text(value, measure.Substring(space + 1), "inspection-unit");
        return box;
    }
}
