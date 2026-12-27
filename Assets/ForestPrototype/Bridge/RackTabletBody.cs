using UnityEngine;
using UnityEngine.UIElements;

// Viewport fractions include the rubber bumpers. The compact size keeps the aim in the middle of
// the view clear; the expanded size gives the map most of the window. Neither may reach the guide
// card on the right: `guideLeft` is that card's left edge as a fraction of the window width.
internal readonly struct TabletDock
{
    // The gap kept before the guide card, and the narrowest the tablet becomes beside a wide guide.
    public const float GuideGap = .015f, Narrowest = .25f;
    public readonly float Left, Right, Height, DepthOffset;

    public TabletDock(TabletHold hold, bool expanded, float guideLeft = 1)
    {
        bool portrait = hold == TabletHold.Portrait;
        float right = expanded ? (portrait ? .62f : .95f) : .47f;
        Right = Mathf.Max(Narrowest, Mathf.Min(right, guideLeft - GuideGap));
        // Move right first. When the guide or the aim limits travel, give up at most
        // 11.2% of the old span for the grip, preserving the narrowest dock.
        float oldRight = portrait ? (expanded ? .42f : .36f) : (expanded ? .74f : .47f);
        float oldWidth = Mathf.Min(oldRight, Right) - .02f;
        float minWidth = Mathf.Max(Narrowest - .02f, oldWidth * .888f);
        float gripSpace = portrait ? (expanded ? .22f : .165f) : (expanded ? .25f : .072f);
        Left = Mathf.Min(gripSpace, Right - minWidth);
        Height = expanded ? .86f : .78f;
        DepthOffset = hold == TabletHold.Towards ? .11f : hold == TabletHold.Away ? -.11f : 0;
    }
}

// The hero tablet in front of the camera, with the live panel on its TabletScreen
// part. No physics layer or collider is needed. A pointer is read from the actual
// plane of the glass.
//
// The tablet and optional hand are siblings under TabletHandAnchor on the camera.
// Each prefab matches the mesh axes inside an identity root. The anchor axes are:
//   origin  the centre of the case;
//   +X      along the case's long edge, to the player's right when held straight;
//   +Y      along the short edge, towards the top of the case;
//   +Z      out of the back of the case, away from the player (the glass faces -Z);
//   scale   uniform; at 1 the case is its delivered size, 0.27 m x 0.185 m. The anchor's
//           scale shrinks it to fit the chosen hold, so a hand modelled at real size beside a
//           0.27 m case and parented here stays in proportion.
// The upright hold turns the anchor a quarter turn about +Z. The tablet model sits at the
// anchor with an identity local pose. The grip counter-rotates to stay on the left.
internal sealed class RackTabletBody
{
    internal const string AnchorName = "TabletHandAnchor";
    // The delivered case and its 16:10 glass, in metres.
    internal static readonly Vector2 Case = new(.27f, .185f), Glass = new(.256f, .160f);
    internal static readonly Vector3 GlassScale = new(Glass.x / .216f, Glass.y / .135f, 1);
    const float HalfThickness = .009f;  // Includes the rubber bumpers.
    internal const float GlassDepth = .0092f;  // In front of the raised rim as well as the old recess.
    // Panel units along the glass. Text sizes in WalkOverlays.uss are in these.
    internal const int LongSide = 800, ShortSide = 500;
    static readonly int Turned = Shader.PropertyToID("_Turned");

    readonly Camera eye = Camera.main;
    readonly GameObject anchor = new(AnchorName);
    readonly GameObject body;
    readonly Transform grip;
    readonly Material display;
    readonly PanelSettings panel = ScriptableObject.CreateInstance<PanelSettings>();
    readonly GameObject surface = new("Tablet display");
    readonly UIDocument document;
    RenderTexture screen;
    bool upright;
    float rise;
    public VisualElement Root => document.rootVisualElement;

    public RackTabletBody() : this(Resources.Load<GameObject>("HeroTools/TabletHand")) { }

    internal RackTabletBody(GameObject hand)
    {
        anchor.transform.SetParent(eye.transform, false);
        body = Object.Instantiate(Resources.Load<GameObject>("HeroTools/FieldTablet"), anchor.transform, false);
        body.name = "Field tablet";
        body.transform.SetLocalPositionAndRotation(Vector3.zero, Quaternion.identity);
        body.transform.localScale = Vector3.one;
        if (hand) grip = Object.Instantiate(hand, anchor.transform, false).transform;
        var glass = body.transform.Find("TabletScreen").GetComponent<MeshRenderer>();
        // Widen just this instance's glass. Hit uses the same dimensions, including
        // in portrait. The prefabs, grip, and the paint tools keep their original scale.
        glass.transform.localScale = GlassScale;
        // The original face sits in a recess. Widening it in place leaves the outer
        // controls under the bezel. Move the hit plane and visible face together.
        glass.transform.localPosition = Vector3.back * (GlassDepth - .0062f);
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

    // The size of the glass on screen in pixels, as last presented.
    public Vector2 GlassPixels { get; private set; }

    bool full;
    public RenderTexture ScreenImage => screen;

    // The full page is the same live document, drawn edge to edge above the key strip.
    public void FullMap()
    {
        full = true;
        anchor.SetActive(false);
        Root.style.display = DisplayStyle.Flex;
        Root.EnableInClassList("portrait", false);
        GlassPixels = new Vector2(Screen.width, Screen.height * MapHeight);
        Resize(false, Screen.width);
    }

    public const float MapHeight = .92f;

    public void Present(TabletHold hold, bool expanded, float guideLeft = 1)
    {
        full = false;
        bool portrait = hold == TabletHold.Portrait;
        if (grip)
        {
            // Keep the lower left corner under the palm as the case turns. The
            // rear shell needs 0.15 mm of depth adjustment along the new edge.
            float inset = (Case.x - Case.y) / 2;
            if (portrait)
                grip.SetLocalPositionAndRotation(new Vector3(-inset, -inset, .00015f), Quaternion.Euler(0, 0, -90));
            else
                grip.SetLocalPositionAndRotation(Vector3.zero, Quaternion.identity);
        }
        anchor.SetActive(true);
        Root.style.display = DisplayStyle.Flex;
        Root.EnableInClassList("portrait", portrait);
        rise = Mathf.MoveTowards(rise, 1, Time.unscaledDeltaTime * 4);
        var dock = new TabletDock(hold, expanded, guideLeft);
        float depth = Mathf.Max(.65f, eye.nearClipPlane * 2);
        float lift = Mathf.SmoothStep(1, 0, rise);
        // Project both ends of the case at their actual depths. Rotating a
        // centred mesh after translating it would skew the off-axis face.
        Vector3 Edge(float x, float offset) =>
            eye.ViewportToWorldPoint(new Vector3(x, .5f, depth * (1 + offset)));
        // Keep the fitted span. Leave a walking sightline beside the upright case,
        // and keep the landscape map near its position with a notification showing.
        // Shift both ends before projecting so the tilt still fits the guide.
        float shift = 0;
        if (expanded)
        {
            float excess = portrait ? dock.Left - .145f : (dock.Left + dock.Right) / 2 - .405f;
            shift = Mathf.Max(0, excess);
        }
        float right = dock.Right - shift;
        var left = Edge(dock.Left - shift, -dock.DepthOffset);
        var across = Edge(right, dock.DepthOffset) - left;
        var up = eye.transform.up;
        float viewHeight = 2 * depth * Mathf.Tan(eye.fieldOfView * Mathf.Deg2Rad / 2);
        Vector2 size = portrait ? new Vector2(Case.y, Case.x) : Case;
        // One scale for both ways, so the case and its page are never stretched.
        float scale = Mathf.Min(across.magnitude / size.x,
            viewHeight * (1 - Mathf.Abs(dock.DepthOffset)) * dock.Height / size.y);
        var middle = left + across.normalized * (scale * size.x / 2);
        var forward = Vector3.Cross(across.normalized, up);
        // The dock is measured halfway through the case. Slide left just enough
        // to keep both faces of the right bumper behind the same sight line.
        var rim = middle + across.normalized * (scale * size.x / 2);
        float slope = (right - .5f) * viewHeight * eye.aspect / depth;
        var normal = eye.transform.right - slope * eye.transform.forward;
        float overhang = Vector3.Dot(rim - eye.transform.position, normal)
            + Mathf.Abs(Vector3.Dot(forward, normal)) * scale * HalfThickness;
        middle -= eye.transform.right * Mathf.Max(0, overhang);
        anchor.transform.SetPositionAndRotation(middle - up * (lift * viewHeight),
            Quaternion.LookRotation(forward, up) * Quaternion.Euler(0, 0, portrait ? 90 : 0));
        anchor.transform.localScale = Vector3.one * scale;
        float pixels = Glass.x * scale / viewHeight * Screen.height;
        GlassPixels = portrait ? new Vector2(pixels * Glass.y / Glass.x, pixels) : new Vector2(pixels, pixels * Glass.y / Glass.x);
        Resize(portrait, pixels);
    }

    // Where a point on the glass lies on the page. Both run from 0 to 1, the glass
    // from its lower left corner and the page from its upper left. The upright case
    // is turned a quarter anticlockwise, and HeldScreen.shader turns the page back.
    internal static Vector2 Page(Vector2 onGlass, bool upright) =>
        upright ? new Vector2(1 - onGlass.y, 1 - onGlass.x) : new Vector2(onGlass.x, 1 - onGlass.y);

    public Vector2 Hit(Vector2 pointer)
    {
        if (full)
            return new Vector2(pointer.x / GlassPixels.x, (Screen.height - pointer.y) / GlassPixels.y) * pageSize;
        var ray = eye.ScreenPointToRay(pointer);
        var plane = new Plane(body.transform.forward, body.transform.TransformPoint(new Vector3(0, 0, -GlassDepth)));
        if (!plane.Raycast(ray, out float distance)) return new Vector2(-1, -1);
        var local = body.transform.InverseTransformPoint(ray.GetPoint(distance));
        var page = Page(new Vector2(local.x / Glass.x + .5f, local.y / Glass.y + .5f), upright);
        return Vector2.Scale(page, upright ? new Vector2(ShortSide, LongSide) : new Vector2(LongSide, ShortSide));
    }

    // Two texels for every pixel the glass covers, so text stays sharp at any
    // window size and in each hold.
    Vector2 pageSize;
    void Resize(bool portrait, float pixels)
    {
        int along = Mathf.Clamp(Mathf.RoundToInt(pixels / 40) * 80, 640, 2560), across = along * ShortSide / LongSide;
        if (full) across = Mathf.RoundToInt(along * GlassPixels.y / GlassPixels.x);
        pageSize = full ? new Vector2(1080, 1080f * across / along) : new Vector2(LongSide, ShortSide);
        panel.scale = along / pageSize.x;
        if (screen && portrait == upright && screen.width == (portrait ? across : along) &&
            screen.height == (portrait ? along : across)) return;
        var old = screen;
        upright = portrait;
        screen = new RenderTexture(portrait ? across : along, portrait ? along : across, 24) { name = "Tablet page", wrapMode = TextureWrapMode.Clamp };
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
