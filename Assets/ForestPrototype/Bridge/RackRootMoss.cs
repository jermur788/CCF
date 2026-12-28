using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

// One walk, one coverage map on the real floor triangles and one batch of low
// cushions. No second sheet of ground to intersect a rut or shimmer on a hill.
internal sealed class RackRootMoss
{
    readonly struct Root
    {
        public readonly Renderer bark;
        public readonly Vector2 centre;
        public readonly float radius;
        public readonly uint seed;

        public Root(Renderer bark, Vector2 centre, float radius, uint seed)
        {
            this.bark = bark;
            this.centre = centre;
            this.radius = radius;
            this.seed = seed;
        }
    }

    readonly RackRelief ground;
    readonly List<Root> roots = new();
    readonly MaterialPropertyBlock block = new();
    static readonly int RootGround = Shader.PropertyToID("_RootGround");
    readonly Vector2 origin;
    readonly float pixels;
    readonly byte[] weights;
    internal readonly Texture2D Mask;
    internal readonly Material Cushion, Scatter;
    internal readonly Mesh Mesh;
    internal bool Dirty { get; set; }
    readonly List<Vector3> points = new();
    readonly List<Vector4> tangents = new();
    readonly List<int> triangles = new();

    internal RackRootMoss(WoodlandFloor floor, Rect area, Material litter)
    {
        ground = floor.Rack;
        origin = area.min;
        // A 40 m wood takes about 640 KB. Keep the largest possible floor bounded.
        pixels = Mathf.Min(20, 4096 / Mathf.Max(area.width, area.height));
        int width = Mathf.CeilToInt(area.width * pixels), height = Mathf.CeilToInt(area.height * pixels);
        weights = new byte[width * height];
        Mask = new Texture2D(width, height, TextureFormat.R8, false, true)
            { name = "Root aprons", wrapMode = TextureWrapMode.Clamp };
        var scale = new Vector2(pixels / width, pixels / height);
        litter.SetTexture("_RootMask", Mask);
        litter.SetTextureScale("_RootMask", scale);
        litter.SetTextureOffset("_RootMask", -Vector2.Scale(origin, scale));

        // Reuse the floor's world-space moss, including its normal map. The
        // older standalone scatter keeps its original shared material.
        Scatter = new Material(floor.scatterMaterial);
        Scatter.SetFloat("_Cushion", 1);
        Cushion = new Material(litter) { name = "Root cushions", enableInstancing = true, renderQueue = 2000 };
        Cushion.SetFloat("_Cushion", 1);
        Cushion.SetTexture("_BumpMap", litter.GetTexture("_MossNormal"));
        var holder = new GameObject("Root cushions");
        holder.transform.SetParent(floor.transform, false);
        Mesh = new Mesh { name = "Root cushions", indexFormat = IndexFormat.UInt32 };
        holder.AddComponent<MeshFilter>().sharedMesh = Mesh;
        var renderer = holder.AddComponent<MeshRenderer>();
        renderer.sharedMaterial = Cushion;
        renderer.shadowCastingMode = ShadowCastingMode.Off;
    }

    // Only bark that actually runs RootMoss can own an apron. This also covers
    // older planted broadleaves with several materials and all their LODs.
    internal void Add(Transform stem, string id, float dbhCm, bool living)
    {
        var p = new Vector2(stem.position.x, stem.position.z);
        uint seed = WoodlandSpruce.Variation(id + "/moss");
        bool moss = living && seed % 100 < 62;
        Renderer first = null;
        Vector4 plane = new(0, 0, 0, -1);
        foreach (var part in stem.GetComponentsInChildren<Renderer>(true))
        {
            foreach (var material in part.sharedMaterials)
            {
                if (!material || !material.IsKeywordEnabled("_ROOT_MOSS") || material.IsKeywordEnabled("_ALPHATEST_ON")) continue;
                if (!first)
                {
                    first = part;
                    if (moss)
                    {
                        // Measure across the foot, independently of how far the
                        // model can bend or how deep its pivot had to be buried.
                        var slope = Gradient(p, Mathf.Max(.08f, dbhCm * .0075f));
                        plane = new Vector4(slope.x, slope.y, ground.Height(p.x, p.y) - Vector2.Dot(slope, p), 1);
                        roots.Add(new Root(part, p, dbhCm * .005f, seed));
                    }
                }
                part.GetPropertyBlock(block);
                block.SetVector(RootGround, plane);
                part.SetPropertyBlock(block);
                break;
            }
        }
        Dirty = true;
    }

    Vector2 Gradient(Vector2 p, float span) => new Vector2(
        ground.Height(p.x + span, p.y) - ground.Height(p.x - span, p.y),
        ground.Height(p.x, p.y + span) - ground.Height(p.x, p.y - span)) / (2 * span);

    // Repaint on opening or changing a gap preview. Replaying all visible
    // strokes keeps a neighbour's moss where two flares overlap.
    internal void Refresh()
    {
        Dirty = false;
        System.Array.Clear(weights, 0, weights.Length);
        points.Clear();
        tangents.Clear();
        triangles.Clear();
        foreach (var root in roots)
            if (root.bark && root.bark.gameObject.activeInHierarchy && !root.bark.forceRenderingOff)
                Spread(root);
        Mask.SetPixelData(weights, 0);
        Mask.Apply(false);
        Mesh.Clear();
        Mesh.SetVertices(points);
        Mesh.SetTangents(tangents);
        Mesh.SetTriangles(triangles, 0);
        Mesh.RecalculateNormals();
    }

    void Spread(Root root)
    {
        var random = new System.Random(unchecked((int)root.seed));
        float Unit() => (float)random.NextDouble();
        float flare = root.radius * 1.55f;
        Stamp(root.centre, flare + .055f, flare + .21f);
        int count = 2 + random.Next(4);
        float start = Unit() * 2 * Mathf.PI;
        for (int i = 0; i < count; i++)
        {
            float angle = start + (i + .52f * Unit()) * 2 * Mathf.PI / count;
            var way = new Vector2(Mathf.Cos(angle), Mathf.Sin(angle));
            float length = (.22f + root.radius) * (.52f + Unit());
            float width = (.16f + .56f * root.radius) * (.75f + .7f * Unit());
            var foot = root.centre + way * (flare + .025f);
            Stamp(foot, width * .44f, width * 1.24f);
            Stamp(foot + way * (length * .5f), width * .21f, width * 1.14f);
            Stamp(foot + way * length, 0, width * .87f);
            Mound(foot, way, width * (.43f + .26f * Unit()), Unit());
        }
    }

    void Stamp(Vector2 centre, float full, float reach)
    {
        Vector2 c = (centre - origin) * pixels - Vector2.one * .5f;
        int radius = Mathf.CeilToInt(reach * pixels);
        for (int y = Mathf.Max(0, (int)c.y - radius); y <= Mathf.Min(Mask.height - 1, (int)c.y + radius); y++)
        for (int x = Mathf.Max(0, (int)c.x - radius); x <= Mathf.Min(Mask.width - 1, (int)c.x + radius); x++)
        {
            float distance = (new Vector2(x, y) - c).magnitude / pixels;
            float amount = Mathf.SmoothStep(1, 0, (distance - full) / (reach - full));
            int k = y * Mask.width + x;
            weights[k] = System.Math.Max(weights[k], (byte)(255 * amount));
        }
    }

    // A scalloped crown and two shoulders. Sample every vertex on the drawn
    // triangles, including a buried skirt, so no rigid rim bridges a hollow.
    internal const int Sides = 10, VerticesPerCushion = 1 + 3 * Sides;
    void Mound(Vector2 centre, Vector2 way, float radius, float shape)
    {
        int top = points.Count;
        float height = Mathf.Clamp(radius * (.29f + .24f * shape), .032f, .083f);
        var across = new Vector2(-way.y, way.x);
        void Point(Vector2 p, float rise)
        {
            var slope = Gradient(p, .035f);
            var east = new Vector3(1, slope.x, 0).normalized;
            points.Add(new Vector3(p.x, ground.Height(p.x, p.y) + rise * Mathf.Sqrt(1 + slope.sqrMagnitude), p.y));
            tangents.Add(new Vector4(east.x, east.y, 0, -1));
        }
        Point(centre, height);
        for (int ring = 0; ring < 3; ring++)
        for (int i = 0; i < Sides; i++)
        {
            float a = i * (2 * Mathf.PI / Sides);
            float lobe = 1 + .21f * Mathf.Cos(3 * a + shape * 6) + .1f * Mathf.Sin(4 * a);
            var spoke = way * Mathf.Cos(a) + across * (Mathf.Sin(a) * (.58f + .34f * shape));
            Point(centre + spoke * (radius * lobe * (.48f + .26f * ring)), ring == 2 ? -.03f : height * (.81f - .38f * ring));
            int current = points.Count - 1, next = i == Sides - 1 ? current + 1 - Sides : current + 1;
            int inner = ring == 0 ? top : current - Sides;
            triangles.Add(inner);
            triangles.Add(next);
            triangles.Add(current);
            if (ring == 0) continue;
            triangles.Add(inner);
            triangles.Add(next - Sides);
            triangles.Add(next);
        }
    }

    internal void Dispose()
    {
        CoreUtils.Destroy(Mesh);
        CoreUtils.Destroy(Mask);
        CoreUtils.Destroy(Cushion);
        CoreUtils.Destroy(Scatter);
    }
}
