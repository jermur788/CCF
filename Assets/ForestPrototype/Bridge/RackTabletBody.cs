using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.UIElements;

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

    public void Present(TabletHold hold)
    {
        bool portrait = hold == TabletHold.Portrait;
        if (portrait != (screen.width < screen.height)) Resize(portrait);
        body.SetActive(true);
        Root.style.display = DisplayStyle.Flex;
        Root.EnableInClassList("portrait", portrait);
        rise = Mathf.MoveTowards(rise, 1, Time.unscaledDeltaTime * 4);
        float tilt = hold == TabletHold.Towards ? 19 : hold == TabletHold.Away ? -19 : 0;
        float depth = Mathf.Max(.65f, eye.nearClipPlane * 2);
        float height = depth * 2 * Mathf.Tan(eye.fieldOfView * Mathf.Deg2Rad / 2);
        float fraction = portrait ? .675f : tilt == 0 ? .615f : .52f;
        body.transform.localScale = Vector3.one * (height * fraction / screen.height);
        float lift = Mathf.SmoothStep(1, 0, rise);
        body.transform.localPosition = new Vector3(0, -lift * height, depth);
        body.transform.localRotation = Quaternion.Euler(tilt == 0 ? 0 : 4, tilt, -lift * 12);
    }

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
        int w = portrait ? 600 : 900, h = portrait ? 900 : 600;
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
        Rim(27, 38, 34, 24, new Color(.015f,.019f,.017f));
        Rim(34, 24, 34, 1, new Color(.045f,.059f,.05f));
        Rim(34, 1, 29, -5, new Color(.13f,.15f,.12f));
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
