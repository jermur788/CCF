using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.UIElements;

public sealed class RackCompetitorTests
{
    [Test]
    public void AClickOnACropTreeInspectsAndNeverSprays()
    {
        Assert.That(RackCompetitors.Inspects("CropTree", "CropTree", buffer: false), Is.True);
        // Every other tree keeps its spray, whatever can is in hand.
        foreach (var mark in new[] { "", "HabitatTree", "PendingFell", "ApprovedFell" })
            Assert.That(RackCompetitors.Inspects(mark, mark, false), Is.False, mark);
        Assert.That(RackCompetitors.Inspects("", "CropTree", false), Is.False, "not until the Stand Map has confirmed it");
        Assert.That(RackCompetitors.Inspects("HabitatTree", "CropTree", false), Is.False, "nor while it changes from another mark");
        Assert.That(RackCompetitors.Inspects("CropTree", "", false), Is.False, "nor while its mark is being cleared");
        Assert.That(RackCompetitors.Inspects("CropTree", "CropTree", buffer: true), Is.False, "the bridge ranks this rack only");
        // The same gate as spraying: no click counts on the first captured frame, in a menu or with the tablet up.
        Assert.That(RackGestures.CanSpray(true, true, false, false), Is.False);
        Assert.That(RackGestures.CanSpray(true, true, true, false, tabletRaised: true), Is.False);
        Assert.That(RackCompetitors.Reach, Is.GreaterThan(4), "a Crop Tree can be read from further off than it can be sprayed");
        // Right-click still clears a Crop Tree, as before.
        Assert.That(RackGestures.Intent("CropTree", "PendingFell", false, true), Is.EqualTo(""));
        Assert.That(RackKeys.Escape(true), Is.EqualTo(RackEscape.CloseInspection), "Esc closes an inspection before it pauses");
    }

    static bool Shown(VisualElement element)
    {
        for (var e = element; e != null; e = e.parent)
            if (e.style.display.value == DisplayStyle.None) return false;
        return true;
    }

    static RackHudState State(bool marking = true)
    {
        var map = new RackMapSummary(0, Rect.MinMaxRect(0, 0, 20, 40), new[] { new RackCrown("C", "sitka-spruce", "CropTree", new Vector2(10, 10), 2) });
        var display = new RackDisplay();
        var guide = RackCoach.Build(RackStep.Free, default, null, null, false, id => id, _ => "", default);
        return new RackHudState(0, 1, 2, marking, true, false, false, false, false, null, null, null, null, null, null, null, null, null,
            RackPage.Hidden, default, default, new Vector2(10, 30), Vector2.up, display, new[] { map }, RackStep.Free, false, null, null, null, 0,
            Vector3.zero, guide, ranks: new Dictionary<string, IReadOnlyList<RackRank>> { ["C"] = new[] { new RackRank("R", 1) } }, lensCrop: "C");
    }

    [TestCase(true)]
    [TestCase(false)]
    public void ASelectedGroupHasNoPanelOrFloatingRanks(bool marking)
    {
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        hud.Render(State(marking));
        Assert.That(Shown(root.Q<RackObjectiveList>()), Is.True);
        Assert.That(root.Q("competitor-card"), Is.Null);
        Assert.That(root.Q(className: "rank-layer"), Is.Null);
        Assert.That(root.Q(className: "rank-badge"), Is.Null);
        Assert.That(root.Query<Label>().ToList().Where(Shown).Any(l => l.text.Contains("Click a Crop Tree for ground rings")), Is.True);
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
        new RackWalkHud(root).Render(State());
        var keys = root.Q(className: "sight-keys").Query<Label>(className: "keycap").ToList();
        Assert.That(keys.Select(l => l.text), Is.SupersetOf(new[] { "F", "E", "V", "Tab", "R", "Esc" }));
        Assert.That(keys.Select(l => l.text), Has.None.EqualTo("Y").And.None.EqualTo("F10"));
        Assert.That(root.Query<Label>().ToList().Count(l => (l.text ?? "").Contains("Click a Crop Tree for ground rings")), Is.EqualTo(2), "the bottom bar and the Minimal Sight keys");
    }
}
