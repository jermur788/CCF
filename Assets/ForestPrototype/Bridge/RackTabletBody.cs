using UnityEngine;
using UnityEngine.UIElements;

// Viewport fractions include the rubber bumpers. Keep the centre clear even
// during the lift, and reserve room for the controls above and below.
internal readonly struct TabletDock
{
    public const float Left = .02f;
    public readonly float Right, Height, DepthOffset;

    public TabletDock(TabletHold hold, bool expanded)
    {
        bool portrait = hold == TabletHold.Portrait;
        Right = portrait ? (expanded ? .29f : .23f) : (expanded ? .45f : .35f);
        Height = expanded ? .69f : .53f;
        DepthOffset = hold == TabletHold.Towards ? .11f : hold == TabletHold.Away ? -.11f : 0;
    }
}

// The hero tablet in front of the camera, with the live panel on its TabletScreen
// part. No physics layer or collider is needed. A pointer is read from the actual
// plane of the glass.
//
// The tablet hangs from an empty pivot named TabletHandAnchor, a child of the camera, so a
// hand model can be added later without touching this placement code. Its axes:
//   origin  the centre of the case;
//   +X      along the case's long edge, to the player's right when held straight;
//   +Y      along the short edge, towards the top of the case;
//   +Z      out of the back of the case, away from the player (the glass faces -Z);
//   scale   uniform; at 1 the case is its delivered size, 0.27 m x 0.185 m. The anchor's
//           scale shrinks it to fit the chosen hold, so a hand modelled at real size beside a
//           0.27 m case and parented here stays in proportion.
// The upright hold turns the anchor a quarter turn about +Z. The tablet model sits at the
// anchor with an identity local pose.
internal sealed class RackTabletBody
{
    internal const string AnchorName = "TabletHandAnchor";
    // The delivered case and its 16:10 glass, in metres.
    internal static readonly Vector2 Case = new(.27f, .185f), Glass = new(.216f, .135f);
    const float GlassDepth = .0062f;  // The glass sits this far in front of the case centre.
    // Panel units along the glass. Text sizes in WalkOverlays.uss are in these.
    internal const int LongSide = 800, ShortSide = 500;
    static readonly int Turned = Shader.PropertyToID("_Turned");

    readonly Camera eye = Camera.main;
    readonly GameObject anchor = new(AnchorName);
    readonly GameObject body;
    readonly Material display;
    readonly PanelSettings panel = ScriptableObject.CreateInstance<PanelSettings>();
    readonly GameObject surface = new("Tablet display");
    readonly UIDocument document;
    RenderTexture screen;
    bool upright;
    float rise;
    public VisualElement Root => document.rootVisualElement;

    public RackTabletBody()
    {
        anchor.transform.SetParent(eye.transform, false);
        body = Object.Instantiate(Resources.Load<GameObject>("HeroTools/FieldTablet"), anchor.transform, false);
        body.name = "Field tablet";
        body.transform.SetLocalPositionAndRotation(Vector3.zero, Quaternion.identity);
        body.transform.localScale = Vector3.one;
        var glass = body.transform.Find("TabletScreen").GetComponent<MeshRenderer>();
        display = new Material(glass.sharedMaterial);
        glass.sharedMaterial = display;
        panel.themeStyleSheet = Resources.Load<ThemeStyleSheet>("ScenarioOneUiTheme");
        panel.scaleMode = PanelScaleMode.ConstantPixelSize;
        panel.SetScreenToPanelSpaceFunction(_ => new Vector2(-1, -1));
        Resize(true, 640);
        surface.transform.SetParent(eye.transform, false);
        document = surface.AddComponent<UIDocument>();
        document.panelSettings = panel;
        Root.styleSheets.Add(Resources.Load<StyleSheet>("ScenarioOneUi"));
        Root.styleSheets.Add(Resources.Load<StyleSheet>("WalkOverlays"));
        UiKit.EnsureReadableFont(Root);
    }

    public void Hide()
    {
        anchor.SetActive(false);
        Root.style.display = DisplayStyle.None;
        rise = 0;
    }

    public void Present(TabletHold hold, bool expanded)
    {
        bool portrait = hold == TabletHold.Portrait;
        anchor.SetActive(true);
        Root.style.display = DisplayStyle.Flex;
        Root.EnableInClassList("portrait", portrait);
        rise = Mathf.MoveTowards(rise, 1, Time.unscaledDeltaTime * 4);
        var dock = new TabletDock(hold, expanded);
        float depth = Mathf.Max(.65f, eye.nearClipPlane * 2);
        float lift = Mathf.SmoothStep(1, 0, rise);
        // Project both ends of the case at their actual depths. Rotating a
        // centred mesh after translating it would skew the off-axis face.
        Vector3 Edge(float x, float offset) =>
            eye.ViewportToWorldPoint(new Vector3(x, .5f, depth * (1 + offset)));
        var left = Edge(TabletDock.Left, -dock.DepthOffset);
        var across = Edge(dock.Right, dock.DepthOffset) - left;
        var up = eye.transform.up;
        float viewHeight = 2 * depth * Mathf.Tan(eye.fieldOfView * Mathf.Deg2Rad / 2);
        Vector2 size = portrait ? new Vector2(Case.y, Case.x) : Case;
        // One scale for both ways, so the case and its page are never stretched.
        float scale = Mathf.Min(across.magnitude / size.x,
            viewHeight * (1 - Mathf.Abs(dock.DepthOffset)) * dock.Height / size.y);
        var middle = left + across.normalized * (scale * size.x / 2);
        anchor.transform.SetPositionAndRotation(middle - up * (lift * viewHeight),
            Quaternion.LookRotation(Vector3.Cross(across, up), up) * Quaternion.Euler(0, 0, portrait ? 90 : 0));
        anchor.transform.localScale = Vector3.one * scale;
        Resize(portrait, Glass.x * scale / viewHeight * Screen.height);
    }

    // Where a point on the glass lies on the page. Both run from 0 to 1, the glass
    // from its lower left corner and the page from its upper left. The upright case
    // is turned a quarter anticlockwise, and HeldScreen.shader turns the page back.
    internal static Vector2 Page(Vector2 onGlass, bool upright) =>
        upright ? new Vector2(1 - onGlass.y, 1 - onGlass.x) : new Vector2(onGlass.x, 1 - onGlass.y);

    public Vector2 Hit(Vector2 pointer)
    {
        var ray = eye.ScreenPointToRay(pointer);
        var plane = new Plane(body.transform.forward, body.transform.TransformPoint(new Vector3(0, 0, -GlassDepth)));
        if (!plane.Raycast(ray, out float distance)) return new Vector2(-1, -1);
        var local = body.transform.InverseTransformPoint(ray.GetPoint(distance));
        var page = Page(new Vector2(local.x / Glass.x + .5f, local.y / Glass.y + .5f), upright);
        return Vector2.Scale(page, upright ? new Vector2(ShortSide, LongSide) : new Vector2(LongSide, ShortSide));
    }

    // Two texels for every pixel the glass covers, so text stays sharp at any
    // window size and in each hold.
    void Resize(bool portrait, float pixels)
    {
        int along = Mathf.Clamp(Mathf.RoundToInt(pixels / 40) * 80, 640, 2560), across = along * ShortSide / LongSide;
        if (screen && portrait == upright && Mathf.Max(screen.width, screen.height) == along) return;
        var old = screen;
        upright = portrait;
        screen = new RenderTexture(portrait ? across : along, portrait ? along : across, 24) { name = "Tablet page", wrapMode = TextureWrapMode.Clamp };
        panel.scale = along / (float)LongSide;
        panel.targetTexture = screen;
        display.mainTexture = screen;
        display.SetFloat(Turned, portrait ? 1 : 0);
        // Edit mode (the anchor test) cannot use Destroy.
        if (old) { if (Application.isPlaying) Object.Destroy(old); else Object.DestroyImmediate(old); }
    }

    public void Dispose()
    {
        // The camera and its children may already be gone at HUD detach.
        Object.Destroy(surface);
        Object.Destroy(anchor);
        Object.Destroy(panel);
        Object.Destroy(screen);
        Object.Destroy(display);
    }
}
