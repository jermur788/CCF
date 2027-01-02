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
    public IEnumerator OpeningPictureStaysAboveTheFirstWalkHud()
    {
        owner = new GameObject("Opening handoff");
        panel = ScriptableObject.CreateInstance<PanelSettings>();
        panel.themeStyleSheet = Resources.Load<ThemeStyleSheet>("ScenarioOneUiTheme");
        var document = owner.AddComponent<UIDocument>();
        document.panelSettings = panel;
        var root = document.rootVisualElement;
        root.styleSheets.Add(Resources.Load<StyleSheet>("ScenarioOneUi"));
        var menu = (MonoBehaviour)owner.AddComponent(Runtime("StandaloneSessionMenu"));
        menu.enabled = false;
        menu.GetType().GetMethod("BuildOpeningScreen", BindingFlags.Instance | BindingFlags.NonPublic)
            .Invoke(menu, new object[] { root });
        var title = root.Q("opening-screen");
        var hud = Make("RackWalkHud", root);
        Call(hud, "Show", true);
        var display = Make("RackDisplay");
        var ctor = Runtime("RackHudState").GetConstructors().Single();
        var args = ctor.GetParameters().Select(p => p.Name == "display" ? display :
            p.ParameterType.IsValueType ? Activator.CreateInstance(p.ParameterType) : null).ToArray();
        Call(hud, "Render", ctor.Invoke(args));
        yield return null;
        yield return null;
        Assert.That(root[root.childCount - 1], Is.SameAs(title));
        Assert.That(title.resolvedStyle.opacity, Is.EqualTo(1));
        Assert.That(title.worldBound, Is.EqualTo(root.worldBound));
        Assert.That(title.style.backgroundImage.value.texture, Is.SameAs(Resources.Load<Texture2D>("CcfOpeningTitle")));
        title.RemoveFromHierarchy();
        yield return null;
        Assert.That(root.Q(className: "rack-hud").resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
        Assert.That(root.Q("journal-loading").resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
    }

    [UnityTest]
    public IEnumerator GroundPinAndInteriorLessonShareTheCompassWithoutSharingProgress()
    {
        var read = Runtime("RackGroundPin").GetMethod("Read");
        var json = read.GetParameters()[0].ParameterType;
        object Parse(string data) => json.GetMethod("Parse", new[] { typeof(string) }).Invoke(null, new object[] { data });
        var snapshot = Parse(@"{stand:{bounds:{minXM:0,minZM:0,maxXM:40,maxZM:40}},
            rack:{areaId:'MA-A',polygon:[{xM:0,zM:0},{xM:20,zM:0},{xM:20,zM:40},{xM:0,zM:40}]},
            walk:{groundPin:{x:12.25,z:31.25,rackId:'MA-A',label:'<b>Beech</b>'}}}");
        var pin = read.Invoke(null, new[] { snapshot, Array.CreateInstance(json, 0) });
        var spot = (Vector2)Get(pin, "Point");
        Assert.That(spot, Is.EqualTo(new Vector2(12.25f, 31.25f)));
        var map = Make("RackMapSummary", 0, new Rect(0, 0, 20, 40), Array.CreateInstance(Runtime("RackCrown"), 0), null, false);
        var floor = Runtime("RackRegeneration").GetMethod("Read").Invoke(null, new[] { Parse(@"{gridCellM:2,cells:[
            {column:0,row:4,centreXM:1,centreZM:9,light:0.9},
            {column:5,row:4,centreXM:11,centreZM:9,light:0.6},
            {column:3,row:4,centreXM:7,centreZM:9,light:0.1}]}") });
        var visit = Make("RackFieldVisit", Enum.Parse(Runtime("RackVisit"), "Gap"), 8, map, snapshot, floor);
        var bright = (Vector2)Get(visit, "Destination");
        Assert.That(bright, Is.EqualTo(new Vector2(11, 9)));
        var method = visit.GetType().GetMethod("Guide");
        object Observe(Vector2 point) => method.Invoke(visit, new object[] {
            point, -.8f, false, Vector2.up, false, false, default(Rect), true, true, null, true, null,
            Enum.Parse(Runtime("RackLens"), "Off"), Enum.Parse(Runtime("TabletPage"), "Map"), false, null });
        var guide = Observe(spot);
        Assert.That(Get(visit, "Destination"), Is.EqualTo(bright));

        owner = new GameObject("Ground pin compass");
        panel = ScriptableObject.CreateInstance<PanelSettings>();
        panel.themeStyleSheet = Resources.Load<ThemeStyleSheet>("ScenarioOneUiTheme");
        var document = owner.AddComponent<UIDocument>();
        document.panelSettings = panel;
        var root = document.rootVisualElement;
        var hud = Make("RackWalkHud", root);
        var display = Make("RackDisplay");
        var ctor = Runtime("RackHudState").GetConstructors().Single();
        void Frame(float depth, bool show)
        {
            var args = ctor.GetParameters().Select(p => p.Name switch {
                "display" => display,
                "guide" => guide,
                "step" => Enum.Parse(Runtime("RackStep"), "Gap"),
                "cue" => Make("RackCue", "R1-99", "MA-A-0099", Vector2.up, Vector2.zero, Vector2.up),
                "mapPin" when show => Make("RackCue", Get(pin, "Label"), null, spot, spot, Vector2.up),
                "pinViewport" => new Vector3(.5f, .5f, depth),
                _ => p.ParameterType.IsValueType ? Activator.CreateInstance(p.ParameterType) : null
            }).ToArray();
            Call(hud, "Render", ctor.Invoke(args));
        }
        Frame(1, true);
        yield return null;
        yield return null;
        var label = root.Q<Label>(className: "pin-label");
        Assert.That(label.enableRichText, Is.False);
        Assert.That(label.text, Is.EqualTo("<b>Beech</b>"));
        Assert.That(root.Q<Label>(className: "compass-name").text, Is.EqualTo("R1-99"));
        var marker = root.Q(className: "ground-pin");
        Assert.That(marker.resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
        Frame(-1, true);
        yield return null;
        Assert.That(marker.style.display.value, Is.EqualTo(DisplayStyle.None));
        Frame(1, false);
        yield return null;
        Assert.That(root.Q(className: "pin-row").style.display.value, Is.EqualTo(DisplayStyle.None));
        Observe(bright);
        Assert.That(Get(visit, "Destination"), Is.EqualTo(new Vector2(7, 9)));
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
    public IEnumerator MapLayersStayClippedAboveTheRackButtons()
    {
        if (!Camera.main) cameraObject = new GameObject("Test eye", typeof(Camera)) { tag = "MainCamera" };
        var tablet = Make("RackTablet", new object[] { null });
        try
        {
            var body = Runtime("RackTablet").GetField("body", BindingFlags.NonPublic | BindingFlags.Instance).GetValue(tablet);
            var root = (VisualElement)Get(body, "Root");
            foreach (string pose in new[] { "Present", "FullMap", "Present" })
            {
                Call(body, pose);
                yield return null;
                yield return null;
                var plot = root.Q(className: "tablet-plot");
                var footer = root.Q(className: "map-footer");
                Assert.That(plot.childCount, Is.EqualTo(4));
                Assert.That(plot.style.overflow.value, Is.EqualTo(Overflow.Hidden));
                Assert.That(plot.worldBound.height, Is.GreaterThan(0));
                if (pose == "Present")
                    Assert.That(plot.worldBound.yMax, Is.LessThanOrEqualTo(footer.worldBound.yMin + .01f));
            }
        }
        finally { Call(tablet, "Dispose"); }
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
        var step = Enum.Parse(Runtime("RackStep"), "OwnCrop");
        Call(display, "FollowStep", step, true);
        var report = Make("RackFirstReport");
        report.GetType().GetField("Step").SetValue(report, step);
        var guide = Runtime("RackCoach").GetMethod("FirstGuide", BindingFlags.Static | BindingFlags.NonPublic)
            .Invoke(null, new object[] { report, null, null, Enum.Parse(Runtime("RackLens"), "Off") });
        var ctor = Runtime("RackHudState").GetConstructors().Single();
        var values = ctor.GetParameters().Select(p => p.Name switch {
            "display" => display,
            "marking" or "teaching" => (object)true,
            "page" => Enum.Parse(Runtime("RackPage"), "Inspect"),
            "step" => step,
            "guide" => guide,
            "cue" => Make("RackCue", "R1-99", "MA-A-0099", Vector2.up * 15, Vector2.zero, Vector2.up),
            "inspection" => Make("RackInspection", "Rack 12 · Tree P12345", "beech", "ApprovedFell", true, 126.7f, 38.3f,
                "Coarse branching and forked stem", "ClassC", "CoDominant", 12.5f, false),
            _ => p.ParameterType.IsValueType ? Activator.CreateInstance(p.ParameterType) : null
        }).ToArray();
        int inspection = Array.FindIndex(ctor.GetParameters(), p => p.Name == "inspection");
        var pair = values[inspection];
        foreach (bool compact in new[] { false, true })
        {
            // The HUD scales from a 1600 × 900 reference. Exercise both
            // physical sizes, including the compact guide at 720p.
            values[inspection] = pair;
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
            Assert.That(root.Q(className: "field-top").resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
            Assert.That(status.width, Is.InRange(1540, 1560), "Full journal between the two page margins");
            Assert.That(status.yMax, Is.LessThanOrEqualTo(61));
            Assert.That(status.Overlaps(compass), Is.False);
            Assert.That(status.Overlaps(left), Is.False);
            Assert.That(status.Overlaps(detail), Is.False);
            Assert.That(root.Q("journal-objective").resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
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
            CheckTiles("Co-dominant", "Coarse branching\nForked trunk");
            values[inspection] = Make("RackInspection", "Rack 12 · Tree 145", "beech", "ApprovedFell", true,
                126.7f, 38.3f, "Coarse branching", "ClassC", "Subdominant", 12.5f, false);
            Call(hud, "Render", ctor.Invoke(values));
            yield return null;
            yield return null;
            CheckTiles("Subdominant", "Coarse branching");
        }

        void CheckTiles(string crown, string traits)
        {
            var stats = root.Q(className: "inspection-stats");
            var form = root.Q(className: "inspection-form");
            var card = root.Q(className: "inspector").worldBound;
            Debug.Log($"Inspector scale {panel.scale} bottom {card.yMax} stats {stats.worldBound} form {form.worldBound}");
            Assert.That(form.childCount, Is.EqualTo(3));
            Assert.That(form.worldBound.yMin, Is.GreaterThan(stats.worldBound.yMax));
            for (int i = 0; i < 3; i++)
            {
                var tile = form.ElementAt(i);
                var above = stats.ElementAt(i).worldBound;
                Assert.That(tile.worldBound.xMin, Is.EqualTo(above.xMin).Within(1));
                Assert.That(tile.worldBound.width, Is.EqualTo(above.width).Within(1));
                Assert.That(tile.worldBound.yMax, Is.EqualTo(form.worldBound.yMax).Within(1));
                var value = tile.Q<Label>(className: "inspection-form-strong");
                Assert.That(value.text, Is.EqualTo(new[] { "Class C", crown, traits }[i]));
                foreach (var label in tile.Query<Label>().ToList())
                {
                    var size = label.MeasureTextSize(label.text, 0, VisualElement.MeasureMode.Undefined,
                        0, VisualElement.MeasureMode.Undefined);
                    Debug.Log($"Inspector {label.text} needs {size} available {label.contentRect.size}");
                    Assert.That(size.x, Is.LessThanOrEqualTo(label.contentRect.width), label.text);
                    Assert.That(size.y, Is.LessThanOrEqualTo(label.contentRect.height + 1), label.text);
                    Assert.That(label.worldBound.xMax, Is.LessThanOrEqualTo(tile.worldBound.xMax));
                    Assert.That(label.worldBound.yMax, Is.LessThanOrEqualTo(tile.worldBound.yMax));
                }
            }
            // The raised can begins at y=372 at 720p. Leave 60 pixels at that scale.
            Assert.That(card.yMax, Is.LessThanOrEqualTo((372 - 60) / .8f));
        }
    }

    [UnityTest]
    public IEnumerator JournalClearsTheMinimapTabletAndCompassAndStaysStillBetweenChanges()
    {
        if (!Camera.main) cameraObject = new GameObject("Test eye", typeof(Camera)) { tag = "MainCamera" };
        owner = new GameObject("Journal panel");
        panel = ScriptableObject.CreateInstance<PanelSettings>();
        panel.themeStyleSheet = Resources.Load<ThemeStyleSheet>("ScenarioOneUiTheme");
        var document = owner.AddComponent<UIDocument>();
        document.panelSettings = panel;
        var root = document.rootVisualElement;
        root.style.width = 1600;
        root.style.height = 900;
        var hud = Make("RackWalkHud", root);
        var display = Make("RackDisplay");
        var maps = Array.CreateInstance(Runtime("RackMapSummary"), 1);
        maps.SetValue(Make("RackMapSummary", 0, new Rect(0, 0, 20, 40),
            Array.CreateInstance(Runtime("RackCrown"), 0), null, false), 0);
        var ctor = Runtime("RackHudState").GetConstructors().Single();
        void Frame(bool spraying = false, bool look = false, bool inspect = false, bool preview = false, bool plant = false)
        {
            var args = ctor.GetParameters().Select(p => p.Name switch {
                "display" => display,
                "summaries" => maps,
                "available" or "rackCount" => 1,
                "year" => 4,
                "hasProgress" or "homeRack" => true,
                "marking" => !look,
                "readOnlyReason" => look ? "Work Plan already approved" : null,
                "previewing" => preview,
                "canPlant" => plant,
                "plantingChip" => plant ? "Oak" : null,
                "page" => Enum.Parse(Runtime("RackPage"), inspect ? "Inspect" : "Hidden"),
                "inspection" => inspect ? Make("RackInspection", "Rack 1 · Tree 3", "beech", "", true,
                    32f, 19f, "Straight bole", "ClassA", "Dominant", 2f, false) : null,
                "spray" => spraying ? "CropTree" : null,
                "heading" => Vector2.up,
                "position" => new Vector2(5, 5),
                "step" => Enum.Parse(Runtime("RackStep"), "Free"),
                _ => p.ParameterType.IsValueType ? Activator.CreateInstance(p.ParameterType) : null
            }).ToArray();
            Call(hud, "Render", ctor.Invoke(args));
        }
        var line = root.Q(className: "field-top");
        int paints = 0;
        line.Q("sprig").generateVisualContent += _ => paints++;
        string key = "CCF.RackWalk.Minimap";
        int saved = PlayerPrefs.GetInt(key, -1);
        try
        {
            PlayerPrefs.SetInt(key, 1);
            foreach (bool compact in new[] { false, true })
            {
                panel.scale = compact ? .8f : 1.2f;
                root.EnableInClassList("compact", compact);
                Frame();
                yield return null;
                yield return null;
                var map = root.Q(className: "corner-map");
                Assert.That(map.resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
                Assert.That(map.worldBound.width, Is.Positive);
                Assert.That(line.worldBound.yMax, Is.LessThan(map.worldBound.yMin));
                Assert.That(line.Q<Label>("journal-year").text, Is.EqualTo("Year 4"));
                Assert.That(line.Q("journal-marks").resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
                var before = line.Q("journal-heading").worldBound;
                Frame(true);
                yield return null;
                yield return null;
                Assert.That(line.Q("journal-marks").resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
                Assert.That(line.Q("journal-heading").worldBound, Is.EqualTo(before));
                Assert.That(paints, Is.Positive);
                int initial = paints;
                for (int i = 0; i < 3; i++)
                {
                    Frame(true);
                    yield return null;
                }
                Assert.That(paints, Is.EqualTo(initial));
                Call(display, "Toggle");
                Frame(true);
                yield return null;
                yield return null;
                Assert.That(line.resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
                Assert.That(line.Q<Label>("journal-objective").text, Is.EqualTo("Field Tablet   ·   Read only"));
                Assert.That(line.worldBound.Overlaps(root.Q(className: "tablet-bar").worldBound), Is.False);
                Assert.That(line.Q("journal-objective").worldBound.Overlaps(root.Q(className: "walk-compass").worldBound), Is.False);
                Call(display, "ToggleSize");
                Frame();
                yield return null;
                Assert.That(line.resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
                Call(display, "Toggle");
                Frame();
                yield return null;
                Assert.That(line.resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));

                var slot = line.Q("journal-slot");
                var hint = line.Q<Label>("journal-objective");
                var reason = line.Q<Label>("journal-message");
                var inspector = root.Q(className: "inspector");
                var bar = root.Q(className: "tablet-bar");
                var compass = root.Q(className: "walk-compass");
                void CheckPrompt(VisualElement panelItem, string expected)
                {
                    Assert.That(line.resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
                    Assert.That(reason.resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
                    Assert.That(reason.text, Is.EqualTo("Work Plan already approved"));
                    Assert.That(hint.resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
                    Assert.That(hint.text, Is.EqualTo(expected));
                    Assert.That(slot.worldBound.xMax, Is.EqualTo(line.worldBound.xMax).Within(1));
                    Assert.That(line.Q("journal-heading").resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
                    Assert.That(line.Q<Label>("journal-rack").text, Is.EqualTo("Rack 1"));
                    if (panelItem != null)
                    {
                        Assert.That(panelItem.resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
                        Assert.That(panelItem.worldBound.width, Is.Positive);
                        Assert.That(panelItem.worldBound.Overlaps(hint.worldBound), Is.False);
                        Assert.That(panelItem.worldBound.Overlaps(line.worldBound), Is.False);
                    }
                    Assert.That(compass.worldBound.Overlaps(hint.worldBound), Is.False);
                }
                const string help = "Look only   ·   [E] Inspect   ·   [Tab] Field Tablet";
                for (int mode = 0; mode < 3; mode++)
                {
                    Frame(look: true);
                    yield return null;
                    yield return null;
                    CheckPrompt(mode == 2 ? null : map, help);
                    if (mode == 2) Assert.That(map.resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
                    Frame(look: true, inspect: true);
                    yield return null;
                    yield return null;
                    CheckPrompt(inspector, help);
                    Call(display, "Toggle");
                    Frame(look: true);
                    yield return null;
                    yield return null;
                    CheckPrompt(bar, "Field Tablet   ·   Read only");
                    Call(display, "ToggleSize");
                    Frame(look: true);
                    yield return null;
                    Assert.That(line.resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
                    Call(display, "Toggle");
                    Frame(preview: true, inspect: true);
                    yield return null;
                    yield return null;
                    Assert.That(line.resolvedStyle.display, Is.EqualTo(DisplayStyle.Flex));
                    Assert.That(reason.text, Does.Contain("[Q] Hide outlines"));
                    Assert.That(reason.worldBound.xMin, Is.GreaterThan(compass.worldBound.xMax));
                    Assert.That(reason.worldBound.Overlaps(inspector.worldBound), Is.False);
                    Frame(plant: true);
                    yield return null;
                    yield return null;
                    Assert.That(line.resolvedStyle.display, Is.EqualTo(mode == 0 ? DisplayStyle.Flex : DisplayStyle.None));
                    Assert.That(hint.text, Is.EqualTo("Planting   ·   Draft only"));
                    Assert.That(root.Q(className: "sight-tool").resolvedStyle.display,
                        Is.EqualTo(mode == 1 ? DisplayStyle.Flex : DisplayStyle.None));
                    Call(display, "CycleHud");
                }
            }
        }
        finally
        {
            if (saved == -1) PlayerPrefs.DeleteKey(key);
            else PlayerPrefs.SetInt(key, saved);
        }
    }

    [UnityTest]
    public IEnumerator JournalPaintsTheSprigThreeDistinctMarksAndASoftFade()
    {
        owner = new GameObject("Journal ink");
        panel = ScriptableObject.CreateInstance<PanelSettings>();
        panel.themeStyleSheet = Resources.Load<ThemeStyleSheet>("ScenarioOneUiTheme");
        var target = new RenderTexture(1600, 900, 24);
        var pixels = new Texture2D(1600, 210, TextureFormat.RGBA32, false);
        try
        {
            panel.targetTexture = target;
            var document = owner.AddComponent<UIDocument>();
            document.panelSettings = panel;
            var root = document.rootVisualElement;
            root.style.backgroundColor = Color.white;
            var hud = Make("RackWalkHud", root);
            var ctor = Runtime("RackHudState").GetConstructors().Single();
            var args = ctor.GetParameters().Select(p => p.Name switch {
                "display" => Make("RackDisplay"),
                "marking" or "hasProgress" => true,
                "year" => 4,
                "progress" => Make("RackCounts", 2, 1, 3),
                _ => p.ParameterType.IsValueType ? Activator.CreateInstance(p.ParameterType) : null
            }).ToArray();
            Call(hud, "Render", ctor.Invoke(args));
            for (int i = 0; i < 4; i++) yield return null;
            var previous = RenderTexture.active;
            try
            {
                RenderTexture.active = target;
                pixels.ReadPixels(new Rect(0, 690, 1600, 210), 0, 0);
            }
            finally { RenderTexture.active = previous; }

            int Ink(string name, Func<Color, bool> matches)
            {
                var rect = root.Q(name).worldBound;
                int count = 0;
                for (int x = Mathf.CeilToInt(rect.xMin); x < rect.xMax; x++)
                    for (int y = Mathf.CeilToInt(rect.yMin); y < rect.yMax; y++)
                        if (matches(pixels.GetPixel(x, 209 - y))) count++;
                return count;
            }
            var journal = root.Q(className: "field-top");
            Assert.That(journal.parent.IndexOf(journal), Is.Zero, "the shade must be behind all other overlays");
            Assert.That(Ink("journal-year", c => c.grayscale > .8f), Is.GreaterThan(35));
            Assert.That(Ink("journal-rack", c => c.r > .8f && c.g > .65f), Is.GreaterThan(20));
            Assert.That(Ink("sprig", c => c.g > .6f && c.g > c.r && c.r > c.b), Is.GreaterThan(35));
            Assert.That(Ink("CropTree", c => c.b > .7f && c.b > c.r + .25f), Is.GreaterThan(30));
            Assert.That(Ink("HabitatTree", c => c.r > .8f && c.g > .8f && c.b > .65f), Is.GreaterThan(30));
            Assert.That(Ink("PendingFell", c => c.r > .8f && c.r > c.g + .22f), Is.GreaterThan(30));
            // No other overlay reaches this column, even under the guide.
            float Light(int y) => pixels.GetPixel(500, 209 - y).grayscale;
            Assert.That(Light(20), Is.LessThan(.5f));
            Assert.That(Light(102) - Light(78), Is.GreaterThan(.08f), "the fade must already be lifting under the compass");
            Assert.That(Light(105), Is.GreaterThan(Light(20)));
            Assert.That(Light(140), Is.GreaterThan(Light(105)));
            Assert.That(Light(200), Is.GreaterThan(.95f));
            for (int y = 1; y <= 200; y++)
                Assert.That(Mathf.Abs(Light(y) - Light(y - 1)), Is.LessThan(.04f), $"hard edge at {y}");
        }
        finally
        {
            panel.targetTexture = null;
            Object.Destroy(pixels);
            Object.Destroy(target);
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
    bool Gesture(object tool, bool toggle = false, bool paint = false, bool click = false,
        bool focused = true, bool locked = true, bool wasLocked = true, bool menu = false, bool tablet = false,
        bool lift = false)
    {
        if (!cameraObject)
        {
            cameraObject = new GameObject("Planting eye", typeof(Camera));
            cameraObject.GetComponent<Camera>().enabled = false;
        }
        bool gesture = (bool)Runtime("RackGestures").GetMethod("CanSpray")
            .Invoke(null, new object[] { focused, locked, wasLocked, menu, tablet });
        return (bool)Call(tool, "Handle", gesture, toggle, paint, false, click, 0f,
            focused && locked && !menu && !tablet, cameraObject.transform, 4f, lift, false, false);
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
        Assert.That(Gesture(tool, lift: true), Is.True);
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

    // Sample the real tablet texture. Use colour ranges and the shape of the symbol in panel units
    // so a different pixel density or antialiased edge need not produce identical pixels.
    static void CheckSprout(RenderTexture screen, Texture2D sample, Vector2 centre, string site,
        bool present, bool planned = false)
    {
        float density = screen.width / 500f; // Upright glass is 500 panel units wide.
        var origin = Vector2Int.RoundToInt(centre - Vector2.one * (sample.width / 2));
        var previous = RenderTexture.active;
        try
        {
            RenderTexture.active = screen;
            sample.ReadPixels(new Rect(origin, new Vector2(sample.width, sample.height)), 0, 0);
        }
        finally { RenderTexture.active = previous; }

        bool left = false, right = false, stem = false, backing = false;
        var gold = new bool[36];
        var pixels = sample.GetPixels32();
        for (int i = 0; i < pixels.Length; i++)
        {
            var c = pixels[i];
            var offset = new Vector2(i % sample.width + .5f, i / sample.width + .5f);
            var d = (origin + offset - centre) / density;
            if (d.magnitude < 6 && c.g > 150 && c.g > c.r + 70 && c.g > c.b + 40)
            {
                left |= d.x < -2 && d.y > 0;
                right |= d.x > 2 && d.y > 0;
                stem |= d.y < -2 && Mathf.Abs(d.x) < 2;
            }
            if (d.magnitude < 6 && Mathf.Abs(d.x) > 2 && d.y < -1)
                backing |= c.g > c.r && c.g < 60;
            if (d.magnitude is > 6 and < 10 && c.r > 160 && c.r > c.g && c.g > c.b + 40)
            {
                float angle = Mathf.Repeat(Mathf.Atan2(d.y, d.x) * Mathf.Rad2Deg, 360);
                gold[(int)(angle / 10) % gold.Length] = true;
            }
        }
        Assert.That(left || right || stem, Is.EqualTo(present), site + " green sprout");
        if (present)
        {
            Assert.That(left && right && stem, Is.True, site + " needs both leaves and a stem");
            Assert.That(backing, Is.True, site + " needs a dark backing");
        }
        // Several separate arcs distinguish dashes from a solid ring or a stray gold pixel.
        int arcs = gold.Where((lit, i) => lit && !gold[(i + 1) % gold.Length]).Count();
        if (planned) Assert.That(arcs, Is.AtLeast(3), site + " needs a dashed gold ring");
        else Assert.That(gold.Any(lit => lit), Is.False, site + " must have no gold ring");
    }

    [UnityTest]
    public IEnumerator TwoRackTabletStaysZoomedOutAfterLayoutAndRemembersWheelZoom()
    {
        if (!Camera.main) cameraObject = new GameObject("Test eye", typeof(Camera)) { tag = "MainCamera" };
        var tablet = Make("RackTablet", (object)null);
        try
        {
            var display = Make("RackDisplay");
            var maps = Array.CreateInstance(Runtime("RackMapSummary"), 2);
            for (int i = 0; i < 2; i++)
                maps.SetValue(Make("RackMapSummary", i, new Rect(i * 20, 0, 20, 40),
                    Array.CreateInstance(Runtime("RackCrown"), 0), null, false), i);
            var ctor = Runtime("RackHudState").GetConstructors().Single();
            var values = ctor.GetParameters().Select(p => p.Name switch {
                "display" => display,
                "summaries" => maps,
                "available" or "rackCount" => 2,
                "position" => new Vector2(10, 30),
                _ => p.ParameterType.IsValueType ? Activator.CreateInstance(p.ParameterType) : null
            }).ToArray();
            const BindingFlags flags = BindingFlags.NonPublic | BindingFlags.Instance;
            var view = Runtime("RackTablet").GetField("view", flags);
            var zoom = Runtime("RackTabletView").GetField("Zoom");
            foreach (float expected in new[] { 1f, 1.25f })
            {
                Call(display, "Toggle");
                for (int frame = 0; frame < 4; frame++)
                {
                    Call(tablet, "Render", ctor.Invoke(values));
                    yield return null;
                }
                Assert.That(zoom.GetValue(view.GetValue(tablet)), Is.EqualTo(expected));
                if (expected == 1)
                    Runtime("RackTablet").GetMethod("ZoomBy", flags).Invoke(tablet, new object[] { 1.25f, null });
                Call(display, "Toggle");
                Call(tablet, "Hide");
            }
        }
        finally { Call(tablet, "Dispose"); }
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
        void Render(Vector2[] saplings, Vector2[] plans)
        {
            // Keep the framing, player and map references fixed so only the order reply can trigger a repaint.
            var values = ctor.GetParameters().Select(p => p.Name switch {
                "display" => display,
                "summaries" => maps,
                "available" or "rackCount" => 1,
                "heading" => Vector2.up,
                "position" => new Vector2(5, 5),
                "saplings" => saplings,
                "plannedPlanting" => plans,
                _ => p.ParameterType.IsValueType ? Activator.CreateInstance(p.ParameterType) : null
            }).ToArray();
            Call(tablet, "Render", ctor.Invoke(values));
        }

        var canvas = (VisualElement)Runtime("RackTablet").GetField("canvas",
            BindingFlags.NonPublic | BindingFlags.Instance).GetValue(tablet);
        int paints = 0;
        canvas.generateVisualContent += _ => paints++;
        var pixels = new Texture2D(72, 72, TextureFormat.RGBA32, false);
        var planted = new Vector2(6, 13);
        var planned = new Vector2(13, 30);
        var outside = new Vector2(-2, 18);
        var saplings = new[] { planted, outside, new Vector2(15, 17) };
        var orders = new[] { planned, new Vector2(4, 25) };

        // North is up in the texture. Use the live scale but calculate positions independently
        // of the tablet's Project function. Both views keep the rack centred.
        float MapScale()
        {
            var view = Runtime("RackTablet").GetField("view", BindingFlags.NonPublic | BindingFlags.Instance).GetValue(tablet);
            return (float)Call(view, "Scale", canvas.contentRect, rack);
        }
        void Check(Vector2 point, string site, bool present, bool plan = false)
        {
            var screen = (RenderTexture)Get(tablet, "ScreenImage");
            var centre = canvas.worldBound.center;
            var at = new Vector2(centre.x, 800 - centre.y) + (point - rack.center) * MapScale();
            CheckSprout(screen, pixels, at * (screen.width / 500f), site, present, plan);
        }
        void CheckSite(Vector2 point, string site, bool plan)
        {
            Check(point, site, true, plan);
            Check(new Vector2(rack.width - point.x, point.y), site + " east-west mirror", false);
            Check(new Vector2(point.x, rack.height - point.y), site + " north-south mirror", false);
        }

        try
        {
            var empty = Array.Empty<Vector2>();
            for (int i = 0; i < 4; i++)
            {
                Render(null, null);
                yield return null;
            }
            Assert.That(paints, Is.Positive, "The tablet must have drawn its initial map");
            Check(planted, "Before planting", false);
            Check(planned, "Before order", false);
            int before = paints;
            Render(saplings, empty);
            yield return null;
            Assert.That(paints, Is.GreaterThan(before), "Adding a planted sapling must repaint the open map");
            CheckSite(planted, "Planted", false);
            Check(saplings[2], "Second planted", true);
            Check(outside, "Outside the visible rack", false);

            before = paints;
            Render(saplings, orders);
            yield return null;
            Assert.That(paints, Is.GreaterThan(before), "Adding a plan must repaint the open map");
            CheckSite(planned, "Planned", true);
            Check(orders[1], "Second planned", true, true);
            CheckSite(planted, "Planted with order", false);

            Runtime("RackTablet").GetMethod("ZoomBy", BindingFlags.NonPublic | BindingFlags.Instance)
                .Invoke(tablet, new object[] { 1.25f, null });
            Render(saplings, orders);
            yield return null;
            CheckSite(planted, "Zoomed planted", false);
            CheckSite(planned, "Zoomed planned", true);

            before = paints;
            Render(saplings, empty);
            yield return null;
            Assert.That(paints, Is.GreaterThan(before), "Undo must repaint the open map");
            Check(planned, "Undone order", false);
            Check(planted, "Planted after Undo", true);

            // A point just beyond the zoomed viewport is still inside the rack. No half-symbol at the edge.
            var edge = new Vector2(8, rack.center.y + canvas.contentRect.height / (2 * MapScale()));
            var clipped = edge + Vector2.up / MapScale();
            Assert.That(rack.Contains(clipped), Is.True);
            Render(saplings, new[] { clipped });
            yield return null;
            Check(edge - Vector2.up * (4 / MapScale()), "Beyond the zoomed map", false);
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
            "plantingChip" => "European beech   ·   Choose ground in the rack where you started.\n" +
                "[T] Add browse shelter Off    [Y] Clear undergrowth Off",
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
            var label = root.Q<Label>(className: "planting-chip");
            var width = label.MeasureTextSize(label.text.Split('\n').Last(), 0, VisualElement.MeasureMode.Undefined,
                0, VisualElement.MeasureMode.Undefined).x;
            Assert.That(width, Is.LessThanOrEqualTo(label.contentRect.width + 1), "Keep both switches on one line");
            Assert.That(chip.Overlaps(root.Q(className: "walk-compass").worldBound), Is.False);
            Assert.That(chip.Overlaps(new Rect(690, 130, 220, 390)), Is.False);
            Assert.That(root.Q("walk-guide").resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
            Assert.That(root.Q(className: "walk-objectives").resolvedStyle.display, Is.EqualTo(DisplayStyle.None));
        }
    }
}
