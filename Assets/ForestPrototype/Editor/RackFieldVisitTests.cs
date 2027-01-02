using Newtonsoft.Json.Linq;
using NUnit.Framework;
using UnityEngine;

public sealed class RackFieldVisitTests
{
    readonly RackMapSummary map = new(1, new Rect(0, 0, 20, 40), new[] {
        new RackCrown("A", "sitka-spruce", "CropTree", new Vector2(6, 9), 2)
    });

    static RackGuide Read(RackFieldVisit visit, Vector2 foot = default, float look = 0, bool tablet = false) =>
        visit.Guide(foot, look, tablet, Vector2.up, false, false, new Rect(0, 0, 20, 20));

    static JObject Walk(string pin) => JObject.Parse(@"{rack:{areaId:'MA-A',polygon:[
        {xM:0,zM:0},{xM:20,zM:0},{xM:20,zM:40},{xM:0,zM:40}]},walk:{groundPin:" + pin + "}}");

    [TestCase(10, 20)]
    [TestCase(10, 0)]
    [TestCase(10, 40)]
    [TestCase(0, 20)]
    [TestCase(20, 20)]
    [TestCase(0, 0)]
    [TestCase(20, 40)]
    public void ApproachStaysInsideTheRackWithRoomToWalk(int x, int z)
    {
        var pin = RackGroundPin.Read(Walk($"{{x:{x},z:{z},rackId:'MA-A'}}"), new JObject[0]);
        bool Clear(Vector2 p) => p.x >= 1 && p.x <= 19 && p.y >= 1 && p.y <= 39;
        Vector2 start = pin.Approach(map, Clear, _ => 0);
        Assert.That(Clear(start), Is.True);
        Assert.That(Vector2.Distance(pin.Point, start), Is.InRange(6f, 10f));
        Assert.That(Mathf.Abs(start.x - x), Is.LessThan(2));
        if (x == 10) Assert.That(Mathf.Abs(start.y - z), Is.EqualTo(8).Within(.001f));
    }

    [Test]
    public void ApproachMovesSidewaysForATrunkAndShortensOnlyForAClearView()
    {
        var pin = RackGroundPin.Read(Walk("{x:10,z:20,rackId:'MA-A'}"), new JObject[0]);
        bool Clear(Vector2 p) => p.y > 20 && Vector2.Distance(p, new Vector2(10, 28)) > 1;
        float Blocked(Vector2 p) => Mathf.Abs(p.x - 10) < 1.5f ? .5f : 0;
        var start = pin.Approach(map, Clear, Blocked);
        Assert.That(Clear(start), Is.True);
        Assert.That(Blocked(start), Is.Zero);
        Assert.That(Vector2.Distance(pin.Point, start), Is.InRange(6f, 10f));
        var closer = pin.Approach(map, Clear, p => Vector2.Distance(pin.Point, p) <= 5 ? 0 : .5f);
        Assert.That(Vector2.Distance(pin.Point, closer), Is.InRange(3f, 5f));
        Assert.Throws<System.FormatException>(() => pin.Approach(map,
            p => Vector2.Distance(pin.Point, p) < 3, _ => 0));
    }

    [Test]
    public void DistantNeighbourPinStillStartsInTheWalkingRack()
    {
        var pin = RackGroundPin.Read(Walk("{x:18,z:20,rackId:'MA-A'}"), new JObject[0]);
        var narrow = new RackMapSummary(0, new Rect(0, 0, 6, 40), new RackCrown[0]);
        Vector2 start = pin.Approach(narrow, _ => true, _ => 0);
        Assert.That(narrow.Contains(start), Is.True);
        Assert.That(Vector2.Distance(pin.Point, start), Is.GreaterThanOrEqualTo(12));
    }

    [Test]
    public void StandMapPinUsesItsOwnRackAndAnInclusivePolygonBeforeRounding()
    {
        var other = JObject.Parse(@"{rack:{areaId:'MA-B',polygon:[{xM:20,zM:0},{xM:40,zM:0},{xM:20,zM:40}]}}");
        var snapshot = Walk("{x:21.125,z:12.25,rackId:'MA-B',label:'Beech spot'}");
        RackGroundPin ReadPin() => RackGroundPin.Read(snapshot, new[] { null, other });
        Assert.That(RackGroundPin.Read(snapshot, new JObject[0]), Is.Null);
        Assert.That(ReadPin().Point, Is.EqualTo(new Vector2(21.125f, 12.25f)));
        Assert.That(ReadPin().Label, Is.EqualTo("Beech spot"));
        snapshot = Walk("{x:30,z:20,rackId:'MA-B'}");
        Assert.That(ReadPin().Label, Is.EqualTo("Waymark"));
        snapshot["walk"]["groundPin"]["x"] = 30.0000001;
        Assert.That(ReadPin(), Is.Null);
        snapshot["walk"]["groundPin"]["x"] = 20;
        Assert.That(ReadPin().Point.x, Is.EqualTo(20));
        snapshot["walk"]["groundPin"]["rackId"] = "MA-A";
        Assert.That(ReadPin().Point.x, Is.EqualTo(20));
        snapshot["walk"] = new JObject();
        Assert.That(ReadPin(), Is.Null);
        snapshot.Remove("walk");
        Assert.That(ReadPin(), Is.Null);
    }

    [TestCase("null")]
    [TestCase("[]")]
    [TestCase("false")]
    [TestCase("{x:3,z:2}")]
    [TestCase("{x:3,rackId:'MA-A'}")]
    [TestCase("{x:'2',z:1,rackId:'MA-A'}")]
    [TestCase("{x:3,z:NaN,rackId:'MA-A'}")]
    [TestCase("{x:Infinity,z:1,rackId:'MA-A'}")]
    [TestCase("{x:-1,z:2,rackId:'MA-A'}")]
    [TestCase("{x:3,z:2,rackId:'ma-a'}")]
    [TestCase("{x:3,z:2,rackId:'MA-A',label:null}")]
    [TestCase("{x:3,z:2,rackId:'MA-A',label:''}")]
    [TestCase("{x:3,z:2,rackId:'MA-A',label:'two\\nlines'}")]
    [TestCase("{x:3,z:2,rackId:'MA-A',extra:1}")]
    public void BadPinIsOptional(string pin) =>
        Assert.That(RackGroundPin.Read(Walk(pin), new JObject[0]), Is.Null);

    [Test]
    public void DuplicatePinMembersCannotInvalidateTheWalkOrRelaxTheLeaseChecks()
    {
        const string duplicate = @"{""groundPin"":{""x"":1,""x"":2}}";
        Assert.That(RackSession.ParseReply(duplicate)["groundPin"], Is.Null);
        Assert.That(RackSession.ParseReply("{walk:" + duplicate + ",rackIndex:1}")["walk"]["groundPin"], Is.Null);
        Assert.Throws<Newtonsoft.Json.JsonReaderException>(() =>
            RackSession.ParseReply("{walk:" + duplicate + ",rackIndex:1,rackIndex:2}"));
        var reply = RackSession.ParseReply(@"{walk:{""groundPin"":{label:'2026-12-31T12:30:01Z'}},expiresAtUtc:'2026-12-31T12:30:01Z'}");
        Assert.That(reply["walk"]["groundPin"]["label"].Type, Is.EqualTo(JTokenType.String));
        Assert.That(reply["expiresAtUtc"].Type, Is.EqualTo(JTokenType.Date));
    }

    [Test]
    public void PinLabelLimitCountsUtf16AndKeepsLiteralMarkup()
    {
        var snapshot = Walk("{x:10,z:30,rackId:'MA-A'}");
        var text = "<b>É</b>".PadRight(118, 'x') + "🌱";
        snapshot["walk"]["groundPin"]["label"] = text;
        Assert.That(RackGroundPin.Read(snapshot, new JObject[0]).Label, Is.EqualTo(text));
        snapshot["walk"]["groundPin"]["label"] = text + "x";
        Assert.That(RackGroundPin.Read(snapshot, new JObject[0]), Is.Null);
    }

    [Test]
    public void GroundCheckExplainsTheGapAndTabletThenPointsToShade()
    {
        var soil = new RackRegeneration();
        var bright = new RackRegeneration.Cell { Centre = new Vector2(9, 10), Light = .875f, Bramble = .05f };
        var shade = new RackRegeneration.Cell { Centre = new Vector2(11, 12), Light = .1f };
        bright.Bands.Add(new RackRegeneration.Band("sitka-spruce", .2f, 4, 4, .05f, false));
        shade.Bands.Add(new RackRegeneration.Band("sitka-spruce", .6f, 4, 4, .6f, true));
        soil.Cells.AddRange(new[] { bright, shade, new RackRegeneration.Cell { Centre = new Vector2(-4, 0), Light = 1 } });
        var gap = new RackFieldVisit(RackVisit.Gap, 8, map, new JObject(), soil);
        Assert.That(gap.Destination, Is.EqualTo(bright.Centre));
        var first = Read(gap, default, -1);
        Assert.That(first.Copy, Does.Contain("thinned gap").And.Contain("untouched canopy").And.Not.Contain("0.875"));
        Assert.That(first.How, Does.Contain("Tab").And.Contain("crowns").And.Contain("Stand Map"));
        Assert.That(first.Copy + first.How, Does.Not.Contain("Light index").And.Not.Contain("if shown"));
        Assert.That(Read(gap, bright.Centre, -.6f, true).Step, Is.EqualTo(RackStep.Gap));
        Assert.That(Read(gap, bright.Centre).Step, Is.EqualTo(RackStep.Gap));
        Assert.That(Read(gap, bright.Centre, -.6f).Step, Is.EqualTo(RackStep.Shade));
        Assert.That(gap.Destination, Is.EqualTo(shade.Centre));
        Assert.That(Read(gap).Copy, Does.Contain("shade").And.Not.Contain("0.100"));
        var closing = new RackFieldVisit(RackVisit.Closing, 12, map, new JObject(), soil);
        Assert.That(closing.Destination, Is.EqualTo(shade.Centre));
        Assert.That(Read(closing).Step, Is.EqualTo(RackStep.Closing));
    }

    [Test]
    public void AdjacentSpotsNeedSeparateLooksAndStartFreshOnReentry()
    {
        var soil = new RackRegeneration();
        var sun = new Vector2(6, 8);
        var shade = new Vector2(6, 10.5f);
        soil.Cells.Add(new RackRegeneration.Cell { Centre = sun, Light = .7f });
        soil.Cells.Add(new RackRegeneration.Cell { Centre = shade, Light = .2f });
        for (int visit = 0; visit < 2; visit++)
        {
            var gap = new RackFieldVisit(RackVisit.Gap, 8, map, new JObject(), soil);
            Assert.That(Read(gap, shade, -.7f).Done, Is.EqualTo(new[] { false, false }));
            Assert.That(Read(gap, sun, -.7f, true).Done, Is.EqualTo(new[] { false, false }));
            Assert.That(Read(gap, sun, -.7f).Done, Is.EqualTo(new[] { true, false }));
            Assert.That(Read(gap, sun, -.7f).Done, Is.EqualTo(new[] { true, false }));
            Assert.That(Read(gap, shade, -.7f, true).Done[1], Is.False);
            Assert.That(Read(gap, shade, 0).Done[1], Is.False);
            Assert.That(Read(gap, shade, -.7f).Done, Is.EqualTo(new[] { true, true }));
            Assert.That(Read(gap).Ready, Is.True);
        }
    }

    [Test]
    public void StumpAndCrownHaveSeparateTicksAndChangingTheCropClearsTheCrown()
    {
        var cut = JObject.Parse("{stumps:[{rackIndex:0,inBuffer:false,xM:6,zM:6}]}");
        var home = new RackMapSummary(0, map.Bounds, map.Crowns);
        var walk = new RackFieldVisit(RackVisit.FollowUp, 4, home, cut, null);
        var here = new Vector2(6, 6);
        Assert.That(Read(walk).Done, Is.EqualTo(new[] { false, false, false }));
        Assert.That(Read(walk, here).Done, Is.EqualTo(new[] { true, false, false }));
        Assert.That(Read(walk, here, .8f).Done, Is.EqualTo(new[] { true, true, false }));
        walk.RefreshCrop(new RackMapSummary(0, map.Bounds, System.Array.Empty<RackCrown>()));
        walk.RefreshCrop(home);
        Assert.That(Read(walk, here).Done, Is.EqualTo(new[] { true, false, false }));
    }

    [Test]
    public void GroundCheckPrefersTheThinningToAnEvenBrighterRackEdge()
    {
        var floor = RackRegeneration.Read(JObject.Parse(@"{gridCellM:2,cells:[
            {column:0,row:0,centreXM:1,centreZM:1,light:0.9},
            {column:5,row:4,centreXM:11,centreZM:9,light:0.6},
            {column:5,row:5,centreXM:11,centreZM:11,light:0.5},
            {column:3,row:4,centreXM:7,centreZM:9,light:0.1}]}"));
        var cut = JObject.Parse("{stumps:[{rackIndex:1,inBuffer:false,xM:11,zM:9}]}");
        var gap = new RackFieldVisit(RackVisit.Gap, 8, map, cut, floor);
        Assert.That(gap.Destination, Is.EqualTo(new Vector2(11, 9)));
        Read(gap, gap.Destination.Value, -.6f);
        Assert.That(gap.Destination, Is.EqualTo(new Vector2(7, 9)));
    }

    [TestCase(1, 9)]
    [TestCase(3, 9)]
    [TestCase(9, 1)]
    [TestCase(9, 39)]
    [TestCase(39, 9)]
    public void GapRejectsBrighterCutsOnEachOuterBankButKeepsAnInternalSeam(int x, int z)
    {
        var home = new RackMapSummary(0, new Rect(x == 39 ? 20 : 0, 0, 20, 40), new RackCrown[0]);
        int seam = x == 39 ? 21 : 19;
        int middle = x == 39 ? 31 : 11;
        var snapshot = JObject.Parse(@"{stand:{bounds:{minXM:0,minZM:0,maxXM:40,maxZM:40}},stumps:[]}");
        var grid = new JArray();
        void Add(int u, int v, double light, bool cut)
        {
            grid.Add(new JObject { ["column"] = u / 2, ["row"] = v / 2, ["centreXM"] = u, ["centreZM"] = v, ["light"] = light });
            if (cut) ((JArray)snapshot["stumps"]).Add(new JObject { ["rackIndex"] = 0, ["inBuffer"] = false, ["xM"] = u, ["zM"] = v });
        }
        Add(x, z, .95, true);
        Add(seam, 9, .65, true);
        Add(middle, 9, .8, false);
        Add(middle, 13, .1, false);
        var floor = RackRegeneration.Read(new JObject { ["gridCellM"] = 2, ["cells"] = grid });
        var gap = new RackFieldVisit(RackVisit.Gap, 8, home, snapshot, floor);
        Assert.That(gap.Destination, Is.EqualTo(new Vector2(seam, 9)));
        Read(gap, gap.Destination.Value, -.8f);
        Assert.That(gap.Destination, Is.EqualTo(new Vector2(middle, 13)));
    }

    [TestCase(8, 1)]
    [TestCase(20, 7)]
    public void WithNoCutsChooseInteriorLightOrKeepAComparisonInASmallStand(int width, int expected)
    {
        var snapshot = JObject.Parse(@"{stand:{bounds:{minXM:0,minZM:0,maxXM:20,maxZM:40}}}");
        snapshot["stand"]["bounds"]["maxXM"] = width;
        var floor = RackRegeneration.Read(JObject.Parse(@"{gridCellM:2,cells:[
            {column:0,row:4,centreXM:1,centreZM:9,light:0.9},
            {column:3,row:4,centreXM:7,centreZM:9,light:0.5},
            {column:3,row:7,centreXM:7,centreZM:15,light:0.1}]}"));
        var gap = new RackFieldVisit(RackVisit.Gap, 8, map, snapshot, floor);
        Assert.That(gap.Destination, Is.EqualTo(new Vector2(expected, 9)));
        Assert.That(Read(gap).Done.Length, Is.EqualTo(2));
        floor.Cells[1].Light = .1f;
        Assert.That(new RackFieldVisit(RackVisit.Gap, 8, map, snapshot, floor).Destination, Is.EqualTo(new Vector2(1, 9)));
    }

    [Test]
    public void NoReadingMeansNoClaimOfLightOrSeedlings()
    {
        var gap = new RackFieldVisit(RackVisit.Gap, 8, map, new JObject(), null);
        Assert.That(gap.Destination, Is.Null);
        Assert.That(Read(gap).Copy, Does.Contain("No light reading").And.Not.Contain("Light index"));
    }

    [Test]
    public void AfterThinningUsesOnlyAnOccupiedRackStump()
    {
        var snapshot = JObject.Parse(@"{stumps:[
            {rackIndex:0,inBuffer:false,xM:10,zM:18},
            {rackIndex:1,inBuffer:true,xM:10,zM:19},
            {rackIndex:1,inBuffer:false,xM:4,zM:6}]}");
        var after = new RackFieldVisit(RackVisit.AfterThinning, 0, map, snapshot, null);
        Assert.That(after.Destination, Is.EqualTo(new Vector2(4, 6)));
        Assert.That(Read(after).Step, Is.EqualTo(RackStep.AfterThinning));
        var empty = new RackFieldVisit(RackVisit.AfterThinning, 0, map, new JObject(), null);
        Assert.That(Read(empty).Copy, Does.Contain("no stump"));
        Assert.That(empty.Destination, Is.EqualTo(new Vector2(6, 9)));
    }

    [TestCase(true)]
    [TestCase(false)]
    public void LookUpTowardsTheRetainedCrownAfterFindingTheStump(bool follow)
    {
        var cut = JObject.Parse("{stumps:[{rackIndex:1,inBuffer:false,xM:6,zM:6}]}");
        var home = follow ? new RackMapSummary(0, map.Bounds, map.Crowns) : map;
        if (follow) cut["stumps"][0]["rackIndex"] = 0;
        var visit = new RackFieldVisit(follow ? RackVisit.FollowUp : RackVisit.AfterThinning, 4, home, cut, null);
        var here = new Vector2(6, 6);
        Assert.That(Read(visit, here).Copy, Does.Contain("Crop Tree’s crown"));
        Assert.That(visit.Destination, Is.EqualTo(new Vector2(6, 9)));
        Assert.That(Read(visit, here, .8f, true).Ready, Is.False);
        Assert.That(visit.Guide(here, .8f, false, Vector2.down, false, false, default).Ready, Is.False);
        Assert.That(Read(visit, here, 0).Ready, Is.False);
        Assert.That(Read(visit, here, .8f).Ready, Is.True);
        Assert.That(visit.Destination, Is.Null);
        Assert.That(Read(visit, here).Ready, Is.True);
    }

    [Test]
    public void FollowUpWithoutAStumpTracksTheCurrentCropAndHandlesAnEmptyDraft()
    {
        var crop = new RackMapSummary(0, map.Bounds, map.Crowns);
        var empty = new RackMapSummary(0, map.Bounds, System.Array.Empty<RackCrown>());
        var walk = new RackFieldVisit(RackVisit.FollowUp, 4, crop, new JObject(), null);
        Assert.That(walk.Destination, Is.EqualTo(new Vector2(6, 9)));
        walk.RefreshCrop(empty);
        Assert.That(walk.Destination, Is.Null);
        Assert.That(Read(walk).Copy, Does.Contain("no stump").And.Not.Contain("blue-marked"));
        walk.RefreshCrop(crop);
        Assert.That(walk.Destination, Is.EqualTo(walk.CropPoint));
        Assert.That(Read(walk).Copy, Does.Contain("blue-marked"));
        var cut = JObject.Parse("{stumps:[{rackIndex:0,inBuffer:false,xM:6,zM:6}]}");
        var stumpOnly = new RackFieldVisit(RackVisit.FollowUp, 4, empty, cut, null);
        Assert.That(stumpOnly.Destination, Is.EqualTo(new Vector2(6, 6)));
        Assert.That(stumpOnly.CropPoint, Is.Null);
    }

    [Test]
    public void SecondHalfChecklistIntroducesHabitatWithoutRequiringAPickOrAQuota()
    {
        var walk = new RackFieldVisit(RackVisit.SecondHalf, 0, map, new JObject(), null);
        Assert.That(Read(walk).How, Does.Contain("Press Tab to raise the Field Tablet"));
        Assert.That(Read(walk).Copy, Does.Contain("dashed outline"));
        Assert.That(Read(walk, tablet: true).How, Does.Contain("Click a tree").And.Contain("waypoint"));
        Assert.That(Read(walk).Copy, Does.Contain("Leave a crown alone"));
        Assert.That(Read(walk).How, Does.Contain("Tab").And.Not.Contain("Return"));
        Assert.That(Read(walk).HasSection, Is.True);
        var guide = walk.Guide(default, 0, false, Vector2.up, false, false, default, half: new RackHalfReport { HabitatAvailable = true, HabitatSuggested = true });
        Assert.That(guide.Checks[2], Does.Contain("Habitat Lens"));
        Assert.That(guide.Why, Does.Contain("5–7 m").And.Contain("10–12 m"));
    }

    [Test]
    public void SecondHalfSeparatesLensAndCanAndNeverAsksToStowTheRightCan()
    {
        var walk = new RackFieldVisit(RackVisit.SecondHalf, 0, map, new JObject(), null);
        var report = new RackHalfReport { New = 1, HabitatAvailable = true, HabitatSuggested = true };
        RackGuide ReadWith(string spray) => walk.Guide(default, 0, false, Vector2.up, false, false,
            default, half: report, spray: spray);
        var guide = ReadWith(null);
        Assert.That(guide.How, Does.StartWith("Press H for the white can. Left-click"));
        Assert.That(guide.Checks[2], Does.Contain("Press H for the white can. Left-click").And.Contain("Cycle lenses with F"));
        var held = ReadWith("HabitatTree");
        Assert.That(held.How, Does.StartWith("Your can is ready. Left-click"));
        Assert.That(held.Checks[2], Does.Not.Contain("Press H"));
        report.Remaining.Add("A");
        Assert.That(ReadWith(null).How, Does.Contain("Press C for the blue can. Left-click"));
        report.Unpaired.Add("MA-A-0001");
        Assert.That(ReadWith("CropTree").How, Does.Contain("Press X for the orange can. Left-click"));
    }

    [TestCase(true)]
    [TestCase(false)]
    public void TheSecondHalfFollowsTheActualPinDistanceAndLens(bool alreadyOn)
    {
        var walk = new RackFieldVisit(RackVisit.SecondHalf, 0, map, new JObject(), null);
        var pin = new RackWaypoint();
        var report = new RackHalfReport { HabitatAvailable = true };
        var lens = alreadyOn ? RackLens.On : RackLens.Off;
        string ReadAt(bool raised, float z = 30) => walk.Guide(new Vector2(6, z), 0, raised, Vector2.up, false, false,
            new Rect(0, 0, 20, 20), half: report, pin: pin, lens: lens).How;
        Assert.That(ReadAt(false), Does.Contain("Tab"));
        pin.Set(0, new RackCrown("B", "beech", "", new Vector2(6, 25), 2));
        Assert.That(ReadAt(true), Does.Contain("Click a tree in the dashed second half"));
        pin.Set(0, map.Crowns[0]);
        Assert.That(ReadAt(true), Does.Contain("Waypoint set"));
        Assert.That(ReadAt(false), Does.Contain("Walk to"));
        pin.Clear();
        Assert.That(ReadAt(false), Does.Contain("Press Tab"));
        pin.Set(0, map.Crowns[0]);
        if (!alreadyOn)
        {
            Assert.That(ReadAt(false, 11), Does.Contain("Press F for Crop Lens"));
            lens = RackLens.Habitat;
            Assert.That(ReadAt(false, 11), Does.Contain("F twice"));
            lens = RackLens.On;
        }
        Assert.That(ReadAt(false, 11), Does.Contain("well-spaced"));
        pin.Clear();
        Assert.That(ReadAt(false), Does.Contain("well-spaced"));
    }

    [Test]
    public void PendingReadingsAndUnknownRivalsCannotFinishASecondHalf()
    {
        var report = new RackHalfReport { New = 1, Updating = true };
        Assert.That(report.ReadyToReview, Is.False);
        report.Updating = false;
        report.Unpaired.Add("A");
        report.AwaitingRivals.Add("A");
        Assert.That(report.ReadyToReview, Is.False);
        report.AwaitingRivals.Clear();
        Assert.That(report.ReadyToReview, Is.False);
        report.NoRival.Add("A");
        Assert.That(report.ReadyToReview, Is.True, "no available rival or habitat trunk");
        report.HabitatAvailable = true;
        Assert.That(report.ReadyToReview, Is.False);
    }

    [Test]
    public void LensFocusOnlyTracksMarkedTreesWithinReach()
    {
        var focus = new RackLensFocus();
        focus.Begin(true, Vector2.zero, Vector2.up);
        focus.Consider("far", Vector2.up * 17.2f, true, true);
        focus.Consider("behind", Vector2.down, true, false);
        focus.Consider("gap", Vector2.up * 4, false, false);
        focus.Consider("nearer", Vector2.up * 3, false, false);
        focus.End();
        Assert.That(focus.Crop, Is.Null);
        focus.Begin(true, Vector2.zero, Vector2.up);
        focus.Consider("near", Vector2.up * 4.9f, true, false);
        focus.Consider("gap", Vector2.up, false, false);
        focus.End();
        Assert.That(focus.Crop, Is.EqualTo("near"));
    }

    [Test]
    public void PreviewAndHeldGroupsFadeTowardsTheirOwnReleaseDistances()
    {
        var lens = new RackLensFocus();
        lens.Begin(true, Vector2.zero, Vector2.up);
        lens.Consider("A", Vector2.up * 16f, true, false);
        lens.End();
        Assert.That(lens.Strength(16f), Is.EqualTo(.5f).Within(.001f));
        Assert.That(lens.Strength(17), Is.Zero);
        lens.Begin(true, Vector2.zero, Vector2.up);
        lens.Consider("A", Vector2.up * 4, true, true);
        lens.End();
        Assert.That(lens.Strength(15), Is.EqualTo(1));
        Assert.That(lens.Strength(17), Is.EqualTo(.5f).Within(.001f));
        Assert.That(lens.Strength(18.6f), Is.InRange(.001f, .05f));
        Assert.That(lens.Strength(19), Is.Zero);
    }

    [Test]
    public void LockSwitchesAndCannotSurviveTurningOffOrLosingTheMark()
    {
        var focus = new RackLensFocus();
        string Frame(bool on, string aim = null, bool stillMarked = true)
        {
            focus.Begin(on, Vector2.zero, Vector2.down);
            focus.Consider("a", Vector2.up, true, aim == "a");
            if (stillMarked) focus.Consider("b", Vector2.up * 2, true, aim == "b");
            focus.End();
            return focus.Crop;
        }
        Assert.That(Frame(true, "a"), Is.EqualTo("a"));
        Assert.That(Frame(true, "b"), Is.EqualTo("b"));
        Assert.That(Frame(true), Is.EqualTo("b"));
        Assert.That(Frame(true, stillMarked: false), Is.Null);
        Assert.That(Frame(true, "a"), Is.EqualTo("a"));
        Assert.That(Frame(false), Is.Null);
        Assert.That(Frame(true), Is.Null);
    }

    [Test]
    public void FocusPrefersNearerTreesButDoesNotShuffleAtTheMidpoint()
    {
        var lens = new RackLensFocus();
        string Frame(float a, float b, bool aimB = false)
        {
            lens.Begin(true, Vector2.zero, Vector2.up);
            lens.Consider("A", Vector2.up * a, true, false);
            lens.Consider("B", Vector2.up * b, true, aimB);
            lens.End();
            return lens.Crop;
        }
        Assert.That(Frame(7, 9), Is.EqualTo("A"));
        Assert.That(Frame(8.1f, 7.9f), Is.EqualTo("A"));
        Assert.That(Frame(10, 6), Is.EqualTo("B"));
        Assert.That(Frame(4, 13, true), Is.EqualTo("B"));
        Assert.That(Frame(4, 13), Is.EqualTo("B"), "Facing a nearer tree is not a new aim");
        Assert.That(Frame(4, 20), Is.EqualTo("A"));
    }

    [Test]
    public void TurningAndWalkingAcrossAnotherGroupKeepsTheAimedCrop()
    {
        var lens = new RackLensFocus();
        for (int distance = 1; distance <= 15; distance++)
        {
            lens.Begin(true, Vector2.zero, distance % 2 == 0 ? Vector2.left : Vector2.right);
            lens.Consider("held", Vector2.up * distance, true, distance == 1);
            lens.Consider("other", Vector2.right, true, false);
            lens.End();
            Assert.That(lens.Crop, Is.EqualTo("held"));
            Assert.That(lens.Strength(distance), Is.EqualTo(1));
        }
    }
}
