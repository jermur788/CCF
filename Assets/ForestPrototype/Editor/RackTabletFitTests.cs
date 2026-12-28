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
        Assert.That(book.Plot.layout.height, Is.EqualTo(height).Within(1));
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
