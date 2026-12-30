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
        Assert.That(Call(display, "ToggleObjectives"), Is.True);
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
            var detail = root.Q("objective-detail").worldBound;
            var left = root.Q(className: "inspector").worldBound;
            var tools = root.Q(className: "field-bottom").worldBound;
            var compass = root.Q(className: "walk-compass").worldBound;
            Assert.That(compass.width, Is.GreaterThan(300));
            Assert.That(compass.xMin, Is.GreaterThan(left.xMax));
            Assert.That(compass.yMax, Is.LessThan(detail.yMin));
            Assert.That(detail.width, Is.GreaterThan(950));
            Assert.That(detail.yMax, Is.LessThan(435), "clear of the reticle");
            Assert.That(compass.yMin, Is.GreaterThan(root.Q(className: "field-top").worldBound.yMax));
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
}
