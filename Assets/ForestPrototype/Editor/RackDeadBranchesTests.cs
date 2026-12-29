using System.Linq;
using Newtonsoft.Json.Linq;
using NUnit.Framework;
using Unity.Collections;
using UnityEditor;
using UnityEngine;

public sealed class RackDeadBranchesTests
{
    GameObject root;

    [SetUp] public void Open() => root = new GameObject("Test stem");
    [TearDown] public void Close() => Object.DestroyImmediate(root);

    WoodlandSpruce Fit(string resource, string form, string id, float height, float dbh, float radius, float prunedHeightM = 0)
    {
        var tree = Object.Instantiate(Resources.Load<GameObject>(resource), root.transform).GetComponent<WoodlandSpruce>();
        tree.Fit(id, height, radius, dbh, 1);
        RackDeadBranches.Attach(tree, id, form, dbh, prunedHeightM);
        return tree;
    }

    static Transform Wood(WoodlandSpruce tree) => tree.transform.Find("Crown/Dead Crown");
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
                int[] faces = mesh.triangles;
                var collars = mesh.uv4;
                Assert.That(faces.All(i => i >= 0 && i < points.Length), mesh.name);
                Assert.That(collars.Length, Is.EqualTo(points.Length));
                Assert.That(collars.All(tag => tag.y == 1));
                Assert.That(faces.Select((v, i) => collars[v] == collars[faces[i - i % 3]]).All(same => same),
                    "A triangle would tear at a cut through " + mesh.name);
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

    [TestCase(2.5f)]
    [TestCase(5f)]
    [TestCase(6.5f)]
    [TestCase(4.35f)]
    public void APartialLiftRemovesWholeLimbsWithoutMovingTheRest(float metres)
    {
        Transform Make(float cut) => Wood(Fit("SitkaB11/SitkaCropInterior", "CropInterior",
            "MA-A-0073", 19, 24, 1.5f, cut));
        root.transform.position = Vector3.up * 32;
        var before = Make(0);
        var after = Make(metres);
        Assert.That(after, Is.Not.Null);
        Assert.That(MeshOf(after), Is.SameAs(MeshOf(before)));
        Assert.That(after.localToWorldMatrix, Is.EqualTo(before.localToWorldMatrix));
        var block = new MaterialPropertyBlock();
        after.GetComponent<Renderer>().GetPropertyBlock(block);
        var cut = block.GetVector("_PruneCut");
        Assert.That(cut.x, Is.EqualTo(metres));
        float Height(float y) => before.TransformPoint(0, y, 0).y - root.transform.position.y;
        Assert.That(Height(cut.y), Is.EqualTo(metres).Within(.0001f));
        var collars = MeshOf(before).uv4.Select(v => v.x).Distinct().ToArray();
        Assert.That(collars.Where(y => y > cut.y), Is.EquivalentTo(collars.Where(y => Height(y) > metres)));
        Assert.That(collars.Any(y => y > cut.y));
        if (metres >= 4) Assert.That(collars.Any(y => y <= cut.y));
        before.GetComponent<Renderer>().GetPropertyBlock(block);
        Assert.That(block.GetVector("_PruneCut"), Is.EqualTo(Vector4.zero));
    }

    [TestCase("CropInterior", 13)]
    [TestCase("CropInteriorB", 24)]
    [TestCase("CropReleased", 13)]
    [TestCase("Forked", 29)]
    [TestCase("ForkedB", 34)]
    [TestCase("BrokenTop", 27)]
    [TestCase("Habitat", 13)]
    [TestCase("Wolf", 19)]
    public void AuthoredLimbsIncludeTheirCapsAndLateralsButNeverTheBrokenLeader(string form, int limbs)
    {
        var prefab = Resources.Load<GameObject>("SitkaB11/Sitka" + form);
        var mesh = prefab.transform.Find("Trunk").GetComponent<MeshFilter>().sharedMesh;
        using var data = MeshUtility.AcquireReadOnlyMeshData(mesh);
        using var tags = new NativeArray<Vector2>(mesh.vertexCount, Allocator.Temp);
        using var points = new NativeArray<Vector3>(mesh.vertexCount, Allocator.Temp);
        using var faces = new NativeArray<int>((int)mesh.GetIndexCount(1), Allocator.Temp);
        data[0].GetUVs(3, tags);
        data[0].GetVertices(points);
        data[0].GetIndices(faces, 1);
        var heights = new System.Collections.Generic.HashSet<float>();
        for (int i = 0; i < faces.Length; i += 3)
        {
            int v = faces[i];
            var tag = tags[v];
            Assert.That(tags[faces[i + 1]] == tag && tags[faces[i + 2]] == tag, "Split deadwood face");
            if (points[v].y > 12) Assert.That(tag, Is.EqualTo(Vector2.zero));
            else
            {
                Assert.That(tag.y, Is.EqualTo(1));
                Assert.That(tag.x, Is.InRange(1f, 11f));
                heights.Add(tag.x);
            }
        }
        Assert.That(heights.Count, Is.EqualTo(limbs));
    }

    [TestCase("CropInteriorB")]
    [TestCase("BrokenTop")]
    public void ACutAboveTheLastWhorlPreservesBarkAndCrown(string form)
    {
        var tree = Fit("SitkaB11/Sitka" + form, form, "pruned", 17, 24, 2, 9);
        Assert.That(Wood(tree), Is.Null);
        tree.Root(new Vector2(.3f, -.2f));
        var bark = tree.transform.Find("Trunk").GetComponent<Renderer>();
        var block = new MaterialPropertyBlock();
        bark.GetPropertyBlock(block, 1);
        var wood = block.GetVector("_TreeData");
        Assert.That(wood.x, Is.Positive);
        var cut = block.GetVector("_PruneCut");
        Assert.That(cut.x, Is.EqualTo(9));
        Assert.That(cut.y * tree.transform.localScale.y, Is.EqualTo(9f).Within(.0001f));
        bark.GetPropertyBlock(block);
        Assert.That(block.GetVector("_PruneCut"), Is.EqualTo(Vector4.zero));
        Assert.That(block.GetVector("_TreeData"), Is.EqualTo(wood));
        Assert.That(bark.enabled && tree.transform.Find("Crown").GetComponent<Renderer>().enabled);
    }

    [Test]
    public void TreesMustHaveAnExecutedLiftInThisExactStand()
    {
        var fence = (JObject)RackSessionTests.Snapshot()["fence"];
        var state = (JObject)fence.DeepClone();
        state["areas"] = JArray.Parse(@"[{ 'trees': [
            { 'treeId':'cut', 'pruningLifts':1, 'crownBaseHeightM':2.5, 'nextPruneTargetM':5 },
            { 'treeId':'planned', 'pruningLifts':0, 'nextPruneTargetM':2.5, 'prunePlanState':'Approved' },
            { 'treeId':'crop', 'cropTree':true, 'crownBaseHeightM':3 }] }, { 'trees': [
            { 'treeId':'next', 'pruningLifts':2, 'crownBaseHeightM':5, 'prunePlanState':'PendingPrune' }] }]");
        var data = new JObject { ["stage4"] = state };
        var heights = RackSession.PrunedHeights(data, fence);
        Assert.That(heights.Keys, Is.EquivalentTo(new[] { "cut", "next" }));
        Assert.That(heights["cut"], Is.EqualTo(2.5f));
        Assert.That(heights["next"], Is.EqualTo(5f));
        state["source"]["workRevision"] = 4;
        Assert.That(RackSession.PrunedHeights(data, fence), Is.Null);
    }

    [TestCase("{'pruned': true, 'crownBaseHeightM': 3.7}", 3.7f)]
    [TestCase("{'isPruned': true, 'crownBaseHeightM': 4}", 4)]
    [TestCase("{'pruned': 'false', 'crownBaseHeightM': 3}", 0)]
    [TestCase("{'pruningLifts': 1, 'nextPruneTargetM': 5}", 0)]
    [TestCase("{'pruned': true}", 0)]
    [TestCase("{'pruned': true, 'crownBaseHeightM': -1}", 0)]
    [TestCase("{'pruned': true, 'crownBaseHeightM': '5'}", 0)]
    [TestCase("{'pruned': true, 'crownBaseHeightM': Infinity}", 0)]
    public void OnlyAnExecutedFiniteCutCanClearWood(string json, float expected) =>
        Assert.That(RackSession.PrunedHeight(JObject.Parse(json)), Is.EqualTo(expected));
}
