using System.Collections.Generic;
using System.IO;
using System.Linq;
using Newtonsoft.Json.Linq;
using NUnit.Framework;
using UnityEngine;
using Object = UnityEngine.Object;

public sealed class RackRootMossTests
{
    const string Selected = "MA-A-0068", Other = "MA-A-0086", Clean = "MA-A-0071";
    const string Sitka = "SitkaB11/SitkaCropInterior";
    static readonly Vector3 Foot = new(5.18f, 0, 5.13f);
    Transform stand;
    WoodlandFloor floor;
    Material litter;
    RackRootMoss moss;
    const float Girth = 26;

    void Ground(bool hill = false)
    {
        stand = new GameObject("Test stand").transform;
        var box = new GameObject("Test ground").transform;
        box.SetParent(stand);
        box.position = new Vector3(5, -.5f, 5);
        box.localScale = new Vector3(10, 1, 10);
        var terrain = hill ? RackTerrain.Read(JObject.FromObject(new {
            contract = "ccf-elevation-grid", version = 1, isFlat = false, originXM = 0, originZM = 0,
            cols = 3, rows = 3, cellSizeM = 5, heightsM = new[] { 0, 3, 5, 2, 5, 8, 3, 7, 11 }
        })) : null;
        floor = WoodlandFloor.Enclose(box, new List<(Vector3, float)> { (Foot, Girth) }, null, terrain);
        floor.transform.SetParent(stand);
        litter = new Material(floor.GetComponent<MeshRenderer>().sharedMaterial);
        moss = floor.RootMoss = new RackRootMoss(floor, new Rect(0, 0, 10, 10), litter);
    }

    [TearDown] public void Close()
    {
        if (stand) Object.DestroyImmediate(stand.gameObject);
        if (litter) Object.DestroyImmediate(litter);
    }

    Transform Plant(string id, string model = Sitka, bool living = true, float dbh = Girth)
    {
        var tree = Object.Instantiate(Resources.Load<GameObject>(model), stand).transform;
        tree.position = Foot + Vector3.up * floor.Rack.Land(Foot.x, Foot.z);
        tree.GetComponent<WoodlandSpruce>()?.Fit(id, 17, 1.8f, dbh, 1);
        moss.Add(tree, id, dbh, living, Path.GetFileName(model).Replace("Sitka", ""));
        moss.Refresh();
        return tree;
    }

    float Cover(Vector3 p) => moss.Mask.GetPixelBilinear(p.x / 10, p.z / 10).r;

    [TestCase(Selected, Sitka, true)]
    [TestCase(Clean, Sitka, false)]
    [TestCase(Selected, "SitkaDefects/SitkaCoarseWolf", true)]
    [TestCase(Selected, "OakBeechP5/OakForked", true)]
    [TestCase(Selected, "OakBeechP5/BeechSwept", true)]
    [TestCase(Selected, "MixedWoodland/BeechHabitat", true)]
    [TestCase(Selected, "MixedWoodland/OakHabitat", true)]
    [TestCase(Selected, "MixedWoodland/PineInterior", false)]
    [TestCase(Selected, "MixedWoodland/BirchOpen", false)]
    [TestCase(Selected, "MixedWoodland/AlderOpen", false)]
    [TestCase(Selected, "YoungTrees/SitkaPole", false)]
    public void OnlySelectedBarkGetsAnApronAndCushions(string id, string model, bool selected)
    {
        Ground();
        var tree = Plant(id, model);
        var block = new MaterialPropertyBlock();
        bool found = false;
        foreach (var part in tree.GetComponentsInChildren<Renderer>(true))
        {
            if (!part.sharedMaterials.Any(m => m && m.IsKeywordEnabled("_ROOT_MOSS"))) continue;
            found = true;
            part.GetPropertyBlock(block);
            var plane = block.GetVector("_RootGround");
            Assert.That(plane.w, Is.EqualTo(selected ? 1 : -1));
            if (selected)
                Assert.That(plane.x * Foot.x + plane.y * Foot.z + plane.z, Is.EqualTo(floor.Rack.Height(Foot.x, Foot.z)).Within(.0001f));
            Assert.That(block.GetVector("_TreeData").x, Is.Positive, "stem fit lost");
        }
        Assert.That(found, Is.EqualTo(selected || id == Clean));
        Assert.That(litter.GetTexture("_RootMask"), Is.SameAs(moss.Mask));
        Assert.That(Cover(Foot), Is.EqualTo(selected ? 1 : 0));
        Assert.That(moss.Mesh.vertexCount % RackRootMoss.VerticesPerCushion, Is.Zero);
        int cushions = moss.Mesh.vertexCount / RackRootMoss.VerticesPerCushion;
        if (selected) Assert.That(cushions, Is.InRange(2, 5));
        else
        {
            Assert.That(cushions, Is.Zero);
            Assert.That(moss.Mask.GetRawTextureData().All(b => b == 0));
        }
    }

    [Test]
    public void TheShaderUsesThePlacementDecisionAndExcludesPaint()
    {
        // This suite also runs on a null graphics device. Check the actual
        // HLSL guard, alongside the live property blocks tested above.
        string shader = File.ReadAllText("Assets/ForestPrototype/Art/WoodlandUpgrade/Shaders/Spruce.shader");
        StringAssert.Contains("#if defined(_ROOT_MOSS) && !defined(_ALPHATEST_ON)", shader);
        StringAssert.Contains("float4 ground = UNITY_ACCESS_INSTANCED_PROP(Spruce, _RootGround);", shader);
        StringAssert.Contains("if (ground.w < 0) return;", shader);
        StringAssert.Contains("RootMoss(input.positionWS", shader);
        StringAssert.Contains("WoodlandMoss(moss, max(foot, cover", shader);
    }

    [TestCase(true)]
    [TestCase(false)]
    public void EveryCushionFollowsTheDrawnTriangles(bool hill)
    {
        Ground(hill);
        Plant(Selected);
        var surface = floor.Rack;
        var v = moss.Mesh.vertices;
        var n = moss.Mesh.normals;
        Assert.That(v.Length, Is.Positive);
        for (int i = 0; i < v.Length; i++)
        {
            int k = i % RackRootMoss.VerticesPerCushion;
            var p = v[i];
            float dx = surface.Height(p.x + .035f, p.z) - surface.Height(p.x - .035f, p.z);
            float dz = surface.Height(p.x, p.z + .035f) - surface.Height(p.x, p.z - .035f);
            var up = new Vector3(-dx, .07f, -dz).normalized;
            float altitude = (p.y - surface.Height(p.x, p.z)) * up.y;
            if (k > 2 * RackRootMoss.Sides) Assert.That(altitude, Is.EqualTo(-.03f).Within(.0001f), $"skirt {i}");
            else Assert.That(altitude, Is.InRange(.012f, .084f), $"crown {i}");
            if (k == 0)
            {
                Assert.That(Vector3.Dot(n[i], up), Is.GreaterThan(.97f));
                Assert.That(Cover(p), Is.GreaterThan(.95f), "bare soil under crown");
            }
            float alignment = Vector3.Dot(n[i], up);
            Assert.That(alignment, Is.GreaterThan(.92f), $"tilted shoulder {i}");
            if (k > 2 * RackRootMoss.Sides) Assert.That(alignment, Is.GreaterThan(.999f), $"rim {i}");
        }
    }

    [Test]
    public void CushionsInheritShadeAndReportedLightFromTheirFloorTriangle()
    {
        Ground(true);
        var data = JObject.Parse(File.ReadAllText("Assets/ForestPrototype/Editor/Fixtures/RackFloorFixture.json"));
        floor.Report = RackRegeneration.Read(data["regeneration"]);
        Plant(Selected);
        moss.Dirty = true;
        floor.SendMessage("LateUpdate");
        var surface = floor.GetComponent<MeshFilter>().sharedMesh;
        try
        {
            var colours = surface.colors;
            var nap = moss.Mesh.colors;
            var points = moss.Mesh.vertices;
            Assert.That(nap.Length, Is.EqualTo(points.Length).And.Positive);
            Assert.That(nap.Any(c => c.g > .5f && c.a > .9f), "missing contact shade or light report");
            for (int i = 0; i < points.Length; i++)
            {
                // A 10 m square with three steps per metre, split southwest to northeast.
                float x = 3 * points[i].x, z = 3 * points[i].z;
                int sw = (int)z * 31 + (int)x;
                x -= (int)x;
                z -= (int)z;
                Color floorColour = colours[sw] * (1 - Mathf.Max(x, z)) + colours[sw + 32] * Mathf.Min(x, z)
                    + colours[sw + (x > z ? 1 : 31)] * Mathf.Abs(x - z);
                for (int channel = 1; channel <= 3; channel++)
                    Assert.That(nap[i][channel], Is.EqualTo(floorColour[channel]).Within(.004f), $"vertex {i}, channel {channel}");
            }
        }
        finally { Object.DestroyImmediate(surface); }
    }

    [Test]
    public void ReplayingASeedRebuildsTheSameShapeAndSizeFollowsGirth()
    {
        Ground();
        var tree = Plant(Selected);
        var shape = moss.Mesh.vertices;
        var cover = moss.Mask.GetRawTextureData();
        Object.DestroyImmediate(tree.gameObject);
        tree = Plant(Selected);
        CollectionAssert.AreEqual(shape, moss.Mesh.vertices);
        CollectionAssert.AreEqual(cover, moss.Mask.GetRawTextureData());
        Object.DestroyImmediate(tree.gameObject);
        tree = Plant(Other);
        CollectionAssert.AreNotEqual(shape, moss.Mesh.vertices);
        CollectionAssert.AreNotEqual(cover, moss.Mask.GetRawTextureData());
        Object.DestroyImmediate(tree.gameObject);
        Plant(Selected, dbh: 50);
        Assert.That(moss.Mask.GetRawTextureData().Count(b => b > 128), Is.GreaterThan(cover.Count(b => b > 128)));
    }

    [Test]
    public void MissingAndDeadTreesLeaveNeitherApronNorCushions()
    {
        Ground();
        var tree = Plant(Selected);
        Assert.That(moss.Mesh.vertexCount, Is.Positive);
        Object.DestroyImmediate(tree.gameObject);
        moss.Refresh();
        Assert.That(moss.Mask.GetRawTextureData().All(b => b == 0));
        Assert.That(moss.Mesh.vertexCount, Is.Zero);
        Plant(Selected, living: false);
        Assert.That(moss.Mask.GetRawTextureData().All(b => b == 0));
        Assert.That(moss.Mesh.vertexCount, Is.Zero);
    }
}
