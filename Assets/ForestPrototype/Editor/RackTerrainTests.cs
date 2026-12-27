using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;
using UnityEngine.TestTools;
using Bridge = RackSessionTests.Bridge;
using Object = UnityEngine.Object;

// The hills of the rack walk: reading the Woodland Map's elevation grid, standing everything on it, and walking over it.
// The two grids in TestData came from the real 2D host. They hold heights and nothing else.
public sealed class RackTerrainTests
{
    const string RollingHills = "elevation-rolling-hills", SteepestValley = "elevation-steepest-valley";

    static JObject Captured(string name) => JObject.Parse(File.ReadAllText("Assets/ForestPrototype/Editor/TestData/" + name + ".json"));

    // The example of the contract itself.
    static JObject Example() => JObject.Parse(@"{""contract"":""ccf-elevation-grid"",""version"":1,""isFlat"":false,
        ""originXM"":0,""originZM"":0,""cellSizeM"":2.5,""cols"":3,""rows"":2,""heightsM"":[0,0.12,0.31,0.5,0.655,0.9]}");

    static JObject Grid(int cols, int rows, float cell, Func<float, float, float> height, float x0 = 0, float z0 = 0) => JObject.FromObject(new {
        contract = "ccf-elevation-grid", version = 1, isFlat = false, originXM = x0, originZM = z0, cellSizeM = cell, cols, rows,
        heightsM = Enumerable.Range(0, cols * rows).Select(i => height(x0 + i % cols * cell, z0 + i / cols * cell)) });

    // ---- Reading ----

    [Test]
    public void TheLockedBlockIsReadNodeByNodeFromTheSouthWest()
    {
        var block = Example();
        block["somethingNew"] = "a later map may add members";
        var hills = RackTerrain.Read(block);
        var heights = new[] { 0, .12f, .31f, .5f, .655f, .9f };
        for (int row = 0; row < 2; row++)
        for (int col = 0; col < 3; col++)
            Assert.That(hills.Height(col * 2.5f, row * 2.5f), Is.EqualTo(heights[row * 3 + col]).Within(1e-5f), $"node {col},{row}");
        Assert.That((hills.Lowest, hills.Highest), Is.EqualTo((0f, .9f)));
        Assert.That(hills.Height(1.25f, 1.25f), Is.EqualTo((0 + .12f + .5f + .655f) / 4).Within(1e-5f), "between four nodes");
    }

    [Test]
    public void FlatAbsentAndNullAllMeanFlatGround()
    {
        Assert.That(RackTerrain.Read(JObject.Parse(@"{""contract"":""ccf-elevation-grid"",""version"":1,""isFlat"":true}")), Is.Null);
        Assert.That(RackTerrain.Read(null), Is.Null);
        Assert.That(RackTerrain.Read(JValue.CreateNull()), Is.Null);
    }

    static IEnumerable<TestCaseData> Broken()
    {
        TestCaseData Case(string name, Action<JObject> change)
        {
            var block = Example();
            change(block);
            return new TestCaseData(block).SetName("Refused: " + name);
        }
        yield return Case("another contract", b => b["contract"] = "ccf-elevation-mesh");
        yield return Case("no contract", b => b.Remove("contract"));
        yield return Case("a later version", b => b["version"] = 2);
        yield return Case("an earlier version", b => b["version"] = 0);
        yield return Case("a version in words", b => b["version"] = "1");
        yield return Case("a broken version", b => b["version"] = 1.5);
        yield return Case("no version", b => b.Remove("version"));
        yield return Case("a flat block of a later version", b => (b["version"], b["isFlat"]) = (2, true));
        yield return Case("no word on flatness", b => b.Remove("isFlat"));
        yield return Case("flatness in words", b => b["isFlat"] = "false");
        yield return Case("too few heights", b => ((JArray)b["heightsM"]).RemoveAt(5));
        yield return Case("too many heights", b => ((JArray)b["heightsM"]).Add(1));
        yield return Case("no heights", b => b.Remove("heightsM"));
        yield return Case("heights that are no list", b => b["heightsM"] = 4);
        yield return Case("a height that is no number", b => b["heightsM"][2] = double.NaN);
        yield return Case("an endless height", b => b["heightsM"][2] = double.PositiveInfinity);
        yield return Case("a height too great to hold", b => b["heightsM"][2] = 1e300);
        yield return Case("a height in words", b => b["heightsM"][2] = "0.3");
        yield return Case("a missing height", b => b["heightsM"][2] = null);
        yield return Case("cells of no size", b => b["cellSizeM"] = 0);
        yield return Case("cells of negative size", b => b["cellSizeM"] = -2.5);
        yield return Case("no cell size", b => b.Remove("cellSizeM"));
        yield return Case("a single column", b => (b["cols"], b["rows"]) = (1, 6));
        yield return Case("a broken count", b => b["cols"] = 3.5);
        yield return Case("a negative count", b => (b["cols"], b["rows"]) = (-3, -2));
        yield return Case("a count beyond reason", b => b["cols"] = 4000000000L);
        yield return Case("no origin", b => b.Remove("originXM"));
    }

    [TestCaseSource(nameof(Broken))]
    public void AnythingUnknownOrBrokenIsRefused(JObject block) => Assert.Throws<FormatException>(() => RackTerrain.Read(block));

    [Test]
    public void ABlockThatIsNoObjectIsRefused()
    {
        foreach (JToken block in new JToken[] { new JArray(1, 2), new JValue(3), new JValue("flat") })
            Assert.Throws<FormatException>(() => RackTerrain.Read(block));
    }

    // ---- Heights and slopes ----

    [Test]
    public void HeightAndSlopeAreTheBilinearSurfaceBetweenTheNodes()
    {
        // This surface bends within a cell exactly as a bilinear one does, so between the nodes it must come back whole.
        static float Ground(float x, float z) => 3 + .3f * x - .2f * z + .04f * x * z;
        var hills = RackTerrain.Read(Grid(9, 7, 2, Ground, -3, 5));
        var random = new System.Random(4);
        for (int i = 0; i < 400; i++)
        {
            float x = -3 + 16 * (float)random.NextDouble(), z = 5 + 12 * (float)random.NextDouble();
            Assert.That(hills.Height(x, z), Is.EqualTo(Ground(x, z)).Within(1e-4f), $"at {x}, {z}");
            var up = new Vector3(-(.3f + .04f * z), 1, -(-.2f + .04f * x)).normalized;
            Assert.That((hills.Up(x, z) - up).magnitude, Is.LessThan(1e-4f), $"upright at {x}, {z}");
        }
    }

    [Test]
    public void BeyondTheGridTheGroundRunsLevelFromTheNearestEdge()
    {
        var hills = RackTerrain.Read(Captured(RollingHills));
        float east = hills.Line(true, hills.Lines(true) - 1), north = hills.Line(false, hills.Lines(false) - 1);
        foreach (float away in new[] { .01f, 3, 1500, 1e9f })
        {
            Assert.That(hills.Height(-away, 31), Is.EqualTo(hills.Height(0, 31)));
            Assert.That(hills.Height(east + away, 31), Is.EqualTo(hills.Height(east, 31)).Within(1e-4f));
            Assert.That(hills.Height(17, -away), Is.EqualTo(hills.Height(17, 0)));
            Assert.That(hills.Height(17, north + away), Is.EqualTo(hills.Height(17, north)).Within(1e-4f));
            Assert.That(hills.Height(-away, -away), Is.EqualTo(hills.Height(0, 0)));
            Assert.That(hills.Slope(-away, 31).x, Is.Zero);
            Assert.That(hills.Slope(17, north + away).y, Is.Zero);
            Assert.That(hills.Up(-away, -away), Is.EqualTo(Vector3.up));
        }
    }

    [TestCase(RollingHills)]
    [TestCase(SteepestValley)]
    public void EveryHeightAndSlopeIsARealNumberAndNoSteeperThanSaid(string name)
    {
        var hills = RackTerrain.Read(Captured(name));
        float steepest = 0;
        for (float x = -5; x < 70; x += .37f)
        for (float z = -5; z < 90; z += .41f)
        {
            float height = hills.Height(x, z);
            var up = hills.Up(x, z);
            Assert.That(float.IsFinite(height) && height >= hills.Lowest - 1e-4f && height <= hills.Highest + 1e-4f, $"at {x}, {z}: {height}");
            Assert.That(up.magnitude, Is.EqualTo(1).Within(1e-4f));
            steepest = Mathf.Max(steepest, Vector3.Angle(up, Vector3.up));
        }
        Assert.That(steepest, Is.LessThanOrEqualTo(hills.Steepest + .05f).And.GreaterThan(hills.Steepest - 6));
        TestContext.WriteLine($"{name}: steepest {hills.Steepest:F1} degrees, {hills.Lowest:F2} to {hills.Highest:F2} m");
    }

    // ---- The drawn floor ----

    static readonly Rect Area = new(0, 0, 40, 40);

    static RackRelief Relief(RackTerrain hills, List<(Vector3, float)> trunks = null, List<(Vector3, float)> feet = null)
    {
        var ground = new GameObject("test floor").transform;
        ground.position = new Vector3(Area.center.x, -.5f, Area.center.y);
        ground.localScale = new Vector3(Area.width, 1, Area.height);
        return new RackRelief(ground, trunks ?? new(), Resources.Load<GameObject>("Woodland/ForestFloor").GetComponent<WoodlandFloor>().relief, feet, hills);
    }

    // The small relief is the same on a hill as on flat ground, and the hill is the engine's.
    [Test]
    public void TheFloorIsTheEnginesHillPlusTheSameSmallBumps()
    {
        var trunks = new List<(Vector3, float)> { (new(12, 0, 9), 30), (new(21, 0, 30), 18) };
        var feet = new List<(Vector3, float)> { (new(6, 0, 20), .15f) };
        RackRelief flat = Relief(null, trunks, feet), hilly = Relief(RackTerrain.Read(Captured(SteepestValley)), trunks, feet);
        float worst = 0;
        for (int row = 0; row <= 120; row++)
        for (int col = 0; col <= 120; col++)
        {
            float x = col / 3f, z = row / 3f;
            Assert.That(flat.Vertex(col, row), Is.EqualTo(flat.Bump(col, row)), "flat ground takes the old path");
            Assert.That(hilly.Bump(col, row), Is.EqualTo(flat.Bump(col, row)));
            Assert.That(hilly.Vertex(col, row) - flat.Vertex(col, row), Is.EqualTo(hilly.Land(x, z)).Within(1e-3f));
            if (row == 120 || col == 120) continue;
            // Between its points the drawn ground runs straight and the engine's surface may bend.
            float at = x + .11f, along = z + .23f;
            worst = Mathf.Max(worst, Mathf.Abs(hilly.Height(at, along) - flat.Height(at, along) - hilly.Land(at, along)));
        }
        Assert.That(flat.Land(3, 4), Is.Zero);
        Assert.That(worst, Is.LessThan(.06f));
        TestContext.WriteLine($"drawn ground to engine surface, worst {worst * 1000:F1} mm");
    }

    [Test]
    public void ThePastureMeetsTheFootOfTheBankOnEverySideOfAHill()
    {
        var hills = RackTerrain.Read(Captured(SteepestValley));
        var relief = Relief(hills);
        var mesh = RackGround.Surround(Area, hills);
        var points = mesh.vertices;
        // Lay the pasture's triangles near the bank out by cell, to read its height anywhere.
        var near = mesh.triangles.Select((v, i) => (v, i)).GroupBy(t => t.i / 3).Select(g => g.Select(t => points[t.v]).ToArray())
            .Where(t => t.All(p => p.x > -4 && p.x < 44 && p.z > -4 && p.z < 44)).ToList();
        float Pasture(float x, float z)
        {
            foreach (var t in near)
            {
                Vector2 a = new(t[0].x, t[0].z), b = new(t[1].x, t[1].z), c = new(t[2].x, t[2].z), p = new(x, z);
                float area = Cross(b - a, c - a), u = Cross(p - a, c - a) / area, v = Cross(b - a, p - a) / area;
                if (u >= -1e-4f && v >= -1e-4f && u + v <= 1.0001f) return t[0].y + u * (t[1].y - t[0].y) + v * (t[2].y - t[0].y);
            }
            throw new AssertionException($"a hole in the pasture at {x}, {z}");
        }
        static float Cross(Vector2 a, Vector2 b) => a.x * b.y - a.y * b.x;
        float worst = 0;
        foreach (var side in RackHedge.Sides(Area))
            for (float at = .3f; at < side.length; at += .47f)
            {
                var p = side.Point(at, -RackHedge.Toe);
                worst = Mathf.Max(worst, Mathf.Abs(RackHedge.Ground(side, relief, at, -RackHedge.Toe) - Pasture(p.x, p.z)));
            }
        // The bank reaches 16 mm down, so anything less than that shows no gap.
        Assert.That(worst, Is.LessThan(RackHedge.Skirt - .002f), "a gap under the bank");
        Assert.That(mesh.tangents.All(t => float.IsFinite(t.x) && Mathf.Abs(((Vector3)t).magnitude - 1) < .001f));
        Object.DestroyImmediate(mesh);
    }

    // ---- The whole walk ----

    HashSet<GameObject> before;
    readonly List<string> errors = new();

    void Note(string text, string trace, LogType type)
    {
        if (type != LogType.Log && type != LogType.Warning && !text.Contains("Destroy may not be called from edit mode") &&
            !text.StartsWith("Instantiating material due to calling renderer.material")) errors.Add(text);
    }

    [SetUp] public void Open()
    {
        before = new HashSet<GameObject>(Object.FindObjectsByType<GameObject>());
        errors.Clear();
        Application.logMessageReceived += Note;
    }

    [TearDown] public void Close()
    {
        Application.logMessageReceived -= Note;
        foreach (var made in Object.FindObjectsByType<GameObject>())
            if (made && !before.Contains(made) && !made.transform.parent) Object.DestroyImmediate(made);
        Assert.That(errors, Is.Empty);
    }

    // Every species, dead and alive, tall and young, on the engine's hills. x is east over two racks 20 m wide.
    static Bridge Wood(JToken elevation, int rack = 0)
    {
        var bridge = new Bridge { Live = true };
        var species = new[] { "sitka-spruce", "sessile-oak", "beech", "scots-pine", "downy-birch", "common-alder" };
        var trees = new JArray();
        var random = new System.Random(5);
        int n = 0;
        for (float x = 1.5f; x < 39; x += 2.7f)
        for (float z = 1.5f; z < 39; z += 2.7f, n++)
        {
            if (x > 6 && x < 14 && z > 14 && z < 26) continue;
            bool dead = n % 11 == 5, small = n % 7 == 3;
            int own = x < 20 ? 0 : 1;
            trees.Add(JObject.FromObject(new {
                treeId = $"MA-A-{n:0000}", areaId = "MA-A", rackIndex = own, inBuffer = own != rack, speciesId = species[n % 6],
                xM = x + .6 * random.NextDouble(), yM = 0, zM = z + .6 * random.NextDouble(), heightM = small ? 5 : 15 + n % 5, dbhCm = small ? 6 : 16 + n % 25,
                crownRadiusM = dead ? 0 : 1.5, isLiving = !dead, cropTree = n == 40, habitatTree = n == 43, pendingFell = false, approvedFell = false }));
            if (n % 6 == 0 && !dead) trees.Last["sitkaVisualForm"] = "CropInterior";
        }
        // Rack 2 has marked trees of its own.
        if (rack == 1) foreach (var tree in trees.Where(t => !(bool)t["inBuffer"] && (bool)t["isLiving"] && (float)t["heightM"] > 10).Take(3)) tree["cropTree"] = true;
        bridge.Data["trees"] = trees;
        bridge.Data["stand"]["year"] = 6;
        if (elevation != null) bridge.Data["stand"]["elevationGrid"] = elevation;
        bridge.Data["rack"]["areaId"] = "MA-A";
        bridge.Data["rack"]["index"] = rack;
        if (rack == 1) bridge.Data["rack"]["bounds"] = JObject.FromObject(new { minXM = 20, minZM = 0, maxXM = 40, maxZM = 40 });
        bridge.Data["plantedSaplings"] = new JArray(Enumerable.Range(0, 4).Select(i => JObject.FromObject(new {
            id = "S" + i, species = i % 2 == 0 ? "SessileOak" : "SitkaSpruce", xM = 7.2 + 1.7 * i, zM = 24.6, heightM = .5 + .4 * i, hasShelter = i % 2 == 0, shelterActive = i == 0 })));
        bridge.Data["stumps"] = new JArray(Enumerable.Range(0, 12).Select(i => JObject.FromObject(new {
            treeId = $"MA-A-9{i:000}", speciesId = species[i % 6], xM = 7.5 + 2.7 * (i % 3), zM = 15.5 + 2.7 * (i / 3), dbhCm = 14 + 3 * i, fellYear = i % 2 == 0 ? 5 : 1, inBuffer = rack != 0 })));
        return bridge;
    }

    ForestPlayer walker;
    Transform eyes;

    void Walk(Bridge bridge, Func<RackSession, RackStand, Task> play, int rack = 0)
    {
        LogAssert.ignoreFailingMessages = true;     // Note decides which errors matter.
        if (!Camera.main) new GameObject("Eye", typeof(Camera)) { tag = "MainCamera" };
        walker = new GameObject("Walker", typeof(CharacterController), typeof(ForestPlayer)).GetComponent<ForestPlayer>();
        // As the scene has it.
        var body = walker.GetComponent<CharacterController>();
        (body.height, body.radius, body.center, body.skinWidth, body.stepOffset, body.slopeLimit, body.minMoveDistance) =
            (1.8f, .3f, Vector3.up * .9f, .03f, .25f, 45, 0);
        eyes = new GameObject("Eyes").transform;
        eyes.SetParent(walker.transform, false);
        eyes.localPosition = Vector3.up * 1.65f;
        var fields = new SerializedObject(walker);
        fields.FindProperty("view").objectReferenceValue = eyes;
        fields.ApplyModifiedPropertiesWithoutUndo();
        var art = new GameObject("Art", typeof(ForestTreeSpawner)).GetComponent<ForestTreeSpawner>();
        RackSession open = null;
        RackStand stand = null;
        RackSessionTests.Run(bridge, session => play(open, stand), plant: session =>
        {
            open = session;
            stand = new RackStand(session, art, Array.Empty<ResourceRequest>());
            return snapshot => stand.PlantRack(walker, snapshot);
        }, here: true, rack: rack);
    }

    static readonly Func<RackSession, RackStand, Task> Nothing = (_, _) => Task.CompletedTask;

    readonly Dictionary<Mesh, Vector3[]> meshes = new();

    Vector3[] PointsOf(Mesh mesh)
    {
        if (meshes.TryGetValue(mesh, out var known)) return known;
        using var data = MeshUtility.AcquireReadOnlyMeshData(mesh);
        var points = new Unity.Collections.NativeArray<Vector3>(mesh.vertexCount, Unity.Collections.Allocator.Temp);
        data[0].GetVertices(points);
        return meshes[mesh] = points.ToArray();
    }

    // The furthest any part of a model's underside stands above the drawn floor. Negative: all of it is covered.
    // `sole` picks the points of the underside by their height over the pivot, given the lowest of them.
    // The points are bent as the shader bends them: the girth first, then the slope of the roots.
    float Hover(Transform shown, RackRelief relief, Func<float, float> sole)
    {
        float worst = float.NegativeInfinity;
        foreach (var filter in shown.GetComponentsInChildren<MeshFilter>())
        {
            if (!filter.sharedMesh || filter.name.Contains("Crown")) continue;
            var style = new MaterialPropertyBlock();
            filter.GetComponent<Renderer>().GetPropertyBlock(style);
            float fit = style.GetVector("_TreeData").x;
            Vector2 slope = style.GetVector("_RootSlope");
            var from = filter.transform;
            Vector3 pivot = from.position;
            var points = PointsOf(filter.sharedMesh).Select(p => from.TransformPoint(fit > 0 ? RackPaintMarks.FitStem(p, fit) : p)).ToList();
            float limit = sole(points.Min(p => p.y) - pivot.y);
            foreach (var p in points.Where(p => p.y - pivot.y <= limit))
            {
                float bend = Vector2.Dot(slope, new Vector2(p.x - pivot.x, p.z - pivot.z)) * (1 - Mathf.SmoothStep(0, 1, (p.y - pivot.y) / .8f));
                worst = Mathf.Max(worst, p.y + bend - relief.Height(p.x, p.z));
            }
        }
        return worst;
    }

    // The mature spruce, oak and beech have deep roots: everything at or under their soil line must be covered. The other
    // models end in a short, open edge below the pivot, so it is that edge which has to stay in the ground.
    static float Edge(float lowest) => .8f * lowest;
    static Func<float, float> Sole(Transform tree)
    {
        bool deep = tree.GetComponentsInChildren<Renderer>().Any(r => r.sharedMaterials.Any(m => m && (m.name.StartsWith("SitkaB11Bark") || m.name.Contains("P5Bark"))));
        return deep ? _ => .001f : Edge;
    }

    static RackRelief Floor() => Object.FindAnyObjectByType<WoodlandFloor>().Rack;

    [TestCase(null)]
    [TestCase(RollingHills)]
    [TestCase(SteepestValley)]
    public void EveryTrunkStandsPlumbWithItsWholeBaseInTheGround(string name)
    {
        var grid = name == null ? null : Captured(name);
        var hills = RackTerrain.Read(grid);
        var bridge = Wood(grid);
        var said = new List<string>();
        Walk(bridge, (_, _) =>
        {
            var relief = Floor();
            var byPlace = bridge.Data["trees"].ToDictionary(t => (Mathf.RoundToInt((float)t["xM"] * 100), Mathf.RoundToInt((float)t["zM"] * 100)));
            float worst = float.NegativeInfinity, deepest = 0;
            int seen = 0;
            foreach (var root in Object.FindObjectsByType<Transform>().Where(t => t.name == "Rack stem"))
            {
                var tree = byPlace[(Mathf.RoundToInt(root.position.x * 100), Mathf.RoundToInt(root.position.z * 100))];
                string what = $"{tree["speciesId"]} {tree["heightM"]} m, {tree["dbhCm"]} cm, living {tree["isLiving"]} at {root.position}";
                Assert.That(root.rotation, Is.EqualTo(Quaternion.identity), what + " leans");
                float land = hills?.Height(root.position.x, root.position.z) ?? 0;
                Assert.That(root.position.y, Is.InRange(land - 1.2f, land + .3f), what);
                deepest = Mathf.Max(deepest, land - root.position.y);
                float hover = Hover(root, relief, Sole(root));
                if (hover > worst) { worst = hover; said.Add($"{hover * 1000:F0} mm {what}"); }
                seen++;
            }
            Assert.That(seen, Is.EqualTo(bridge.Data["trees"].Count()));
            Assert.That(worst, Is.LessThan(0), "a base hangs in the air: " + said.Last());
            TestContext.WriteLine($"{name ?? "flat"}: shallowest covered edge {-worst * 1000:F1} mm, deepest stem {deepest * 1000:F0} mm below the ground at its middle");
            return Task.CompletedTask;
        });
    }

    [TestCase(RollingHills)]
    [TestCase(SteepestValley)]
    public void StumpsSaplingsAndSheltersStandInTheSlope(string name)
    {
        Walk(Wood(Captured(name)), (_, _) =>
        {
            var relief = Floor();
            int stumps = 0, saplings = 0, shelters = 0;
            float worst = float.NegativeInfinity;
            foreach (var shown in Object.FindObjectsByType<Transform>())
            {
                bool stump = shown.name.StartsWith("Rack stump "), sapling = shown.name.StartsWith("Planted sapling "), shelter = shown.name.StartsWith("Tree shelter ");
                if (!stump && !sapling && !shelter) continue;
                var p = shown.position;
                if (stump)
                {
                    stumps++;
                    Assert.That(Vector3.Angle(shown.up, Vector3.up), Is.LessThan(52), "a stump lies down");
                    // It still shows: its cut is above the ground at its middle.
                    float top = shown.GetComponentsInChildren<Renderer>().Max(r => r.bounds.max.y);
                    Assert.That(top - relief.Height(p.x, p.z), Is.GreaterThan(.08f), shown.name + " has sunk from sight at " + p);
                }
                else Assert.That(shown.up.y, Is.EqualTo(1).Within(1e-4f), shown.name + " is not upright");
                if (sapling) saplings++;
                if (shelter) shelters++;
                float hover = Hover(shown, relief, Edge);
                worst = Mathf.Max(worst, hover);
            }
            Assert.That((stumps, saplings, shelters), Is.EqualTo((12, 4, 2)));
            Assert.That(worst, Is.LessThan(.0005f), "something hangs in the air");
            return Task.CompletedTask;
        });
    }

    // Rack 2 is a part of the same stand and stands in the same metres, so its hills must not start again at its own corner.
    [TestCase(0)]
    [TestCase(1)]
    public void EveryRackReadsTheSameGroundAtTheSamePlace(int rack)
    {
        var grid = Captured(RollingHills);
        var hills = RackTerrain.Read(grid);
        var bridge = Wood(grid, rack);
        var trees = bridge.Data["trees"].Where(t => !(bool)t["inBuffer"] && (bool)t["isLiving"]).ToList();
        var crop = trees.First(t => (bool)t["cropTree"]);
        var rivals = trees.Where(t => !(bool)t["cropTree"] && !(bool)t["habitatTree"])
            .OrderByDescending(t => Vector3.Angle(hills.Up((float)t["xM"], (float)t["zM"]), Vector3.up)).Take(5);
        bridge.Data["rivalsOf"] = new JObject { [(string)crop["treeId"]] = new JArray(rivals.Select((r, i) =>
            JObject.FromObject(new { treeId = (string)r["treeId"], rank = i + 1 }))) };
        Walk(bridge, (session, stand) =>
        {
            Assert.That(session.Rack, Is.EqualTo(rack));
            var relief = Floor();
            foreach (var root in Object.FindObjectsByType<Transform>().Where(t => t.name == "Rack stem"))
                Assert.That(root.position.y, Is.EqualTo(hills.Height(root.position.x, root.position.z)).Within(.45f), "rack " + rack + " at " + root.position);
            var p = walker.transform.position;
            Assert.That(p.x, rack == 0 ? Is.InRange(5f, 15f) : Is.InRange(25f, 35f), "the walk starts in its own rack");
            Assert.That(p.y - hills.Height(p.x, p.z), Is.InRange(0f, .15f), "with the feet on the ground");
            Assert.That(relief.Height(p.x, p.z), Is.EqualTo(hills.Height(p.x, p.z)).Within(.35f));
            // The five ranked rivals of one nearby Crop Tree follow the hill.
            Camera.main.transform.position = new Vector3((float)crop["xM"], 2, (float)crop["zM"] - 3);
            Camera.main.transform.rotation = Quaternion.identity;
            var display = new RackDisplay();
            stand.CycleLens(display);
            stand.InspectAimed((string)crop["treeId"]);
            stand.UpdateHud(new RackStandTests.Screen(), true, display);
            var lines = Object.FindObjectsByType<MeshFilter>().Select(f => f.sharedMesh).Single(m => m && m.name == "Tutorial base rings");
            Assert.That(lines.vertexCount, Is.GreaterThan(100));
            var (points, ups) = (lines.vertices, lines.normals);
            for (int i = 0; i < points.Length; i++)
                Assert.That(Vector3.Angle(ups[i], hills.Up(points[i].x, points[i].z)), Is.LessThan(12), "ring at " + points[i]);
            Assert.That(ups.Max(up => Vector3.Angle(up, Vector3.up)), Is.GreaterThan(5), "some of the ground here slopes");
            return Task.CompletedTask;
        }, rack);
    }

    [Test]
    public void AGridTheWalkCannotReadIsRefusedAndNeverShownFlat()
    {
        LogAssert.ignoreFailingMessages = true;
        var grid = Captured(RollingHills);
        grid["version"] = 2;
        RackSession session = null;
        if (!Camera.main) new GameObject("Eye", typeof(Camera)) { tag = "MainCamera" };
        walker = new GameObject("Walker", typeof(CharacterController), typeof(ForestPlayer)).GetComponent<ForestPlayer>();
        var art = new GameObject("Art", typeof(ForestTreeSpawner)).GetComponent<ForestTreeSpawner>();
        session = RackSessionTests.Run(Wood(grid), null, plant: open => snapshot => new RackStand(open, art, Array.Empty<ResourceRequest>()).PlantRack(walker, snapshot), here: true);
        Assert.That(session.Ready, Is.False);
        Assert.That(session.Problem, Does.Contain("incomplete woodland data").And.Contain("Woodland Map"));
        Assert.That(Object.FindObjectsByType<Transform>().Any(t => t.name == "Rack stem"), Is.False, "nothing was planted");
    }

    // ---- Rings ----

    [TestCase(RollingHills)]
    [TestCase(SteepestValley)]
    public void RingsFollowTheSlopeJustAboveTheGround(string name)
    {
        var hills = RackTerrain.Read(Captured(name));
        var relief = Relief(hills);
        var rings = new RingMesh();
        foreach (var kind in new[] { RingKind.Crop, RingKind.Habitat, RingKind.Competitor })
        foreach (var centre in new[] { new Vector3(12, 0, 12), new(21, 0, 9), new(30, 0, 26) })
        {
            rings.Clear();
            RackRings.Append(rings, centre, 1.8f, kind, Color.white, relief.Height, hills.Up);
            Assert.That(rings.Ups.Count, Is.EqualTo(rings.Points.Count));
            for (int i = 0; i < rings.Points.Count; i++)
            {
                var p = rings.Points[i];
                var up = rings.Ups[i];
                Assert.That(Vector3.Dot(up, hills.Up(p.x, p.z)), Is.GreaterThan(.85f), "the line lies with the hill");
                // Lifted straight out of the slope by 6 cm, over bumps of a few centimetres.
                var ground = p - up * RackRings.Lift;
                Assert.That(ground.y, Is.EqualTo(relief.Height(ground.x, ground.z)).Within(.002f), "on the drawn floor");
                Assert.That(new Vector2(ground.x - centre.x, ground.z - centre.z).magnitude, Is.EqualTo(kind == RingKind.Habitat ? 1.89f : 1.8f).Within(.1f), "the map's own size");
                // Neither edge of the line cuts into the hill, up, down or across it.
                var across = Vector3.Cross(up, rings.Along[i]).normalized * RackRings.Line / 2;
                foreach (var edge in new[] { p + across, p - across })
                    Assert.That(edge.y - relief.Height(edge.x, edge.z), Is.InRange(.005f, .2f), $"{kind} at {edge}");
            }
        }
    }

    // ---- Walking ----

    // The real walker on the real collider, frame by frame: up, down and across the slope, slow and fast.
    [TestCase(RollingHills, 4f)]
    [TestCase(RollingHills, 7f)]
    [TestCase(SteepestValley, 4f)]
    [TestCase(SteepestValley, 7f)]
    public void TheWalkerKeepsAnEvenHeightAndPaceUpDownAndAcross(string name, float speed)
    {
        const float frame = 1 / 60f;
        var grid = Captured(name);
        var hills = RackTerrain.Read(grid);
        var bridge = Wood(grid);
        // No trees in the way: this is about the ground alone.
        bridge.Data["trees"] = new JArray(bridge.Data["trees"].Where(t => (float)t["xM"] < 4 && (float)t["zM"] < 4));
        Walk(bridge, (_, _) =>
        {
            Physics.SyncTransforms();
            var body = walker.GetComponent<CharacterController>();
            foreach (var way in new[] { Vector3.forward, Vector3.back, Vector3.right, Vector3.left, new Vector3(.7f, 0, .7f), new Vector3(-.7f, 0, .7f) })
            {
                var start = new Vector3(20, 0, 20) - way * 13;
                body.enabled = false;
                walker.transform.position = new Vector3(start.x, hills.Height(start.x, start.z) + .5f, start.z);
                body.enabled = true;
                for (int i = 0; i < 30; i++) walker.Travel(Vector3.zero, false, frame);
                var last = walker.transform.position;
                float tripped = 0, walked = 0, turned = 0;
                // Enough for the way along the slope, which is longer than on the map.
                int steps = (int)(75 / (speed * frame));
                for (int i = 0; i < steps && Vector3.Dot(walker.transform.position - new Vector3(20, 0, 20), way) < 12; i++)
                {
                    walker.Travel(way.normalized * speed, false, frame);
                    var p = walker.transform.position;
                    float cos = hills.Up(p.x, p.z).y, over = p.y - hills.Height(p.x, p.z);
                    Assert.That(body.isGrounded, Is.True, $"off the ground at {p}, going {way}");
                    // The round foot rests higher over a steep place, never lower, and by no more than its own shape asks for.
                    Assert.That(over, Is.InRange(-.02f, .1f + .33f * (1 / Mathf.Cos(hills.Steepest * Mathf.Deg2Rad) - 1)), $"height over the ground at {p} (slope {Mathf.Acos(cos) * Mathf.Rad2Deg:F0})");
                    // The eyes make up for that: they keep the height they have on flat ground.
                    Assert.That(eyes.position.y - hills.Height(p.x, p.z), Is.EqualTo(1.65f + body.skinWidth).Within(.03f), $"eye height at {p}");
                    var step = p - last;
                    walked += step.magnitude;
                    tripped = Mathf.Max(tripped, step.magnitude / (speed * frame));
                    turned = Mathf.Max(turned, Vector3.Cross(new Vector3(step.x, 0, step.z), way.normalized).magnitude);
                    last = p;
                }
                Assert.That(Vector3.Dot(walker.transform.position - new Vector3(20, 0, 20), way), Is.GreaterThan(11.5f), $"stuck at {walker.transform.position}, going {way}");
                Assert.That(tripped, Is.LessThan(1.8f), "a jolt");
                Assert.That(turned, Is.LessThan(.03f), "pushed off its line");
                // At rest nobody slides down the hill.
                var rest = walker.transform.position;
                for (int i = 0; i < 120; i++) walker.Travel(Vector3.zero, false, frame);
                Assert.That((walker.transform.position - rest).magnitude, Is.LessThan(.03f), "slides while standing still");
            }
            return Task.CompletedTask;
        });
    }

    // The eyes of a player on level ground: the camera is 1.65 m up and the body rides on a 3 cm skin.
    const float EyeHeight = 1.68f;

    // The walk's own start, looked at from the moment the rack is planted. Nothing here waits for anything to settle.
    [TestCase(RollingHills, 10f)]
    [TestCase(SteepestValley, 5.5f)]
    [TestCase(SteepestValley, 7.5f)]
    [TestCase(SteepestValley, 12f)]
    public void TheWalkOpensWithTheEyesWhereTheyStay(string name, float x)
    {
        var grid = Captured(name);
        var hills = RackTerrain.Read(grid);
        var bridge = Wood(grid);
        bridge.Data["rack"]["bounds"] = JObject.FromObject(new { minXM = x - 5, minZM = 0, maxXM = x + 5, maxZM = 40 });
        Walk(bridge, (_, _) =>
        {
            float Eye() => eyes.position.y - hills.Height(eyes.position.x, eyes.position.z);
            var seen = new List<float> { Eye() };
            Vector3 first = eyes.position;
            for (int i = 0; i < 20; i++)
            {
                walker.Travel(Vector3.zero, false, 1 / 60f);
                seen.Add(Eye());
            }
            // The first look goes to the bark of a tree, 1.4 m up. Aimed from eyes that then sink, it would miss by 10 degrees.
            float miss = Object.FindObjectsByType<Transform>().Where(t => t.name == "Rack stem")
                .Min(t => Vector3.Angle(eyes.forward, t.position + Vector3.up * 1.4f - eyes.position));
            Assert.That(miss, Is.LessThan(.5f), "the first look goes to no tree");
            var p = walker.transform.position;
            TestContext.WriteLine($"slope {Mathf.Acos(hills.Up(p.x, p.z).y) * Mathf.Rad2Deg:F0}: {string.Join(" ", seen.Take(5).Select(e => e.ToString("F4")))}");
            Assert.That(seen, Is.All.EqualTo(EyeHeight).Within(.01f), "eye height, from the first frame");
            Assert.That((eyes.position - first).magnitude, Is.LessThan(.01f), "the first look was aimed from somewhere else");
            return Task.CompletedTask;
        });
    }

    // Jumps and falls through the real movement, from every grade to every other. The eyes should rise and fall with
    // the body in the air and with the ground on foot. A frame in which they move further than both do is a jolt. It
    // may be 4 cm at 60 frames a second: the jump itself moves them 11 cm in its first frame and 12 to 25 in its last.
    // (The walked ground is made of triangles, up to 7 cm off the engine's own on the steepest hill, so a landing can
    // never be foreseen exactly.) From the very first frame on the ground the eyes must be at their height.
    const float MostEyeJolt = .04f;

    [TestCase(RollingHills, 60)]
    [TestCase(SteepestValley, 60)]
    [TestCase(SteepestValley, 30)]
    public void AJumpLandsWithTheEyesInPlace(string name, int rate)
    {
        float frame = 1f / rate;
        var grid = Captured(name);
        var hills = RackTerrain.Read(grid);
        var bridge = Wood(grid);
        bridge.Data["trees"] = new JArray(bridge.Data["trees"].Where(t => (float)t["xM"] < 4 && (float)t["zM"] < 4));
        Walk(bridge, (_, _) =>
        {
            Physics.SyncTransforms();
            var body = walker.GetComponent<CharacterController>();
            float Grade() => Mathf.Acos(hills.Up(walker.transform.position.x, walker.transform.position.z).y) * Mathf.Rad2Deg;
            float Eye() => eyes.position.y - hills.Height(eyes.position.x, eyes.position.z);
            float worstJolt = 0, worstLanding = 0;
            string jolted = "", landing = "";
            int steepened = 0, eased = 0;
            foreach (float speed in new[] { 0f, 4f, 7f })
            foreach (bool twice in new[] { false, true })
            for (int start = 0; start < 30; start++)
            for (int turn = 0; turn < (speed == 0 ? 1 : 8); turn++)
            {
                var way = Quaternion.Euler(0, turn * 45, 0) * Vector3.forward * speed;
                float x = 8 + start % 6 * 4.7f, z = 8 + start / 6 * 5.9f;
                body.enabled = false;
                walker.transform.position = new Vector3(x, hills.Height(x, z) + .5f, z);
                body.enabled = true;
                for (int i = 0; i < rate / 2; i++) walker.Travel(Vector3.zero, false, frame);
                float from = Grade();
                float Land() => hills.Height(walker.transform.position.x, walker.transform.position.z);
                var before = (eye: eyes.position.y, body: walker.transform.position.y, land: Land());
                float falling = 0;
                int landed = 0;
                for (int i = 0; i < 4 * rate && landed < rate / 4; i++)
                {
                    // Keep running for a second, then let go of the keys, in the air or on the ground.
                    bool air = !body.isGrounded;
                    walker.Travel(i < rate ? way : Vector3.zero, i == 0 || twice && i == rate / 4, frame);
                    var now = (eye: eyes.position.y, body: walker.transform.position.y, land: Land());
                    float eye = now.eye - before.eye, fall = now.body - before.body, slope = now.land - before.land;
                    // A landing frame holds the end of the fall and the first step on the ground, so it may show any part of both.
                    float drop = air && body.isGrounded ? Mathf.Min(fall, falling) : fall;
                    falling = fall;
                    float jolt = Mathf.Max(eye - Mathf.Max(fall, slope), Mathf.Min(drop, slope) - eye);
                    before = now;
                    string where = $"{x:F1},{z:F1} going {way} frame {i} {(twice ? "twice" : "once")}, from {from:F0} to {Grade():F0} degrees";
                    if (body.isGrounded)
                    {
                        if (landed++ == 0 && air) { if (Grade() > from + 15) steepened++; if (Grade() < from - 15) eased++; }
                        if (Mathf.Abs(Eye() - EyeHeight) > worstLanding) (worstLanding, landing) = (Mathf.Abs(Eye() - EyeHeight), where);
                    }
                    if (jolt > worstJolt) (worstJolt, jolted) = (jolt, where);
                }
                Assert.That(landed, Is.GreaterThan(0), "never came down");
            }
            TestContext.WriteLine($"{name} at {rate}: worst jolt {1000 * worstJolt:F1} mm ({jolted}); most off on the ground {1000 * worstLanding:F1} mm ({landing}); {steepened} landings on steeper ground, {eased} on easier");
            Assert.That(worstLanding, Is.LessThan(.03f), $"eye height on the ground: {landing}");
            Assert.That(worstJolt, Is.LessThan(MostEyeJolt * 60 / rate), $"the view jolts: {jolted}");
            if (name == SteepestValley) Assert.That(Mathf.Min(steepened, eased), Is.GreaterThan(20), "both ways were tried");
            return Task.CompletedTask;
        });
    }

    [Test]
    public void FlatGroundKeepsTheOldWalker()
    {
        Walk(Wood(null), (_, _) =>
        {
            Assert.That(walker.Hilly, Is.False);
            Assert.That(walker.GetComponent<CharacterController>().slopeLimit, Is.EqualTo(45));
            Assert.That(walker.transform.position.y, Is.EqualTo(.05f).Within(1e-5f));
            Assert.That(Object.FindObjectsByType<MeshCollider>().Any(c => c.name == "Management rack boundary"), Is.False, "the level box is still the ground");
            return Task.CompletedTask;
        });
    }

    // ---- The gate ----

    [TestCase(0f)]
    [TestCase(.4f)]
    [TestCase(-1.1f)]
    public void TheGateOnASlopeKeepsItsPostsPlumbAndItsBarsWithTheGround(float climb)
    {
        var bars = RackHarvestDressing.Sheared("gate", new Vector3(5, 2, 7), climb);
        foreach (var p in new[] { Vector3.zero, new Vector3(1.7f, 0, .1f), new Vector3(-1.7f, 1.2f, 0), new Vector3(.4f, 1, -.1f) })
        {
            var at = bars.TransformPoint(p);
            Assert.That((at - new Vector3(5 + p.x, 2 + p.y + climb * p.x, 7 + p.z)).magnitude, Is.LessThan(1e-4f), $"{p} went to {at}");
        }
    }
}
