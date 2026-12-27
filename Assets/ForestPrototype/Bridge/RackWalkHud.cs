using System;
using UnityEngine;
using UnityEngine.UIElements;

// Field Frame is a projection of a walk. Buttons issue navigation or colour
// commands only. Neither the view nor the map has access to a session.
internal sealed class RackWalkHud : IRackHudView
{
    public event Action<RackCommand> Command;
    readonly VisualElement layer, top, bottom, notes, selectors, reticle;
    readonly Label rack, draft, species, identity, detail, notice, cursorHint, previewHint, sprayHint, escapeHint;
    readonly VisualElement previewKeys, wheelKeys;
    readonly VisualElement guide, guideBody, guideArt, artCaptions, ringKey;
    RackDiagram? drawnDiagram;
    readonly Label guideHeading, guideTitle, guideFeedback, captionLeft, captionRight;
    readonly VisualElement objective, guideCopy, guideHow, guideWords, guideHint;
    readonly Button whyButton;
    readonly VisualElement checks;
    readonly Label[] items = new Label[3];
    readonly VisualElement[] ticks = new VisualElement[3];
    readonly Label whyText;
    readonly Button lensButton;
    readonly Label lensState, tabletAction, expandedVisit;
    readonly Button[] colours = new Button[3];
    // The clicked Crop Tree's competitor list, beside the guide, and the rank numbers over the trunks.
    readonly VisualElement card, cardRows, badgeLayer;
    readonly Label cardTitle, cardLead;
    readonly VisualElement cardHow;
    readonly System.Collections.Generic.List<Label> badgeLabels = new();
    string cardKey;
    static readonly string[] Kinds = { "CropTree", "HabitatTree", "PendingFell" };
    static readonly string[] Names = { "Crop", "Habitat", "Fell" };
    readonly VisualElement tabletBar;
    readonly Label sight;
    readonly VisualElement sightTool, sightKeys, sightActions, sightShortcuts;
    // The marker to the guided tree.
    readonly VisualElement cue, cueArrow;
    readonly Label cueWords;
    readonly VisualElement pin, pinArrow;
    readonly Label pinWords;
    readonly Button clearWaypoint, dismissHelp;
    CueSide cueSide, pinSide;
    readonly Button size;
    readonly Image fullMap;
    RackTablet tablet;
    readonly VisualElement tabletHelp, tabletHints, rotate;
    internal const string LowerTablet = "T / Esc   Lower";
    RackCanister canister;
    RackHudState state;
    (RackInspection Tree, string Note, string Paint) noteKey;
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
        pin = Box(layer, "tree-cue", "waypoint");
        pin.pickingMode = PickingMode.Ignore;
        pinArrow = Box(pin, "cue-arrow");
        pinArrow.generateVisualContent += ctx => RackInk.Pointer(ctx.painter2D, pinArrow.contentRect, pinSide, true);
        pinWords = Text(pin, "", "cue-words");
        Visible(pin, false);
        top = Box(layer, "field-row", "field-band", "field-top");
        rack = Text(top, "", "title", "field-name");
        objective = Box(top, "field-objective");
        draft = Text(top, "", "field-draft");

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
        var controls = Box(bottom, "field-controls");
        Label Key(VisualElement row, string key, string action)
        {
            Text(row, key, "keycap");
            return Text(row, action, "key-action");
        }
        var look = Box(controls, "field-row");
        Key(look, "E", "Inspect");
        Key(look, "T", "Tablet");
        cursorHint = Key(look, "Tab", "Cursor");
        Key(look, "R", "HUD");
        var leave = Box(controls, "field-row");
        previewKeys = Box(leave, "field-row");
        previewHint = Key(previewKeys, "Q", "Preview");
        escapeHint = Key(leave, "Esc", "Pause");
        wheelKeys = Box(leave, "field-row");
        Key(wheelKeys, "Wheel", "Cans");
        sprayHint = Text(controls, "", "key-action");

        reticle = Box(layer, "field-reticle");
        reticle.generateVisualContent += ctx => RackInk.Reticle(ctx.painter2D, state.InReach, state.Spray);
        // The guide panel: open by default on every new step, everything readable at once.
        guide = Box(layer, "field-notes", "walk-guide");
        guide.name = "walk-guide";
        var heading = Box(guide, "field-row", "field-spread");
        guideHeading = Text(heading, "", "field-gold");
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
        card = Box(layer, "field-card");
        card.name = "competitor-card";
        Text(card, "RANKED COMPETITORS", "field-gold");
        cardTitle = Text(card, "", "title", "guide-title");
        cardLead = Text(card, "", "field-copy", "guide-copy");
        cardRows = Box(card, "card-rows");
        cardHow = Box(card, "guide-how");
        Action(card, "[Esc]  Close the list", RackCommand.CloseInspect, "field-primary");
        Visible(card, false);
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
        Text(tabletHelp, "With cursor free, click to pin, drag to pan and scroll to zoom.", "tablet-hint");
        tabletHints = Box(tabletBar, "field-row");
        Text(tabletHints, "Click to pin · Drag to pan · Scroll to zoom", "tablet-hint");
        expandedVisit = Text(tabletBar, "", "tablet-hint");
        tabletAction = Text(tabletBar, "", "tablet-hint");
        Prompt(Box(tabletBar, "tablet-hint"), "[WASD] Walk");
        rotate = Box(tabletBar, "tablet-hint");
        Prompt(rotate, "[G] Rotate");
        Prompt(Box(tabletBar, "tablet-hint"), "[T] / [Esc] Lower");
        dismissHelp = Action(tabletBar, "[Enter]  Got it", RackCommand.DismissTabletHelp, "tablet-dismiss");
        clearWaypoint = Action(tabletBar, "[Del]  Clear pin", RackCommand.ClearWaypoint, "clear-pin");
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
        if (logFrames && Application.isFocused)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_WALK_FRAME {0} {1} {2} {3} {4} {5} {6}",
                Time.frameCount, Time.unscaledDeltaTime, s.Position.x, s.Position.y, s.Heading.x, s.Heading.y, Camera.main.transform.position.y);

        Visible(fullMap, s.Raised && s.Expanded);
        Visible(tabletBar, s.Raised);
        tabletBar.EnableInClassList("tablet-full", s.Expanded);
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
            fullMap.image = s.Expanded ? tablet.ScreenImage : null;
            Visible(clearWaypoint, s.Waypoint.Id != null);
            Visible(dismissHelp, s.TabletHelp);
            bool compactVisit = s.Step == RackStep.FollowUp && s.Expanded;
            Visible(expandedVisit, compactVisit);
            expandedVisit.text = $"Rack {s.Occupied + 1} · Stage 2 · Check crowns in Rack 1";
            Visible(tabletHelp, s.TabletHelp && !compactVisit);
            Visible(tabletHints, !s.TabletHelp && s.Free && !compactVisit);
            tabletAction.text = s.Free ? "Tab · Resume looking" : "Tab · Use tablet cursor";
            Visible(rotate, !s.Expanded);
            Prompt(size, s.Expanded ? "[B] Restore" : "[B] Full screen");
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
        Visible(top, frame || !s.Marking || s.Previewing || s.Step == RackStep.FollowUp);
        Visible(bottom, frame && !s.Raised);
        bool showNotes = !s.Raised && s.Page == RackPage.Inspect;
        layer.EnableInClassList("inspecting", showNotes);
        Visible(sight, !frame && !s.Raised && !showNotes && s.Name != null);
        Visible(sightTool, minimal && !s.Raised && s.Marking);
        Visible(sightKeys, minimal && !s.Raised);
        string status = s.Name == null ? "" : (s.Badge ?? "No mark") + "  ·  " + s.Eligibility;
        sight.text = s.Species + "   ·   " + s.Name + "\n" + s.Details + "\n" + status;
        Prompt(sightTool, "[C] Crop    [H] Habitat    [X] Fell" + (s.Spray == null ? "" : "    ·    " + RackStand.Label(s.Spray)));
        const string rivals = "Left-click a Crop Tree for rivals";
        Prompt(sightActions, (s.OfferPaint ? "Left Spray    Right Clear    " : "") + (s.Marking ? "[U] Undo    " : "") +
            $"[F] {RackLenses.Name(s.Lens ?? RackLens.Off)}   " +
            s.PreviewKey);
        Prompt(sightShortcuts, rivals + "    [E] Inspect    [T] Tablet    [Tab] Cursor    [R] HUD    [Esc] Close / pause → Return to Map");
        rack.text = $"Rack {s.Occupied + 1}";
        Prompt(objective, s.Previewing ? "Canopy gap preview   ·   [Q] Restore trees   ·   No growth or light forecast" :
            s.Raised ? "Field Tablet   ·   Read only" :
            ObjectiveLine(s.Marking, s.Step, s.Replicate, s.Guide.Ready));
        Competitors(s);
        draft.text = s.Marking && s.PartialRack ? "DRAFT WORK PLAN     Marks unavailable · Rack not fully loaded" :
            s.Marking ? $"DRAFT WORK PLAN     Crop {s.Draft.Crop}    Habitat {s.Draft.Habitat}    Fell {s.Draft.Fell}" :
            s.ReadOnlyReason ?? "[E]   Inspect   ·   [T]   Tablet";
        species.text = s.Species;
        identity.text = s.Name == null ? "" : s.Name + "  ·  " + status;
        detail.text = s.Details;
        bool offer = s.Marking;
        Visible(lensButton, s.Lens.HasValue);
        lensButton.EnableInClassList("lit", s.Lens.HasValue && s.Lens != RackLens.Off);
        lensButton.EnableInClassList("wildlife", s.HabitatLens);
        lensState.text = RackLenses.Name(s.Lens ?? RackLens.Off);
        Visible(wheelKeys, offer);
        Visible(selectors, offer && !s.Raised);
        Visible(reticle, s.Reticle);
        Guide(s);
        for (int i = 0; i < 3; i++)
        {
            bool chosen = s.Spray == Kinds[i];
            colours[i].EnableInClassList("in-hand", chosen);
            colours[i].EnableInClassList("guide-next", s.Teaching && !s.Replicate && RackCoach.Kind(s.Step, null) == Kinds[i]);
        }
        cursorHint.text = s.Free ? "Resume" : "Cursor";
        escapeHint.text = showNotes || s.Competitors != null ? "Close" : "Pause";
        Visible(previewKeys, s.PreviewKey != null);
        previewHint.text = s.Previewing ? "Restore" : "Preview";
        sprayHint.text = s.OfferPaint && s.Spray != null ? "Left-click to spray   ·   Right-click to clear" : rivals;
        Visible(notice, !s.Raised && s.Notice != null);
        notice.text = s.Notice ?? "";
        Visible(notes, showNotes);
        var target = PlaceCue(s.Cue, cue, cueWords, cueArrow, ref cueSide, default);
        PlaceCue(s.Pin, pin, pinWords, pinArrow, ref pinSide, target);
        if (!showNotes) return;
        var key = (s.Inspection, s.InspectNote, InspectKeys(s));
        if (noteKey.Equals(key)) return;
        noteKey = key;
        Notes(s);
    }

    // The top line names this visit. Esc remains available throughout.
    internal static string ObjectiveLine(bool marking, RackStep step, bool replicate, bool ready = false) =>
        !marking ? "Look only   ·   [E] Inspect   ·   [T] Field Tablet" : step switch {
            RackStep.LookAround => "First thinning   ·   Look around",
            RackStep.FollowUp => "Follow-up thinning   ·   Draft only",
            RackStep.Review => "Draft ready   ·   [Esc] → " + RackCoach.ReturnLabel,
            RackStep.Tablet when !replicate => "Check your marks   ·   [T] Field Tablet",
            RackStep.Tablet => ready ? "Draft ready   ·   Press [T] to check the half on your Field Tablet"
                : "Second half   ·   Press [T] to raise your Field Tablet",
            RackStep.TabletInspect when !replicate => "Check your draft   ·   [T] Lower",
            RackStep.TabletInspect => "Second half   ·   Check the tablet’s dashed outline",
            // The player decides when the half is finished. The candidates left are only suggestions.
            RackStep.HalfCrop when ready => "Second half   ·   Go on as you like, or [Esc] → " + RackCoach.ReturnLabel,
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

    // The open list shares the right column with the Inspector. It never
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
        Prompt(cardHow, (!s.OfferPaint || !System.Linq.Enumerable.Any(list.Rows, r => r.Open) ? "" : s.Spray == "PendingFell" ? "Orange can in hand   ·   Left-click a listed trunk to mark it to fell. " :
                "[X]  Orange can, then left-click a listed trunk to mark it to fell. ") +
            "Click the Crop Tree again or press [Esc] to close", true);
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

    // Only decorate the game's own control hints. Host text stays literal.
    static readonly System.Text.RegularExpressions.Regex Keys = new(@"(?<!\[)\b(WASD|Enter|Tab|Esc|[CHXFTEQUBGMR])\b");
    internal static string KeyNames(string words) => words == null ? "" : Keys.Replace(words, "[$1]");

    void Guide(in RackHudState s)
    {
        // The Inspector has its own column. Only the expanded map replaces the field view.
        bool shown = s.Teaching && !(s.Raised && s.Expanded);
        Visible(guide, shown);
        if (!shown) return;
        guide.EnableInClassList("guide-raised", s.Raised);
        var g = s.Guide;
        guideHeading.text = $"RACK {s.Occupied + 1}   ·   " + (s.Step switch {
            RackStep.AfterThinning => "AFTER THINNING",
            RackStep.FollowUp => "FOLLOW-UP THINNING",
            RackStep.Gap or RackStep.Shade => "REGENERATION",
            RackStep.Closing => "WOODLAND REVIEW",
            _ => s.Replicate ? "SECOND HALF" : "FIRST THINNING"
        });
        if (drawnDiagram != g.Diagram || guideArt.contentRect.width <= 0) guideArt.MarkDirtyRepaint();
        drawnDiagram = g.Diagram;
        bool art = g.Diagram != RackDiagram.None && !s.Raised && !s.WhyOpen;
        Visible(guideArt, art);
        var (left, right) = Captions(g.Diagram, g.Ready);
        Visible(artCaptions, art && left != "");
        captionLeft.text = left;
        captionRight.text = right;
        Visible(ringKey, g.Diagram == RackDiagram.Competitors);
        guideTitle.text = g.Title ?? "";
        Prompt(guideCopy, g.Copy, true);
        Visible(checks, g.Checks != null);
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
        string how = g.How;
        if (!s.OfferPaint && how?.Contains("click", StringComparison.OrdinalIgnoreCase) == true)
            how = "Use E to inspect. You can’t mark this tree.";
        Prompt(guideWords, KeyNames(how), true);
        Visible(guideHow, !string.IsNullOrEmpty(how));
        string feedback = Feedback(s);
        guideFeedback.text = feedback ?? "";
        Visible(guideFeedback, feedback != null);
        bool hasWhy = !string.IsNullOrEmpty(g.Why);
        Visible(whyButton, hasWhy);
        Prompt(whyButton, "[M] " + Why + (s.WhyOpen ? "   −" : "   +"));
        whyText.text = g.Why ?? "";
        Visible(whyText, hasWhy && s.WhyOpen);
        Prompt(guideHint, KeyNames(GuideHint(s)), true);
    }

    internal static string GuideHint(in RackHudState s) =>
        s.Step is RackStep.AfterThinning or RackStep.FollowUp ? (s.Raised ? LowerTablet + "  ·  " : "") + "[Esc] → Return to Map" :
        s.Raised ? LowerTablet :
            s.Free ? "Tab to resume looking" :
            s.Step is RackStep.Review ? "Draft only   ·   No trees cut" :
            s.Replicate ? "Your choice   ·   Return at any time" :
            s.Marking ? "Draft only   ·   No trees cut" : "Tab   Free cursor";

    // The panel's feedback line. While the tablet is up the floating notice box is hidden behind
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
    // list instead, and over a guided tree the wrong can names the right one.
    internal static string InspectKeys(in RackHudState s)
    {
        if (!s.OfferPaint) return null;
        if (s.Step == RackStep.FollowUp && s.InspectNote != null)
            return s.Inspection?.Mark == "CropTree" ? "Left-click  Compare   ·   Right-click  Clear new mark" : null;
        if (s.Badge == "Crop Tree") return s.Step == RackStep.FollowUp ? "Left-click  Compare its competitors" : "Left-click  Its competitors   ·   Right-click  Clear";
        string wanted = s.Replicate ? null : RackCoach.Kind(s.Step, null);
        string can = wanted switch {
            "CropTree" => "C  Blue can", "HabitatTree" => "H  White can", "PendingFell" => "[X]  Orange can", _ => "C / H / X  Choose a can"
        };
        string held = s.Spray switch { "CropTree" => "Blue", "HabitatTree" => "White", "PendingFell" => "Orange", _ => null };
        if (held == null) return can + "   ·   Left-click  Spray";
        return held + " can in hand   ·   " + (s.InspectNote != null && s.Badge == null && wanted != null && wanted != s.Spray
            ? can + " for this tree" : "Left-click  Spray");
    }

    // The marker keeps to the part of the view no panel covers. Everything is measured in the panel's own units.
    const float CueMargin = 14;

    Rect PlaceCue(RackCue marker, VisualElement plate, Label words, VisualElement arrow,
        ref CueSide previous, Rect avoid)
    {
        float width = layer.layout.width, height = layer.layout.height;
        bool show = marker.Shown && width > 0 && height > 0;
        Visible(plate, show);
        if (!show) return default;
        words.text = RackCues.Words(marker);
        // Its size is known from the second frame on. A guess serves the first.
        var size = new Vector2(plate.layout.width > 0 ? plate.layout.width : 200, plate.layout.height > 0 ? plate.layout.height : 46);
        bool Showing(VisualElement item) => item.resolvedStyle.display != DisplayStyle.None && item.layout.width > 0;
        float left = CueMargin, right = width - CueMargin, bottom = 0;
        if (Showing(guide)) left = Mathf.Max(left, guide.layout.xMax + CueMargin);
        if (Showing(card)) right = Mathf.Min(right, card.layout.xMin - CueMargin);
        if (Showing(notes)) right = Mathf.Min(right, notes.layout.xMin - CueMargin);
        float ceiling = (Showing(top) ? top.layout.yMax : 0) + CueMargin;
        var free = Rect.MinMaxRect(left / width, bottom / height, right / width, 1 - ceiling / height);
        var (side, centre) = RackCues.Place(marker, previous, size / new Vector2(width, height), free);
        if (side != previous) arrow.MarkDirtyRepaint();
        previous = side;
        plate.EnableInClassList("cue-left", side == CueSide.Left);
        plate.EnableInClassList("cue-right", side == CueSide.Right);
        var box = new Rect(centre.x * width - size.x / 2, (1 - centre.y) * height - size.y / 2, size.x, size.y);
        if (box.Overlaps(avoid))
            box.y = avoid.yMin - size.y - 8 >= ceiling ? avoid.yMin - size.y - 8 : avoid.yMax + 8;
        plate.style.left = box.x;
        plate.style.top = box.y;
        return box;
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
                Text(form, "Trunk form", "inspection-form-text");
                Text(form, tree.Stem, "inspection-form-strong");
                // Each separator starts the words after it, so a wrap never leaves a lone dot at a line end.
                Text(form, "· Crown", "inspection-form-text");
                Text(form, tree.Crown, "inspection-form-strong");
                if (tree.Defect != "Form not assessed") Text(form, "· " + RackStand.PlainForm(tree.Defect), "inspection-form-text");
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
                Prompt(Box(actions, "inspection-paint", i == 0 ? "inspection-paint-first" : "inspection-paint-more"),
                    KeyNames(parts[i].Replace("  ", " · ")));
        }
        Action(actions, "[E] Close", RackCommand.CloseInspect, "inspection-close");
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
