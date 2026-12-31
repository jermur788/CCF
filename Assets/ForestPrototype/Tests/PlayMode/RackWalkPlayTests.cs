using System;
using System.Collections;
using System.Linq;
using System.Reflection;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;
using UnityEngine.UIElements;
using Object = UnityEngine.Object;

// Test assemblies cannot reference the predefined Assembly-CSharp directly.
// Exercise the same types loaded by the Player without changing production assembly boundaries.
public sealed class RackWalkPlayTests
{
    static Type Runtime(string name) => Type.GetType(name + ", Assembly-CSharp", true);
    static object Make(string name, params object[] args) => Activator.CreateInstance(Runtime(name), args);
    static object Call(object target, string member, params object[] args) =>
        target.GetType().GetMethod(member).Invoke(target, args);
    static object Get(object target, string name) => target.GetType().GetProperty(name).GetValue(target);

    GameObject owner, cameraObject;
    PanelSettings panel;

    [UnityTearDown]
    public IEnumerator Cleanup()
    {
        if (owner) Object.Destroy(owner);
        if (panel) Object.Destroy(panel);
        if (cameraObject) Object.Destroy(cameraObject);
        yield return null;
    }

    [UnityTest]
    public IEnumerator TabletPagesKeepThePlayersLensAndReleaseThePointer()
    {
        var display = Make("RackDisplay");
        var step = Enum.Parse(Runtime("RackStep"), "FirstCrop");
        Call(display, "CycleLens", step);
        foreach (var name in new[] { "Tree", "Map", "Plan" })
        {
            Call(display, "Open", Enum.Parse(Runtime("TabletPage"), name));
            yield return null;
            Assert.That(Get(display, "Page").ToString(), Is.EqualTo(name));
            Assert.That(Get(display, "Raised"), Is.True);
            Assert.That(Call(display, "Lens", step).ToString(), Is.EqualTo("On"));
            Assert.That(Runtime("RackKeys").GetMethod("FreePointer").Invoke(null, new[] { display, true, false }), Is.True);
        }
        Call(display, "CycleLens", step);
        Assert.That(Call(display, "Lens", step).ToString(), Is.EqualTo("Habitat"));
    }

    [UnityTest]
    public IEnumerator FocusSurvivesCirclingAndReleasesOnDeparture()
    {
        var focus = Make("RackLensFocus");
        var at = new Vector2(0, 4.8f);
        foreach (var position in new[] { Vector2.zero, Vector2.right * 15, Vector2.right * 20 })
        {
            Call(focus, "Begin", true, position, position == Vector2.zero ? Vector2.up : Vector2.down);
            Call(focus, "Consider", "painted", at, true, position == Vector2.zero);
            Call(focus, "End");
            yield return null;
            Assert.That(Get(focus, "Crop"), Is.EqualTo(position.x < 20 ? "painted" : null));
        }
    }

    [UnityTest]
    public IEnumerator ExplicitFocusChangeSuppressesTheOldPreviewUntilReaim()
    {
        var focus = Make("RackLensFocus");
        for (int frame = 0; frame < 5; frame++)
        {
            if (frame == 1) Call(focus, "Dismiss");
            Call(focus, "Begin", true, Vector2.zero, Vector2.up);
            Call(focus, "Consider", "painted", Vector2.up * 4, true, frame == 0 || frame == 4);
            Call(focus, "End");
            yield return null;
            Assert.That(Get(focus, "Crop"), Is.EqualTo(frame == 0 || frame == 4 ? "painted" : null));
        }
    }

    [UnityTest]
    public IEnumerator ExpandedMapUsesTheWholePageAndRestoresTheHeldModel()
    {
        if (!Camera.main) cameraObject = new GameObject("Test eye", typeof(Camera)) { tag = "MainCamera" };
        var body = Make("RackTabletBody");
        try
        {
            Call(body, "Present");
            yield return null;
            var anchor = Camera.main.transform.Find("TabletHandAnchor");
            Assert.That(anchor.gameObject.activeSelf, Is.True);
            var outside = new Vector2(Screen.width * .75f, Screen.height * .5f);
            Assert.That(Call(body, "Contains", outside), Is.False);
            Assert.That(Call(body, "Contains", (Vector2)Camera.main.WorldToScreenPoint(anchor.position)), Is.True);
            Call(body, "FullMap");
            Assert.That(Call(body, "Contains", outside), Is.True);
            yield return null;
            Assert.That(anchor.gameObject.activeSelf, Is.False);
            Assert.That(((RenderTexture)Get(body, "ScreenImage")).width, Is.GreaterThan(0));
            var top = (Vector2)Call(body, "Hit", new Vector2(0, Screen.height));
            var bottom = (Vector2)Call(body, "Hit", new Vector2(Screen.width, .08f * Screen.height));
            Assert.That(top.sqrMagnitude, Is.LessThan(.001f));
            Assert.That(bottom.x, Is.EqualTo(1080).Within(.1f));
            Assert.That(bottom.y, Is.GreaterThan(0));
            Call(body, "Present");
            yield return null;
            Assert.That(anchor.gameObject.activeSelf, Is.True);
        }
        finally { Call(body, "Dispose"); }
    }

    [UnityTest]
    public IEnumerator InspectorAndGuideShareAFrameAndLeaveRoomForTools()
    {
        owner = new GameObject("Test walk HUD");
        panel = ScriptableObject.CreateInstance<PanelSettings>();
        panel.themeStyleSheet = Resources.Load<ThemeStyleSheet>("ScenarioOneUiTheme");
        var document = owner.AddComponent<UIDocument>();
        document.panelSettings = panel;
        var root = document.rootVisualElement;
        root.style.width = 1600;
        root.style.height = 900;
        var hud = Make("RackWalkHud", root);
        var display = Make("RackDisplay");
        Call(display, "FollowStep", Enum.Parse(Runtime("RackStep"), "LookAround"), true);
        var opening = Runtime("RackCoach").GetMethod("Opening", BindingFlags.Static | BindingFlags.NonPublic).Invoke(null, null);
        var ctor = Runtime("RackHudState").GetConstructors().Single();
        var values = ctor.GetParameters().Select(p => p.Name switch {
            "display" => display,
            "marking" or "teaching" => (object)true,
            "page" => Enum.Parse(Runtime("RackPage"), "Inspect"),
            "step" => Enum.Parse(Runtime("RackStep"), "LookAround"),
            "guide" => opening,
            "cue" => Make("RackCue", "R1-99", "MA-A-0099", Vector2.up * 15, Vector2.zero, Vector2.up),
            "inspection" => Make("RackInspection", "Rack 12 · Tree P12345", "beech", "ApprovedFell", true, 126.7f, 38.3f,
                "Coarse branching and forked stem", "ClassC", "CoDominant", 12.5f, false),
            _ => p.ParameterType.IsValueType ? Activator.CreateInstance(p.ParameterType) : null
        }).ToArray();
        foreach (bool compact in new[] { false, true })
        {
            // The HUD scales from a 1600 × 900 reference. Exercise both
            // physical sizes, including the compact guide at 720p.
            panel.scale = compact ? .8f : 1.2f;
            root.EnableInClassList("compact", compact);
            Call(hud, "Render", ctor.Invoke(values));
            yield return null;
            yield return null;
            var why = root.Q(className: "field-fold");
            var key = why.Q<Label>(className: "keycap");
            Assert.That(key.text, Is.EqualTo("M"));
            Assert.That(key.resolvedStyle.backgroundColor.a, Is.GreaterThan(.9f));
            Assert.That(key.resolvedStyle.color.grayscale, Is.LessThan(.4f));
            var caption = why.Q<Label>(className: "prompt-text");
            Assert.That(caption.text, Is.EqualTo("Why does this matter?"));
            Assert.That(caption.worldBound.xMin, Is.GreaterThan(key.worldBound.xMax));
            var detail = root.Q("walk-guide").worldBound;
            var left = root.Q(className: "inspector").worldBound;
            var tools = root.Q(className: "field-bottom").worldBound;
            var compass = root.Q(className: "walk-compass").worldBound;
            Assert.That(compass.width, Is.GreaterThan(300));
            Assert.That(compass.xMin, Is.GreaterThan(left.xMax));
            Assert.That(compass.xMax, Is.LessThan(detail.xMin));
            Assert.That(detail.width, Is.InRange(350, 450));
            var status = root.Q(className: "field-top").worldBound;
            Assert.That(status.width, Is.LessThan(800));
            Assert.That(status.Overlaps(compass), Is.False);
            var radius = root.Q(className: "inspection-radius");
            var label = radius.Q<Label>();
            Assert.That(label.worldBound.xMax, Is.LessThanOrEqualTo(radius.worldBound.xMax));
            Assert.That(left.width, Is.GreaterThan(250));
            Assert.That(left.width, Is.LessThanOrEqualTo(480));
            Assert.That(left.yMin, Is.InRange(55, 66));
            Assert.That(left.yMax, Is.LessThan(420), "Keep clear of the spray hand");
            Assert.That(root.Q(className: "inspection-competitors"), Is.Null);
            var picture = root.Q(className: "inspection-portrait");
            Assert.That(picture.style.backgroundImage.value.texture, Is.Not.Null);
            Assert.That(picture.worldBound.width / picture.worldBound.height, Is.EqualTo(.8f).Within(.03f));
            Assert.That(picture.worldBound.xMax, Is.LessThan(root.Q(className: "inspection-identity").worldBound.xMin));
            Assert.That(left.xMax, Is.LessThan(detail.xMin));
            Assert.That(Mathf.Max(left.yMax, detail.yMax), Is.LessThan(tools.yMin));
        }
    }

    static void Set(object target, string field, object value) =>
        target.GetType().GetField(field, BindingFlags.Instance | BindingFlags.NonPublic).SetValue(target, value);

    static object WritableWalk()
    {
        var session = Make("RackSession");
        Set(session, "<Ready>k__BackingField", true);
        Set(session, "areaId", "MA-A");
        Set(session, "plantingSupported", true);
        return session;
    }

    static object Tool(object session) => Make("RackPlanting", session, null, null, null, Make("RackNotices"), null);

    // Drive the same gesture dispatcher as the walk. No input event should
    // reach the ground ray or the paint path while a different UI owns it.
    static bool Gesture(object tool, bool toggle = false, bool paint = false, bool click = false,
        bool focused = true, bool locked = true, bool wasLocked = true, bool menu = false, bool tablet = false)
    {
        bool gesture = (bool)Runtime("RackGestures").GetMethod("CanSpray")
            .Invoke(null, new object[] { focused, locked, wasLocked, menu, tablet });
        return (bool)Call(tool, "Handle", gesture, toggle, paint, false, click, 0f,
            focused && locked && !menu && !tablet, null, 4f);
    }

    [UnityTest]
    public IEnumerator PlantingConsumesTheToggleAndOnlyOneToolOwnsAClick()
    {
        using var session = (IDisposable)WritableWalk();
        using var tool = (IDisposable)Tool(session);
        Assert.That(Gesture(tool, toggle: true, click: true), Is.True);
        Assert.That(Get(tool, "Active"), Is.True);
        yield return null;
        Assert.That(Gesture(tool, toggle: true, click: true), Is.True);
        Assert.That(Get(tool, "Active"), Is.False);
        Gesture(tool, toggle: true);
        Assert.That(Gesture(tool, paint: true), Is.False);
        Assert.That(Get(tool, "Active"), Is.False);
        Assert.That(Get(session, "Sending"), Is.False);
    }

    [UnityTest]
    public IEnumerator TabletPauseEscapeAndLostFocusCannotPlant()
    {
        using var session = (IDisposable)WritableWalk();
        using var tool = (IDisposable)Tool(session);
        var stand = Make("RackStand", session, null, Array.Empty<ResourceRequest>());
        Set(stand, "planting", tool);
        var display = Make("RackDisplay");
        Gesture(tool, toggle: true);
        Assert.That(Gesture(tool, click: true, tablet: true), Is.True);
        Assert.That(Gesture(tool, click: true, menu: true), Is.True);
        Assert.That(Gesture(tool, click: true, focused: false), Is.True);
        Assert.That(Gesture(tool, click: true, locked: false), Is.True);
        Call(display, "Open", Enum.Parse(Runtime("TabletPage"), "Map"));
        Assert.That(Call(stand, "Escape", display), Is.False);
        Assert.That(Get(tool, "Active"), Is.True);
        yield return null;
        Assert.That(Call(stand, "Escape", Make("RackDisplay")), Is.True);
        Assert.That(Get(tool, "Active"), Is.False);
        Assert.That(Get(session, "Sending"), Is.False);
    }

    [UnityTest]
    public IEnumerator ASecondClickWaitsAndReadOnlyWalksCannotEquip()
    {
        using var session = (IDisposable)WritableWalk();
        using var tool = (IDisposable)Tool(session);
        Gesture(tool, toggle: true);
        Set(session, "<SendingPlanting>k__BackingField", true);
        Assert.That(Gesture(tool, click: true), Is.True);
        yield return null;
        Assert.That(Gesture(tool, click: true), Is.True);
        Set(session, "<SendingPlanting>k__BackingField", false);
        foreach (var property in new[] { "ObserveOnly", "Approved", "Teaching" })
        {
            Set(session, "<" + property + ">k__BackingField", true);
            Assert.That(Gesture(tool, toggle: true, click: true), Is.False);
            Assert.That(Get(tool, "Active"), Is.False);
            Set(session, "<" + property + ">k__BackingField", false);
        }
        Assert.That(Get(session, "Sending"), Is.False);
    }

    [UnityTest]
    public IEnumerator OpenTabletDrawsThePlannedSproutAndErasesItOnUndo()
    {
        if (!Camera.main) cameraObject = new GameObject("Test eye", typeof(Camera)) { tag = "MainCamera" };
        var tablet = Make("RackTablet", (object)null);
        var display = Make("RackDisplay");
        Call(display, "Open", Enum.Parse(Runtime("TabletPage"), "Map"));
        var rack = new Rect(0, 0, 20, 40);
        var maps = Array.CreateInstance(Runtime("RackMapSummary"), 1);
        maps.SetValue(Make("RackMapSummary", 0, rack, Array.CreateInstance(Runtime("RackCrown"), 0), null, false), 0);
        var ctor = Runtime("RackHudState").GetConstructors().Single();
        void Render(Vector2[] plans)
        {
            // Keep the framing, player and map references fixed so only the order reply can trigger a repaint.
            var values = ctor.GetParameters().Select(p => p.Name switch {
                "display" => display,
                "summaries" => maps,
                "available" or "rackCount" => 1,
                "heading" => Vector2.up,
                "position" => new Vector2(5, 5),
                "plannedPlanting" => plans,
                _ => p.ParameterType.IsValueType ? Activator.CreateInstance(p.ParameterType) : null
            }).ToArray();
            Call(tablet, "Render", ctor.Invoke(values));
        }

        var canvas = (VisualElement)Runtime("RackTablet").GetField("canvas",
            BindingFlags.NonPublic | BindingFlags.Instance).GetValue(tablet);
        int paints = 0;
        canvas.generateVisualContent += _ => paints++;
        // The one rack is centred on the glass. Sample the sprout itself, away from the player and rack edges.
        var pixels = new Texture2D(24, 24, TextureFormat.RGBA32, false);
        bool SproutVisible()
        {
            var screen = (RenderTexture)Get(tablet, "ScreenImage");
            var centre = canvas.worldBound.center * (screen.width / 500f);
            var previous = RenderTexture.active;
            try
            {
                RenderTexture.active = screen;
                pixels.ReadPixels(new Rect(centre.x - 12, screen.height - centre.y - 12, 24, 24), 0, 0);
                return pixels.GetPixels32().Any(c => c.g > 150 && c.g > c.r + 70 && c.g > c.b + 40);
            }
            finally { RenderTexture.active = previous; }
        }

        try
        {
            for (int i = 0; i < 4; i++)
            {
                Render(Array.Empty<Vector2>());
                yield return null;
            }
            Assert.That(paints, Is.Positive, "The tablet must have drawn its initial map");
            Assert.That(SproutVisible(), Is.False);
            int before = paints;
            Render(new[] { rack.center });
            yield return null;
            Assert.That(paints, Is.GreaterThan(before), "Adding a plan must repaint the open map");
            Assert.That(SproutVisible(), Is.True, "The planned sprout must be drawn at the order position");
            before = paints;
            Render(Array.Empty<Vector2>());
            yield return null;
            Assert.That(paints, Is.GreaterThan(before), "Undo must repaint the open map");
            Assert.That(SproutVisible(), Is.False, "Undo must erase the planned sprout");
        }
        finally
        {
            Object.Destroy(pixels);
            Call(tablet, "Dispose");
        }
    }

    [UnityTest]
    public IEnumerator QuickUndoReplacesTheAddedNoticeOnTheNextHudFrame()
    {
        // Use the real floor height and ring geometry without loading a whole woodland.
        owner = new GameObject("Planting floor");
        owner.transform.localScale = new Vector3(10, 1, 10);
        const BindingFlags hidden = BindingFlags.NonPublic | BindingFlags.Instance;
        var floor = (MonoBehaviour)Runtime("WoodlandFloor").GetMethod("Enclose", BindingFlags.NonPublic | BindingFlags.Static)
            .Invoke(null, new object[] { owner.transform, Array.Empty<(Vector3, float)>(), null, null, null });
        floor.enabled = false;
        floor.transform.SetParent(owner.transform);
        var ground = System.Runtime.Serialization.FormatterServices.GetUninitializedObject(Runtime("RackGround"));
        Set(ground, "floor", floor);
        using var session = (IDisposable)WritableWalk();
        var notices = Make("RackNotices");
        using var tool = (IDisposable)Make("RackPlanting", session, null, ground, null, notices, null);
        var confirm = Runtime("RackPlanting").GetMethod("Confirm", hidden);
        var json = confirm.GetParameters()[0].ParameterType.GetMethod("Parse", new[] { typeof(string) });
        void Reply(string data)
        {
            confirm.Invoke(tool, new[] { json.Invoke(null, new object[] { data }) });
            Call(notices, "Advance", .016f, false);
        }
        Reply("{kind:'Plant',orderId:'P1',speciesId:'beech',xM:1,zM:1}");
        var points = Get(tool, "MapPoints");
        Assert.That(points, Is.EqualTo(new[] { new Vector2(1, 1) }));
        var added = Get(notices, "Current");
        yield return null;
        Reply("{kind:'Remove',orderId:'P1'}");
        Assert.That(Get(tool, "MapPoints"), Is.Empty);
        Assert.That(Get(tool, "MapPoints"), Is.Not.SameAs(points), "Undo must invalidate the tablet drawing");
        Assert.That(Get(notices, "Current"), Is.EqualTo("Planting removed from the Work Plan."));
        Assert.That(added, Is.EqualTo("Planned planting added to the Work Plan."));

        var pending = Make("RackNotices");
        using var second = (IDisposable)Make("RackPlanting", session, null, ground, null, pending, null);
        confirm.Invoke(second, new[] { json.Invoke(null, new object[] { "{kind:'Plant',orderId:'P2',speciesId:'beech',xM:2,zM:1}" }) });
        Assert.That(Get(pending, "Current"), Is.EqualTo(added));
        Set(session, "<RemovingOrder>k__BackingField", "P2");
        Call(pending, "Advance", .016f, true);
        Assert.That(Get(pending, "Current"), Is.Null, "Withdraw added while waiting for the Undo reply");
    }

    [UnityTest]
    public IEnumerator LeavingDestroysTheGhostAndItsPrivateMaterials()
    {
        using var session = (IDisposable)WritableWalk();
        var tool = Tool(session);
        var stand = Make("RackStand", session, null, Array.Empty<ResourceRequest>());
        Set(stand, "planting", tool);
        Gesture(tool, toggle: true);
        Runtime("RackPlanting").GetMethod("CreateGhost", BindingFlags.Instance | BindingFlags.NonPublic).Invoke(tool, null);
        var ghost = GameObject.Find("Planting ghost");
        var ink = ghost.GetComponentInChildren<Renderer>().sharedMaterial;
        var ring = ghost.transform.Find("Planting ring");
        var ringInk = ring.GetComponent<Renderer>().sharedMaterials;
        var mesh = ring.GetComponent<MeshFilter>().sharedMesh;
        Call(stand, "ClosePlanting");
        yield return null;
        Assert.That(!ghost && !ink && !mesh && ringInk.All(m => !m), Is.True);
        Assert.That(Resources.Load<Material>("HeroTools/SprayMist"), Is.Not.Null);
    }

    [UnityTest]
    public IEnumerator PlantingChipLeavesTheCentreAndGuideSpaceClearAtBothSizes()
    {
        owner = new GameObject("Planting HUD");
        panel = ScriptableObject.CreateInstance<PanelSettings>();
        panel.themeStyleSheet = Resources.Load<ThemeStyleSheet>("ScenarioOneUiTheme");
        var document = owner.AddComponent<UIDocument>();
        document.panelSettings = panel;
        var root = document.rootVisualElement;
        root.style.width = 1600;
        root.style.height = 900;
        var hud = Make("RackWalkHud", root);
        var display = Make("RackDisplay");
        var ctor = Runtime("RackHudState").GetConstructors().Single();
        var values = ctor.GetParameters().Select(p => p.Name switch {
            "display" => display,
            "marking" or "canPlant" => (object)true,
            "plantingChip" => "European beech   ·   Very shaded here.",
            "cue" => Make("RackCue", "R1-99", "MA-A-0099", Vector2.up * 15, Vector2.zero, Vector2.up),
            _ => p.ParameterType.IsValueType ? Activator.CreateInstance(p.ParameterType) : null
        }).ToArray();
        foreach (bool compact in new[] { false, true })
        {
            panel.scale = compact ? .8f : 1.2f;
            root.EnableInClassList("compact", compact);
            Call(hud, "Render", ctor.Invoke(values));
            yield return null;
            yield return null;
            var chip = root.Q(className: "planting-chip").worldBound;
            var bar = root.Q(className: "field-bottom").worldBound;
            Assert.That(chip.width, Is.GreaterThan(200));
            Assert.That(chip.yMin, Is.GreaterThanOrEqualTo(bar.yMin));
            Assert.That(chip.yMax, Is.LessThanOrEqualTo(bar.yMax));
            Assert.That(chip.Overlaps(root.Q(className: "field-controls").worldBound), Is.False);
            Assert.That(chip.Overlaps(root.Q(className: "walk-compass").worldBound), Is.False);
            Assert.That(chip.Overlaps(new Rect(690, 130, 220, 390)), Is.False);
            Assert.That(root.Q("walk-guide").resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
            Assert.That(root.Q(className: "walk-objectives").resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
        }
    }
}
