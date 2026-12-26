using System;
using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.UIElements;

// Round 3 of the 3D playtest: the tall guide panel (open on every new step, one [M] toggle, no
// nested pages), copy that matches every step, the Field Tablet lesson on the second-half walk only,
// and the softer floor halos.
public sealed class RackGuidePanelTests
{
    static string Name(string id) => "Rack 1 · Tree " + id;

    static readonly string[] OldNestedLabels = { "Show me more", "Show me how", "Why does this matter", "Show less", "Back to the tree guide" };

    static RackHalfReport Half(Action<RackHalfReport> set = null)
    {
        var report = new RackHalfReport { Target = 4, HabitatAvailable = true };
        set?.Invoke(report);
        return report;
    }

    // The first walk's own steps, each with what its text needs.
    static readonly Dictionary<RackStep, Action<RackFirstReport>> First = new() {
        [RackStep.FirstInspect] = r => r.Taught.Add("R1"), [RackStep.FirstCrop] = r => r.Taught.Add("R1"),
        [RackStep.FirstRival] = r => { r.Crop = "S1"; r.Guided = true; r.Taught.AddRange(new[] { "R1", "R2" }); },
        [RackStep.HabitatInspect] = r => { }, [RackStep.HabitatMark] = r => { }, [RackStep.OwnCrop] = r => { },
        [RackStep.OwnRival] = r => r.Crop = "C7"
    };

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
        if (First.TryGetValue(step, out var set))
        {
            var first = new RackFirstReport { Step = step, Starter = "S1", HabitatTree = "H1", Rack = "Rack 1" };
            set(first);
            return RackCoach.Build(step, default, new RackCounts(1, 1, 1), null, false, Name, _ => "", default, null, first);
        }
        RackCounts? targets = step == RackStep.Free ? null : new RackCounts(1, 1, 2);
        return RackCoach.Build(step, default, targets, half, second, Name, _ => "", second ? Rect.MinMaxRect(0, 0, 20, 20) : default);
    }

    [Test]
    public void ANewStepOpensThePanelAndMIsItsOnlyToggle()
    {
        var display = new RackDisplay();
        display.FollowStep(RackStep.Crop);
        Assert.That(display.Collapsed, Is.False, "open by default");
        RackKeys.TogglePanel(display, teaching: true);
        Assert.That(display.Collapsed, Is.True);
        display.FollowStep(RackStep.Crop);
        Assert.That(display.Collapsed, Is.True, "a count or wording change inside the step leaves it folded");
        display.FollowStep(RackStep.Competitors);
        Assert.That(display.Collapsed, Is.False, "a new step opens it again");
        RackKeys.TogglePanel(display, teaching: true);
        display.FollowStep(RackStep.Competitors);
        Assert.That(display.Collapsed, Is.True);
        display.FollowStep(RackStep.Habitat);
        Assert.That(display.Collapsed, Is.False);
        // The panel never takes an Esc, open or folded.
        Assert.That(RackKeys.Escape(false), Is.EqualTo(RackEscape.Pause));
        Assert.That(Enum.GetNames(typeof(RackEscape)), Is.EquivalentTo(new[] { "Pause", "CloseInspection" }));
    }

    static RackHudState State(RackStep step, RackDisplay display, bool raised = false, bool teaching = true, bool marking = true,
        string notice = null, RackGuide? guide = null)
    {
        var map = new RackMapSummary(0, Rect.MinMaxRect(0, 0, 20, 40), new[] { new RackCrown("A", "sitka-spruce", "", new Vector2(10, 10), 2) });
        if (raised != display.Raised) display.Toggle();
        return new RackHudState(0, 1, 2, marking, teaching, false, false, false, false, null, null, null, null, null, notice, null, null, null,
            RackPage.Hidden, default, default, new Vector2(10, 30), Vector2.up, display, new[] { map },
            step, step is RackStep.HalfCrop or RackStep.HalfRival or RackStep.Tablet or RackStep.TabletInspect, null, null, null, 0, Vector3.zero,
            guide ?? GuideFor(step));
    }

    static bool Shown(VisualElement element)
    {
        for (var e = element; e != null; e = e.parent)
            if (e.style.display.value == DisplayStyle.None) return false;
        return true;
    }

    // The whole explanation is on the panel at once: its only control is the [M] toggle, and none
    // of the old nested pages or buttons remain anywhere in the walk HUD.
    [Test]
    public void ThePanelHasOneToggleAndNoNestedPages()
    {
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        var display = new RackDisplay();
        var guide = root.Q("walk-guide");
        Assert.That(guide, Is.Not.Null);
        Assert.That(root.Q(className: "field-map"), Is.Null);
        foreach (var step in new[] { RackStep.Crop, RackStep.Competitors, RackStep.Habitat, RackStep.Review,
            RackStep.Tablet, RackStep.TabletInspect, RackStep.HalfCrop, RackStep.HalfRival })
        {
            display.FollowStep(step);
            hud.Render(State(step, display));
            Assert.That(Shown(guide), Is.True, $"{step}: open by default");
            var buttons = guide.Query<Button>().ToList();
            Assert.That(buttons.Count, Is.EqualTo(1), $"{step}: one control only");
            Assert.That(buttons[0].text, Is.EqualTo(RackWalkHud.HideGuide));
            var copy = guide.Query<Label>().ToList().Where(Shown).Select(l => l.text).ToList();
            Assert.That(copy, Has.Some.EqualTo(GuideFor(step).Title), $"{step}: the step's own title");
            Assert.That(copy, Has.Some.EqualTo(GuideFor(step).Copy), $"{step}: the full explanation, without a click");
            foreach (var text in root.Query<TextElement>().ToList().Select(t => t.text))
                foreach (var old in OldNestedLabels)
                    Assert.That(text ?? "", Does.Not.Contain(old), $"{step}");
            // The old Crop Tree note box stays closed: only the Tree Inspector uses it now.
            var notes = root.Query(className: "field-notes").ToList().Where(e => e != guide).Single();
            Assert.That(Shown(notes), Is.False, $"{step}");
        }
        // Folded, the panel is the slim pill that says how to open it.
        RackKeys.TogglePanel(display, teaching: true);
        hud.Render(State(RackStep.HalfRival, display));
        Assert.That(guide.ClassListContains("guide-collapsed"), Is.True);
        Assert.That(guide.Q<Button>().text, Is.EqualTo(RackWalkHud.ShowGuide));
        Assert.That(guide.Q<Button>().text, Is.EqualTo("[M] Show guide"));
        Assert.That(guide.Query<Label>().ToList().Where(Shown).Select(l => l.text), Has.None.EqualTo(GuideFor(RackStep.HalfRival).Copy));
        // A new step opens it again.
        display.FollowStep(RackStep.HalfCrop);
        hud.Render(State(RackStep.HalfCrop, display));
        Assert.That(guide.ClassListContains("guide-collapsed"), Is.False);
        Assert.That(Shown(guide.Q(className: "guide-art")), Is.True, "the drawing is shown on foot");
    }

    // The fix for the guide that always showed Crop Tree instructions: every step has its own title,
    // explanation, keys and drawing, and the competitor steps explain the ground rings.
    [Test]
    public void EveryStepShowsItsOwnContent()
    {
        var expected = new Dictionary<RackStep, (RackDiagram Diagram, string How, string[] Words)> {
            [RackStep.Explore] = (RackDiagram.None, "WASD", new[] { "WASD" }),
            [RackStep.Inspect] = (RackDiagram.None, "E  Inspect", new[] { "Press E" }),
            [RackStep.Return] = (RackDiagram.None, RackCoach.ReturnLabel, new[] { RackCoach.ReturnLabel }),
            [RackStep.Crop] = (RackDiagram.CropForm, "C  Blue can", new[] { "Crop Tree", "crown", "straight, tall stem", "fork" }),
            [RackStep.Competitors] = (RackDiagram.Competitors, "X  Orange can", new[] { "crowd", "deeper the red", "stronger", "lighter, softer red", "weaker competitor" }),
            [RackStep.Habitat] = (RackDiagram.Habitat, "H  White can", new[] { "wildlife", "holes", "dead branches" }),
            [RackStep.Review] = (RackDiagram.None, RackCoach.ReturnLabel, new[] { RackCoach.ReturnHow, "nothing has been cut" }),
            [RackStep.Tablet] = (RackDiagram.HalfMap, "T  Raise", new[] { "Field Tablet", "first half", "dashed gold" }),
            [RackStep.TabletInspect] = (RackDiagram.HalfMap, "Click a tree", new[] { "dashed gold outline", "Click a tree inside it" }),
            [RackStep.Free] = (RackDiagram.None, "Left-click", new[] { "no tutorial goal" }),
            [RackStep.HalfCrop] = (RackDiagram.CropForm, "C  Blue can", new[] { "straight stem", "full crown", "Crop Candidates", "5 to 7 metres" }),
            [RackStep.HalfRival] = (RackDiagram.Competitors, "X  Orange can", new[] { "Tree S1", "deeper the red", "stronger", "lighter, softer red" }),
            [RackStep.HalfFix] = (RackDiagram.Competitors, "X  Orange can", new[] { "Tree F2", "red-ringed", "one or two", "or leave it as it is" }),
            [RackStep.HalfHabitat] = (RackDiagram.Habitat, "H  White can", new[] { "Habitat Tree", "wildlife" }),
            [RackStep.FirstInspect] = (RackDiagram.CropForm, "E  Inspect", new[] { "Find Tree S1", "The Woodland Map suggests Rack 1 · Tree S1", "gold ring", "Tree R1" }),
            [RackStep.FirstCrop] = (RackDiagram.CropForm, "C  Blue can", new[] { "Tree S1", "crowded", "room to grow", "nothing is cut" }),
            [RackStep.FirstRival] = (RackDiagram.Competitors, "X  Orange can", new[] { "Tree S1", "Tree R1", "Tree R2", "One competitor is enough", "deeper the red" }),
            [RackStep.HabitatInspect] = (RackDiagram.Habitat, "E  Inspect", new[] { "Find Tree H1", "wildlife" }),
            [RackStep.HabitatMark] = (RackDiagram.Habitat, "H  White can", new[] { "Tree H1", "wildlife structure", "does not need releasing" }),
            [RackStep.OwnCrop] = (RackDiagram.CropForm, "L  Lens", new[] { "Press L", "straight stem", "strong upper crown", "about 10 to 12 metres", "one or two upper-canopy competitors" }),
            [RackStep.OwnRival] = (RackDiagram.Competitors, "X  Orange can", new[] { "Tree C7", "one or two of its competitors", "deeper the red" }),
        };
        Assert.That(expected.Keys, Is.EquivalentTo(Enum.GetValues(typeof(RackStep))), "every step is covered");
        var titles = new HashSet<string>();
        foreach (var (step, want) in expected)
        {
            var guide = GuideFor(step);
            Assert.That(guide.Copy + guide.Title + string.Join(" ", guide.Checks), Does.Not.Contain("rival").IgnoreCase, $"{step}");
            Assert.That(guide.Diagram, Is.EqualTo(want.Diagram), $"{step} drawing");
            Assert.That(guide.How, Does.Contain(want.How), $"{step} keys");
            foreach (var word in want.Words) Assert.That(guide.Copy + guide.Title, Does.Contain(word), $"{step}");
            Assert.That(titles.Add(guide.Title), Is.True, $"{step} has its own title, not another step's");
            // The Crop Tree lesson belongs to the Crop steps only.
            if (step is not (RackStep.Crop or RackStep.HalfCrop))
                Assert.That(guide.Copy, Does.Not.Contain("A Crop Tree is one you keep").And.Not.Contain("straight, tall stem"), $"{step}");
            // The off-topic Crop note text is gone from every step.
            Assert.That(guide.Copy, Does.Not.Contain("blue mark").And.Not.Contain("on the bark").And.Not.Contain("rack map"), $"{step}");
            foreach (var old in OldNestedLabels) Assert.That(guide.Copy, Does.Not.Contain(old));
        }
        // The competitor ring words never mention ticks: the floor rings no longer have any.
        foreach (var step in new[] { RackStep.Competitors, RackStep.HalfRival, RackStep.HalfFix })
            Assert.That(GuideFor(step).Copy, Does.Not.Contain("tick"), $"{step}");
    }

    // The key next to the competitor drawing uses the very colours the floor rings use, strongest first.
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

    // The opening walk is crowns and stems, the Crop Tree, its competitors and a Habitat Tree, then
    // the way back. The Field Tablet is never one of its steps, raised or not.
    [Test]
    public void TheOpeningWalkCompletesWithoutATabletStep()
    {
        var goal = new RackCounts(1, 1, 2);
        var path = new[] { (new RackCounts(0, 0, 0), RackStep.Crop), (new RackCounts(1, 0, 0), RackStep.Competitors),
            (new RackCounts(1, 0, 1), RackStep.Competitors), (new RackCounts(1, 0, 2), RackStep.Habitat), (new RackCounts(1, 1, 2), RackStep.Review) };
        foreach (bool raised in new[] { false, true })
        {
            var tutorial = new RackTutorial();
            foreach (var (progress, want) in path)
            {
                tutorial.ObserveTablet(progress.Crop >= 1 && progress.Fell >= 2 && progress.Habitat >= 1, raised);
                var step = tutorial.Step(true, progress, goal, raised);
                Assert.That(step, Is.EqualTo(want), $"raised {raised}");
                Assert.That(step, Is.Not.EqualTo(RackStep.Tablet).And.Not.EqualTo(RackStep.TabletInspect));
            }
        }
        var review = RackCoach.Build(RackStep.Review, goal, goal, null, false, Name, _ => "", default);
        Assert.That(review.Ready, Is.True);
        Assert.That(review.Copy, Does.Contain(RackCoach.ReturnHow).And.Not.Contain("tablet").And.Not.Contain("Tablet"));
        Assert.That(RackWalkHud.ObjectiveLine(true, RackStep.Review, false, true), Does.Contain("Esc → " + RackCoach.ReturnLabel));
        foreach (var step in new[] { RackStep.Crop, RackStep.Competitors, RackStep.Habitat })
            Assert.That(RackCoach.Build(step, default, goal, null, false, Name, _ => "", default).Copy, Does.Not.Contain("Tablet"), $"{step}");
    }

    // The second-half walk opens with the tablet: raise it, then click a tree inside the half still to
    // mark. Only that click counts; time with the tablet raised or a click elsewhere does not.
    [Test]
    public void TheSecondHalfWalkNeedsAnActiveTabletCheckBeforeItCompletes()
    {
        var fresh = Half();
        // Repair round (N-3): this half already has its own Habitat Tree, so the only thing left is the tablet job.
        var done = Half(r => { r.Marked = 4; r.FirstCount = 4; r.Complete = true; r.Changed = 9; r.HalfHabitat = true; });
        var tutorial = new RackTutorial();
        Assert.That(tutorial.Step(fresh, false), Is.EqualTo(RackStep.Tablet));
        Assert.That(tutorial.Step(fresh, true), Is.EqualTo(RackStep.TabletInspect));
        for (int frame = 0; frame < 600; frame++) tutorial.ObserveTablet(false, true);
        tutorial.ObserveTabletPick(true, insideSection: false);
        Assert.That(tutorial.Step(fresh, true), Is.EqualTo(RackStep.TabletInspect), "a long look or a click elsewhere is not the job");
        Assert.That(tutorial.Step(done, false), Is.EqualTo(RackStep.Tablet), "finished marks still wait for the tablet job");
        Assert.That(tutorial.Step(done, true), Is.Not.EqualTo(RackStep.Review));
        tutorial.ObserveTabletPick(true, insideSection: true);
        Assert.That(tutorial.Step(fresh, false), Is.EqualTo(RackStep.HalfCrop));
        Assert.That(tutorial.Step(done, false), Is.EqualTo(RackStep.HalfHabitat).Or.EqualTo(RackStep.Review));
        // The tablet step's panel shows the rack from above and the bar names the T key.
        Assert.That(GuideFor(RackStep.Tablet).Diagram, Is.EqualTo(RackDiagram.HalfMap));
        Assert.That(RackWalkHud.ObjectiveLine(true, RackStep.Tablet, true), Does.Contain("Press T"));
        Assert.That(RackWalkHud.Captions(RackDiagram.HalfMap).right, Does.Contain("still to mark"));
    }

    // Repair round, B-1: on a walk without a lesson (free marking in an ordinary woodland, or a
    // look-only walk) the guide panel still folds to the [M] pill and opens again, with M or with its
    // own button. Hiding the HUD with R takes such a panel away too, open or folded.
    [Test]
    public void WithoutALessonThePanelStillFoldsAndTheHiddenHudTakesItAway()
    {
        foreach (bool marking in new[] { true, false })
        {
            string walk = marking ? "free marking" : "look-only";
            var root = new VisualElement();
            var hud = new RackWalkHud(root);
            var display = new RackDisplay();
            var guide = root.Q("walk-guide");
            var step = marking ? RackStep.Free : RackStep.Explore;
            RackHudState Now() => State(step, display, teaching: false, marking: marking);
            display.FollowStep(step);
            hud.Render(Now());
            Assert.That(Shown(guide), Is.True, walk);
            var fold = guide.Q<Button>();
            Assert.That(Shown(fold), Is.True, $"{walk}: the panel has its own button");
            Assert.That(fold.text, Is.EqualTo(RackWalkHud.HideGuide), walk);

            Assert.That(RackKeys.TogglePanel(display, teaching: false), Is.True, $"{walk}: M folds the panel");
            hud.Render(Now());
            Assert.That(Shown(guide) && guide.ClassListContains("guide-collapsed"), Is.True, $"{walk}: the pill");
            Assert.That(Shown(fold) && fold.text == RackWalkHud.ShowGuide, Is.True, walk);
            Assert.That(Shown(guide.Q(className: "guide-body")), Is.False, walk);
            Assert.That(RackKeys.TogglePanel(display, teaching: false), Is.True);
            hud.Render(Now());
            Assert.That(guide.ClassListContains("guide-collapsed"), Is.False, $"{walk}: M opens it again");
            Assert.That(fold.text, Is.EqualTo(RackWalkHud.HideGuide));

            // R to Hidden: nothing of the panel is left behind, open or folded.
            display.CycleHud();
            display.CycleHud();
            Assert.That(display.Hud, Is.EqualTo(FootHud.Hidden));
            foreach (bool folded in new[] { false, true })
            {
                display.Collapsed = folded;
                hud.Render(Now());
                Assert.That(Shown(guide), Is.False, $"{walk}: Hidden HUD, folded {folded}");
            }
            Assert.That(RackKeys.TogglePanel(display, teaching: false), Is.False, $"{walk}: nothing on screen to fold");
            display.CycleHud();
            display.Collapsed = false;
            hud.Render(Now());
            Assert.That(Shown(guide), Is.True, $"{walk}: the panel comes back with the HUD");
        }

        // A lesson walk keeps what it did before: the guide stays up when the HUD is Hidden, and M still folds it.
        var lessonRoot = new VisualElement();
        var lessonHud = new RackWalkHud(lessonRoot);
        var lesson = new RackDisplay();
        lesson.CycleHud();
        lesson.CycleHud();
        lesson.FollowStep(RackStep.Crop);
        lessonHud.Render(State(RackStep.Crop, lesson));
        Assert.That(Shown(lessonRoot.Q("walk-guide")), Is.True);
        Assert.That(RackKeys.TogglePanel(lesson, teaching: true), Is.True);
        lessonHud.Render(State(RackStep.Crop, lesson));
        Assert.That(lessonRoot.Q("walk-guide").ClassListContains("guide-collapsed"), Is.True);
    }

    // Repair round, N-1: the floating notice is hidden while the tablet is up (it would sit behind
    // the tablet), so a notice that arrives then, such as a click outside the dashed outline, is
    // written in the guide panel, which the tablet always stays clear of.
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
    public void LowerPromptOutlastsTheTabletPick()
    {
        var tutorial = new RackTutorial();
        var display = new RackDisplay();
        var half = new RackHalfReport { Target = 1 };
        string Hint(bool raised) => RackWalkHud.GuideHint(State(tutorial.Step(half, raised), display, raised));
        Assert.That(Hint(true), Is.EqualTo("Press T to lower the tablet"));
        tutorial.ObserveTabletPick(true, true);
        Assert.That(tutorial.Oriented, Is.True);
        Assert.That(Hint(true), Is.EqualTo("Press T to lower the tablet"));
        Assert.That(Hint(false), Does.Not.Contain("lower the tablet"));
    }

    // Repair round, N-2: a player who finished marking first meets the tablet as a final check, so
    // nothing on the panel talks about the half "still to mark" or planning where to walk.
    [Test]
    public void AFinisherMeetsTheTabletAsAFinalCheck()
    {
        var done = Half(r => { r.Marked = 4; r.FirstCount = 4; r.Complete = true; r.Changed = 9; r.HalfHabitat = true; });
        foreach (var step in new[] { RackStep.Tablet, RackStep.TabletInspect })
        {
            var guide = RackCoach.Build(step, default, new RackCounts(4, 0, 4), done, true, Name, _ => "", Rect.MinMaxRect(0, 0, 20, 20));
            Assert.That(guide.Ready, Is.True);
            foreach (var text in new[] { guide.Title, guide.Copy, guide.How })
                Assert.That(text, Does.Not.Contain("still to mark").And.Not.Contain("plan where to walk").And.Not.Contain("Before you mark"), $"{step}");
            // The drawing's captions, as the panel shows them on foot.
            var root = new VisualElement();
            var hud = new RackWalkHud(root);
            hud.Render(State(step, new RackDisplay(), guide: guide));
            var captions = root.Q(className: "guide-captions").Query<Label>().ToList().Select(l => l.text).ToList();
            Assert.That(captions, Has.None.Contains("still to mark"), $"{step}");
            Assert.That(string.Join(" ", captions), Does.Contain("half you marked"), $"{step}");
        }
        Assert.That(GuideFor(RackStep.TabletInspect).Title, Is.EqualTo("Find the half still to mark"), "before marking, unchanged");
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
        // On the tablet the halo ring is the Crop Tree's whole marker: no dark chip inside it.
        Assert.That(RackTablet.Chipped("CropTree"), Is.False);
        Assert.That(RackTablet.Chipped("HabitatTree") && RackTablet.Chipped("PendingFell"), Is.True);
    }
}
