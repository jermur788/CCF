using System;
using System.Linq;
using Newtonsoft.Json.Linq;
using NUnit.Framework;

public sealed class RackHudTests
{
    [TestCase(false)]
    [TestCase(true)]
    public void ReticleFollowsCaptureAcrossAllHudsAndHolds(bool marking)
    {
        var display = new RackDisplay();
        foreach (FootHud hud in Enum.GetValues(typeof(FootHud)))
        {
            Assert.That(display.Hud, Is.EqualTo(hud));
            Assert.That(display.ShowReticle(false), Is.True);
            Assert.That(display.ShowReticle(true), Is.False);
            display.Toggle();
            foreach (TabletHold hold in Enum.GetValues(typeof(TabletHold)))
            {
                Assert.That(display.Hold, Is.EqualTo(hold));
                Assert.That(display.ShowReticle(false), Is.False);
                Assert.That(marking && RackGestures.CanSpray(true, true, true, false, false, display.Raised), Is.False);
                display.ToggleSize();
                display.CycleHold();
            }
            display.Toggle();
            Assert.That(display.ShowReticle(false), Is.True);
            display.CycleHud();
        }
    }

    [Test]
    public void ObserveNeedsMovementLookAndInspectionInOrder()
    {
        var guide = new RackTutorial();
        var draft = new RackCounts(1, 1, 2);
        guide.Observe(false, true, true);
        Assert.That(guide.Step(false, draft), Is.EqualTo(RackStep.Explore));
        guide.Observe(true, false, false);
        Assert.That(guide.Step(false, draft), Is.EqualTo(RackStep.Inspect));
        guide.Observe(false, false, true);
        Assert.That(guide.Step(false, draft), Is.EqualTo(RackStep.Return));
    }

    [Test]
    public void LiveGuideRewindsWithTheNetConfirmedProgress()
    {
        var guide = new RackTutorial();
        Assert.That(guide.Step(true, default), Is.EqualTo(RackStep.Crop));
        Assert.That(guide.Step(true, new RackCounts(1, 0, 0)), Is.EqualTo(RackStep.Competitors));
        Assert.That(guide.Step(true, new RackCounts(1, 1, 1)), Is.EqualTo(RackStep.Competitors));
        Assert.That(guide.Step(true, new RackCounts(1, 0, 2)), Is.EqualTo(RackStep.Habitat));
        // Deliberate change: finished marks now lead to the Field Tablet check, then Review.
        Assert.That(guide.Step(true, new RackCounts(1, 1, 2)), Is.EqualTo(RackStep.Tablet));
        Assert.That(guide.Step(true, new RackCounts(0, 1, 2)), Is.EqualTo(RackStep.Crop));
    }

    [Test]
    public void BothSizesLeaveTheAimAndWoodlandClearForEveryHold()
    {
        foreach (TabletHold hold in Enum.GetValues(typeof(TabletHold)))
        {
            var small = new TabletDock(hold, false);
            var large = new TabletDock(hold, true);
            Assert.That(TabletDock.Left, Is.InRange(.01f, .04f));
            Assert.That(large.Right, Is.LessThanOrEqualTo(.45f));
            Assert.That(small.Right, Is.GreaterThan(TabletDock.Left));
            Assert.That(large.Height, Is.LessThan(.71f));
            Assert.That(large.Height, Is.GreaterThan(1.25f * small.Height));
            Assert.That(large.Right - TabletDock.Left, Is.GreaterThan(1.25f * (small.Right - TabletDock.Left)));
            Assert.That(small.DepthOffset, Is.EqualTo(large.DepthOffset));
            Assert.That(Math.Abs(large.DepthOffset), Is.LessThan(.13f));
        }
    }

    [Test]
    public void GripsHaveDistinctDefaultProfilesAndOpposingTilts()
    {
        Assert.That(new TabletDock(TabletHold.Portrait, true).Right,
            Is.LessThan(new TabletDock(TabletHold.Straight, true).Right));
        Assert.That(new TabletDock(TabletHold.Portrait, true).DepthOffset, Is.Zero);
        Assert.That(new TabletDock(TabletHold.Straight, true).DepthOffset, Is.Zero);
        Assert.That(new TabletDock(TabletHold.Towards, true).DepthOffset, Is.Positive);
        Assert.That(new TabletDock(TabletHold.Away, false).DepthOffset, Is.Negative);
    }

    [Test]
    public void SizeBelongsToTheRaisedHoldAndSurvivesHudChanges()
    {
        var display = new RackDisplay();
        display.CycleHold();
        display.ToggleSize();
        Assert.That(display.Expanded, Is.True);
        display.Toggle();
        display.ToggleSize();
        display.CycleHud();
        Assert.That(display.Expanded, Is.False);
        Assert.That(display.Hold, Is.EqualTo(TabletHold.Straight));
        display.CycleHold();
        Assert.That(display.Expanded, Is.True);
        display.CycleHold();
        Assert.That(display.Expanded, Is.False);
        display.ToggleSize();
        display.Toggle();
        display.Toggle();
        Assert.That(display.Expanded, Is.True);
        display.CycleHold();
        display.CycleHold();
        Assert.That(display.Expanded, Is.False);
        Assert.That(display.Hud, Is.EqualTo(FootHud.MinimalSight));
    }

    [Test]
    public void EveryHoldWorksWithEveryHudAndSurvivesLowering()
    {
        var display = new RackDisplay();
        Assert.That(display.Raised, Is.False);
        foreach (FootHud hud in Enum.GetValues(typeof(FootHud)))
        {
            foreach (TabletHold hold in Enum.GetValues(typeof(TabletHold)))
            {
                display.Toggle();
                Assert.That(display.Hud, Is.EqualTo(hud));
                Assert.That(display.Hold, Is.EqualTo(hold));
                display.CycleHold();
                Assert.That(display.Raised, Is.True);
                display.Toggle();
            }
            display.CycleHud();
        }
        Assert.That(display.Hud, Is.EqualTo(FootHud.FieldFrame));
        Assert.That(display.Hold, Is.EqualTo(TabletHold.Portrait));
    }

    [Test]
    public void RaisedTabletBlocksBothPaintAndClearEvenWithStaleCursorLock()
    {
        Assert.That(RackGestures.CanSpray(true, true, true, false, false, true), Is.False);
    }

    [Test]
    public void OnlyCompleteSummariesExtendTheMapBeyondTheBuffer()
    {
        var data = RackSessionTests.Snapshot();
        data["bufferM"] = 10;
        var other = new JObject {
            ["index"] = 1, ["complete"] = false,
            ["bounds"] = JObject.Parse("{minXM:20,minZM:0,maxXM:40,maxZM:40}"),
            ["trees"] = new JArray(data["trees"][2])
        };
        data["rackSummaries"] = new JArray(other);
        Assert.That(new RackMaps(data).Summaries.Count, Is.EqualTo(1));
        other["complete"] = true;
        var maps = new RackMaps(data);
        var before = maps.Summaries;
        Assert.That(before.Count, Is.EqualTo(2));
        maps.Confirm("A", "CropTree");
        Assert.That(maps.Summaries[0].Counts.Crop, Is.EqualTo(1));
        Assert.That(before[0].Counts.Crop, Is.Zero);
        Assert.That(maps.Summaries[1], Is.SameAs(before[1]));
    }

    [Test]
    public void TwoRackViewKeepsOccupiedAndAdjacentOnly()
    {
        var maps = Enumerable.Range(0, 4)
            .Select(i => new RackMapSummary(i, default, Array.Empty<RackCrown>())).ToArray();
        Assert.That(RackTablet.VisibleMaps(maps, 1, false), Is.EqualTo(new[] { maps[1], maps[2] }));
        Assert.That(RackTablet.VisibleMaps(maps, 3, false), Is.EqualTo(new[] { maps[2], maps[3] }));
        Assert.That(RackTablet.VisibleMaps(maps, 1, true), Is.EqualTo(maps));
        Assert.That(RackTablet.VisibleMaps(new[] { maps[0], maps[3] }, 0, false), Is.EqualTo(new[] { maps[0] }));
    }

    [TestCase(0.78f, "0.78")]
    [TestCase(0.796f, "0.79")]
    [TestCase(0.80f, "0.8")]
    public void DisplayHeightKeepsShortStemsBelowTheMarkingThreshold(float heightM, string expected)
    {
        Assert.That(RackStand.FormatHeight(heightM), Is.EqualTo(expected));
    }

    [TestCase("PendingFell", "Rack 1 · Tree 68 is marked to Fell. Aim at it and right-click to clear it first.")]
    [TestCase("CropTree", "Rack 1 · Tree 68 is marked as a Crop Tree. Aim at it and right-click to clear it first.")]
    [TestCase("HabitatTree", "Rack 1 · Tree 68 is marked as a Habitat Tree. Aim at it and right-click to clear it first.")]
    public void RecoveryNamesTheMarkOnce(string mark, string expected)
    {
        Assert.That(RackWalkHud.RecoveryText("Rack 1 · Tree 68", RackStand.Label(mark)), Is.EqualTo(expected));
    }

    [TestCase("CropTree", false)]
    [TestCase("HabitatTree", false)]
    [TestCase("PendingFell", false)]
    [TestCase("CropTree", true)]
    [TestCase("HabitatTree", true)]
    [TestCase("PendingFell", true)]
    public void ManagementMarksNeverStartOrTrapTheLesson(string mark, bool retry)
    {
        var lesson = new RackLesson();
        if (retry)
        {
            lesson.Confirm("first", "CropTree");
            lesson.Navigate(RackCommand.Retry);
        }

        lesson.Follow("existing", mark);
        Assert.That(lesson.Tree, Is.Null);
        Assert.That(lesson.Page(true, false, mark), Is.EqualTo(RackPage.Recognise));
        lesson.Follow("next", "");
        Assert.That(lesson.Tree, Is.EqualTo("next"));
        lesson.Navigate(RackCommand.ShowHow);
        lesson.Follow("existing", mark);
        Assert.That(lesson.Tree, Is.Null);
        Assert.That(lesson.Page(true, false, mark), Is.EqualTo(RackPage.Mark));
        lesson.Follow("other", "");
        Assert.That(lesson.Tree, Is.EqualTo("other"));
    }

    [TestCase("HabitatTree")]
    [TestCase("PendingFell")]
    public void FeedbackFollowsTheReplyEvenIfAimMoved(string wrong)
    {
        var lesson = new RackLesson();
        lesson.Follow("A", "");
        lesson.Navigate(RackCommand.Explain);
        Assert.That(lesson.Page(true, false, ""), Is.EqualTo(RackPage.Why));
        lesson.Navigate(RackCommand.ShowHow);
        lesson.Follow("B", "");
        lesson.Confirm("A", wrong);
        lesson.Follow("B", "");
        Assert.That(lesson.Tree, Is.EqualTo("A"));
        Assert.That(lesson.Page(true, false, wrong), Is.EqualTo(RackPage.Correct));
        lesson.Confirm("A", "");
        Assert.That(lesson.Page(true, false, ""), Is.EqualTo(RackPage.Mark));
        lesson.Follow("B", "");
        Assert.That(lesson.Tree, Is.EqualTo("B"));
        lesson.Confirm("B", "CropTree");
        lesson.Confirm("neighbour", wrong);
        lesson.Confirm("neighbour", "");
        Assert.That(lesson.Tree, Is.EqualTo("B"));
        Assert.That(lesson.Page(true, false, "CropTree"), Is.EqualTo(RackPage.Check));
        lesson.Navigate(RackCommand.Fold);
        Assert.That(lesson.Page(true, false, "CropTree"), Is.EqualTo(RackPage.Folded));
        Assert.That(lesson.Page(true, true, "CropTree"), Is.EqualTo(RackPage.Inspect));
        lesson.Navigate(RackCommand.Fold);
        lesson.Confirm("B", "");
        Assert.That(lesson.Page(true, false, ""), Is.EqualTo(RackPage.Mark));
    }

    [Test]
    public void RefreshReleasesChangedFeedbackWithoutAwardingCredit()
    {
        var lesson = new RackLesson();
        lesson.Confirm("A", "CropTree");
        lesson.Refresh("B");
        Assert.That(lesson.Tree, Is.EqualTo("A"));
        lesson.Refresh("A");
        lesson.Follow("A", "HabitatTree");
        Assert.That(lesson.Tree, Is.Null);
        Assert.That(lesson.Page(true, false, "HabitatTree"), Is.EqualTo(RackPage.Recognise));
    }

    [Test]
    public void HudCommandsAreSeparateFromReadOnlyMapAndLessonState()
    {
        Assert.That(typeof(IRackHudView).IsAssignableFrom(typeof(RackWalkHud)), Is.True);
        Assert.That(typeof(IRackHudView).GetEvent("Command").EventHandlerType, Is.EqualTo(typeof(Action<RackCommand>)));
        Assert.That(typeof(RackHudState).GetFields().All(field => field.IsInitOnly), Is.True);
        Assert.That(new RackLesson().Page(false, false, "CropTree"), Is.EqualTo(RackPage.Hidden));
        var maps = new RackMaps(RackSessionTests.Snapshot());
        var first = maps.Get(0);
        var other = maps.Get(1);
        Assert.That(maps.Browse(0, 1), Is.EqualTo(1));
        Assert.That(maps.Browse(1, -1), Is.Zero);
        Assert.That(first.Counts.Habitat, Is.EqualTo(1));
        Assert.That(first.Counts.Crop, Is.Zero);
        Assert.That(other.Counts.Crop, Is.EqualTo(1));
        maps.Confirm("A", "CropTree");
        Assert.That(first.Counts.Crop, Is.Zero);
        Assert.That(maps.Get(0).Counts.Crop, Is.EqualTo(1));
        maps.Confirm("A", "");
        Assert.That(maps.Get(0).Counts.Crop, Is.Zero);
        Assert.That(maps.Get(0).Counts.Habitat, Is.EqualTo(1));
        Assert.That(maps.Get(1), Is.SameAs(other));
    }

    [Test]
    public void VisibleBufferTreesDoNotProveACompleteRack()
    {
        JObject snapshot = RackSessionTests.Snapshot();
        snapshot["bufferM"] = 12;
        var maps = new RackMaps(snapshot);
        Assert.That(maps.Count, Is.EqualTo(1));
        Assert.That(maps.Browse(0, 1), Is.Zero);
    }

    [TestCase("R1-99", "CropInterior")]
    [TestCase("R1-93", "Wolf")]
    [TestCase("R1-122", "Wolf")]
    [TestCase("R2-13", "Forked")]
    public void SuppliedSitkaFormOutranksEveryDesignation(string id, string form)
    {
        Assert.That(RackSitkaForms.Pick(id, false, false, form), Is.EqualTo(form));
        Assert.That(RackSitkaForms.Pick(id, true, false, form), Is.EqualTo(form));
        Assert.That(RackSitkaForms.Pick(id, false, true, form), Is.EqualTo(form));
        Assert.That(RackSitkaForms.Pick(id, true, false, null), Is.EqualTo("Habitat"));
        Assert.Throws<FormatException>(() => RackSitkaForms.Pick(id, true, false, "unknown"));
    }

    [TestCase("CropTree")]
    [TestCase("PendingFell")]
    [TestCase("HabitatTree")]
    public void EquipmentIsSeparateFromClickAndStowing(string colour)
    {
        var spray = RackGestures.Equip(null, colour);
        Assert.That(spray, Is.EqualTo(colour));
        Assert.That(RackGestures.Intent("", spray, false, false), Is.Null);
        Assert.That(RackGestures.Intent("", spray, true, false), Is.EqualTo(colour));
        Assert.That(RackGestures.Intent(colour, spray, false, true), Is.Empty);
        spray = RackGestures.Equip(spray, colour);
        Assert.That(spray, Is.Null);
        Assert.That(RackGestures.Intent("", spray, true, false), Is.Null);
        Assert.That(RackGestures.CanSpray(true, true, true, false, false, true), Is.False);
    }

    [Test]
    public void DraftIncludesEarlierMarksAndRetainsCrownRadiusThroughChanges()
    {
        var data = RackSessionTests.Snapshot();
        data["trees"][0]["crownRadiusM"] = 2.75f;
        data["trees"][0]["zM"] = 30;
        var maps = new RackMaps(data);
        var before = maps.Get(0);
        Assert.That(before.Draft.Single().Id, Is.EqualTo("B"));
        Assert.That(before.ForwardSign, Is.EqualTo(1));
        maps.Confirm("A", "PendingFell");
        maps.Confirm("B", "");
        var after = maps.Get(0);
        Assert.That(after.Draft.Single().Mark, Is.EqualTo("PendingFell"));
        Assert.That(after.Draft.Single().Radius, Is.EqualTo(2.75f));
        Assert.That(after.ForwardSign, Is.EqualTo(-1));
        Assert.That(before.Draft.Single().Id, Is.EqualTo("B"));
        Assert.That(maps.Get(1).Draft.Single().Id, Is.EqualTo("buffer"));
    }

    [Test]
    public void CandidateColoursRemainDistinctAsProgressDimsThem()
    {
        // The rings now use RackRings' kinds: the 2D map's candidate amber and green, each with its own pattern.
        UnityEngine.Color32 crop = RackStand.RingTint(RingKind.CropCandidate, 0, false, default);
        UnityEngine.Color32 habitat = RackStand.RingTint(RingKind.HabitatCandidate, 0, false, new RackCounts(1, 0, 2));
        Assert.That((crop.r, crop.g, crop.b), Is.EqualTo(((byte)255, (byte)194, (byte)61)));
        Assert.That((habitat.r, habitat.g, habitat.b), Is.EqualTo(((byte)123, (byte)232, (byte)154)));
        Assert.That(habitat.a, Is.LessThan(crop.a));
        Assert.That(((UnityEngine.Color32)RackStand.RingTint(RingKind.Habitat, 0, true, default)).a, Is.LessThan(habitat.a));
    }

    [Test]
    public void SprayRequiresTwoLockedFramesAndAnUnobstructedWalk()
    {
        Assert.That(RackGestures.CanSpray(true, true, true, false, false), Is.True);
        Assert.That(RackGestures.CanSpray(false, true, true, false, false), Is.False, "focus lost");
        Assert.That(RackGestures.CanSpray(true, false, true, false, false), Is.False, "UI click");
        Assert.That(RackGestures.CanSpray(true, true, false, false, false), Is.False, "recapture");
        Assert.That(RackGestures.CanSpray(true, true, true, true, false), Is.False, "inspection");
        Assert.That(RackGestures.CanSpray(true, true, true, false, true), Is.False, "Tab or menu");
        Assert.That(RackGestures.Intent("CropTree", "CropTree", true, false), Is.Null);
        Assert.That(RackGestures.Intent("CropTree", null, false, true), Is.Empty);
    }
}
