using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using NUnit.Framework;
using UnityEngine;

// The second half of Rack 1, the second-half walk's tablet job, M and Esc, and the Woodland Map wording.
public sealed class RackHalfTests
{
    const float Middle = 20;
    const int Target = 4;

    // A 40 m rack. The first half (z 20 to 40) holds the Woodland Map marks: four Crop Trees,
    // a ranked rival of each marked to fell, and the lesson's Habitat Tree. The second half
    // (z below 20) is untouched, with six candidate Crop Trees, their rivals and two spare trees.
    sealed class Rack
    {
        public readonly Dictionary<string, (float z, string mark, bool living)> Trees = new();
        public readonly Dictionary<string, IReadOnlyList<string>> Rivals = new();
        public RackHalfBaseline Start;

        public Rack()
        {
            for (int i = 1; i <= 4; i++)
            {
                Trees["F" + i] = (25 + i, "CropTree", true);
                Trees["FR" + i] = (25 + i, "PendingFell", true);
                Rivals["F" + i] = new[] { "FR" + i, "S" + i };
            }
            Trees[RackHalf.LessonHabitatTree] = (30, "HabitatTree", true);
            for (int i = 1; i <= 6; i++)
            {
                Trees["S" + i] = (2 * i, "", true);
                Trees["SR" + i] = (2 * i + 1, "", true);
            }
            Trees["X1"] = (15, "", true);
            Trees["X2"] = (16, "", true);
            Start = Begin();
        }

        public RackHalfBaseline Begin() => RackHalfBaseline.Of(List());

        public List<RackHalfTree> List() =>
            Trees.Select(p => new RackHalfTree(p.Key, p.Value.z, p.Value.living, p.Value.mark)).ToList();

        public void Mark(string id, string mark) => Trees[id] = (Trees[id].z, mark, Trees[id].living);

        // Ranked rivals for a new Crop Tree arrive with the next matching snapshot.
        public void RankRivals(string crop) => Rivals[crop] = new[] { "SR" + crop.Substring(1), "X2" };

        public void Release(string crop)
        {
            Mark(crop, "CropTree");
            RankRivals(crop);
            Mark("SR" + crop.Substring(1), "PendingFell");
        }

        public RackHalfReport Report(bool approved = false) => RackHalf.Evaluate(List(), Start, Rivals, Middle, Target, approved);
    }

    static string Name(string id) => "Rack 1 · Tree " + id;

    // A tutorial whose second-half tablet job is already done, so the guide follows the marks.
    static RackTutorial Oriented()
    {
        var tutorial = new RackTutorial();
        tutorial.ObserveTabletPick(raised: true, insideSection: true);
        return tutorial;
    }

    static RackGuide Guide(RackTutorial tutorial, Rack rack, bool raised = false)
    {
        var report = rack.Report();
        return RackCoach.Build(tutorial.Step(report, raised), default, new RackCounts(Target, 0, Target), report, true, Name,
            id => rack.Trees[id].mark, Rect.MinMaxRect(0, 0, 20, Middle));
    }

    [Test]
    public void FourNewReleasedCropTreesInTheSecondHalfPass()
    {
        var rack = new Rack();
        var tutorial = Oriented();
        Assert.That(rack.Report().Complete, Is.False);
        Assert.That(tutorial.Step(rack.Report(), false), Is.EqualTo(RackStep.HalfCrop));
        for (int i = 1; i <= 3; i++) rack.Release("S" + i);
        Assert.That(rack.Report().Marked, Is.EqualTo(3));
        Assert.That(rack.Report().Complete, Is.False, "three is not four");
        Assert.That(Guide(tutorial, rack).Checks[0], Does.Contain("3/4"));
        rack.Release("S4");
        var report = rack.Report();
        Assert.That(report.Marked, Is.EqualTo(4));
        Assert.That(report.Complete, Is.True);
        Assert.That(Guide(tutorial, rack).Ready, Is.True);
        Assert.That(rack.Report(approved: true).Complete, Is.False, "an approved plan cannot be drafted");
    }

    [Test]
    public void ObjectiveCountsAloneNeverMakeTheHalfComplete()
    {
        // Four new Crop Trees and four new fells: the objective's completeAt would say done.
        var rack = new Rack();
        foreach (var id in new[] { "S1", "S2" }) rack.Release(id);
        rack.Mark("X1", "CropTree");
        rack.Mark("X2", "CropTree");
        rack.Mark("SR5", "PendingFell");
        rack.Mark("SR6", "PendingFell");
        var report = rack.Report();
        Assert.That(report.Complete, Is.False);
        Assert.That(report.Unpaired, Is.EquivalentTo(new[] { "X1", "X2" }));
        Assert.That(report.StrayFells, Is.EquivalentTo(new[] { "SR5", "SR6" }));
        var guide = Guide(new RackTutorial(), rack);
        Assert.That(guide.Ready, Is.False);
        Assert.That(guide.Step, Is.EqualTo(RackStep.HalfRival));
        Assert.That(guide.Copy, Does.Contain("crowd").And.Contain("free no tree"));
    }

    [Test]
    public void ACropTreeInTheWrongHalfDoesNotCount()
    {
        var rack = new Rack();
        for (int i = 1; i <= 3; i++) rack.Release("S" + i);
        rack.Trees["W"] = (35, "CropTree", true);
        rack.Trees["WR"] = (36, "PendingFell", true);
        rack.Rivals["W"] = new[] { "WR" };
        var report = rack.Report();
        Assert.That(report.WrongHalf, Is.EqualTo(new[] { "W" }));
        Assert.That(report.Marked, Is.EqualTo(3));
        Assert.That(report.Complete, Is.False);
        Assert.That(Guide(new RackTutorial(), rack).Copy, Does.Contain("Tree W is in the first half"));
    }

    [Test]
    public void TheGuideNamesTheCropTreeThatStillLacksARival()
    {
        var rack = new Rack();
        for (int i = 1; i <= 3; i++) rack.Release("S" + i);
        rack.Mark("S4", "CropTree");
        Assert.That(rack.Report().AwaitingRivals, Is.EqualTo(new[] { "S4" }), "no rival list yet");
        Assert.That(Guide(new RackTutorial(), rack).Copy, Does.Contain("still ranking"));
        rack.RankRivals("S4");
        var guide = Guide(new RackTutorial(), rack);
        Assert.That(guide.Step, Is.EqualTo(RackStep.HalfRival));
        Assert.That(guide.Title, Is.EqualTo("Give Rack 1 · Tree S4 room to grow"));
        Assert.That(guide.Copy, Does.Contain("light"));
        Assert.That(RackCoach.Kind(guide.Step, null), Is.EqualTo("PendingFell"));
        rack.Mark("SR4", "PendingFell");
        Assert.That(rack.Report().Complete, Is.True);
    }

    [Test]
    public void MarksFromBeforeTheWalkDoNotCountAsNew()
    {
        var rack = new Rack();
        for (int i = 1; i <= 4; i++) rack.Release("S" + i);
        rack.Start = rack.Begin();
        var report = rack.Report();
        Assert.That(report.Marked, Is.Zero);
        Assert.That(report.Complete, Is.False);
        Assert.That(report.OldUnpaired, Is.Empty, "the old marks still have their rivals");
        // A new rival for an old Crop Tree does not make it new.
        rack.Mark("SR5", "PendingFell");
        rack.Rivals["S1"] = new[] { "SR1", "SR5" };
        Assert.That(rack.Report().Marked, Is.Zero);
    }

    [Test]
    public void ClearingAnOldRivalOrTheHabitatTreeIsShownAndRepaired()
    {
        var rack = new Rack();
        for (int i = 1; i <= 4; i++) rack.Release("S" + i);
        rack.Mark("FR2", "");
        var report = rack.Report();
        Assert.That(report.OldUnpaired, Is.EqualTo(new[] { "F2" }));
        Assert.That(report.Complete, Is.False);
        var guide = Guide(new RackTutorial(), rack);
        Assert.That(guide.Step, Is.EqualTo(RackStep.HalfFix));
        Assert.That(guide.Title, Does.Contain("Tree F2"));
        rack.Mark("FR2", "PendingFell");
        rack.Mark(RackHalf.LessonHabitatTree, "PendingFell");
        report = rack.Report();
        Assert.That(report.ClearedHabitat, Is.EqualTo(new[] { RackHalf.LessonHabitatTree }));
        Assert.That(report.Complete, Is.False);
        guide = Guide(new RackTutorial(), rack);
        Assert.That(guide.Title, Is.EqualTo("Protect your Habitat Tree again"));
        Assert.That(guide.Copy, Does.Contain("orange slashes first"));
        Assert.That(guide.Done[1], Is.False);
        Assert.That(RackCoach.Kind(guide.Step, report), Is.EqualTo("HabitatTree"));
        rack.Mark(RackHalf.LessonHabitatTree, "HabitatTree");
        Assert.That(rack.Report().Complete, Is.True);
    }

    [Test]
    public void OnlyTheWoodlandMapsHabitatTreeCounts()
    {
        // checks.js rack1Habitat asks for MA-A-0122 by name. Another first-half Habitat Tree
        // being cleared must not hold the guide back while the Woodland Map moves on.
        var rack = new Rack();
        rack.Trees["H"] = (33, "HabitatTree", true);
        rack.Start = rack.Begin();
        for (int i = 1; i <= 4; i++) rack.Release("S" + i);
        rack.Mark("H", "");
        Assert.That(rack.Report().ClearedHabitat, Is.Empty);
        Assert.That(rack.Report().Complete, Is.True);
        // A rack without the lesson tree can never pass on the Woodland Map, so never here.
        rack.Trees.Remove(RackHalf.LessonHabitatTree);
        Assert.That(rack.Report().HabitatUnknown, Is.True);
        Assert.That(rack.Report().Complete, Is.False);
    }

    [Test]
    public void TheSecondHalfHabitatTreeIsAskedForButNeverTrapsThePlayer()
    {
        var rack = new Rack();
        for (int i = 1; i <= 4; i++) rack.Release("S" + i);
        var tutorial = Oriented();
        var report = rack.Report();
        Assert.That(report.Complete && report.HabitatAvailable && !report.HalfHabitat, Is.True);
        var guide = Guide(tutorial, rack);
        Assert.That(guide.Step, Is.EqualTo(RackStep.HalfHabitat));
        Assert.That(guide.Ready, Is.True, "the Woodland Map check already passes");
        Assert.That(guide.Copy, Does.Contain("already passes").And.Contain("press T"));
        // Deliberate change (round 3): the tablet job is already done on this walk, so raising the
        // tablet again moves straight on to finishing, with or without the extra Habitat Tree.
        Assert.That(tutorial.Step(report, raised: true), Is.EqualTo(RackStep.Review));
        tutorial.ObserveTablet(true, true);
        Assert.That(tutorial.Step(report, raised: false), Is.EqualTo(RackStep.Review));

        // With no unmarked living tree left in the half, the request is dropped and explained.
        var full = new Rack();
        for (int i = 1; i <= 4; i++) full.Release("S" + i);
        foreach (var id in full.Trees.Keys.ToList())
            if (full.Trees[id].z < Middle && full.Trees[id].mark == "") full.Mark(id, "PendingFell");
        report = full.Report();
        Assert.That(report.Complete, Is.True);
        Assert.That(report.HabitatAvailable, Is.False);
        guide = Guide(Oriented(), full);
        Assert.That(guide.Step, Is.EqualTo(RackStep.Review));
        Assert.That(guide.Done[2], Is.True);
        // A player who finished before the tablet job is asked for it, and told no Habitat Tree is left.
        guide = Guide(new RackTutorial(), full);
        Assert.That(guide.Step, Is.EqualTo(RackStep.Tablet));
        Assert.That(guide.Copy, Does.Contain("finish without one"));

        rack.Mark("X1", "HabitatTree");
        Assert.That(rack.Report().HalfHabitat, Is.True);
        Assert.That(Guide(Oriented(), rack).Step, Is.EqualTo(RackStep.Review));
    }

    [Test]
    public void ADeadCropTreeBlocksTheHalf()
    {
        // A fifth first-half Crop Tree keeps four living there, so only the dead one can block.
        var rack = new Rack();
        rack.Trees["F5"] = (36, "CropTree", true);
        rack.Trees["FR5"] = (37, "PendingFell", true);
        rack.Rivals["F5"] = new[] { "FR5" };
        rack.Start = rack.Begin();
        for (int i = 1; i <= 4; i++) rack.Release("S" + i);
        Assert.That(rack.Report().Complete, Is.True);
        rack.Trees["F1"] = (rack.Trees["F1"].z, "CropTree", false);
        var report = rack.Report();
        Assert.That(report.DeadCrop, Is.True);
        Assert.That(report.FirstCount, Is.EqualTo(4));
        Assert.That(report.Complete, Is.False, "the Woodland Map counts every marked Crop Tree, and a dead one never passes");
    }

    // Deliberate change (round 3): the Field Tablet lesson moved from the opening walk to the start
    // of the second-half walk, and it needs an active use (a tree clicked inside the half still to
    // mark), never a timer. This replaces TabletOrderIsOpenThenInspectThenReturn.
    [Test]
    public void TheSecondHalfWalkOpensWithTheTabletJob()
    {
        var rack = new Rack();
        var tutorial = new RackTutorial();
        Assert.That(rack.Report().Changed, Is.Zero);
        Assert.That(tutorial.Step(rack.Report(), raised: false), Is.EqualTo(RackStep.Tablet));
        Assert.That(tutorial.Step(rack.Report(), raised: true), Is.EqualTo(RackStep.TabletInspect));
        // Holding the tablet up, pointing, or clicking outside the half does not count.
        tutorial.ObserveTablet(marksDone: false, raised: true);
        tutorial.ObserveTabletPick(raised: true, insideSection: false);
        Assert.That(tutorial.Oriented, Is.False);
        Assert.That(tutorial.Step(rack.Report(), raised: true), Is.EqualTo(RackStep.TabletInspect));
        // A click that arrives once the tablet is down does not count either.
        tutorial.ObserveTabletPick(raised: false, insideSection: true);
        Assert.That(tutorial.Oriented, Is.False);
        tutorial.ObserveTabletPick(raised: true, insideSection: true);
        Assert.That(tutorial.Oriented, Is.True);
        Assert.That(tutorial.Step(rack.Report(), raised: true), Is.EqualTo(RackStep.HalfCrop));
        Assert.That(tutorial.Step(rack.Report(), raised: false), Is.EqualTo(RackStep.HalfCrop));

        var (openTitle, openCopy) = RackCoach.Text(RackStep.Tablet, rack.Report(), true, Name, _ => "");
        var (inspectTitle, inspectCopy) = RackCoach.Text(RackStep.TabletInspect, rack.Report(), true, Name, _ => "");
        var (returnTitle, returnCopy) = RackCoach.Text(RackStep.Review, rack.Report(), true, Name, _ => "");
        Assert.That(openTitle, Is.EqualTo("Raise your Field Tablet [T]"));
        Assert.That(openCopy, Does.Contain("first half").And.Contain("dashed gold"));
        Assert.That(inspectCopy, Does.Contain("Crop Trees").And.Contain("Habitat Trees").And.Contain("planned removals").And.Contain("Click a tree inside it"));
        Assert.That(returnCopy, Does.Contain("Esc, then choose Return to Woodland Map"));
        foreach (var text in new[] { openTitle, openCopy, inspectTitle, inspectCopy, returnTitle, returnCopy })
            Assert.That(text, Does.Not.Contain(" or press Esc"));
    }

    // Marking is never locked behind the tablet job, and a player who finishes the marks first is
    // asked for it before the way back is offered.
    [Test]
    public void TheTabletJobNeverLocksMarkingAndComesBeforeTheReturn()
    {
        var rack = new Rack();
        var tutorial = new RackTutorial();
        rack.Mark("S1", "CropTree");
        rack.RankRivals("S1");
        Assert.That(rack.Report().Changed, Is.EqualTo(1));
        Assert.That(tutorial.Step(rack.Report(), false), Is.EqualTo(RackStep.HalfRival), "a mark before the tablet job is followed");
        rack.Mark("S1", "");
        Assert.That(tutorial.Step(rack.Report(), false), Is.EqualTo(RackStep.Tablet), "back to the start, the job leads again");
        // Clearing a starting mark is a change too, so the guide follows the marks rather than the tablet.
        rack.Mark("FR2", "");
        Assert.That(rack.Report().OldUnpaired, Is.EqualTo(new[] { "F2" }));
        Assert.That(tutorial.Step(rack.Report(), false), Is.EqualTo(RackStep.HalfCrop));
        rack.Mark("FR2", "PendingFell");
        for (int i = 1; i <= 4; i++) rack.Release("S" + i);
        var report = rack.Report();
        Assert.That(report.Complete, Is.True);
        // Repair round (N-3): the optional second-half Habitat Tree is asked for first, once.
        Assert.That(Guide(tutorial, rack).Step, Is.EqualTo(RackStep.HalfHabitat));
        rack.Mark("X1", "HabitatTree");
        report = rack.Report();
        Assert.That(report.Complete && report.HalfHabitat, Is.True);
        var guide = Guide(tutorial, rack);
        Assert.That(guide.Step, Is.EqualTo(RackStep.Tablet));
        Assert.That(guide.Ready, Is.True, "the guide and the Woodland Map agree the half is done");
        Assert.That(guide.Title, Is.EqualTo("Check the half on your Field Tablet"));
        Assert.That(RackWalkHud.ObjectiveLine(true, guide.Step, true, guide.Ready), Does.Not.Contain("Return").And.Not.Contain("Esc"));
        Assert.That(tutorial.Step(report, raised: true), Is.EqualTo(RackStep.TabletInspect));
        tutorial.ObserveTablet(report.Complete, raised: true);
        Assert.That(tutorial.Step(report, raised: false), Is.EqualTo(RackStep.Tablet), "raising alone is not the job");
        tutorial.ObserveTabletPick(raised: true, insideSection: true);
        Assert.That(tutorial.Step(report, raised: false), Is.EqualTo(RackStep.Review));
        Assert.That(RackWalkHud.ObjectiveLine(true, RackStep.Review, true, true), Does.Contain(RackCoach.ReturnLabel));
    }

    // Repair round (N-3): a player who marks the whole half before the tablet job is still asked once
    // for a second-half Habitat Tree, before the tablet check, as on the walk before this round. It
    // stays optional: raising the tablet moves on, and it never comes back to block the return.
    [Test]
    public void AFinisherIsAskedOnceForTheHalfHabitatTreeBeforeTheTabletCheck()
    {
        var rack = new Rack();
        var tutorial = new RackTutorial();
        for (int i = 1; i <= 4; i++) rack.Release("S" + i);
        var report = rack.Report();
        Assert.That(report.Complete && report.HabitatAvailable && !report.HalfHabitat && report.Changed > 0, Is.True);
        var guide = Guide(tutorial, rack);
        Assert.That(guide.Step, Is.EqualTo(RackStep.HalfHabitat), "asked for before the tablet check");
        Assert.That(guide.Copy, Does.Contain("press T"), "and told how to go on without it");
        Assert.That(RackWalkHud.ObjectiveLine(true, guide.Step, true, guide.Ready), Does.Not.Contain("Return").And.Not.Contain("Esc"));
        // Raising the tablet skips the request and goes to the check; the return follows the pick.
        tutorial.ObserveTablet(report.Complete, raised: true);
        Assert.That(tutorial.Step(report, raised: true), Is.EqualTo(RackStep.TabletInspect));
        Assert.That(tutorial.Step(report, raised: false), Is.EqualTo(RackStep.Tablet), "lowered without a pick: the check, never the request again");
        tutorial.ObserveTabletPick(raised: true, insideSection: true);
        Assert.That(tutorial.Step(report, raised: true), Is.EqualTo(RackStep.Review));
        Assert.That(tutorial.Step(report, raised: false), Is.EqualTo(RackStep.Review));
    }

    [Test]
    public void FreeMarkingWithoutAnObjectiveHasNoTargets()
    {
        var tutorial = new RackTutorial();
        Assert.That(tutorial.Step(true, new RackCounts(3, 0, 1), null, false), Is.EqualTo(RackStep.Free));
        var guide = RackCoach.Build(RackStep.Free, new RackCounts(3, 0, 1), null, null, false, Name, _ => "", default);
        Assert.That(guide.Checks, Is.EqualTo(new[] { "Crop  3", "Habitat  0", "Fell  1" }));
        Assert.That(guide.Ready, Is.False);
        Assert.That(guide.HasSection, Is.False);
        // The objective's own targets replace the old fixed one, one and two.
        var pocket = RackCoach.Build(RackStep.Review, new RackCounts(1, 1, 1), new RackCounts(1, 1, 1), null, false, Name, _ => "", default);
        Assert.That(pocket.Ready, Is.True);
        Assert.That(pocket.Checks[2], Is.EqualTo("Competitors  1/1"));
        // Deliberate change (round 3): no tablet step on the opening walk.
        Assert.That(tutorial.Step(true, new RackCounts(1, 1, 1), new RackCounts(1, 1, 1), false), Is.EqualTo(RackStep.Review));
    }

    // Deliberate change (round 3): the "[M] Show me more" note is gone. M now folds and opens the
    // guide panel, and the panel never takes an Esc. This replaces MTogglesTheNoteAndEscClosesItBeforePausing.
    // Repair round (B-1): M works on walks without a lesson too; it used to do nothing there.
    [Test]
    public void MTogglesThePanelAndEscNeverStopsAtIt()
    {
        var display = new RackDisplay();
        Assert.That(display.Collapsed, Is.False, "open by default");
        Assert.That(RackKeys.TogglePanel(display, teaching: false), Is.True);
        Assert.That(display.Collapsed, Is.True, "no lesson: M still folds the panel");
        Assert.That(RackKeys.TogglePanel(display, teaching: false), Is.True);
        Assert.That(display.Collapsed, Is.False, "and opens it again");
        Assert.That(RackKeys.TogglePanel(display, teaching: true), Is.True);
        Assert.That(display.Collapsed, Is.True);
        Assert.That(RackKeys.TogglePanel(display, teaching: true), Is.True);
        Assert.That(display.Collapsed, Is.False, "M opens it again");
        // Toggling the panel keeps a locked, sprayable walk exactly as it was.
        Assert.That(RackGestures.CanSpray(true, true, true, false, false, display.Raised), Is.True);

        // Open or folded, on foot or with the tablet up, Esc pauses at once. Only an inspection closes first.
        foreach (bool folded in new[] { false, true })
        {
            display.Collapsed = folded;
            Assert.That(RackKeys.Escape(false), Is.EqualTo(RackEscape.Pause), $"folded {folded}");
        }
        Assert.That(RackKeys.Escape(true), Is.EqualTo(RackEscape.CloseInspection));
        display.Toggle();
        Assert.That(RackKeys.Escape(false), Is.EqualTo(RackEscape.Pause));
    }

    [Test]
    public void GuideTextSaysWoodlandMapNeverManagement()
    {
        var rack = new Rack();
        var reports = new List<RackHalfReport> { rack.Report() };
        rack.Mark("FR1", "");
        rack.Mark(RackHalf.LessonHabitatTree, "CropTree");
        rack.Trees["W"] = (35, "CropTree", true);
        rack.Mark("X1", "PendingFell");
        reports.Add(rack.Report());
        rack.Mark("S1", "CropTree");
        reports.Add(rack.Report());
        foreach (RackStep step in Enum.GetValues(typeof(RackStep)))
            foreach (var report in reports)
            {
                if (step == RackStep.HalfRival && report.Unpaired.Count == 0) continue;
                var (title, copy) = RackCoach.Text(step, report, true, Name, id => rack.Trees.TryGetValue(id, out var t) ? t.mark : "");
                Assert.That(title + copy, Does.Not.Contain("Management"), step.ToString());
            }
    }

    // Scan the walk's code for any player-facing text that still says Management.
    [Test]
    public void NoWalkStringSaysManagement()
    {
        var files = Directory.GetFiles("Assets/ForestPrototype/Bridge", "*.cs")
            .Concat(Directory.GetFiles("Assets/ForestPrototype/UI", "StandaloneSessionMenu*.cs"));
        var allowed = new[] { "\"Management rack floor\"", "\"Management rack boundary\"" };
        var found = new List<string>();
        foreach (var file in files)
            foreach (var line in File.ReadAllLines(file))
            {
                string code = Regex.Replace(line, @"^\s*//.*$", "");
                foreach (Match literal in Regex.Matches(code, "\"(?:[^\"\\\\]|\\\\.)*\""))
                    if (literal.Value.Contains("Management") && !allowed.Contains(literal.Value))
                        found.Add(Path.GetFileName(file) + ": " + literal.Value);
            }
        Assert.That(found, Is.Empty);
        Assert.That(RackCoach.ReturnLabel, Is.EqualTo("Return to Woodland Map"));
    }

    [Test]
    public void AReturningWalkKeepsTheStepsFirstStartingMarks()
    {
        var start = new RackHalfBaseline(new[] { "F1", "F2" }, new[] { "H" }, new[] { "FR1" });
        string text = RackHalfMemory.Encode("session|rack-1|s1-replicate", start);
        var back = RackHalfMemory.Decode("session|rack-1|s1-replicate", text);
        Assert.That(back.Crop, Is.EquivalentTo(start.Crop));
        Assert.That(back.Habitat, Is.EquivalentTo(start.Habitat));
        Assert.That(back.Fell, Is.EquivalentTo(start.Fell));
        Assert.That(RackHalfMemory.Decode("other|rack-1|s1-replicate", text), Is.Null, "a new woodland starts again");
        Assert.That(RackHalfMemory.Decode("session|rack-1|s1-replicate", "not json"), Is.Null);

        // Through PlayerPrefs, as the walk uses it: the second walk of the step gets the first walk's start.
        string saved = PlayerPrefs.HasKey(RackHalfMemory.Key) ? PlayerPrefs.GetString(RackHalfMemory.Key) : null;
        try
        {
            PlayerPrefs.DeleteKey(RackHalfMemory.Key);
            var first = new Dictionary<string, string> { ["F1"] = "CropTree", ["S1"] = "" };
            var later = new Dictionary<string, string> { ["F1"] = "CropTree", ["S1"] = "CropTree" };
            Assert.That(RackHalfMemory.Recall("session|rack-1|s1-replicate", first).Crop, Is.EquivalentTo(new[] { "F1" }));
            Assert.That(RackHalfMemory.Recall("session|rack-1|s1-replicate", later).Crop, Is.EquivalentTo(new[] { "F1" }),
                "the returning walk counts S1 as new");
            Assert.That(RackHalfMemory.Recall("other|rack-1|s1-replicate", later).Crop, Is.EquivalentTo(new[] { "F1", "S1" }),
                "another woodland starts from its own marks");
        }
        finally
        {
            if (saved == null) PlayerPrefs.DeleteKey(RackHalfMemory.Key);
            else PlayerPrefs.SetString(RackHalfMemory.Key, saved);
            PlayerPrefs.Save();
        }
    }
}
