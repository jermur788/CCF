using NUnit.Framework;
using UnityEngine;

// The tablet map's zoom and pan limits, its keys, and the hand anchors for the can and tablet.
public sealed class RackTabletTests
{
    static readonly Rect Racks = Rect.MinMaxRect(0, 0, 40, 40);
    static readonly Rect Plot = new(0, 0, 500, 400);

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
