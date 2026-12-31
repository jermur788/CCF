using System;
using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;
using Object = UnityEngine.Object;
using Cut = RackUndergrowthSites.Cut;
using Kind = RackUndergrowthSites.Kind;
using Site = RackUndergrowthSites.Site;
using Trunk = RackUndergrowthSites.Trunk;

// The aged wood, hedge bank, young trees and held tools of the rack walk, checked
// on the delivered meshes and the shipped floor relief.
public sealed class RackModelTests
{
    static readonly Rect Area = new(0, 0, 48, 44);
    const float RackX = 19.5f;
    GameObject ground;

    [SetUp] public void Open() => ground = new GameObject("test floor");
    [TearDown] public void Close() => Object.DestroyImmediate(ground);

    static List<Trunk> Stand(float dbh = 32, float crown = 2.65f)
    {
        var random = new System.Random(20);
        var trunks = new List<Trunk>();
        for (float x = 1.9f; x < 46.5f; x += 3)
        for (float z = 1.9f; z < 42.5f; z += 2.75f)
            if (Mathf.Abs(x - RackX) >= 1.6f)
                trunks.Add(new Trunk(new Vector3(x + .5f * ((float)random.NextDouble() - .5f), 0, z + .5f * ((float)random.NextDouble() - .5f)), dbh, crown, true, true));
        return trunks;
    }

    static (List<Trunk> trunks, List<Cut> cuts) Thinned(float years)
    {
        var all = Stand();
        bool Gap(Trunk t) => t.position.x > 9 && t.position.x < 18 && t.position.z > 13 && t.position.z < 33;
        return (all.Where(t => !Gap(t)).ToList(), all.Where(Gap).Select(t => new Cut(t.position, t.dbh, years)).ToList());
    }

    RackRelief Relief(List<Trunk> trunks, List<(Vector3 position, float radius)> feet = null)
    {
        ground.transform.position = new Vector3(Area.center.x, -.5f, Area.center.y);
        ground.transform.localScale = new Vector3(Area.width, 1, Area.height);
        var floor = Resources.Load<GameObject>("Woodland/ForestFloor").GetComponent<WoodlandFloor>();
        return new RackRelief(ground.transform, trunks.Select(t => (t.position, t.dbh)).ToList(), floor.relief, feet);
    }

    static (Vector3[] points, int[] indices) Read(Mesh mesh, int part = -1)
    {
        using var data = MeshUtility.AcquireReadOnlyMeshData(mesh);
        var points = new Unity.Collections.NativeArray<Vector3>(mesh.vertexCount, Unity.Collections.Allocator.Temp);
        data[0].GetVertices(points);
        var faces = new List<int>();
        for (int i = 0; i < mesh.subMeshCount; i++)
        {
            if (part >= 0 && i != part) continue;
            var indices = new Unity.Collections.NativeArray<int>((int)mesh.GetIndexCount(i), Unity.Collections.Allocator.Temp);
            data[0].GetIndices(indices, i);
            faces.AddRange(indices);
        }
        return (points.ToArray(), faces.ToArray());
    }

    static Mesh MeshOf(string resource, string part) =>
        Resources.Load<GameObject>(resource).transform.Find(part).GetComponent<MeshFilter>().sharedMesh;

    // ---- Hedge bank ----

    static Mesh[] Modules() => new[] { MeshOf("AgedWood/HedgeBank", "A"), MeshOf("AgedWood/HedgeBank", "B") };

    // The earth and stone part of one whole side of the ring.
    static List<Vector3> Bank(RackHedge.Side side, RackRelief relief)
    {
        var points = new List<Vector3>();
        foreach (var (mesh, _) in RackHedge.Build(side, relief, Modules()))
        {
            var all = mesh.vertices;
            points.AddRange(mesh.GetTriangles(0).Distinct().Select(i => all[i]));
            Object.DestroyImmediate(mesh);
        }
        return points;
    }

    [Test]
    public void TheHedgeBankClosesWithoutAGapAtAnyJoinOrCorner()
    {
        var relief = Relief(Stand());
        var sides = RackHedge.Sides(Area);
        var banks = sides.Select(side => Bank(side, relief)).ToArray();
        for (int s = 0; s < 4; s++)
        {
            var side = sides[s];
            var next = sides[(s + 1) % 4];
            Assert.That((side.Point(side.length, 0) - next.corner).magnitude, Is.LessThan(.001f), "the ring closes");
            // Both mitred ends lie on the diagonal of the corner. Every point on one meets the other.
            var diagonal = (next.inward - side.inward).normalized;
            bool OnMitre(Vector3 p) => Mathf.Abs(Vector3.Dot(p - next.corner, diagonal)) < .002f && new Vector2(p.x - next.corner.x, p.z - next.corner.z).magnitude < 1.8f;
            Matched(banks[s].Where(OnMitre).ToList(), banks[(s + 1) % 4].Where(OnMitre).ToList(), "corner " + s);

            int count = Mathf.RoundToInt(side.length / RackHedge.ModuleM);
            Assert.That(count, Is.EqualTo(s % 2 == 0 ? 12 : 11));
            for (int j = 1; j < count; j++)
            {
                float at = j * side.length / count;
                // Points of the shared end profile, and how many modules bring each.
                var join = banks[s].Where(p =>
                {
                    float inset = Vector3.Dot(p - side.corner, side.inward);
                    return (side.Point(at, inset) - new Vector3(p.x, 0, p.z)).magnitude < .002f;
                }).ToList();
                var places = join.GroupBy(p => (Mathf.RoundToInt(p.y * 200), Mathf.RoundToInt(Vector3.Dot(p - side.corner, side.inward) * 200))).ToList();
                Assert.That(places.Count, Is.GreaterThan(10), "a whole profile at join " + j);
                Matched(join, join, "join " + j, 2);
            }
        }
    }

    static void Matched(List<Vector3> one, List<Vector3> other, string place, int copies = 1)
    {
        Assert.That(one.Count, Is.GreaterThan(10), place);
        foreach (var p in one)
            Assert.That(other.Count(q => (p - q).magnitude < .006f), Is.GreaterThanOrEqualTo(copies), $"{place} is open at {p}");
    }

    [Test]
    public void TheHedgeBankIsBuriedAlongBothFeetOnEverySlope()
    {
        var relief = Relief(Stand());
        float low = float.PositiveInfinity, high = float.NegativeInfinity, slope = 0;
        foreach (var side in RackHedge.Sides(Area))
        {
            var feet = Bank(side, relief).Select(p => (p, inset: Vector3.Dot(p - side.corner, side.inward),
                along: Vector3.Dot(p - side.corner, side.along))).ToList();
            foreach (int edge in new[] { -1, 1 })
            {
                var foot = feet.Where(f => Mathf.Abs(f.inset - edge * RackHedge.Toe) < .002f && f.p.y < Floor(f.p, edge) + .002f)
                    .OrderBy(f => f.along).ToList();
                Assert.That(foot.Count, Is.GreaterThan(side.length * 5), "a continuous foot");
                for (int i = 0; i < foot.Count; i++)
                {
                    float buried = Floor(foot[i].p, edge) - foot[i].p.y;
                    Assert.That(buried, Is.InRange(.014f, .018f), "at " + foot[i].p);
                    if (i == 0) continue;
                    Assert.That(foot[i].along - foot[i - 1].along, Is.LessThan(.25f), "no break in the foot");
                    // Between two bank points the floor may crease. It must still cover the line.
                    for (int k = 1; k < 8; k++)
                    {
                        var p = Vector3.Lerp(foot[i - 1].p, foot[i].p, k / 8f);
                        Assert.That(Floor(p, edge) - p.y, Is.GreaterThan(.002f), "open under the foot at " + p);
                    }
                }
                if (edge < 0) continue;
                low = Mathf.Min(low, foot.Min(f => f.p.y));
                high = Mathf.Max(high, foot.Max(f => f.p.y));
                slope = Mathf.Max(slope, foot.Max(f => relief.SteepestSlope(f.p.x, f.p.z, .1f)));
            }
        }
        Assert.That(high - low, Is.GreaterThan(.12f), "the floor really rises and falls along the bank");
        Assert.That(slope, Is.GreaterThan(.2f));

        float Floor(Vector3 p, int edge) => edge > 0 ? relief.Height(p.x, p.z) : RackHedge.PastureHeight;
    }

    // ---- Stumps, snags and logs ----

    // Oak and beech have two models of each age. Every other species has one, apart from an old Sitka cut.
    [TestCase("Sitka", false, "RackStumps/Stump_Sitka_Clean")]
    [TestCase("Oak", false, "MixedWoodland/StumpOakFresh", "RackStumps/Stump_Oak_Clean")]
    [TestCase("Oak", true, "MixedWoodland/StumpOakWeathered", "RackStumps/Stump_Oak_Mossy")]
    [TestCase("Beech", false, "MixedWoodland/StumpBeechFresh", "RackStumps/Stump_Beech_Clean")]
    [TestCase("Beech", true, "MixedWoodland/StumpBeechWeathered", "RackStumps/Stump_Beech_Mossy")]
    [TestCase("Pine", false, "MixedWoodland/StumpPineFresh")]
    [TestCase("Pine", true, "MixedWoodland/StumpPineWeathered")]
    [TestCase("Birch", false, "MixedWoodland/StumpBirchFresh")]
    [TestCase("Birch", true, "MixedWoodland/StumpBirchWeathered")]
    [TestCase("Alder", false, "MixedWoodland/StumpAlderFresh")]
    [TestCase("Alder", true, "MixedWoodland/StumpAlderWeathered")]
    public void FreshCutsAndEveryOtherSpeciesKeepTheirOwnStump(string species, bool old, params string[] expected)
    {
        var models = Enumerable.Range(0, 40).Select(i => RackStumps.Model("MA-A-" + i, species, old)).ToList();
        Assert.That(models.Distinct().OrderBy(m => m), Is.EqualTo(expected));
        Assert.That(models, Is.EqualTo(Enumerable.Range(0, 40).Select(i => RackStumps.Model("MA-A-" + i, species, old))), "the same every time");
        foreach (string model in expected) Assert.That(Resources.Load<GameObject>(model), Is.Not.Null, model);
    }

    static IEnumerable<string> ShallowStumps() => RackStumps.Shallow.Keys;

    // The stumps that reach only 16 mm down, on slopes, at a small and a large girth.
    [TestCaseSource(nameof(ShallowStumps))]
    public void AMixedWoodlandStumpHasItsReportedGirthAndNoOpenEdge(string model)
    {
        var (dbh, reach) = RackStumps.Shallow[model];
        var points = Read(MeshOf(model, "Wood")).points;
        var foot = points.Where(p => p.y < -.012f).ToArray();
        Assert.That(foot.Length, Is.GreaterThan(10));
        Assert.That(points.Where(p => p.y < .01f).Max(p => new Vector2(p.x, p.z).magnitude), Is.LessThanOrEqualTo(reach + .001f));
        var (trunks, cuts) = Thinned(1);
        var relief = Relief(trunks);
        foreach (float girth in new[] { 9f, 45 })
        foreach (var cut in cuts)
        {
            float width = girth / dbh, height = .8f;
            var (seat, lean) = RackStumps.SeatAged(relief, cut.position.x, cut.position.z, width, height, reach);
            var place = Matrix4x4.TRS(new Vector3(cut.position.x, seat, cut.position.z), lean * Quaternion.Euler(0, 70, 0), new Vector3(width, height, width));
            foreach (var p in foot.Select(place.MultiplyPoint3x4))
                Assert.That(relief.Height(p.x, p.z), Is.GreaterThan(p.y), "at " + p);
            Assert.That(relief.Height(cut.position.x, cut.position.z) - seat, Is.LessThan(.13f), "not sunk from sight");
        }
    }

    [Test]
    public void OldSitkaCutsTakeEitherMossyStumpSeatedOnTheSlope()
    {
        var models = Enumerable.Range(0, 40).Select(i => RackStumps.Model("MA-A-" + i, "Sitka", true)).ToList();
        Assert.That(models.Distinct().OrderBy(m => m), Is.EqualTo(new[] { "AgedWood/StumpA", "AgedWood/StumpB" }));
        Assert.That(models, Is.EqualTo(Enumerable.Range(0, 40).Select(i => RackStumps.Model("MA-A-" + i, "Sitka", true))));

        var (trunks, cuts) = Thinned(5);
        var relief = Relief(trunks);
        foreach (string model in models.Distinct())
        {
            var foot = Read(MeshOf(model, "Wood")).points.Where(p => p.y < -.012f).ToArray();
            Assert.That(foot.Length, Is.GreaterThan(10));
            foreach (var cut in cuts)
            foreach (float yaw in new[] { 0f, 70, 200 })
            {
                float width = cut.dbh / 38, height = .9f;
                var (seat, lean) = RackStumps.SeatAged(relief, cut.position.x, cut.position.z, width, height);
                var place = Matrix4x4.TRS(new Vector3(cut.position.x, seat, cut.position.z), lean * Quaternion.Euler(0, yaw, 0), new Vector3(width, height, width));
                foreach (var p in foot.Select(place.MultiplyPoint3x4))
                    Assert.That(relief.Height(p.x, p.z), Is.GreaterThan(p.y), model + " at " + p);
                Assert.That(relief.Height(cut.position.x, cut.position.z) - seat, Is.LessThan(.13f), "not sunk from sight");
            }
        }
    }

    [TestCase(24f, 36f, "SnagTall")]
    [TestCase(14f, 20f, "SnagTall")]
    [TestCase(7f, 30f, "SnagShort")]
    [TestCase(2.5f, 5f, "SnagShort")]
    public void ASnagKeepsItsReportedHeightAndGirthAndStandsInTheFloor(float heightM, float dbhCm, string expected)
    {
        var (model, scale) = RackStand.Snag(heightM, dbhCm);
        Assert.That(model, Is.EqualTo(expected));
        var (points, indices) = Read(MeshOf("AgedWood/" + model, "Wood"));
        var fitted = points.Select(p => Vector3.Scale(p, scale)).ToArray();
        Assert.That(fitted.Max(p => p.y), Is.EqualTo(heightM).Within(.02f * heightM));
        Assert.That(Girth(fitted, indices, 1.3f), Is.EqualTo(dbhCm * .01f).Within(.0012f * dbhCm + .004f));

        StandsInTheFloor(fitted, indices, dbhCm, RackRelief.BurialM * scale.y, model);
    }

    [TestCase(24f, 60f, "BroadleafSnagTall")]
    [TestCase(11f, 18f, "BroadleafSnagTall")]
    [TestCase(8f, 45f, "BroadleafSnagHollow")]
    [TestCase(3f, 8f, "BroadleafSnagHollow")]
    public void ADeadBroadleafKeepsItsReportedHeightAndGirthAndStandsInTheFloor(float heightM, float dbhCm, string expected)
    {
        var (model, scale) = RackStand.BroadleafSnag(heightM, dbhCm);
        Assert.That(model, Is.EqualTo(expected));
        var (points, indices) = Read(MeshOf("MixedWoodland/" + model, "Wood"));
        var fitted = points.Select(p => Vector3.Scale(p, scale)).ToArray();
        Assert.That(fitted.Max(p => p.y), Is.EqualTo(heightM).Within(.02f * heightM));
        Assert.That(Girth(fitted, indices, 1.3f), Is.EqualTo(dbhCm * .01f).Within(.0015f * dbhCm + .004f));

        StandsInTheFloor(fitted, indices, dbhCm, RackRelief.BurialM * scale.y, model);
    }

    // Small models among mature trees on the shipped relief: spread over the whole
    // stand, some of them close enough to a neighbour to share its floor triangles.
    static List<Vector3> Scattered(List<Trunk> mature)
    {
        var random = new System.Random(7);
        var places = new List<Vector3>();
        while (places.Count < 120)
        {
            var p = new Vector3(Mathf.Lerp(2.5f, 45.5f, (float)random.NextDouble()), 0, Mathf.Lerp(2.5f, 41.5f, (float)random.NextDouble()));
            if (mature.Any(t => (t.position - p).magnitude < .7f)) continue;
            places.Add(p);
            if (places.Count % 5 == 0) places.Add(p + Quaternion.Euler(0, places.Count * 50, 0) * new Vector3(.55f, 0, 0));
        }
        return places;
    }

    // The edge where the bark enters the floor is the model's own flat bottom rim.
    // Every part of it, fitted and turned as in the walk, is covered by 14 to 18 mm
    // of the very triangles that are drawn, on level ground and on slopes.
    void StandsInTheFloor(Vector3[] fitted, int[] faces, float dbh, float burial, string model)
    {
        float bottom = fitted.Min(p => p.y), radius = RackRelief.FootRadius(dbh, model.Contains("Snag"), RackBroadleafForms.IsHabitat(model));
        bool Low(int index) => fitted[index].y < bottom + .0005f;
        var rim = new List<(Vector3 a, Vector3 b)>();
        for (int i = 0; i < faces.Length; i += 3)
        for (int j = 0; j < 3; j++)
            if (Low(faces[i + j]) && Low(faces[i + (j + 1) % 3])) rim.Add((fitted[faces[i + j]], fitted[faces[i + (j + 1) % 3]]));
        Assert.That(rim.Count, Is.GreaterThan(10), model + " has a rim to stand on");
        Assert.That(rim.Max(e => new Vector2(e.a.x, e.a.z).magnitude), Is.LessThan(radius), "all of the foot is on level ground");
        for (int turn = 0; turn < 360; turn += 30)
            Assert.That(rim.Any(e => Vector3.Angle(new Vector3(e.a.x, 0, e.a.z), Quaternion.Euler(0, turn, 0) * Vector3.forward) < 30), "the rim goes all the way round");

        // The large Habitat models have a very fine rim. A few hundred pieces spread round it are enough.
        if (rim.Count > 400) rim = rim.Where((e, i) => i % (rim.Count / 200) == 0).ToList();

        var mature = Stand();
        var places = Scattered(mature);
        var trunks = mature.Concat(places.Select(p => new Trunk(p, dbh, 1, true, true))).ToList();
        var sloping = Relief(trunks);
        var relief = Relief(trunks, places.Select(p => (p, radius)).ToList());
        float least = float.PositiveInfinity, most = float.NegativeInfinity, unlevelled = 0, slope = 0;
        for (int n = 0; n < places.Count; n++)
        {
            var place = places[n];
            var turn = Quaternion.Euler(0, n * 137.5f, 0);
            float lift = relief.Lift(place, burial), before = sloping.Lift(place, burial);
            slope = Mathf.Max(slope, relief.SteepestSlope(place.x, place.z, Mathf.Max(.8f, 2 * radius)));
            foreach (var (a, b) in rim)
            for (int k = 0; k < 8; k++)
            {
                var p = place + turn * Vector3.Lerp(a, b, k / 8f);
                float depth = relief.Height(p.x, p.z) - lift - p.y;
                least = Mathf.Min(least, depth);
                most = Mathf.Max(most, depth);
                unlevelled = Mathf.Max(unlevelled, sloping.Height(p.x, p.z) - before - p.y);
                // Nothing floats: no daylight under the rim, nor anywhere inside it.
                for (int inside = 1; inside < 4; inside++)
                {
                    var q = Vector3.Lerp(place + Vector3.up * p.y, p, inside / 4f);
                    Assert.That(relief.Height(q.x, q.z) - lift - q.y, Is.GreaterThan(.002f), $"{model} is open underneath at {q}");
                }
            }
        }
        TestContext.WriteLine(FormattableString.Invariant($"BURIAL {model} dbh {dbh}: {least * 1000:F2} to {most * 1000:F2} mm over {places.Count} trees; {unlevelled * 1000:F1} mm without level ground"));
        Assert.That(least, Is.GreaterThanOrEqualTo(.014f), model + " is too shallow");
        Assert.That(most, Is.LessThanOrEqualTo(.018f), model + " is too deep");
        Assert.That(slope, Is.GreaterThan(.2f), "the floor round the trees really slopes");
        Assert.That(unlevelled, Is.GreaterThan(.018f), "and would bury the foot unevenly");
        // Levelling must not bare the deep roots of the mature trees beside them.
        foreach (var tree in mature)
            Assert.That(relief.Height(tree.position.x, tree.position.z), Is.GreaterThanOrEqualTo(sloping.Height(tree.position.x, tree.position.z) - .0001f));
    }

    [Test]
    public void PlantedSaplingsAndTheirSheltersStandInTheFloor()
    {
        var mature = Stand();
        var places = Scattered(mature);
        var list = new Newtonsoft.Json.Linq.JArray(places.Select(p => new Newtonsoft.Json.Linq.JObject { ["xM"] = p.x, ["zM"] = p.z }));
        var feet = RackSaplings.Feet(list);
        Assert.That(feet.Count, Is.EqualTo(places.Count));
        Assert.That(RackSaplings.Feet(null), Is.Empty);
        var relief = Relief(mature, feet);
        // On level ground a sapling sinks by SinkM and the weathered shelter by its own depth.
        foreach (var (p, radius) in feet) Assert.That(relief.SteepestSlope(p.x, p.z, radius), Is.LessThan(.0001f), "sloping at " + p);
        Assert.That(RackSaplings.SinkM, Is.InRange(.014f, .018f));
        foreach (string part in new[] { "Shelter", "Stake" })
        {
            var points = Read(MeshOf("YoungTrees/ShelterWeathered", part)).points;
            Assert.That(-points.Min(p => p.y), Is.InRange(.014f, .018f), part);
            Assert.That(points.Where(p => p.y < 0).Max(p => new Vector2(p.x, p.z).magnitude), Is.LessThan(feet[0].radius), part);
        }
    }

    [Test]
    public void EveryImportedModelAndTextureIsUsed()
    {
        foreach (string folder in new[] { "AgedWoodAndHedge", "YoungTrees", "HeroTools", "MixedWoodland" })
        {
            string root = "Assets/ForestPrototype/Art/" + folder;
            string[] Files(string filter) => AssetDatabase.FindAssets(filter, new[] { root }).Select(AssetDatabase.GUIDToAssetPath).Distinct().ToArray();
            var used = new HashSet<string>(AssetDatabase.GetDependencies(Files("t:Object").Where(f => f.Contains("/Resources/")).ToArray(), true));
            var imported = Files("t:Texture").Concat(Files("t:Model")).Distinct().ToList();
            Assert.That(imported.Count, Is.GreaterThan(10), folder);
            // The previous two flower meshes stay available for reverting the art swap.
            var retired = folder == "MixedWoodland" ? new[] {
                root + "/Models/woodland_bluebell_clump_bloom.fbx",
                root + "/Models/woodland_sorrel_bluebell_clump_green.fbx"
            } : Array.Empty<string>();
            Assert.That(imported.Where(f => !used.Contains(f)), Is.EquivalentTo(retired), folder);
        }
    }

    // The bole's mean width where a horizontal plane cuts the largest connected piece.
    static float Girth(Vector3[] points, int[] indices, float y)
    {
        var bole = RackPaintMarks.Pieces(points, indices).main;
        Vector2 min = Vector2.positiveInfinity, max = Vector2.negativeInfinity;
        for (int i = 0; i < bole.Length; i += 3)
        for (int j = 0; j < 3; j++)
        {
            Vector3 a = points[bole[i + j]], b = points[bole[i + (j + 1) % 3]];
            if ((a.y < y) == (b.y < y)) continue;
            var hit = Vector3.Lerp(a, b, (y - a.y) / (b.y - a.y));
            min = Vector2.Min(min, new Vector2(hit.x, hit.z));
            max = Vector2.Max(max, new Vector2(hit.x, hit.z));
        }
        return (max.x - min.x + max.y - min.y) / 2;
    }

    [TestCase(0f, true)]
    [TestCase(1f, true)]
    [TestCase(2f, true)]
    [TestCase(3f, false)]
    [TestCase(6f, false)]
    public void FallenLogsLieOnTheFloorAndNeverOnARack(float years, bool anyFresh)
    {
        var (trunks, cuts) = Thinned(years);
        var relief = Relief(trunks);
        var start = new Vector2(RackX, 22);
        var logs = RackFallenLogs.Choose("MA-A", Area, relief, trunks, cuts, false, start);
        Assert.That(logs.Count, Is.InRange(3, 12));
        Assert.That(logs.Any(l => l.fresh), Is.EqualTo(anyFresh));
        foreach (var log in logs)
        {
            var points = Read(MeshOf(log.fresh ? "AgedWood/LogFresh" : "AgedWood/LogMossy", "Wood")).points;
            var place = Matrix4x4.TRS(log.position, log.rotation, Vector3.one * log.scale);
            foreach (var p in points.Select(place.MultiplyPoint3x4))
            {
                Assert.That(relief.Distance(p.x, p.z), Is.GreaterThan(.05f), "on the worn rack at " + p);
                Assert.That(trunks.Min(t => RackUndergrowthSites.Flat(t.position, p.x, p.z)), Is.GreaterThan(.3f), "through a trunk at " + p);
            }
            for (int i = -10; i <= 10; i++)
            {
                var under = log.Under(i / 10f);
                Assert.That(relief.Height(under.x, under.z) - under.y, Is.InRange(0, .2f), "floating or sunk at " + under);
            }
        }
        var again = RackFallenLogs.Choose("MA-A", Area, relief, trunks, cuts, false, start);
        Assert.That(again.Select(l => (l.position, l.rotation, l.scale)), Is.EqualTo(logs.Select(l => (l.position, l.rotation, l.scale))));
    }

    // A stump dated after the year of the stand shows no felling: no fresh log, and no old one on its account.
    [Test]
    public void AStumpFromTheFutureBringsNoLogs()
    {
        var (trunks, cuts) = Thinned(-1);
        var relief = Relief(trunks);
        var start = new Vector2(RackX, 22);
        Assert.That(RackFallenLogs.Choose("MA-A", Area, relief, trunks, cuts, false, start), Is.Empty);
        var old = RackFallenLogs.Choose("MA-A", Area, relief, trunks, cuts, true, start);
        Assert.That(old, Is.Not.Empty, "an old stand has its old logs");
        Assert.That(old.Count(l => l.fresh), Is.Zero);
    }

    [Test]
    public void OnlyOldOrThinnedStandsWithAKnownRackHaveLogs()
    {
        var trunks = Stand();
        var relief = Relief(trunks);
        var start = new Vector2(RackX, 22);
        Assert.That(RackFallenLogs.Choose("MA-A", Area, relief, trunks, new List<Cut>(), false, start), Is.Empty, "young and never cut");
        Assert.That(RackFallenLogs.Choose("MA-A", Area, relief, trunks, new List<Cut>(), true, start), Is.Not.Empty);
        var few = trunks.Take(3).ToList();
        relief = Relief(few);
        Assert.That(relief.HasRacks, Is.False);
        Assert.That(RackFallenLogs.Choose("MA-A", Area, relief, few, new List<Cut>(), true, start), Is.Empty, "no rack to keep clear of");
    }

    // ---- Young trees ----

    [TestCase("sitka-spruce", 1.2f, null, "SitkaSapling")]
    [TestCase("sitka-spruce", 3.99f, "CropInterior", "SitkaSapling")]
    [TestCase("sitka-spruce", 4f, "CropReleased", "SitkaPole")]
    [TestCase("sitka-spruce", 11.9f, "CropInteriorB", "SitkaPole")]
    [TestCase("sitka-spruce", 12f, "CropInterior", null)]
    [TestCase("sitka-spruce", 5f, "Wolf", null)]
    [TestCase("sitka-spruce", 5f, "ForkedB", null)]
    [TestCase("sitka-spruce", 5f, "BrokenTop", null)]
    [TestCase("sessile-oak", 2f, null, "OakSapling")]
    [TestCase("sessile-oak", 9f, null, "OakPole")]
    [TestCase("beech", .8f, null, "BeechSapling")]
    [TestCase("beech", 8f, null, "BeechPole")]
    [TestCase("beech", 20f, null, null)]
    [TestCase("scots-pine", 3.9f, null, "PineSapling")]
    [TestCase("downy-birch", 2f, null, "BirchSapling")]
    [TestCase("common-alder", 1f, null, "AlderSapling")]
    [TestCase("scots-pine", 5f, null, null)]
    [TestCase("downy-birch", 4f, null, null)]
    [TestCase("common-alder", 11f, null, null)]
    public void HeightPicksTheStageAndAReportedFaultOutranksIt(string species, float height, string visualForm, string expected)
    {
        Assert.That(RackYoungForms.Pick(species, height, visualForm), Is.EqualTo(expected));
        Assert.Throws<FormatException>(() => RackYoungForms.Pick("sitka-spruce", 5, "unknown"));
        if (expected != null) Assert.That(Resources.Load<GameObject>("YoungTrees/" + expected).GetComponent<WoodlandSpruce>().parts, Has.Length.EqualTo(2));
    }

    // The same scale and stem fit as WoodlandSpruce.Fit.
    static (Matrix4x4 matrix, float fit) Fitted(WoodlandSpruce tree, float height, float dbh, float crown)
    {
        float tall = height / tree.sourceHeight, wide = crown / tree.sourceRadius;
        return (Matrix4x4.Scale(new Vector3(wide, tall, wide)), dbh * .01f / tree.stemDiameter.Evaluate(1.3f / tall) / wide);
    }

    [TestCase("SitkaSapling", 2.2f, 2.4f, .5f)]
    [TestCase("SitkaPole", 8f, 12f, 1.3f)]
    [TestCase("SitkaPole", 11f, 15f, 1.8f)]
    [TestCase("OakSapling", 3f, 3f, .8f)]
    [TestCase("OakPole", 6f, 8f, 1.2f)]
    [TestCase("BeechSapling", 3.5f, 3.5f, 1f)]
    [TestCase("BeechPole", 10f, 13f, 2f)]
    [TestCase("PineSapling", 2.4f, 3f, .6f)]
    [TestCase("BirchSapling", 3f, 2.6f, .7f)]
    [TestCase("AlderSapling", 3.4f, 3.4f, .8f)]
    public void YoungTreesKeepTheReportedSizeAndStandInTheFloor(string form, float height, float dbh, float crown)
    {
        var tree = Resources.Load<GameObject>("YoungTrees/" + form).GetComponent<WoodlandSpruce>();
        // The trunk is aimed at through its own bark, so it must be there to read.
        Assert.That(tree.GetComponent<RackBroadleafStem>(), Is.Not.Null);
        var (points, indices) = Read(MeshOf("YoungTrees/" + form, "Trunk"));
        var (matrix, fit) = Fitted(tree, height, dbh, crown);
        var stem = points.Select(p => matrix.MultiplyPoint3x4(RackPaintMarks.FitStem(p, fit))).ToArray();
        Assert.That(Girth(stem, indices, 1.3f), Is.EqualTo(dbh * .01f).Within(.0009f * dbh + .001f), "girth at 1.3 m");
        var leaves = Read(MeshOf("YoungTrees/" + form, "Crown")).points.Select(p => matrix.MultiplyPoint3x4(RackPaintMarks.FitStem(p, fit))).ToArray();
        Assert.That(Mathf.Max(stem.Max(p => p.y), leaves.Max(p => p.y)), Is.EqualTo(height).Within(.01f * height));
        Assert.That(leaves.Max(p => new Vector2(p.x, p.z).magnitude), Is.InRange(.75f * crown, 1.35f * crown), "crown reach");

        StandsInTheFloor(stem, indices, dbh, RackYoungForms.Burial(tree, form, height), form);
    }

    // The mature mixed-woodland trees, as RackStand fits and buries them.
    [TestCase("PineInterior", 20f, 26f, 2f)]
    [TestCase("PineInterior", 5f, 7f, .9f)]
    [TestCase("PineEdge", 18f, 28f, 2.4f)]
    [TestCase("PineOpen", 14f, 34f, 3.4f)]
    [TestCase("PineHabitat", 21f, 40f, 2.6f)]
    [TestCase("BirchInterior", 17f, 18f, 1.6f)]
    [TestCase("BirchInterior", 5f, 5f, .8f)]
    [TestCase("BirchOpen", 14f, 22f, 2.6f)]
    [TestCase("AlderInterior", 16f, 20f, 1.7f)]
    [TestCase("AlderOpen", 13f, 24f, 2.5f)]
    [TestCase("OakHabitat", 20f, 45f, 2.4f)]
    [TestCase("OakHabitat", 12f, 22f, 1.6f)]
    [TestCase("OakHabitat", 8f, 12f, 1.1f)]
    [TestCase("OakHabitat", 5f, 7.5f, .8f)]
    [TestCase("OakHabitat", 3.5f, 5.25f, .65f)]
    [TestCase("OakHabitat", 3.5f, 4.2f, .5f)]
    [TestCase("BeechHabitat", 22f, 48f, 2.8f)]
    [TestCase("BeechHabitat", 13f, 21f, 1.7f)]
    [TestCase("BeechHabitat", 8f, 12f, 1.1f)]
    [TestCase("BeechHabitat", 5f, 7.5f, .8f)]
    [TestCase("BeechHabitat", 3.5f, 5.25f, .65f)]
    [TestCase("BeechHabitat", 3.5f, 4.2f, .5f)]
    [TestCase("PineHabitat", 4f, 6f, .7f)]
    [TestCase("PineHabitat", 3f, 4.5f, .6f)]
    public void AMixedWoodlandTreeKeepsItsReportedSizeAndStandsInTheFloor(string form, float height, float dbh, float crown)
    {
        string resource = "MixedWoodland/" + form;
        var tree = Resources.Load<GameObject>(resource).GetComponent<WoodlandSpruce>();
        Assert.That(tree.GetComponent<RackBroadleafStem>(), Is.Not.Null, "aimed at through its own bark");
        Assert.That(tree.GetComponentsInChildren<Collider>(true), Is.Empty, "a collider is made for the walk only");
        var (points, indices) = Read(MeshOf(resource, "Trunk"));
        var (matrix, fit) = Fitted(tree, height, dbh, crown);
        var stem = points.Select(p => matrix.MultiplyPoint3x4(RackPaintMarks.FitStem(p, fit))).ToArray();
        // On a small Habitat oak or beech 1.3 m is among the limbs. There the trunk has its girth just under them.
        float breast = Mathf.Min(1.3f, tree.stemDiameter.keys[^1].time * height / tree.sourceHeight);
        Assert.That(Girth(stem, indices, breast), Is.EqualTo(dbh * .01f).Within(.0012f * dbh + .002f), "girth at " + breast + " m");
        float top = Read(MeshOf(resource, "Crown")).points.Max(p => matrix.MultiplyPoint3x4(p).y);
        Assert.That(Mathf.Max(top, stem.Max(p => p.y)), Is.EqualTo(height).Within(.01f * height));
        StandsInTheFloor(stem, indices, dbh, RackMixedForms.Burial(tree, height), form);
    }

    // The band goes on bark: under the lowest leaf or fork, and where someone 1.8 m away can see it.
    [TestCase("PineInterior", 20f, 26f, 2f)]
    [TestCase("PineEdge", 18f, 28f, 2.4f)]
    [TestCase("PineOpen", 14f, 34f, 3.4f)]
    [TestCase("PineHabitat", 21f, 40f, 2.6f)]
    [TestCase("BirchInterior", 17f, 18f, 1.6f)]
    [TestCase("BirchOpen", 14f, 22f, 2.6f)]
    [TestCase("AlderInterior", 16f, 20f, 1.7f)]
    [TestCase("AlderOpen", 13f, 24f, 2.5f)]
    [TestCase("OakHabitat", 20f, 45f, 2.4f)]
    [TestCase("OakHabitat", 11.99f, 18f, 1.8f)]
    [TestCase("OakHabitat", 8f, 12f, 1.1f)]
    [TestCase("OakHabitat", 5f, 7.5f, .8f)]
    [TestCase("BeechHabitat", 22f, 48f, 2.8f)]
    [TestCase("BeechHabitat", 11.99f, 18f, 1.8f)]
    [TestCase("BeechHabitat", 8f, 12f, 1.1f)]
    [TestCase("BeechHabitat", 5f, 7.5f, .8f)]
    [TestCase("PineHabitat", 4f, 6f, .7f)]
    [TestCase("PineHabitat", 3f, 4.5f, .6f)]
    public void PaintFitsTheBarkOfAMixedWoodlandTree(string form, float height, float dbh, float crown)
    {
        string resource = "MixedWoodland/" + form;
        var tree = Resources.Load<GameObject>(resource).GetComponent<WoodlandSpruce>();
        var (matrix, fit) = Fitted(tree, height, dbh, crown);
        Vector3 Fit(Vector3 p) => matrix.MultiplyPoint3x4(RackPaintMarks.FitStem(p, fit));
        string material = tree.transform.Find("Trunk").GetComponent<Renderer>().sharedMaterial.name;
        var bark = new RackPaintMarks.Bark(Read(MeshOf(resource, "Trunk")), true, RackPaintMarks.LowestLimb(material));
        float leaves = RackPaintMarks.LowestLeaf(tree.transform, tree.transform) * height / tree.sourceHeight;
        float at = RackPaintMarks.ClearMark(1.35f, leaves);
        TestContext.WriteLine(FormattableString.Invariant($"PAINT {form} leaves={leaves:F2} at={at:F2}"));
        Assert.That(at, Is.InRange(RackPaintMarks.ReadableMark, 1.9f));
        var stroke = RackPaintMarks.Patch(bark, matrix, fit, at, 4, false, out string unfit);
        Assert.That(stroke, Is.Not.Null, unfit);
        Object.DestroyImmediate(stroke);
        Assert.That(BarkSeen(resource, Fit, dbh, at), Is.GreaterThan(.75f), "at " + at);
    }

    // The Habitat models down to the smallest tree of their species that the engine lets a player mark. The stroke
    // stays on the one trunk under the lowest limb, clear of the floor, and in plain sight.
    [Test]
    public void AHabitatMarkStaysOnTheTrunkAtEverySize([Values("OakHabitat", "BeechHabitat", "PineHabitat")] string form)
    {
        string resource = "MixedWoodland/" + form;
        var tree = Resources.Load<GameObject>(resource).GetComponent<WoodlandSpruce>();
        string material = tree.transform.Find("Trunk").GetComponent<Renderer>().sharedMaterial.name;
        var bark = new RackPaintMarks.Bark(Read(MeshOf(resource, "Trunk")), true, RackPaintMarks.LowestLimb(material));
        var wrong = new List<string>();
        foreach (var (height, dbh, crown) in new[] { (3, 4.5f, .6f), (3.5f, 4.2f, .5f), (3.5f, 5.25f, .65f), (5, 7.5f, .8f), (8, 12, 1.1f), (10, 14, 1.5f), (11.99f, 18, 1.8f), (12.9f, 17, 1.6f), (20, 45, 2.6f) })
        foreach (float wanted in new[] { 1.5f, 2 })
        {
            if (height < 3.5f && form != "PineHabitat") continue;
            var (matrix, fit) = Fitted(tree, height, dbh, crown);
            float at = RackPaintMarks.ClearMark(wanted, RackPaintMarks.LowestLeaf(tree.transform, tree.transform) * height / tree.sourceHeight);
            var stroke = RackPaintMarks.Patch(bark, matrix, fit, at, wanted < 2 ? 3 : 4, false, out string unfit);
            string size = FormattableString.Invariant($"{form} {height} m {dbh} cm, mark wanted at {wanted} m");
            if (!stroke) { wrong.Add(size + ": " + unfit); continue; }
            // The shader draws only the part of these faces that lies in the tile, from uv 0 to 1.
            var faces = stroke.vertices.Zip(stroke.uv, (p, uv) => (p, v: uv.y)).ToArray();
            var corners = stroke.triangles;
            Object.DestroyImmediate(stroke);
            var (under, over) = (faces.OrderBy(f => f.v).First(), faces.OrderBy(f => f.v).Last());
            float Height(float v) => Mathf.LerpUnclamped(under.p.y, over.p.y, (v - under.v) / (over.v - under.v));
            float low = Height(0), high = Height(1), wide = 0;
            for (float v = .05f; v < 1; v += .15f)
            {
                var cut = new List<Vector3>();
                for (int i = 0; i < corners.Length; i++)
                {
                    Vector3 a = faces[corners[i]].p, b = faces[corners[i % 3 == 2 ? i - 2 : i + 1]].p;
                    if (a.y < Height(v) != b.y < Height(v)) cut.Add(Vector3.Lerp(a, b, (Height(v) - a.y) / (b.y - a.y)));
                }
                Assert.That(cut.Count, Is.GreaterThan(8), size);
                wide = Mathf.Max(wide, cut.Max(p => p.x) - cut.Min(p => p.x), cut.Max(p => p.z) - cut.Min(p => p.z));
            }
            float seen = BarkSeen(resource, p => matrix.MultiplyPoint3x4(RackPaintMarks.FitStem(p, fit)), dbh, (low + high) / 2);
            TestContext.WriteLine(FormattableString.Invariant($"HABITAT MARK {size}: {low:F2} to {high:F2} m, {wide * 100:F1} cm wide, seen {seen:P0}"));
            if (wide > .016f * dbh + .01f) wrong.Add(FormattableString.Invariant($"{size}: {wide * 100:F0} cm wide, so over a limb"));
            if (low < .05f) wrong.Add(size + ": in the soil");
            if (seen < .75f) wrong.Add(size + ": hidden");
        }
        Assert.That(wrong, Is.Empty, string.Join("\n", wrong));
    }

    // ---- What is fixed to a trunk or cut into it ----

    // The triangles of each loose piece. Points of one place are one point.
    static List<int[]> Loose(Vector3[] points, int[] indices)
    {
        var parent = Enumerable.Range(0, points.Length).ToArray();
        int Root(int i) { while (parent[i] != i) i = parent[i] = parent[parent[i]]; return i; }
        var first = new Dictionary<Vector3Int, int>();
        for (int i = 0; i < points.Length; i++)
        {
            var place = Vector3Int.RoundToInt(points[i] * 20000);
            if (first.TryGetValue(place, out int same)) parent[Root(i)] = Root(same); else first.Add(place, i);
        }
        for (int i = 0; i < indices.Length; i += 3)
            for (int j = 1; j < 3; j++) parent[Root(indices[i + j])] = Root(indices[i]);
        return Enumerable.Range(0, indices.Length / 3).GroupBy(t => Root(indices[3 * t]))
            .Select(g => g.SelectMany(t => new[] { indices[3 * t], indices[3 * t + 1], indices[3 * t + 2] }).ToArray()).ToList();
    }

    // Whether a point is in the wood of a closed skin: a level ray leaves it an odd number of times.
    static bool InWood(Vector3 p, Vector3[] points, int[] skin)
    {
        int crossings = 0;
        for (int i = 0; i < skin.Length; i += 3)
        {
            Vector3 a = points[skin[i]], b = points[skin[i + 1]], c = points[skin[i + 2]];
            if (Mathf.Max(a.y, Mathf.Max(b.y, c.y)) < p.y || Mathf.Min(a.y, Mathf.Min(b.y, c.y)) > p.y) continue;
            Vector3 way = new(.8f, 0, .6f), e = b - a, f = c - a, h = Vector3.Cross(way, f), s = p - a, q = Vector3.Cross(s, e);
            float d = Vector3.Dot(e, h);
            if (Mathf.Abs(d) < 1e-12f) continue;
            float u = Vector3.Dot(s, h) / d, v = Vector3.Dot(way, q) / d;
            if (u >= 0 && v >= 0 && u + v <= 1 && Vector3.Dot(f, q) / d > 0) crossings++;
        }
        return crossings % 2 == 1;
    }

    // Living trees from the smallest oak or beech that the engine can mark as Habitat.
    static readonly (float height, float dbh, float crown)[] SmallSizes = {
        (3.5f, 4.2f, .5f), (3.5f, 5.25f, .65f), (5, 6, .6f), (5, 7.5f, .8f), (10, 14, 1.5f), (11.99f, 18, 1.8f) };

    // Trees from a small one to a veteran, thin and thick for their height.
    static readonly (float height, float dbh, float crown)[] DetailSizes = {
        (8, 9, .9f), (13, 17, 1.4f), (17, 23.8f, 1.9f), (17, 32, 2.6f), (22, 30, 2.4f), (28.5f, 40, 3.8f), (29, 46, 2.6f), (30, 62, 4.5f) };

    // Brackets, stubs and torn wood on the lower trunk sit in its bark at every size, as in the approved models.
    // Where a Habitat trunk forks its limbs carry the rest. The others are looked at up to 8 m.
    // `least` is the share of a piece's points that must be in the wood, or 0 for as much as in the delivered model;
    // `pieces` is how many there are to find.
    [TestCase("BeechHabitat", 4, .45f)]
    [TestCase("OakHabitat", 1, .2f)]
    [TestCase("PineHabitat", 5, 0)]
    [TestCase("PineOpen", 3, 0)]
    [TestCase("BirchOpen", 0, 0)]
    [TestCase("AlderOpen", 0, 0)]
    [TestCase("BroadleafSnagTall", 12, 0)]
    [TestCase("BroadleafSnagHollow", 20, 0)]
    public void WhatGrowsOnATrunkSitsInItsBark(string form, int pieces, float least)
    {
        bool snag = form.StartsWith("BroadleafSnag");
        string resource = "MixedWoodland/" + form;
        var (points, indices) = Read(MeshOf(resource, snag ? "Wood" : "Trunk"));
        var all = Loose(points, indices);
        var trunk = all.OrderByDescending(t => t.Length).First();
        all.Remove(trunk);
        int own = points.Length;
        if (!snag)
        {
            var (more, bark) = Read(MeshOf(resource, "Crown"), 0);
            points = points.Concat(more).ToArray();
            all.AddRange(Loose(more, bark).Select(t => t.Select(i => i + own).ToArray()));
        }
        foreach (var (height, dbh, crown) in snag ? DetailSizes : SmallSizes.Concat(DetailSizes))
        {
            Vector3[] at;
            if (snag)
            {
                var (model, scale) = RackStand.BroadleafSnag(form.EndsWith("Hollow") ? height / 3 : Mathf.Max(11, height), dbh);
                Assert.That(model, Is.EqualTo(form));
                at = points.Select(p => Vector3.Scale(p, scale)).ToArray();
            }
            else
            {
                var (matrix, fit) = Fitted(Resources.Load<GameObject>(resource).GetComponent<WoodlandSpruce>(), height, dbh, crown);
                at = points.Select(p => matrix.MultiplyPoint3x4(RackPaintMarks.FitStem(p, fit))).ToArray();
            }
            int found = 0;
            float worst = 1, loosest = 0;
            foreach (var piece in all)
            {
                if (points[piece[0]].y > (form.EndsWith("kHabitat") || form.EndsWith("hHabitat") ? 2.9f : 8)) continue;
                var corners = piece.Distinct().Select(i => at[i]).ToArray();
                var middle = corners.Aggregate((a, b) => a + b) / corners.Length;
                // The trunk beside it. A piece much further out than that belongs to a limb.
                var ring = trunk.Select(i => at[i]).Where(p => Mathf.Abs(p.y - middle.y) < .06f * height / 8).Select(p => new Vector2(p.x, p.z).magnitude).ToArray();
                if (ring.Length == 0 || new Vector2(middle.x, middle.z).magnitude > 1.8f * ring.OrderBy(r => r).ElementAt(ring.Length / 2)) continue;
                found++;
                float share = corners.Count(p => InWood(p, at, trunk)) / (float)corners.Length;
                float delivered = piece.Distinct().Count(i => InWood(points[i], points, trunk)) / (float)corners.Length;
                worst = Mathf.Min(worst, share);
                loosest = Mathf.Max(loosest, delivered - share);
                Assert.That(share, Is.GreaterThanOrEqualTo(least > 0 ? least : delivered - .05f), FormattableString.Invariant($"{form} {height} m, {dbh} cm: a piece hangs loose at {middle}"));
            }
            TestContext.WriteLine(FormattableString.Invariant($"SEATED {form} {height} m {dbh} cm: {found} pieces, least {worst:P0} in the wood, at most {loosest:P0} less than delivered"));
            Assert.That(found, Is.GreaterThanOrEqualTo(pieces));
        }
    }

    // A hollow is cut into the trunk: none of its walls stands outside the outline of the bark round it.
    // The bark is read in bands of 20 cm, where it also slopes, so 1% of the girth is allowed for.
    [TestCase("BeechHabitat")]
    [TestCase("OakHabitat")]
    public void AHollowStaysInsideTheOutlineOfItsTrunk(string form)
    {
        string resource = "MixedWoodland/" + form;
        var (points, indices) = Read(MeshOf(resource, "Trunk"));
        // The dark inside of a hollow has a strip of the bark atlas to itself, and its raised lip the strip's left edge.
        using var data = MeshUtility.AcquireReadOnlyMeshData(MeshOf(resource, "Trunk"));
        var atlas = new Unity.Collections.NativeArray<Vector2>(points.Length, Unity.Collections.Allocator.Temp);
        data[0].GetUVs(0, atlas);
        var tree = Resources.Load<GameObject>(resource).GetComponent<WoodlandSpruce>();
        var stem = tree.GetComponent<RackBroadleafStem>();
        foreach (var (height, dbh, crown) in SmallSizes.Concat(DetailSizes))
        {
            var (matrix, fit) = Fitted(tree, height, dbh, crown);
            var at = points.Select(p => matrix.MultiplyPoint3x4(RackPaintMarks.FitStem(p, fit))).ToArray();
            int walls = 0;
            float most = float.NegativeInfinity;
            for (float y = .5f; y < 2.6f; y += .1f)
            {
                Vector3 axis = matrix.MultiplyPoint3x4(new Vector3(stem.centreX.Evaluate(y), 0, stem.centreZ.Evaluate(y)) * fit);
                var bark = new List<Vector2>();
                var recess = new List<Vector2>();
                for (int i = 0; i < indices.Length; i += 3)
                {
                    int a = indices[i], b = indices[i + 1], c = indices[i + 2];
                    if (Mathf.Abs((points[a].y + points[b].y + points[c].y) / 3 - y) > .1f) continue;
                    float across = (atlas[a].x + atlas[b].x + atlas[c].x) / 3;
                    bool wall = across > .7f && across < .8125f;
                    var middle = (at[a] + at[b] + at[c]) / 3;
                    // Limbs leave the trunk here and there. They are no part of its outline.
                    if (!wall && new Vector2(middle.x - axis.x, middle.z - axis.z).magnitude > .0085f * dbh) continue;
                    foreach (int j in new[] { a, b, c }) (wall ? recess : bark).Add(new Vector2(at[j].x, at[j].z));
                }
                if (recess.Count == 0) continue;
                walls += recess.Count;
                for (int turn = 0; turn < 90; turn++)
                {
                    var way = new Vector2(Mathf.Cos(turn * Mathf.PI / 45), Mathf.Sin(turn * Mathf.PI / 45));
                    most = Mathf.Max(most, recess.Max(p => Vector2.Dot(p, way)) - bark.Max(p => Vector2.Dot(p, way)));
                }
            }
            TestContext.WriteLine(FormattableString.Invariant($"HOLLOW {form} {height} m {dbh} cm: {walls} wall points, furthest {most * 1000:F1} mm past the bark"));
            Assert.That(walls, Is.GreaterThan(100), "the hollow is still there");
            Assert.That(most, Is.LessThan(.0001f * dbh), FormattableString.Invariant($"{form} {height} m, {dbh} cm"));
        }
    }

    // Every branch and twig of the narrowed Habitat models still grows from other wood.
    [TestCase("BeechHabitat")]
    [TestCase("OakHabitat")]
    public void NoBranchHangsInTheAir(string form)
    {
        string resource = "MixedWoodland/" + form;
        var (points, indices) = Read(MeshOf(resource, "Trunk"));
        var (more, bark) = Read(MeshOf(resource, "Crown"), 0);
        var pieces = Loose(points, indices).Concat(Loose(more, bark).Select(t => t.Select(i => i + points.Length).ToArray())).ToList();
        points = points.Concat(more).ToArray();
        var boxes = pieces.Select(t => { var box = new Bounds(points[t[0]], Vector3.zero); foreach (int i in t) box.Encapsulate(points[i]); return box; }).ToList();
        var gaps = new List<float>();
        for (int n = 0; n < pieces.Count; n++)
        {
            var corners = pieces[n].Distinct().Select(i => points[i]).ToArray();
            float gap = float.PositiveInfinity;
            for (int m = 0; m < pieces.Count && gap > .02f; m++)
            {
                if (m == n) continue;
                var reach = boxes[m];
                reach.Expand(.04f);
                if (!reach.Intersects(boxes[n])) continue;
                var near = corners.Where(reach.Contains).ToArray();
                var host = pieces[m];
                for (int i = 0; i < host.Length && near.Length > 0; i += 3)
                {
                    Vector3 a = points[host[i]], b = points[host[i + 1]], c = points[host[i + 2]];
                    float low = Mathf.Min(a.y, Mathf.Min(b.y, c.y)) - .02f, high = Mathf.Max(a.y, Mathf.Max(b.y, c.y)) + .02f;
                    foreach (var p in near)
                        if (p.y > low && p.y < high) gap = Mathf.Min(gap, ToTriangle(p, a, b, c));
                }
            }
            gaps.Add(gap);
        }
        int hanging = gaps.Count(g => g > .02f);
        TestContext.WriteLine($"BRANCHES {form}: {pieces.Count} pieces, {hanging} hang in the air");
        Assert.That(hanging, Is.Zero);
    }

    // How far a point is from a triangle.
    static float ToTriangle(Vector3 p, Vector3 a, Vector3 b, Vector3 c)
    {
        var n = Vector3.Cross(b - a, c - a);
        if (n.sqrMagnitude > 1e-16f && Vector3.Dot(Vector3.Cross(b - a, p - a), n) >= 0 && Vector3.Dot(Vector3.Cross(c - b, p - b), n) >= 0 &&
            Vector3.Dot(Vector3.Cross(a - c, p - c), n) >= 0) return Mathf.Abs(Vector3.Dot(p - a, n.normalized));
        float Side(Vector3 u, Vector3 v) => (p - Vector3.Lerp(u, v, Vector3.Dot(p - u, v - u) / Mathf.Max(1e-12f, (v - u).sqrMagnitude))).magnitude;
        return Mathf.Min(Side(a, b), Mathf.Min(Side(b, c), Side(c, a)));
    }

    [Test]
    public void DeliveredModelsAreMatteAndTheirLeavesShowOnBothSides()
    {
        var parts = new[] { "AgedWood", "YoungTrees" }.SelectMany(f => Resources.LoadAll<GameObject>(f)).ToList();
        Assert.That(parts.Count, Is.EqualTo(17));
        foreach (var model in parts) Assert.That(model.GetComponentsInChildren<Collider>(true), Is.Empty, model.name);
        foreach (var material in parts.SelectMany(p => p.GetComponentsInChildren<Renderer>()).SelectMany(r => r.sharedMaterials).Distinct())
        {
            Assert.That(material.GetTexture("_BumpMap"), Is.Not.Null, material.name);
            if (material.name.StartsWith("Shelter"))
            {
                Assert.That(1 - material.GetFloat("_Smoothness"), Is.InRange(.85f, .96f), material.name);
                Assert.That(material.GetFloat("_Metallic"), Is.Zero);
                continue;
            }
            Assert.That(material.shader.name, Is.EqualTo("CCF/Woodland/Spruce"), "no metal in this shader");
            Assert.That(material.GetTexture("_Roughness"), Is.Not.Null, material.name);
            bool leaf = material.name.EndsWith("Foliage") || material.name == "HedgeLeaves";
            Assert.That(material.IsKeywordEnabled("_ALPHATEST_ON"), Is.EqualTo(leaf), material.name);
            if (!leaf) continue;
            Assert.That(material.GetFloat("_Cull"), Is.Zero, "two-sided");
            Assert.That(material.GetFloat("_Cutoff"), Is.EqualTo(.5f));
        }
    }

    // ---- Held tools ----

    [TestCase("CropTree", "CanisterBlue", 2)]
    [TestCase("HabitatTree", "CanisterWhite", -1)]
    [TestCase("PendingFell", "CanisterOrange", 0)]
    public void TheCanInHandShowsTheActiveMark(string spray, string expected, int strongest)
    {
        Assert.That(RackCanister.Model(spray), Is.EqualTo(expected));
        Assert.That(RackCanister.Model(null), Is.Null);
        var material = Resources.Load<Material>("HeroTools/" + expected);
        Assert.That(material.shader.name, Is.EqualTo("CCF/Held Tool"));
        // The printed colour itself, from the middle of the delivered texture's own bytes.
        var map = new Texture2D(2, 2);
        map.LoadImage(System.IO.File.ReadAllBytes(AssetDatabase.GetAssetPath(material.GetTexture("_BaseMap"))));
        Color sum = Color.clear;
        var pixels = map.GetPixels32(0);
        for (int i = 0; i < pixels.Length; i += 97) sum += (Color)pixels[i];
        Object.DestroyImmediate(map);
        float most = Mathf.Max(sum.r, Mathf.Max(sum.g, sum.b)), least = Mathf.Min(sum.r, Mathf.Min(sum.g, sum.b));
        if (strongest < 0) Assert.That(least / most, Is.GreaterThan(.9f), "white");
        else
        {
            Assert.That(sum[strongest], Is.EqualTo(most), expected);
            Assert.That(least / most, Is.LessThan(.8f), expected);
        }
    }

    [Test]
    public void PaintLeavesTheNozzleTip()
    {
        var part = Resources.Load<GameObject>("HeroTools/SprayCanister").transform.Find("Can");
        var points = Read(part.GetComponent<MeshFilter>().sharedMesh).points.Select(p => part.localRotation * p).ToArray();
        // Nothing on the can is further forward than the nozzle's rim, and the spray starts in its mouth.
        var front = points.OrderByDescending(p => p.z).First();
        Assert.That(front.z - RackCanister.Nozzle.z, Is.InRange(0, .005f));
        Assert.That(new Vector2(front.x - RackCanister.Nozzle.x, front.y - RackCanister.Nozzle.y).magnitude, Is.LessThan(.008f));
        Assert.That(points.Max(p => p.y) - RackCanister.Nozzle.y, Is.InRange(0, .02f), "near the top of the can");
    }

    [Test]
    public void TheTabletGlassShowsTheWholePageUnstretched()
    {
        var part = Resources.Load<GameObject>("HeroTools/FieldTablet").transform.Find("TabletScreen");
        var mesh = part.GetComponent<MeshFilter>().sharedMesh;
        var corners = Read(mesh).points.Select(p => part.localRotation * Vector3.Scale(p, RackTabletBody.GlassScale)).ToArray();
        using var data = MeshUtility.AcquireReadOnlyMeshData(mesh);
        var uv = new Unity.Collections.NativeArray<Vector2>(mesh.vertexCount, Unity.Collections.Allocator.Temp);
        data[0].GetUVs(0, uv);
        Assert.That(corners.Length, Is.EqualTo(4));
        Assert.That(RackTabletBody.Glass.x / RackTabletBody.Glass.y, Is.EqualTo(RackTabletBody.LongSide / (float)RackTabletBody.ShortSide).Within(.001f));
        for (int i = 0; i < 4; i++)
        {
            // The camera looks along +Z at the glass, with X to its right.
            var glass = new Vector2(corners[i].x / RackTabletBody.Glass.x + .5f, corners[i].y / RackTabletBody.Glass.y + .5f);
            Assert.That((glass - uv[i]).magnitude, Is.LessThan(.001f), "the full 0 to 1 page, not mirrored");
            Assert.That(corners[i].z, Is.LessThan(0), "facing the player");
            foreach (bool upright in new[] { false, true })
            {
                // HeldScreen.shader's own lookup must agree with where a click lands.
                var sampled = upright ? new Vector2(1 - uv[i].y, uv[i].x) : uv[i];
                Assert.That((RackTabletBody.Page(glass, upright) - new Vector2(sampled.x, 1 - sampled.y)).magnitude, Is.LessThan(.001f));
            }
        }
        // Held upright the case is turned anticlockwise, so its right-hand edge is the top of the page.
        Assert.That(RackTabletBody.Page(new Vector2(1, .5f), true), Is.EqualTo(new Vector2(.5f, 0)));
    }

    // ---- Plant limit, fingerprint and paint on a small wolf tree ----

    // The numbers are written out here, not read from the code under test. The safety
    // limit for 48 by 44 m is 844. An open stand must stop at least a quarter below it.
    [TestCase(0)]
    [TestCase(1)]
    [TestCase(6)]
    public void AnAlmostEmptyStandStaysWellBelowThePlantLimit(int trees)
    {
        var trunks = Stand().Where((_, i) => i % 37 == 5).Take(trees).ToList();
        Assert.That(trunks.Count, Is.EqualTo(trees));
        var relief = Relief(trunks);
        var canopy = new RackCanopy(Area, trunks.Select(t => (t.position, t.crown)));
        List<Site> Grow() => RackUndergrowthSites.Understorey("MA-A", Area, relief, canopy, trunks, new List<Cut>());
        var plants = Grow();
        Assert.That(RackUndergrowthSites.MostAllowed(Area), Is.EqualTo(844), "the safety limit itself");
        TestContext.WriteLine($"PLANTS trees={trees} count={plants.Count} limit=844");
        Assert.That(plants.Count, Is.LessThan(633), "a quarter of the limit stays free");
        Assert.That(plants.Count, Is.GreaterThan(400), "still an overgrown clearing");
        Assert.That(RackUndergrowth.Layout(Grow()), Is.EqualTo(RackUndergrowth.Layout(plants)));
        Assert.That(plants.Select(p => p.kind).Distinct().Count(), Is.EqualTo(RackUndergrowthSites.Plants), "still a mixture");
    }

    [Test]
    public void AVeryLargeOpenStandStaysWellBelowTheTotalLimit()
    {
        var large = new Rect(0, 0, 400, 400);
        Assert.That(RackUndergrowthSites.MostAllowed(large), Is.EqualTo(1000));
        Assert.That(RackUndergrowthSites.OpenStandTarget(large), Is.InRange(400, 750));
    }

    [Test]
    public void AThinnedGapStaysUnderThePlantLimit()
    {
        var (trunks, cuts) = Thinned(5);
        var plants = RackUndergrowthSites.Understorey("MA-A", Area, Relief(trunks), new RackCanopy(Area, trunks.Select(t => (t.position, t.crown))), trunks, cuts);
        Assert.That(plants.Count, Is.InRange(60, 500));
    }

    [Test]
    public void TheLayoutFingerprintKnowsOnePlantFromAnother()
    {
        var style = new Vector4(1, .9f, 0, .02f);
        List<Site> Plants(Kind second, float light = .9f) => new() {
            new Site(Kind.FernVase, new Vector3(3, .1f, 4), Quaternion.Euler(0, 30, 0), 1, style),
            new Site(second, new Vector3(5, .1f, 4), Quaternion.Euler(0, 80, 0), 1, new Vector4(1, light, 0, .02f)) };
        uint before = RackUndergrowth.Layout(Plants(Kind.BrackenRise));
        Assert.That(RackUndergrowth.Layout(Plants(Kind.BrackenRise)), Is.EqualTo(before));
        Assert.That(RackUndergrowth.Layout(Plants(Kind.BrambleArch)), Is.Not.EqualTo(before), "one plant swapped in place");
        Assert.That(RackUndergrowth.Layout(Plants(Kind.BrackenRise, .8f)), Is.Not.EqualTo(before), "one plant shaded in place");
    }

    [TestCase(2f, 6f, 2f)]
    [TestCase(2f, 1.8f, 1.56f)]
    [TestCase(1.5f, 1.14f, .9f)]
    [TestCase(2f, 1f, .76f)]   // Clear bark at 0.76 m beats a band among the leaves at 0.9 m.
    [TestCase(2f, .4f, .4f)]
    public void ThePaintSeeksClearBarkUnderTheLeaves(float wanted, float lowestLeaf, float expected)
    {
        Assert.That(RackPaintMarks.ClearMark(wanted, lowestLeaf), Is.EqualTo(expected).Within(.001f));
    }

    [TestCase(13.421f, 20f, 1.688f)]
    [TestCase(16.295f, 25.3f, 2.071f)]
    public void ClassAInteriorSprucesKeepAClearLowerBole(float height, float dbh, float radius)
    {
        foreach (var form in new[] { "CropInterior", "CropInteriorB" })
        {
            string model = RackSitkaForms.Model(form, true, "ClassA");
            var tree = Resources.Load<GameObject>(model).GetComponent<WoodlandSpruce>();
            var (matrix, fit) = Fitted(tree, height, dbh, radius);
            var low = Read(MeshOf(model, "Trunk")).points
                .Select(p => matrix.MultiplyPoint3x4(RackPaintMarks.FitStem(p, fit)))
                .Where(p => p.y >= 1 && p.y < 5);
            Assert.That(low.Max(p => new Vector2(p.x, p.z).magnitude), Is.LessThan(.25f), form);
            Assert.That(RackSitkaForms.Model(form, true, "ClassB"), Is.EqualTo("SitkaB11/Sitka" + form));
        }
    }

    static readonly string[] LivingForms = {
        "SitkaB11/SitkaGentleSweep", "SitkaB11/SitkaHeavySide", "SitkaB11/SitkaHighFork",
        "SitkaB11/SitkaCropInterior", "SitkaB11/SitkaCropInteriorB", "SitkaB11/SitkaCropReleased", "SitkaB11/SitkaWolf", "SitkaB11/SitkaForked",
        "SitkaB11/SitkaForkedB", "SitkaB11/SitkaHabitat", "SitkaB11/SitkaBrokenTop", "SitkaDefects/SitkaCoarseWolf", "SitkaDefects/SitkaLowFork",
        "YoungTrees/SitkaSapling", "YoungTrees/SitkaPole", "YoungTrees/OakSapling", "YoungTrees/OakPole", "YoungTrees/BeechSapling", "YoungTrees/BeechPole",
        "OakBeechP5/OakCropA", "OakBeechP5/OakCropB", "OakBeechP5/OakWolf", "OakBeechP5/OakSwept", "OakBeechP5/OakForked", "OakBeechP5/OakHabitatCavity",
        "OakBeechP5/OakHabitatBroken", "OakBeechP5/BeechCropA", "OakBeechP5/BeechCropB", "OakBeechP5/BeechWolf", "OakBeechP5/BeechSwept",
        "OakBeechP5/BeechForked", "OakBeechP5/BeechHabitatRotFungi", "OakBeechP5/BeechHabitatBroken",
        "YoungTrees/PineSapling", "YoungTrees/BirchSapling", "YoungTrees/AlderSapling",
        "MixedWoodland/PineInterior", "MixedWoodland/PineEdge", "MixedWoodland/PineOpen", "MixedWoodland/PineHabitat",
        "MixedWoodland/BirchInterior", "MixedWoodland/BirchOpen", "MixedWoodland/AlderInterior", "MixedWoodland/AlderOpen",
        "MixedWoodland/OakHabitat", "MixedWoodland/BeechHabitat" };

    // A ground ring is drawn at the crown radius the bridge sends. Here the crown the player sees is measured:
    // how far its leaves reach from the stem in each of 24 directions, as a share of that radius.
    [TestCaseSource(nameof(LivingForms))]
    public void TheGroundRingIsTheSizeOfTheDrawnCrown(string form)
    {
        var tree = Resources.Load<GameObject>(form).GetComponent<WoodlandSpruce>();
        const float crown = 2.2f, dbh = 24, height = 18;
        var (matrix, fit) = Fitted(tree, height, dbh, crown);
        var reach = new float[24];
        foreach (var point in Read(MeshOf(form, "Crown")).points)
        {
            var p = matrix.MultiplyPoint3x4(RackPaintMarks.FitStem(point, fit));
            int way = Mathf.FloorToInt((Mathf.Atan2(p.z, p.x) / (2 * Mathf.PI) + 1) * 24) % 24;
            reach[way] = Mathf.Max(reach[way], new Vector2(p.x, p.z).magnitude);
        }
        float ring = RackRings.Footprint(crown, dbh);
        TestContext.WriteLine(FormattableString.Invariant($"CROWN {form} longest={reach.Max() / ring:F3} mean={reach.Average() / ring:F3} shortest={reach.Min() / ring:F3}"));
        Assert.That(ring, Is.EqualTo(crown));
        // The thin young models have a few stray long twigs; on every other form the longest branch ends at the ring.
        Assert.That(reach.Max() / ring, Is.InRange(.95f, form.StartsWith("YoungTrees/") ? 1.35f : 1.15f), "the longest branch");
        Assert.That(reach.Average() / ring, Is.InRange(.6f, 1), "and the crown fills the ring, never the other way round");
    }

    // A player 1.8 m away at eye height, on eight sides of the tree. Every needle card
    // counts as solid here, so a real view through the gaps is a little better.
    [TestCase(5f, 8f, 1.1f, 2f)]
    [TestCase(5f, 8f, 1.1f, 1.5f)]
    [TestCase(6f, 10f, 1.4f, 2f)]
    public void AShortWolfTreesPaintIsSeenFromEyeLevel(float height, float dbh, float crown, float wanted)
    {
        var tree = Resources.Load<GameObject>("SitkaDefects/SitkaCoarseWolf").GetComponent<WoodlandSpruce>();
        var (matrix, fit) = Fitted(tree, height, dbh, crown);
        Vector3 Fit(Vector3 p) => matrix.MultiplyPoint3x4(RackPaintMarks.FitStem(p, fit));
        var trunk = MeshOf("SitkaDefects/SitkaCoarseWolf", "Trunk");
        var bark = new RackPaintMarks.Bark(Read(trunk), true);
        float leaves = RackPaintMarks.LowestLeaf(tree.transform, tree.transform) * height / tree.sourceHeight;
        float at = RackPaintMarks.ClearMark(wanted, leaves);

        var stroke = RackPaintMarks.Patch(bark, matrix, fit, at, 4, false, out string unfit);
        Assert.That(stroke, Is.Not.Null, unfit);
        var painted = stroke.vertices.Zip(stroke.uv, (p, uv) => (p, uv)).Where(v => v.uv.y > .2f && v.uv.y < .8f).ToList();
        if (painted.Count > 0) Assert.That(painted.Average(v => v.p.y), Is.EqualTo(at).Within(.08f), "Patch must not lift it back");
        Object.DestroyImmediate(stroke);

        Assert.That(BarkSeen("SitkaDefects/SitkaCoarseWolf", Fit, dbh, at), Is.GreaterThan(.55f), "at " + at);
        Assert.That(BarkSeen("SitkaDefects/SitkaCoarseWolf", Fit, dbh, RackPaintMarks.ReadableMark), Is.LessThan(.45f), "the old height is hidden in this model");
    }

    // The higher a young Sitka's lowest sprays, the nearer its paint comes to the usual height.
    [TestCase(4.2f, 5.5f, .9f, .4f)]
    [TestCase(8f, 12f, 1.5f, .94f)]
    [TestCase(10.2f, 14.3f, 1.9f, 1.27f)]
    public void APoleStageSitkaIsPaintedWhereItsBarkShows(float height, float dbh, float crown, float expected)
    {
        var tree = Resources.Load<GameObject>("YoungTrees/SitkaPole").GetComponent<WoodlandSpruce>();
        var (matrix, fit) = Fitted(tree, height, dbh, crown);
        float leaves = RackPaintMarks.LowestLeaf(tree.transform, tree.transform) * height / tree.sourceHeight;
        float at = RackPaintMarks.ClearMark(2, leaves);
        Assert.That(at, Is.EqualTo(expected).Within(.06f));
        Assert.That(BarkSeen("YoungTrees/SitkaPole", p => matrix.MultiplyPoint3x4(RackPaintMarks.FitStem(p, fit)), dbh, at), Is.GreaterThan(.75f), "at " + at);
    }

    // The share of a painted band that no needle or leaf card covers.
    static float BarkSeen(string model, System.Func<Vector3, Vector3> fitted, float dbh, float band)
    {
        var (points, faces) = Read(MeshOf(model, "Crown"));
        var boughs = points.Select(fitted).ToArray();
        return Seen();

        float Seen()
        {
            int seen = 0, total = 0;
            for (int side = 0; side < 8; side++)
            {
                var way = Quaternion.Euler(0, side * 45, 0) * Vector3.forward;
                var eye = way * 1.8f + Vector3.up * 1.65f;
                for (int row = -1; row <= 1; row++)
                for (int col = -1; col <= 1; col++)
                {
                    var spot = Quaternion.Euler(0, side * 45 + col * 35, 0) * Vector3.forward * (dbh * .006f + .01f) + Vector3.up * (band + row * .07f);
                    total++;
                    if (!Blocked(eye, spot)) seen++;
                }
            }
            return seen / (float)total;
        }

        bool Blocked(Vector3 eye, Vector3 spot)
        {
            Vector3 way = spot - eye;
            for (int i = 0; i < faces.Length; i += 3)
            {
                Vector3 a = boughs[faces[i]], ab = boughs[faces[i + 1]] - a, ac = boughs[faces[i + 2]] - a;
                Vector3 h = Vector3.Cross(way, ac);
                float det = Vector3.Dot(ab, h);
                if (Mathf.Abs(det) < 1e-12f) continue;
                Vector3 s = eye - a;
                float u = Vector3.Dot(s, h) / det;
                if (u < 0 || u > 1) continue;
                Vector3 q = Vector3.Cross(s, ab);
                float v = Vector3.Dot(way, q) / det;
                if (v < 0 || u + v > 1) continue;
                float t = Vector3.Dot(ac, q) / det;
                if (t > .02f && t < .995f) return true;
            }
            return false;
        }
    }
}
