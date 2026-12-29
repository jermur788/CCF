using System.Linq;
using System.Collections.Generic;
using NUnit.Framework;
using UnityEngine;

// The tablet map's zoom and pan limits, its keys, and the hand anchors for the can and tablet.
public sealed class RackTabletTests
{
    static readonly Rect Racks = Rect.MinMaxRect(0, 0, 40, 40);
    static readonly Rect Plot = new(0, 0, 500, 400);

    [TestCase(6, true)]
    [TestCase(7, false)]
    public void WorldPressOnlyPicksIfItNeverCrossedTheDragThreshold(int travel, bool picks)
    {
        var press = new MapGesture();
        var start = new Vector2(640, 360);
        press.Press(start);
        var delta = press.Hold(start + Vector2.right * travel);
        Assert.That(delta.x, Is.EqualTo(picks ? 0 : travel));
        press.Hold(start);
        Assert.That(press.Release(), Is.EqualTo(picks));
        press.Press(start);
        press.Cancel();
        Assert.That(press.Release(), Is.False);
        Assert.That(RackGestures.CanSpray(true, true, true, false, true), Is.False);
    }

    [TestCase(true)]
    [TestCase(false)]
    public void EitherButtonPicksButADragCannotMoveThePin(bool right)
    {
        var display = new RackDisplay();
        var gesture = new MapGesture();
        var a = new RackCrown("A-1", "sitka-spruce", "", Vector2.up, 2);
        var b = new RackCrown("A-2", "sitka-spruce", "", Vector2.right, 2);
        var pin = display.Waypoint;
        display.Toggle();
        gesture.Press(Vector2.zero, right);
        Assert.That(gesture.Right, Is.EqualTo(right));
        Assert.That(gesture.Release(), Is.True);
        pin.Set(0, a);
        gesture.Press(Vector2.zero, right);
        gesture.Hold(Vector2.up * 12);
        gesture.Hold(Vector2.zero);
        Assert.That(gesture.Release(), Is.False);
        Assert.That(pin.Id, Is.EqualTo(a.Id));
        pin.Set(0, b);
        display.Toggle();
        Assert.That(pin.Point, Is.EqualTo(b.Point));
        Assert.That(new RackDisplay().Waypoint.Id, Is.Null);
        pin.Clear();
        Assert.That(pin.Id, Is.Null);
        pin.Set(0, b);
        pin.Check(new[] { new RackMapSummary(0, Racks, new[] { a }) });
        Assert.That(pin.Id, Is.Null);
    }

    [Test]
    public void TabletControlsAreDismissibleAndRememberedAcrossWalks()
    {
        int saved = PlayerPrefs.GetInt(RackDisplay.HelpKey, -1);
        try
        {
            PlayerPrefs.DeleteKey(RackDisplay.HelpKey);
            var display = new RackDisplay();
            display.Toggle();
            display.ShowTabletHelpOnce();
            Assert.That(display.TabletHelp, Is.True);
            display.DismissTabletHelp();
            Assert.That(display.TabletHelp, Is.False);
            display.Toggle();
            display.Toggle();
            display.ShowTabletHelpOnce();
            Assert.That(display.TabletHelp, Is.False);
            var second = new RackDisplay();
            second.Toggle();
            second.ShowTabletHelpOnce();
            Assert.That(second.TabletHelp, Is.False);
        }
        finally
        {
            if (saved == -1) PlayerPrefs.DeleteKey(RackDisplay.HelpKey);
            else PlayerPrefs.SetInt(RackDisplay.HelpKey, saved);
            PlayerPrefs.Save();
        }
    }

    [Test]
    public void UprightMapFillsTheActiveHalfAndLeavesEachRankedTrunkClear()
    {
        var frame = new Rect(0, 0, 500, 617);
        var stand = new Rect(0, 0, 40, 40);
        var half = new Rect(0, 0, 20, 20);
        var view = RackTablet.UprightOpening(frame, stand, half);
        Vector2 At(Vector2 p) => view.Project(p, frame, stand);
        var diagonal = At(half.max) - At(half.min);
        Assert.That(-diagonal.y, Is.EqualTo(frame.height - 22).Within(.1));
        Assert.That(diagonal.x, Is.EqualTo(-diagonal.y).Within(.1));
        var trunks = new Vector2?[] { new(4,4), new(6,5), new(8,7), new(10,4), new(23,24) };
        var boxes = new Rect?[5];
        RackTablet.PlaceTags(frame, trunks, System.Array.ConvertAll(trunks, _ => new Vector2(76,34)),
            new List<(Vector2, float)>(), System.Array.Empty<Rect>(), boxes);
        foreach (var box in boxes)
        {
            Assert.That(box.HasValue, Is.True);
            foreach (var trunk in trunks) Assert.That(box.Value.Contains(trunk.Value), Is.False);
            Assert.That(System.Array.FindAll(boxes, b => b.Value.Overlaps(box.Value)).Length, Is.EqualTo(1));
        }
    }

    // Panel coordinates. The first disc is the player's arrow, followed by the paint badges at marked trunks.
    // Every badge is 22 high and 58 wide, the largest the map draws.
    static Rect?[] CheckTags(float scale, Vector2?[] trunks, params Vector2[] marks)
    {
        var sizes = System.Array.ConvertAll(trunks, _ => new Vector2(58, 22));
        var discs = new List<(Vector2, float)> { (Plot.center, RackTablet.ArrowRadius(scale)) };
        foreach (var mark in marks) discs.Add((mark, RackTablet.BadgeRadius(scale)));
        var pills = new List<Rect> { new(8, 8, 200, 24), new(Plot.width - 60, 8, 52, 24) };
        var boxes = new Rect?[trunks.Length];
        RackTablet.PlaceTags(Plot, trunks, sizes, discs, pills, boxes);
        for (int i = 0; i < trunks.Length; i++)
        {
            if (trunks[i] is not Vector2 trunk || !Plot.Contains(trunk))
            {
                Assert.That(boxes[i], Is.Null, $"Row {i + 1} is off the map");
                continue;
            }
            Assert.That(boxes[i].HasValue, Is.True, $"Missing badge for row {i + 1}");
            var box = boxes[i].Value;
            Assert.That(box.xMin >= 1 && box.yMin >= 1 && box.xMax <= Plot.width - 1 && box.yMax <= Plot.height - 1, Is.True, $"Row {i + 1} off the glass");
            float own = Gap(box, trunk);
            Assert.That(own, Is.InRange(3f, 40f), $"Row {i + 1}: beside its trunk, never over it");
            for (int j = 0; j < trunks.Length; j++)
            {
                if (j == i || trunks[j] is not Vector2 other) continue;
                Assert.That(Gap(box, other), Is.GreaterThanOrEqualTo(3), $"Row {i + 1} covers trunk {j + 1}");
                Assert.That(Gap(box, other), Is.GreaterThan(own), $"Row {i + 1} reads as {j + 1}");
                if (j < i && boxes[j] is Rect earlier) Assert.That(box.Overlaps(earlier), Is.False, "Badges overlap");
            }
            foreach (var (centre, radius) in discs)
                Assert.That(Gap(box, centre), Is.GreaterThanOrEqualTo(radius), $"Row {i + 1} covers the arrow or a paint badge");
            foreach (var pill in pills) Assert.That(box.Overlaps(pill), Is.False, $"Row {i + 1} under a pill");
        }
        return boxes;
    }

    static float Gap(Rect r, Vector2 p) =>
        Vector2.Distance(p, new Vector2(Mathf.Clamp(p.x, r.xMin, r.xMax), Mathf.Clamp(p.y, r.yMin, r.yMax)));

    [Test]
    public void MapBadgesKeepTheFellMarkAndItsRankTogether()
    {
        var fell = new Vector2(210, 220);
        CheckTags(22, new Vector2?[] { fell, new Vector2(265, 214), new Vector2(157, 217) }, fell, new Vector2(209, 174));
    }

    [Test]
    public void MapBadgesFitTheDenseHillsideAroundTree145()
    {
        // Rack 2, upright. The first competitor is a Habitat Tree beside two Crop Trees.
        CheckTags(14.5f, new Vector2?[] { new Vector2(208, 173), new Vector2(240, 206), new Vector2(207, 150), new Vector2(270, 202), new Vector2(232, 144) },
            new Vector2(208, 173), new Vector2(235, 178), new Vector2(275, 173));
    }

    [Test]
    public void AllFiveBadgesShowWhenOneIsMarkedToFellAndOneIsACropTree()
    {
        // The second competitor is marked to fell and the fourth is itself a Crop Tree, so both carry paint
        // badges on their trunks. Each still gets its own number.
        var fell = new Vector2(240, 180);
        var crop = new Vector2(205, 230);
        var boxes = CheckTags(16, new Vector2?[] { new Vector2(222, 200), fell, new Vector2(262, 212), crop, new Vector2(250, 240) }, fell, crop);
        Assert.That(System.Array.TrueForAll(boxes, b => b.HasValue), Is.True);
    }

    [Test]
    public void MapBadgesClearTheArrowWhenThePlayerIsBesideATrunk()
    {
        CheckTags(19, new Vector2?[] { Plot.center + Vector2.right * 10 });
    }

    [Test]
    public void MapBadgesStayInsideTheCornerEvenWithAMark()
    {
        CheckTags(20, new Vector2?[] { new Vector2(3, 390) }, new Vector2(12, 388));
    }

    [TestCase(22)]
    [TestCase(70)]
    public void MapBadgesStayNearestTheirOwnTrunkWhenZooming(float scale)
    {
        CheckTags(scale, new Vector2?[] { Plot.center + new Vector2(-40, 30), Plot.center + new Vector2(-15, 5) });
    }

    [Test]
    public void MapBadgesIncludeOnlyVisibleTrunksOnTheWiderMap()
    {
        var boxes = CheckTags(7, new Vector2?[] { new Vector2(225, 195), null, new Vector2(260, 185),
            new Vector2(260, 211), new Vector2(501, 198) }, new Vector2(225, 195));
        Assert.That(boxes[1], Is.Null);
        Assert.That(boxes[4], Is.Null);
    }

    // Rack 2's Trees 92 and 95 in the mixed walk: two Crop Trees, each one of the other's competitors. One frame of
    // the tablet, in its own order: the pointer names a tree using the badges placed last frame, the map works out
    // which Crop Tree it ranks, then places that tree's badges. With the pointer held still nothing may change.
    sealed class TwoCropTrees
    {
        public readonly MapPointer Pointer = new();
        public string Focus;
        public string[] Ids;
        public Rect?[] Boxes = new Rect?[5];
        readonly Dictionary<string, Vector2> at = new()
        {
            ["A"] = new(20, 20), ["B"] = new(21.6f, 20.4f), ["c"] = new(18.6f, 21.2f), ["d"] = new(20.8f, 18.4f),
            ["e"] = new(18.8f, 18.6f), ["f"] = new(21.2f, 22), ["g"] = new(23.2f, 19.2f), ["h"] = new(22.8f, 21.8f),
        };
        readonly Dictionary<string, string[]> ranks = new()
        {
            ["A"] = new[] { "c", "d", "B", "e", "f" },
            ["B"] = new[] { "g", "A", "h", "d", "f" },
        };
        readonly RackTabletView view = new RackTabletView(4, new Vector2(20.5f, 20)).Clamped(Racks);
        Rect Area => Plot;

        public TwoCropTrees() => Place();

        public Vector2 Trunk(string id) => view.Project(at[id], Area, Racks);

        public void Frame(Vector2 point, bool click = false)
        {
            float scale = view.Scale(Area, Racks);
            string under = RackTablet.Pick(point, Boxes, Ids, at.Select(t => (t.Key, Trunk(t.Key), Mathf.Max(14, 1.5f * scale))));
            if (click) Pointer.Click(under, point);
            else Pointer.Point(under, point);
            Place();
        }

        void Place()
        {
            // The walk has no list open, so without a pick the map ranks the Crop Tree nearest the player, A.
            Focus = Pointer.Focus(ranks.ContainsKey, () => "A");
            Ids = ranks[Focus];
            float scale = view.Scale(Area, Racks);
            var trunks = System.Array.ConvertAll(Ids, id => (Vector2?)Trunk(id));
            var sizes = System.Array.ConvertAll(Ids, _ => new Vector2(58, RackTablet.TagHeight(scale)));
            var discs = new List<(Vector2, float)> { (view.Project(new Vector2(20.5f, 17), Area, Racks), RackTablet.ArrowRadius(scale)),
                (Trunk("A"), RackTablet.BadgeRadius(scale)), (Trunk("B"), RackTablet.BadgeRadius(scale)) };
            var pills = new List<Rect> { new(9, 9, 220, 30), new(Plot.width - 60, 9, 51, 30) };
            Boxes = new Rect?[5];
            RackTablet.PlaceTags(Plot, trunks, sizes, discs, pills, Boxes);
        }

        public string Picture() => Focus + ":" + string.Join(",", Ids) + ":" + string.Join(";", System.Array.ConvertAll(Boxes, b => b?.ToString() ?? "-"));
    }

    [Test]
    public void AStillPointerOnACropTreesBadgeGivesAStillMap()
    {
        var map = new TwoCropTrees();
        Assert.That(map.Focus, Is.EqualTo("A"));
        // Badge 3 of Crop Tree A belongs to B, itself a Crop Tree.
        var onBadge = map.Boxes[2].Value.center;
        string first = map.Picture();
        for (int frame = 0; frame < 30; frame++)
        {
            map.Frame(onBadge);
            Assert.That(map.Pointer.Hovered, Is.EqualTo("B"), $"frame {frame}: the badge names its own tree");
            Assert.That(map.Focus, Is.EqualTo("A"), $"frame {frame}: pointing does not re-rank the map");
            Assert.That(map.Picture(), Is.EqualTo(first), $"frame {frame}: the badges stay put");
        }

        // A click picks B, which now ranks its own competitors; another of the new badges may lie under the pointer.
        map.Frame(onBadge, click: true);
        Assert.That(map.Pointer.Picked, Is.EqualTo("B"));
        string picked = map.Picture();
        Assert.That(map.Focus, Is.EqualTo("B"));
        for (int frame = 0; frame < 30; frame++)
        {
            map.Frame(onBadge);
            Assert.That(map.Focus, Is.EqualTo("B"), $"frame {frame} after the click: the pick keeps the map");
            Assert.That(map.Pointer.Hovered, Is.Null, $"frame {frame} after the click: the card keeps the tree just picked");
            Assert.That(map.Picture(), Is.EqualTo(picked), $"frame {frame} after the click: the badges stay put");
        }

        // Moved on, the pointer names what is under it again, and still never re-ranks the map.
        foreach (var crop in new[] { "A", "B" })
        {
            var trunk = map.Trunk(crop);
            for (int frame = 0; frame < 30; frame++)
            {
                map.Frame(trunk);
                Assert.That(map.Pointer.Hovered, Is.EqualTo(crop), $"frame {frame} on Crop Tree {crop}'s trunk");
                Assert.That(map.Picture(), Is.EqualTo(picked), $"frame {frame} on Crop Tree {crop}'s trunk: still B's badges");
            }
        }
    }

    [Test]
    public void AStillPointerOnACropTreesOwnTrunkGivesAStillMap()
    {
        foreach (var crop in new[] { "A", "B" })
        {
            var map = new TwoCropTrees();
            string first = map.Picture();
            for (int frame = 0; frame < 30; frame++)
            {
                map.Frame(map.Trunk(crop));
                Assert.That(map.Pointer.Hovered, Is.EqualTo(crop), $"frame {frame} on {crop}");
                Assert.That(map.Picture(), Is.EqualTo(first), $"frame {frame} on {crop}: the map keeps ranking A");
            }
        }
    }

    [Test]
    public void PointingAtAMovedBadgeNamesItsOwnTree()
    {
        // Two trunks close together, under a metre apart at this zoom.
        Vector2 first = new(250, 200), second = new(276, 200);
        var boxes = CheckTags(30, new Vector2?[] { first, second });
        var trees = new[] { ("first", first, 40f), ("second", second, 40f) };
        var ids = new[] { "first", "second" };
        for (int i = 0; i < 2; i++)
        {
            var box = boxes[i].Value;
            foreach (var point in new[] { box.center, box.min + Vector2.one, box.max - Vector2.one })
                Assert.That(RackTablet.Pick(point, boxes, ids, trees), Is.EqualTo(ids[i]), $"a point on badge {i + 1}");
        }
        Assert.That(RackTablet.Pick(first + Vector2.up * 2, boxes, ids, trees), Is.EqualTo("first"), "off a badge, the nearest crown");
        Assert.That(RackTablet.Pick(new Vector2(5, 380), boxes, ids, trees), Is.Null, "nothing in reach");
        // A badge moved so far that its middle is nearer the other tree's trunk still names its own tree.
        var moved = new Rect?[] { null, new Rect(200, 215, 58, 22) };
        Vector2 middle = moved[1].Value.center;
        Assert.That(Vector2.Distance(middle, first), Is.LessThan(Vector2.Distance(middle, second)));
        Assert.That(RackTablet.Pick(middle, new Rect?[2], ids, trees), Is.EqualTo("first"), "without the badge, the crown nearest");
        Assert.That(RackTablet.Pick(middle, moved, ids, trees), Is.EqualTo("second"));
    }

    [TestCase(0, 1, "N", 0)]
    [TestCase(1, 1, "NE", 45)]
    [TestCase(1, 0, "E", 90)]
    [TestCase(0, -1, "S", 180)]
    [TestCase(-1, 0, "W", 270)]
    public void NotebookOnlyTheArrowTurns(float east, float north, string compass, int angle)
    {
        var view = RackTabletView.Fit(Racks);
        var heading = new Vector2(east, north);
        var arrow = RackTabletView.Arrow(heading);
        Assert.That(arrow, Is.EqualTo(new Vector2(east, -north).normalized));
        Assert.That(RackTabletView.Bearing(heading), Is.EqualTo($"North up · Facing {compass} {angle:000}°"));
        Assert.That(RackTabletView.North, Is.EqualTo(Vector2.down));
        var tree = view.Project(Racks.center + new Vector2(3, 5), Plot, Racks);
        Assert.That(tree, Is.EqualTo(Plot.center + new Vector2(3, -5) * view.Scale(Plot, Racks)));
    }

    [Test]
    public void ZoomStaysBetweenTheWholeMapAndEightTimes()
    {
        var view = RackTabletView.Fit(Racks);
        Assert.That(view.Zoom, Is.EqualTo(RackTabletView.MinZoom));
        for (int i = 0; i < 40; i++) view = view.ZoomAt(RackTabletView.WheelStep, new Vector2(3, 37), Racks);
        Assert.That(view.Zoom, Is.EqualTo(RackTabletView.MaxZoom));
        for (int i = 0; i < 40; i++) view = view.ZoomAt(1 / RackTabletView.WheelStep, new Vector2(3, 37), Racks);
        Assert.That(view.Zoom, Is.EqualTo(RackTabletView.MinZoom));
        Assert.That(view.Centre, Is.EqualTo(Racks.center), "zoomed right out, the whole map is centred again");
    }

    [Test]
    public void ZoomKeepsThePointUnderThePointer()
    {
        var view = RackTabletView.Fit(Racks).ZoomAt(2, Racks.center, Racks);
        var pointer = new Vector2(300, 150);
        var before = view.Unproject(pointer, Plot, Racks);
        var after = view.ZoomAt(RackTabletView.WheelStep, before, Racks);
        Assert.That(Vector2.Distance(after.Project(before, Plot, Racks), pointer), Is.LessThan(.01f));
        Assert.That(after.Scale(Plot, Racks), Is.EqualTo(view.Scale(Plot, Racks) * RackTabletView.WheelStep).Within(1e-3f));
    }

    [Test]
    public void PanningNeverLeavesTheRacks()
    {
        var whole = RackTabletView.Fit(Racks);
        Assert.That(whole.Pan(new Vector2(50, -50), Racks).Centre, Is.EqualTo(Racks.center), "nothing to pan at zoom 1");
        var close = new RackTabletView(4, Racks.center);
        var far = close.Pan(new Vector2(1000, 1000), Racks);
        // At four times the window is a quarter of the racks, so its centre stops 15 m from the middle.
        Assert.That(far.Centre, Is.EqualTo(new Vector2(35, 35)));
        Assert.That(close.Pan(new Vector2(-1000, -1000), Racks).Centre, Is.EqualTo(new Vector2(5, 5)));
        var broken = new RackTabletView(float.NaN, new Vector2(float.NaN, 3)).Clamped(Racks);
        Assert.That(broken.Zoom, Is.EqualTo(RackTabletView.MinZoom));
        Assert.That(broken.Centre, Is.EqualTo(Racks.center));
    }

    [Test]
    public void WasdWalksImmediatelyWithTheTabletAtEitherSize()
    {
        var display = new RackDisplay();
        Assert.That(RackKeys.TabletWalks(display), Is.False);
        display.Toggle();
        Assert.That(RackKeys.TabletWalks(display), Is.True);
        display.ToggleSize();
        Assert.That(RackKeys.TabletWalks(display), Is.True);
        display.Toggle();
        Assert.That(RackKeys.TabletWalks(display), Is.False);
    }

    // The can and tablet hang from whichever camera is Camera.main. The test scene may already
    // have one, so make a camera only when it has none, and remove everything added afterwards.
    static Camera MainEye(out GameObject made)
    {
        made = Camera.main == null ? new GameObject("Eye", typeof(Camera)) { tag = "MainCamera" } : null;
        return Camera.main;
    }

    static void CleanUp(Transform eye, GameObject made, params string[] names)
    {
        foreach (var name in names)
            for (var child = eye.Find(name); child != null; child = eye.Find(name)) Object.DestroyImmediate(child.gameObject);
        if (made != null) Object.DestroyImmediate(made);
    }

    [Test]
    public void TheCanHangsFromSprayHandAnchor()
    {
        var eye = MainEye(out var made).transform;
        try
        {
            var can = new RackCanister();
            var anchor = eye.Find(RackCanister.AnchorName);
            Assert.That(anchor, Is.Not.Null);
            Assert.That(anchor.name, Is.EqualTo("SprayHandAnchor"));
            var model = anchor.Find("Marking can");
            Assert.That(model, Is.Not.Null);
            Assert.That(anchor.gameObject.activeSelf, Is.False, "hidden until a colour is equipped");
            can.Hold("CropTree", false);
            Assert.That(anchor.gameObject.activeSelf, Is.True);
            Assert.That(anchor.localPosition.z, Is.GreaterThan(.3f), "the anchor is held out in front");
            Assert.That(model.localPosition, Is.EqualTo(Vector3.zero));
            Assert.That(model.localRotation, Is.EqualTo(Quaternion.identity));
            can.Hide();
            Assert.That(anchor.gameObject.activeSelf, Is.False);
        }
        finally
        {
            // Dispose uses Destroy, which edit mode refuses.
            CleanUp(eye, made, RackCanister.AnchorName);
        }
    }

    [Test]
    public void TheTabletHangsFromTabletHandAnchor()
    {
        var eye = MainEye(out var made).transform;
        try
        {
            var tablet = new RackTabletBody();
            var anchor = eye.Find(RackTabletBody.AnchorName);
            Assert.That(anchor, Is.Not.Null);
            Assert.That(anchor.name, Is.EqualTo("TabletHandAnchor"));
            var model = anchor.Find("Field tablet");
            Assert.That(model, Is.Not.Null);
            tablet.Present();
            Assert.That(anchor.gameObject.activeSelf, Is.True);
            Assert.That(model.localPosition, Is.EqualTo(Vector3.zero));
            Assert.That(model.localRotation, Is.EqualTo(Quaternion.identity));
            Assert.That(model.localScale, Is.EqualTo(Vector3.one));
            // The anchor carries one uniform scale, so a real-size hand stays in proportion.
            var s = anchor.localScale;
            Assert.That(s.x, Is.GreaterThan(0));
            Assert.That(s.y, Is.EqualTo(s.x).Within(1e-5f));
            Assert.That(s.z, Is.EqualTo(s.x).Within(1e-5f));
            // +Z points away from the player, so the glass faces the camera.
            Assert.That(Vector3.Dot(anchor.forward, eye.forward), Is.GreaterThan(.5f));
            tablet.Hide();
            Assert.That(anchor.gameObject.activeSelf, Is.False);
        }
        finally
        {
            CleanUp(eye, made, RackTabletBody.AnchorName, "Tablet display");
        }
    }
}
