using NUnit.Framework;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.UIElements;

public sealed class RackHandTests
{
    Camera eye;
    GameObject made;
    Transform anchor;

    [SetUp]
    public void SetUp()
    {
        if (!Camera.main) made = new GameObject("Eye", typeof(Camera)) { tag = "MainCamera" };
        eye = Camera.main;
    }

    [TearDown]
    public void TearDown()
    {
        // Runtime Dispose uses deferred destruction, unavailable in EditMode.
        if (anchor)
        {
            var mist = anchor.GetComponentInChildren<ParticleSystemRenderer>(true);
            if (mist)
            {
                Object.DestroyImmediate(mist.sharedMaterial.mainTexture);
                Object.DestroyImmediate(mist.sharedMaterial);
            }
            var glass = anchor.Find("Field tablet/TabletScreen");
            if (glass)
            {
                var display = glass.GetComponent<MeshRenderer>().sharedMaterial;
                var surface = eye.transform.Find("Tablet display");
                var panel = surface.GetComponent<UIDocument>().panelSettings;
                Object.DestroyImmediate(surface.gameObject);
                Object.DestroyImmediate(panel);
                Object.DestroyImmediate(display.mainTexture);
                Object.DestroyImmediate(display);
            }
            Object.DestroyImmediate(anchor.gameObject);
        }
        if (made) Object.DestroyImmediate(made);
    }

    MeshRenderer CheckGrip(string tool, string meshName, bool portrait = false)
    {
        Assert.That(anchor.childCount, Is.EqualTo(2));
        var mesh = anchor.GetChild(0).Find(tool);
        var hand = anchor.GetChild(1);
        var offset = portrait ? new Vector3(-.0425f, -.0425f, .00015f) : Vector3.zero;
        var turn = portrait ? Quaternion.Euler(0, 0, -90) : Quaternion.identity;
        Assert.That(Vector3.Distance(offset, hand.localPosition), Is.LessThan(.000001f));
        Assert.That(hand.localScale, Is.EqualTo(Vector3.one));
        Assert.That(hand.GetComponentsInChildren<Collider>(true), Is.Empty);
        Assert.That(hand.GetComponentsInChildren<SkinnedMeshRenderer>(true), Is.Empty);
        var grip = hand.GetComponentInChildren<MeshRenderer>();
        Assert.That(grip.GetComponent<MeshFilter>().sharedMesh.name, Is.EqualTo(meshName));
        Assert.That(Vector3.Distance(anchor.TransformPoint(offset), grip.transform.position), Is.LessThan(.0001f));
        Assert.That(Quaternion.Angle(anchor.rotation * turn * mesh.localRotation, grip.transform.rotation), Is.LessThan(.1f),
            "The hand must match the rotated tool mesh exactly once");
        Assert.That(grip.shadowCastingMode, Is.EqualTo(ShadowCastingMode.Off));
        Assert.That(grip.sharedMaterials.Length, Is.EqualTo(2));
        foreach (var material in grip.sharedMaterials)
        {
            Assert.That(material.shader.name, Is.EqualTo("CCF/Held Tool"));
            Assert.That(material.renderQueue, Is.EqualTo(2501));
            foreach (var map in new[] { "_BaseMap", "_BumpMap", "_MetallicGlossMap", "_OcclusionMap" })
                Assert.That(material.GetTexture(map), Is.Not.Null, map);
        }
        return grip;
    }

    [Test]
    public void SprayGripMatchesTheCanMeshAndKeepsItsMaterials()
    {
        var can = new RackCanister();
        anchor = eye.transform.Find(RackCanister.AnchorName);
        can.Hold("CropTree", false);
        var hand = CheckGrip("Can", "fp_hand_R_spray");
        var materials = hand.sharedMaterials;
        var canMesh = anchor.GetChild(0).GetComponentInChildren<MeshRenderer>();
        foreach (var spray in new[] { "HabitatTree", "PendingFell", "CropTree" })
        {
            can.Hold(spray, true);
            Assert.That(canMesh.sharedMaterial.name, Is.EqualTo(RackCanister.Model(spray)));
            Assert.That(hand.sharedMaterials, Is.EqualTo(materials));
        }
        can.Hide();
        Assert.That(hand.gameObject.activeInHierarchy, Is.False);
    }

    [Test]
    public void TabletGripMatchesTheCaseMeshThroughEveryHold()
    {
        var tablet = new RackTabletBody();
        anchor = eye.transform.Find(RackTabletBody.AnchorName);
        foreach (TabletHold hold in System.Enum.GetValues(typeof(TabletHold)))
        foreach (bool expanded in new[] { false, true })
        {
            tablet.Present(hold, expanded);
            var grip = CheckGrip("Body", "fp_hand_L_tablet", hold == TabletHold.Portrait);
            tablet.Hide();
            Assert.That(grip.gameObject.activeInHierarchy, Is.False);
        }
    }

    [Test]
    public void GripStaysOnTheLeftOnTheFirstFrameOfEachTurn()
    {
        var tablet = new RackTabletBody();
        anchor = eye.transform.Find(RackTabletBody.AnchorName);
        var hand = anchor.GetChild(1);
        foreach (var hold in new[] { TabletHold.Portrait, TabletHold.Straight, TabletHold.Portrait })
        {
            tablet.Present(hold, true);
            var point = hand.TransformPoint(new Vector3(-.135f, 0, 0));
            var relative = eye.transform.InverseTransformDirection(point - anchor.position) / anchor.localScale.x;
            var expected = hold == TabletHold.Portrait
                ? new Vector3(-.0925f, -.0425f, .00015f)
                : new Vector3(-.135f, 0, 0);
            Assert.That(Vector3.Distance(relative, expected), Is.LessThan(.00001f));
            Assert.That(Vector3.Dot(hand.up, eye.transform.up), Is.GreaterThan(.9999f));
        }
    }

    [Test]
    public void BothFacesOfTheBumperStayInsideTheDock()
    {
        var tablet = new RackTabletBody();
        anchor = eye.transform.Find(RackTabletBody.AnchorName);
        foreach (TabletHold hold in System.Enum.GetValues(typeof(TabletHold)))
        foreach (bool expanded in new[] { false, true })
        foreach (float guide in new[] { .6f, .72f, .82f, 1f })
        {
            tablet.Present(hold, expanded, guide);
            var dock = new TabletDock(hold, expanded, guide);
            foreach (float z in new[] { -.009f, .009f })
            {
                var rim = hold == TabletHold.Portrait ? new Vector3(0, -.0925f, z) : new Vector3(.135f, 0, z);
                float right = eye.WorldToViewportPoint(anchor.TransformPoint(rim)).x;
                Assert.That(right, Is.LessThanOrEqualTo(dock.Right + .00001f), hold.ToString());
            }
        }
    }

    [Test]
    public void MovedGlassMapsAllFourCornersToThePage()
    {
        var tablet = new RackTabletBody();
        anchor = eye.transform.Find(RackTabletBody.AnchorName);
        foreach (TabletHold hold in System.Enum.GetValues(typeof(TabletHold)))
        foreach (bool expanded in new[] { false, true })
        foreach (float guide in new[] { .6f, 1f })
        {
            tablet.Present(hold, expanded, guide);
            foreach (float x in new[] { .05f, .95f })
            foreach (float y in new[] { .05f, .95f })
            {
                var point = new Vector3((x - .5f) * .216f, (y - .5f) * .135f, -.0062f);
                var pointer = eye.WorldToScreenPoint(anchor.TransformPoint(point));
                var expected = hold == TabletHold.Portrait
                    ? new Vector2((1 - y) * 500, (1 - x) * 800)
                    : new Vector2(x * 800, (1 - y) * 500);
                Assert.That(Vector2.Distance(tablet.Hit(pointer), expected), Is.LessThan(.1f), hold.ToString());
            }
        }
    }

    [Test]
    public void MissingGripStillAllowsTabletHits()
    {
        var tablet = new RackTabletBody(null);
        anchor = eye.transform.Find(RackTabletBody.AnchorName);
        Assert.That(anchor.childCount, Is.EqualTo(1));
        foreach (var hold in new[] { TabletHold.Straight, TabletHold.Portrait })
        {
            tablet.Present(hold, true);
            var centre = eye.WorldToScreenPoint(anchor.TransformPoint(new Vector3(0, 0, -.0062f)));
            var expected = hold == TabletHold.Portrait ? new Vector2(250, 400) : new Vector2(400, 250);
            Assert.That(Vector2.Distance(tablet.Hit(centre), expected), Is.LessThan(.1f));
        }
    }

    [Test]
    public void MissingGripStillAllowsChangingPaint()
    {
        var can = new RackCanister(null);
        anchor = eye.transform.Find(RackCanister.AnchorName);
        Assert.That(anchor.childCount, Is.EqualTo(1));
        can.Hold("CropTree", false);
        can.Hold("PendingFell", false);
        Assert.That(anchor.GetComponentInChildren<MeshRenderer>().sharedMaterial.name, Is.EqualTo("CanisterOrange"));
    }
}
