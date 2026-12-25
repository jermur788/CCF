using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;
using UnityEngine.TestTools;
using Bridge = RackSessionTests.Bridge;
using Cut = RackUndergrowthSites.Cut;
using Kind = RackUndergrowthSites.Kind;
using Object = UnityEngine.Object;
using Site = RackUndergrowthSites.Site;
using Trunk = RackUndergrowthSites.Trunk;

// The Scenario 2 mixed woodland in the rack walk: which model each species, dead tree and Habitat tree takes,
// and where the scenery the engine knows nothing about may stand. A pure Sitka stand must have none of it.
public sealed class RackMixedWoodlandTests
{
    static readonly string[] Species = { "sitka-spruce", "sessile-oak", "beech", "scots-pine", "downy-birch", "common-alder" };
    static readonly string[] Others = Species.Skip(1).ToArray();
    const string Mixed = "Assets/ForestPrototype/Art/MixedWoodland/";

    // ---- Which model ----

    [Test]
    public void PineBirchAndAlderHaveFormsOfTheirOwn()
    {
        foreach (string species in new[] { "scots-pine", "downy-birch", "common-alder" })
        {
            Assert.That(RackMixedForms.Shows(species), Is.True);
            string own = species switch { "scots-pine" => "Pine", "downy-birch" => "Birch", _ => "Alder" };
            var forms = new HashSet<string>();
            for (int i = 0; i < 200; i++)
            foreach (bool open in new[] { false, true })
            foreach (var (habitat, crop) in new[] { (false, false), (true, false), (false, true) })
            {
                string id = "MA-B-" + i, form = RackMixedForms.Pick(species, id, 18, open ? 4.6f : 1.8f, habitat, crop);
                Assert.That(form, Does.StartWith(own));
                Assert.That(RackMixedForms.Pick(species, id, 18, open ? 4.6f : 1.8f, habitat, crop), Is.EqualTo(form), "the same tree every time");
                forms.Add(form);
                Assert.That(AssetDatabase.GetAssetPath(RackMixedForms.Prefab(form)), Does.StartWith(Mixed));
            }
            Assert.That(forms.Count, Is.EqualTo(own == "Pine" ? 4 : 2), "every form is met: " + string.Join(" ", forms));
        }
        foreach (string species in new[] { "sitka-spruce", "sessile-oak", "beech" }) Assert.That(RackMixedForms.Shows(species), Is.False);
    }

    [Test]
    public void EveryHabitatOakAndBeechTakesTheReworkedModelAndNoOtherTreeDoes()
    {
        foreach (string prefix in new[] { "Oak", "Beech" })
            for (int i = 0; i < 200; i++)
            {
                Assert.That(prefix + RackBroadleafForms.Pick(prefix, "MA-B-" + i, 20, true, false), Is.EqualTo(prefix + "Habitat"));
                Assert.That(RackBroadleafForms.Pick(prefix, "MA-B-" + i, 20, false, i % 2 == 0), Does.Not.Contain("Habitat"));
            }
        foreach (string form in new[] { "OakHabitat", "BeechHabitat" })
        {
            Assert.That(RackBroadleafForms.IsHabitat(form), Is.True);
            Assert.That(Resources.Load<GameObject>(RackBroadleafForms.Folder(form) + form), Is.Not.Null);
        }
    }

    // ---- The whole walk ----

    static Bridge Wood(IReadOnlyList<string> species, bool felled = true, string habitat = null)
    {
        var bridge = new Bridge { Live = true };
        var trees = new JArray();
        var random = new System.Random(5);
        int n = 0;
        for (float x = 1.5f; x < 39; x += 2.7f)
        for (float z = 1.5f; z < 39; z += 2.7f)
        {
            // Hold a gap open in the rack, where the stumps are.
            if (x > 6 && x < 14 && z > 14 && z < 26) continue;
            string kind = species[n % species.Count];
            bool dead = n % 11 == 5;
            trees.Add(JObject.FromObject(new {
                treeId = $"MA-A-{n:0000}", areaId = "MA-A", rackIndex = x < 20 ? 0 : 1, inBuffer = x >= 20, speciesId = kind,
                xM = x + .6 * random.NextDouble(), yM = 0, zM = z + .6 * random.NextDouble(), heightM = n % 7 == 3 ? 3 : 15 + n % 5, dbhCm = n % 7 == 3 ? 3 : 16 + n % 13,
                crownRadiusM = dead ? 0 : n % 7 == 3 ? .7 : 1.5, isLiving = !dead,
                cropTree = false, habitatTree = !dead && kind == habitat && n % 7 != 3, pendingFell = false, approvedFell = false
            }));
            if (kind == "sitka-spruce" && !dead) trees.Last["sitkaVisualForm"] = "CropInterior";
            n++;
        }
        bridge.Data["trees"] = trees;
        bridge.Data["stand"]["year"] = 6;
        bridge.Data["rack"]["areaId"] = "MA-A";
        bridge.Data["plantedSaplings"] = new JArray();
        bridge.Data["stumps"] = !felled ? new JArray() : new JArray(Enumerable.Range(0, 12).Select(i => JObject.FromObject(new {
            treeId = $"MA-A-9{i:000}", speciesId = species[i % species.Count], xM = 7.5 + 2.7 * (i % 3), zM = 15.5 + 2.7 * (i / 3), dbhCm = 22, fellYear = 5, inBuffer = false
        })));
        return bridge;
    }

    HashSet<GameObject> before;
    readonly List<string> errors = new();
    readonly List<string> log = new();

    // Outside Play mode Unity refuses Destroy and warns about renderer.material. Any other error fails the test.
    void Note(string text, string trace, LogType type)
    {
        log.Add(text);
        if (type != LogType.Log && type != LogType.Warning && !text.Contains("Destroy may not be called from edit mode") &&
            !text.StartsWith("Instantiating material due to calling renderer.material")) errors.Add(text);
    }

    [SetUp] public void Open()
    {
        before = new HashSet<GameObject>(Object.FindObjectsByType<GameObject>());
        errors.Clear();
        log.Clear();
        Application.logMessageReceived += Note;
    }

    [TearDown] public void Close()
    {
        Application.logMessageReceived -= Note;
        Clear();
        RackBroadleafStem.surfaces.Clear();
        barks.Clear();
        Assert.That(errors, Is.Empty);
    }

    void Clear()
    {
        foreach (var made in Object.FindObjectsByType<GameObject>())
            if (made && !before.Contains(made) && !made.transform.parent) Object.DestroyImmediate(made);
    }

    static void Walk(Bridge bridge, Func<RackSession, Task> play) => Walk(bridge, (session, _) => play(session));

    static void Walk(Bridge bridge, Func<RackSession, RackStand, Task> play)
    {
        LogAssert.ignoreFailingMessages = true;     // Note decides which errors matter.
        if (!Camera.main) new GameObject("Eye", typeof(Camera)) { tag = "MainCamera" };
        var player = new GameObject("Walker", typeof(CharacterController), typeof(ForestPlayer)).GetComponent<ForestPlayer>();
        var art = new GameObject("Art", typeof(ForestTreeSpawner)).GetComponent<ForestTreeSpawner>();
        RackSession open = null;
        RackStand stand = null;
        RackSessionTests.Run(bridge, session => play(open, stand), plant: session =>
        {
            open = session;
            stand = new RackStand(session, art, Array.Empty<ResourceRequest>());
            return snapshot => Shown(stand.PlantRack(player, snapshot));
        }, here: true);
    }

    static IEnumerator<float> Shown(IEnumerator<float> rack)
    {
        while (true)
        {
            try { if (!rack.MoveNext()) yield break; }
            catch (Exception error) { Debug.LogException(error); throw; }
            yield return rack.Current;
        }
    }

    static Transform Root(JToken tree) => Object.FindObjectsByType<Transform>().Single(t => t.name == "Rack stem" &&
        Mathf.Abs(t.position.x - (float)tree["xM"]) < .001f && Mathf.Abs(t.position.z - (float)tree["zM"]) < .001f);

    static string ModelOf(Transform root)
    {
        var mesh = root.GetComponentsInChildren<MeshFilter>().First(f => !f.GetComponentInParent<LODGroup>() || f.sharedMesh).sharedMesh;
        return AssetDatabase.GetAssetPath(mesh);
    }

    // ---- Aiming ----

    // Without a GPU the walk cannot read its bark back and keeps the plain capsules. Give it the same bark
    // from the imported files, so that the colliders tested are the ones a player aims at.
    static void ReadBark()
    {
        foreach (string folder in new[] { "MixedWoodland", "OakBeechP5", "YoungTrees" })
        foreach (var stem in Resources.LoadAll<GameObject>(folder).Select(m => m.GetComponent<RackBroadleafStem>()).Where(s => s))
        foreach (string part in new[] { "Trunk", "Crown" })
        {
            var filter = stem.transform.Find(part).GetComponent<MeshFilter>();
            int slot = part == "Trunk" ? 0 : Array.FindIndex(filter.GetComponent<Renderer>().sharedMaterials, m => m.name.EndsWith("Bark"));
            if (slot >= 0) RackBroadleafStem.surfaces[(filter.sharedMesh, slot)] = Surface(filter.sharedMesh, slot);
        }
    }

    static (Vector3[] points, int[] indices) Surface(Mesh mesh, int slot)
    {
        using var data = MeshUtility.AcquireReadOnlyMeshData(mesh);
        var points = new Unity.Collections.NativeArray<Vector3>(mesh.vertexCount, Unity.Collections.Allocator.Temp);
        data[0].GetVertices(points);
        var indices = new Unity.Collections.NativeArray<int>((int)mesh.GetIndexCount(slot), Unity.Collections.Allocator.Temp);
        data[0].GetIndices(indices, slot);
        return (points.ToArray(), indices.ToArray());
    }

    readonly Dictionary<Mesh, RackPaintMarks.Bark> barks = new();

    static RackPaintMarks.Bark BarkOf(MeshFilter trunk)
    {
        string material = trunk.GetComponent<Renderer>().sharedMaterial.name;
        return new RackPaintMarks.Bark(Surface(trunk.sharedMesh, 0), RackPaintMarks.Pieced(material), RackPaintMarks.LowestLimb(material));
    }

    // Where the walk lays this mark on a tree, from its foot: the painted bark itself, or the usual height
    // on a model that keeps a plain capsule.
    List<Vector3> Stroke(Transform root, float dbh, string mark)
    {
        float height = mark == "HabitatTree" ? 1.5f : 2;
        var stem = root.GetComponentInChildren<RackBroadleafStem>();
        if (!stem) return Enumerable.Range(0, 12).Select(i => Quaternion.Euler(0, i * 30, 0) * Vector3.forward * dbh * .005f + Vector3.up * height).ToList();
        var trunk = stem.transform.Find("Trunk").GetComponent<MeshFilter>();
        if (!barks.TryGetValue(trunk.sharedMesh, out var bark)) barks.Add(trunk.sharedMesh, bark = BarkOf(trunk));
        var style = new MaterialPropertyBlock();
        trunk.GetComponent<Renderer>().GetPropertyBlock(style);
        float leaves = RackPaintMarks.LowestLeaf(root, root);
        if (float.IsFinite(leaves)) height = RackPaintMarks.ClearMark(height, leaves);
        var stroke = RackPaintMarks.Patch(bark, root.worldToLocalMatrix * trunk.transform.localToWorldMatrix, style.GetVector("_TreeData").x, height,
            dbh < 30 ? 3 : 4, mark == "PendingFell", out string unfit);
        Assert.That(stroke, Is.Not.Null, root.name + ": " + unfit);
        var points = stroke.vertices.ToList();
        Object.DestroyImmediate(stroke);
        return points;
    }

    // From how many of eight sides a player 1.8 m away who looks at this tree's paint has this tree in their sights.
    int SidesInReach(RackStand stand, Transform root, JToken tree, string mark = "HabitatTree")
    {
        // Outside Play mode the capsule that the bark replaces is not taken away.
        if (root.GetComponentInChildren<MeshCollider>() && root.TryGetComponent(out CapsuleCollider capsule)) Object.DestroyImmediate(capsule);
        Physics.SyncTransforms();
        var stroke = Stroke(root, (float)tree["dbhCm"], mark);
        float middle = (stroke.Min(p => p.y) + stroke.Max(p => p.y)) / 2;
        var eye = Camera.main.transform;
        // The eye is inside the walker's body, of the size it has in the walk. A look at a low mark must pass through it.
        var body = Object.FindAnyObjectByType<CharacterController>();
        (body.height, body.radius, body.center, body.skinWidth) = (1.8f, .3f, Vector3.up * .9f, .03f);
        int seen = 0;
        for (int side = 0; side < 8; side++)
        {
            var way = Quaternion.Euler(0, side * 45 + 10, 0) * Vector3.forward;
            eye.position = root.position + way * 1.8f + Vector3.up * 1.65f;
            // The painted bark that faces the player, near the middle of the stroke.
            var spot = stroke.OrderBy(p => (p - (way * 1.8f + Vector3.up * middle)).sqrMagnitude).First();
            eye.rotation = Quaternion.LookRotation(root.position + spot - eye.position);
            body.enabled = false;
            body.transform.position = eye.position + Vector3.down * 1.65f;
            body.enabled = true;
            Physics.SyncTransforms();
            if (stand.SightedTree == (string)tree["treeId"]) seen++;
        }
        return seen;
    }

    [Test]
    public void EverySpeciesStandsAsItselfAndTakesEveryMarkInTheWalk()
    {
        ReadBark();
        var bridge = Wood(Species, habitat: "sessile-oak");
        Walk(bridge, async (session, stand) =>
        {
            foreach (string species in Species)
            {
                var trees = bridge.Data["trees"].Where(t => (string)t["speciesId"] == species).ToList();
                foreach (var tree in trees)
                {
                    var root = Root(tree);
                    string model = ModelOf(root), id = (string)tree["treeId"];
                    bool living = (bool)tree["isLiving"], young = (float)tree["heightM"] < 4;
                    if (!living) Assert.That(model, Does.Contain(species is "sitka-spruce" or "scots-pine" ? "AgedWoodAndHedge" : "MixedWoodland/Models/broadleaf_snag"), id + " " + species);
                    else if (species == "sitka-spruce") Assert.That(model, Does.Contain(young ? "YoungTrees" : "Sitka"), id);
                    else
                    {
                        string name = species switch { "sessile-oak" => "oak", "beech" => "beech", "scots-pine" => "pine", "downy-birch" => "birch", _ => "alder" };
                        Assert.That(model.ToLowerInvariant(), Does.Contain(name).And.Not.Contain("sitka"), id + " is a " + species);
                    }
                    if (living && species != "sitka-spruce") Assert.That(root.GetComponentInChildren<RackBroadleafStem>(), Is.Not.Null, id + " is aimed at through its bark");
                }
                // One of each is marked in every way through the session. RackModelTests lays the paint.
                var marked = trees.First(t => (bool)t["isLiving"] && !(bool)t["inBuffer"] && (float)t["heightM"] > 10 && !(bool)t["habitatTree"] || species == "sessile-oak" && (bool)t["isLiving"] && !(bool)t["inBuffer"] && (float)t["heightM"] > 10);
                foreach (string mark in new[] { "CropTree", "PendingFell", "HabitatTree" })
                {
                    Assert.That(SidesInReach(stand, Root(marked), marked, mark), Is.EqualTo(8), species + " is aimed at where its " + mark + " paint goes");
                    if (RackSession.Mark(marked) == mark) continue;
                    session.Propose((string)marked["treeId"], mark);
                    await RackSessionTests.WaitFor(() => !session.Sending && !session.ReadingOwed);
                    Assert.That(bridge.MarkOf((string)marked["treeId"]), Is.EqualTo(mark));
                }
            }
        });
        string snags = log.First(l => l.StartsWith("CCF_RACK_BROADLEAF_FORMS"));
        Assert.That(snags, Does.Contain("OakHabitat=").And.Contain("BroadleafSnag"));
    }

    // One tree of every kind that can be met, well apart: Habitat or not, planted or not, on both sides of each
    // height at which a model changes. A living tree is at least 3.5 m tall in the engine (oak, beech and Sitka)
    // or 3 m (pine, birch and alder), and any of them can be marked Habitat.
    static Bridge Grove(IEnumerable<(string species, float height, bool planted, bool habitat)> kinds)
    {
        var bridge = Wood(Species, felled: false);
        var trees = new JArray();
        int n = 0;
        foreach (var (species, height, planted, habitat) in kinds)
        {
            trees.Add(JObject.FromObject(new {
                treeId = (planted ? "PL-" : "MA-A-") + n.ToString("0000"), areaId = "MA-A", rackIndex = 0, inBuffer = false, speciesId = species,
                xM = 2 + 4 * (n % 10), yM = 0, zM = 2 + 4 * (n / 10), heightM = height, dbhCm = 1.5f * height, crownRadiusM = .35 + .09 * height, isLiving = true,
                cropTree = false, habitatTree = habitat, pendingFell = false, approvedFell = false
            }));
            n++;
        }
        bridge.Data["trees"] = trees;
        return bridge;
    }

    [Test]
    public void ALivingHabitatOakBeechOrPineHasItsHabitatModelAtEveryHeightAndOriginAndCanBeAimedAt()
    {
        ReadBark();
        var kinds = from species in Others from height in new[] { 3.5f, 3.99f, 4, 5, 8, 11.99f, 12, 20 } from planted in new[] { false, true } from habitat in new[] { false, true }
                    select (species, height, planted, habitat);
        var bridge = Grove(kinds);
        var wrong = new List<string>();
        Walk(bridge, (session, stand) =>
        {
            foreach (var tree in bridge.Data["trees"])
            {
                var root = Root(tree);
                string species = (string)tree["speciesId"], model = ModelOf(root), id = (string)tree["treeId"];
                float height = (float)tree["heightM"];
                bool planted = id.StartsWith("PL-"), habitat = (bool)tree["habitatTree"], sapling = height < 4, young = height < 12;
                string own = species switch { "sessile-oak" => "Oak", "beech" => "Beech", "scots-pine" => "Pine", "downy-birch" => "Birch", _ => "Alder" };
                bool oakOrBeech = own is "Oak" or "Beech";
                string expected =
                    habitat && (oakOrBeech || own == "Pine") ? $"MixedWoodland/{own}Habitat" :
                    sapling ? $"YoungTrees/{own}Sapling" :
                    oakOrBeech && young ? $"YoungTrees/{own}Pole" :
                    oakOrBeech && planted ? null :                      // The older display, which only the walk's scene holds.
                    oakOrBeech ? $"OakBeechP5/{own}" :
                    $"MixedWoodland/{own}";
                string what = FormattableString.Invariant($"{(planted ? "planted " : "")}{(habitat ? "Habitat " : "")}{species} {height} m");
                bool right = expected == null
                    ? !model.Contains("MixedWoodland") && !model.Contains("OakBeechP5") && !model.Contains("YoungTrees")
                    : Resources.LoadAll<GameObject>(expected.Split('/')[0]).Any(m => (expected.Split('/')[0] + "/" + m.name).StartsWith(expected) &&
                        !(m.name.EndsWith("Habitat") && !expected.EndsWith("Habitat")) &&
                        AssetDatabase.GetAssetPath(m.GetComponentsInChildren<MeshFilter>()[0].sharedMesh) == model);
                if (!right) wrong.Add($"{what}: {model}, not {expected ?? "the planted display"}");
                int sides = SidesInReach(stand, root, tree);
                if (sides < 8) wrong.Add($"{what}: aimed at from {sides} of 8 sides");
            }
            return Task.CompletedTask;
        });
        Assert.That(wrong, Is.Empty, string.Join("\n", wrong));
    }

    // The aiming test above must fail when nothing can be hit.
    [Test]
    public void ATreeWhoseBarkTheLookPassesThroughIsNotInReach()
    {
        ReadBark();
        var bridge = Grove(from species in Others from habitat in new[] { false, true } select (species, 9f, false, habitat));
        Walk(bridge, (session, stand) =>
        {
            foreach (var tree in bridge.Data["trees"])
            {
                var root = Root(tree);
                Assert.That(SidesInReach(stand, root, tree), Is.EqualTo(8));
                foreach (var collider in root.GetComponentsInChildren<Collider>()) collider.gameObject.layer = LayerMask.NameToLayer("Ignore Raycast");
                Assert.That(SidesInReach(stand, root, tree), Is.Zero, "nothing left to hit");
            }
            return Task.CompletedTask;
        });
    }

    // Scenery is never aimed at, walked into or counted.
    [Test]
    public void ThePropsOfAMixedWoodHaveNoCollidersAndNoPureSitkaStandHasAny()
    {
        var names = new[] { "Rack brash", "Entry gate", "Timber stack" };
        Walk(Wood(Species), session =>
        {
            foreach (string name in names)
            {
                var prop = GameObject.Find(name);
                Assert.That(prop, Is.Not.Null, name);
                Assert.That(prop.GetComponentsInChildren<Collider>(true), Is.Empty, name);
            }
            return Task.CompletedTask;
        });
        Assert.That(log.Count(l => l.StartsWith("CCF_RACK_MIXED_FLORA")), Is.EqualTo(1));
        Clear();
        log.Clear();
        Walk(Wood(Others, felled: false), session =>
        {
            Assert.That(GameObject.Find("Entry gate"), Is.Not.Null);
            Assert.That(GameObject.Find("Timber stack"), Is.Null, "nothing was felled");
            Assert.That(GameObject.Find("Rack brash"), Is.Null, "nothing was felled");
            return Task.CompletedTask;
        });
        Clear();
        log.Clear();
        Walk(Wood(new[] { "sitka-spruce" }), session =>
        {
            foreach (string name in names) Assert.That(GameObject.Find(name), Is.Null, name);
            return Task.CompletedTask;
        });
        Assert.That(log.Where(l => l.StartsWith("CCF_RACK_MIXED") || l.StartsWith("CCF_RACK_BRASH") || l.StartsWith("CCF_RACK_GATE")), Is.Empty);
        Assert.That(log.Single(l => l.StartsWith("CCF_RACK_LOGS")), Does.Contain("broadleaf=0"));
    }

    // ---- Where the scenery stands ----

    static readonly Rect Area = new(0, 0, 44, 48), Rack = new(4, 0, 18, 48);
    static readonly Vector2 Start = new(13, 24);

    sealed class Place
    {
        public List<Trunk> Trunks;
        public List<Cut> Cuts;
        public RackRelief Relief;
        public RackSightline Line;
        public float Gate;
        public RackCanopy Canopy;
    }

    // Trees everywhere, as in a real Scenario 2 rack: no lane is left open between them.
    static Place Stand(float years = 1, bool walked = true, params string[] species)
    {
        if (species.Length == 0) species = Others;
        var random = new System.Random(3);
        var place = new Place { Trunks = new(), Cuts = new() };
        int n = 0;
        for (float x = 1.4f; x < 43; x += 2.2f)
        for (float z = 1.4f; z < 47; z += 2.2f, n++)
        {
            var p = new Vector3(x + .7f * (float)random.NextDouble(), 0, z + .7f * (float)random.NextDouble());
            string kind = species[(n + (int)(z / 9)) % species.Length];
            if (n % 5 == 0) place.Cuts.Add(new Cut(p, 14 + n % 20, years, kind == "sitka-spruce", walked));
            else place.Trunks.Add(new Trunk(p, 14 + n % 20, 1.05f, n % 17 != 4, kind == "sitka-spruce", kind));
        }
        var ground = new GameObject("test floor").transform;
        ground.position = new Vector3(Area.center.x, -.5f, Area.center.y);
        ground.localScale = new Vector3(Area.width, 1, Area.height);
        place.Relief = new RackRelief(ground, place.Trunks.Select(t => (t.position, t.dbh)).ToList(),
            Resources.Load<GameObject>("Woodland/ForestFloor").GetComponent<WoodlandFloor>().relief);
        place.Gate = RackHarvestDressing.GateX(Area, Rack, place.Trunks.Select(t => (t.position, t.dbh)));
        place.Line = new RackSightline(place.Relief, Rack, place.Gate);
        place.Canopy = new RackCanopy(Area, place.Trunks.Where(t => t.living).Select(t => (t.position, t.crown)));
        return place;
    }

    static List<RackHarvestDressing.Mat> Mats(Place p) => RackHarvestDressing.Mats("MA-A", Area, p.Relief, p.Line, p.Trunks, p.Cuts, Start);

    static void OffTheLine(Vector2 p, float margin, string what)
    {
        Assert.That(Mathf.Abs(p.x - Rack.center.x), Is.GreaterThan(RackSightline.HalfWidth + margin), what + " in the open strip at " + p);
        Assert.That(Area.Contains(p), Is.True, what + " outside the stand at " + p);
    }

    static (Vector3[] points, int count) Points(string resource)
    {
        var mesh = Resources.Load<GameObject>(resource).GetComponentInChildren<MeshFilter>().sharedMesh;
        using var data = MeshUtility.AcquireReadOnlyMeshData(mesh);
        var points = new Unity.Collections.NativeArray<Vector3>(mesh.vertexCount, Unity.Collections.Allocator.Temp);
        data[0].GetVertices(points);
        return (points.ToArray(), points.Length);
    }

    [Test]
    public void BrashLiesOnlyByFreshStumpsOfThisRackAndKeepsTheRackOpen()
    {
        var wood = Stand();
        var mats = Mats(wood);
        Assert.That(mats.Count, Is.InRange(6, RackHarvestDressing.MostMats));
        var sources = new[] { "BrashMatA", "BrashMatB" }.Select(name => Resources.Load<GameObject>("MixedWoodland/" + name).GetComponentInChildren<MeshFilter>().sharedMesh).ToArray();
        foreach (var mat in mats)
            Assert.That(wood.Cuts.Min(c => RackUndergrowthSites.Flat(c.position, mat.position.x, mat.position.y)), Is.LessThan(2.7f), "beside a stump");
        var mesh = RackHarvestDressing.Build(mats, sources, wood.Relief);
        foreach (var p in mesh.vertices)
        {
            OffTheLine(new Vector2(p.x, p.z), 0, "brash");
            float above = p.y - wood.Relief.Height(p.x, p.z);
            Assert.That(above, Is.InRange(-.25f, .3f), "low enough to step over, and on the floor");
        }
        Object.DestroyImmediate(mesh);
        // Every mat touches the floor.
        foreach (var mat in mats)
        {
            var one = RackHarvestDressing.Build(new() { mat }, sources, wood.Relief);
            Assert.That(one.vertices.Count(p => p.y < wood.Relief.Height(p.x, p.z)), Is.GreaterThan(10));
            Assert.That(one.vertices.Max(p => p.y - wood.Relief.Height(p.x, p.z)), Is.InRange(.04f, .16f), "a low heap");
            // The square ends and sides of the delivered slab are under the floor.
            var flat = sources[mat.second ? 1 : 0].bounds;
            foreach (var (along, across) in new[] { (flat.extents.x, 0f), (-flat.extents.x, 0), (0, flat.extents.z), (0, -flat.extents.z), (flat.extents.x, flat.extents.z) })
                Assert.That(RackHarvestDressing.Sink(mat, along, across, false), Is.GreaterThan(.151f), "no rug edge");
            Object.DestroyImmediate(one);
        }
        Assert.That(Mats(wood), Is.EqualTo(mats), "the same every time");
        wood.Cuts.Reverse();
        Assert.That(Mats(wood), Is.EqualTo(mats), "whatever order the engine sends the stumps in");

        Assert.That(Mats(Stand(years: 0)), Is.EqualTo(mats), "felled this year");
        Assert.That(Mats(Stand(years: 2)), Is.EqualTo(mats), "two years ago");
        Assert.That(Mats(Stand(years: 3)), Is.Empty, "old stumps");
        Assert.That(Mats(Stand(years: -1)), Is.Empty, "a stump dated after the year of the stand");
        Assert.That(Mats(Stand(walked: false)), Is.Empty, "stumps of the buffer");
        wood.Cuts.Clear();
        Assert.That(Mats(wood), Is.Empty, "no stumps");
    }

    [Test]
    public void TheStackFollowsFreshStumpsAndStandsOutsideTheGate()
    {
        static List<Cut> Cuts(float dbh, float years, bool walked = true) => Enumerable.Range(0, 5).Select(i => new Cut(Vector3.right * i, dbh, years, true, walked)).ToList();
        Assert.That(RackHarvestDressing.Stack(RackHarvestDressing.Fresh(Cuts(30, 1))), Is.EqualTo("StackLarge"));
        Assert.That(RackHarvestDressing.Stack(RackHarvestDressing.Fresh(Cuts(12, 2))), Is.EqualTo("StackSmall"));
        Assert.That(RackHarvestDressing.Stack(RackHarvestDressing.Fresh(Cuts(30, 0))), Is.EqualTo("StackLarge"));
        Assert.That(RackHarvestDressing.Stack(RackHarvestDressing.Fresh(Cuts(30, 3))), Is.Null, "felled too long ago");
        Assert.That(RackHarvestDressing.Stack(RackHarvestDressing.Fresh(Cuts(30, -1))), Is.Null, "dated after the year of the stand");
        Assert.That(RackHarvestDressing.Stack(RackHarvestDressing.Fresh(Cuts(30, 1, false))), Is.Null, "not this rack");
        Assert.That(RackHarvestDressing.Stack(new List<Cut>()), Is.Null);

        var wood = Stand();
        float gate = RackHarvestDressing.GateX(Area, Rack, wood.Trunks.Select(t => (t.position, t.dbh)));
        Assert.That(gate, Is.EqualTo(RackHarvestDressing.GateX(Area, Rack, wood.Trunks.Select(t => (t.position, t.dbh)))));
        Assert.That(Mathf.Abs(gate - Rack.center.x), Is.LessThanOrEqualTo(3.01f), "at the end of the walked rack");
        var stack = RackHarvestDressing.StackPlace(Area, gate);
        foreach (string model in new[] { "StackLarge", "StackSmall" })
        {
            var points = Points("MixedWoodland/" + model).points.Select(p => stack + Quaternion.Euler(0, 6, 0) * p).ToArray();
            Assert.That(points.Max(p => p.z), Is.LessThan(Area.yMin - 1.4f), model + " is outside the bank");
            Assert.That(points.Min(p => p.y) - RackHedge.PastureHeight, Is.InRange(-.06f, 0), model + " stands on the pasture");
        }
    }

    [Test]
    public void TheGateStandsOnTheFloorInAnOpeningOfTheBank()
    {
        var wood = Stand();
        float x = RackHarvestDressing.GateX(Area, Rack, wood.Trunks.Select(t => (t.position, t.dbh)));
        var place = RackHarvestDressing.GatePlace(Area, x, wood.Relief);
        var points = Points("MixedWoodland/EntryGate").points;
        float middle = (points.Min(p => p.x) + points.Max(p => p.x)) / 2;
        foreach (var p in points.Select(p => p + place - Vector3.right * middle))
        {
            Assert.That(Mathf.Abs(p.x - x), Is.LessThan(RackHedge.GateHalfWidth + .1f), "narrower than its opening");
            if (p.y < place.y - .012f) Assert.That(wood.Relief.Height(p.x, p.z), Is.GreaterThan(p.y), "a post hangs in the air at " + p);
        }
        // The bank lies under the turf in the opening, and is whole a little further on.
        var side = RackHedge.Sides(Area)[0];
        var parts = Resources.Load<GameObject>("AgedWood/HedgeBank").GetComponentsInChildren<MeshFilter>().Select(p => p.sharedMesh).ToArray();
        var opened = RackHedge.Opened(side, wood.Relief, parts, x - side.corner.x).SelectMany(run => run.mesh.vertices).ToList();
        Assert.That(opened.Where(p => Mathf.Abs(p.x - x) < RackHedge.GateHalfWidth - .05f && p.y > RackHedge.PastureHeight), Is.Empty, "the opening is clear");
        Assert.That(opened.Where(p => Mathf.Abs(p.x - x) is > 4 and < 6).Max(p => p.y), Is.GreaterThan(1), "and the hedge stands beside it");
    }

    [Test]
    public void LogsAmongBroadleavesAreBroadleafAndKeepOffTheRack()
    {
        var wood = Stand(6);
        Assert.That(wood.Relief.HasRacks, Is.False, "trees throughout, as in a real mixed rack");
        Assert.That(RackFallenLogs.Choose("MA-A", Area, wood.Relief, wood.Trunks, wood.Cuts, true, Start), Is.Empty, "without a known rack line there are none");
        List<RackFallenLogs.Log> Lay() => RackFallenLogs.Choose("MA-A", Area, wood.Relief, wood.Trunks, wood.Cuts, true, Start, wood.Line);
        var logs = Lay();
        Assert.That(logs.Count(l => l.broadleaf), Is.GreaterThan(0));
        foreach (var log in logs)
        {
            var near = RackUndergrowthSites.Nearest(log.position.x, log.position.z, wood.Trunks).Value;
            Assert.That(log.broadleaf, Is.EqualTo(RackUndergrowthSites.Broadleaf(near.species)), "a log of what stands beside it");
            var shape = Points(log.broadleaf ? "MixedWoodland/BroadleafLog" : "AgedWood/LogMossy").points;
            var at = Matrix4x4.TRS(log.position, log.rotation, Vector3.one * log.scale);
            foreach (var p in shape.Select(at.MultiplyPoint3x4)) OffTheLine(new Vector2(p.x, p.z), 0, "a log");
            for (int i = -10; i <= 10; i++)
            {
                var under = log.Under(i / 10f);
                Assert.That(wood.Relief.Height(under.x, under.z) - under.y, Is.InRange(0, .2f), "floating or sunk at " + under);
            }
        }
        // Over several stands, some logs would lie across the open strip if it were left out, and none do.
        var elsewhere = new RackSightline(wood.Relief, new Rect(500, 0, 20, 80));
        int across = 0;
        foreach (string stand in Enumerable.Range(1, 12).Select(i => "stand " + i))
        {
            across += RackFallenLogs.Choose(stand, Area, wood.Relief, wood.Trunks, wood.Cuts, true, Start, elsewhere).Count(log => Reaches(log, RackSightline.HalfWidth));
            foreach (var log in RackFallenLogs.Choose(stand, Area, wood.Relief, wood.Trunks, wood.Cuts, true, Start, wood.Line))
                Assert.That(Reaches(log, RackSightline.HalfWidth), Is.False, stand + ": a log lies in the open strip at " + log.position);
        }
        TestContext.WriteLine($"LOGS across the strip if it is left out: {across}");
        Assert.That(across, Is.GreaterThan(0), "the stands above put the strip to the test");
        bool Reaches(RackFallenLogs.Log log, float strip) => Points(log.broadleaf ? "MixedWoodland/BroadleafLog" : "AgedWood/LogMossy").points
            .Any(p => Mathf.Abs((Matrix4x4.TRS(log.position, log.rotation, Vector3.one * log.scale).MultiplyPoint3x4(p)).x - Rack.center.x) < strip);
        Assert.That(Lay().Select(l => (l.position, l.rotation, l.scale, l.broadleaf)), Is.EqualTo(logs.Select(l => (l.position, l.rotation, l.scale, l.broadleaf))));
    }

    static (List<Site> trees, List<Site> flowers) Flora(Place wood, bool bracken = false)
    {
        var trees = RackMixedFlora.Trees("MA-A", Area, wood.Relief, wood.Line, wood.Canopy, wood.Trunks, wood.Cuts);
        return (trees, RackMixedFlora.Flowers("MA-A", Area, wood.Relief, wood.Line, wood.Canopy, wood.Trunks, wood.Cuts, trees, bracken));
    }

    [Test]
    public void UnderstoreyAndFlowersStandInLightMixedPlacesOffTheRack()
    {
        var wood = Stand();
        var (trees, flowers) = Flora(wood);
        TestContext.WriteLine(string.Join(" ", trees.Concat(flowers).GroupBy(s => s.kind).Select(g => g.Key + "=" + g.Count())));
        Assert.That(trees.Count, Is.InRange(3, RackMixedFlora.MostTrees));
        Assert.That(flowers.Count, Is.InRange(20, RackMixedFlora.MostFlowers));
        Assert.That(trees.Select(t => t.kind), Is.All.InRange(Kind.Hazel, Kind.Rowan));
        Assert.That(flowers.Select(t => t.kind), Is.All.InRange(Kind.BucklerFern, Kind.Bilberry));
        foreach (var site in trees.Concat(flowers))
        {
            var p = new Vector2(site.position.x, site.position.z);
            OffTheLine(p, site.Reach - .001f, site.kind.ToString());
            Assert.That(wood.Canopy.Light(p.x, p.y), Is.GreaterThanOrEqualTo(trees.Contains(site) ? RackMixedFlora.TreeLight : RackMixedFlora.FlowerLight));
            Assert.That(p.y < Rack.yMin + 8 && Mathf.Abs(p.x - wood.Gate) < 1.4f + site.Reach - .001f, Is.False, site.kind + " stands in front of the gate at " + p);
            Assert.That(RackMixedFlora.Round(p.x, p.y, wood.Trunks).mixed, Is.GreaterThanOrEqualTo(RackMixedFlora.LeastMixed));
            Assert.That(wood.Trunks.Min(t => RackUndergrowthSites.Flat(t.position, p.x, p.y)), Is.GreaterThan(.2f));
            // No foot hangs in the air: the whole of it lies under the drawn floor.
            for (int i = 0; i < 12; i++)
            {
                var rim = site.position + site.rotation * (Quaternion.Euler(0, i * 30, 0) * Vector3.forward * site.Foot + Vector3.down * site.Skirt);
                Assert.That(wood.Relief.Height(rim.x, rim.z), Is.GreaterThan(rim.y), site.kind + " floats at " + rim);
            }
        }
        var again = Flora(wood);
        Assert.That(again.trees.Concat(again.flowers), Is.EqualTo(trees.Concat(flowers)), "the same every time");
        Assert.That(Flora(wood, true).flowers.Select(s => s.kind), Has.None.EqualTo(Kind.BucklerFern), "only the engine's own bracken is shown as bracken");
    }

    [Test]
    public void APureSitkaStandGrowsNoneOfIt()
    {
        var (trees, flowers) = Flora(Stand(1, true, "sitka-spruce"));
        Assert.That(trees, Is.Empty);
        Assert.That(flowers, Is.Empty);
        // One oak in a Sitka stand brings flowers to nowhere but its own surroundings.
        var wood = Stand(1, true, "sitka-spruce");
        wood.Trunks.Add(new Trunk(new Vector3(30, 0, 30), 40, 1, true, false, "sessile-oak"));
        foreach (var site in Flora(wood).flowers) Assert.That(RackUndergrowthSites.Flat(site.position, 30, 30), Is.LessThan(RackMixedFlora.NeighbourM));
    }

    // ---- What the models are made of ----

    static IEnumerable<GameObject> Models() => Resources.LoadAll<GameObject>("MixedWoodland");

    [Test]
    public void EveryMixedWoodlandMaterialIsMatteAndHasAPassForTheWalksShading()
    {
        var models = Models().ToList();
        Assert.That(models.Count, Is.EqualTo(41));
        Assert.That(models.SelectMany(m => m.GetComponentsInChildren<Collider>(true)), Is.Empty, "no model brings a collider");
        var materials = models.SelectMany(m => m.GetComponentsInChildren<Renderer>()).SelectMany(r => r.sharedMaterials).Distinct().ToList();
        Assert.That(materials, Has.None.Null);
        foreach (var material in materials)
        {
            Assert.That(material.shader.name, Is.EqualTo("CCF/Woodland/Spruce"), "no metal in this shader");
            foreach (string pass in new[] { "DepthOnly", "DepthNormals", "ShadowCaster" }) Assert.That(material.FindPass(pass), Is.GreaterThanOrEqualTo(0), material.name + " " + pass);
            Assert.That(material.GetTexture("_BumpMap"), Is.Not.Null, material.name);
            bool leaf = material.IsKeywordEnabled("_ALPHATEST_ON");
            if (leaf)
            {
                // The brash atlas has a pale ground just under .5, which must not show.
                float cutoff = material.name == "RackBrashFoliage" ? .65f : .5f;
                Assert.That(material.GetFloat("_Cutoff"), Is.EqualTo(cutoff), material.name);
                var importer = (TextureImporter)AssetImporter.GetAtPath(AssetDatabase.GetAssetPath(material.GetTexture("_BaseMap")));
                Assert.That(importer.mipMapsPreserveCoverage, Is.True, material.name + " keeps its leaves far away");
                Assert.That(importer.alphaTestReferenceValue, Is.EqualTo(cutoff), material.name);
            }
            // The mean roughness the shader ends up with, from the texture's own bytes.
            var map = new Texture2D(2, 2, TextureFormat.RGBA32, false, true);
            map.LoadImage(System.IO.File.ReadAllBytes(AssetDatabase.GetAssetPath(material.GetTexture("_Roughness"))));
            var pixels = map.GetPixels32(0);
            float sum = 0;
            int n = 0;
            for (int i = 0; i < pixels.Length; i += 97, n++) sum += pixels[i].g / 255f;
            Object.DestroyImmediate(map);
            float rough = 1 - material.GetFloat("_Smoothness") * (1 - sum / n);
            Assert.That(rough, Is.InRange(.845f, .965f), material.name);
        }
    }

    // None of the delivered maps is stored twice, and none comes near the limit for one file.
    [Test]
    public void NoTextureIsStoredTwice()
    {
        var files = System.IO.Directory.GetFiles(Mixed, "*", System.IO.SearchOption.AllDirectories).Where(f => !f.EndsWith(".meta")).ToList();
        Assert.That(files.Max(f => new System.IO.FileInfo(f).Length), Is.LessThan(10_000_000));
        using var hash = System.Security.Cryptography.SHA256.Create();
        var twice = files.GroupBy(f => Convert.ToBase64String(hash.ComputeHash(System.IO.File.ReadAllBytes(f)))).Where(g => g.Count() > 1).Select(g => string.Join(" = ", g));
        Assert.That(twice, Is.Empty);
    }
}
