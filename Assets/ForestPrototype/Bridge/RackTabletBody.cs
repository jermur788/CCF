using UnityEngine;
using UnityEngine.UIElements;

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

    // One upright grip, left of the sightline. FullMap uses the entire window instead.
    public void Present(float guideLeft = 1)
    {
        full = false;
        if (grip)
        {
            float inset = (Case.x - Case.y) / 2;
            grip.SetLocalPositionAndRotation(new Vector3(-inset, -inset, .00015f), Quaternion.Euler(0, 0, -90));
        }
        anchor.SetActive(true);
        Root.style.display = DisplayStyle.Flex;
        Root.EnableInClassList("portrait", true);
        rise = Mathf.MoveTowards(rise, 1, Time.unscaledDeltaTime * 4);
        const float left = .06f;
        float depth = Mathf.Max(.82f, eye.nearClipPlane * 2);
        float viewHeight = 2 * depth * Mathf.Tan(eye.fieldOfView * Mathf.Deg2Rad / 2);
        float available = Mathf.Clamp(guideLeft - left - .02f, .16f, .35f);
        float scale = viewHeight * Mathf.Min(.74f / Case.x, available * eye.aspect / Case.y);
        float x = left + scale * Case.y / (2 * viewHeight * eye.aspect);
        float y = .49f - Mathf.SmoothStep(1, 0, rise);
        anchor.transform.SetPositionAndRotation(eye.ViewportToWorldPoint(new Vector3(x, y, depth)),
            eye.transform.rotation * Quaternion.Euler(0, 0, 90));
        anchor.transform.localScale = Vector3.one * scale;
        float pixels = Glass.x * scale / viewHeight * Screen.height;
        GlassPixels = new Vector2(pixels * Glass.y / Glass.x, pixels);
        Resize(true, pixels);
    }

    // The upright glass stays parallel to the camera even while the hand rises.
    // The corner tests compare this rectangle with the pointer hit plane.
    internal static Vector4 GlassBounds(Camera eye)
    {
        var held = eye.transform.Find(AnchorName);
        if (!held || !held.gameObject.activeInHierarchy) return default;
        Vector3 Corner(float side) => eye.WorldToViewportPoint(held.TransformPoint(
            new Vector3(side * Glass.x, -side * Glass.y, -GlassDepth)));
        var low = Corner(-.5f);
        var high = Corner(.5f);
        return new Vector4(low.x, low.y, high.x, high.y);
    }

    // Where a point on the glass lies on the page. Both run from 0 to 1, the glass
    // from its lower left corner and the page from its upper left. The upright case
    // is turned a quarter anticlockwise, and HeldScreen.shader turns the page back.
    internal static Vector2 Page(Vector2 onGlass, bool upright) =>
        upright ? new Vector2(1 - onGlass.y, 1 - onGlass.x) : new Vector2(onGlass.x, 1 - onGlass.y);

    // The bezel owns a press too, even though only the glass has controls.
    public bool Contains(Vector2 pointer)
    {
        if (full) return true;
        var page = Hit(pointer);
        return Mathf.Abs(page.x / ShortSide - .5f) <= .5f * Case.y / Glass.y &&
            Mathf.Abs(page.y / LongSide - .5f) <= .5f * Case.x / Glass.x;
    }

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
