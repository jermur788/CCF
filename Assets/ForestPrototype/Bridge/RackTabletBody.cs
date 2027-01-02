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
    // Keep the original layout and grip spacing around the 16:10 glass, in metres.
    internal static readonly Vector2 Case = new(.27f, .185f), Glass = new(.256f, .160f);
    const float Bezel = .0052f, Thickness = .0045f, CaseOffset = .0002f;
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
        FitCase(body.transform.Find("Body"), glass);
        panel.themeStyleSheet = Resources.Load<ThemeStyleSheet>("ScenarioOneUiTheme");
        panel.scaleMode = PanelScaleMode.ConstantPixelSize;
        panel.SetScreenToPanelSpaceFunction(_ => new Vector2(-1, -1));
        Resize(true, HeldPixels(Screen.width, Screen.height));
        surface.transform.SetParent(eye.transform, false);
        document = surface.AddComponent<UIDocument>();
        document.panelSettings = panel;
        Root.styleSheets.Add(Resources.Load<StyleSheet>("ScenarioOneUi"));
        Root.styleSheets.Add(Resources.Load<StyleSheet>("WalkOverlays"));
        UiKit.EnsureReadableFont(Root);
    }

    // The tablet always faces the camera. Reuse its flat glass mesh behind the
    // display and let HeldScreen trace the rounded front and rear edges. Leave
    // enough room on the quad for the side visible from an oblique angle.
    static void FitCase(Transform shell, MeshRenderer glass)
    {
        const float margin = .014f;
        var size = Glass + Vector2.one * (2 * margin);
        shell.localScale = new Vector3(size.x / .216f, size.y / .135f, 1);
        shell.localPosition = glass.transform.localPosition + Vector3.forward * CaseOffset;
        shell.GetComponent<MeshFilter>().sharedMesh = glass.GetComponent<MeshFilter>().sharedMesh;
        var frame = shell.GetComponent<MeshRenderer>();
        frame.sharedMaterial = glass.sharedMaterial;
        var properties = new MaterialPropertyBlock();
        properties.SetVector("_Case", new Vector4(Glass.x / 2, Glass.y / 2, Bezel, Thickness));
        properties.SetVector("_CaseScale", shell.localScale);
        frame.SetPropertyBlock(properties);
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

    // A multiple of eight gives a whole number of pixels on both axes of
    // the 5:8 display. Reserve the same space beside the sight on narrow screens.
    internal static int HeldPixels(int width, int height)
    {
        float pixels = Mathf.Min(.73f * height, .35f * width * Glass.x / Case.y);
        return Mathf.Max(8, Mathf.RoundToInt(pixels / 8) * 8);
    }

    // One upright grip, left of the sightline. FullMap uses the entire window instead.
    public void Present()
    {
        full = false;
        if (grip)
        {
            float inset = (Case.x - Case.y) / 2;
            // Rest the thumb on the left bezel, clear of the map.
            grip.SetLocalPositionAndRotation(new Vector3(-inset, -inset + .004f, .00015f), Quaternion.Euler(0, 0, -90));
        }
        anchor.SetActive(true);
        Root.style.display = DisplayStyle.Flex;
        Root.EnableInClassList("portrait", true);
        rise = Mathf.MoveTowards(rise, 1, Time.unscaledDeltaTime * 4);
        const float left = .06f;
        float depth = Mathf.Max(.82f, eye.nearClipPlane * 2);
        float viewHeight = 2 * depth * Mathf.Tan(eye.fieldOfView * Mathf.Deg2Rad / 2);
        int width = Mathf.RoundToInt(Screen.height * eye.aspect);
        int pixels = HeldPixels(width, Screen.height);
        GlassPixels = new Vector2(pixels * Glass.y / Glass.x, pixels);
        // Place the front face on pixel boundaries so the 2x page samples
        // evenly across small lettering. The case origin sits behind that plane.
        float scale = pixels * viewHeight / (Screen.height * Glass.x);
        float x = Mathf.Round(left * width + pixels * (Case.y - Glass.y) / (2 * Glass.x)) + GlassPixels.x / 2;
        float y = Mathf.Round(Screen.height * (.49f - Mathf.SmoothStep(1, 0, rise)));
        var centre = eye.ViewportToWorldPoint(new Vector3(x / width, y / Screen.height, depth));
        anchor.transform.SetPositionAndRotation(centre + eye.transform.forward * (GlassDepth * scale),
            eye.transform.rotation * Quaternion.Euler(0, 0, 90));
        anchor.transform.localScale = Vector3.one * scale;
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
        // Match both rounded faces in HeldScreen.CaseColour, including the visible side.
        var ray = eye.ScreenPointToRay(pointer);
        var origin = body.transform.InverseTransformPoint(ray.origin);
        var direction = body.transform.InverseTransformDirection(ray.direction);
        bool OnFace(float z)
        {
            const float radius = .0048f;
            var point = origin + direction * ((z - origin.z) / direction.z);
            var corner = new Vector2(Mathf.Abs(point.x), Mathf.Abs(point.y)) - Glass / 2 + Vector2.one * radius;
            return Vector2.Max(corner, Vector2.zero).magnitude <= radius + Bezel;
        }
        float front = CaseOffset - GlassDepth;
        return OnFace(front) || OnFace(front + Thickness);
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
        int along = Mathf.Clamp(Mathf.RoundToInt(pixels * 2), 640, 2560);
        int across = along * ShortSide / LongSide;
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
