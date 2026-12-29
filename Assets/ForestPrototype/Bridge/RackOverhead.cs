using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.UIElements;

// The tablet and corner map never show together. Share one north-up image and
// one set of models for the walk. The ordinary vector layers still handle input.
internal sealed class RackOverhead : IDisposable
{
    const int Size = 2048;
    StandMapAssets assets;
    CommandBuffer commands;
    RenderTexture image, shadows;
    IReadOnlyList<RackMapSummary> stand;
    RackMapSummary[] visible;
    int occupied;
    Rect frame, previousArea;
    RackTabletView previous;
    float previousDensity;
    readonly List<(StandMapTree tree, MaterialPropertyBlock properties)> trees = new();

    public void Dispose()
    {
        commands?.Release();
        commands = null;
        StandMapAssets.Release(image);
        StandMapAssets.Release(shadows);
        image = shadows = null;
        assets?.Dispose();
        assets = null;
        trees.Clear();
        stand = visible = null;
    }

    // Mark confirmation publishes new summaries on the same rack footprints.
    // A replacement stand must also free resources while both maps are hidden.
    public void SetStand(IReadOnlyList<RackMapSummary> next)
    {
        if (stand == next) return;
        if (stand != null && (next == null || next.Count == 0 || stand.Count == 0 || stand[0].Outline != next[0].Outline)) Dispose();
        stand = next;
        visible = null;
    }

    static RenderTexture Target(string name, RenderTextureFormat format, bool mipmaps) =>
        new(Size, Size, 24, format) {
            name = name, useMipMap = mipmaps, autoGenerateMips = mipmaps,
            filterMode = mipmaps ? FilterMode.Trilinear : FilterMode.Point, wrapMode = TextureWrapMode.Clamp
        };

    void BuildTrees(RackMapSummary[] maps)
    {
        trees.Clear();
        foreach (var map in maps)
            foreach (var crown in map.Crowns)
            {
                var tree = new StandMapTree(assets, crown, map, stand);
                var props = new MaterialPropertyBlock();
                props.SetVector("_Tint", tree.Tint);
                props.SetVector("_Stem", tree.Stem);
                trees.Add((tree, props));
            }
    }

    void DrawTrees(int pass)
    {
        foreach (var (tree, props) in trees)
            foreach (var part in tree.Model.Parts)
                commands.DrawMesh(part.mesh, part.crown ? tree.Crown : tree.Trunk, part.material, 0, pass, props);
    }

    void DrawFloor(Rect bounds)
    {
        var props = new MaterialPropertyBlock();
        void Strip(Rect rect, int kind)
        {
            props.SetVector("_Strip", new Vector4(rect.x, rect.y, rect.width, rect.height));
            props.SetFloat("_Surface", kind);
            commands.DrawMesh(assets.Plane, Matrix4x4.identity, assets.Floor, 0, 2, props);
        }
        // Leave the tablet's warning stripes visible beneath incomplete racks.
        foreach (var map in visible)
            if (!map.Partial) Strip(map.Bounds, map.Rack == occupied ? 0 : 1);
        foreach (var (start, end) in RackTablet.SharedEdges(stand))
        {
            bool vertical = start.x == end.x;
            var halfWidth = vertical ? Vector2.right * 2 : Vector2.up * 2;
            var track = new Rect(start - halfWidth, end - start + halfWidth * 2);
            if (bounds.Overlaps(track)) Strip(track, vertical ? 2 : 3);
        }
    }

    static Vector4 Extent(Rect r) => new(r.x, r.y, r.width, r.height);

    // Return true when UI Toolkit needs new quad coordinates or a refreshed picture.
    public bool Update(Rect area, RackTabletView view, Rect bounds, RackMapSummary[] maps,
        IReadOnlyList<RackMapSummary> summaries, int active, float density)
    {
        SetStand(summaries);
        if (maps == null || maps.Length == 0 || !(area.width > 22 && area.height > 22 && view.Zoom >= 1 && density > 0))
            return false;
        bool changed = visible != maps;
        bool lost = !image || !image.IsCreated() || !shadows || !shadows.IsCreated();
        if (!changed && !lost && occupied == active && previousArea == area && previous.Zoom == view.Zoom &&
            previous.Centre == view.Centre && previousDensity == density) return false;

        float scale = view.Scale(area, bounds);
        float maxSpan = Size / (density * scale);
        var reach = area.size * (.5f / scale);
        var lo = Vector2.Max(view.Centre - reach, bounds.min - Vector2.one * 3);
        var hi = Vector2.Min(view.Centre + reach, bounds.max + Vector2.one * 3);
        previousArea = area;
        previous = view;
        previousDensity = density;
        if (!changed && !lost && occupied == active && frame.width <= maxSpan &&
            lo.x >= frame.xMin && lo.y >= frame.yMin && hi.x <= frame.xMax && hi.y <= frame.yMax)
            return true;

        // Leave headroom for panning while keeping at least one source texel per display pixel.
        float whole = Mathf.Max(bounds.width, bounds.height) + 6;
        float span = Mathf.Max(Mathf.Min(whole, maxSpan / 1.07f), Mathf.Max(hi.x - lo.x, hi.y - lo.y));
        var centre = span >= whole ? bounds.center : (hi + lo) / 2;
        frame = new Rect(centre - Vector2.one * (span / 2), Vector2.one * span);
        occupied = active;
        assets ??= new StandMapAssets();
        commands ??= new CommandBuffer { name = "Stand Map" };
        if (!image) image = Target("Stand Map", RenderTextureFormat.ARGB32, true);
        if (!shadows) shadows = Target("Stand Map shadows", RenderTextureFormat.RFloat, false);
        if (!image.IsCreated()) image.Create();
        if (!shadows.IsCreated()) shadows.Create();
        if (changed) BuildTrees(maps);
        visible = maps;

        commands.Clear();
        commands.SetGlobalVector("_StandBounds", Extent(bounds));
        commands.SetGlobalVector("_StandFrame", Extent(frame));
        if (changed || lost)
        {
            commands.SetRenderTarget(shadows);
            commands.ClearRenderTarget(true, true, Color.clear);
            DrawTrees(0);
        }
        commands.SetGlobalTexture("_StandShadow", shadows);
        commands.SetRenderTarget(image);
        commands.ClearRenderTarget(true, true, Color.clear);
        DrawFloor(bounds);
        DrawTrees(1);
        Graphics.ExecuteCommandBuffer(commands);
        return true;
    }

    public void Paint(MeshGenerationContext ctx, Rect area, RackTabletView view, Rect bounds)
    {
        if (!image) return;
        var mesh = ctx.Allocate(4, 6, image);
        void Corner(float u, float v)
        {
            var p = view.Project(frame.min + Vector2.Scale(frame.size, new Vector2(u, v)), area, bounds);
            mesh.SetNextVertex(new Vertex { position = new Vector3(p.x, p.y, Vertex.nearZ), tint = Color.white, uv = new Vector2(u, v) });
        }
        Corner(0,1); Corner(1,1); Corner(1,0); Corner(0,0);
        mesh.SetNextIndex(0); mesh.SetNextIndex(1); mesh.SetNextIndex(2);
        mesh.SetNextIndex(2); mesh.SetNextIndex(3); mesh.SetNextIndex(0);
    }
}
