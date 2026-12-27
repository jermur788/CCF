using NUnit.Framework;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.UIElements;

public sealed class RackHandTests
{
    Camera eye;
    GameObject made;
    Transform anchor;
    float originalAspect, originalFov;

    [SetUp]
    public void SetUp()
    {
        if (!Camera.main) made = new GameObject("Eye", typeof(Camera)) { tag = "MainCamera" };
        eye = Camera.main;
        originalAspect = eye.aspect;
        originalFov = eye.fieldOfView;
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
        else
        {
            eye.aspect = originalAspect;
            eye.fieldOfView = originalFov;
        }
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
    public void SprayThumbShowsItsOuterSegmentInTheFieldFrame()
    {
        eye.aspect = 16f / 9;
        eye.fieldOfView = 75;
        var can = new RackCanister();
        anchor = eye.transform.Find(RackCanister.AnchorName);
        can.Hold("CropTree", true);
        var grip = anchor.GetChild(1).GetComponentInChildren<MeshFilter>();
        Mesh mesh = grip.sharedMesh;
        Assert.That(mesh.triangles.Length / 3, Is.EqualTo(19590));

        // Freeze the fully raised Field Frame view without relying on EditMode frame time.
        var place = new Vector3(.29493f, -.15178f, .46f);
        var look = Quaternion.LookRotation(new Vector3(0, .02f, 2.4f) - place) * Quaternion.Euler(0, 0, 5);
        anchor.SetLocalPositionAndRotation(place, look);

        // These UVs follow the same skin landmarks even if the importer reorders vertices.
        Vector2[] uv = mesh.uv;
        Vector3[] vertices = mesh.vertices;
        Vector2 OnScreen(float u, float v)
        {
            int index = System.Array.FindIndex(uv, point => Vector2.Distance(point, new Vector2(u, v)) < .00001f);
            Assert.That(index, Is.GreaterThanOrEqualTo(0), "Missing thumb landmark");
            Vector3 point = eye.WorldToViewportPoint(grip.transform.TransformPoint(vertices[index]));
            return new Vector2(point.x * eye.aspect, point.y);
        }

        Vector2 baseJoint = OnScreen(.170031f, .185448f);
        Vector2 endJoint = OnScreen(.090685f, .243193f);
        Vector2 tip = OnScreen(.017393f, .291568f);
        float ratio = Vector2.Distance(endJoint, tip) / Vector2.Distance(baseJoint, endJoint);
        Assert.That(ratio, Is.InRange(.62f, .78f), "The old curled pose projected to only 0.58");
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

    // Left edge of the folded guide with and without the spray notice at 1280 x 720.
    const float Notice = 867f / 1280, Folded = 1140f / 1280;

    float ViewX(float x, float y, float z) =>
        eye.WorldToViewportPoint(anchor.TransformPoint(new Vector3(x, y, z))).x;

    RackTabletBody TabletAtAspect(float aspect)
    {
        eye.aspect = aspect;
        eye.fieldOfView = 75;
        var tablet = new RackTabletBody();
        anchor = eye.transform.Find(RackTabletBody.AnchorName);
        return tablet;
    }

    [Test]
    public void ExpandedUprightLeavesWalkingSightlineClearAtWidescreen()
    {
        var tablet = TabletAtAspect(16f / 9);
        foreach (float guide in new[] { Notice, Folded, .71375f, 1f })
        {
            tablet.Present(TabletHold.Portrait, true, guide);
            foreach (float z in new[] { -.009f, .009f })
                Assert.That(ViewX(0, -.0925f, z), Is.LessThan(.49f));
            Assert.That(ViewX(0, -.0675f, -RackTabletBody.GlassDepth) - ViewX(0, .0675f, -RackTabletBody.GlassDepth),
                Is.GreaterThanOrEqualTo(319f / 1280), "Keep the enlarged glass at its original width");
        }
    }

    [Test]
    public void ExpandedMapMovesAtMost42PixelsWhenTheNoticeChanges()
    {
        var tablet = TabletAtAspect(16f / 9);
        foreach (var hold in new[] { TabletHold.Straight, TabletHold.Towards, TabletHold.Away })
        {
            tablet.Present(hold, true, Folded);
            float centre = ViewX(0, 0, -RackTabletBody.GlassDepth);
            tablet.Present(hold, true, Notice);
            float withNotice = ViewX(0, 0, -RackTabletBody.GlassDepth);
            Assert.That(Mathf.Abs(centre - withNotice) * 1280, Is.LessThanOrEqualTo(42f), hold.ToString());
            tablet.Present(hold, true, Folded);
            Assert.That(ViewX(0, 0, -RackTabletBody.GlassDepth), Is.EqualTo(centre).Within(.00001f));
        }
    }

    // Projected glass widths in pixels on the pre-hand dock at 75 degrees, compact
    // then expanded for each hold. Check actual corners since the two tilts differ.
    [TestCase(1280, 720, Folded, 289, 319, 474, 756, 471, 703, 471, 613)]
    [TestCase(1280, 720, Notice, 289, 319, 474, 685, 471, 682, 471, 614)]
    [TestCase(1280, 720, .71375f, 289, 319, 474, 726, 471, 700, 471, 614)]
    [TestCase(1024, 768, Folded, 260, 307, 377, 610, 374, 607, 374, 607)]
    [TestCase(1024, 768, .71375f, 260, 307, 377, 574, 374, 571, 374, 571)]
    public void NormalWindowsKeepTheCaseVisibleAndMostOfTheGlass(int width, int height, float guide, params int[] original)
    {
        var tablet = TabletAtAspect((float)width / height);
        int i = 0;
        foreach (var hold in new[] { TabletHold.Portrait, TabletHold.Straight, TabletHold.Towards, TabletHold.Away })
        foreach (bool expanded in new[] { false, true })
        {
            tablet.Present(hold, expanded, guide);
            bool portrait = hold == TabletHold.Portrait;
            foreach (float z in new[] { -.009f, .009f })
            {
                float left = portrait ? ViewX(0, .0925f, z) : ViewX(-.135f, 0, z);
                Assert.That(left, Is.GreaterThanOrEqualTo(0), hold.ToString());
            }
            float span = portrait ? ViewX(0, -.0675f, -RackTabletBody.GlassDepth) - ViewX(0, .0675f, -RackTabletBody.GlassDepth)
                : ViewX(.108f, 0, -RackTabletBody.GlassDepth) - ViewX(-.108f, 0, -RackTabletBody.GlassDepth);
            Assert.That(span * width, Is.GreaterThanOrEqualTo(original[i++] * .88f), hold.ToString());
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
            var glass = anchor.Find("Field tablet/TabletScreen");
            Assert.That(glass.localScale, Is.EqualTo(RackTabletBody.GlassScale));
            Assert.That(.0062f - glass.localPosition.z, Is.EqualTo(RackTabletBody.GlassDepth).Within(.00001f));
            Assert.That(RackTabletBody.GlassDepth, Is.GreaterThan(.009f), "screen clears the solid case");
            foreach (float x in new[] { .05f, .95f })
            foreach (float y in new[] { .05f, .95f })
            {
                var point = new Vector3((x - .5f) * RackTabletBody.Glass.x, (y - .5f) * RackTabletBody.Glass.y, -RackTabletBody.GlassDepth);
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
            var centre = eye.WorldToScreenPoint(anchor.TransformPoint(new Vector3(0, 0, -RackTabletBody.GlassDepth)));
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
