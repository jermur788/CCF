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
        // Deliberate change (round 3): the opening walk has no Field Tablet lesson, so finished
        // marks lead straight to Review (the tablet lesson moved to the second-half walk).
        Assert.That(guide.Step(true, new RackCounts(1, 1, 2)), Is.EqualTo(RackStep.Review));
        Assert.That(guide.Step(true, new RackCounts(0, 1, 2)), Is.EqualTo(RackStep.Crop));
    }

    // Deliberate change to a base test (third): the map is now the tablet's main content, so both
    // sizes are larger than at base. The compact size still keeps the aim in the middle of the view
    // clear; the expanded size may cover it, and neither may reach the guide card (see below).
    [Test]
    public void CompactLeavesTheAimClearAndExpandedIsMuchLargerForEveryHold()
    {
        foreach (TabletHold hold in Enum.GetValues(typeof(TabletHold)))
        {
            var small = new TabletDock(hold, false);
            var large = new TabletDock(hold, true);
            Assert.That(small.Left, Is.GreaterThanOrEqualTo(.07f));
            Assert.That(large.Left, Is.GreaterThanOrEqualTo(.22f));
            Assert.That(small.Right, Is.LessThanOrEqualTo(.47f), $"{hold} compact keeps the aim clear");
            Assert.That(small.Height, Is.GreaterThanOrEqualTo(.75f), $"{hold} compact is a large map");
            Assert.That(large.Right, Is.LessThanOrEqualTo(.95f));
            Assert.That(large.Height, Is.LessThanOrEqualTo(.9f), "room is left for the tablet bar");
            Assert.That(large.Height, Is.GreaterThan(1.08f * small.Height));
            Assert.That(large.Right - large.Left, Is.GreaterThan(1.1f * (small.Right - small.Left)));
            Assert.That(small.DepthOffset, Is.EqualTo(large.DepthOffset));
            Assert.That(Math.Abs(large.DepthOffset), Is.LessThan(.13f));
        }
    }

    [Test]
    public void TheTabletStopsShortOfTheGuideCard()
    {
        foreach (TabletHold hold in Enum.GetValues(typeof(TabletHold)))
            foreach (bool expanded in new[] { false, true })
            {
                Assert.That(new TabletDock(hold, expanded, .6f).Right, Is.LessThanOrEqualTo(.6f - TabletDock.GuideGap + 1e-6f), $"{hold} {expanded}");
                Assert.That(new TabletDock(hold, expanded, .6f).Height, Is.EqualTo(new TabletDock(hold, expanded).Height));
                // A guide far to the right changes nothing, and a strange one never collapses the tablet.
                Assert.That(new TabletDock(hold, expanded, .99f).Right, Is.EqualTo(new TabletDock(hold, expanded).Right));
                Assert.That(new TabletDock(hold, expanded, .05f).Right, Is.EqualTo(TabletDock.Narrowest));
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

    // The tablet is a sequence, never "tablet or return": the top bar offers the way back only at
    // Review, after the tablet check, and before that agrees with the guide card. Both guided walks.
    [TestCase(false)]
    [TestCase(true)]
    public void TheTopBarOffersTheReturnOnlyAfterTheTabletCheck(bool secondHalf)
    {
        foreach (var step in new[] { RackStep.HalfHabitat, RackStep.Tablet, RackStep.TabletInspect, RackStep.Review })
        {
            string line = RackWalkHud.ObjectiveLine(true, step, secondHalf);
            if (step == RackStep.Review)
                Assert.That(line, Does.Contain("Esc").And.Contain(RackCoach.ReturnLabel), $"{step}");
            else
                Assert.That(line, Does.Not.Contain("Esc").And.Not.Contain("Return"), $"{step}: {line}");
        }
        Assert.That(RackWalkHud.ObjectiveLine(true, RackStep.Tablet, secondHalf), Does.Contain("T"));
        Assert.That(RackWalkHud.ObjectiveLine(true, RackStep.Tablet, secondHalf), Does.Contain("Field Tablet"));
        Assert.That(RackWalkHud.ObjectiveLine(true, RackStep.TabletInspect, secondHalf), Does.Contain("tablet"));
        // The tablet job also comes after finished marks on the second-half walk: still no way back offered.
        foreach (var step in new[] { RackStep.Tablet, RackStep.TabletInspect })
        {
            Assert.That(RackWalkHud.ObjectiveLine(true, step, secondHalf, ready: true), Does.Contain("Draft ready").And.Not.Contain("Esc").And.Not.Contain("Return"));
            Assert.That(RackWalkHud.ObjectiveLine(true, step, secondHalf, ready: false), Does.Not.Contain("ready").And.Not.Contain("Return"));
        }
        Assert.That(RackWalkHud.ObjectiveLine(true, RackStep.HalfHabitat, secondHalf), Does.Contain("Habitat Tree"));
        // Unfinished marking steps never say the draft is ready.
        foreach (var step in new[] { RackStep.Crop, RackStep.HalfCrop, RackStep.HalfRival, RackStep.HalfFix })
            Assert.That(RackWalkHud.ObjectiveLine(true, step, secondHalf), Does.Not.Contain("Return").And.Not.Contain("ready"), $"{step}");
    }

    [Test]
    public void AWalkAfterTheStepHasPassedIsFreeMarking()
    {
        // The Woodland Map sends the replicate stage without an objective once the step has passed.
        var later = RackStand.GuideTargets(true, true, null);
        Assert.That(later, Is.Null);
        Assert.That(new RackTutorial().Step(true, new RackCounts(8, 2, 8), later, false), Is.EqualTo(RackStep.Free));
        var guide = RackCoach.Build(RackStep.Free, new RackCounts(8, 2, 8), later, null, true, _ => _, _ => "", default);
        Assert.That(guide.Title, Is.EqualTo("Mark as you choose"));
        Assert.That(guide.HasSection, Is.False);
        Assert.That(RackWalkHud.ObjectiveLine(true, RackStep.Free, true), Does.Not.Contain("second half"));
        // Real second-half walks and the opening walk keep their targets.
        Assert.That(RackStand.GuideTargets(true, true, new RackCounts(4, 0, 4)), Is.EqualTo(new RackCounts(4, 0, 4)));
        Assert.That(RackStand.GuideTargets(true, false, new RackCounts(1, 1, 1)), Is.EqualTo(new RackCounts(1, 1, 1)));
        Assert.That(RackStand.GuideTargets(true, false, null), Is.EqualTo(new RackCounts(1, 1, 2)), "a pocket walk without an objective keeps the old counts");
        Assert.That(RackStand.GuideTargets(false, true, new RackCounts(4, 0, 4)), Is.Null, "no teaching, no targets");
    }

    [Test]
    public void TheMapOpensOnTheOccupiedRackWithTheWiderViewOneStepAway()
    {
        var maps = Enumerable.Range(0, 4)
            .Select(i => new RackMapSummary(i, default, Array.Empty<RackCrown>())).ToArray();
        Assert.That(RackTablet.OpeningScope, Is.EqualTo(TabletScope.Rack));
        Assert.That(RackTablet.Framed(maps, 2, RackTablet.OpeningScope, true), Is.EqualTo(new[] { maps[2] }));
        // One step out: the whole plantation when every rack is known, else the neighbouring rack.
        Assert.That(RackTablet.Wider(TabletScope.Rack, true), Is.EqualTo(TabletScope.Plantation));
        Assert.That(RackTablet.Wider(TabletScope.Rack, false), Is.EqualTo(TabletScope.Neighbours));
        Assert.That(RackTablet.Framed(maps, 2, TabletScope.Plantation, true), Is.EqualTo(maps));
        Assert.That(RackTablet.Framed(maps, 2, TabletScope.Plantation, false), Is.EqualTo(new[] { maps[2], maps[3] }));
        Assert.That(RackTablet.Framed(maps, 2, TabletScope.Neighbours, true), Is.EqualTo(new[] { maps[2], maps[3] }));
        // And the same button steps back.
        Assert.That(RackTablet.Wider(TabletScope.Plantation, true), Is.EqualTo(TabletScope.Rack));
        Assert.That(RackTablet.Wider(TabletScope.Neighbours, false), Is.EqualTo(TabletScope.Rack));
    }

    [Test]
    public void TheOpeningFrameFillsTheMapWithTheRackAroundThePlayer()
    {
        var rack = new UnityEngine.Rect(0, 0, 20, 40);
        var portrait = new UnityEngine.Rect(0, 0, 488, 560);
        var player = new UnityEngine.Vector2(10, 21);
        var view = RackTablet.Opening(TabletScope.Rack, portrait, rack, player);
        // The rack's width spans the map, so crowns are as large as they can be with the rack still filling it.
        float across = view.Scale(portrait, rack) * rack.width;
        Assert.That(across, Is.EqualTo(portrait.width - 22).Within(.5f));
        Assert.That(view.Centre, Is.EqualTo(player));
        // Near an end of the rack the frame stays on the rack.
        var end = RackTablet.Opening(TabletScope.Rack, portrait, rack, new UnityEngine.Vector2(10, 39.5f));
        Assert.That(end.Centre.y + rack.height / 2 / end.Zoom, Is.EqualTo(rack.yMax).Within(.01f));
        // A wide landscape map zooms in no further than the limit; the wider views show everything.
        var landscape = new UnityEngine.Rect(0, 0, 784, 330);
        Assert.That(RackTablet.Opening(TabletScope.Rack, landscape, rack, player).Zoom, Is.EqualTo(RackTablet.OpeningZoomLimit));
        Assert.That(RackTablet.Opening(TabletScope.Plantation, portrait, rack, player).Zoom, Is.EqualTo(RackTabletView.MinZoom));
        Assert.That(RackTablet.Opening(TabletScope.Neighbours, portrait, rack, player).Centre, Is.EqualTo(rack.center));
    }

    [Test]
    public void ASmallMovePicksButADragOnlyPans()
    {
        var press = new MapGesture();
        press.Press(new UnityEngine.Vector2(100, 100));
        Assert.That(press.Hold(new UnityEngine.Vector2(103, 102)), Is.EqualTo(UnityEngine.Vector2.zero), "a shaky click does not pan");
        Assert.That(press.Release(), Is.True, "a shaky click still picks");

        var drag = new MapGesture();
        drag.Press(new UnityEngine.Vector2(100, 100));
        var moved = drag.Hold(new UnityEngine.Vector2(103, 100)) + drag.Hold(new UnityEngine.Vector2(130, 90)) + drag.Hold(new UnityEngine.Vector2(160, 70));
        Assert.That(drag.Dragging, Is.True);
        Assert.That(moved, Is.EqualTo(new UnityEngine.Vector2(60, -30)), "the map moves the whole way the pointer did");
        Assert.That(drag.Release(), Is.False, "a drag never picks a tree");
        Assert.That(drag.Held, Is.False);
        Assert.That(drag.Release(), Is.False, "nothing is pressed after release");
    }

    [Test]
    public void ADraggedMapFollowsThePointerUntilItReachesTheEdge()
    {
        var bounds = new UnityEngine.Rect(0, 0, 20, 40);
        var area = new UnityEngine.Rect(0, 0, 480, 600);
        var view = new RackTabletView(4, bounds.center);
        var pointer = new UnityEngine.Vector2(240, 300);
        var under = view.Unproject(pointer, area, bounds);
        var moved = new UnityEngine.Vector2(35, -20);
        var next = RackTablet.Dragged(view, moved, area, bounds);
        var projected = next.Project(under, area, bounds);
        Assert.That(UnityEngine.Vector2.Distance(projected, pointer + moved), Is.LessThan(.01f), "the point pressed stays under the pointer");
        // A long drag stops at the edge of the racks.
        var far = RackTablet.Dragged(view, new UnityEngine.Vector2(5000, -5000), area, bounds);
        Assert.That(far.Centre, Is.EqualTo(view.Pan(new UnityEngine.Vector2(-1e4f, -1e4f), bounds).Centre));
        Assert.That(far.Centre.x, Is.GreaterThan(bounds.xMin));
    }

    [TestCase(2f)]
    [TestCase(14f)]
    [TestCase(60f)]
    public void MarkersStayReadableButNeverSwampACrown(float scale)
    {
        Assert.That(RackTablet.RingRadius(scale), Is.InRange(11f, 26f));
        Assert.That(RackTablet.SymbolSize(scale), Is.InRange(6.5f, 12f));
        Assert.That(RackTablet.SymbolSize(scale), Is.LessThan(RackTablet.RingRadius(scale)), "the paint chip sits inside its ring");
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

    // Deliberate change (thin rings, 2026-12-25): progress no longer dims the candidates, because each
    // step of it showed as a flicker. The colours are the same.
    [Test]
    public void CandidateColoursRemainDistinct()
    {
        // The rings now use RackRings' kinds: the 2D map's candidate amber and green, each with its own pattern.
        UnityEngine.Color32 crop = RackStand.RingTint(RingKind.CropCandidate, 0, false);
        UnityEngine.Color32 habitat = RackStand.RingTint(RingKind.HabitatCandidate, 0, false);
        Assert.That((crop.r, crop.g, crop.b), Is.EqualTo(((byte)255, (byte)194, (byte)61)));
        Assert.That((habitat.r, habitat.g, habitat.b), Is.EqualTo(((byte)123, (byte)232, (byte)154)));
        Assert.That(habitat.a, Is.EqualTo(crop.a));
        Assert.That(((UnityEngine.Color32)RackStand.RingTint(RingKind.Habitat, 0, true)).a, Is.LessThan(habitat.a));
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
