using System.Linq;
using Newtonsoft.Json.Linq;
using NUnit.Framework;
using UnityEngine;

public sealed class RackDeadBranchesTests
{
    GameObject root;

    [SetUp] public void Open() => root = new GameObject("Test stem");
    [TearDown] public void Close() => Object.DestroyImmediate(root);

    WoodlandSpruce Fit(string resource, string form, string id, float height, float dbh, float radius, bool pruned = false)
    {
        var tree = Object.Instantiate(Resources.Load<GameObject>(resource), root.transform).GetComponent<WoodlandSpruce>();
        tree.Fit(id, height, radius, dbh, 1);
        RackDeadBranches.Attach(tree, id, form, dbh, pruned);
        return tree;
    }

    static Transform Wood(WoodlandSpruce tree) => tree.transform.Find("Retained dead branches");
    static Mesh MeshOf(Transform wood) => wood.GetComponent<MeshFilter>().sharedMesh;

    [TestCase("CropInterior", 14f, 19f, 1.8f)]
    [TestCase("CropInteriorB", 17f, 24f, 2.2f)]
    [TestCase("CropReleased", 20f, 29f, 3.1f)]
    [TestCase("Forked", 23f, 27f, 2.8f)]
    [TestCase("ForkedB", 23f, 27f, 2.8f)]
    [TestCase("BrokenTop", 16f, 23f, 2.1f)]
    [TestCase("Habitat", 29f, 43f, 4.5f)]
    public void TheEntireSilhouetteClearsPaintAndStopsBelowGreen(string form, float height, float dbh, float radius)
    {
        var tree = Fit("SitkaB11/Sitka" + form, form, "MA-A-0177", height, dbh, radius);
        var wood = Wood(tree);
        Assert.That(wood, Is.Not.Null);
        var bounds = wood.GetComponent<MeshRenderer>().bounds;
        Assert.That(bounds.min.y, Is.GreaterThanOrEqualTo(2.29f));
        Assert.That(bounds.max.y, Is.LessThan(RackDeadBranches.CrownBase(tree)));
        Assert.That(wood.GetComponentsInChildren<Collider>(), Is.Empty);
        Assert.That(wood.GetComponentsInChildren<LODGroup>(), Is.Empty);
    }

    [Test]
    public void RepeatWalksShareTheMeshAndThePoseButAdjacentStemsVary()
    {
        Transform Make(string id, float height = 16, float dbh = 20) =>
            Wood(Fit("SitkaB11/SitkaCropInterior", "CropInterior", id, height, dbh, 2));
        var one = Make("MA-A-0001");
        var again = Make("MA-A-0001");
        Assert.That(MeshOf(again), Is.SameAs(MeshOf(one)));
        Assert.That(again.localToWorldMatrix, Is.EqualTo(one.localToWorldMatrix));
        var others = Enumerable.Range(2, 32).Select(n => Make($"MA-A-{n:D4}")).ToArray();
        Assert.That(others.Select(MeshOf).Distinct().Count(), Is.InRange(5, 8));
        Assert.That(others.Select(t => t.localRotation).Distinct().Count(), Is.GreaterThan(25));
        var material = one.GetComponent<Renderer>().sharedMaterial;
        Assert.That(others.All(t => t.GetComponent<Renderer>().sharedMaterial == material));
        Assert.That(material.name, Is.EqualTo("SitkaB11Deadwood"));
        Assert.That(material.enableInstancing);
        Assert.That(material.GetFloat("_Smoothness"), Is.InRange(.04f, .15f));
        Assert.That(!material.HasProperty("_Metallic") || material.GetFloat("_Metallic") == 0);
        Assert.That(Make("MA-A-0001", dbh: 30).lossyScale.x, Is.GreaterThan(one.lossyScale.x));
        Assert.That(Make("MA-A-0001", 19).GetComponent<Renderer>().bounds.max.y,
            Is.GreaterThan(one.GetComponent<Renderer>().bounds.max.y));
    }

    [Test]
    public void UpperWhorlsHaveMoreWoodAndReachFurther()
    {
        for (int variant = 0; variant < 8; variant++)
        {
            var mesh = RackBranchMesh.Build(7, variant);
            try
            {
                Vector3[] points = mesh.vertices;
                var bottom = points.Where(p => p.y < mesh.bounds.center.y - .4f).ToArray();
                var top = points.Where(p => p.y > mesh.bounds.center.y + .4f).ToArray();
                float Reach(Vector3 p) => new Vector2(p.x, p.z).magnitude;
                Assert.That(top.Length, Is.GreaterThan(bottom.Length), mesh.name);
                Assert.That(top.Average(Reach), Is.GreaterThan(bottom.Average(Reach)), mesh.name);
                Assert.That(mesh.normals.All(n => Mathf.Abs(n.sqrMagnitude - 1) < .001f), mesh.name);
                Assert.That(mesh.triangles.All(i => i >= 0 && i < points.Length), mesh.name);
            }
            finally { Object.DestroyImmediate(mesh); }
        }
    }

    [TestCase("PineEdge")]
    [TestCase("PineOpen")]
    [TestCase("PineInterior")]
    public void PineOnlyCarriesShortHighStubs(string form)
    {
        var pine = Fit("MixedWoodland/" + form, form, "pine", 18, 24, 2.5f);
        var wood = Wood(pine);
        float crown = RackDeadBranches.CrownBase(pine);
        var bounds = wood.GetComponent<Renderer>().bounds;
        Assert.That(bounds.max.y, Is.LessThan(crown));
        Assert.That(bounds.min.y, Is.GreaterThan(crown - 1.3f));
        Assert.That(MeshOf(wood).vertexCount, Is.LessThan(80));
    }

    [TestCase("YoungTrees/SitkaPole", "YoungSitkaPole", 9)]
    [TestCase("SitkaDefects/SitkaCoarseWolf", "CoarseWolf", 16)]
    [TestCase("YoungTrees/SitkaSapling", "YoungSitkaSapling", 3)]
    [TestCase("OakBeechP5/BeechCropA", "BeechCropA", 18)]
    [TestCase("OakBeechP5/OakCropB", "OakCropB", 18)]
    public void NoConiferWhorlsOnBroadleavesOrTreesGreenDownToThePaint(string resource, string form, float height)
    {
        Assert.That(Wood(Fit(resource, form, "small", height, 17, 1.8f)), Is.Null);
    }

    [TestCase("CropInteriorB")]
    [TestCase("BrokenTop")]
    public void PruningClearsNewAndBakedBranchesButPreservesTheBarkAndCrown(string form)
    {
        var tree = Fit("SitkaB11/Sitka" + form, form, "pruned", 17, 24, 2, true);
        Assert.That(Wood(tree), Is.Null);
        tree.Root(new Vector2(.3f, -.2f));
        var bark = tree.transform.Find("Trunk").GetComponent<Renderer>();
        var block = new MaterialPropertyBlock();
        bark.GetPropertyBlock(block, 1);
        var wood = block.GetVector("_TreeData");
        Assert.That(wood.x, Is.Negative);
        bark.GetPropertyBlock(block);
        // The broken leader still uses the original fit, tone and UV offset.
        wood.x = -wood.x;
        Assert.That(block.GetVector("_TreeData"), Is.EqualTo(wood));
        Assert.That(bark.enabled && tree.transform.Find("Crown").GetComponent<Renderer>().enabled);
    }

    [Test]
    public void TreesMustHaveAnExecutedLiftInThisExactStand()
    {
        var fence = (JObject)RackSessionTests.Snapshot()["fence"];
        var state = (JObject)fence.DeepClone();
        state["areas"] = JArray.Parse(@"[{ 'trees': [
            { 'treeId':'cut', 'pruningLifts':1 }, { 'treeId':'planned', 'pruningLifts':0, 'prunePlanState':'Approved' },
            { 'treeId':'crop', 'cropTree':true }] },{ 'trees': [{ 'treeId':'next', 'pruningLifts':2 }] }]");
        var data = new JObject { ["stage4"] = state };
        Assert.That(RackSession.PrunedIds(data, fence), Is.EquivalentTo(new[] { "cut", "next" }));
        state["source"]["workRevision"] = 4;
        Assert.That(RackSession.PrunedIds(data, fence), Is.Null);
        Assert.That(RackSession.Pruned(JObject.Parse("{'pruned': true}")));
        Assert.That(RackSession.Pruned(JObject.Parse("{'isPruned': true}")));
        Assert.That(RackSession.Pruned(JObject.Parse("{'pruned': 'false'}")), Is.False);
    }
}
