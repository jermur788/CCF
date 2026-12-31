using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;
using Bridge = RackSessionTests.Bridge;
using Object = UnityEngine.Object;

// Read rival colours and positions from the actual ring mesh after bridge confirmations.
public sealed class RackStandTests
{
    // Crop Trees A, B and C with room between them, each with its own ranked competitors around it.
    static readonly Dictionary<string, Vector2> Places = new() {
        ["A"] = new(4, 4), ["B"] = new(15, 4), ["C"] = new(10, 16)
    };
    static readonly string[] AllOfA = { "a1", "a2", "a3", "a4", "a5" }, AllOfB = { "b1", "b2", "b3", "b4", "b5" };
    const float Crown = 1.6f, Girth = 20;

    static Vector2 Place(string id)
    {
        var crop = Places[id.Substring(0, 1).ToUpperInvariant()];
        if (id.Length == 1) return crop;
        float angle = 2 * Mathf.PI * int.Parse(id.Substring(1)) / 5;
        return crop + new Vector2(Mathf.Cos(angle), Mathf.Sin(angle)) * 2.6f;
    }

    static Bridge Woodland(params string[] cropTrees)
    {
        var ids = Places.Keys.SelectMany(crop => Enumerable.Range(0, 6).Select(i => i == 0 ? crop : crop.ToLowerInvariant() + i));
        var bridge = new Bridge { Live = true, Ranking = new JObject() };
        bridge.Data["trees"] = new JArray(ids.Select(id => JObject.FromObject(new {
            treeId = id, areaId = "MA-A", rackIndex = 0, inBuffer = false, speciesId = "sitka-spruce", sitkaVisualForm = "CropInterior",
            xM = Place(id).x, yM = 0, zM = Place(id).y, heightM = 17, dbhCm = Girth, crownRadiusM = Crown, isLiving = true,
            cropTree = cropTrees.Contains(id), habitatTree = false, pendingFell = false, approvedFell = false
        })));
        bridge.Data["stand"]["year"] = 6;
        bridge.Data["rack"]["areaId"] = "MA-A";
        bridge.Data["plantedSaplings"] = new JArray();
        bridge.Data["stumps"] = new JArray();
        foreach (string crop in Places.Keys)
            bridge.Ranking[crop] = new JArray(Enumerable.Range(1, 5).Select(i => JObject.FromObject(new { treeId = crop.ToLowerInvariant() + i, rank = i })));
        if (cropTrees.Length > 0) bridge.Data["rivalsOf"] = new JObject(bridge.Ranking.Properties().Where(p => cropTrees.Contains(p.Name)));
        return bridge;
    }

    internal sealed class Screen : IRackHudView
    {
        public RackHudState State;
        public event Action<RackCommand> Command { add { } remove { } }
        public void Show(bool visible) { }
        public bool ContainsPointer(Vector2 screenPosition) => false;
        public void Render(in RackHudState state) => State = state;
    }

    // One open walk, as the player sees it.
    sealed class Walk
    {
        public RackSession Session;
        public RackStand Stand;
        readonly Screen screen = new();
        readonly RackDisplay display = new();
        public RackCounts Draft => screen.State.Draft;

        public async Task Mark(string id, string mark)
        {
            Session.Propose(id, mark);
            await Settled();
        }

        public async Task Undo()
        {
            Session.Undo();
            await Settled();
        }

        // Answered, and the ranked lists read again.
        public Task Settled() => RackSessionTests.WaitFor(() => !Session.Sending && !Session.ReadingOwed);

        public void Click(string crop) => Assert.That(Stand.ClickedCrop(crop), Is.True, "a Crop Tree click is consumed without spraying");

        public void Shows(string clicked, params string[] competitors)
        {
            var eye = Camera.main.transform;
            eye.position = new Vector3(9.5f, 3, 24);
            eye.rotation = Quaternion.LookRotation(Vector3.back);
            Stand.UpdateHud(screen, true, display);
            if (clicked != null)
            {
                Assert.That(screen.State.LensCrop, Is.EqualTo(clicked));
                Assert.That(Ringed(), Is.EquivalentTo(competitors));
                Assert.That(Stand.Escape(display), Is.False, "no panel to close");
                return;
            }
            Assert.That(Ringed(), Is.Empty, "the distant floor stays quiet");
            if (competitors.Length == 0) return;
            if (display.Lens(screen.State.Step) == RackLens.Off) Stand.CycleLens(display);
            foreach (var group in competitors.GroupBy(id => id.Substring(0, 1).ToUpperInvariant()))
            {
                var p = Place(group.Key);
                eye.position = new Vector3(p.x, 2, p.y + 4.5f);
                Stand.Look(group.Key);
                Stand.UpdateHud(screen, true, display);
                Assert.That(screen.State.Lens, Is.EqualTo(RackLens.On));
                Assert.That(Ringed(), Is.EquivalentTo(group), "only the faced group gets rings");
            }
        }

        public void CompareWithoutLens()
        {
            var eye = Camera.main.transform;
            eye.position = new Vector3(4, 2, 7);
            eye.rotation = Quaternion.LookRotation(Vector3.back);
            Stand.UpdateHud(screen, true, display);
            Assert.That(Ringed(), Is.Empty);
            for (int click = 0; click < 2; click++)
            {
                Click("A");
                Stand.UpdateHud(screen, true, display);
                Assert.That(screen.State.Lens, Is.EqualTo(RackLens.Off));
                Assert.That(Ringed(), Is.EquivalentTo(AllOfA));
                Assert.That(Stand.Escape(display), Is.False);
            }
            eye.position += Vector3.forward * 26;
            Stand.UpdateHud(screen, true, display);
            Assert.That(Ringed(), Is.Empty);
        }

        public void CheckOneGroup()
        {
            var eye = Camera.main.transform;
            eye.position = new Vector3(4, 2, 7);
            eye.rotation = Quaternion.LookRotation(Vector3.back);
            Stand.CycleLens(display);
            Stand.UpdateHud(screen, true, display);
            Assert.That(Ringed(), Is.Empty, "free cursor and no inspection");
            Stand.InspectAimed("A");
            Stand.UpdateHud(screen, true, display);
            Assert.That(Ringed(), Is.EquivalentTo(AllOfA));
            Stand.CycleLens(display);
            Stand.UpdateHud(screen, true, display);
            Assert.That(Ringed(), Is.Empty);
        }

        public void CheckRefocus(bool inspect)
        {
            var eye = Camera.main.transform;
            eye.position = new Vector3(4, 2, 7);
            eye.rotation = Quaternion.LookRotation(Vector3.back);
            Stand.CycleLens(display);
            Click("A");
            Stand.UpdateHud(screen, true, display);
            Assert.That(Ringed(), Is.EquivalentTo(AllOfA));
            eye.rotation = Quaternion.LookRotation(Vector3.forward);
            Stand.UpdateHud(screen, true, display);
            Assert.That(Ringed(), Is.EquivalentTo(AllOfA), "circling keeps the comparison");
            void Select(string id)
            {
                if (inspect) Stand.InspectAimed(id);
                else Assert.That(Stand.ClickedCrop(id), Is.False);
                Stand.UpdateHud(screen, true, display);
            }
            Select("a1");
            Assert.That(Ringed(), Is.EquivalentTo(AllOfA), "a ranked rival belongs to the group");
            eye.rotation = Quaternion.LookRotation(Vector3.back);
            Select("b1");
            Stand.UpdateHud(screen, true, display);
            Assert.That(Ringed(), Is.Empty, "the old crop is still in the facing cone");
            Assert.That(screen.State.LensCrop, Is.Null);
            Click("A");
            Stand.UpdateHud(screen, true, display);
            Assert.That(Ringed(), Is.EquivalentTo(AllOfA), "explicitly selecting the crop restores it");
        }

        // The trees with a line of a competitor's colour, for their rank, along the edge of their crown.
        string[] Ringed()
        {
            var rings = GameObject.Find("Tutorial base rings");
            if (!rings.GetComponent<MeshRenderer>().enabled) return Array.Empty<string>();
            var mesh = rings.GetComponent<MeshFilter>().sharedMesh;
            var points = mesh.vertices;
            var colours = mesh.colors;
            bool Has(string id)
            {
                var at = Place(id);
                var ink = RackStand.VertexColour(RackStand.RingTint(RingKind.Competitor, int.Parse(id.Substring(1)), false), QualitySettings.activeColorSpace);
                ink.a *= .79f;
                float radius = Crown + (screen.State.Lens == RackLens.On && Session.Candidates.Crop(id) ? 2 * RackRings.Apart : 0);
                return points.Where((p, i) => Mathf.Abs(Vector2.Distance(new Vector2(p.x, p.z), at) - radius) < .01f &&
                    ((Vector4)(colours[i] - ink)).magnitude < .02f).Count() > 40;
            }
            return Places.Keys.SelectMany(crop => Enumerable.Range(1, 5).Select(i => crop.ToLowerInvariant() + i)).Where(Has).ToArray();
        }
    }

    HashSet<GameObject> before;
    readonly List<string> errors = new();
    string spacing;

    // Outside Play mode Unity refuses Destroy and warns about renderer.material. Nothing here depends on
    // either; any other error still fails the test.
    void Note(string text, string trace, LogType type)
    {
        if (type != LogType.Log && type != LogType.Warning && !text.StartsWith("Destroy may not be called from edit mode") &&
            !text.StartsWith("Instantiating material due to calling renderer.material")) errors.Add(text);
    }

    [SetUp] public void Open()
    {
        before = new HashSet<GameObject>(Object.FindObjectsByType<GameObject>());
        errors.Clear();
        spacing = PlayerPrefs.GetString(RackSpacing.Key, "");
        Application.logMessageReceived += Note;
    }

    [TearDown] public void Close()
    {
        Application.logMessageReceived -= Note;
        PlayerPrefs.SetString(RackSpacing.Key, spacing);
        foreach (var made in Object.FindObjectsByType<GameObject>())
            if (made && !before.Contains(made) && !made.transform.parent) Object.DestroyImmediate(made);
        Assert.That(errors, Is.Empty);
    }

    static void Run(Bridge bridge, Func<Walk, Task> play)
    {
        LogAssert.ignoreFailingMessages = true;     // Note decides which errors matter.
        var walk = new Walk();
        if (!Camera.main) new GameObject("Eye", typeof(Camera)) { tag = "MainCamera" };
        var player = new GameObject("Walker", typeof(CharacterController), typeof(ForestPlayer)).GetComponent<ForestPlayer>();
        var art = new GameObject("Art", typeof(ForestTreeSpawner)).GetComponent<ForestTreeSpawner>();
        RackSessionTests.Run(bridge, session => play(walk), plant: session =>
        {
            walk.Session = session;
            walk.Stand = new RackStand(session, art, Array.Empty<ResourceRequest>());
            return snapshot => Planted(walk.Stand.PlantRack(player, snapshot));
        }, here: true);
    }

    // The session keeps a planting error to itself, so show it here.
    static IEnumerator<float> Planted(IEnumerator<float> rack)
    {
        while (true)
        {
            try { if (!rack.MoveNext()) yield break; }
            catch (Exception error) { Debug.LogException(error); throw; }
            yield return rack.Current;
        }
    }

    [Test]
    public void TabletReceivesPlantedAndPlannedPositionsWithoutAddingTrunkTargets()
    {
        var bridge = Woodland();
        bridge.Data["objective"] = null;
        bridge.Data["plantedSaplings"] = JArray.Parse(@"[{id:'S1', species:'SessileOak', xM:7, zM:11,
            heightM:1, hasShelter:false, shelterActive:false}]");
        bridge.Data["plannedPlanting"] = JArray.Parse(@"[{kind:'Plant', orderId:'P1', speciesId:'beech',
            state:'pending', xM:9, zM:12}, {kind:'Shelter', state:'pending', xM:9, zM:12}]");
        Run(bridge, walk =>
        {
            var screen = new Screen();
            var display = new RackDisplay();
            display.Open(TabletPage.Map);
            walk.Stand.UpdateHud(screen, true, display);
            Assert.That(screen.State.Saplings, Is.EqualTo(new[] { new Vector2(7, 11) }));
            Assert.That(screen.State.PlannedPlanting, Is.EqualTo(new[] { new Vector2(9, 12) }));
            Assert.That(screen.State.Summaries.Single(m => m.Rack == 0).Crowns.Count, Is.EqualTo(18));
            return Task.CompletedTask;
        });
    }

    [Test]
    public void FreeWalkOffersPlantingAlongsideTheCompass()
    {
        var bridge = Woodland();
        bridge.Data["objective"] = null;
        bridge.Capabilities = JObject.FromObject(new { draftPlanting = true, draftPlantingRemoval = true });
        Run(bridge, walk =>
        {
            var screen = new Screen();
            walk.Stand.UpdateHud(screen, true, new RackDisplay());
            Assert.That(walk.Session.CanPlant, Is.True);
            Assert.That(screen.State.CanPlant, Is.True);

            // Equip, then aim too short to hit the floor so the tool supplies a reading without a ghost.
            const System.Reflection.BindingFlags flags = System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic;
            var tool = (RackPlanting)typeof(RackStand).GetField("planting", flags).GetValue(walk.Stand);
            void Handle(bool toggle) => tool.Handle(true, toggle, false, false, false, 0, true, Camera.main.transform, 0);
            Handle(true);
            Handle(false);
            Assert.That(tool.Chip, Is.Not.Null.And.Not.Empty);
            walk.Stand.UpdateHud(screen, true, new RackDisplay());
            Assert.That(screen.State.PlantingChip, Is.EqualTo(tool.Chip), "The HUD must receive the tool reading");
            return Task.CompletedTask;
        });
    }

    [Test]
    public void HiddenHudHidesTheWorldRingWithoutLosingThePin() => Run(Woodland(), walk =>
    {
        var display = new RackDisplay();
        var screen = new Screen();
        display.Waypoint.Set(0, new RackCrown("A", "sitka-spruce", null, Place("A"), Crown));
        walk.Stand.UpdateHud(screen, true, display);
        var ring = GameObject.Find("Waypoint").GetComponent<MeshRenderer>();
        Assert.That(ring.enabled, Is.True);
        display.CycleHud();
        display.CycleHud();
        walk.Stand.UpdateHud(screen, true, display);
        Assert.That(display.Hud, Is.EqualTo(FootHud.Hidden));
        Assert.That(ring.enabled, Is.False);
        display.CycleHud();
        walk.Stand.UpdateHud(screen, true, display);
        Assert.That(display.Waypoint.Id, Is.EqualTo("A"));
        Assert.That(ring.enabled, Is.True);
        return Task.CompletedTask;
    });

    [Test]
    public void OnlyALivingSitkaMajorityGetsTheSurround()
    {
        var trees = new List<RackUndergrowthSites.Trunk> {
            new(Vector3.zero, 20, 2, true, true),
            new(Vector3.right, 20, 2, true, false),
            new(Vector3.forward, 20, 2, false, true)
        };
        Assert.That(RackSurround.SitkaLed(trees), Is.False);
        trees.Add(new RackUndergrowthSites.Trunk(Vector3.left, 20, 2, true, true));
        Assert.That(RackSurround.SitkaLed(trees), Is.True);
    }

    [Test]
    public void SurroundStaysBeyondTheBankAndOutOfTheStand() => Run(Woodland(), walk =>
    {
        var surround = GameObject.Find("Sitka surround");
        Assert.That(surround, Is.Not.Null);
        Assert.That(surround.GetComponentsInChildren<Collider>(), Is.Empty, "no collision or aim target");
        Assert.That(surround.GetComponentsInChildren<WoodlandSpruce>(), Is.Empty);
        Assert.That(Object.FindObjectsByType<Transform>().Count(t => t.name == "Rack stem"), Is.EqualTo(18));
        var parts = surround.GetComponentsInChildren<MeshRenderer>();
        Assert.That(parts, Is.Not.Empty);
        var shader = Resources.Load<Shader>("RackSurround");
        Assert.That(shader, Is.Not.Null);
        Assert.That(UnityEditor.ShaderUtil.ShaderHasError(shader), Is.False);
        var bark = UnityEditor.AssetDatabase.LoadAssetAtPath<Material>("Assets/ForestPrototype/Art/SitkaVariationsB11/Materials/SitkaB11Bark.mat");
        var trunks = parts.Where(part => part.name == "Edge Trunk").ToArray();
        Assert.That(trunks, Is.Not.Empty);
        foreach (var trunk in trunks) Assert.That(trunk.sharedMaterial, Is.SameAs(bark), trunk.name);
        var materials = parts.Except(trunks).SelectMany(part => part.sharedMaterials).Distinct().ToArray();
        Assert.That(materials, Has.Length.EqualTo(2), "shared crown wood and foliage");
        Assert.That(materials.Count(m => m.GetFloat("_Cutoff") > 0), Is.EqualTo(1));
        foreach (var material in materials)
        {
            Assert.That(material.shader, Is.SameAs(shader));
            Assert.That(material.GetTexture("_BaseMap"), Is.Not.Null);
            Assert.That(material.enableInstancing, Is.True);
            Assert.That(material.renderQueue, Is.EqualTo(2501), "after opaque depth and before the walk overlays");
            Assert.That(material.passCount, Is.EqualTo(1));
        }
        var allowed = new HashSet<Mesh>();
        var crownWood = UnityEditor.AssetDatabase.LoadAssetAtPath<Material>("Assets/ForestPrototype/Art/WoodlandUpgrade/Sitka/Bark.mat");
        foreach (string model in new[] { "SitkaEdge", "SitkaOpen", "SitkaInterior" })
        {
            var far = Resources.Load<GameObject>("Woodland/" + model).transform.Find("far");
            foreach (Transform source in far) allowed.Add(source.GetComponent<MeshFilter>().sharedMesh);
        }
        var edgeBark = materials.Single(m => m.GetFloat("_Cutoff") <= 0);
        Assert.That(edgeBark.GetTexture("_BaseMap"), Is.SameAs(crownWood.GetTexture("_BaseMap")));
        Assert.That(edgeBark.GetColor("_BaseColor"), Is.EqualTo(crownWood.GetColor("_BaseColor")));
        foreach (var part in parts)
        {
            Assert.That(allowed.Contains(part.GetComponent<MeshFilter>().sharedMesh), Is.True, part.name);
            Assert.That(part.receiveShadows, Is.False);
            var b = part.bounds;
            Assert.That(b.max.x < 0 || b.min.x > 40 || b.max.z < 0 || b.min.z > 40, Is.True, b.ToString());
            Assert.That(part.shadowCastingMode, Is.EqualTo(UnityEngine.Rendering.ShadowCastingMode.Off));
        }
        return Task.CompletedTask;
    });

    [Test]
    public void TheWalkOnlyDressesLivingTreesAndUsesTheLastExecutedLift()
    {
        var bridge = Woodland("A", "B");
        var state = (JObject)bridge.Data["fence"].DeepClone();
        state["areas"] = JArray.Parse(@"[{ 'trees': [
            { 'treeId':'A', 'pruningLifts':1, 'crownBaseHeightM':2.5 }, { 'treeId':'B', 'pruningLifts':0, 'prunePlanState':'Pending' }] }]");
        bridge.WoodlandView = new JObject { ["stage4"] = state };
        var trees = (JArray)bridge.Data["trees"];
        JToken Tree(string id) => trees.Single(t => (string)t["treeId"] == id);
        Tree("a2")["isLiving"] = false;
        Tree("b1")["pruned"] = true;
        Tree("b1")["crownBaseHeightM"] = 9;
        Tree("C")["pendingFell"] = true;
        var cut = Tree("a1");
        cut.Remove();
        cut["fellYear"] = 6;
        bridge.Data["stumps"] = new JArray(cut);
        Run(bridge, walk =>
        {
            Assert.That(bridge.Calls.Count(c => c == "GET view"), Is.EqualTo(1));
            var wood = Object.FindObjectsByType<MeshFilter>().Where(f => f.name == "Dead Crown")
                .ToDictionary(f => new Vector2(f.transform.root.position.x, f.transform.root.position.z));
            var block = new MaterialPropertyBlock();
            wood[Place("A")].GetComponent<Renderer>().GetPropertyBlock(block);
            Assert.That(block.GetVector("_PruneCut").x, Is.EqualTo(2.5f));
            wood[Place("B")].GetComponent<Renderer>().GetPropertyBlock(block);
            Assert.That(block.GetVector("_PruneCut").x, Is.Zero);
            Assert.That(wood.Keys, Is.EquivalentTo(trees.Where(t => (string)t["treeId"] is not ("a2" or "b1"))
                .Select(t => Place((string)t["treeId"]))));
            Assert.That(GameObject.Find("Rack stumps").GetComponentsInChildren<MeshFilter>()
                .Any(f => f.name == "Dead Crown"), Is.False);
            return Task.CompletedTask;
        });
    }

    [Test]
    public void RootCushionsLeaveTheRealTrunkAimable() => Run(Woodland(), walk =>
    {
        var floor = Object.FindAnyObjectByType<WoodlandFloor>();
        var moss = floor.RootMoss;
        moss.Refresh();
        var centre = new Vector3(Places["C"].x, 0, Places["C"].y);
        var crowns = moss.Mesh.vertices.Where((p, i) => i % RackRootMoss.VerticesPerCushion == 0 &&
            Vector2.Distance(new Vector2(p.x, p.z), Places["C"]) < .5f).ToArray();
        Assert.That(crowns.Length, Is.InRange(2, 5));
        Physics.SyncTransforms();
        foreach (var crown in crowns)
        {
            centre.y = crown.y - .012f;
            var toward = (centre - (crown - Vector3.up * .012f)).normalized;
            Assert.That(Physics.Raycast(centre - toward, toward, out var hit, 1.1f));
            Assert.That(hit.collider, Is.TypeOf<CapsuleCollider>());
            Assert.That(hit.transform.name, Is.EqualTo("Rack stem"));
            Assert.That(hit.transform.position.x, Is.EqualTo(centre.x));
            Assert.That(hit.transform.position.z, Is.EqualTo(centre.z));
        }
        Assert.That(floor.GetComponentsInChildren<Collider>(true), Is.Empty);
        return Task.CompletedTask;
    });

    [Test]
    public void RootCushionsStayUnderMarkedTreesDuringGapPreview() => Run(Woodland(), async walk =>
    {
        var moss = Object.FindAnyObjectByType<WoodlandFloor>().RootMoss;
        moss.Refresh();
        var points = moss.Mesh.vertices;
        var cover = moss.Mask.GetRawTextureData();
        await walk.Mark("C", "PendingFell");
        var display = new RackDisplay();
        walk.Stand.TogglePreview(display);
        Assert.That(walk.Stand.Previewing && !moss.Dirty);
        moss.Refresh();
        Assert.That(moss.Mesh.vertexCount, Is.EqualTo(points.Length));
        Assert.That(moss.Mask.GetRawTextureData().Count(b => b > 128), Is.EqualTo(cover.Count(b => b > 128)));
        walk.Stand.EndPreview();
        Assert.That(moss.Dirty, Is.False);
        moss.Refresh();
        CollectionAssert.AreEqual(points, moss.Mesh.vertices);
        CollectionAssert.AreEqual(cover, moss.Mask.GetRawTextureData());
    });

    [TestCase(true)]
    [TestCase(false)]
    public void InspectOrEmptyHandedClickChangesFocusOnlyOutsideTheGroup(bool inspect) =>
        Run(Woodland("A"), walk =>
        {
            walk.CheckRefocus(inspect);
            return Task.CompletedTask;
        });

    [Test]
    public void OnlyTheInspectedCropGetsRivalsWithBothGroupsNearby()
    {
        var bridge = Woodland("A", "B");
        var b = bridge.Data["trees"].Single(t => (string)t["treeId"] == "B");
        b["xM"] = 6;
        Run(bridge, walk => { walk.CheckOneGroup(); return Task.CompletedTask; });
    }

    [TestCase(true)]
    [TestCase(false)]
    public void ClickShowsOnlyTheChosenRingsWithTheLensOff(bool observe)
    {
        var bridge = Woodland("A", "B");
        bridge.Data["observeOnly"] = observe;
        Run(bridge, walk =>
        {
            walk.CompareWithoutLens();
            Assert.That(bridge.Proposals, Is.Empty);
            return Task.CompletedTask;
        });
    }

    [Test]
    public void ANewCropTreeReplacesThePreviousComparison() => Run(Woodland(), async walk =>
    {
        await walk.Mark("A", "CropTree");
        walk.Shows(null, AllOfA);
        walk.Click("A");
        walk.Shows("A", AllOfA);
        await walk.Mark("B", "CropTree");
        walk.Shows(null, AllOfB);
        await walk.Mark("b1", "PendingFell");
        walk.Shows(null, "b2", "b3", "b4", "b5");
        walk.Click("B");
        walk.Shows("B", "b2", "b3", "b4", "b5");
    });

    [Test]
    public void ItsRanksMayArriveLate()
    {
        var bridge = Woodland();
        Run(bridge, async walk =>
        {
            await walk.Mark("A", "CropTree");
            walk.Click("A");
            walk.Shows("A", AllOfA);
            var ranks = bridge.Hold("rack-snapshot", bridge.Count("rack-snapshot") + 1);
            walk.Session.Propose("B", "CropTree");
            await RackSessionTests.WaitFor(() => !walk.Session.Sending);
            walk.Shows(null);
            ranks.SetResult(true);
            await walk.Settled();
            walk.Shows(null, AllOfB);
        });
    }

    [Test]
    public void ARefusedMarkKeepsTheSelectedRings()
    {
        var bridge = Woodland();
        bridge.RefuseTree = "B";
        Run(bridge, async walk =>
        {
            await walk.Mark("A", "CropTree");
            walk.Click("A");
            await walk.Mark("B", "CropTree");
            Assert.That(bridge.MarkOf("B"), Is.Empty);
            walk.Shows("A", AllOfA);
        });
    }

    [Test]
    public void SprayingACompetitorKeepsTheOtherRings() => Run(Woodland(), async walk =>
    {
        await walk.Mark("A", "CropTree");
        walk.Click("A");
        await walk.Mark("a2", "PendingFell");
        walk.Shows("A", "a1", "a3", "a4", "a5");
        Assert.That(walk.Draft.Fell, Is.EqualTo(1));
        await walk.Mark("b1", "HabitatTree");
        walk.Shows("A", "a1", "a3", "a4", "a5");
        await walk.Undo();
        await walk.Undo();
        walk.Shows("A", AllOfA);
        // The same lists read again are new objects with the same trees.
        walk.Session.RequestRivals();
        await walk.Settled();
        walk.Shows("A", AllOfA);
        walk.Click("A");
        walk.Shows("A", AllOfA);
    });

    [Test]
    public void ClearingTheNewCropTreeGoesBackAndMarkingItAgainReturns() => Run(Woodland(), async walk =>
    {
        await walk.Mark("A", "CropTree");
        walk.Click("A");
        await walk.Mark("B", "CropTree");
        await walk.Undo();
        walk.Shows(null, AllOfA);
        await walk.Mark("B", "CropTree");
        walk.Shows(null, AllOfB);
        walk.Click("B");
        await walk.Mark("B", "");
        walk.Shows(null, AllOfA);
        await walk.Mark("B", "CropTree");
        walk.Shows(null, AllOfB);
    });

    [Test]
    public void ACropTreeThatUndoBringsBackIsNotHiddenEither() => Run(Woodland(), async walk =>
    {
        await walk.Mark("A", "CropTree");
        await walk.Mark("B", "CropTree");
        await walk.Mark("B", "");
        walk.Click("A");
        walk.Shows("A", AllOfA);
        await walk.Undo();
        walk.Shows(null, AllOfA.Concat(AllOfB).ToArray());
    });

    // The Woodland Map moved on, so the stand reads it again before the player's own mark goes through.
    [Test]
    public void ACropTreeFoundOnALateRefreshIsNotHiddenEither()
    {
        var bridge = Woodland();
        Run(bridge, async walk =>
        {
            await walk.Mark("A", "CropTree");
            walk.Click("A");
            bridge.Apply("B", "CropTree");
            await walk.Mark("a1", "PendingFell");
            walk.Shows(null, AllOfA.Skip(1).Concat(AllOfB).ToArray());
        });
    }

    [Test]
    public void ClearingBackThroughSeveralCropTreesReturnsToEachInTurn() => Run(Woodland(), async walk =>
    {
        foreach (string crop in new[] { "A", "B", "C" }) await walk.Mark(crop, "CropTree");
        await walk.Mark("C", "");
        walk.Shows(null, AllOfB);
        await walk.Mark("B", "");
        walk.Shows(null, AllOfA);
    });

    [Test]
    public void ALookingWalkCanCompareCrownGroupsWithoutAllowingMarks()
    {
        var bridge = Woodland("A", "B");
        bridge.Data["observeOnly"] = true;
        Run(bridge, walk =>
        {
            Assert.That(walk.Session.CanMark, Is.False);
            walk.Shows(null);
            walk.Click("A");
            walk.Shows("A", AllOfA);
            walk.Click("B");
            walk.Shows("B", AllOfB);
            Assert.That(walk.Session.Propose("b1", "PendingFell"), Is.False);
            walk.Click("B");
            walk.Shows("B", AllOfB);
            return Task.CompletedTask;
        });
    }
}
