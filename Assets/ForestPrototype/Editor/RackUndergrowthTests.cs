using System;
using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;
using Object = UnityEngine.Object;
using Kind = RackUndergrowthSites.Kind;
using Site = RackUndergrowthSites.Site;
using Trunk = RackUndergrowthSites.Trunk;
using Cut = RackUndergrowthSites.Cut;

// Scenery rules for the rack walk: which Sitka model stands where, and where
// the gap plants and floor pieces may grow. Uses the shipped relief and models.
public sealed class RackUndergrowthTests
{
    static readonly Rect Area = new(0, 0, 48, 44);
    const float RackX = 19.5f;
    GameObject ground;

    [SetUp] public void Open() => ground = new GameObject("test floor");
    [TearDown] public void Close() => Object.DestroyImmediate(ground);

    // A plantation with one worn rack. Optionally thin a patch beside the rack.
    static (List<Trunk> trunks, List<Cut> cuts) Stand(bool thinned, float yearsSinceFelling = 4)
    {
        var random = new System.Random(20);
        var trunks = new List<Trunk>();
        var cuts = new List<Cut>();
        for (float x = 1.6f; x < 47; x += 3)
        for (float z = 1.6f; z < 43; z += 2.75f)
        {
            if (Mathf.Abs(x - RackX) < 1.6f) continue;
            var p = new Vector3(x + .7f * ((float)random.NextDouble() - .5f), 0, z + .7f * ((float)random.NextDouble() - .5f));
            if (thinned && p.x > 9 && p.x < 24 && p.z > 13 && p.z < 33) cuts.Add(new Cut(p, 32, yearsSinceFelling));
            else trunks.Add(new Trunk(p, 32, 2.65f, true, true));
        }
        return (trunks, cuts);
    }

    RackRelief Relief(List<Trunk> trunks)
    {
        ground.transform.position = new Vector3(Area.center.x, -.5f, Area.center.y);
        ground.transform.localScale = new Vector3(Area.width, 1, Area.height);
        var floor = Resources.Load<GameObject>("Woodland/ForestFloor").GetComponent<WoodlandFloor>();
        return new RackRelief(ground.transform, trunks.Select(t => (t.position, t.dbh)).ToList(), floor.relief);
    }

    static RackCanopy Canopy(List<Trunk> trunks) =>
        new(Area, trunks.Where(t => t.living).Select(t => (t.position, t.crown)));

    (List<Site> plants, List<Site> pieces, RackRelief relief, RackCanopy canopy) Grow(bool thinned, float years = 4, string id = "MA-A")
    {
        var (trunks, cuts) = Stand(thinned, years);
        var relief = Relief(trunks);
        var canopy = Canopy(trunks);
        return (RackUndergrowthSites.Understorey(id, Area, relief, canopy, trunks, cuts),
            RackUndergrowthSites.Pieces(id, Area, relief, trunks, cuts), relief, canopy);
    }

    [TestCase("Wolf", true, "SitkaDefects/SitkaCoarseWolf")]
    [TestCase("Forked", true, "SitkaB11/SitkaForked")]
    [TestCase("ForkedB", true, "SitkaB11/SitkaForkedB")]
    [TestCase("CropReleased", true, "SitkaB11/SitkaCropReleased")]
    [TestCase("Wolf", false, "SitkaB11/SitkaWolf")]
    [TestCase("Forked", false, "SitkaB11/SitkaForked")]
    [TestCase("ForkedB", false, "SitkaB11/SitkaForkedB")]
    public void TheEngineKeepsBothSpruceForksAndTheCoarseModel(string form, bool fromEngine, string expected)
    {
        Assert.That(RackSitkaForms.Model(form, fromEngine), Is.EqualTo(expected));
        Assert.That(Resources.Load<GameObject>(expected).GetComponent<WoodlandSpruce>().parts, Has.Length.EqualTo(2));
    }

    [TestCase("R2-13", "Wolf", true, false, "CoarseWolf")]
    [TestCase("R2-13", "ForkedB", false, true, "ForkedB")]
    [TestCase("R1-93", null, false, false, "CropReleased")]
    [TestCase("R1-122", null, false, false, "Wolf")]
    [TestCase("R1-99", "CropInterior", false, false, "CropInterior")]
    public void PlantedSitkaFollowsTheEngineFlag(string id, string supplied, bool habitat, bool crop, string expected)
    {
        var tree = RackSitkaForms.Create(id, ground.transform, habitat, crop, supplied, out string form);
        Assert.That(form, Is.EqualTo(expected));
        Assert.That(tree.name, Does.StartWith("Sitka" + expected));
        // Only the leaning and stubbed models need aiming at their own bark.
        Assert.That(tree.GetComponent<RackBroadleafStem>() != null, Is.EqualTo(expected == "CoarseWolf"));
    }

    static RackUndergrowth Plants => Resources.Load<GameObject>("Woodland/RackUndergrowth").GetComponent<RackUndergrowth>();

    [Test]
    public void LowPlantsDrawOnePartWithTheMatchingAtlas()
    {
        var view = Plants;
        string[] names = { "bracken_clump_b", "bracken_patch_a", "fern_rosette_a", "fern_rosette_b", "bramble_patch_a", "bramble_edge_b" };
        for (int i = 0; i < names.Length; i++)
        {
            var mesh = view.meshes[i];
            Assert.That(mesh.subMeshCount, Is.EqualTo(1), names[i]);
            Assert.That(AssetDatabase.GetAssetPath(mesh), Does.EndWith("understorey_" + names[i] + ".fbx"));
            var material = view.PlantMaterial(i);
            Assert.That(material.GetTexture("_BaseMap").name, Is.EqualTo(i < 4 ? "Fronds_Base" : "Hedgerow_Base"));
        }
        foreach (var (kind, model) in new[] { (Kind.Bluebell, "bluebells_drift_a"), (Kind.Sorrel, "woodland_flowers_b") })
        {
            var prefab = Resources.Load<GameObject>("MixedWoodland/" + kind);
            var mesh = prefab.GetComponentsInChildren<MeshFilter>().Single().sharedMesh;
            Assert.That(mesh.subMeshCount, Is.EqualTo(1));
            Assert.That(AssetDatabase.GetAssetPath(mesh), Does.EndWith("understorey_" + model + ".fbx"));
            Assert.That(prefab.GetComponentsInChildren<Renderer>().Single().sharedMaterials.Single(), Is.EqualTo(view.hedgerow));
        }
    }

    [Test]
    public void EveryPlacedClumpStaysBelowPaintAndRings()
    {
        float[] heights = { .761f, .950f, .535f, .593f, .763f, .576f };
        var relief = Relief(new());
        var plants = RackUndergrowthSites.Understorey("gap", Area, relief, Canopy(new()), new(), new());
        foreach (var site in plants)
        {
            Assert.That(site.scale * heights[(int)site.kind], Is.LessThanOrEqualTo(.8f), site.kind.ToString());
            Assert.That(site.Matrix.lossyScale.y, Is.EqualTo(site.Matrix.lossyScale.x).Within(.00001f));
        }
        Assert.That(plants.Select(p => p.kind).Distinct().Count(), Is.EqualTo(6));
    }

    [Test]
    public void EveryPackMeshIsRootedAndBelowTheSightLineOnHills()
    {
        var terrain = RackTerrain.Read(Newtonsoft.Json.Linq.JObject.Parse(
            System.IO.File.ReadAllText("Assets/ForestPrototype/Editor/TestData/elevation-steepest-valley.json")));
        var floor = Resources.Load<GameObject>("Woodland/ForestFloor").GetComponent<WoodlandFloor>();
        ground.transform.position = new Vector3(15, -.5f, 20);
        ground.transform.localScale = new Vector3(30, 1, 40);
        var relief = new RackRelief(ground.transform, new(), floor.relief, hills: terrain);
        var view = Plants;
        foreach (var kind in Enumerable.Range(0, RackUndergrowthSites.Plants).Select(i => (Kind)i).Concat(new[] { Kind.Bluebell, Kind.Sorrel }))
        {
            var mesh = (int)kind < RackUndergrowthSites.Plants ? view.meshes[(int)kind] :
                Resources.Load<GameObject>("MixedWoodland/" + kind).GetComponentInChildren<MeshFilter>().sharedMesh;
            var vertices = mesh.vertices;
            Assert.That(vertices.Max(p => new Vector2(p.x, p.z).magnitude), Is.EqualTo(RackUndergrowthSites.Reach(kind)).Within(.001f));
            var model = (ModelImporter)AssetImporter.GetAtPath(AssetDatabase.GetAssetPath(mesh));
            Assert.That(model.importNormals, Is.EqualTo(ModelImporterNormals.Import));
            Assert.That(model.importTangents, Is.EqualTo(ModelImporterTangents.Import));
            Assert.That(mesh.tangents.Length, Is.EqualTo(vertices.Length));
            Assert.That(mesh.normals.Length, Is.EqualTo(vertices.Length));
            var roots = vertices.Where(p => p.y < -.01f && new Vector2(p.x, p.z).magnitude <
                (kind is Kind.FernVase or Kind.FernFan ? .1f : kind is Kind.BrambleArch or Kind.BrambleEdge ? .22f : 1)).ToList();
            Assert.That(roots, Is.Not.Empty);
            int planted = 0;
            for (float x = 2; x < 28; x += .5f)
            {
                float z = 5 + x;
                var site = RackUndergrowthSites.Seat(relief, kind, x, z, 83 * x, 1.26f, 1, Vector4.one);
                if (!site.Fits(relief)) continue;
                var matrix = site.Matrix;
                float soil = relief.Height(x, z);
                Assert.That(soil - site.position.y, Is.LessThan(.08f), kind + " at " + site.position);
                Assert.That(vertices.Max(p => matrix.MultiplyPoint3x4(p).y) - soil, Is.LessThanOrEqualTo(.8f), kind.ToString());
                foreach (var root in roots)
                {
                    var p = matrix.MultiplyPoint3x4(root);
                    Assert.That(p.y, Is.LessThan(relief.Height(p.x, p.z)), kind + " at " + p);
                }
                planted++;
            }
            Assert.That(planted, Is.GreaterThan(40));
        }
    }

    [Test]
    public void WideStemBasesMeetTheSlopeWithoutDeepBurial()
    {
        var relief = Relief(new());
        var plants = RackUndergrowthSites.Understorey("gap", Area, relief, Canopy(new()), new(), new());
        Assert.That(plants.Any(s => s.kind == Kind.BrackenSpread), Is.True);
        foreach (var site in plants.Where(s => s.kind == Kind.BrackenSpread))
        {
            // Outermost rooted stems on the two sides of patch A, in model metres.
            Assert.That(site.Foot, Is.GreaterThanOrEqualTo(.415f * site.scale));
            Assert.That(relief.Height(site.position.x, site.position.z) - site.position.y, Is.LessThan(.08f));
            for (int i = 0; i < 48; i++)
            {
                var point = site.Matrix.MultiplyPoint3x4(Quaternion.Euler(0, i * 7.5f, 0) * new Vector3(.415f, -.016f, 0));
                Assert.That(point.y, Is.LessThan(relief.Height(point.x, point.z)));
            }
        }
    }

    [Test]
    public void ClosedCanopyStaysBareAndAThinnedGapFills()
    {
        var closed = Grow(false);
        Assert.That(closed.plants, Is.Empty);
        Assert.That(closed.pieces, Is.Not.Empty);

        var open = Grow(true);
        float gap = 0;
        for (float x = .25f; x < 48; x += .5f)
        for (float z = .25f; z < 44; z += .5f)
            if (open.canopy.Clearance(x, z) > 0 && open.canopy.Light(x, z) > RackUndergrowthSites.GapLight) gap += .25f;
        Assert.That(gap, Is.GreaterThan(80));
        Assert.That(open.plants.Count, Is.GreaterThan(gap * .4f));
        Assert.That(open.plants.Select(p => p.kind).Distinct().Count(), Is.EqualTo(RackUndergrowthSites.Plants));
        foreach (var plant in open.plants)
        {
            Assert.That(open.canopy.Clearance(plant.position.x, plant.position.z), Is.GreaterThanOrEqualTo(RackUndergrowthSites.CrownMargin));
            Assert.That(open.canopy.Light(plant.position.x, plant.position.z), Is.GreaterThanOrEqualTo(RackUndergrowthSites.EdgeLight));
        }
    }

    [Test]
    public void AChinkBetweenCrownsIsNotAGap()
    {
        // Narrower crowns leave small openings between every four trees.
        var trunks = Stand(false).trunks.Select(t => new Trunk(t.position, t.dbh, 1.8f, true, true)).ToList();
        var relief = Relief(trunks);
        var canopy = Canopy(trunks);
        int chinks = 0;
        for (float x = 3.25f; x < 45; x += .5f)
        for (float z = 3.25f; z < 41; z += .5f)
            if (canopy.Clearance(x, z) > RackUndergrowthSites.CrownMargin && relief.Distance(x, z) > 2) chinks++;
        Assert.That(chinks, Is.GreaterThan(20));
        foreach (var plant in RackUndergrowthSites.Understorey("MA-A", Area, relief, canopy, trunks, new List<Cut>()))
            Assert.That(relief.Distance(plant.position.x, plant.position.z), Is.LessThan(1.4f), "only the worn rack is open enough");
    }

    [Test]
    public void RackWheelTracksStayClearWithPlantsBesideThem()
    {
        var (plants, pieces, relief, _) = Grow(true);
        Assert.That(relief.Distance(RackX, 22), Is.LessThan(-1), "the fixture has a worn rack");
        foreach (var site in plants.Concat(pieces))
            Assert.That(relief.Distance(site.position.x, site.position.z), Is.GreaterThanOrEqualTo(site.Reach));
        Assert.That(plants.Count(p => relief.Distance(p.position.x, p.position.z) < 1.4f), Is.GreaterThan(5));
    }

    [Test]
    public void PlantsKeepClearOfTrunksStumpsAndSaplings()
    {
        var (trunks, cuts) = Stand(true);
        var relief = Relief(trunks);
        var sapling = new Vector3(14, 0, 22);
        relief.SaplingBases.Add((sapling, true));
        var plants = RackUndergrowthSites.Understorey("MA-A", Area, relief, Canopy(trunks), trunks, cuts);
        Assert.That(plants, Is.Not.Empty);
        foreach (var plant in plants)
        {
            Vector2 p = new(plant.position.x, plant.position.z);
            Assert.That(trunks.Min(t => (new Vector2(t.position.x, t.position.z) - p).magnitude), Is.GreaterThan(.55f + .7f * plant.Reach));
            Assert.That(cuts.Min(t => (new Vector2(t.position.x, t.position.z) - p).magnitude), Is.GreaterThan(.45f + .7f * plant.Reach));
            Assert.That((new Vector2(sapling.x, sapling.z) - p).magnitude, Is.GreaterThan(.3f + .7f * plant.Reach));
        }
    }

    [Test]
    public void TheSameStandAlwaysGrowsTheSamePlants()
    {
        var first = Grow(true);
        var again = Grow(true);
        Assert.That(RackUndergrowth.Layout(again.plants, again.pieces), Is.EqualTo(RackUndergrowth.Layout(first.plants, first.pieces)));
        var other = Grow(true, id: "MA-B");
        Assert.That(RackUndergrowth.Layout(other.plants), Is.Not.EqualTo(RackUndergrowth.Layout(first.plants)));
        // Fresh cuts carry less, and every plant there also stands in the settled gap.
        var fresh = Grow(true, 0);
        Assert.That(fresh.plants.Count, Is.LessThan(first.plants.Count * .5f));
    }

    [Test]
    public void UnsentGroundIsNeverTreatedAsAGap()
    {
        var canopy = new RackCanopy(new Rect(0, 0, 20, 20), new (Vector3, float)[0]);
        Assert.That(canopy.Clearance(10, 10), Is.GreaterThan(0));
        Assert.That(canopy.Clearance(21, 10), Is.LessThan(0));
        Assert.That(canopy.Light(10, 10), Is.EqualTo(1));
        Assert.That(canopy.Light(19.75f, 10), Is.LessThan(.65f));
    }

    [Test]
    public void EveryFootStaysUnderTheSlopingFloor()
    {
        var (plants, pieces, relief, _) = Grow(true);
        float steepest = 0;
        foreach (var site in plants.Concat(pieces))
        {
            steepest = Mathf.Max(steepest, relief.SteepestSlope(site.position.x, site.position.z, site.Foot));
            for (int ring = 0; ring <= 6; ring++)
            for (int i = 0; i < 48; i++)
            {
                float angle = i * Mathf.PI / 24, radius = site.Foot * ring / 6;
                Vector3 foot = site.position + site.rotation * new Vector3(radius * Mathf.Cos(angle), -site.Skirt, radius * Mathf.Sin(angle));
                Assert.That(foot.y, Is.LessThan(relief.Height(foot.x, foot.z)), site.kind + " at " + site.position);
            }
            // Slight burial only: a clump must not sink out of sight in a hollow.
            Assert.That(relief.Height(site.position.x, site.position.z) - site.position.y, Is.LessThan(.08f), site.kind + " at " + site.position);
        }
        Assert.That(steepest, Is.GreaterThan(.2f), "the fixture has real slopes");
    }

    static (Vector3[] points, int[] indices) Trunk(string name, out WoodlandSpruce tree)
    {
        tree = Resources.Load<GameObject>("SitkaDefects/" + name).GetComponent<WoodlandSpruce>();
        var mesh = tree.transform.Find("Trunk").GetComponent<MeshFilter>().sharedMesh;
        using var data = MeshUtility.AcquireReadOnlyMeshData(mesh);
        var points = new Unity.Collections.NativeArray<Vector3>(mesh.vertexCount, Unity.Collections.Allocator.Temp);
        var indices = new Unity.Collections.NativeArray<int>((int)mesh.GetIndexCount(0), Unity.Collections.Allocator.Temp);
        data[0].GetVertices(points);
        data[0].GetIndices(indices, 0);
        return (points.ToArray(), indices.ToArray());
    }

    static RackPaintMarks.Bark DefectBark(string name, out WoodlandSpruce tree)
    {
        var surface = Trunk(name, out tree);
        var trunk = tree.transform.Find("Trunk");
        var mesh = trunk.GetComponent<MeshFilter>().sharedMesh;
        var material = trunk.GetComponent<Renderer>().sharedMaterial;
        return new RackPaintMarks.Bark(surface, RackPaintMarks.Pieced(material.name, mesh));
    }

    // The same scale and stem fit as WoodlandSpruce.Fit.
    static (Matrix4x4 matrix, float fit) Fitted(WoodlandSpruce tree, float height, float dbh, float crown)
    {
        float tall = height / tree.sourceHeight, wide = crown / tree.sourceRadius;
        return (Matrix4x4.Scale(new Vector3(wide, tall, wide)), dbh * .01f / tree.stemDiameter.Evaluate(1.3f / tall) / wide);
    }

    [TestCase("SitkaLowFork", 22f, 34f, 2.6f)]
    [TestCase("SitkaLowFork", 6f, 9f, 1.2f)]
    [TestCase("SitkaCoarseWolf", 21f, 40f, 3.2f)]
    [TestCase("SitkaCoarseWolf", 6f, 10f, 1.4f)]
    public void DefectiveTreesStandInTheReliefOnEverySide(string name, float height, float dbh, float crown)
    {
        var (points, _) = Trunk(name, out var tree);
        var rim = points.Where(p => p.y < 0).ToArray();
        Assert.That(points.Min(p => p.y), Is.EqualTo(-.018f).Within(.0005f), "delivered burial");
        Assert.That(rim.Length, Is.GreaterThan(12));
        var (matrix, fit) = Fitted(tree, height, dbh, crown);
        var trunks = Stand(true).trunks.Select(t => new Trunk(t.position, dbh, crown, true, true)).ToList();
        var relief = Relief(trunks);
        foreach (var trunk in trunks)
        foreach (var p in rim)
        {
            Vector3 foot = trunk.position + matrix.MultiplyPoint3x4(RackPaintMarks.FitStem(p, fit));
            // The stem keeps the height Management sent. The floor rises to meet it.
            Assert.That(relief.Height(foot.x, foot.z) - foot.y, Is.GreaterThan(.014f), name + " at " + foot);
        }
    }

    [TestCase(22f, 34f, 2.6f)]
    [TestCase(17f, 25f, 2f)]
    [TestCase(9f, 14f, 1.6f)]
    [TestCase(4f, 7f, 1f)]
    [TestCase(1f, 2f, .4f)]
    public void ForkedStrokesStayWholeOnTheButtBelowTheCrotch(float height, float dbh, float crown)
    {
        var bark = DefectBark("SitkaLowFork", out var tree);
        Assert.That(bark.leg, Is.Not.Null);
        Assert.That(bark.indices.Min(i => bark.points[i].y), Is.LessThan(0), "the butt stands in the soil");
        Assert.That(bark.indices.Max(i => bark.points[i].y), Is.LessThan(2.3f), "the leaders are not the butt");
        var (matrix, fit) = Fitted(tree, height, dbh, crown);
        float crotch = RackPaintMarks.Crotch(bark, i => matrix.MultiplyPoint3x4(RackPaintMarks.FitStem(bark.points[i], fit)));
        Assert.That(crotch, Is.EqualTo(2.1f * height / tree.sourceHeight).Within(.16f * height / tree.sourceHeight + .006f));
        foreach (float wanted in new[] { 1.5f, 2f })
        {
            var stroke = RackPaintMarks.Patch(bark, matrix, fit, wanted, 4, true, out string unfit);
            if (height < 2) { Assert.That(stroke, Is.Null); Assert.That(unfit, Is.Not.Empty); continue; }
            Assert.That(stroke, Is.Not.Null, unfit);
            // Pigment covers the middle of its tile: v runs 0 to 1 over the stroke.
            var painted = stroke.vertices.Zip(stroke.uv, (p, uv) => (p.y, uv.y)).ToArray();
            float middle = painted.Where(p => p.Item2 > .2f && p.Item2 < .8f).DefaultIfEmpty((painted.Average(p => p.Item1), .5f)).Average(p => p.Item1);
            Assert.That(middle, Is.LessThan(crotch));
            Assert.That(middle, Is.GreaterThan(0));
            Object.DestroyImmediate(stroke);
        }
    }

    [Test]
    public void WolfPaintIgnoresTheStubs()
    {
        var bark = DefectBark("SitkaCoarseWolf", out _);
        Assert.That(bark.leg, Is.Null);
        Assert.That(bark.indices.Max(i => bark.points[i].y), Is.GreaterThan(20));
        // Every loose stub reaches well outside the bole at marking height.
        Assert.That(bark.indices.Where(i => bark.points[i].y > 1.2f && bark.points[i].y < 3)
            .Max(i => new Vector2(bark.points[i].x, bark.points[i].z).magnitude), Is.LessThan(.5f));
    }

    [Test]
    public void SceneryIsMatteInstancedAndHasNothingToAimAt()
    {
        var view = Resources.Load<GameObject>("Woodland/RackUndergrowth").GetComponent<RackUndergrowth>();
        Assert.That(view.GetComponentsInChildren<Collider>(true), Is.Empty);
        Assert.That(view.meshes, Has.Length.EqualTo(RackUndergrowthSites.Kinds));
        // Fit each kind uniformly, including the largest request from an open gap.
        for (int i = 0; i < RackUndergrowthSites.Plants; i++)
            Assert.That(view.meshes[i].bounds.max.y * RackUndergrowthSites.Limit((Kind)i, 1.26f), Is.LessThan(.8f));
        var trees = new[] { "SitkaLowFork", "SitkaCoarseWolf" }.SelectMany(n => Resources.Load<GameObject>("SitkaDefects/" + n)
            .GetComponentsInChildren<Renderer>()).SelectMany(r => r.sharedMaterials);
        foreach (var material in trees.Concat(new[] { view.fronds, view.hedgerow }).Distinct())
        {
            Assert.That(material.enableInstancing, Is.True, material.name);
            float roughness = 0;
            if (material == view.fronds || material == view.hedgerow)
            {
                var map = new Texture2D(2, 2, TextureFormat.RGBA32, false, true);
                map.LoadImage(System.IO.File.ReadAllBytes(AssetDatabase.GetAssetPath(material.GetTexture("_Roughness"))));
                var pixels = map.GetPixels32();
                int samples = 0;
                for (int i = 0; i < pixels.Length; i += 97, samples++) roughness += pixels[i].g / 255f;
                Object.DestroyImmediate(map);
                roughness /= samples;
                Assert.That(material.GetColor("_BaseColor"), Is.EqualTo(Color.white));
                Assert.That(material.GetFloat("_Cutoff"), Is.EqualTo(.5f));
                foreach (string channel in new[] { "_BaseMap", "_Roughness", "_BumpMap" })
                {
                    var path = AssetDatabase.GetAssetPath(material.GetTexture(channel));
                    var importer = (TextureImporter)AssetImporter.GetAtPath(path);
                    Assert.That(importer.sRGBTexture, Is.EqualTo(channel == "_BaseMap"));
                    if (channel == "_BaseMap")
                    {
                        Assert.That(importer.mipmapEnabled && importer.mipMapsPreserveCoverage, Is.True);
                        Assert.That(importer.alphaTestReferenceValue, Is.EqualTo(.5f));
                    }
                    if (channel == "_BumpMap")
                    {
                        Assert.That(importer.textureType, Is.EqualTo(TextureImporterType.NormalMap));
                        Assert.That(importer.flipGreenChannel, Is.False);
                    }
                }
            }
            Assert.That(1 - material.GetFloat("_Smoothness") * (1 - roughness), Is.InRange(.85f, .96f), material.name);
            if (material != view.fronds && material != view.hedgerow && material.name != "SitkaDefectFoliage") continue;
            Assert.That(material.IsKeywordEnabled("_ALPHATEST_ON"), Is.True);
            Assert.That(material.GetFloat("_Cull"), Is.Zero, "two-sided");
        }
        foreach (var material in new[] { view.pieces, view.moss })
        {
            Assert.That(material.enableInstancing, Is.True);
            Assert.That(material.GetFloat("_SmoothnessTextureChannel"), Is.Zero, "matte map in the metallic alpha");
        }
    }
}
