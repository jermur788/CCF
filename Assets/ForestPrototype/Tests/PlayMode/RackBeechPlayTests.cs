using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Text;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using UnityEngine.UIElements;
using Object = UnityEngine.Object;

// Exercise the real rack, floor raycast, spade and HUD. Only the Stand Map is a test double.
public sealed class RackBeechPlayTests : InputTestFixture
{
    sealed class Map : IDisposable
    {
        readonly HttpListener listener = new();
        readonly JObject walk, snapshot;
        readonly string lease = new string('b', 64);
        public string Url { get; }
        public JObject Request;
        public readonly List<JToken> Orders = new();
        readonly bool spotClear;
        public bool Answer, Unlocked;
        public Exception Failure;

        public Map(string objective, bool spotClear, JToken lesson)
        {
            this.spotClear = spotClear;
            var bounds = new { minXM = 0, minZM = 0, maxXM = 20, maxZM = 20 };
            var pin = new { x = 10, z = 12, rackId = "MA-A" };
            var goal = objective == null ? null : new { id = objective, title = "Check the gap" };
            walk = JObject.FromObject(new {
                walkId = Guid.NewGuid(), state = "opening", rackIndex = 0, walkKind = "rack",
                mode = "mark", groundPin = pin, objective = goal
            });
            if (lesson != null) walk["lesson"] = lesson;
            snapshot = JObject.FromObject(new {
                stand = new { rackCount = 1, year = 8, bounds }, bufferM = 25, workPlanApproved = false, observeOnly = false,
                rack = new { index = 0, areaId = "MA-A", bounds, polygon = new[] {
                    new { xM = 0, zM = 0 }, new { xM = 20, zM = 0 }, new { xM = 20, zM = 20 }, new { xM = 0, zM = 20 } } },
                walk, objective = goal, trees = new JArray(), stumps = new JArray(),
                plantedSaplings = new JArray(), plannedPlanting = new JArray(),
                progress = new { CropTree = 0, HabitatTree = 0, PendingFell = 0, complete = false },
                fence = new { sessionId = "stand", planStateRevision = 1, source = new {
                    domain = "", experimentId = "", manifestContentHash = "", areaIds = "MA-A", p1AlgorithmVersion = "",
                    areaModelVersion = "", ecologicalYear = 8, annualRevision = 8, workRevision = 0,
                    rngModelVersion = 1, growthModelVersion = 1, actionEligibleDbhThresholdMm = 170 } }
            });
            if (objective == "s1-pocket")
            {
                walk.Remove("groundPin");
                walk["preferences"] = JObject.FromObject(new { autoSwitchToFellAfterCropMark = false });
                snapshot["walk"] = walk;
                snapshot["stand"]["year"] = snapshot["fence"]["source"]["ecologicalYear"] = 0;
                snapshot["trees"] = new JArray(Enumerable.Range(1, 5).Select(i => JObject.FromObject(new {
                    treeId = $"MA-A-{i:0000}", areaId = "MA-A", rackIndex = 0, inBuffer = false,
                    speciesId = "sitka-spruce", sitkaVisualForm = "CropInterior",
                    xM = 3 * i, yM = 0, zM = 10, heightM = 17, dbhCm = 20, crownRadiusM = 1.5f, isLiving = true,
                    cropTree = false, habitatTree = false, pendingFell = false, approvedFell = false,
                    candidate = new { crop = i == 1, habitat = i == 3 }
                })));
                snapshot["rivalsOf"] = JObject.Parse("{'MA-A-0001':[{treeId:'MA-A-0002',rank:1}]}");
            }
            var random = new System.Random();
            for (int attempt = 0; ; attempt++)
            {
                int port = random.Next(51000, 64000);
                Url = $"http://127.0.0.1:{port}/s/{new string('a', 64)}/api/unity-bridge/";
                listener.Prefixes.Add(Url);
                try { listener.Start(); break; }
                catch (HttpListenerException) when (attempt < 4)
                {
                    listener.Close();
                    listener = new HttpListener();
                }
            }
            _ = Serve();
        }

        async Task Serve()
        {
            try
            {
                while (listener.IsListening)
                {
                    var context = await listener.GetContextAsync();
                    using var response = context.Response;
                    response.KeepAlive = false;
                    object reply;
                    switch (context.Request.Url.Segments.Last())
                    {
                        case "walk": reply = walk; break;
                        case "lock":
                            walk["state"] = "walking";
                            reply = new { leaseId = lease, expiresAtUtc = DateTime.UtcNow.AddMinutes(1),
                                heartbeatSeconds = 15, expiresInSeconds = 60 };
                            break;
                        case "rack-snapshot": reply = snapshot; break;
                        case "status":
                            var status = JObject.FromObject(new { draftPlanting = true, draftPlantingRemoval = true });
                            if (spotClear) status["draftSpotClear"] = true;
                            if (walk["lesson"] != null)
                            {
                                status["walkLesson"] = true;
                                status["lesson"] = walk["lesson"];
                            }
                            reply = status;
                            break;
                        case "proposals":
                            using (var reader = new StreamReader(context.Request.InputStream))
                                Request = JObject.Parse(await reader.ReadToEndAsync());
                            if (Request["proposals"]?.First is JObject proposal)
                            {
                                string id = (string)proposal["treeId"], mark = (string)proposal["mark"];
                                var tree = snapshot["trees"].Single(t => (string)t["treeId"] == id);
                                tree[char.ToLowerInvariant(mark[0]) + mark.Substring(1)] = true;
                                snapshot["fence"]["planStateRevision"] = (int)snapshot["fence"]["planStateRevision"] + 1;
                                reply = new { requestId = Request["requestId"], fence = snapshot["fence"],
                                    accepted = 1, rejected = 0, results = new[] { new { treeId = id, mark, accepted = true, tree } } };
                                break;
                            }
                            while (!Answer && listener.IsListening) await Task.Yield();
                            var results = (JArray)Request["planting"].DeepClone();
                            Orders.AddRange(Request["planting"].Children());
                            foreach (var item in results)
                            {
                                item["accepted"] = true;
                                if ((string)item["kind"] is "Shelter" or "SpotClear") item["speciesId"] = null;
                                if ((string)item["kind"] != "Remove") item["orderId"] = "draft-" + item["kind"];
                            }
                            snapshot["fence"]["planStateRevision"] = (int)snapshot["fence"]["planStateRevision"] + results.Count;
                            reply = new { requestId = Request["requestId"], fence = snapshot["fence"],
                                planting = new { accepted = results.Count, rejected = 0, results } };
                            break;
                        case "unlock": Unlocked = true; reply = new { locked = false }; break;
                        default: response.StatusCode = 404; continue;
                    }
                    var bytes = Encoding.UTF8.GetBytes(JObject.FromObject(reply).ToString());
                    response.ContentType = "application/json";
                    response.ContentLength64 = bytes.Length;
                    await response.OutputStream.WriteAsync(bytes, 0, bytes.Length);
                }
            }
            catch (Exception ex) { if (listener.IsListening) Failure = ex; }
        }

        public void Dispose() => listener.Close();
    }

    // PlayMode test assemblies reach the predefined Assembly-CSharp via reflection.
    static Type Runtime(string name) => Type.GetType(name + ", Assembly-CSharp", true);
    static object Call(object instance, string method, params object[] args) =>
        instance.GetType().GetMethod(method).Invoke(instance, args);
    static object Get(object instance, string property) => instance.GetType().GetProperty(property).GetValue(instance);
    const BindingFlags Private = BindingFlags.Instance | BindingFlags.NonPublic;
    Scene previous, scene;
    PanelSettings panel;
    Map map;
    IDisposable session;
    object stand;
    Task walk;
    Camera oldEye;

    [UnityTearDown]
    public IEnumerator Cleanup()
    {
        if (stand != null) Call(stand, "ClosePlanting");
        if (session != null)
        {
            map.Answer = true;
            Call(session, "BeginClose", false);
            while (walk != null && !walk.IsCompleted) yield return null;
            session.Dispose();
        }
        map?.Dispose();
        if (oldEye) oldEye.tag = "MainCamera";
        SceneManager.SetActiveScene(previous);
        yield return SceneManager.UnloadSceneAsync(scene);
        if (panel) Object.Destroy(panel);
    }

    static readonly string[] Options = { "free", "plain", "shelter", "clear", "both", "stage3", "stage4", "malformed" };

    MonoBehaviour player;
    VisualElement root;
    object hud, display;
    Keyboard keyboard;
    Mouse mouse;
    Action Draw;

    IEnumerator OpenWalk(string objective, bool spotClear = false, JToken lesson = null)
    {
        previous = SceneManager.GetActiveScene();
        scene = SceneManager.CreateScene("Beech walk");
        SceneManager.SetActiveScene(scene);
        oldEye = Camera.main;
        if (oldEye) oldEye.tag = "Untagged";
        var body = new GameObject("Walker");
        body.SetActive(false);
        var eye = new GameObject("Eye", typeof(Camera)) { tag = "MainCamera" };
        eye.transform.SetParent(body.transform);
        eye.transform.localPosition = Vector3.up * 1.65f;
        player = (MonoBehaviour)body.AddComponent(Runtime("ForestPlayer"));
        var capsule = body.GetComponent<CharacterController>();
        (capsule.height, capsule.radius, capsule.center, capsule.skinWidth) = (1.8f, .3f, Vector3.up * .9f, .03f);
        player.enabled = false;
        player.GetType().GetField("view", Private).SetValue(player, eye.transform);
        body.SetActive(true);
        var page = new GameObject("Walk").AddComponent<UIDocument>();
        panel = ScriptableObject.CreateInstance<PanelSettings>();
        panel.themeStyleSheet = Resources.Load<ThemeStyleSheet>("ScenarioOneUiTheme");
        page.panelSettings = panel;
        root = page.rootVisualElement;
        root.styleSheets.Add(Resources.Load<StyleSheet>("ScenarioOneUi"));
        root.styleSheets.Add(Resources.Load<StyleSheet>("WalkOverlays"));
        hud = Activator.CreateInstance(Runtime("RackWalkHud"), root);
        display = Activator.CreateInstance(Runtime("RackDisplay"));
        Call(hud, "Show", true);
        map = new Map(objective, spotClear, lesson);
        string[] args = { "--ccf-bridge-url=" + map.Url, "--ccf-bridge-rack=0", "--ccf-walk-kind=rack" };
        session = (IDisposable)Activator.CreateInstance(Runtime("RackSession"), Private, null, new object[] { args, null }, null);
        var art = new GameObject("Trees").AddComponent(Runtime("ForestTreeSpawner"));
        stand = Activator.CreateInstance(Runtime("RackStand"), session, art, Array.Empty<ResourceRequest>());
        IEnumerator<float> Build(JObject data) => (IEnumerator<float>)Call(stand, "PlantRack", player, data);
        walk = (Task)Call(session, "Walk", (Func<JObject, IEnumerator<float>>)Build, (Action<float>)(_ => { }));
        float until = Time.realtimeSinceStartup + 20;
        while (!(bool)Get(session, "Ready") && !walk.IsCompleted && map.Failure == null && Time.realtimeSinceStartup < until)
            yield return null;
        Assert.That(map.Failure, Is.Null);
        Assert.That(Get(session, "Problem"), Is.Null);
        Assert.That(Get(session, "Ready"), Is.True);
        var update = stand.GetType().GetMethods().Single(m => m.Name == "UpdateHud" && m.GetParameters().Length == 5);
        Draw = () => update.Invoke(stand, new object[] { hud, false, display, true, CursorLockMode.Locked });
        keyboard = InputSystem.AddDevice<Keyboard>();
        mouse = InputSystem.AddDevice<Mouse>();
    }

    [UnityTest]
    public IEnumerator OpeningShortcutWaitsForFiveConfirmedMarks()
    {
        yield return OpenWalk("s1-pocket");
        var menu = (MonoBehaviour)new GameObject("Menu").AddComponent(Runtime("StandaloneSessionMenu"));
        menu.enabled = false;
        void Bind(string name, object value) => menu.GetType().GetField(name, Private).SetValue(menu, value);
        Bind("bridge", session);
        Bind("player", player);
        Bind("rackStand", stand);
        var card = new VisualElement();
        Bind("card", card);
        Button PauseReturn()
        {
            menu.GetType().GetMethod("PauseCard", Private).Invoke(menu, null);
            return card.Query<Button>().ToList().Single(b => b.text.Contains("Return to Stand Map"));
        }
        IEnumerator Shortcut()
        {
            Press(keyboard.f10Key);
            yield return null;
            menu.GetType().GetMethod("BridgeUpdate", Private).Invoke(menu, new object[] { true });
            Release(keyboard.f10Key);
            yield return null;
        }
        var locked = PauseReturn();
        Assert.That(locked.enabledSelf, Is.False);
        Assert.That(locked.pickingMode, Is.EqualTo(PickingMode.Ignore));
        Assert.That(card.Query<Label>().ToList().Any(l => l.text == "Finish the opening marks first."), Is.True);
        yield return Shortcut();
        Assert.That(Get(session, "Closing"), Is.False);
        IEnumerator Tap(UnityEngine.InputSystem.Controls.ButtonControl button)
        {
            Press(button);
            yield return null;
            Draw();
            Release(button);
            yield return null;
            Draw();
        }
        yield return Tap(keyboard.enterKey);
        for (int i = 1; i <= 5; i++)
        {
            Camera.main.transform.SetPositionAndRotation(new Vector3(3 * i, 1.6f, 8), Quaternion.identity);
            Physics.SyncTransforms();
            Draw();
            if (i != 5) yield return Tap(i == 2 ? keyboard.xKey : i == 3 ? keyboard.hKey : keyboard.cKey);
            yield return Tap(mouse.leftButton);
            float until = Time.realtimeSinceStartup + 4;
            while (((bool)Get(session, "Sending") || (bool)Get(session, "ReadingOwed")) && Time.realtimeSinceStartup < until)
                yield return null;
            Assert.That(map.Failure, Is.Null);
            Assert.That((string)map.Request?["proposals"]?[0]?["treeId"], Is.EqualTo($"MA-A-{i:0000}"));
            Assert.That(PauseReturn().enabledSelf, Is.EqualTo(i == 5));
        }
        yield return Shortcut();
        Assert.That(Get(session, "Closing"), Is.True);
        while (!walk.IsCompleted) yield return null;
        Assert.That(map.Unlocked, Is.True);
    }

    [UnityTest]
    public IEnumerator WaymarkToDraft([ValueSource(nameof(Options))] string options)
    {
        var lesson = options switch {
            "stage3" => JObject.Parse("{id:'02-bringing-on-next-generation',stage:3,plantSpeciesId:'beech'}"),
            "stage4" => JObject.Parse("{id:'s1-04-expanding-light',stage:4,plantSpeciesId:'sessile-oak'}"),
            "malformed" => JObject.Parse("{id:'s1-04-expanding-light',stage:[4],plantSpeciesId:'sessile-oak'}"),
            _ => null
        };
        bool oak = options == "stage4";
        string species = oak ? "Sessile oak" : "European beech";
        bool shelter = lesson != null || options is "shelter" or "both";
        bool clearing = lesson != null || options is "clear" or "both";
        bool supported = clearing || options == "plain";
        yield return OpenWalk(lesson != null || options == "free" ? null : "s1-gap", supported, lesson);
        Assert.That(Get(session, "CanPlant"), Is.True, "registered Year 8 marking rack with waymark");
        float until;
        Draw();
        yield return null;
        var tasks = root.Q(className: "walk-objectives");
        Assert.That(tasks.resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
        var labels = tasks.Query<Label>().ToList().Select(l => l.text);
        Assert.That(labels, Does.Contain($"Plant a {species} at the waymark"));
        Assert.That(labels, Does.Contain(oak ? "Walk to the waymark. Sessile oak needs a bright gap." :
            "Walk to the waymark. Oak needs more light and comes later."));
        Assert.That(root.Q<Label>(className: "pin-label").text, Is.EqualTo("Waymark"));
        Press(keyboard.pKey);
        yield return null;
        Draw();
        Release(keyboard.pKey);
        yield return null;
        Draw();
        var chip = root.Q<Label>(className: "planting-chip");
        Assert.That(chip.text, Does.StartWith(species));
        Assert.That(chip.text, Does.Contain("Aim at ground within 4 m."));
        Assert.That(chip.text, Does.Contain("[T] Add browse shelter Off"));
        Assert.That(chip.text.Contains("[Y] Clear undergrowth Off"), Is.EqualTo(supported));
        IEnumerator Tap(Key key)
        {
            Press(keyboard[key]);
            yield return null;
            Draw();
            Release(keyboard[key]);
            yield return null;
            Draw();
        }
        if (shelter) yield return Tap(Key.T);
        if (clearing || !supported) yield return Tap(Key.Y);
        Assert.That(chip.text, Does.Contain("[T] Add browse shelter " + (shelter ? "On" : "Off")));
        if (supported) Assert.That(chip.text, Does.Contain("[Y] Clear undergrowth " + (clearing ? "On" : "Off")));
        else Assert.That(chip.text, Does.Not.Contain("undergrowth").And.Not.Contain("[Y]"));
        var pin = new Vector3(10, 0, 12);
        var approach = Vector3.ProjectOnPlane(pin - player.transform.position, Vector3.up);
        Assert.That(approach.magnitude, Is.InRange(6f, 10f));
        Assert.That(Vector3.Dot(player.transform.forward, approach.normalized), Is.GreaterThan(.999f));
        var body = player.GetComponent<CharacterController>();
        Physics.SyncTransforms();
        body.Move(approach.normalized * (approach.magnitude - 2));
        Assert.That(Vector3.ProjectOnPlane(pin - player.transform.position, Vector3.up).magnitude, Is.EqualTo(2).Within(.05f));
        Call(player, "LookToward", pin);
        Physics.SyncTransforms();
        Press(mouse.leftButton);
        yield return null;
        Draw();
        Release(mouse.leftButton);
        yield return null;
        until = Time.realtimeSinceStartup + 3;
        while (map.Request == null && Time.realtimeSinceStartup < until) yield return null;
        Assert.That(map.Request, Is.Not.Null, map.Failure?.Message ?? chip.text);
        var order = map.Request["planting"][0];
        Assert.That((float)order["xM"], Is.EqualTo(10).Within(.2));
        Assert.That((float)order["zM"], Is.EqualTo(12).Within(.2));
        JObject AtPin(string kind) => new() {
            ["kind"] = kind, ["areaId"] = "MA-A", ["xM"] = order["xM"], ["zM"] = order["zM"]
        };
        var plant = AtPin("Plant");
        plant["speciesId"] = oak ? "sessile-oak" : "beech";
        var expected = new JArray(plant);
        if (shelter) expected.Add(AtPin("Shelter"));
        if (clearing) expected.Add(AtPin("SpotClear"));
        Assert.That(JToken.DeepEquals(map.Request["planting"], expected), Is.True, map.Request["planting"].ToString());
        Assert.That(tasks.Q(className: "objective-done"), Is.Null);
        map.Answer = true;
        while ((bool)Get(session, "Sending") && Time.realtimeSinceStartup < until) yield return null;
        Draw();
        Assert.That(tasks.Q(className: "objective-done"), Is.Not.Null);
        Assert.That(labels, Does.Contain($"{species} added to the draft Work Plan."));
        Assert.That(Get(display, "ReturnRequested"), Is.True);
        Assert.That(Call(stand, "Escape", display), Is.False, "one Esc must reach pause");
        Assert.That(GameObject.Find("Tree shelter draft-Plant") != null, Is.EqualTo(shelter));
        yield return Tap(Key.U);
        until = Time.realtimeSinceStartup + 4;
        while ((bool)Get(session, "Sending") && Time.realtimeSinceStartup < until) yield return null;
        Draw();
        Assert.That(Get(session, "Problem"), Is.Null);
        Assert.That(tasks.Q(className: "objective-done"), Is.Null);
        void Remove(string kind) => expected.Add(JObject.FromObject(new {
            kind = "Remove", areaId = "MA-A", orderId = "draft-" + kind
        }));
        if (shelter) Remove("Shelter");
        if (clearing) Remove("SpotClear");
        Remove("Plant");
        Assert.That(JToken.DeepEquals(new JArray(map.Orders), expected), Is.True);
        Assert.That(GameObject.Find("Tree shelter draft-Plant"), Is.Null);
        Call(session, "BeginClose", false);
        while (!walk.IsCompleted) yield return null;
        Assert.That(map.Unlocked, Is.True);
    }
}
