using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;
using static RackSpade;

public sealed class RackSpadeTests
{
    Camera eye;
    RackSpade kit;

    [SetUp]
    public void SetUp()
    {
        eye = new GameObject("Test eye", typeof(Camera)).GetComponent<Camera>();
        eye.enabled = false;
        eye.nearClipPlane = Near;
        eye.fieldOfView = VerticalFov;
        kit = new RackSpade(eye);
        kit.Tick("beech", 0);
    }

    [TearDown]
    public void TearDown()
    {
        kit?.Dispose();
        Object.DestroyImmediate(eye.gameObject);
    }

    [Test]
    public void GenericRigBendsForThePlantAndCarriesTheBladeWhenWalking()
    {
        Assert.That(kit.Rig.GetComponent<Animator>().avatar.isValid, Is.True);
        Transform Bone(string name) => kit.Rig.GetComponentsInChildren<Transform>().Single(b => b.name == name);
        var socket = Bone("Socket_Eye");
        var grip = Bone("Hand_R");
        Assert.That(socket.position.y, Is.EqualTo(1.64f).Within(.01f));
        Vector3 idle = grip.position;
        kit.Sample(RackSpade.Motion.Walk, 0, "beech");
        Assert.That(Vector3.Distance(idle, grip.position), Is.GreaterThan(.3f));
        kit.Sample(RackSpade.Motion.Full, 69 / 24f, "beech");
        Assert.That(socket.position.y, Is.LessThan(1.05f));
        kit.Sample(RackSpade.Motion.Short, 53 / 24f, "beech");
        Assert.That(socket.position.y, Is.LessThan(1.05f));
        kit.Sample(RackSpade.Motion.Lift, 0, "beech");
        var whip = Bone("Whip");
        Assert.That(whip.position.y, Is.EqualTo(.141f).Within(.002f));
        kit.Sample(RackSpade.Motion.Lift, 42 / 24f, "beech");
        Assert.That(whip.position.y, Is.GreaterThan(.85f));
    }

    [TestCase(false)]
    [TestCase(true)]
    public void LookingAroundKeepsTheShaftAndGripInTheirAuthoredPose(bool walking)
    {
        Transform Bone(string name) => kit.Rig.GetComponentsInChildren<Transform>().Single(b => b.name == name);
        var bar = Bone("Spade");
        var grip = Bone("Socket_SpadeGrip");
        if (walking)
        {
            eye.transform.position = Vector3.forward;
            kit.Tick("beech", .2f);
            eye.transform.position += Vector3.forward;
            kit.Tick("beech", .2f);
        }
        Assert.That(kit.Playing, Is.EqualTo(walking ? RackSpade.Motion.Walk : RackSpade.Motion.Idle));
        foreach (int pitch in new[] { 0, 20, 59, 85, -85 })
        for (int frame = 0; frame <= 16; frame++)
        {
            kit.Sample(kit.Playing, frame / 24f, "beech");
            Quaternion look = Quaternion.Euler(pitch, frame * 137, 0);
            Vector3 position = new(15, 2, 20);
            eye.transform.SetPositionAndRotation(position, look);
            kit.PoseView(eye.transform);
            Assert.That(eye.transform.position, Is.EqualTo(position));
            Assert.That(Quaternion.Angle(eye.transform.rotation, look), Is.LessThan(.05f));
            float lean = Vector3.Angle(bar.forward, Vector3.up);
            Assert.That(lean, Is.InRange(walking ? 76f : 9f, walking ? 84f : 11f));
            Assert.That(grip.position.y - .32f, Is.InRange(walking ? .83f : .89f, walking ? .89f : .91f));
            Assert.That(Vector3.Distance(bar.position, grip.position), Is.EqualTo(walking ? .5f : 0).Within(.003f));
        }
    }

    [TestCase(-.5f)]
    [TestCase(.20f)]
    public void RestingBladeMeetsTheLitterOnASlope(float grade)
    {
        float Height(float x, float z) => grade * z;
        using var onHill = new RackSpade(eye, Height);
        onHill.Tick("beech", 0);
        eye.transform.SetPositionAndRotation(Vector3.up * 1.68f, Quaternion.Euler(20, 0, 0));
        onHill.PoseView(eye.transform);
        var bar = onHill.Rig.GetComponentsInChildren<Transform>().Single(b => b.name == "Spade");
        Vector3 tip = bar.TransformPoint(new Vector3(.0015f, .0084f, -.923f));
        Assert.That(tip.y - Height(tip.x, tip.z), Is.InRange(-.015f, 0));
    }

    [TestCase(0, 69)]
    [TestCase(1, 53)]
    [TestCase(2, 13)]  // Lift reach, before the stem starts rising.
    public void StemMeetsTheAcceptedSpot(int action, int frame)
    {
        var motion = new[] { RackSpade.Motion.Full, RackSpade.Motion.Short, RackSpade.Motion.Lift }[action];
        Vector3 spot = new(12, .48f, 21);
        eye.transform.SetPositionAndRotation(new Vector3(11, 2, 20), Quaternion.Euler(39, 45, 0));
        kit.Start(motion, "beech", spot, null);
        kit.Sample(motion, frame / 24f, "beech");
        kit.PoseView(eye.transform);
        var stem = kit.Rig.GetComponentsInChildren<Transform>().Single(b => b.name == "Whip");
        Assert.That(Vector3.Distance(stem.position, spot + Vector3.up * .141f), Is.LessThan(.004f));
    }

    [Test]
    public void KitUsesOneWornFieldMaterialAndNoAlternateStock()
    {
        var parts = kit.Rig.GetComponentsInChildren<SkinnedMeshRenderer>();
        Assert.That(parts.Select(p => p.name), Is.EquivalentTo(new[] {
            "fp_planting_arms_rig", "lower_legs_and_boots", "field_trousers", "planting_pouch_hero",
            "stock_whips", "planting_spade_hero", "seedling_beech_hand", "seedling_oak_hand", "shoulder_braces", "soil_slit"
        }));
        Assert.That(parts.Where(p => !p.enabled).Select(p => p.name),
            Is.EquivalentTo(new[] { "shoulder_braces", "soil_slit", "seedling_oak_hand" }));
        var field = parts.Select(p => p.sharedMaterial).Distinct().Single();
        Assert.That(field.shader.name, Is.EqualTo("CCF/Held Tool"));
        Assert.That(field.GetTexture("_BaseMap").name, Is.EqualTo("Field_BaseColor"));
        Assert.That(field.GetTexture("_BumpMap").name, Is.EqualTo("Field_Normal"));
        Assert.That(field.GetTexture("_MetallicGlossMap").name, Is.EqualTo("Field_UnityMask"));
        Assert.That(field.GetTexture("_MetallicGlossMap"), Is.SameAs(field.GetTexture("_OcclusionMap")));
    }

    [TestCase("stow")]
    [TestCase("move")]
    [TestCase("look")]
    [TestCase("finish")]
    public void InterruptionRevealsTheAcceptedDraftAndReleasesTheHands(string path)
    {
        var draft = new GameObject("Accepted");
        try
        {
            kit.Start(RackSpade.Motion.Full, "beech", new Vector3(0, .35f, 1), draft);
            kit.Tick("sessile-oak", .1f);
            Assert.That(draft.activeSelf, Is.False);
            Assert.That(kit.Working, Is.True);
            Assert.That(kit.Rig.GetComponentsInChildren<Renderer>().Single(r => r.enabled &&
                r.name.StartsWith("seedling_")).name, Is.EqualTo("seedling_beech_hand"));
            switch (path)
            {
                case "move": eye.transform.position += Vector3.forward; break;
                case "look": eye.transform.rotation = Quaternion.Euler(25, 0, 0); break;
                case "finish": kit.Tick("beech", 5); break;
                default: kit.Hide(); break;
            }
            if (path != "stow") kit.Tick("beech", .2f);
            Assert.That(kit.Working, Is.False);
            Assert.That(draft.activeSelf, Is.True);
            Assert.That(kit.Rig.activeSelf, Is.EqualTo(path != "stow"));
            kit.Hide();
            kit.Tick("sessile-oak", .1f);
            Assert.That(kit.Playing, Is.EqualTo(RackSpade.Motion.Idle));
        }
        finally { Object.DestroyImmediate(draft); }
    }

    [TestCase("beech")]
    [TestCase("sessile-oak")]
    public void DraftHasAReadableCrownAndStemAtTenMetres(string species)
    {
        var tree = RackSaplings.Draft(species, null);
        try
        {
            var parts = tree.GetComponentsInChildren<Renderer>();
            var crown = parts.Single(r => r.name == "Crown");
            var stem = parts.Single(r => r.name == "Trunk");
            Assert.That(crown.bounds.size.x, Is.GreaterThan(.42f));
            Assert.That(stem.bounds.size.y, Is.GreaterThan(.6f));
            Assert.That(crown.bounds.max.y, Is.InRange(1.05f, 1.3f));
            eye.fieldOfView = 75;
            eye.transform.position = new Vector3(0, 1.68f, -10);
            eye.transform.LookAt(Vector3.up * .5f);
            float top = eye.WorldToViewportPoint(Vector3.up * crown.bounds.max.y).y;
            float foot = eye.WorldToViewportPoint(Vector3.zero).y;
            Assert.That((top - foot) * 720, Is.GreaterThan(48));
        }
        finally { Object.DestroyImmediate(tree); }
    }

    [TestCase(0, "Spade_Idle", 72)]
    [TestCase(1, "Spade_Walk", 16)]
    [TestCase(2, "Plant_Full", 100)]
    [TestCase(3, "Plant_Short", 76)]
    [TestCase(4, "Lift_Out", 54)]
    public void EverySampleClearsTheEye(int index, string name, int frames)
    {
        var motion = (RackSpade.Motion)index;
        var clip = kit.ClipFor(motion);
        Assert.That(clip.name, Is.EqualTo("Planting_Generic|Anim_" + name));
        Assert.That(clip.frameRate, Is.EqualTo(24));
        Assert.That(clip.length, Is.EqualTo(frames / 24f).Within(.0001f));
        Assert.That(clip.isLooping, Is.EqualTo(index < 2));
        var meshes = kit.Rig.GetComponentsInChildren<SkinnedMeshRenderer>();
        var vertices = new List<Vector3>();
        var triangles = new List<int>();
        var skin = new Mesh();
        float minimum = float.MaxValue;
        string closest = null;
        try
        {
            foreach (int height in new[] { 720, 1080 })
            for (int frame = 0; frame <= frames * 2; frame++)
            {
                eye.aspect = (height * 16 / 9) / (float)height;
                eye.transform.SetPositionAndRotation(new Vector3(15, 2, 20), Quaternion.Euler((frame % 3 - 1) * 85, 72, 0));
                bool oak = height == 720;
                string species = oak ? "sessile-oak" : "beech";
                if (index >= 2)
                    kit.Start(motion, species, new Vector3(15, .32f, 21), null);
                kit.Sample(motion, frame / 48f, species);
                kit.PoseView(eye.transform);
                Assert.That(meshes.Single(m => m.enabled && m.name.StartsWith("seedling_")).name,
                    Is.EqualTo(oak ? "seedling_oak_hand" : "seedling_beech_hand"));
                foreach (var part in meshes)
                {
                    if (!part.enabled) continue;
                    part.BakeMesh(skin);
                    skin.GetVertices(vertices);
                    Matrix4x4 toEye = eye.transform.worldToLocalMatrix * part.localToWorldMatrix;
                    // The rear of the belt passes behind the head. Reject even
                    // a triangle bounding box touching the visible near rectangle,
                    // not just vertices whose projections lie inside the image.
                    float tangent = Mathf.Tan(VerticalFov * .5f * Mathf.Deg2Rad);
                    for (int i = 0; i < vertices.Count; i++)
                        vertices[i] = toEye.MultiplyPoint3x4(vertices[i]);
                    skin.GetTriangles(triangles, 0);
                    for (int i = 0; i < triangles.Count; i += 3)
                    {
                        Vector3 a = vertices[triangles[i]], b = vertices[triangles[i + 1]], c = vertices[triangles[i + 2]];
                        Vector3 lo = Vector3.Min(a, Vector3.Min(b, c));
                        if (lo.z >= minimum) continue;
                        Vector3 hi = Vector3.Max(a, Vector3.Max(b, c));
                        float y = Mathf.Max(Near, hi.z) * tangent;
                        float x = y * eye.aspect;
                        if (lo.x > x || lo.y > y || hi.x < -x || hi.y < -y || hi.z < 0) continue;
                        minimum = lo.z;
                        closest = part.name + " " + frame / 2f;
                    }
                }
            }
        }
        finally { Object.DestroyImmediate(skin); }
        Debug.Log($"KIT_CLEARANCE {name} {minimum} {closest}");
        Assert.That(minimum, Is.LessThan(3), "Expected visible geometry");
        Assert.That(minimum, Is.GreaterThan(Near), closest);
    }
}
