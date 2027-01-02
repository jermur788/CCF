using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using System.Linq;
using System.Reflection;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.UIElements;
using Object = UnityEngine.Object;

public sealed class RackTabletFitTests
{
    GameObject host;
    PanelSettings settings;

    [TearDown]
    public void TearDown()
    {
        if (host) Object.DestroyImmediate(host);
        if (settings) Object.DestroyImmediate(settings);
    }

    VisualElement page;
    RackNotebook Open(int width, int height)
    {
        settings = ScriptableObject.CreateInstance<PanelSettings>();
        settings.themeStyleSheet = Resources.Load<ThemeStyleSheet>("ScenarioOneUiTheme");
        settings.scaleMode = PanelScaleMode.ConstantPixelSize;
        host = new GameObject("Tablet fit page");
        var document = host.AddComponent<UIDocument>();
        document.panelSettings = settings;
        var root = document.rootVisualElement;
        Assert.That(root?.panel, Is.Not.Null, "the page needs a panel to lay out in");
        root.styleSheets.Add(Resources.Load<StyleSheet>("ScenarioOneUi"));
        root.styleSheets.Add(Resources.Load<StyleSheet>("WalkOverlays"));
        page = new VisualElement();
        root.Add(page);
        page.EnableInClassList("portrait", width < height);
        page.style.position = Position.Absolute;
        page.style.left = page.style.top = 0;
        page.style.width = width;
        page.style.height = height;
        var book = new RackNotebook(page);
        LayOut(page);
        return book;
    }

    // Styles and layout as a frame would resolve them. The panel's own update does this; outside play mode it is
    // called directly, the one internal step the test leans on.
    static void LayOut(VisualElement element)
    {
        var panel = element.panel;
        const BindingFlags any = BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;
        var update = panel.GetType().GetMethod("UpdateWithoutRepaint", any, null, Type.EmptyTypes, null);
        Assert.That(update, Is.Not.Null, "this Unity version has no panel update to call");
        for (int pass = 0; pass < 3; pass++) update.Invoke(panel, null);
    }

    static bool Visible(VisualElement element)
    {
        for (var item = element; item != null; item = item.parent)
            if (item.resolvedStyle.display == DisplayStyle.None) return false;
        return true;
    }

    [TestCase(720)]
    [TestCase(1080)]
    public void InspectorEmphasisesValuesAndKeepsTheSprayCanClear(int height)
    {
        Open(1600, 900);
        settings.scale = height / 900f;
        page.Clear();
        page.RemoveFromClassList("tablet");
        page.EnableInClassList("compact", height == 720);
        var hud = new RackWalkHud(page);
        foreach (var defect in new[] { "Straight bole", "Coarse branching and forked stem", null })
        {
            var tree = new RackInspection("Rack 12 · Tree P12345", "beech", "ApprovedFell", true, 126.7f, 38.3f,
                defect, defect == null ? null : "ClassC", defect == null ? null : "Subdominant", 12.5f);
            hud.Render(new RackHudState(0, 1, 1, true, false, false, true, true, false,
                null, null, null, null, null, null, null, null, null, RackPage.Inspect, default, default,
                default, Vector2.up, new RackDisplay(), Array.Empty<RackMapSummary>(), default, false, null, null,
                tree, 0, Vector3.zero));
            LayOut(page);
            var card = page.Q(className: "inspector");
            var row = card.Q(className: "inspection-form");
            Assert.That(Visible(row), Is.True);
            Assert.That(row.childCount, Is.EqualTo(tree.Assessed ? 3 : 1));
            // First orange pixel in the 720p free walk, measured against the stowed frame.
            int canTop = height == 720 ? 370 : 556;
            int gap = canTop - Mathf.RoundToInt(card.worldBound.yMax * settings.scale);
            Assert.That(gap, Is.GreaterThanOrEqualTo(61 * height / 720));
            foreach (var tile in row.Children())
            {
                var heading = tile.Q<Label>(className: "inspection-kicker");
                var value = tile.Q<Label>(className: "inspection-form-strong");
                Assert.That(heading.text, Is.EqualTo(heading.text.ToUpperInvariant()));
                var header = heading.resolvedStyle;
                var body = value.resolvedStyle;
                Assert.That(header.unityFontDefinition.font, Is.SameAs(Resources.Load<Font>("TabletFonts/Figtree-Medium")));
                Assert.That(body.unityFontDefinition.font, Is.SameAs(Resources.Load<Font>("TabletFonts/Figtree-Bold")));
                Assert.That(body.fontSize, Is.GreaterThanOrEqualTo(header.fontSize + 3));
                Assert.That(body.color.grayscale, Is.GreaterThan(header.color.grayscale + .15f));
                CheckTextBounds(tile, new List<Label> { heading, value });
            }
        }
    }

    [TestCase(720)]
    [TestCase(1080)]
    public void JournalPreservesTheRackAndPromptsAcrossHudModes(int height)
    {
        Open(1600, 900);
        settings.scale = height / 900f;
        page.Clear();
        page.RemoveFromClassList("tablet");
        page.EnableInClassList("compact", height == 720);
        var display = new RackDisplay();
        var hud = new RackWalkHud(page);
        var line = page.Q(className: "field-top");
        var budget = RackJournalFigures.Read(RackSessionTests.MapReply(new RackSessionTests.Bridge()));
        var map = new RackMaps(RackSessionTests.Snapshot()).Get(0);
        var full = new RackMapSummary(1, map.Bounds, map.Crowns);
        var part = new RackMapSummary(1, map.Bounds, map.Crowns, partial: true);
        const string approved = "Work Plan already approved";
        const string warning = "Marks unavailable · Rack not fully loaded";
        string Read(string key)
        {
            var label = line.Q<Label>("journal-" + key);
            return Visible(label) ? label.text : null;
        }
        void Draw(bool mark, bool teach, bool partial, bool preview, string reason = approved, bool plant = false)
        {
            var rack = partial ? part : full;
            hud.Render(new RackHudState(1, 2, 2, mark, teach, false, false, false, false,
                null, null, null, null, null, null, null, null, null, RackPage.Hidden,
                new RackCounts(888, 888, 888), rack.Counts, Vector2.zero, Vector2.up, display, new[] { map, rack },
                RackStep.Free, false, reason, null, null, 0, Vector3.zero, previewing: preview,
                canPlant: plant, plantingChip: plant ? "Oak" : null, year: 4, journal: budget, homeRack: false));
            LayOut(page);
            bool frame = display.Hud == FootHud.FieldFrame;
            bool show = frame || preview || !mark && !teach;
            bool names = show && (frame || !teach);
            Assert.That(Visible(line), Is.EqualTo(show));
            Assert.That(Read("rack"), Is.EqualTo(names ? "Rack 2" : null));
            Assert.That(Read("year"), Is.EqualTo(frame ? "Year 4" : null));
            Assert.That(Visible(line.Q("sprig")), Is.EqualTo(frame));
            Assert.That(Read("mix") != null, Is.EqualTo(frame && !partial));
            Assert.That(Read("habitat") != null, Is.EqualTo(frame && !partial));
            Assert.That(Read("wood"), Is.EqualTo(frame ? "18.5 m³/ha" : null));
            Assert.That(Read("cash") != null, Is.EqualTo(frame));
            Assert.That(Read("title") != null, Is.EqualTo(frame && mark && !preview && !partial));
            if (!show) return;

            string reasonText = reason ?? "[E]   Inspect   ·   [Tab]   Tablet";
            string count = names && !partial ? "888 Crop  888 Habitat  888 Fell   " : "";
            string message = preview ? $"Orange outlines show proposed gaps\n{count}[Q] Hide outlines" :
                !mark ? reasonText : partial ? warning : null;
            Assert.That(Read("message"), Is.EqualTo(message));
            Assert.That(Read("loading"), Is.EqualTo(names && partial && (!mark || preview) ? warning : null));
            Assert.That(Read("objective"), Is.EqualTo(teach || preview ? null :
                plant ? "Planting   ·   Draft only" : mark ? "Mark trees   ·   Draft only" :
                "Look only   ·   [E] Inspect   ·   [Tab] Field Tablet"));
            var slot = line.Q("journal-slot").worldBound;
            Assert.That(slot.xMax, Is.EqualTo(line.worldBound.xMax).Within(1));
            Assert.That(slot.xMin, Is.GreaterThan(page.Q(className: "walk-compass").worldBound.xMax));
            var labels = line.Query<Label>().ToList().Where(Visible).ToArray();
            foreach (var label in labels)
            {
                var rect = label.worldBound;
                Assert.That(rect.yMin, Is.GreaterThanOrEqualTo(0), label.text);
                if (label.name != "journal-objective") Assert.That(rect.yMax, Is.LessThan(62), label.text);
                Assert.That(label.isElided, Is.False, label.text);
                Assert.That(rect.width * rect.height, Is.Positive, label.text);
                Assert.That(rect.xMax, Is.LessThanOrEqualTo(line.worldBound.xMax + 1), label.text);
                foreach (var other in labels.Where(l => l != label))
                    Assert.That(rect.Overlaps(other.worldBound), Is.False, label.name + " / " + other.name);
            }
        }
        for (int i = 0; i < 3; i++)
        {
            foreach (bool teach in new[] { false, true })
            foreach (bool partial in new[] { false, true })
            {
                Draw(false, teach, partial, false);
                Draw(false, teach, partial, false, "The Stand Map did not allow marking on this walk");
                Draw(false, teach, partial, false, null);
                Draw(true, teach, partial, false);
                Draw(true, teach, partial, true);
            }
            Draw(true, false, false, false);
            Draw(true, false, false, false, plant: true);
            Draw(true, false, false, false);
            display.CycleHud();
        }
    }

    [Test]
    public void JournalRefreshesWhenOnlyOneDisplayedInputChanges()
    {
        var line = new RackTopLine();
        var display = new RackDisplay();
        var map = new RackMaps(RackSessionTests.Snapshot()).Get(0);
        int year = 4, occupied = 0;
        bool home = true, teach = false, mark = true, ready = false, replicate = false;
        RackStep step = RackStep.FirstCrop;
        string Read(string key)
        {
            var guide = new RackGuide(step, null, null, null, null, ready, default);
            line.Render(new RackHudState(occupied, 1, 3, mark, teach, false, false, false, false,
                null, null, null, null, null, null, null, null, null, RackPage.Hidden, new RackCounts(0, 1, 0),
                map.Counts, Vector2.zero, Vector2.up, display, new[] { map }, step, replicate, null, null, null,
                0, Vector3.zero, guide, year: year, homeRack: home));
            var label = line.Q<Label>("journal-" + key);
            return label.style.display.value == DisplayStyle.None ? null : label.text;
        }
        Assert.That(Read("year"), Is.EqualTo("Year 4"));
        year++;
        Assert.That(Read("year"), Is.EqualTo("Year 5"));
        Assert.That(Read("habitat"), Is.EqualTo("0"));
        home = false;
        Assert.That(Read("habitat"), Is.EqualTo("1"));
        map = map.WithMark("B", "");
        Assert.That(Read("habitat"), Is.EqualTo("0"));
        Assert.That(Read("objective"), Is.EqualTo("Mark trees   ·   Draft only"));
        replicate = true;
        Assert.That(Read("objective"), Does.StartWith("Second half"));
        step = RackStep.Tablet;
        Assert.That(Read("objective"), Does.Contain("raise your Field Tablet"));
        ready = true;
        Assert.That(Read("objective"), Does.StartWith("Draft ready"));
        teach = true;
        Assert.That(Read("objective"), Is.Null);
        mark = false;
        Assert.That(Read("message"), Does.Contain("[E]"));
        // Crossing two unsampled racks changes only the occupied index.
        occupied = 1;
        Assert.That(Read("rack"), Is.EqualTo("Rack 2"));
        occupied = 2;
        Assert.That(Read("rack"), Is.EqualTo("Rack 3"));
    }

    [Test]
    public void JournalRejectsUnpairedOrMismatchedReadingsIndependently()
    {
        var reply = RackSessionTests.MapReply(new RackSessionTests.Bridge());
        var row = reply["hud"]["racks"][0];
        var budget = reply["hud"]["economy"];
        var line = new RackTopLine();
        var display = new RackDisplay();
        void Check(string wood, string cash = "€11,991.00", string hours = "39.8 h")
        {
            line.Render(new RackHudState(0, 1, 2, true, false, false, false, false, false,
                null, null, null, null, null, null, null, null, null, RackPage.Hidden, default, default,
                Vector2.zero, Vector2.up, display, null, RackStep.Free, false, null, null, null,
                0, Vector3.zero, journal: RackJournalFigures.Read(reply)));
            void Reading(string key, string expected, string title)
            {
                var label = line.Q<Label>("journal-" + key);
                var visible = expected == null ? DisplayStyle.None : DisplayStyle.Flex;
                Assert.That(label.text, Is.EqualTo(expected ?? ""), key);
                Assert.That((key == "wood" ? label.parent : label).style.display.value, Is.EqualTo(visible), key);
                if (title != null) Assert.That(line.Q(title).style.display.value, Is.EqualTo(visible), title);
            }
            Reading("wood", wood, null);
            Reading("cash", cash, "cash-title");
            Reading("hours", hours, "hours-title");
            Assert.That(line.Q("journal-year").style.display.value, Is.EqualTo(DisplayStyle.None));
        }
        Check("1");
        row["areaId"] = reply["racks"][0]["areaId"] = null; Check(null);
        reply["racks"][0]["areaId"] = "MA-A";
        row["areaId"] = "MA-B"; Check(null);
        row["areaId"] = "MA-A";
        row["index"] = -1; Check(null);
        row["index"] = 2; Check(null);
        row["index"] = "0"; Check(null);
        row["index"] = 0;
        reply["racks"][0]["index"] = 1; Check(null);
        reply["racks"][0]["index"] = 0;
        row["deadwoodVolumeM3"] = 1.48; Check(null);
        row["areaM2"] = 0; Check(null);
        row["areaM2"] = -1; Check(null);
        row["areaM2"] = "800"; Check(null);
        row["areaM2"] = 800.0; Check("18.5 m³/ha");
        row["deadwoodVolumeM3"] = double.MaxValue; Check(null);
        row["deadwoodVolumeM3"] = -1; Check(null);
        row["deadwoodVolumeM3"] = "1.48"; Check(null);
        row["deadwoodVolumeM3"] = 0; Check("0 m³/ha");
        row["deadwoodVolumeM3"] = null; Check(null);
        row["areaM2"] = null;
        row["deadwoodLogCount"] = -1; Check(null);
        row["deadwoodLogCount"] = "3"; Check(null);
        row["deadwoodLogCount"] = 3;
        ((JObject)row).Remove("areaM2"); Check(null);
        row["areaM2"] = null;
        ((JObject)row).Remove("deadwoodVolumeM3"); Check(null);
        row["deadwoodVolumeM3"] = null;
        budget["remainingLandownerMinutes"] = -1; Check("3", hours: null);
        budget["remainingLandownerMinutes"] = "60"; Check("3", hours: null);
        budget["remainingLandownerMinutes"] = 0;
        budget["cashBalanceDisplay"] = 0; Check("3", null, "0 h");
        budget["cashBalanceDisplay"] = ""; Check("3", null, "0 h");
        budget["remainingLandownerMinutes"] = 61;
        var racks = reply["racks"];
        reply["racks"] = null; Check(null, null, "1.02 h");
        reply["racks"] = racks;
        reply["hud"]["racks"] = null; Check(null, null, "1.02 h");
        budget["remainingLandownerMinutes"] = null;
        budget["cashBalanceDisplay"] = "€0.00"; Check(null, "€0.00", null);
    }

    [TestCase(720)]
    [TestCase(1080)]
    public void JournalLayoutKeepsEveryMessageAndReservesSpaceForMarking(int height)
    {
        Open(1600, 900);
        settings.scale = height / 900f;
        page.Clear();
        page.RemoveFromClassList("tablet");
        page.EnableInClassList("compact", height == 720);
        var display = new RackDisplay();
        var hud = new RackWalkHud(page);
        var line = page.Q(className: "field-top");
        var compass = page.Q(className: "walk-compass");
        var reply = RackSessionTests.MapReply(new RackSessionTests.Bridge());
        var budget = RackJournalFigures.Read(reply);
        var data = RackSessionTests.Snapshot();
        data["trees"][0]["speciesId"] = "sessile-oak";
        data["trees"][1]["speciesId"] = "beech";
        data["trees"][4]["speciesId"] = "common-alder"; // standing dead
        data["plannedPlanting"] = JArray.Parse("[{speciesId:'beech'}]");
        data["plantedSaplings"] = JArray.Parse("[{speciesId:'beech'}]");
        var map = new RackMaps(data).Get(0);
        string Read(string name)
        {
            var label = line.Q<Label>("journal-" + name);
            return Visible(label) ? label.text : null;
        }
        void Draw(RackCounts progress = default, bool marking = true, bool preview = false, bool plant = false,
            RackStep step = RackStep.Free, bool known = true, int year = 0)
        {
            hud.Render(new RackHudState(0, 2, 2, marking, false, false, false, false, false,
                null, null, null, null, null, null, null, null, null, RackPage.Hidden, progress, map.Counts,
                Vector2.zero, Vector2.up, display, new[] { map }, step, false, "Look only   ·   No marking", null, null,
                0, Vector3.zero, previewing: preview, canPlant: plant, plantingChip: plant ? "Oak" : null,
                year: year, journal: budget, hasProgress: known));
            LayOut(page);
            if (!Visible(line)) return;
            var groups = line.Children().Where(e => e.name != "journal-shade" && Visible(e)).ToList();
            var labels = line.Query<Label>().ToList().Where(Visible).ToArray();
            Debug.Log($"JournalFit {height} {year} {Read("mix")} / " + string.Join(" ", groups.Select(e =>
                $"{e.name}={e.worldBound.xMin:F1}-{e.worldBound.xMax:F1}")) + $" compass={compass.worldBound}");
            Assert.That(line.resolvedStyle.backgroundColor.a, Is.Zero);
            Assert.That(line.Query().ToList().All(e => e.pickingMode == PickingMode.Ignore), Is.True);
            Assert.That(line.Q("journal-shade").worldBound.height, Is.GreaterThan(120));
            Assert.That(groups.Last().worldBound.xMax, Is.LessThanOrEqualTo(line.worldBound.xMax + 1));
            for (int i = 1; i < groups.Count; i++)
                Assert.That((groups[i].worldBound.xMin - groups[i-1].worldBound.xMax) * settings.scale,
                    Is.GreaterThanOrEqualTo(22), groups[i].name);
            foreach (var label in labels)
            {
                var ink = label.resolvedStyle;
                Assert.That(ink.color.grayscale, Is.GreaterThan(.8f), label.name);
                Assert.That(ink.color.a, Is.EqualTo(1), label.name);
                Assert.That(ink.textShadow.color.a, Is.GreaterThan(.9f), label.name);
                Assert.That(ink.textShadow.color.grayscale, Is.LessThan(.1f), label.name);
                Assert.That(ink.textShadow.blurRadius, Is.GreaterThan(0), label.name);
                Assert.That(ink.textShadow.offset.y, Is.Positive, label.name);
                var rect = label.worldBound;
                Assert.That(rect.width * rect.height, Is.GreaterThan(0), label.name);
                Assert.That(rect.yMin, Is.GreaterThanOrEqualTo(0), label.name);
                Assert.That(rect.xMax, Is.LessThanOrEqualTo(line.worldBound.xMax + 1), label.name);
                Assert.That(label.resolvedStyle.fontSize * settings.scale, Is.GreaterThanOrEqualTo(14), label.name);
                Assert.That(rect.Overlaps(compass.worldBound), Is.False, label.name);
                Assert.That(label.isElided, Is.False, label.name);
                if (label.name != "journal-objective") Assert.That(rect.yMax, Is.LessThan(62), label.name);
                foreach (var other in labels.Where(l => l != label))
                    Assert.That(rect.Overlaps(other.worldBound), Is.False, label.name + " / " + other.name);
            }
        }
        Draw();
        Assert.That(Read("year"), Is.EqualTo("Year 0"));
        Assert.That(Read("mix"), Is.EqualTo("34% Beech · 33% Oak · 33% Sitka"));
        Assert.That(Read("habitat"), Is.EqualTo("1"));
        Assert.That(Read("trees"), Is.EqualTo("Habitat Tree"));
        Assert.That(Read("wood"), Is.EqualTo("1"));
        Assert.That(Read("units"), Is.EqualTo("deadwood log"));
        Assert.That(Read("title"), Is.Null);
        Assert.That(Read("cash"), Is.EqualTo("€11,991.00"));
        Assert.That(Read("hours"), Is.EqualTo("39.8 h"));
        Assert.That(Read("objective"), Is.EqualTo("Mark trees   ·   Draft only"));
        var shade = line.Q("journal-shade").worldBound;
        Assert.That(shade.xMin, Is.EqualTo(0).Within(1));
        Assert.That(shade.xMax, Is.EqualTo(1600).Within(1));
        Assert.That(shade.yMin, Is.EqualTo(0).Within(1));
        Assert.That(shade.height, Is.EqualTo(195).Within(1));
        Assert.That(line.Q("journal-cash").worldBound.xMax, Is.EqualTo(line.Q("journal-hours").worldBound.xMax).Within(1));
        Assert.That(line.Q("journal-wood").worldBound.xMin - line.Q("journal-trees").worldBound.xMax, Is.AtLeast(27));
        Assert.That(line.Q("journal-year").resolvedStyle.fontSize, Is.GreaterThan(line.Q("journal-mix").resolvedStyle.fontSize));
        Assert.That(line.Q("journal-mix").resolvedStyle.fontSize, Is.GreaterThan(line.Q("journal-wood").resolvedStyle.fontSize));
        Assert.That(line.Q("journal-rack").resolvedStyle.color, Is.EqualTo(line.Q("journal-cash").resolvedStyle.color));
        Assert.That(line.Q("journal-habitat").resolvedStyle.color.g, Is.GreaterThan(line.Q("journal-habitat").resolvedStyle.color.r));
        Assert.That(line.Q("journal-wood").resolvedStyle.color, Is.EqualTo(line.Q("journal-habitat").resolvedStyle.color));
        var fixedLabels = line.Query<Label>().ToList().Where(Visible).ToDictionary(l => l, l => l.worldBound);
        var marks = new RackCounts(2, 1, 3);
        Draw(new RackCounts(1, 0, 0));
        Assert.That(Read("title"), Is.EqualTo("Draft marks"));
        Assert.That(line.Q("journal-title").resolvedStyle.unityFontStyleAndWeight, Is.EqualTo(FontStyle.Italic));
        Assert.That(line.Q<Label>("count-CropTree").text, Is.EqualTo("1 Crop"));
        Draw(new RackCounts(2, 0, 0));
        Assert.That(line.Q<Label>("count-CropTree").text, Is.EqualTo("2 Crop"));
        Draw(new RackCounts(2, 0, 3));
        Assert.That(Read("title"), Is.EqualTo("Draft marks"));
        Assert.That(line.Q<Label>("count-HabitatTree").text, Is.EqualTo("0 Habitat"));
        Assert.That(line.Q<Label>("count-PendingFell").text, Is.EqualTo("3 Fell"));
        foreach (var pair in fixedLabels) Assert.That(pair.Key.worldBound, Is.EqualTo(pair.Value), pair.Key.name);
        Draw(marks);
        Assert.That(Read("trees"), Is.EqualTo("Habitat Trees"));
        Assert.That(Read("title"), Is.EqualTo("Draft marks"));
        Assert.That(line.Query(className: "journal-symbol").ToList().Count(Visible), Is.EqualTo(3));
        Assert.That(Read("habitat"), Is.EqualTo("0"));
        Assert.That(line.Q<Label>("count-CropTree").text, Is.EqualTo("2 Crop"));
        Assert.That(line.Q<Label>("count-HabitatTree").text, Is.EqualTo("1 Habitat"));
        Assert.That(line.Q<Label>("count-PendingFell").text, Is.EqualTo("3 Fell"));
        Draw(marks, preview: true);
        Assert.That(Read("message"), Is.EqualTo("Orange outlines show proposed gaps\n2 Crop  1 Habitat  3 Fell   [Q] Hide outlines"));
        Assert.That(Read("title"), Is.Null);
        Assert.That(Read("objective"), Is.Null);
        Draw(marks, plant: true);
        Assert.That(Read("objective"), Is.EqualTo("Planting   ·   Draft only"));
        Draw(marks, step: RackStep.Review);
        Assert.That(Read("objective"), Does.StartWith("Draft ready   ·   [Esc]"));
        Assert.That(line.Q("journal-objective").worldBound.yMin, Is.GreaterThan(line.Q("journal-marks").worldBound.yMax));
        Draw(marking: false);
        Assert.That(Read("message"), Is.EqualTo("Look only   ·   No marking"));
        Assert.That(Read("title"), Is.Null);
        Assert.That(Read("objective"), Does.StartWith("Look only"));
        display.CycleHud();
        Draw(marks);
        Assert.That(Visible(line), Is.False);
        Draw(marks, preview: true);
        Assert.That(Read("message"), Does.Contain("[Q] Hide outlines"));
        display.CycleHud();
        Draw(marks);
        Assert.That(Visible(line), Is.False);
        display.CycleHud();
        Draw(marks);
        Assert.That(Read("title"), Is.EqualTo("Draft marks"));
        // A new frame with the same input must not even format the numeric labels.
        var count = line.Q<Label>("count-CropTree");
        count.text = "sentinel";
        Draw(marks);
        Assert.That(count.text, Is.EqualTo("sentinel"), "an identical frame rewrote the label");
        Draw(marks, known: false);
        Assert.That(Read("title"), Is.Null);
        Assert.That(Read("habitat"), Is.Null);

        Draw(marking: false, known: false);
        Assert.That(Read("habitat"), Is.EqualTo("1"));
        foreach (var single in new[] { new RackCounts(0, 1, 0), new RackCounts(0, 0, 1) })
        {
            Draw(single);
            Assert.That(Read("title"), Is.EqualTo("Draft marks"));
        }

        // Each wide value needs stacked metrics even when the other values are short.
        void Stacked()
        {
            var wood = line.Q("journal-logs").worldBound;
            var kept = line.Q("journal-kept").worldBound;
            Assert.That(wood.yMin, Is.GreaterThanOrEqualTo(kept.yMax - 1));
            Assert.That(wood.xMin, Is.EqualTo(kept.xMin).Within(1));
        }
        Draw(year: 100);
        Stacked();
        reply["hud"]["economy"]["cashBalanceDisplay"] = "€128,450.00";
        budget = RackJournalFigures.Read(reply);
        Draw();
        Stacked();
        reply["hud"]["economy"]["cashBalanceDisplay"] = "€1.00";
        var row = reply["hud"]["racks"][0];
        row["deadwoodVolumeM3"] = 12.34;
        row["areaM2"] = 800;
        budget = RackJournalFigures.Read(reply);
        Draw();
        Stacked();
        row["deadwoodVolumeM3"] = 1.48;
        row["areaM2"] = 800;
        budget = RackJournalFigures.Read(reply);
        string[] names = { "scots-pine", "beech", "downy-birch", "common-alder", "sessile-oak" };
        int[] stems = { 35, 29, 21, 10, 5 };
        map = new RackMapSummary(0, map.Bounds, names.SelectMany((name, i) => Enumerable.Range(0, stems[i])
            .Select(j => new RackCrown(name + j, name, "HabitatTree", Vector2.zero, 1))));
        Draw();
        Stacked();
        reply["hud"]["economy"]["cashBalanceDisplay"] = "€128,450.00";
        budget = RackJournalFigures.Read(reply);
        foreach (var large in new[] { new RackCounts(10, 0, 0), new RackCounts(0, 10, 0), new RackCounts(0, 0, 10) })
        {
            Draw(large);
            Assert.That(line.Q("journal-title").worldBound.yMax, Is.LessThanOrEqualTo(line.Q("journal-tally").worldBound.yMin + 1));
        }
        Draw(new RackCounts(123, 123, 123), year: 135);
        Assert.That(Read("year"), Is.EqualTo("Year 135"));
        Stacked();
        Assert.That(Read("mix"), Does.Contain("\n"));
        Assert.That(Read("mix")?.Replace("\n", " · "), Is.EqualTo("35% Scots pine · 29% Beech · 21% Birch · 15% other"));
        Assert.That(Read("habitat"), Is.EqualTo("0"));
        Assert.That(Read("wood"), Is.EqualTo("18.5 m³/ha"));
        Assert.That(Read("units"), Is.EqualTo("deadwood"));
        Assert.That(Read("cash"), Is.EqualTo("€128,450.00"));
        Assert.That(Read("title"), Is.EqualTo("Draft marks"));
        reply["hud"]["economy"] = null;
        row["deadwoodVolumeM3"] = row["areaM2"] = null;
        row["deadwoodLogCount"] = 0;
        budget = RackJournalFigures.Read(reply);
        Draw();
        Assert.That(Read("wood"), Is.EqualTo("0"));
        Assert.That(Read("units"), Is.EqualTo("deadwood logs"));
        Assert.That(Visible(line.Q("journal-money")), Is.False);
        map = new RackMapSummary(0, map.Bounds, map.Crowns, partial: true);
        Draw(marks);
        Assert.That(Read("message"), Is.EqualTo("Marks unavailable · Rack not fully loaded"));
        Assert.That(Read("mix"), Is.Null);
        Assert.That(Read("habitat"), Is.Null);
        Assert.That(Read("title"), Is.Null);
        Assert.That(Read("wood"), Is.EqualTo("0"));
        Assert.That(line.Q("journal-logs").worldBound.xMin, Is.EqualTo(line.Q("journal-metrics").worldBound.xMin).Within(1));
        map = new RackMaps(data).Get(0);
        row["deadwoodLogCount"] = null;
        budget = RackJournalFigures.Read(reply);
        Draw();
        Assert.That(Read("units"), Is.Null);
        reply.Remove("hud");
        budget = RackJournalFigures.Read(reply);
        Draw(marks);
        Assert.That(Read("title"), Is.EqualTo("Draft marks"));
        Assert.That(Read("mix"), Does.Contain("Oak"));
        Assert.That(Read("wood"), Is.Null);
        Assert.That(Read("units"), Is.Null);
        Assert.That(Read("cash"), Is.Null);
        Assert.That(Read("hours"), Is.Null);
    }

    [TestCase(1280, 720)]
    [TestCase(1920, 1080)]
    public void PlantingReplacesTheCansAndClearsTheGuideCompassAndChecklist(int width, int height)
    {
        Open(1600, 900);
        settings.scale = width / 1600f;
        page.Clear();
        page.EnableInClassList("compact", height == 720);
        var display = new RackDisplay();
        var hud = new RackWalkHud(page);
        var cue = new RackCue("R1-99", "99", Vector2.up * 15, Vector2.zero, Vector2.up);
        display.FollowStep(RackStep.FirstInspect, true);
        hud.Render(RackGuidePanelTests.State(RackStep.FirstInspect, display, cue: cue));
        LayOut(page);
        var guide = page.Q("walk-guide").worldBound;
        var list = page.Q<RackObjectiveList>().worldBound;
        var compass = page.Q(className: "walk-compass").worldBound;
        Assert.That(page.Q(className: "planting-chip").resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
        display.FollowStep(RackStep.Free, false);
        var grid = RackRegeneration.Read(JObject.Parse(System.IO.File.ReadAllText(
            "Assets/ForestPrototype/Editor/Fixtures/RackFloorFixture.json"))["regeneration"]);
        grid.At(1, 1).Light = .09f;
        var frame = RackGuidePanelTests.State(RackStep.Free, display, teaching: false);
        hud.Render(new RackHudState(0, 1, 2, true, false, false, false, false, false,
            null, null, null, null, null, null, null, null, null, RackPage.Hidden, default, default,
            Vector2.zero, Vector2.up, display, frame.Summaries, RackStep.Free, false, null, null, null, 0,
            Vector3.zero, lens: RackLens.Off, cue: cue, canPlant: true,
            plantingChip: "European beech   ·   " + RackPlanting.Reading(grid, Vector3.one)));
        LayOut(page);
        var label = page.Q<Label>(className: "planting-chip");
        var natural = label.MeasureTextSize(label.text, 0, VisualElement.MeasureMode.Undefined,
            0, VisualElement.MeasureMode.Undefined);
        Assert.That(natural.x, Is.LessThanOrEqualTo(label.contentRect.width + 1), "Chip must fit on one line");
        Assert.That(label.text, Is.EqualTo("European beech   ·   Very shaded here."));
        var chip = label.worldBound;
        Assert.That(chip.width, Is.GreaterThan(200));
        foreach (var other in new[] { guide, list, compass, page.Q(className: "field-controls").worldBound,
                     page.Q(className: "lens-button").worldBound })
            Assert.That(chip.Overlaps(other), Is.False);
        Assert.That(page.Q(className: "field-colour").parent.resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
    }

    [TestCase(true)]
    [TestCase(false)]
    public void TutorialChecklistAndCompassHaveSeparateSpace(bool compact)
    {
        Open(1600, 900);
        settings.scale = compact ? .8f : 1.2f;
        page.Clear();
        page.EnableInClassList("compact", compact);
        var display = new RackDisplay();
        var hud = new RackWalkHud(page);
        var step = RackStep.FirstInspect;
        display.FollowStep(step, true);
        void Draw()
        {
            hud.Render(RackGuidePanelTests.State(step, display, cue: new RackCue("R1-99", "99", Vector2.up * 15, Vector2.zero, Vector2.up)));
            LayOut(page);
        }
        Draw();
        var top = page.Q(className: "field-top").worldBound;
        Assert.That(top.width, Is.InRange(1540, 1560), "Full journal between the two page margins");
        Assert.That(top.yMax, Is.LessThanOrEqualTo(61));
        var card = page.Q("walk-guide").worldBound;
        var list = page.Q<RackObjectiveList>();
        var compass = page.Q(className: "walk-compass").worldBound;
        Assert.That(compass.width, Is.GreaterThan(300));
        Assert.That(compass.Overlaps(top), Is.False);
        Assert.That(card.xMin, Is.GreaterThan(compass.xMax));
        Assert.That(list.worldBound.xMin, Is.GreaterThan(compass.xMax));
        Assert.That(card.yMax, Is.LessThan(list.worldBound.yMin));
        Assert.That(list.worldBound.yMax, Is.LessThan(page.Q(className: "field-bottom").worldBound.yMin));
        var first = list.Q(className: "objective-row");
        Assert.That(first.ClassListContains("objective-done"), Is.False);
        step = RackStep.FirstRival;
        display.FollowStep(step, true);
        Draw();
        Assert.That(first.ClassListContains("objective-done"), Is.True);
        Assert.That(first.Q(className: "objective-strike").resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
        foreach (bool visible in new[] { false, true })
        {
            Assert.That(display.ToggleObjectives(), Is.True);
            Draw();
            Assert.That(list.resolvedStyle.display, Is.EqualTo(visible ? DisplayStyle.Flex : DisplayStyle.None));
            Assert.That(page.Q("walk-guide").resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
        }
    }

    [Test]
    public void OnlyTheTutorialBlocksThePointer()
    {
        Open(1600, 900);
        page.Clear();
        var hud = new RackWalkHud(page);
        var display = new RackDisplay();
        display.FollowStep(RackStep.HalfCrop, true);
        var guide = new RackGuide(RackStep.HalfCrop, "Tasks", "", new[] { "Mark well-spaced Crop Trees" },
            new[] { true }, false, default, shortChecks: new[] { new RackCheck("Mark Crop Trees", "1") });
        void Draw()
        {
            hud.Render(RackGuidePanelTests.State(RackStep.HalfCrop, display, guide: guide));
            LayOut(page);
        }
        Vector2 ScreenPoint(Vector2 point) => new(point.x, Screen.height - point.y);
        Draw();
        var card = ScreenPoint(page.Q("walk-guide").worldBound.center);
        Assert.That(hud.ContainsPointer(card), Is.True);

        var list = page.Q<RackObjectiveList>();
        var row = list.Q(className: "objective-row");
        CheckLabels(row, "Mark Crop Trees", " · 1");
        var labels = row.Query<Label>().ToList();
        Assert.That(labels[1].worldBound.xMin, Is.GreaterThanOrEqualTo(labels[0].worldBound.xMax - 1));
        Assert.That(row.Q(className: "objective-strike").worldBound.width, Is.EqualTo(labels[0].worldBound.width).Within(1));
        Assert.That(list.Query().ToList().All(e => e.pickingMode == PickingMode.Ignore), Is.True);
        Assert.That(hud.ContainsPointer(ScreenPoint(list.worldBound.center)), Is.False);
        display.ToggleObjectives();
        Draw();
        Assert.That(hud.ContainsPointer(card), Is.True);
        Assert.That(list.resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
    }

    [TestCase(true)]
    [TestCase(false)]
    public void WarningCannotShiftTheTopRightChecklist(bool compact)
    {
        Open(1600, 900);
        page.Clear();
        page.EnableInClassList("compact", compact);
        var display = new RackDisplay();
        display.FollowStep(RackStep.HalfCrop, true);
        var list = new RackObjectiveList();
        page.Add(list);
        list.style.position = Position.Absolute;
        list.style.right = 18;
        var row = list.Q(className: "objective-row");
        Rect Draw(bool raised, string notice = null)
        {
            list.Render(RackGuidePanelTests.State(RackStep.HalfCrop, display, raised: raised, notice: notice));
            LayOut(page);
            return row.worldBound;
        }
        var original = Draw(false);
        Assert.That(original.xMin, Is.GreaterThan(page.worldBound.center.x + 263));
        Assert.That(Draw(true), Is.EqualTo(original));
        Assert.That(Draw(true, RackSession.NewCropNote), Is.EqualTo(original));
        var warning = list.Q<Label>(className: "objective-message");
        Assert.That(warning.worldBound.yMin, Is.GreaterThanOrEqualTo(original.yMax));
        Assert.That(warning.worldBound.xMax, Is.LessThanOrEqualTo(list.worldBound.xMax + 1));
        Assert.That(Draw(false), Is.EqualTo(original));
    }

    static RackCrown Tree(string id, string mark) => new(id, "beech", mark, new Vector2(18, .2f), 3, 125.6f);
    static RackMapSummary Map(int rack, params RackCrown[] trees) => new(rack, new Rect(0, 0, 20, 40), trees);
    Vector2 Button(string text) => page.Query<Label>().ToList().Single(l => l.text == text && !l.ClassListContains("book-title")).worldBound.center;

    static void CheckLabels(VisualElement container, params string[] expected)
    {
        var labels = container.Query<Label>().ToList();
        Assert.That(labels.Select(l => l.text), Is.EquivalentTo(expected));
        CheckTextBounds(container, labels);
    }

    static void CheckTextBounds(VisualElement container, List<Label> labels)
    {
        foreach (var label in labels)
        {
            // A label can fit inside the drawer while its text runs underneath the next button.
            var size = label.MeasureTextSize(label.text, 0, VisualElement.MeasureMode.Undefined,
                0, VisualElement.MeasureMode.Undefined);
            Assert.That(label.contentRect.width, Is.GreaterThanOrEqualTo(size.x - 1), label.text);
            Assert.That(label.contentRect.height, Is.GreaterThanOrEqualTo(size.y - 1), label.text);
            var bounds = label.worldBound;
            Assert.That(container.worldBound.Contains(bounds.min), Is.True, label.text);
            Assert.That(bounds.xMax, Is.LessThanOrEqualTo(container.worldBound.xMax), label.text);
            Assert.That(bounds.yMax, Is.LessThanOrEqualTo(container.worldBound.yMax), label.text);
            foreach (var other in labels.Where(l => l != label))
                Assert.That(bounds.Overlaps(other.worldBound), Is.False, label.text + " / " + other.text);
        }
    }

    [TestCase(1280, 720, false)]
    [TestCase(1920, 1080, false)]
    [TestCase(1280, 720, true)]
    [TestCase(1920, 1080, true)]
    public void FieldRecordsFitAtPlayerScale(int width, int height, bool full)
    {
        int along = Mathf.Clamp(Mathf.RoundToInt((full ? width : height * .74f * .256f / .27f) / 40) * 80, 640, 2560);
        var book = Open(full ? 1080 : 500, full ? Mathf.RoundToInt(1080 * .92f * height / width) : 800);
        settings.scale = (float)along / (full ? 1080 : 800);
        book.Tab(TabletPage.Tree);
        var forms = new[] { "Straight bole", "Minor sweep", "Coarse branching", "Forked stem", "Trunk cavity", "Unknown", null };
        var rivals = forms.Take(5).Select((f, i) => new RackCrown("A-" + (i + 1), "beech", "",
            Vector2.one * i, 2, 23, 16, f, i == 0 ? "ClassA" : i == 1 ? "ClassB" : "ClassC")).ToArray();
        var ranks = new Dictionary<string, IReadOnlyList<RackRank>> {
            ["A-99"] = rivals.Select((r, i) => new RackRank(r.Id, i + 1)).ToArray()
        };
        var candidates = new RackCandidates(new(), new() { "A-99" });
        var panel = page.Q(className: "tablet-info");
        foreach (var form in forms)
        foreach (var mark in new[] { "", "HabitatTree", "CropTree", "PendingFell" })
        {
            string quality = form == null ? null : form == forms[0] ? "ClassA" : form == forms[1] ? "ClassB" : "ClassC";
            var tree = new RackCrown("A-99", "beech", mark, Vector2.zero, 2, 32, 15, form, quality, "Subdominant");
            book.TreeInfo(tree.Id, new[] { Map(0, rivals.Append(tree).ToArray()) }, ranks, null, _ => candidates);
            LayOut(page);
            Assert.That(page.Q(className: "ledger").resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
            Assert.That(panel.Query(className: "tree-row").ToList().Count, Is.EqualTo(mark == "CropTree" ? 5 : 0));
            var picture = panel.Q(className: "tree-portrait");
            if (full)
            {
                var record = panel.Q(className: "record").worldBound;
                Assert.That(record.width, Is.InRange(470f, 561f));
                if (mark != "CropTree") Assert.That(record.center.x, Is.EqualTo(panel.worldBound.center.x).Within(1));
                Assert.That(picture.worldBound.width, Is.EqualTo(152).Within(1));
                Assert.That(picture.worldBound.height, Is.EqualTo(190).Within(1));
            }
            var portrait = picture.resolvedStyle.backgroundImage.texture;
            Assert.That(portrait, Is.Not.Null);
            Assert.That(portrait.name, Is.EqualTo("beech-" + RackNotebook.Portrait(mark == "HabitatTree",
                mark == "CropTree", RackMapInk.StemOf(quality, form))));
            foreach (var label in panel.Query<Label>().ToList())
            {
                if (label.worldBound.height <= 0) continue;
                var text = label.MeasureTextSize(label.text, 0, VisualElement.MeasureMode.Undefined, 0, VisualElement.MeasureMode.Undefined);
                string note = $"{mark} {form} · {label.text} at {label.worldBound}";
                Assert.That(label.worldBound.yMax, Is.LessThanOrEqualTo(panel.worldBound.yMax + 1), note);
                Assert.That(label.worldBound.xMax, Is.LessThanOrEqualTo(panel.worldBound.xMax + 1), note);
                Assert.That(label.contentRect.width, Is.GreaterThanOrEqualTo(text.x - 1), note);
                Assert.That(label.contentRect.height, Is.GreaterThanOrEqualTo(text.y - 1), note);
            }
        }
    }

    [TestCase("ClassA", "Straight bole", "woodland")]
    [TestCase("ClassB", "Minor sweep", "sweep")]
    [TestCase("ClassC", "Forked stem", "forked")]
    [TestCase("ClassC", "Coarse branching", "coarse")]
    [TestCase("ClassC", "Trunk cavity", "cavity")]
    [TestCase("ClassC", "Other", "woodland")]
    [TestCase(null, "Forked stem", "woodland")]
    public void PortraitUsesRecordedIconAfterHabitatThenCrop(string quality, string note, string expected)
    {
        var stem = RackMapInk.StemOf(quality, note);
        Assert.That(RackNotebook.Portrait(true, true, stem), Is.EqualTo("habitat"));
        Assert.That(RackNotebook.Portrait(false, true, stem), Is.EqualTo("crop"));
        Assert.That(RackNotebook.Portrait(false, false, stem), Is.EqualTo(expected));
        foreach (string species in new[] { "beech", "common-alder", "downy-birch", "scots-pine", "sessile-oak", "sitka-spruce" })
        {
            var picture = Resources.Load<Texture2D>($"TreePortraits/{species}-{expected}");
            Assert.That(picture, Is.Not.Null);
            Assert.That((picture.width, picture.height), Is.EqualTo((320, 400)));
        }
    }

    [Test]
    public void HeldSitkaPortraitChangesWithTheRecordAndConfirmedRole()
    {
        var book = Open(500, 800);
        book.Tab(TabletPage.Tree);
        var coarse = new RackCrown("A-1", "sitka-spruce", "", Vector2.zero, 2, 21, 15, "Coarse branching", "ClassC", "CoDominant");
        var straight = new RackCrown("A-2", "sitka-spruce", "", Vector2.up, 1.5f, 15, 12, "Straight bole", "ClassA", "Subdominant");
        void Check(RackCrown tree, bool lifted, string state)
        {
            book.TreeInfo(tree.Id, new[] { Map(0, tree) }, null, pruned: lifted);
            LayOut(page);
            var portrait = page.Q(className: "tree-portrait");
            Assert.That(portrait.resolvedStyle.backgroundImage.texture.name, Is.EqualTo("sitka-spruce-" + state));
            if (tree.Mark == "") Assert.That(portrait.resolvedStyle.width, Is.GreaterThanOrEqualTo(160));
        }
        Check(coarse, false, "coarse");
        Check(straight, false, "woodland");
        Check(coarse, true, "coarse");
        Check(straight, true, "pruned");
        Check(coarse.WithMark("HabitatTree"), true, "habitat");
        Check(straight.WithMark("CropTree"), true, "crop");
    }

    [Test]
    public void IncompleteOrRetiredRecordsNeverKeepTheLastPortraitOrRanks()
    {
        var book = Open(500, 800);
        book.Tab(TabletPage.Tree);
        var panel = page.Q(className: "tablet-info");
        string Words() => string.Join(" ", panel.Query<Label>().ToList().Select(l => l.text));
        var maps = new[] { Map(0, Tree("A-1", "CropTree")) };
        book.TreeInfo("A-1", maps, new Dictionary<string, IReadOnlyList<RackRank>> {
            ["A-1"] = new[] { new RackRank("A-2", 1) }
        });
        Assert.That(Words(), Does.Contain("Unavailable").And.Contain("Unrecorded"));
        Assert.That(panel.Query(className: "tree-row").ToList(), Has.Count.EqualTo(1));
        book.TreeInfo("A-1", maps, null);
        Assert.That(Words(), Does.Contain("Rankings unavailable."));
        var empty = new[] { Map(0) };
        var inspected = new RackInspection("Rack 1 · Tree 1", "beech", "", true, 10, 5, null, null, null);
        book.TreeInfo("A-1", empty, null, inspected);
        Assert.That(Words(), Does.Contain("European beech").And.Contain("10.0 cm").And.Contain("Unrecorded").And.Contain("—"));
        Assert.That(panel.Q<RackFieldTag>(), Is.Null);
        Assert.That(panel.Q(className: "tree-portrait").style.backgroundImage.value.texture.name, Is.EqualTo("beech-woodland"));

        book.TreeInfo("A-1", empty, null);
        Assert.That(Words(), Does.Contain("no longer available").And.Not.Contain("European beech"));
        Assert.That(panel.Q(className: "tree-portrait"), Is.Null);
        Assert.That(panel.Q<RackFieldTag>(), Is.Null);
        book.TreeInfo(null, null, null);
        Assert.That(Words(), Does.Contain("Choose a tree"));
    }

    [TestCase(500, 800)]
    [TestCase(1080, 559)]
    public void MissingNeighbourMapStillShowsTheInspectedTrunk(int width, int height)
    {
        var book = Open(width, height);
        book.Tab(TabletPage.Tree);
        var panel = page.Q(className: "tablet-info");
        var trunk = new RackInspection("Rack 2 · Tree 76", "sitka-spruce", "", true, 23.2f, 16.4f,
            "Forked stem", "ClassC", "CoDominant", 1.9f, neighbour: true);
        book.TreeInfo("B-76", new[] { Map(0) }, null, trunk);
        var words = panel.Query<Label>().ToList().Select(l => l.text).ToArray();
        CollectionAssert.IsSubsetOf(new[] { "RACK 2 · TREE 76", "Sitka spruce", "No mark", "23.2 cm",
            "16.4 m", "1.9 m", "Co-dominant", "Class C", "Forked stem" }, words);
        Assert.That(panel.Q(className: "tree-portrait").style.backgroundImage.value.texture.name, Is.EqualTo("sitka-spruce-forked"));
    }

    [Test]
    public void InspectionWithoutAMapPositionCanCompareHeightsButNotDistance()
    {
        var book = Open(500, 800);
        book.Tab(TabletPage.Tree);
        var panel = page.Q(className: "tablet-info");
        var trunk = new RackInspection("Rack 2 · Tree 76", "beech", "CropTree", true, 23, 16, null, null, null);
        var rival = new RackCrown("A-1", "beech", "", Vector2.one, 3, 25, 20);
        var ranks = new Dictionary<string, IReadOnlyList<RackRank>> { ["B-76"] = new[] { new RackRank("A-1", 1) } };
        book.TreeInfo("B-76", new[] { Map(0, rival) }, ranks, trunk);
        Assert.That(panel.Q<RackFieldTag>().Value.Height, Is.EqualTo(HeightIcon.Taller));
        Assert.That(panel.Q(className: "tree-row").Q<Label>(className: "tree-distance").text, Is.EqualTo("—"));

        var dead = new RackInspection("Rack 2 · Tree 77", "beech", "", false, 14, 8, null, null, null);
        book.TreeInfo("B-77", null, null, dead);
        Assert.That(panel.Query<Label>().ToList().Select(l => l.text), Does.Contain("Standing dead"));
        Assert.That(panel.Q(className: "tree-portrait"), Is.Null);
        Assert.That(panel.Q<RackFieldTag>(), Is.Null);
    }

    [TestCase("Felled")]
    [TestCase("Removed")]
    [TestCase("Retired")]
    public void GoneTreeOverridesAnOldInspectionAndRanks(string mark)
    {
        var book = Open(500, 800);
        book.Tab(TabletPage.Tree);
        var panel = page.Q(className: "tablet-info");
        var ranks = new Dictionary<string, IReadOnlyList<RackRank>> { ["A-1"] = new[] { new RackRank("A-2", 1) } };
        var old = new RackInspection("Rack 1 · Tree 1", "beech", "CropTree", true, 10, 5, null, null, null);
        book.TreeInfo("A-1", new[] { Map(0, Tree("A-1", "CropTree")) }, ranks, old);
        Assert.That(panel.Q<RackFieldTag>(), Is.Not.Null);
        book.TreeInfo("A-1", new[] { Map(0, Tree("A-1", mark)) }, ranks, old);
        string words = string.Join(" ", panel.Query<Label>().ToList().Select(l => l.text));
        Assert.That(words, Does.Contain("no longer available").And.Not.Contain("European beech").And.Not.Contain("10.0 cm"));
        Assert.That(panel.Q(className: "tree-portrait"), Is.Null);
        Assert.That(panel.Q<RackFieldTag>(), Is.Null);
    }

    // Compare the actual vector paths and colours with the upright map's lettered discs.
    [TestCase("Competitor", true)]
    [TestCase("Crop", false)]
    [TestCase("Habitat", false)]
    [TestCase("Crop", true)]
    [TestCase("Habitat", true)]
    public void MapKeyShowsRoleLettersAndAnUnnumberedRivalRing(string kind, bool key)
    {
        string Drawing(Action<Painter2D> draw)
        {
            using var painter = new Painter2D();
            var image = ScriptableObject.CreateInstance<VectorImage>();
            try
            {
                draw(painter);
                Assert.That(painter.SaveToVectorImage(image), Is.True);
                return UnityEditor.EditorJsonUtility.ToJson(image);
            }
            finally { Object.DestroyImmediate(image); }
        }
        var centre = new Vector2(17, 17);
        string expected = kind == "Competitor"
            ? Drawing(p => RackMapInk.Dashed(p, centre, 13, RackMapInk.CompetitorColour(1), 3.2f, 8, 5))
            : Drawing(p => RackMapInk.RoleBadge(p, centre, key ? 14 : 11, kind == "Crop"));
        string actual = key ? Drawing(p => RackMapInk.Key(p, new Rect(0, 0, 34, 34), kind))
            : Drawing(p => RackTablet.DrawBadge(p, centre, new Rect(0, 0, 34, 34), RackTablet.BadgeRadius(2), kind + "Tree"));
        Assert.That(actual, Is.EqualTo(expected), key ? "Key and Work Plan" : "Stand Map");
    }

    [TestCase(500, 800)]
    [TestCase(1080, 559)]
    public void TreeTabFitsFiveRankedIconsDistancesAndDiameters(int width, int height)
    {
        var book = Open(width, height);
        var trees = Enumerable.Range(0, 6).Select(i => new RackCrown("MA-A-000" + i, "beech",
            i == 0 ? "CropTree" : "", new Vector2(3 * i, 4 * i), 2, 20 + i, 15, "Straight bole", "ClassA")).ToArray();
        var ranks = new Dictionary<string, IReadOnlyList<RackRank>> {
            [trees[0].Id] = trees.Skip(1).Select((t, i) => new RackRank(t.Id, i + 1)).ToArray()
        };
        book.Press(Button("Tree Info"), new MapPointer(), null, new RackWaypoint());
        book.TreeInfo(trees[0].Id, new[] { Map(0, trees) }, ranks);
        LayOut(page);
        Assert.That(book.Page, Is.EqualTo(TabletPage.Tree));
        var lines = page.Query(className: "tree-row").ToList();
        Assert.That(lines.Count, Is.EqualTo(5));
        for (int i = 1; i <= 5; i++)
        {
            var row = lines[i - 1];
            Assert.That(row.Q<RackFieldTag>().Value.Rank, Is.EqualTo(i));
            Assert.That(row.Q<Label>(className: "tree-distance").text, Is.EqualTo((5 * i) + ".0 m"));
            Assert.That(row.Q<Label>(className: "tree-dbh").text, Is.EqualTo((20 + i) + ".0 cm"));
            Assert.That(row.worldBound.yMax, Is.LessThanOrEqualTo(page.worldBound.yMax));
            foreach (var label in row.Query<Label>().ToList())
                Assert.That(label.worldBound.xMax, Is.LessThanOrEqualTo(page.worldBound.xMax));
        }
        book.Press(Button("Map"), new MapPointer(), null, new RackWaypoint());
        Assert.That(book.Mapping, Is.True);
    }

    // Clear pin lives in the HUD strip, outside the tablet texture.
    [TestCase(false)]
    [TestCase(true)]
    public void ClearPinFitsTheHeldAndFullScreenToolbars(bool full)
    {
        Open(800, 500);
        var root = page.parent;
        root.style.width = 1600;
        root.style.height = 900;
        new RackWalkHud(root);
        var bar = root.Q(className: "tablet-bar");
        bar.style.display = DisplayStyle.Flex;
        bar.EnableInClassList("tablet-full", full);
        // After Enter the cursor hints replace the first-use help.
        bar.Q(className: "tablet-help").style.display = DisplayStyle.None;
        bar.Q(className: "tablet-dismiss").style.display = DisplayStyle.None;
        bar.Children().OfType<Label>().Last().style.display = DisplayStyle.None;
        LayOut(root);
        var clear = bar.Q(className: "clear-pin");
        CheckLabels(clear, "Del", "Clear pin");
        Assert.That(clear.worldBound.xMax, Is.LessThanOrEqualTo(root.worldBound.xMax));
        foreach (var other in bar.Children().Where(child => child != clear))
            Assert.That(clear.worldBound.Overlaps(other.worldBound), Is.False);
    }

    [TestCase(800, 500)]
    [TestCase(500, 800)]
    [TestCase(1080, 559)]
    public void FullHeightMapOnlyOpensADrawerOnPickAndClosingKeepsTheExplicitPin(int width, int height)
    {
        var book = Open(width, height);
        var pointer = new MapPointer();
        var pin = new RackWaypoint();
        var tree = Tree("PL-99999", "ApprovedFell");
        var map = Map(11, tree);
        var drawer = page.Q(className: "tree-drawer");
        pointer.Point(tree.Id, Vector2.zero);
        book.Drawer(null, pin, 1);
        LayOut(page);
        Assert.That(book.Planning, Is.False);
        Assert.That(drawer.resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
        float strips = width < height ? 69 + 48 + 66 : 0;
        Assert.That(book.Plot.layout.height, Is.EqualTo(height - strips).Within(1));
        if (width < height) Assert.That(book.Plot.layout.width, Is.EqualTo(width).Within(1));
        Assert.That(page.Q(className: "tablet-card"), Is.Null);

        pointer.Click(tree.Id, Vector2.zero);
        book.Drawer((map, tree), pin, .05f);
        LayOut(page);
        Assert.That(drawer.layout.height, Is.InRange(1, 74));
        book.Drawer((map, tree), pin, 1);
        LayOut(page);
        Assert.That(pin.Id, Is.Null);
        Assert.That(drawer.worldBound.yMin, Is.EqualTo(book.Plot.worldBound.yMax).Within(1));
        void CheckDrawer(string waypoint) => CheckLabels(drawer, "R12-P99999  ·  European beech",
            "125.6 cm DBH   ·   Approved to fell", waypoint, "×");
        CheckDrawer("Set Waypoint");
        var south = RackTabletView.Fit(map.Bounds).Project(tree.Point, book.Plot.worldBound, map.Bounds);
        Assert.That(book.Plot.worldBound.Contains(south), Is.True);
        book.Press(Button("Set Waypoint"), pointer, (map, tree), pin);
        Assert.That(pin.Id, Is.EqualTo(tree.Id));
        book.Drawer((map, tree), pin, 1);
        LayOut(page);
        CheckDrawer("Waypoint set");
        book.Press(Button("×"), pointer, (map, tree), pin);
        Assert.That(pointer.Picked, Is.Null);
        Assert.That(pin.Id, Is.EqualTo(tree.Id));
    }

    [TestCase(800, 500)]
    [TestCase(500, 800)]
    [TestCase(1080, 559)]
    public void WorkPlanHasEmptyAndGroupedPagesWithAMatchingHostProjection(int width, int height)
    {
        var book = Open(width, height);
        var pin = new RackWaypoint();
        var pointer = new MapPointer();
        int reads = 0;
        book.ReadPlan += () => reads++;
        book.Press(Button("Work Plan"), pointer, null, pin);
        Assert.That(reads, Is.EqualTo(1));
        Assert.That(book.Planning, Is.True);
        book.Plan(new[] { Map(0) }, 1, RackProjection.Pending);
        LayOut(page);
        Assert.That(page.Q(className: "ledger").resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
        Assert.That(page.Q(className: "tablet-plan").worldBound.center.x, Is.EqualTo(page.worldBound.center.x).Within(1));
        string[] Words() => page.Q(className: "tablet-plan").Query<Label>().ToList().Select(l => l.text).ToArray();
        Assert.That(Words(), Does.Contain("Proposed Marks").And.Contain("Basal Area Impact")
            .And.Contain("No marks yet.").And.Contain("Reading the Stand Map…"));
        var maps = new[] {
            Map(1, Tree("B-1", "PendingFell"), Tree("B-2", "CropTree"), Tree("B-3", "HabitatTree"), Tree("B-4", "HabitatTree")),
            Map(0, Tree("A-1", "PendingFell"), Tree("A-2", "CropTree"))
        };
        var fence = (JObject)RackSessionTests.Snapshot()["fence"];
        var result = (JObject)fence.DeepClone();
        result["fellCount"] = 2;
        result["before"] = new JObject { ["basalAreaM2PerHa"] = 51.8 };
        result["after"] = new JObject { ["basalAreaM2PerHa"] = 49.1 };
        var answer = RackProjection.Read(result, fence);
        book.Plan(maps, 2, answer);
        LayOut(page);
        Assert.That(Words(), Does.Contain("2 Crop").And.Contain("2 Habitat").And.Contain("2 Fell")
            .And.Contain("51.8  →  49.1 m²/ha").And.Contain("Whole woodland"));
        Assert.That(page.Query<Label>(className: "plan-rack").ToList().Select(l => l.text), Is.EqualTo(new[] { "RACK 1", "RACK 2" }));
        Assert.That(page.Query(className: "plan-badge").ToList(), Has.Count.EqualTo(5));
        Assert.That(page.Query(className: "plan-row").ToList().Last().worldBound.yMax,
            Is.LessThanOrEqualTo(page.Q(className: "plan-pages").worldBound.yMin));
        book.Press(Button("Next"), pointer, null, pin);
        book.Plan(maps, 2, answer);
        Assert.That(Words(), Does.Contain("R2-4").And.Not.Contain("R1-1"));
        book.Lower();
        Assert.That(book.Planning, Is.False);
    }

    static IEnumerable<RackGuide> WalkCards()
    {
        yield return RackCoach.Introduction("R1-99");
        foreach (var step in new[] { RackStep.FirstInspect, RackStep.FirstCrop, RackStep.FirstRival, RackStep.Crop,
            RackStep.HabitatInspect, RackStep.HabitatMark, RackStep.Habitat, RackStep.OwnCrop, RackStep.Review })
        {
            var report = new RackFirstReport { Step = step, Starter = RackFirstWalk.StarterCropTree,
                HabitatTree = RackFirstWalk.StarterHabitatTree, Crop = RackFirstWalk.StarterCropTree, CoarseBranches = true };
            RackGuide Card() => RackCoach.FirstGuide(report, id => RackStand.Name(1, id), null);
            yield return Card();
            if (step == RackStep.FirstRival)
            {
                report.Awaiting = true;
                yield return Card();
                report.Awaiting = false;
                report.NoRival = true;
                yield return Card();
            }
            if (step is RackStep.FirstInspect or RackStep.HabitatInspect)
            {
                report.Starter = report.HabitatTree = report.Spotlight = "MA-A-0119";
                yield return Card();
                report.WrongMark = "PendingFell";
                yield return Card();
            }
        }

        var map = new RackMapSummary(0, new Rect(0, 0, 20, 40),
            new[] { new RackCrown("MA-A-0057", "sitka-spruce", "CropTree", new Vector2(9, 18), 2) });
        var floor = new RackRegeneration();
        floor.Cells.Add(new RackRegeneration.Cell { Centre = new Vector2(6, 8), Light = .7f });
        floor.Cells.Add(new RackRegeneration.Cell { Centre = new Vector2(6, 12), Light = .2f });
        var gap = new RackFieldVisit(RackVisit.Gap, 8, map, new JObject(), floor);
        yield return gap.Guide(Vector2.zero, 0, false, Vector2.up, false, false, default);
        yield return gap.Guide(new Vector2(6, 8), -.7f, false, Vector2.up, false, false, default);
        foreach (var visit in new[] { RackVisit.SecondHalf, RackVisit.AfterThinning, RackVisit.FollowUp })
        {
            var snapshot = JObject.Parse("{stumps:[{rackIndex:0,inBuffer:false,xM:9,zM:16}]}");
            var field = new RackFieldVisit(visit, 4, map, snapshot, null);
            var half = new RackHalfReport { HabitatAvailable = true, HabitatSuggested = true };
            RackGuide Card() => field.Guide(Vector2.zero, 0, false, Vector2.up, false, true,
                new Rect(0, 0, 20, 20), half: half);
            yield return Card();
            if (visit != RackVisit.SecondHalf)
            {
                yield return field.Guide(new Vector2(9, 16), .8f, false, Vector2.up, true, false, default);
                continue;
            }
            half = new RackHalfReport { HabitatAvailable = true };
            for (int i = 0; i < 16; i++) half.Remaining.Add(i.ToString());
            yield return Card();
            half = new RackHalfReport { New = 1, HabitatAvailable = true };
            half.Unpaired.Add("MA-A-0057");
            yield return Card();
            half = new RackHalfReport { New = 2, HabitatAvailable = true };
            half.Remaining.Add("MA-A-0060");
            yield return Card();
            half = new RackHalfReport { New = 3, HabitatAvailable = true };
            yield return Card();
            half = new RackHalfReport { New = 3, HalfHabitat = true };
            yield return Card();
        }
    }

    [TestCase(720)]
    [TestCase(1080)]
    public void IntroductionKeepsTheCentreClearInEveryHudMode(int height)
    {
        Open(1600, 900);
        settings.scale = height / 900f;
        page.Clear();
        page.RemoveFromClassList("tablet");
        page.EnableInClassList("compact", height == 720);
        var hud = new RackWalkHud(page);
        var display = new RackDisplay();
        var sight = page.Q(className: "sight-tree");
        var card = page.Q("walk-guide");
        for (int i = 0; i < 3; i++, display.CycleHud())
        {
            var mode = display.Hud;
            display.FollowStep(RackStep.LookAround);
            var intro = RackGuidePanelTests.State(RackStep.LookAround, display, aimedTree: "Rack 1 · Tree 68",
                spray: "CropTree", notice: "Suggestions are unavailable for Rack 1.");
            hud.Render(intro);
            LayOut(page);
            Assert.That(Visible(sight), Is.False, mode.ToString());
            Assert.That(Visible(page.Q(className: "field-reticle")), Is.False);
            Assert.That(typeof(RackWalkHud).GetField("canister", BindingFlags.Instance | BindingFlags.NonPublic)
                .GetValue(hud), Is.Null, "the selected can and hand must not be drawn over the introduction");
            Assert.That(display.Hud, Is.EqualTo(mode));
            Assert.That(intro.Spray, Is.EqualTo("CropTree"));
            foreach (string style in new[] { "field-notice", "field-bottom", "sight-tool", "sight-keys", "walk-compass", "field-top" })
            {
                var item = page.Q(className: style);
                if (Visible(item)) Assert.That(card.worldBound.Overlaps(item.worldBound), Is.False, style);
            }

            display.FollowStep(RackStep.FirstInspect, true);
            hud.Render(RackGuidePanelTests.State(RackStep.FirstInspect, display, aimedTree: "Rack 1 · Tree 68"));
            LayOut(page);
            Assert.That(Visible(sight), Is.EqualTo(mode != FootHud.FieldFrame));
            Assert.That(Visible(page.Q(className: "field-reticle")), Is.True);
        }
    }

    [TestCase(720)]
    [TestCase(1080)]
    public void EveryWalkCardLeavesRoomForObjectives(int height)
    {
        Open(1600, 900);
        settings.scale = height / 900f;
        page.Clear();
        page.RemoveFromClassList("tablet");
        page.EnableInClassList("compact", height == 720);
        var hud = new RackWalkHud(page);
        var errors = new List<string>();
        foreach (var guide in WalkCards())
        foreach (bool expanded in new[] { true, false })
        foreach (bool why in new[] { false, true })
        {
            var display = new RackDisplay();
            bool tasks = guide.Checks is { Length: > 0 };
            display.FollowStep(guide.Step, tasks);
            if (tasks && !expanded) display.ToggleObjectives();
            display.WhyOpen = why;
            hud.Render(RackGuidePanelTests.State(guide.Step, display, guide: guide,
                cue: new RackCue("R1-119", "119", Vector2.up, Vector2.zero, Vector2.up)));
            var card = page.Q("walk-guide");
            var list = page.Q<RackObjectiveList>();
            // The test runner's Screen.height need not match this panel's simulated player.
            list.style.fontSize = (height == 720 ? 15 : 18) / settings.scale;
            LayOut(page);
            var top = page.Q(className: "field-top").worldBound;
            var compass = page.Q(className: "walk-compass").worldBound;
            var floor = page.Q(className: "field-bottom").worldBound.yMin;
            var label = $"{height} {guide.Step} {guide.Title} O={expanded} M={why}";
            if (guide.Step == RackStep.LookAround)
            {
                if (Vector2.Distance(card.worldBound.center, page.worldBound.center) > 1.5f ||
                    page.Q(className: "field-reticle").resolvedStyle.display != DisplayStyle.None)
                    errors.Add(label + " introduction");
            }
            else if (Mathf.Abs(card.worldBound.xMax - (page.worldBound.xMax - 18)) > 1.5f ||
                page.Q(className: "field-reticle").resolvedStyle.display != DisplayStyle.Flex)
                errors.Add(label + " right corner");
            bool visible = expanded && tasks;
            float last = visible ? list.worldBound.yMax : card.worldBound.yMax;
            Debug.Log($"WalkFit {label} card={card.worldBound.height:F1} bottom={last:F1} floor={floor:F1} {guide.How}");
            if (last > floor - 8 || card.worldBound.Overlaps(top) || compass.Overlaps(top) ||
                compass.Overlaps(card.worldBound) || card.Q(className: "guide-hint").worldBound.yMax > card.worldBound.yMax)
                errors.Add(label + " card");
            if (tasks && (guide.Step is RackStep.FollowUp or RackStep.Gap or RackStep.Shade) &&
                card.Q(className: "objective-key").worldBound.xMax > card.worldBound.xMax - 4)
                errors.Add(label + " objective key");
            if ((list.resolvedStyle.display == DisplayStyle.Flex) != visible) errors.Add(label + " O");
            if (visible && (list.worldBound.yMin < card.worldBound.yMax + 6 ||
                list.worldBound.Overlaps(compass) || list.worldBound.Overlaps(top) ||
                list.worldBound.xMax > page.worldBound.xMax ||
                list.Query<Label>().ToList().Any(l => l.worldBound.xMax > page.worldBound.xMax || l.worldBound.yMax > floor - 8)))
                errors.Add(label + " checklist");
            if (visible && !why && guide.Step == RackStep.HabitatInspect)
            {
                // Force the guard to engage even if this platform wraps fewer lines.
                var art = card.Q(className: "guide-art");
                art.style.height = 340;
                LayOut(page);
                if (list.worldBound.yMax > floor - 8 || art.worldBound.height < 50 ||
                    card.Q(className: "guide-hint").worldBound.yMax > card.worldBound.yMax ||
                    card.worldBound.Overlaps(list.worldBound)) errors.Add(label + " with oversized diagram");
                art.style.height = StyleKeyword.Null;
            }
        }
        Assert.That(errors, Is.Empty);
        float clearance = page.worldBound.yMax - page.Q(className: "guide-corner").worldBound.yMax;
        Assert.That(clearance, Is.GreaterThanOrEqualTo(height == 720 ? 113 : 95),
            "reserve the bottom controls and clearance even as text wraps");
    }

    [TestCase(720)]
    [TestCase(1080)]
    public void CompassTracksTheWalkBeforeDuringAndAfterAPin(int height)
    {
        Open(1600, 900);
        settings.scale = height / 900f;
        page.Clear();
        page.RemoveFromClassList("tablet");
        page.EnableInClassList("compact", height == 720);
        var display = new RackDisplay();
        var hud = new RackWalkHud(page);
        var bar = page.Q(className: "walk-compass");
        var scale = bar.Q(className: "compass-scale");
        var points = scale.Query<Label>().ToList();
        foreach (bool pinned in new[] { false, true, false })
        {
            float At(float yaw, string point)
            {
                var heading = new Vector2(Mathf.Sin(yaw * Mathf.Deg2Rad), Mathf.Cos(yaw * Mathf.Deg2Rad));
                var cue = pinned ? new RackCue("R1-57", "57", Vector2.up * 9, Vector2.zero, heading) : default;
                hud.Render(RackGuidePanelTests.State(RackStep.FirstInspect, display, cue: cue, heading: heading));
                LayOut(page);
                Assert.That(bar.resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
                Assert.That(bar.Q<Label>(className: "compass-name").text, Is.EqualTo(pinned ? "R1-57" : ""));
                Assert.That(bar.Q<Label>(className: "compass-metres").text, Is.EqualTo(pinned ? "9 m" : ""));
                foreach (var other in new[] { page.Q(className: "field-top"), page.Q("walk-guide"), page.Q<RackObjectiveList>() })
                    Assert.That(other.worldBound.Overlaps(bar.worldBound), Is.False);
                var tick = points.Single(t => t.text == point);
                Assert.That(tick.resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
                return tick.worldBound.center.x - scale.worldBound.center.x;
            }
            foreach (var (angle, name) in new[] { (0, "N"), (90, "E"), (180, "S"), (270, "W") })
                Assert.That(At(angle, name), Is.EqualTo(0).Within(1));
            Assert.That(At(359, "N"), Is.InRange(1f, 4f));
            Assert.That(At(1, "N"), Is.InRange(-4f, -1f));
        }
    }

    [TestCase(1280, 720, false)]
    [TestCase(1920, 1080, false)]
    [TestCase(1280, 720, true)]
    [TestCase(1920, 1080, true)]
    public void MapFooterFitsEveryBearingAndControl(int width, int height, bool full)
    {
        var book = Open(full ? 1080 : 500, full ? Mathf.RoundToInt(1080 * RackTabletBody.MapHeight * height / width) : 800);
        float pixels = full ? width : height * .74f * RackTabletBody.Glass.x / RackTabletBody.Case.x;
        settings.scale = Mathf.Clamp(Mathf.RoundToInt(pixels / 40) * 80, 640, 2560) / (full ? 1080f : 800f);
        var display = new RackDisplay();
        display.Toggle();
        if (full) display.ToggleSize();
        var area = page.Q(className: full ? "ledger" : "map-footer");
        var bearing = area.Q<Label>(className: full ? "book-muted" : "book-bold");
        var hint = page.Q<Label>(className: "zoom-hint");
        LayOut(page);

        // Choose the widest three-digit reading in each direction using the actual font.
        Vector2 Heading(int degrees) => new(Mathf.Sin(degrees * Mathf.Deg2Rad), Mathf.Cos(degrees * Mathf.Deg2Rad));
        string Reading(Vector2 heading) => full ? RackTabletView.Bearing(heading).Replace(" · ", "\n") :
            RackTabletView.Bearing(heading).Replace("North up · ", "");
        float Width(Vector2 heading) => bearing.MeasureTextSize(Reading(heading), 0, VisualElement.MeasureMode.Undefined,
            0, VisualElement.MeasureMode.Undefined).x;
        var headings = Enumerable.Range(0, 360).GroupBy(angle => (angle + 22) / 45 % 8)
            .Select(group => group.Select(Heading).OrderByDescending(Width).First()).ToArray();

        int saved = PlayerPrefs.GetInt(RackDisplay.HelpKey, -1);
        try
        {
            foreach (bool help in new[] { true, false })
            {
                PlayerPrefs.DeleteKey(RackDisplay.HelpKey);
                display.ShowTabletHelpOnce();
                if (!help) display.DismissTabletHelp();
                foreach (int rack in new[] { 0, 1 })
                foreach (bool half in new[] { false, true })
                foreach (var scope in new[] { TabletScope.Plantation, TabletScope.Rack })
                foreach (bool pinned in new[] { false, true })
                foreach (var heading in headings)
                {
                    var tree = Tree("A-122", "");
                    var map = Map(rack, tree);
                    var pointer = new MapPointer();
                    display.Waypoint.Clear();
                    if (pinned)
                    {
                        pointer.Click(tree.Id, tree.Point);
                        display.Waypoint.Set(rack, tree);
                    }
                    else pointer.Point(tree.Id, tree.Point);
                    var guide = new RackGuide(RackStep.Tablet, "", "", null, null, false,
                        half ? new Rect(0, 0, 20, 20) : default);
                    var state = new RackHudState(rack, 2, 2, true, true, false, false, false, false,
                        null, null, null, null, null, null, null, null, null, RackPage.Hidden, default, default,
                        Vector2.zero, heading, display, new[] { map }, RackStep.Tablet, true, null, null, null, 0, default, guide);
                    string extent = scope == TabletScope.Rack ? $"Rack {rack + 1}" : "All racks";
                    book.Index(state, scope, 1.1f, extent, false, false);
                    book.Drawer(pointer.Picked == null ? null : (map, tree), display.Waypoint, 1);
                    LayOut(page);
                    Assert.That(bearing.text, Is.EqualTo(Reading(heading)));
                    Assert.That(book.Scope.text, Is.EqualTo(scope == TabletScope.Rack ? "Wider view" :
                        full ? "This rack" : $"Rack {rack + 1}"));
                    Assert.That(hint.text, Is.EqualTo("Scroll to zoom"));
                    Assert.That(hint.worldBound.width, Is.GreaterThan(80));
                    var labels = area.Query<Label>().ToList().Where(l => l.worldBound.height > 0).ToList();
                    CollectionAssert.IsSubsetOf(new[] { bearing, hint, book.Scope, book.ZoomIn, book.ZoomOut }, labels);
                    CheckTextBounds(area, labels);
                }
            }
        }
        finally
        {
            if (saved == -1) PlayerPrefs.DeleteKey(RackDisplay.HelpKey);
            else PlayerPrefs.SetInt(RackDisplay.HelpKey, saved);
        }
    }

    [TestCase(500, 800)]
    [TestCase(1080, 559)]
    public void DefaultScopeFitsEveryRackBeforeTheFirstZoom(int width, int height)
    {
        var book = Open(width, height);
        var racks = Enumerable.Range(0, 4).Select(i =>
            new RackMapSummary(i, new Rect(i * 20, 0, 20, 40), Array.Empty<RackCrown>())).ToArray();
        var visible = RackTablet.Framed(racks, 2, RackTablet.OpeningScope, true);
        CollectionAssert.AreEqual(racks, visible);
        var stand = new Rect(0, 0, 80, 40);
        var view = RackTablet.ViewForBounds(default, default, stand);
        Assert.That(view.Zoom, Is.EqualTo(1));
        var plot = book.Plot.contentRect;
        foreach (var rack in visible)
            foreach (var corner in new[] { rack.Bounds.min, rack.Bounds.max })
                Assert.That(plot.Contains(view.Project(corner, plot, stand)), Is.True);
    }

    [TestCase(720)]
    [TestCase(1080)]
    public void TabletOpensWithTheWholeRackAndZoomHint(int height)
    {
        var book = Open(500, 800);
        settings.scale = height / 900f;
        book.Index(RackGuidePanelTests.State(RackStep.HalfCrop, new RackDisplay()), TabletScope.Plantation, 1, "Racks 1 and 2", false, false);
        LayOut(page);
        var area = book.Plot.contentRect;
        var stand = new Rect(0, 0, 40, 40);
        var rack = new Rect(0, 0, 20, 40);
        var view = RackTablet.ViewForBounds(default, default, stand);
        Assert.That(view.Zoom, Is.EqualTo(1));
        Assert.That(view.Centre, Is.EqualTo(stand.center));
        Assert.That(area.Contains(view.Project(stand.max, area, stand)), Is.True);
        float radius = RackTablet.ArrowRadius(view.Scale(area, stand));
        Assert.That(radius, Is.GreaterThanOrEqualTo(17));
        foreach (var edge in new[] { stand.min, stand.max })
        {
            var marker = RackTablet.OnPage(view.Project(edge, area, stand), area, radius + 1);
            Assert.That(area.Contains(marker - Vector2.one * radius), Is.True);
            Assert.That(area.Contains(marker + Vector2.one * radius), Is.True);
        }
        Vector2 At(Vector2 p) => view.Project(p, area, stand);
        Assert.That(At(rack.min).x, Is.GreaterThan(area.xMin + 5));
        Assert.That(At(rack.max).y, Is.GreaterThan(area.yMin + 5));
        Assert.That(At(rack.min).y, Is.LessThan(area.yMax - 5));
        Assert.That(At(rack.max).x, Is.LessThan(area.xMax - 5));
        var zoom = view.ZoomAt(RackTabletView.WheelStep, rack.center, stand);
        Assert.That(zoom.Zoom, Is.GreaterThan(view.Zoom));
        Assert.That(RackTablet.ViewForBounds(stand, zoom, stand), Is.EqualTo(zoom));
        Assert.That(RackTablet.ViewForBounds(stand, zoom, rack), Is.EqualTo(RackTabletView.Fit(rack)));
        Assert.That(zoom.ZoomAt(1 / RackTabletView.WheelStep, rack.center, stand).Zoom, Is.EqualTo(view.Zoom).Within(.001));
        Assert.That(zoom.ZoomAt(100, rack.center, stand).Zoom, Is.EqualTo(8));
        Assert.That(zoom.ZoomAt(.001f, rack.center, stand).Zoom, Is.EqualTo(1));
        var hint = page.Query<Label>().ToList().SingleOrDefault(t => t.text == "Scroll to zoom");
        Assert.That(hint, Is.Not.Null);
        Assert.That(hint.worldBound.width, Is.GreaterThan(80));
        Assert.That(page.worldBound.Contains(hint.worldBound.center), Is.True);
    }
}
