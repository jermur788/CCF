using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.UIElements;

// Click a Crop Tree to see its ranked competitors: the click rule, every state of the list, and the
// card and rank numbers on screen.
public sealed class RackCompetitorTests
{
    static CompetitorTree Tree(string id, string mark = "", bool living = true, bool buffer = false, bool markable = true) =>
        new("Rack 1 · Tree " + id, "Sitka spruce  ·  DBH 21.0 cm · Height 17.0 m", mark, living, buffer, markable);

    static readonly Dictionary<string, CompetitorTree> Stand = new() {
        ["1"] = Tree("1"), ["2"] = Tree("2", "PendingFell"), ["3"] = Tree("3", living: false), ["4"] = Tree("4", "HabitatTree"),
        ["5"] = Tree("5", buffer: true), ["6"] = Tree("6", "CropTree"), ["7"] = Tree("7", "ApprovedFell"), ["8"] = Tree("8", markable: false)
    };

    static CompetitorCard Card(IReadOnlyList<RackRank> ranked, bool canMark = true, CompetitorTree? crop = null) =>
        RackCompetitors.Build("C", crop ?? Tree("C", "CropTree"), ranked, id => Stand.TryGetValue(id, out var t) ? t : null, canMark);

    static RackRank[] Ranks(params (string, int)[] ranks) => ranks.Select(r => new RackRank(r.Item1, r.Item2)).ToArray();

    [Test]
    public void AClickOnACropTreeInspectsAndNeverSprays()
    {
        Assert.That(RackCompetitors.Inspects("CropTree", "CropTree", buffer: false), Is.True);
        // Every other tree keeps its spray, whatever can is in hand.
        foreach (var mark in new[] { "", "HabitatTree", "PendingFell", "ApprovedFell" })
            Assert.That(RackCompetitors.Inspects(mark, mark, false), Is.False, mark);
        Assert.That(RackCompetitors.Inspects("", "CropTree", false), Is.False, "not until the Woodland Map has confirmed it");
        Assert.That(RackCompetitors.Inspects("HabitatTree", "CropTree", false), Is.False, "nor while it changes from another mark");
        Assert.That(RackCompetitors.Inspects("CropTree", "", false), Is.False, "nor while its mark is being cleared");
        Assert.That(RackCompetitors.Inspects("CropTree", "CropTree", buffer: true), Is.False, "the bridge ranks this rack only");
        // The same gate as spraying: no click counts on the first captured frame, in a menu or with the tablet up.
        Assert.That(RackGestures.CanSpray(true, true, false, false), Is.False);
        Assert.That(RackGestures.CanSpray(true, true, true, false, tabletRaised: true), Is.False);
        Assert.That(RackCompetitors.Reach, Is.GreaterThan(4), "a Crop Tree can be read from further off than it can be sprayed");
        // Right-click still clears a Crop Tree, as before.
        Assert.That(RackGestures.Intent("CropTree", "PendingFell", false, true), Is.EqualTo(""));
        Assert.That(RackKeys.Escape(true), Is.EqualTo(RackEscape.CloseInspection), "Esc closes the list before it pauses");
    }

    [Test]
    public void TheListIsTheBridgesInItsOwnOrderAndNumbers()
    {
        var card = Card(Ranks(("1", 1), ("2", 2), ("6", 4), ("4", 5)));
        Assert.That(card.State, Is.EqualTo(CompetitorList.Ranked));
        Assert.That(card.Title, Does.Contain("Rack 1 · Tree C"));
        Assert.That(card.Rows.Select(r => (r.Id, r.Rank)), Is.EqualTo(new[] { ("1", 1), ("2", 2), ("6", 4), ("4", 5) }));
        Assert.That(card.Rows.Select(r => r.Status), Is.EqualTo(new[] { "Not marked", "Marked to fell", "Crop Tree, kept", "Habitat Tree, kept" }));
        Assert.That(card.Rows.Select(r => r.Open), Is.EqualTo(new[] { true, false, false, false }), "only an unmarked tree is still a choice");
        Assert.That(card.Lead, Does.Contain("4 trees crowd"), "fewer than five is simply said");
        Assert.That(Card(Ranks(("1", 1))).Lead, Does.StartWith("One tree crowds its crown"));
    }

    [Test]
    public void TreesThatCannotBeMarkedSayWhy()
    {
        var rows = Card(Ranks(("3", 1), ("5", 2), ("7", 3), ("8", 4), ("gone-0042", 5))).Rows;
        Assert.That(rows.Select(r => r.Status), Is.EqualTo(new[] { "Dead", "Outside this rack", "Approved to fell", "Too short to mark", "Not standing on this walk" }));
        Assert.That(rows.Any(r => r.Open), Is.False);
        Assert.That(rows[4].Name, Is.EqualTo("Tree 42"), "a felled tree keeps its number");
    }

    [Test]
    public void WaitingEmptyAndDeadAreDifferentAnswers()
    {
        var waiting = Card(null);
        Assert.That(waiting.State, Is.EqualTo(CompetitorList.Waiting));
        Assert.That(waiting.Lead, Does.Contain("still ranking"));
        var none = Card(Ranks());
        Assert.That(none.State, Is.EqualTo(CompetitorList.None));
        Assert.That(none.Lead, Does.Contain("ranks no competitors"));
        var dead = Card(null, crop: Tree("C", "CropTree", living: false));
        Assert.That(dead.State, Is.EqualTo(CompetitorList.None));
        Assert.That(dead.Lead, Does.Contain("has died").And.Contain("Right-click"));
        Assert.That(Card(null, canMark: false, crop: Tree("C", "CropTree", living: false)).Lead, Does.Not.Contain("Right-click"));
        foreach (var card in new[] { waiting, none, dead }) Assert.That(card.Rows, Is.Empty);
        Assert.That(new[] { waiting.Key, none.Key, dead.Key }, Is.Unique, "the card is redrawn when the answer arrives");
        Assert.That(Card(Ranks(("1", 1)), canMark: false).Rows[0].Open, Is.False, "nothing is offered on a look-only walk");
    }

    static bool Shown(VisualElement element)
    {
        for (var e = element; e != null; e = e.parent)
            if (e.style.display.value == DisplayStyle.None) return false;
        return true;
    }

    static RackHudState State(CompetitorCard card, RankBadge[] badges, bool raised = false, bool marking = true, string spray = null,
        RackPage page = RackPage.Hidden)
    {
        var map = new RackMapSummary(0, Rect.MinMaxRect(0, 0, 20, 40), new[] { new RackCrown("C", "sitka-spruce", "CropTree", new Vector2(10, 10), 2) });
        var display = new RackDisplay();
        if (raised) display.Toggle();
        var guide = RackCoach.Build(RackStep.Free, default, null, null, false, id => id, _ => "", default);
        return new RackHudState(0, 1, 2, marking, true, false, false, false, false, null, null, null, null, null, null, spray, null, null,
            page, default, default, new Vector2(10, 30), Vector2.up, display, new[] { map }, RackStep.Free, false, null, null, null, 0,
            Vector3.zero, guide, competitors: card, badges: badges);
    }

    [Test]
    public void TheGuideStaysBesideTheCompetitorList()
    {
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        var guide = root.Q("walk-guide");
        var box = root.Q("competitor-card");
        hud.Render(State(null, null));
        Assert.That(Shown(guide) && !Shown(box), Is.True);
        hud.Render(State(null, null, marking: false));
        Assert.That(root.Query<Label>().ToList().Where(Shown).Any(l => l.text.Contains("Left-click a Crop Tree for rivals")), Is.True,
            "a walk for looking only names the click too");
        var badges = new[] { new RankBadge(1, new Vector2(.4f, .6f)), new RankBadge(2, new Vector2(.7f, .5f), true) };
        foreach (bool marking in new[] { true, false })
        {
            hud.Render(State(Card(Ranks(("1", 1), ("2", 2)), marking), badges, marking: marking));
            Assert.That(Shown(guide) && Shown(box), Is.True);
            var words = box.Query<Label>().ToList().Where(Shown).Select(l => l.text).ToList();
            foreach (var want in new[] { "Competitors of Rack 1 · Tree C", "Rack 1 · Tree 1", "Marked to fell", "1", "2" })
                Assert.That(words, Has.Member(want));
            Assert.That(string.Join(" ", words).Contains("Orange can"), Is.EqualTo(marking), "no spray advice when only looking");
            var numbers = root.Query<Label>(className: "rank-badge").ToList().Where(Shown).ToList();
            Assert.That(numbers.Select(n => n.text), Is.EqualTo(new[] { "1", "2" }));
            Assert.That(numbers[0].style.backgroundColor.value, Is.EqualTo((Color)RackRings.RivalColour(1)), "the floor ring's own colour");
            Assert.That(numbers[0].style.left.value, Is.EqualTo(Length.Percent(40)));
            Assert.That(numbers.Select(n => n.ClassListContains("rank-behind")), Is.EqualTo(new[] { false, true }),
                "a number whose trunk is hidden steps back, so it is not read as the front trunk's");
        }
        // How to mark a listed tree is said only while one of them can be marked.
        foreach (string can in new[] { null, "PendingFell" })
            foreach (bool open in new[] { true, false })
            {
                hud.Render(State(Card(open ? Ranks(("2", 1), ("1", 2)) : Ranks(("2", 1), ("3", 2), ("4", 3), ("5", 4), ("8", 5))), badges, spray: can));
                var said = box.Query<Label>().ToList().Where(Shown).Select(l => l.text).ToList();
                Assert.That(string.Join(" ", said).Contains("listed trunk"), Is.EqualTo(open), $"can {can}, one free to mark: {open}");
                Assert.That(string.Join(" ", said), Does.Contain("press Esc to close"));
                Assert.That(box.Query<Label>(className: "keycap").ToList().Any(l => l.text == "Esc"), Is.True);
            }
        // Holding a can builds the real one under the camera, so take that away for the other tests.
        var held = Camera.main ? Camera.main.transform.Find(RackCanister.AnchorName) : null;
        if (held) Object.DestroyImmediate(held.gameObject);
        // The Tree Inspector and the raised tablet both lie over it; it comes back after them.
        hud.Render(State(Card(Ranks(("1", 1))), badges, page: RackPage.Inspect));
        Assert.That(Shown(box), Is.False);
        // Raising it builds the real tablet under the camera, so take that away again for the other tests.
        var made = Camera.main ? null : new GameObject("eye", typeof(Camera)) { tag = "MainCamera" };
        var eye = Camera.main.transform;
        try
        {
            hud.Render(State(Card(Ranks(("1", 1))), badges, raised: true));
            Assert.That(Shown(box), Is.False);
            Assert.That(root.Query<Label>(className: "rank-badge").ToList().Any(Shown), Is.False);
            hud.Render(State(null, null));
            Assert.That(Shown(guide) && !Shown(box), Is.True);
        }
        finally
        {
            Object.DestroyImmediate(made ? made : eye.Find(RackTabletBody.AnchorName).gameObject);
        }
    }

    [Test]
    public void TheClickIsExplainedWhereItIsNeeded()
    {
        foreach (var step in new[] { RackStep.Inspect, RackStep.Competitors, RackStep.Free })
            Assert.That(RackCoach.Text(step, null, false, id => id, _ => "").copy, Does.Contain("Left-click").And.Contain("Crop Tree"), $"{step}");
        var half = new RackHalfReport { Target = 4 };
        half.Unpaired.Add("S1");
        Assert.That(RackCoach.Text(RackStep.HalfRival, half, true, id => id, _ => "").copy, Does.Contain("Left-click the Crop Tree itself"));
        var root = new VisualElement();
        new RackWalkHud(root).Render(State(null, null));
        var keys = root.Q(className: "sight-keys").Query<Label>(className: "keycap").ToList();
        Assert.That(keys.Select(l => l.text), Is.SupersetOf(new[] { "F", "E", "T", "Tab", "R", "Esc" }));
        Assert.That(keys.Select(l => l.text), Has.None.EqualTo("Y").And.None.EqualTo("F10"));
        Assert.That(root.Query<Label>().ToList().Count(l => (l.text ?? "").Contains("Left-click a Crop Tree for rivals")), Is.EqualTo(2), "the bottom bar and the Minimal Sight keys");
    }
}
