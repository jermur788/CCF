using System.Linq;
using System.Collections.Generic;
using NUnit.Framework;
using UnityEngine;

// The tablet map's zoom and pan limits, its keys, and the hand anchors for the can and tablet.
public sealed class RackTabletTests
{
    static readonly Rect Racks = Rect.MinMaxRect(0, 0, 40, 40);
    static readonly Rect Plot = new(0, 0, 500, 400);

    [Test]
    public void ClippedRackDashesNeverMoveAnOutsideEdgeOntoTheGlass()
    {
        foreach (float width in new[] { 1.4f, 2, 3.5f, 4.5f, 7 })
        foreach (float height in new[] { 617f, 541f, 559f })
        {
            var area = new Rect(0, 0, 500, height);
            float margin = width / 2 + 1;
            var a = new Vector2(220, height - 12);
            var b = new Vector2(220, height + 3);
            Assert.That(RackInk.ClipDash(area, width, ref a, ref b), Is.True);
            Assert.That(b.y, Is.EqualTo(height - margin));
            a = new Vector2(220, height + 1);
            b = a + Vector2.right * 15;
            Assert.That(RackInk.ClipDash(area, width, ref a, ref b), Is.False);
            a = new Vector2(6, 40);
            b = new Vector2(-9, 40);
            Assert.That(RackInk.ClipDash(area, width, ref a, ref b), Is.True);
            Assert.That(b.x, Is.EqualTo(margin));
        }
    }

    [Test]
    public void BothRackHalvesKeepTheirStrokeInsideThePlotAtEveryWheelStep()
    {
        const float width = 7, inset = width / 2 + 1;
        foreach (var plot in new[] { new Rect(0, 0, 500, 617), new Rect(0, 0, 1100, 541) })
        foreach (float z in new[] { 0f, 20f })
        {
            var half = new Rect(0, z, 20, 20);
            var view = RackTabletView.Fit(Racks);
            while (true)
            {
                foreach (var offset in new[] { Vector2.zero, Vector2.down, Vector2.up, Vector2.left, Vector2.right })
                {
                    var pan = view.Pan(offset * 100, Racks);
                    Vector2 At(Vector2 point) => pan.Project(point, plot, Racks);
                    var corners = new[] { At(half.min), At(half.min + Vector2.right * 20),
                        At(half.max), At(half.max - Vector2.right * 20) };
                    for (int i = 0; i < 4; i++)
                    {
                        var a = corners[i];
                        var b = corners[(i + 1) % 4];
                        if (!RackInk.ClipDash(plot, width, ref a, ref b)) continue;
                        foreach (var p in new[] { a, b })
                        {
                            Assert.That(p.x, Is.InRange(inset, plot.width - inset));
                            Assert.That(p.y, Is.InRange(inset, plot.height - inset));
                        }
                    }
                }
                if (view.Zoom >= RackTabletView.MaxZoom) break;
                view = view.ZoomAt(RackTabletView.WheelStep, half.center, Racks);
            }
        }
    }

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
    public void UprightMapFillsTheActiveHalf()
    {
        var frame = new Rect(0, 0, 500, 617);
        var stand = new Rect(0, 0, 40, 40);
        var rack = new Rect(0, 0, 20, 40);
        var half = new Rect(0, 0, 20, 20);
        // Filling a half is a deliberate zoom now. The lesson outline never crops the opening.
        var opening = RackTablet.ViewForBounds(default, default, stand);
        Assert.That(frame.Contains(opening.Project(rack.max, frame, stand)), Is.True);
        float fill = (frame.height - 22) / (half.height * opening.Scale(frame, stand));
        var zoomed = opening.ZoomAt(fill, half.center, stand);
        var view = zoomed.Pan(half.center - zoomed.Centre, stand);
        Vector2 At(Vector2 p) => view.Project(p, frame, stand);
        var diagonal = At(half.max) - At(half.min);
        Assert.That(-diagonal.y, Is.EqualTo(frame.height - 22).Within(.1));
        Assert.That(diagonal.x, Is.EqualTo(-diagonal.y).Within(.1));
        Assert.That(At(half.center), Is.EqualTo(frame.center));
    }

    [Test]
    public void UprightMapShowsTheWholeWorkingRackWithContext()
    {
        var frame = new Rect(0, 0, 500, 617);
        var stand = new Rect(0, 0, 40, 40);
        foreach (float x in new[] { 0, 20 })
        {
            var rack = new Rect(x, 0, 20, 40);
            var view = RackTablet.ViewForBounds(default, default, stand);
            Vector2 At(Vector2 p) => view.Project(p, frame, stand);
            var diagonal = At(rack.max) - At(rack.min);
            Assert.That(-diagonal.y, Is.LessThan(frame.height - 40));
            Assert.That(diagonal.x * 2, Is.EqualTo(-diagonal.y).Within(.1));
            Assert.That(frame.Contains(At(rack.min)) && frame.Contains(At(rack.max)), Is.True);
            Assert.That(frame.Contains(At(stand.center)), Is.True);
        }
    }

    [TestCase(6)]
    [TestCase(12)]
    [TestCase(22)]
    [TestCase(70)]
    public void AdjacentRivalsArePickedAtTheirTrunksAtEveryZoom(float scale)
    {
        var trees = Enumerable.Range(1, 5).Select(i =>
            (i.ToString(), Plot.center + Vector2.right * i * scale, Mathf.Max(14, 1.5f * scale))).ToArray();
        foreach (var (id, point, _) in trees)
            Assert.That(RackTablet.Pick(point, trees), Is.EqualTo(id));
        Assert.That(RackTablet.Pick(Vector2.zero, trees), Is.Null);
    }

    [TestCase("A", "A")]
    [TestCase("B", "B")]
    [TestCase("unmarked", "A")]
    [TestCase(null, "A")]
    public void OnlyAPickedCropChangesTheMapComparison(string pick, string expected)
    {
        var pointer = new MapPointer();
        string Focus() => pointer.Focus(id => id is "A" or "B", () => "A");
        pointer.Click(pick, Plot.center);
        pointer.Point("B", Plot.center);
        Assert.That(pointer.Hovered, Is.Null);
        for (int frame = 0; frame < 30; frame++)
        {
            pointer.Point("A", Plot.center + Vector2.right * 20);
            Assert.That(pointer.Hovered, Is.EqualTo("A"));
            Assert.That(Focus(), Is.EqualTo(expected));
        }
        pointer.Keep(id => id != "B");
        Assert.That(Focus(), Is.EqualTo("A"));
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
    public void ReopeningKeepsZoomOnlyWhenTheArrowIsStillOnTheSameRackAndOnTheGlass()
    {
        var zoomed = new RackTabletView(3, new Vector2(18, 12));
        bool Refit(int rack, float x, float z) =>
            RackTablet.NeedsRefit(0, rack, zoomed, Plot, Racks, new Vector2(x, z));
        Assert.That(Refit(0, 15, 14), Is.False);
        Assert.That(Refit(0, 15, 33), Is.True);
        Assert.That(Refit(1, 21, 12), Is.True, "a visible arrow on a different rack still needs the full map");
        Assert.That(Refit(1, 35, 29), Is.True);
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
