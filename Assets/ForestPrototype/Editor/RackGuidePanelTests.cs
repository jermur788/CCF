using System;
using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.UIElements;

public sealed class RackGuidePanelTests
{
    static string Name(string id) => "Rack 1 · Tree " + id;

    static RackHalfReport Half(Action<RackHalfReport> set = null)
    {
        var report = new RackHalfReport { Target = 4, HabitatAvailable = true };
        set?.Invoke(report);
        return report;
    }

    // A guide for the step with a report that makes that step's text meaningful.
    static RackGuide GuideFor(RackStep step)
    {
        bool second = step is RackStep.HalfCrop or RackStep.HalfRival or RackStep.HalfFix or RackStep.HalfHabitat
            or RackStep.Tablet or RackStep.TabletInspect;
        var half = !second ? null : step switch {
            RackStep.HalfRival => Half(r => r.Unpaired.Add("S1")),
            RackStep.HalfFix => Half(r => r.OldUnpaired.Add("F2")),
            RackStep.HalfHabitat => Half(r => { r.Marked = 4; r.FirstCount = 4; r.Complete = true; }),
            _ => Half()
        };
        if (step == RackStep.LookAround) return RackCoach.Opening();
        if (step is RackStep.FirstInspect or RackStep.FirstCrop or RackStep.FirstRival or RackStep.HabitatInspect
            or RackStep.HabitatMark or RackStep.OwnCrop or RackStep.Review)
            return RackCoach.FirstGuide(new RackFirstReport { Step = step, Starter = RackFirstWalk.StarterCropTree,
                HabitatTree = RackFirstWalk.StarterHabitatTree, Crop = "99", Rack = "Rack 1" }, Name, null);
        RackCounts? targets = step == RackStep.Free ? null : new RackCounts(1, 1, 2);
        return RackCoach.Build(step, default, targets, half, second, Name, _ => "", second ? Rect.MinMaxRect(0, 0, 20, 20) : default);
    }

    [Test]
    public void ANewStepClosesOnlyTheExplanation()
    {
        var display = new RackDisplay();
        display.FollowStep(RackStep.Crop);
        display.FollowExplanation("Check the crown.");
        Assert.That(display.WhyOpen, Is.False, "closed by default");
        RackKeys.TogglePanel(display, teaching: true);
        Assert.That(display.WhyOpen, Is.True);
        display.FollowStep(RackStep.Crop);
        Assert.That(display.WhyOpen, Is.True, "a count or wording change inside the step leaves it open");
        display.FollowStep(RackStep.Competitors);
        Assert.That(display.WhyOpen, Is.False, "a new step closes the explanation");
        display.FollowExplanation("Compare the crowns.");
        RackKeys.TogglePanel(display, teaching: true);
        display.FollowStep(RackStep.Competitors);
        Assert.That(display.WhyOpen, Is.True);
        display.FollowStep(RackStep.Habitat);
        Assert.That(display.WhyOpen, Is.False);
        // The panel never takes an Esc, open or folded.
        Assert.That(RackKeys.Escape(false), Is.EqualTo(RackEscape.Pause));
        Assert.That(Enum.GetNames(typeof(RackEscape)), Is.EquivalentTo(new[] { "Pause", "CloseInspection" }));
    }

    internal static RackHudState State(RackStep step, RackDisplay display, bool raised = false, bool teaching = true, bool marking = true,
        string notice = null, RackGuide? guide = null, RackCue cue = default, Vector2? heading = null,
        string aimedTree = null, string spray = null)
    {
        var map = new RackMapSummary(0, Rect.MinMaxRect(0, 0, 20, 40), new[] { new RackCrown("A", "sitka-spruce", "", new Vector2(10, 10), 2) });
        if (raised != display.Raised) display.Toggle();
        return new RackHudState(0, 1, 2, marking, teaching, false, false, aimedTree != null, false, aimedTree, null, null, null, null, notice, spray, null, null,
            RackPage.Hidden, default, default, new Vector2(10, 30), heading ?? Vector2.up, display, new[] { map },
            step, step is RackStep.HalfCrop or RackStep.HalfRival or RackStep.Tablet or RackStep.TabletInspect, null, null, null, 0, Vector3.zero,
            guide ?? GuideFor(step), cue: cue);
    }

    static bool Shown(VisualElement element)
    {
        for (var e = element; e != null; e = e.parent)
            if (e.style.display.value == DisplayStyle.None) return false;
        return true;
    }

    [Test]
    public void ChecklistChoiceSurvivesStepAndTabletChanges()
    {
        var display = new RackDisplay();
        display.FollowStep(RackStep.HalfCrop, true);
        Assert.That(display.ShortObjectives, Is.True);
        Assert.That(display.ToggleObjectives(), Is.True);
        display.FollowStep(RackStep.HalfCrop, true);
        display.Toggle();
        display.CycleHud();
        Assert.That(display.ShortObjectives, Is.False);
        display.ToggleSize();
        Assert.That(display.ToggleObjectives(), Is.False);
        display.Toggle();
        display.FollowExplanation("Compare the crowns.");
        RackKeys.TogglePanel(display, true);
        Assert.That(display.WhyOpen, Is.True);
        Assert.That(display.ShortObjectives, Is.False);
        display.FollowStep(RackStep.Review, true);
        Assert.That(display.ShortObjectives, Is.False);
        Assert.That(display.WhyOpen, Is.False);
        display.ToggleObjectives();
        Assert.That(display.ShortObjectives, Is.True);
    }

    [Test]
    public void AGuideWithoutChecksDoesNotOfferOrAcceptO()
    {
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        var display = new RackDisplay();
        display.FollowStep(RackStep.LookAround);
        Assert.That(display.ToggleObjectives(), Is.False);
        hud.Render(State(RackStep.LookAround, display));
        Assert.That(Shown(root.Q("walk-guide")), Is.True);
        Assert.That(Shown(root.Q(className: "objective-key")), Is.False);
        Assert.That(Shown(root.Q<RackObjectiveList>()), Is.False);
    }

    [TestCase(2)]
    [TestCase(5)]
    public void BothViewsKeepEveryTaskAndTheSameTicks(int count)
    {
        var guide = new RackGuide(RackStep.HalfCrop, "Tasks", "", Enumerable.Range(1, count).Select(i => "Task " + i).ToArray(),
            Enumerable.Range(1, count).Select(i => i % 2 == 0).ToArray(), false, default);
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        var display = new RackDisplay();
        display.FollowStep(guide.Step, true);
        void Draw() => hud.Render(State(guide.Step, display, guide: guide));
        Draw();
        Assert.That(Shown(root.Q(className: "objective-key")), Is.True);
        Assert.That(Shown(root.Q("walk-guide")), Is.True);
        var rows = root.Query(className: "objective-row").ToList().Where(Shown).ToArray();
        Assert.That(rows.Select(r => r.Q<Label>().text), Is.EqualTo(guide.Checks));
        Assert.That(rows.Select(r => r.ClassListContains("objective-done")), Is.EqualTo(guide.Done));
        display.ToggleObjectives();
        Draw();
        Assert.That(Shown(root.Q("walk-guide")), Is.True);
        var checks = root.Query(className: "check-row").ToList().Where(Shown).ToArray();
        Assert.That(checks.Select(c => c.Q<Label>().text), Is.EqualTo(guide.Checks));
        Assert.That(checks.Select(c => c.Q<Label>().ClassListContains("guide-done")), Is.EqualTo(guide.Done));
        display.ToggleObjectives();
        Draw();
        Assert.That(Shown(root.Q("walk-guide")), Is.True);
        Assert.That(Shown(root.Q<RackObjectiveList>()), Is.True);
    }

    [Test]
    public void TreeInfoKeepsTasksAndFeedbackUntilFullScreen()
    {
        var display = new RackDisplay();
        display.FollowStep(RackStep.HalfCrop, true);
        var list = new RackObjectiveList();
        void Draw(string notice = null) => list.Render(State(RackStep.HalfCrop, display, raised: true, notice: notice));
        Draw();
        Assert.That(Shown(list), Is.True);
        display.Inspect("A");
        Draw();
        Assert.That(Shown(list), Is.True);
        Draw("Outside the outline");
        var message = list.Q<Label>(className: "objective-message");
        Assert.That(Shown(message), Is.True);
        Assert.That(message.text, Is.EqualTo("Outside the outline"));
        Assert.That(Shown(list.Q(className: "objective-row")), Is.True);
        display.Open(TabletPage.Map);
        Draw();
        Assert.That(Shown(list.Q(className: "objective-row")), Is.True);
        display.ToggleSize();
        Draw("Outside the outline");
        Assert.That(Shown(list), Is.False);
    }

    [Test]
    public void UnchangedShortObjectivesAllocateNothingAndRetainTheWarning()
    {
        var display = new RackDisplay();
        display.FollowStep(RackStep.HalfCrop, true);
        var guide = new RackGuide(RackStep.HalfCrop, "Tasks", "", new[] { "One", "Two" },
            new[] { true, false }, false, default, warning: "Check the mark");
        var state = State(guide.Step, display, guide: guide);
        var list = new RackObjectiveList();
        list.Render(state);
        list.Render(state);
        long start = GC.GetAllocatedBytesForCurrentThread();
        for (int i = 0; i < 100; i++) list.Render(state);
        long allocated = GC.GetAllocatedBytesForCurrentThread() - start;
        Assert.That(allocated, Is.Zero);
        Assert.That(list.Q<Label>(className: "objective-message").text, Is.EqualTo("Check the mark"));
    }

    [Test]
    public void ControlsStayInlineWhileOnlyWhyFolds()
    {
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        var display = new RackDisplay();
        foreach (var step in new[] { RackStep.LookAround, RackStep.FirstInspect, RackStep.FirstCrop, RackStep.FirstRival,
            RackStep.HabitatInspect, RackStep.HabitatMark, RackStep.OwnCrop, RackStep.Review })
        {
            display.FollowStep(step);
            var expected = GuideFor(step);
            foreach (bool open in new[] { false, true })
            {
                bool hasWhy = !string.IsNullOrEmpty(expected.Why);
                if (open) Assert.That(RackKeys.TogglePanel(display, true), Is.EqualTo(hasWhy));
                hud.Render(State(step, display));
                var guide = root.Q("walk-guide");
                Assert.That(Shown(guide), Is.True);
                Assert.That(guide.Q<Label>(className: "guide-title").text, Is.EqualTo(expected.Title));
                var body = string.Join(" ", guide.Query<Label>().ToList().Select(l => l.text));
                Assert.That(body, Does.Not.Contain("Habitat Lens").And.Not.Contain("Show me how").And.Not.Contain("F10"));
                var how = guide.Q(className: "guide-how");
                Assert.That(Shown(how), Is.True);
                var words = string.Concat(how.Query<Label>().ToList().Select(l => l.ClassListContains("keycap") ? $"[{l.text}]" : l.text));
                Assert.That(words.Replace(" ", ""), Is.EqualTo(RackWalkHud.KeyNames(expected.How).Replace(" ", "")));
                var why = guide.Query<Button>().ToList().Single();
                Assert.That(Shown(why), Is.EqualTo(hasWhy));
                Assert.That(Shown(guide.Q(className: "guide-why")), Is.EqualTo(open && hasWhy));
                if (!hasWhy) continue;
                Assert.That(why.Q<Label>(className: "keycap").text, Is.EqualTo("M"));
                Assert.That(why.Q<Label>(className: "prompt-text").text, Does.Contain(RackWalkHud.Why));
                Assert.That(guide.Q<Label>(className: "guide-why").text, Is.EqualTo(expected.Why));
            }
        }
    }

    [TestCase("LookAround")]
    [TestCase("FirstInspect")]
    [TestCase("FirstCrop")]
    [TestCase("Review")]
    public void PlainCardsHaveNoExplanationOrActiveShortcut(string stepName)
    {
        var step = Enum.Parse<RackStep>(stepName);
        var display = new RackDisplay();
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        display.FollowStep(step);
        var state = State(step, display);
        Assert.That(state.Guide.Why, Is.Null);
        hud.Render(state);
        Assert.That(Shown(root.Q("walk-guide").Q<Button>()), Is.False);
        Assert.That(RackKeys.TogglePanel(display, true), Is.False);
        Assert.That(display.WhyOpen, Is.False);
    }

    [Test]
    public void UnguidedWalksHaveNoLessonOrFoldButton()
    {
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        foreach (bool marking in new[] { true, false })
        {
            var display = new RackDisplay();
            hud.Render(State(RackStep.Free, display, teaching: false, marking: marking));
            Assert.That(Shown(root.Q("walk-guide")), Is.False);
            Assert.That(RackKeys.TogglePanel(display, false), Is.False);
        }
    }

    [Test]
    public void TheRingKeyUsesTheFloorRingColours()
    {
        Assert.That(RackWalkHud.KeyColours, Is.EqualTo(Enumerable.Range(1, 5).Select(RackRings.RivalColour).ToArray()));
        Assert.That(RackWalkHud.KeyColours.Select(c => RackRings.Colour(RingKind.Competitor, Array.IndexOf(RackWalkHud.KeyColours, c) + 1)),
            Is.EqualTo(RackWalkHud.KeyColours));
        Color.RGBToHSV(RackWalkHud.KeyColours[0], out _, out float strongS, out float strongV);
        Color.RGBToHSV(RackWalkHud.KeyColours[4], out _, out float weakS, out float weakV);
        Assert.That(strongS, Is.GreaterThan(weakS), "the strongest is the deepest red");
        Assert.That(strongV, Is.LessThan(weakV));
    }

    [Test]
    public void FirstWalkReviewExplainsTheNextView()
    {
        var guide = GuideFor(RackStep.Review);
        Assert.That(guide.How, Does.Contain(RackCoach.ReturnHow));
        Assert.That(guide.Title, Does.Contain("above"));
        Assert.That(RackWalkHud.ObjectiveLine(true, RackStep.Review, false, true), Does.Contain(RackCoach.ReturnLabel));
    }

    [Test]
    public void ANoticeWhileTheTabletIsRaisedIsWrittenInTheGuidePanel()
    {
        const string outside = "That tree is outside the dashed outline. Click a tree inside it.";
        var display = new RackDisplay();
        Assert.That(RackWalkHud.Feedback(State(RackStep.TabletInspect, display, raised: true, notice: outside)), Is.EqualTo(outside));
        Assert.That(RackWalkHud.Feedback(State(RackStep.TabletInspect, display, raised: true)), Is.Null);
        // On foot the ordinary notice box shows it, so the panel does not repeat it.
        Assert.That(RackWalkHud.Feedback(State(RackStep.HalfCrop, display, raised: false, notice: outside)), Is.Null);
    }

    [Test]
    public void DraftGuideLeavesMapTasksForTheMap()
    {
        var hint = RackWalkHud.GuideHint(State(RackStep.FirstRival, new RackDisplay()));
        Assert.That(hint, Does.Contain("No trees cut").And.Not.Contain("Execute"));
    }

    [Test]
    public void RaisedTabletAlwaysShowsHowToLowerIt()
    {
        var display = new RackDisplay();
        foreach (var step in new[] { RackStep.Tablet, RackStep.HalfCrop, RackStep.Free })
            Assert.That(RackWalkHud.GuideHint(State(step, display, true)), Does.Contain("Esc").And.Contain("Lower").And.Not.Contain("T /"));
    }

    // Deliberate change (thin rings, 2026-12-25): the Crop Tree's soft 25 cm halo is now one thin line, and
    // no kind has a band. Still no crosshair ticks and no bullseye: a ring is one line, or a line and dots.
    [Test]
    public void TheCropRingIsOneThinLineAndNoRingIsATarget()
    {
        var crop = RackRings.Shape(RingKind.Crop);
        Assert.That((crop.Dashes, crop.Line, crop.Dots), Is.EqualTo((0, true, false)), "one unbroken line");
        Assert.That(RackRings.Colour(RingKind.Crop), Is.EqualTo(RackRings.CropHalo));
        foreach (RingKind kind in Enum.GetValues(typeof(RingKind)))
        {
            var mesh = new RingMesh();
            RackRings.Append(mesh, Vector3.zero, 2, kind, Color.white, (x, z) => 0);
            var radii = mesh.Points.Select(p => Mathf.Round(new Vector2(p.x, p.z).magnitude * 1000)).Distinct().ToArray();
            Assert.That(radii.Length, Is.EqualTo(kind == RingKind.Habitat ? 2 : 1), $"{kind}");
            Assert.That(radii.Min(), Is.EqualTo(2000), $"{kind}: nothing inside the crown's edge");
            Assert.That(mesh.Colours.Select(c => c.a).Distinct().Count(), Is.EqualTo(1), $"{kind}: no fading band");
        }
        // A marked tree's ring steps back a little behind the trees still being asked about.
        Assert.That(RackStand.RingTint(RingKind.Crop, 0, true).a, Is.LessThan(RackStand.RingTint(RingKind.Crop, 0, false).a));
    }

    [Test]
    public void PauseHighlightsOnlyAnActiveReturnRequestUntilUsed()
    {
        const string key = StandaloneSessionMenu.ReturnUsedKey;
        bool saved = PlayerPrefs.HasKey(key);
        int value = PlayerPrefs.GetInt(key);
        try
        {
            PlayerPrefs.DeleteKey(key);
            var display = new RackDisplay();
            var hud = new RackWalkHud(new VisualElement());
            Button Pause() => StandaloneSessionMenu.PauseExit(new VisualElement(), RackCoach.ReturnLabel, () => { }, display.ReturnRequested);
            hud.Render(State(RackStep.OwnCrop, display));
            Assert.That(Pause().ClassListContains("prompted-return"), Is.False);
            // The very same step can start or stop requesting a return.
            var guide = new RackGuide(RackStep.OwnCrop, "Review", "", null, null, false, default, RackCoach.ReturnHow);
            hud.Render(State(guide.Step, display, guide: guide));
            var button = Pause();
            Assert.That(button.ClassListContains("prompted-return"), Is.True);
            Assert.That(button.text, Does.StartWith("→").And.Contain(RackCoach.ReturnLabel));
            Assert.That(button.focusable, Is.True);
            Assert.That(PlayerPrefs.HasKey(key), Is.False);
            Assert.That(Pause().ClassListContains("prompted-return"), Is.True);
            hud.Render(State(RackStep.OwnCrop, display));
            Assert.That(display.ReturnRequested, Is.False);
            hud.Render(State(RackStep.Review, display));
            Assert.That(display.ReturnRequested, Is.True);
            PlayerPrefs.SetInt(key, 1);
            Assert.That(Pause().ClassListContains("prompted-return"), Is.False);
        }
        finally
        {
            if (saved) PlayerPrefs.SetInt(key, value);
            else PlayerPrefs.DeleteKey(key);
        }
    }

    [TestCase("AfterThinning")]
    [TestCase("FollowUp")]
    [TestCase("Gap")]
    [TestCase("Closing")]
    public void RevisitCardShowsTheActiveSentenceAndExit(string kind)
    {
        var visit = Enum.Parse<RackVisit>(kind);
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        var card = root.Q("walk-guide");
        var crop = new RackCrown("A", "sitka-spruce", "CropTree", new Vector2(5, 6), 2);
        foreach (bool hasStump in new[] { true, false })
        foreach (bool marking in new[] { false, true })
        {
            var map = new RackMapSummary(0, new Rect(0, 0, 20, 40), new[] { crop });
            var data = Newtonsoft.Json.Linq.JObject.Parse(hasStump ?
                "{'stumps':[{'rackIndex':0,'inBuffer':false,'xM':5,'zM':5}]}" : "{}");
            var walk = new RackFieldVisit(visit, 4, map, data, null);
            foreach (var (position, look, inRack) in new[] {
                (Vector2.zero, 0f, true), (new Vector2(5, 5), 0f, true),
                (new Vector2(5, 5), .7f, true), (Vector2.zero, 0f, false) })
            foreach (bool raised in new[] { false, true })
            {
                var guide = walk.Guide(position, look, raised, Vector2.up, false, false, default, marking, inRack);
                var display = new RackDisplay();
                display.FollowStep(guide.Step, true);
                var state = State(guide.Step, display, raised, marking: marking, guide: guide);
                // A detached test root cannot dispose a 3D tablet on the shared camera.
                if (raised)
                {
                    Assert.That(RackWalkHud.GuideHint(state), Does.Contain("Esc").And.Contain("Lower"));
                    continue;
                }
                hud.Render(state);
                Assert.That(Shown(card), Is.True);
                Assert.That(display.ReturnRequested, Is.True);
                Assert.That(card.Q(className: "guide-copy").userData, Is.EqualTo(guide.Copy));
                Assert.That((string)card.Q(className: "guide-hint").userData,
                    Does.Contain("Esc").And.Contain("Return to Stand Map"));
            }
        }
    }
}
