using System.Collections.Generic;
using NUnit.Framework;
using UnityEngine;

// The tablet map's zoom and pan limits, its keys, and the hand anchors for the can and tablet.
public sealed class RackTabletTests
{
    static readonly Rect Racks = Rect.MinMaxRect(0, 0, 40, 40);
    static readonly Rect Plot = new(0, 0, 500, 400);

    // Panel coordinates. The first obstacle is the player, followed by the painted symbols.
    static void CheckNumbers(float scale, Vector2[] trunks, params Vector2[] symbols)
    {
        var centres = new Vector2?[trunks.Length];
        var points = System.Array.ConvertAll(trunks, t => (Vector2?)t);
        RackTablet.PlaceNumbers(Plot, scale, points, new List<Vector2>(symbols), centres);
        for (int i = 0; i < trunks.Length; i++)
        {
            Assert.That(centres[i].HasValue, Is.True, $"Missing number for row {i + 1}");
            Vector2 point = centres[i].Value;
            float offset = Vector2.Distance(point, trunks[i]);
            // A mark at a corner is itself moved onto the page. Allow only that extra distance.
            Vector2 onPage = new(Mathf.Clamp(trunks[i].x, 14, Plot.width - 14),
                Mathf.Clamp(trunks[i].y, 14, Plot.height - 14));
            Assert.That(Vector2.Distance(point, onPage), Is.LessThanOrEqualTo(34), $"Row {i + 1} too far from trunk");
            Assert.That(point.x, Is.InRange(14, Plot.width - 14));
            Assert.That(point.y, Is.InRange(14, Plot.height - 14));
            for (int j = 0; j < trunks.Length; j++)
            {
                if (j != i)
                    Assert.That(Vector2.Distance(point, trunks[j]), Is.GreaterThan(offset), $"Row {i + 1} reads as {j + 1}");
                if (j < i)
                    Assert.That(Vector2.Distance(point, centres[j].Value), Is.GreaterThanOrEqualTo(28), "Numbers overlap");
            }
            Assert.That(Vector2.Distance(point, symbols[0]), Is.GreaterThanOrEqualTo(14 + Mathf.Clamp(scale * 1.1f, 9, 19)));
            for (int j = 1; j < symbols.Length; j++)
                Assert.That(Vector2.Distance(point, symbols[j]), Is.GreaterThanOrEqualTo(14 + Mathf.Min(scale * .85f,
                    Mathf.Max(9, RackTablet.SymbolSize(scale)) + 3.5f)), "Obscured paint symbol");
        }
    }

    [Test]
    public void MapNumbersKeepTheFellMarkAndItsRankTogether()
    {
        var fell = new Vector2(210, 220);
        CheckNumbers(22, new[] { fell, new Vector2(265, 214), new Vector2(157, 217) },
            Plot.center, fell, new Vector2(209, 174));
    }

    [Test]
    public void MapNumbersFitTheDenseHillsideAroundTree145()
    {
        // Rack 2, upright. The first competitor is a Habitat Tree beside two Crop Trees.
        CheckNumbers(14.5f, new Vector2[] { new(208, 173), new(240, 206), new(207, 150), new(270, 202), new(232, 144) },
            Plot.center, new Vector2(208, 173), new Vector2(235, 178), new Vector2(275, 173));
    }

    [Test]
    public void MapNumbersClearTheArrowWhenThePlayerIsBesideATrunk()
    {
        CheckNumbers(19, new[] { Plot.center + Vector2.right * 10 }, Plot.center);
    }

    [Test]
    public void MapNumbersStayInsideTheCornerEvenWithAMark()
    {
        CheckNumbers(20, new[] { new Vector2(1, 2) }, Plot.center, new Vector2(14, 14));
    }

    [TestCase(22)]
    [TestCase(70)]
    public void MapNumbersStayNearestTheirOwnTrunkWhenZooming(float scale)
    {
        CheckNumbers(scale, new[] { Plot.center, Plot.center + new Vector2(25, -25) }, Vector2.zero);
    }

    [Test]
    public void MapNumbersIncludeOnlyVisibleTrunksOnTheWiderMap()
    {
        Vector2?[] trunks = { new Vector2(225, 195), null, new Vector2(260, 185),
            new Vector2(260, 211), new Vector2(501, 198) };
        var centres = new Vector2?[trunks.Length];
        RackTablet.PlaceNumbers(Plot, 7, trunks, new List<Vector2> { Plot.center, trunks[0].Value }, centres);
        Assert.That(centres[1], Is.Null);
        Assert.That(centres[4], Is.Null);
        foreach (int i in new[] { 0, 2, 3 })
        {
            Assert.That(centres[i].HasValue, Is.True, $"Missing number for row {i + 1}");
            Assert.That(Vector2.Distance(centres[i].Value, Plot.center), Is.GreaterThanOrEqualTo(19));
            Assert.That(Vector2.Distance(centres[i].Value, trunks[0].Value), Is.GreaterThanOrEqualTo(16));
        }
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
        Assert.That(RackTabletView.Bearing(heading), Is.EqualTo($"North up   ·   Facing {compass}   {angle:000}°"));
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
    public void TabLocksTheCursorToWalkAndLoweringFreesItAgain()
    {
        var display = new RackDisplay();
        Assert.That(RackKeys.TabletWalks(display), Is.False);
        Assert.That(RackKeys.TabletPans(display), Is.False, "the map keys do nothing on foot");
        display.Toggle();
        Assert.That(RackKeys.TabletPans(display), Is.True, "raised, the cursor starts free on the map");
        Assert.That(RackKeys.TabletWalks(display), Is.False);
        RackKeys.ToggleTabletWalk(display);
        Assert.That(RackKeys.TabletWalks(display), Is.True);
        Assert.That(RackKeys.TabletPans(display), Is.False, "with the cursor locked, WASD walks");
        display.Toggle();
        Assert.That(display.TabletWalk, Is.False, "lowering returns to normal looking");
        display.Toggle();
        Assert.That(RackKeys.TabletPans(display), Is.True);
        display.Toggle();
        RackKeys.ToggleTabletWalk(display);
        Assert.That(display.TabletWalk, Is.False, "Tab on foot is the cursor key, not the tablet's");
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
            foreach (var hold in new[] { TabletHold.Straight, TabletHold.Portrait })
            {
                tablet.Present(hold, false);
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
            }
            tablet.Hide();
            Assert.That(anchor.gameObject.activeSelf, Is.False);
        }
        finally
        {
            CleanUp(eye, made, RackTabletBody.AnchorName, "Tablet display");
        }
    }
}
