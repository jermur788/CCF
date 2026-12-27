using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.UIElements;
using Object = UnityEngine.Object;

// The tablet's details side, laid out for real: a panel with the game's theme, stylesheets and fonts, a page of
// the tablet's size and parts, and the longest real content. In both holds everything shown must fit, with no
// label cut, wrapped out of sight or squeezed, no two parts on top of each other, and nothing past the card.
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

    // The longest words the walks can show: the longest species and a three-digit tree, Class C with the longest
    // crown class and defect note, and the longest competitor note.
    const string Species = "beech";
    const string LongNote = "Competitor 5 of Tree 145";
    static RackCrown Tree(string mark, bool assessed = true) => assessed
        ? new RackCrown("MA-B-0145", Species, mark, Vector2.zero, 3.4f, 45.6f, 28.4f, "Coarse branching", "ClassC", "CoDominant")
        : new RackCrown("MA-B-0145", Species, mark, Vector2.zero, 3.4f, 45.6f, 28.4f);

    // Five rows using every stem icon a list of five can hold, and all three heights, so the key is at its longest.
    static readonly RackRank[] Five = Enumerable.Range(1, 5).Select(rank => new RackRank("MA-B-01" + (40 + rank), rank)).ToArray();
    static readonly StemIcon[] Stems = { StemIcon.Coarse, StemIcon.Forked, StemIcon.Defect, StemIcon.Unrecorded, StemIcon.Cavity };
    static readonly HeightIcon[] Heights = { HeightIcon.Taller, HeightIcon.Level, HeightIcon.Shorter, HeightIcon.Taller, HeightIcon.Shorter };
    static (FieldTag, string, string, string) Row(RackRank row) =>
        (new FieldTag(row.Rank, Stems[row.Rank - 1], Heights[row.Rank - 1]), "Rack 2 · Tree 1" + (40 + row.Rank), "45.6 cm", "10.4 m");

    public enum Content
    {
        CropTreeInSight, MarkedToFellPickedWithNote, ApprovedToFellPickedWithNote, HabitatTreeOnTheMapWithNote,
        UnmarkedNotAssessedWithNote, ShownTreeOutlinedInTheList, StandingDeadInSightWithList, StandMapPrompt,
        WaitingForTheList, NoRankedCompetitors, NoList,
    }

    static void Fill(TabletCard card, Content content)
    {
        string title = "Competitors of Tree 145";
        IReadOnlyList<RackRank> rows = Five;
        string shown = null;
        switch (content)
        {
            case Content.CropTreeInSight:
                card.Tree(2, Tree("CropTree"), "In sight", null, false);
                title = "Competitors";
                break;
            case Content.MarkedToFellPickedWithNote:
                card.Tree(2, Tree("PendingFell"), "Map pick", LongNote, true);
                break;
            case Content.ApprovedToFellPickedWithNote:
                card.Tree(2, Tree("ApprovedFell"), "Map pick", LongNote, true);
                break;
            case Content.HabitatTreeOnTheMapWithNote:
                card.Tree(2, Tree("HabitatTree"), "On the map", LongNote, true);
                break;
            case Content.UnmarkedNotAssessedWithNote:
                card.Tree(2, Tree(null, assessed: false), "Map pick", LongNote, true);
                break;
            case Content.ShownTreeOutlinedInTheList:
                card.Tree(2, Tree("PendingFell"), "Map pick", null, true);
                shown = Five[2].Id;
                break;
            case Content.StandingDeadInSightWithList:
                card.Words("In sight", "European beech", "Rack 2 · Tree 145",
                    "Standing dead\nNo mark\nDBH 45.6 cm · Height 28.4 m · Stand-in model", false);
                break;
            case Content.StandMapPrompt:
                card.Words("", null, "Stand map", "Point at a tree on the map.", false);
                break;
            case Content.WaitingForTheList:
                card.Tree(2, Tree("CropTree"), "Map pick", null, true);
                (title, rows) = ("Competitors", null);
                break;
            case Content.NoRankedCompetitors:
                card.Tree(2, Tree("CropTree"), "Map pick", null, true);
                (title, rows) = ("Competitors", Array.Empty<RackRank>());
                break;
            case Content.NoList:
                card.Tree(2, Tree("HabitatTree"), "On the map", LongNote, true);
                (title, rows) = (null, null);
                break;
        }
        card.List(title, rows, shown, Row);
    }

    // The tablet page as RackTablet builds it: header, the map column (fixed size) beside or above the card, footer.
    TabletCard Page(bool upright)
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
        var page = Box(root, "tablet");
        if (upright) page.AddToClassList("portrait");
        page.style.position = Position.Absolute;
        page.style.left = page.style.top = 0;
        page.style.width = upright ? 500 : 800;
        page.style.height = upright ? 800 : 500;
        var head = Box(page, "tablet-head");
        Text(head, "Field Tablet", "tablet-title");
        Text(head, "Inspect", "tablet-tab");
        var content = Box(page, "tablet-content");
        var map = Box(content, "tablet-map");
        Box(map, "tablet-plot");
        var key = Box(map, "tablet-key");
        foreach (var word in new[] { "Crop", "Habitat", "Fell", "Competitors" })
        {
            var entry = Box(key, "tablet-key-entry");
            Box(entry, "tablet-key-icon");
            Text(entry, word, "tablet-key-text");
        }
        var card = new TabletCard(Box(content, "tablet-card"));
        var footer = Box(page, "tablet-footer");
        Text(footer, "Draft", "tablet-muted");
        return card;
    }

    static VisualElement Box(VisualElement parent, string style)
    {
        var box = new VisualElement();
        box.AddToClassList(style);
        parent.Add(box);
        return box;
    }

    static void Text(VisualElement parent, string words, string style)
    {
        var label = new Label(words);
        label.AddToClassList(style);
        parent.Add(label);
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

    static readonly Content[] Every = (Content[])Enum.GetValues(typeof(Content));

    [Test]
    public void TheDetailsSideFitsTheLongestContentSideways([ValueSource(nameof(Every))] Content content) => Fits(false, content);

    [Test]
    public void TheDetailsSideFitsTheLongestContentUpright([ValueSource(nameof(Every))] Content content) => Fits(true, content);

    void Fits(bool upright, Content content)
    {
        var card = Page(upright);
        Fill(card, content);
        LayOut(card.Root);
        var size = card.Root.layout.size;
        var faults = TabletCard.FitFaults(card.Root);
        float bottom = card.Root.Children().Where(e => e.resolvedStyle.display != DisplayStyle.None)
            .Select(e => e.layout.yMax + e.resolvedStyle.marginBottom).DefaultIfEmpty(0).Max();
        Debug.Log(FormattableString.Invariant(
            $"CCF_FIT_TEST {(upright ? "upright" : "sideways")} {content} card={size.x:0}x{size.y:0} bottom={bottom:0.0} spare={size.y - bottom:0.0} formLines={card.FormLines} keyLines={card.KeyLines} faults={faults.Count}"));
        Assert.That(faults, Is.Empty, $"{content} {(upright ? "upright" : "sideways")}: " + string.Join("; ", faults));
        Assert.That(size.x, Is.EqualTo(upright ? 500 : 378).Within(1), "the card's width on the page");
        Assert.That(size.y, Is.EqualTo(upright ? 411 : 421).Within(1), "the card's height on the page");
        // Whatever the card shows, each part must be there to be seen: a fault check over nothing proves nothing.
        var labels = card.Root.Query<Label>().ToList().Where(l => l.text != "" && l.resolvedStyle.display != DisplayStyle.None && l.layout.height > 0).ToList();
        Assert.That(labels, Has.Count.GreaterThan(2));
        if (content is Content.MarkedToFellPickedWithNote or Content.ApprovedToFellPickedWithNote)
        {
            Assert.That(card.Root.Query<RackFieldTag>().ToList().Count(t => t.resolvedStyle.display != DisplayStyle.None && t.parent.resolvedStyle.display != DisplayStyle.None), Is.EqualTo(5));
            Assert.That(card.Root.Query(className: "symbol-icon").ToList(), Has.Count.EqualTo(8), "five stem icons and three heights in the key");
            Assert.That(labels.Select(l => l.text), Does.Contain("· " + LongNote), "the competitor note is kept");
            // The case is the longest one: the stem form and the symbol key each take two lines.
            Assert.That(card.FormLines, Is.EqualTo(2), "stem form lines");
            Assert.That(card.KeyLines, Is.EqualTo(2), "symbol key lines");
        }
        if (content == Content.ShownTreeOutlinedInTheList)
            Assert.That(card.Root.Query(className: "tablet-row-shown").ToList(), Has.Count.EqualTo(1), "the list says whose competitor it is");
    }
}
