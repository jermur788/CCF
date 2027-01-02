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
        var offset = portrait ? new Vector3(-.0425f, -.0385f, .00015f) : Vector3.zero;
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
    public void UprightGripStaysLeftAndMatchesTheCase()
    {
        var tablet = new RackTabletBody();
        anchor = eye.transform.Find(RackTabletBody.AnchorName);
        tablet.Present();
        CheckGrip("Body", "fp_hand_L_tablet", true);
        var hand = anchor.GetChild(1);
        var point = hand.TransformPoint(new Vector3(-.135f, 0, 0));
        var relative = eye.transform.InverseTransformDirection(point - anchor.position) / anchor.localScale.x;
        Assert.That(Vector3.Distance(relative, new Vector3(-.0965f, -.0425f, .00015f)), Is.LessThan(.00001f));
        Assert.That(Vector3.Dot(hand.up, eye.transform.up), Is.GreaterThan(.9999f));
        tablet.Hide();
        Assert.That(hand.gameObject.activeInHierarchy, Is.False);
        Assert.That(RackTabletBody.GlassBounds(eye), Is.EqualTo(Vector4.zero));
    }

    [TestCase(1280, 720)]
    [TestCase(1920, 1080)]
    [TestCase(1024, 768)]
    public void UprightGlassLeavesRoomForTheWoodland(int width, int height)
    {
        eye.aspect = (float)width / height;
        eye.fieldOfView = 75;
        var tablet = new RackTabletBody();
        anchor = eye.transform.Find(RackTabletBody.AnchorName);
        tablet.Present();
        Assert.That(anchor.localPosition.z, Is.GreaterThan(.75f));
        foreach (float z in new[] { -.009f, .009f })
        {
            float Edge(float y) => eye.WorldToViewportPoint(anchor.TransformPoint(new Vector3(0, y, z))).x;
            Assert.That(Edge(.0925f), Is.InRange(.04f, .1f));
            Assert.That(Edge(-.0925f), Is.LessThan(.45f));
            Assert.That((Edge(-.08f) - Edge(.08f)) * width, Is.GreaterThan(275));
        }
    }

    [Test]
    public void SlimCaseFollowsTheGlassWithoutChangingItsMaterialOrHitPlane()
    {
        var tablet = new RackTabletBody();
        anchor = eye.transform.Find(RackTabletBody.AnchorName);
        tablet.Present();
        var frame = anchor.Find("Field tablet/Body");
        var glass = anchor.Find("Field tablet/TabletScreen");
        Assert.That(frame.GetComponent<MeshFilter>().sharedMesh, Is.SameAs(glass.GetComponent<MeshFilter>().sharedMesh));
        Assert.That(frame.localPosition.z, Is.GreaterThan(glass.localPosition.z));
        var properties = new MaterialPropertyBlock();
        frame.GetComponent<MeshRenderer>().GetPropertyBlock(properties);
        var dimensions = properties.GetVector("_Case");
        Assert.That(new Vector2(dimensions.x, dimensions.y) * 2, Is.EqualTo(RackTabletBody.Glass));
        Assert.That(dimensions.z, Is.InRange(.004f, .006f), "uniform bezel");
        Assert.That(dimensions.w, Is.InRange(.003f, .006f), "side depth");
        Assert.That(glass.GetComponent<MeshRenderer>().HasPropertyBlock(), Is.False);
    }

    [TestCase(1280, 720)]
    [TestCase(1920, 1080)]
    public void LookDragStartsImmediatelyOutsideTheDrawnBezel(int width, int height)
    {
        eye.aspect = (float)width / height;
        var tablet = new RackTabletBody();
        anchor = eye.transform.Find(RackTabletBody.AnchorName);
        tablet.Present();
        anchor.localPosition = new Vector3(0, 0, .82f);
        bool Held(float x, float y) => tablet.Contains(eye.WorldToScreenPoint(anchor.TransformPoint(
            new Vector3(x, y, -RackTabletBody.GlassDepth))));
        foreach (int side in new[] { -1, 1 })
        {
            Assert.That(Held(0, side * .085f), Is.True);
            Assert.That(Held(0, side * .090f), Is.False);
            Assert.That(Held(side * .133f, 0), Is.True);
            Assert.That(Held(side * .134f, 0), Is.False);
            Assert.That(Held(side * .132f, .084f), Is.False, "Rounded corner");
        }
        tablet.FullMap();
        Assert.That(tablet.Contains(Vector2.zero), Is.True);
    }

    [Test]
    public void MovedGlassMapsAllFourCornersToThePage()
    {
        var tablet = new RackTabletBody();
        anchor = eye.transform.Find(RackTabletBody.AnchorName);
        tablet.Present();
        var glass = anchor.Find("Field tablet/TabletScreen");
        var bounds = RackTabletBody.GlassBounds(eye);
        Assert.That(bounds.z, Is.LessThan(.45f));
        Assert.That(glass.localScale, Is.EqualTo(RackTabletBody.GlassScale));
        Assert.That(.0062f - glass.localPosition.z, Is.EqualTo(RackTabletBody.GlassDepth).Within(.00001f));
        Assert.That(RackTabletBody.GlassDepth, Is.GreaterThan(.009f), "screen clears the solid case");
        foreach (float x in new[] { .05f, .95f })
        foreach (float y in new[] { .05f, .95f })
        {
            var point = new Vector3((x - .5f) * RackTabletBody.Glass.x, (y - .5f) * RackTabletBody.Glass.y, -RackTabletBody.GlassDepth);
            var pointer = eye.WorldToScreenPoint(anchor.TransformPoint(point));
            var viewport = eye.ScreenToViewportPoint(pointer);
            Assert.That(viewport.x, Is.InRange(bounds.x, bounds.z));
            Assert.That(viewport.y, Is.InRange(bounds.y, bounds.w));
            var expected = new Vector2((1 - y) * 500, (1 - x) * 800);
            Assert.That(Vector2.Distance(tablet.Hit(pointer), expected), Is.LessThan(.1f));
        }
    }

    [Test]
    public void MissingGripStillAllowsTabletHits()
    {
        var tablet = new RackTabletBody(null);
        anchor = eye.transform.Find(RackTabletBody.AnchorName);
        Assert.That(anchor.childCount, Is.EqualTo(1));
        tablet.Present();
        var centre = eye.WorldToScreenPoint(anchor.TransformPoint(new Vector3(0, 0, -RackTabletBody.GlassDepth)));
        Assert.That(Vector2.Distance(tablet.Hit(centre), new Vector2(250, 400)), Is.LessThan(.1f));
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
