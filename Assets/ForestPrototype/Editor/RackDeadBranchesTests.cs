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
        foreach (var band in others.GroupBy(t => MeshOf(t).name.Split('·')[0]))
            Assert.That(band.Select(MeshOf).Distinct().Count(), Is.LessThanOrEqualTo(8));
        Assert.That(others.Select(MeshOf).Distinct().Count(), Is.GreaterThanOrEqualTo(5));
        Assert.That(others.Select(t => t.localRotation).Distinct().Count(), Is.GreaterThan(25));
        var material = one.GetComponent<Renderer>().sharedMaterial;
        Assert.That(others.All(t => t.GetComponent<Renderer>().sharedMaterial == material));
        Assert.That(material.shader, Is.SameAs(Resources.Load<Shader>("RackDeadwood")));
        Assert.That(ShaderUtil.ShaderHasError(material.shader), Is.False);
        Assert.That(material.renderQueue, Is.GreaterThan(2500));
        Assert.That(MeshOf(one).uv3, Has.Length.EqualTo(MeshOf(one).vertexCount));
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
        Assert.That(wood.GetComponent<Renderer>().sharedMaterial.name, Is.EqualTo("SitkaB11Deadwood"));
    }

    [TestCase("YoungTrees/SitkaPole", "YoungSitkaPole", 9)]
    [TestCase("SitkaDefects/SitkaCoarseWolf", "CoarseWolf", 16)]
    [TestCase("SitkaB11/SitkaForked", "Forked", 12.74f)]
    [TestCase("SitkaB11/SitkaForkedB", "ForkedB", 12.29f)]
    public void ShortClearStemsStillCarryWoodAbovePaint(string resource, string form, float height)
    {
        var wood = Wood(Fit(resource, form, "small", height, 17, 1.8f));
        Assert.That(wood, Is.Not.Null);
        Assert.That(wood.GetComponent<Renderer>().bounds.min.y, Is.GreaterThanOrEqualTo(2.2999f));
        Assert.That(Wood(Fit(resource, form, "small", height, 17, 1.8f, 6.5f)), Is.Null);
    }

    [Test]
    public void YoungSitkaNeedlesHaveAMutedWarmTint()
    {
        var crown = RackYoungForms.Prefab("SitkaPole").transform.Find("Crown");
        var foliage = crown.GetComponent<Renderer>().sharedMaterials.Single(m => m.name == "YoungSitkaFoliage");
        var tint = foliage.GetColor("_BaseColor");
        Assert.That(tint.g, Is.InRange(.7f, .8f));
        Assert.That(tint.r / tint.g, Is.InRange(1.04f, 1.13f));
        Assert.That(tint.b / tint.g, Is.InRange(.8f, .9f));
    }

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

    [TestCase("CropInterior")]
    [TestCase("CropInteriorB")]
    [TestCase("CropReleased")]
    [TestCase("Forked")]
    [TestCase("ForkedB")]
    [TestCase("BrokenTop")]
    [TestCase("Habitat")]
    [TestCase("Wolf")]
    [TestCase("GentleSweep")]
    [TestCase("HeavySide")]
    [TestCase("HighFork")]
    public void NoCrownScaledStubsRemainAndTheBrokenLeaderSurvives(string form)
    {
        var prefab = Resources.Load<GameObject>("SitkaB11/Sitka" + form);
        var mesh = prefab.transform.Find("Trunk").GetComponent<MeshFilter>().sharedMesh;
        if (form != "BrokenTop")
        {
            Assert.That(mesh.GetIndexCount(1), Is.Zero);
            return;
        }
        using var data = MeshUtility.AcquireReadOnlyMeshData(mesh);
        using var points = new NativeArray<Vector3>(mesh.vertexCount, Allocator.Temp);
        using var faces = new NativeArray<int>((int)mesh.GetIndexCount(1), Allocator.Temp);
        data[0].GetVertices(points);
        data[0].GetIndices(faces, 1);
        Assert.That(faces.Length, Is.Positive);
        foreach (int i in faces) Assert.That(points[i].y, Is.GreaterThan(12));
    }

    [Test]
    public void CoarseTrunkKeepsItsBoleAndEightButtressesOnly()
    {
        var prefab = Resources.Load<GameObject>("SitkaDefects/SitkaCoarseWolf");
        var mesh = prefab.transform.Find("Trunk").GetComponent<MeshFilter>().sharedMesh;
        Assert.That(mesh.GetIndexCount(0) / 3, Is.EqualTo(1448 + 8 * 60));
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
        bark.GetPropertyBlock(block);
        Assert.That(block.GetVector("_TreeData").x, Is.Positive);
        Assert.That(block.GetVector("_PruneCut"), Is.EqualTo(Vector4.zero));
        Assert.That(bark.enabled && tree.transform.Find("Crown").GetComponent<Renderer>().enabled);
    }

    // Ray along +X. An odd number of crossings puts the collar inside
    // the fitted bark. Test the triangles rather than an idealised cylinder.
    static bool Inside(Vector3 centre, Vector3[] bark, int[] faces)
    {
        int crossings = 0;
        for (int i = 0; i < faces.Length; i += 3)
        {
            Vector3 a = bark[faces[i]] - centre;
            Vector3 b = bark[faces[i + 1]] - centre;
            Vector3 c = bark[faces[i + 2]] - centre;
            if (a.y > 0 && b.y > 0 && c.y > 0 || a.y < 0 && b.y < 0 && c.y < 0) continue;
            Vector3 ab = b - a, ac = c - a;
            float det = ab.y * ac.z - ab.z * ac.y;
            if (Mathf.Abs(det) < 1e-10f) continue;
            float u = (a.z * ac.y - a.y * ac.z) / det;
            float v = (a.y * ab.z - a.z * ab.y) / det;
            if (u >= 0 && v >= 0 && u + v <= 1 && a.x + u * ab.x + v * ac.x > 0) crossings++;
        }
        return crossings % 2 == 1;
    }

    [Test]
    public void FittedCollarsEnterTheBarkAtRealWalkSizes()
    {
        int trees = 0, limbs = 0;
        var misses = new System.Collections.Generic.List<string>();
        float min = float.MaxValue, max = 0, minBark = float.MaxValue, maxBark = 0;
        void Check(string id, string form, float height, float dbh, float radius)
        {
            trees++;
            string resource = form == "YoungSitkaPole" ? "YoungTrees/SitkaPole" :
                form == "CoarseWolf" ? "SitkaDefects/SitkaCoarseWolf" : "SitkaB11/Sitka" + form;
            var tree = Fit(resource, form, id, height, dbh, radius);
            var wood = Wood(tree);
            if (!wood)
            {
                TestContext.WriteLine($"START {id} {form} missing crown={RackDeadBranches.CrownBase(tree):F3}");
                misses.Add(id + " " + form + " bare");
                return;
            }
            float lowest = float.MaxValue;
            int lowCount = 0;
            var trunk = tree.transform.Find("Trunk");
            var mesh = MeshOf(trunk);
            using var data = MeshUtility.AcquireReadOnlyMeshData(mesh);
            using var points = new NativeArray<Vector3>(mesh.vertexCount, Allocator.Temp);
            using var indices = new NativeArray<int>((int)mesh.GetIndexCount(0), Allocator.Temp);
            data[0].GetVertices(points);
            data[0].GetIndices(indices, 0);
            var block = new MaterialPropertyBlock();
            trunk.GetComponent<Renderer>().GetPropertyBlock(block);
            float fit = block.GetVector("_TreeData").x;
            var bark = points.ToArray().Select(p => trunk.TransformPoint(RackPaintMarks.FitStem(p, fit))).ToArray();
            int[] faces = indices.ToArray();
            var vertices = MeshOf(wood).vertices.Select(p => wood.TransformPoint(p)).ToArray();
            var tags = MeshOf(wood).uv4;
            Assert.That(vertices.Min(p => p.y), Is.GreaterThanOrEqualTo(2.2999f), id);
            if (form is not ("YoungSitkaPole" or "CoarseWolf" or "Wolf"))
                Assert.That(vertices.Max(p => p.y), Is.LessThan(RackDeadBranches.CrownBase(tree)), id);
            // Each collar starts with one UV-seamed triangle or square ring.
            for (int i = 0; i < vertices.Length; i++)
            {
                if (i > 0 && tags[i].x == tags[i - 1].x) continue;
                int sides = Vector3.Distance(vertices[i], vertices[i + 3]) < .00001f ? 3 : 4;
                Vector3 centre = Vector3.zero;
                for (int j = 0; j < sides; j++) centre += vertices[i + j];
                centre /= sides;
                Assert.That(Inside(centre, bark, faces), Is.True, $"{form} {id} at {centre:F4}");
                for (int j = 0; j < sides; j++)
                {
                    float mm = Vector3.Distance(vertices[i + j], centre) * 2000;
                    min = Mathf.Min(min, mm);
                    max = Mathf.Max(max, mm);
                }
                // Locate the exit along the built centreline. Interpolate
                // the same rings as the renderer, accounting for both scales.
                bool emerged = false;
                for (int ring = 1; ring < 4; ring++)
                {
                    int next = i + ring * (sides + 1);
                    Vector3 end = Vector3.zero;
                    for (int j = 0; j < sides; j++) end += vertices[next + j];
                    end /= sides;
                    if (Inside(end, bark, faces)) { centre = end; continue; }
                    float lo = 0, hi = 1;
                    for (int step = 0; step < 7; step++)
                    {
                        float mid = (lo + hi) / 2;
                        if (Inside(Vector3.Lerp(centre, end, mid), bark, faces)) lo = mid;
                        else hi = mid;
                    }
                    emerged = true;
                    float start = Vector3.Lerp(centre, end, hi).y;
                    lowest = Mathf.Min(lowest, start);
                    if (start < 3.5f) lowCount++;
                    for (int j = 0; j < sides; j++)
                    {
                        var a = vertices[next + j - sides - 1] - centre;
                        var b = vertices[next + j] - end;
                        float mm = Vector3.Lerp(a, b, hi).magnitude * 2000;
                        minBark = Mathf.Min(minBark, mm);
                        maxBark = Mathf.Max(maxBark, mm);
                    }
                    break;
                }
                Assert.That(emerged, Is.True, $"{form} {id} buried limb");
                limbs++;
            }
            TestContext.WriteLine($"START {id} {form} {lowest:F4} {lowCount} crown={RackDeadBranches.CrownBase(tree):F3}");
            if (lowest < 2.39f || lowest > 2.6f) misses.Add($"{id} {form} {lowest:F4}");
        }

        foreach (string form in new[] { "CropInterior", "CropInteriorB",
            "CropReleased", "Forked", "ForkedB", "Wolf", "CoarseWolf", "BrokenTop", "Habitat" })
        {
            Check("MA-A-0177", form, 17, 24, 2);
            Check("MA-A-0032", form, 23, 37, 3.8f);
        }
        // Repeat both sizes on IDs previously sent to the three unused models.
        foreach (var (id, unused, supplied, quality, expected) in new[] {
            ("MA-A-0074", "GentleSweep", "CropInteriorB", "ClassB", "CropInteriorB"),
            ("MA-A-0112", "HeavySide", "CropInteriorB", "ClassA", "CropInterior"),
            ("MA-A-0104", "HighFork", "CropInterior", "ClassA", "CropInterior") })
        {
            Assert.Throws<System.FormatException>(() => RackSitkaForms.Pick(id, false, false, unused));
            RackSitkaForms.Create(id, root.transform, false, false, supplied, out var form, quality);
            Assert.That(form, Is.EqualTo(expected));
            Check(id, form, 17, 24, 2);
            Check(id, form, 23, 37, 3.8f);
        }
        // Optional full survey from the private server. Use the same quality
        // and age selection as the walk, independent of any Stand Map variation.
        string path = System.Environment.GetEnvironmentVariable("CCF_SITKA_SURVEY");
        if (!string.IsNullOrEmpty(path))
        {
            var snapshot = JArray.Parse(System.IO.File.ReadAllText(path));
            Assert.That(snapshot.Count, Is.EqualTo(246));
            int startLimbs = limbs;
            foreach (var t in snapshot)
            {
                string id = (string)t["treeId"], supplied = (string)t["sitkaVisualForm"];
                float height = (float)t["heightM"];
                var quality = (string)t["form"]["timberQualityClass"];
                var pick = RackSitkaForms.Pick(id, false, false, supplied);
                string model = RackSitkaForms.Model(pick, true, quality);
                string form = RackYoungForms.Pick("sitka-spruce", height, supplied) == "SitkaPole"
                    ? "YoungSitkaPole" : model.Substring(model.LastIndexOf('/') + "/Sitka".Length);
                Assert.That(new[] { "CropInterior", "CropInteriorB", "CropReleased", "CoarseWolf",
                    "Forked", "ForkedB", "BrokenTop", "Habitat", "YoungSitkaPole" }, Does.Contain(form), id);
                Check(id, form, height, (float)t["dbhCm"], (float)t["crownRadiusM"]);
            }
            TestContext.WriteLine($"Walk survey {snapshot.Count} Sitkas, {limbs - startLimbs} limbs");
        }
        TestContext.WriteLine($"Fitted {trees} Sitkas, {limbs} limbs, collar diameter {min:F3} to {max:F3} mm, bark {minBark:F3} to {maxBark:F3} mm");
        Assert.That(misses, Is.Empty, string.Join(", ", misses.Take(12)));
        Assert.That(limbs, Is.Positive);
        Assert.That(minBark, Is.GreaterThanOrEqualTo(5));
        Assert.That(maxBark, Is.LessThanOrEqualTo(19));
        Assert.That(min, Is.GreaterThanOrEqualTo(5));
        Assert.That(max, Is.LessThanOrEqualTo(19));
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

    [TestCase("MA-A-0074", "CropInteriorB", "ClassB", "CropInteriorB")]
    [TestCase("MA-A-0004", "CropInteriorB", "ClassA", "CropInterior")]
    [TestCase("MA-A-0112", "CropInteriorB", "ClassA", "CropInterior")]
    [TestCase("MA-A-0104", "CropInterior", "ClassA", "CropInterior")]
    [TestCase("MA-A-0075", "Wolf", "ClassC", "CoarseWolf")]
    public void SnapshotChoosesTheSameSilhouetteAcrossMarks(string id, string supplied, string quality, string expected)
    {
        foreach (string mark in new[] { "", "crop", "habitat" })
        {
            var tree = RackSitkaForms.Create(id, root.transform, mark == "habitat", mark == "crop", supplied, out var form, quality);
            Assert.That(form, Is.EqualTo(expected));
            Assert.That(tree.name, Does.StartWith("Sitka" + expected));
            Assert.That(tree.parts.All(p => p.GetComponent<MeshFilter>().sharedMesh), Is.True);
        }
    }

    [Test]
    public void AllMatureStandSitkasShareB11Bark()
    {
        const string art = "Assets/ForestPrototype/Art/";
        var bark = AssetDatabase.LoadAssetAtPath<Material>(art + "SitkaVariationsB11/Materials/SitkaB11Bark.mat");
        Assert.That(bark, Is.Not.Null);
        void CheckTrunks(GameObject tree)
        {
            var trunks = tree.GetComponentsInChildren<Renderer>(true).Where(r => r.name == "Trunk").ToArray();
            Assert.That(trunks, Is.Not.Empty, tree.name);
            foreach (var trunk in trunks) Assert.That(trunk.sharedMaterial, Is.SameAs(bark), tree.name);
        }

        foreach (string supplied in new[] { "CropInterior", "CropInteriorB", "CropReleased", "Forked",
            "ForkedB", "Wolf", "BrokenTop", "Habitat", null })
        foreach (string quality in new[] { "ClassA", "ClassB", "ClassC" })
        {
            var tree = RackSitkaForms.Create("MA-A-0074", root.transform, false, false, supplied, out var form, quality);
            string expected = supplied == "Wolf" ? "CoarseWolf" :
                supplied == "CropInteriorB" && quality == "ClassA" ? "CropInterior" :
                supplied ?? RackSitkaForms.Pick("MA-A-0074", false, false, null);
            Assert.That(form, Is.EqualTo(expected));
            CheckTrunks(tree.gameObject);
        }
        // LowFork is a workshop model and the original Wolf is a legacy hash pick.
        CheckTrunks(Resources.Load<GameObject>("SitkaDefects/SitkaLowFork"));
        CheckTrunks(Resources.Load<GameObject>("SitkaB11/SitkaWolf"));
    }

    [Test]
    public void ThinSitkaCollarsStayWithinNineteenMillimetres()
    {
        foreach (int levels in new[] { 2, 4, 7, 10 })
        for (int variant = 0; variant < 8; variant++)
        {
            var mesh = RackBranchMesh.Build(levels, variant);
            try
            {
                var points = mesh.vertices;
                var tags = mesh.uv4;
                foreach (var group in Enumerable.Range(0, points.Length).GroupBy(i => tags[i].x))
                {
                    var centre = Vector3.up * group.Key;
                    float diameter = group.Min(i => Vector3.Distance(centre, points[i])) * 2000;
                    Assert.That(diameter, Is.InRange(4f, 19f), mesh.name);
                }
            }
            finally { Object.DestroyImmediate(mesh); }
        }
    }
    // A repeatable fingerprint of the original peg variants for comparisons across builds.
    [Test]
    public void PinePegGeometryIsStable()
    {
        uint hash = 2166136261;
        void Add(int v) => hash = unchecked((hash ^ (uint)v) * 16777619);
        for (int i = 0; i < 8; i++)
        {
            var mesh = RackBranchMesh.Build(0, i);
            try
            {
                foreach (var p in mesh.vertices)
                {
                    Add(Mathf.RoundToInt(p.x * 100000));
                    Add(Mathf.RoundToInt(p.y * 100000));
                    Add(Mathf.RoundToInt(p.z * 100000));
                }
                foreach (int index in mesh.triangles) Add(index);
            }
            finally { Object.DestroyImmediate(mesh); }
        }
        Assert.That(hash, Is.EqualTo(474142498u));
    }
}
