using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.UIElements;

// Viewport fractions include the rubber rim. Keep the centre clear even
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

// The case and screen share one camera-local mesh. No physics layer or
// collider is needed. Screen coordinates come from the actual display plane.
internal sealed class RackTabletBody
{
    readonly Camera eye = Camera.main;
    readonly GameObject body = new("Field tablet");
    readonly Mesh mesh = new() { name = "Tablet and rubber case" };
    readonly Material material = new(Resources.Load<Shader>("RackTablet"));
    readonly PanelSettings panel = ScriptableObject.CreateInstance<PanelSettings>();
    readonly GameObject surface = new("Tablet display");
    readonly UIDocument document;
    RenderTexture screen;
    float rise;
    public VisualElement Root => document.rootVisualElement;

    public RackTabletBody()
    {
        body.transform.SetParent(eye.transform, false);
        body.AddComponent<MeshFilter>().sharedMesh = mesh;
        var renderer = body.AddComponent<MeshRenderer>();
        renderer.shadowCastingMode = ShadowCastingMode.Off;
        renderer.receiveShadows = false;
        renderer.sharedMaterial = material;
        panel.themeStyleSheet = Resources.Load<ThemeStyleSheet>("ScenarioOneUiTheme");
        panel.scaleMode = PanelScaleMode.ConstantPixelSize;
        panel.SetScreenToPanelSpaceFunction(_ => new Vector2(-1, -1));
        Resize(true);
        surface.transform.SetParent(eye.transform, false);
        document = surface.AddComponent<UIDocument>();
        document.panelSettings = panel;
        Root.styleSheets.Add(Resources.Load<StyleSheet>("ScenarioOneUi"));
        Root.styleSheets.Add(Resources.Load<StyleSheet>("WalkOverlays"));
        UiKit.EnsureReadableFont(Root);
    }

    public void Hide()
    {
        body.SetActive(false);
        Root.style.display = DisplayStyle.None;
        rise = 0;
    }

    public void Present(TabletHold hold, bool expanded)
    {
        bool portrait = hold == TabletHold.Portrait;
        if (portrait != (screen.width < screen.height)) Resize(portrait);
        body.SetActive(true);
        Root.style.display = DisplayStyle.Flex;
        Root.EnableInClassList("portrait", portrait);
        rise = Mathf.MoveTowards(rise, 1, Time.unscaledDeltaTime * 4);
        var dock = new TabletDock(hold, expanded);
        float depth = Mathf.Max(.65f, eye.nearClipPlane * 2);
        float lift = Mathf.SmoothStep(1, 0, rise);
        // Project both ends of the rim at their actual depths. Rotating a
        // centred mesh after translating it would skew the off-axis face.
        Vector3 Edge(float x, float offset) =>
            eye.ViewportToWorldPoint(new Vector3(x, .5f, depth * (1 + offset)));
        var left = Edge(TabletDock.Left, -dock.DepthOffset);
        var right = Edge(dock.Right, dock.DepthOffset);
        var across = right - left;
        var up = eye.transform.up;
        float viewHeight = 2 * depth * Mathf.Tan(eye.fieldOfView * Mathf.Deg2Rad / 2);
        body.transform.SetPositionAndRotation((left + right) / 2 - up * (lift * viewHeight),
            Quaternion.LookRotation(Vector3.Cross(across, up), up));

        float height = viewHeight * (1 - Mathf.Abs(dock.DepthOffset));
        float scale = height * dock.Height / (screen.height + 2 * RimRadius);
        body.transform.localScale = new Vector3(across.magnitude / (screen.width + 2 * RimRadius), scale, scale);
    }

    const float RimRadius = 34;

    public Vector2 Hit(Vector2 pointer)
    {
        var ray = eye.ScreenPointToRay(pointer);
        var plane = new Plane(body.transform.forward, body.transform.position);
        if (!plane.Raycast(ray, out float distance)) return new Vector2(-1, -1);
        var local = body.transform.InverseTransformPoint(ray.GetPoint(distance));
        return new Vector2(local.x + screen.width / 2, screen.height / 2 - local.y);
    }

    void Resize(bool portrait)
    {
        if (screen) Object.Destroy(screen);
        int w = portrait ? 560 : 760, h = portrait ? 840 : 600;
        screen = new RenderTexture(w, h, 24) { name = "Rack map", wrapMode = TextureWrapMode.Clamp };
        panel.targetTexture = screen;
        material.mainTexture = screen;
        var points = new List<Vector3>();
        var colours = new List<Color>();
        var uv = new List<Vector2>();
        var triangles = new List<int>();
        void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Color tint)
        {
            int n = points.Count;
            points.AddRange(new[] { a, b, c, d });
            colours.AddRange(new[] { tint, tint, tint, tint });
            uv.AddRange(new[] { Vector2.zero, Vector2.up, Vector2.one, Vector2.right });
            triangles.AddRange(new[] { n, n+1, n+2, n, n+2, n+3 });
        }
        // Rounded, stepped edges around a recessed glass face.
        Vector3 Edge(int i, float radius, float z)
        {
            int corner = i / 7 % 4;
            float angle = (corner + i % 7 / 6f) * Mathf.PI / 2;
            return new Vector3((corner == 0 || corner == 3 ? 1 : -1) * w / 2 + radius * Mathf.Cos(angle),
                (corner < 2 ? 1 : -1) * h / 2 + radius * Mathf.Sin(angle), z);
        }
        void Rim(float outer, float back, float inner, float front, Color colour)
        {
            for (int i = 0; i < 28; i++)
                Quad(Edge(i, outer, back), Edge(i + 1, outer, back), Edge(i + 1, inner, front),
                    Edge(i, inner, front), colour);
        }
        Rim(27, 38, RimRadius, 24, new Color(.015f,.019f,.017f));
        Rim(RimRadius, 24, RimRadius, 1, new Color(.045f,.059f,.05f));
        Rim(RimRadius, 1, 29, -5, new Color(.13f,.15f,.12f));
        Rim(29, -5, 6, -5, new Color(.012f,.018f,.015f));
        Rim(6, -5, 0, 0, new Color(.08f,.095f,.08f));
        Quad(new(-w/2,-h/2,0), new(-w/2,h/2,0), new(w/2,h/2,0), new(w/2,-h/2,0), Color.clear);
        mesh.Clear();
        mesh.SetVertices(points);
        mesh.SetColors(colours);
        mesh.SetUVs(0, uv);
        mesh.SetTriangles(triangles, 0);
    }

    public void Dispose()
    {
        // The camera and its children may already be gone at HUD detach.
        Object.Destroy(surface);
        Object.Destroy(body);
        Object.Destroy(panel);
        Object.Destroy(screen);
        Object.Destroy(material);
        Object.Destroy(mesh);
    }
}
