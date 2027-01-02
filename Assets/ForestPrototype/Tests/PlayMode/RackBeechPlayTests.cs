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
        public bool Answer, Unlocked;
        public Exception Failure;

        public Map(string objective)
        {
            var bounds = new { minXM = 0, minZM = 0, maxXM = 20, maxZM = 20 };
            var pin = new { x = 10, z = 12, rackId = "MA-A" };
            var goal = objective == null ? null : new { id = objective, title = "Check the gap" };
            walk = JObject.FromObject(new {
                walkId = Guid.NewGuid(), state = "opening", rackIndex = 0, walkKind = "rack",
                mode = "mark", groundPin = pin, objective = goal
            });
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
                        case "status": reply = new { draftPlanting = true, draftPlantingRemoval = true }; break;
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
                            var item = (JObject)Request["planting"][0].DeepClone();
                            item["accepted"] = true;
                            item["orderId"] = "P2W0001";
                            snapshot["fence"]["planStateRevision"] = 2;
                            reply = new { requestId = Request["requestId"], fence = snapshot["fence"],
                                planting = new { accepted = 1, rejected = 0, results = new[] { item } } };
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

    static readonly string[] Objectives = { null, "s1-gap" };

    MonoBehaviour player;
    VisualElement root;
    object hud, display;
    Keyboard keyboard;
    Mouse mouse;
    Action Draw;

    IEnumerator OpenWalk(string objective)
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
        map = new Map(objective);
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
    public IEnumerator WaymarkToDraft([ValueSource(nameof(Objectives))] string objective)
    {
        yield return OpenWalk(objective);
        Assert.That(Get(session, "CanPlant"), Is.True, "registered Year 8 marking rack with waymark");
        float until;
        Draw();
        yield return null;
        var tasks = root.Q(className: "walk-objectives");
        Assert.That(tasks.resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
        Assert.That(tasks.Query<Label>().ToList().Any(l => l.text.Contains("European beech")), Is.True);
        Assert.That(root.Q<Label>(className: "pin-label").text, Is.EqualTo("Waymark"));
        Press(keyboard.pKey);
        yield return null;
        Draw();
        Release(keyboard.pKey);
        yield return null;
        Draw();
        var chip = root.Q<Label>(className: "planting-chip");
        Assert.That(chip.text, Does.StartWith("European beech"));
        Assert.That(chip.text, Does.Contain("Aim at ground within 4 m."));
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
        var order = map.Request["planting"].Single();
        Assert.That((string)order["kind"], Is.EqualTo("Plant"));
        Assert.That((string)order["areaId"], Is.EqualTo("MA-A"));
        Assert.That((string)order["speciesId"], Is.EqualTo("beech"));
        Assert.That((float)order["xM"], Is.EqualTo(10).Within(.2));
        Assert.That((float)order["zM"], Is.EqualTo(12).Within(.2));
        Assert.That(tasks.Q(className: "objective-done"), Is.Null);
        map.Answer = true;
        while ((bool)Get(session, "Sending") && Time.realtimeSinceStartup < until) yield return null;
        Draw();
        Assert.That(tasks.Q(className: "objective-done"), Is.Not.Null);
        Assert.That(Get(display, "ReturnRequested"), Is.True);
        Assert.That(Call(stand, "Escape", display), Is.False, "one Esc must reach pause");
        Call(session, "BeginClose", false);
        while (!walk.IsCompleted) yield return null;
        Assert.That(map.Unlocked, Is.True);
    }
}
