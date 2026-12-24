using System.Linq;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;

// The rack walk leaves out what a camera cannot see and shades only what the depth drawing found in front.
// Neither may ever take anything out of the picture.
public sealed class RackDrawingTests
{
    static readonly Matrix4x4 Lens = Matrix4x4.Perspective(75, 16 / 9f, .05f, 120);

    static Matrix4x4 Look(Vector3 from, Quaternion turn) => Lens * Matrix4x4.Scale(new Vector3(1, 1, -1)) * Matrix4x4.TRS(from, turn, Vector3.one).inverse;

    static bool InView(Matrix4x4 view, Vector3 p)
    {
        var c = view * new Vector4(p.x, p.y, p.z, 1);
        return c.w > .05f && Mathf.Abs(c.x) <= c.w && Mathf.Abs(c.y) <= c.w;
    }

    [Test]
    public void NothingInViewAndNoShadowOfItIsLeftOut()
    {
        var dice = new System.Random(4);
        float Next(float from, float to) => from + (to - from) * (float)dice.NextDouble();
        Vector3 Direction() => new Vector3(Next(-1, 1), Next(-1, 1), Next(-1, 1)).normalized;
        int left = 0, unshaded = 0, onlyShade = 0;
        for (int i = 0; i < 20000; i++)
        {
            var view = Look(new Vector3(0, 1.6f, 0), Quaternion.Euler(Next(-60, 70), Next(0, 360), 0));
            var sun = Quaternion.Euler(Next(20, 80), Next(0, 360), 0) * Vector3.forward;
            var sight = new RackSight(view, sun);
            var middle = new Vector3(Next(-20, 20), Next(0, 1), Next(-20, 20));
            float radius = Next(.05f, 1.5f);
            bool sees = sight.Sees(middle, radius), shades = sight.SeesShadow(middle, radius);
            if (sees) Assert.That(shades, Is.True, "a plant in view keeps its shadow");
            if (!sees) left++;
            if (!shades) unshaded++;
            if (shades && !sees) onlyShade++;
            for (int k = 0; k < 6; k++)
            {
                var point = middle + Direction() * radius;
                if (InView(view, point)) Assert.That(sees, Is.True);
                // Down the light to ground that lies as much as a metre lower.
                for (float t = 0; point.y + sun.y * t > -1; t += .25f)
                    if (InView(view, point + sun * t)) Assert.That(shades, Is.True);
            }
        }
        // It would be safe to keep everything, but no use.
        Assert.That(left, Is.GreaterThan(9000));
        Assert.That(unshaded, Is.GreaterThan(7000));
        Assert.That(onlyShade, Is.GreaterThan(500));
    }

    [Test]
    public void WithoutASunEveryShadowIsKept()
    {
        var view = Look(Vector3.up, Quaternion.identity);
        Assert.That(new RackSight(view, Vector3.zero).SeesShadow(new Vector3(0, 0, -30), .1f), Is.True);
        Assert.That(new RackSight(view, new Vector3(.3f, -.9f, 0)).SeesShadow(new Vector3(0, 0, -30), .1f), Is.False);
    }

    // With depth priming a solid material without a depth pass is not drawn at all.
    [Test]
    public void EverySolidMaterialOfTheWalkHasADepthPass()
    {
        // Everything the walk's scene or a Resources folder can bring into it.
        var roots = AssetDatabase.FindAssets("", new[] { "Assets/ForestPrototype" }).Select(AssetDatabase.GUIDToAssetPath)
            .Where(path => path.Contains("/Resources/") && !AssetDatabase.IsValidFolder(path)).Append("Assets/Scenes/ForestTest.unity");
        var materials = AssetDatabase.GetDependencies(roots.ToArray()).Where(path => path.EndsWith(".mat"))
            .Select(AssetDatabase.LoadAssetAtPath<Material>).ToList();
        Assert.That(materials.Count, Is.GreaterThan(30));
        // The sky, in a lower queue, has a pass of its own.
        foreach (var material in materials.Where(m => m.renderQueue is >= (int)RenderQueue.Geometry and <= (int)RenderQueue.GeometryLast))
            // The first subshader is the one a real graphics card uses. This test may run without one.
            Assert.That(Enumerable.Range(0, material.shader.GetPassCountInSubshader(0))
                .Select(i => material.shader.FindPassTagValue(0, i, new ShaderTagId("LightMode")).name), Has.Some.EqualTo("DepthNormals").Or.Some.EqualTo("DepthNormalsOnly"), material.name);
    }

    // The tools in the hand stay out of the depth drawing on purpose, so they must come after the solid world.
    [Test]
    public void HeldToolsAreDrawnAfterTheSolidWorld()
    {
        foreach (string tool in new[] { "SprayCanister", "FieldTablet" })
        foreach (var material in Resources.Load<GameObject>("HeroTools/" + tool).GetComponentsInChildren<Renderer>(true).SelectMany(r => r.sharedMaterials))
            Assert.That(material.renderQueue, Is.InRange(2501, 2999), material.name);
        foreach (string shader in new[] { "CCF/Held Tool", "CCF/Held Tool Screen" })
            Assert.That(Shader.Find(shader).renderQueue, Is.EqualTo(2501));
    }
}
