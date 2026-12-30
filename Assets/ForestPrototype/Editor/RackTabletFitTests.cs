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
        Assert.That(top.width, Is.LessThan(page.worldBound.width / 2));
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
}
