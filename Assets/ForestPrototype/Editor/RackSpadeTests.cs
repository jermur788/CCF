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
                kit.Sample(motion, frame / 48f, oak ? "sessile-oak" : "beech");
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
                    float y = Near * Mathf.Tan(VerticalFov * .5f * Mathf.Deg2Rad);
                    float x = y * eye.aspect;
                    for (int i = 0; i < vertices.Count; i++)
                        vertices[i] = toEye.MultiplyPoint3x4(vertices[i]);
                    skin.GetTriangles(triangles, 0);
                    for (int i = 0; i < triangles.Count; i += 3)
                    {
                        Vector3 a = vertices[triangles[i]], b = vertices[triangles[i + 1]], c = vertices[triangles[i + 2]];
                        Vector3 lo = Vector3.Min(a, Vector3.Min(b, c));
                        if (lo.z >= minimum || lo.x > x || lo.y > y) continue;
                        Vector3 hi = Vector3.Max(a, Vector3.Max(b, c));
                        if (hi.x < -x || hi.y < -y || hi.z < 0) continue;
                        minimum = lo.z;
                        closest = part.name + " " + frame / 2f;
                    }
                }
            }
        }
        finally { Object.DestroyImmediate(skin); }
        Debug.Log($"KIT_CLEARANCE {name} {minimum} {closest}");
        Assert.That(minimum, Is.GreaterThan(Near), closest);
    }
}
