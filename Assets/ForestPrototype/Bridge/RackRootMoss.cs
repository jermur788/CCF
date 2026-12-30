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
        public readonly int[] hollows;

        public Root(Renderer bark, Vector2 centre, float radius, uint seed, int[] hollows)
        {
            this.bark = bark;
            this.centre = centre;
            this.radius = radius;
            this.seed = seed;
            this.hollows = hollows;
        }
    }

    // Directions between buttresses in the lowest 42 cm of each workshop
    // mesh. Degrees from local X towards Z, before the tree's random yaw.
    // These are placement hints, not a second selection rule.
    static readonly Dictionary<string, int[]> Hollows = new()
    {
        ["CropInterior"] = new[] { 50, 125, 200, 265, 340 },
        ["HighFork"] = new[] { 50, 125, 200, 265, 340 },
        ["Habitat"] = new[] { 50, 125, 200, 265, 340 },
        ["CropInteriorB"] = new[] { 40, 120, 185, 260, 335 },
        ["GentleSweep"] = new[] { 40, 120, 185, 260, 335 },
        ["CropReleased"] = new[] { 35, 105, 185, 250, 325 },
        ["HeavySide"] = new[] { 35, 105, 185, 250, 325 },
        ["Forked"] = new[] { 25, 90, 165, 240, 310 },
        ["ForkedB"] = new[] { 10, 85, 155, 225, 300 },
        ["BrokenTop"] = new[] { 65, 130, 210, 280, 350 },
        ["Wolf"] = new[] { 15, 85, 150, 220, 290 },
        ["CoarseWolf"] = new[] { 20, 100, 170, 245, 320 },
        ["BeechCropA"] = new[] { 15, 100, 180, 235, 320 },
        ["BeechCropB"] = new[] { 20, 75, 160, 210, 300 },
        ["BeechForked"] = new[] { 0, 85, 170, 215, 305 },
        ["BeechSwept"] = new[] { 350, 70, 155, 205, 295 },
        ["BeechWolf"] = new[] { 65, 110, 180, 235, 330 },
        ["BeechHabitat"] = new[] { 20, 65, 125, 185, 260 },
        ["OakCropA"] = new[] { 45, 85, 140, 230, 320 },
        ["OakCropB"] = new[] { 60, 110, 160, 240, 295 },
        ["OakForked"] = new[] { 25, 75, 120, 210, 305 },
        ["OakSwept"] = new[] { 15, 65, 110, 200, 290 },
        ["OakWolf"] = new[] { 10, 60, 110, 160, 255 },
        ["OakHabitat"] = new[] { 5, 70, 115, 165, 270 }
    };

    readonly RackRelief ground;
    readonly List<Root> roots = new();
    readonly MaterialPropertyBlock block = new();
    static readonly int RootGround = Shader.PropertyToID("_RootGround");
    readonly Vector2 origin;
    readonly float pixels;
    readonly int width, height;
    readonly byte[] weights;
    internal readonly Texture2D Mask;
    internal readonly Material Cushion, Scatter;
    internal readonly Mesh Mesh;
    internal bool Dirty { get; set; }
    readonly List<Vector3> points = new();
    readonly List<Vector3> normals = new();
    readonly List<Vector4> tangents = new();
    readonly List<int> triangles = new();
    readonly List<Color32> colours = new();
    readonly List<Vector2> litterUV = new();
    readonly Texture2D lighting;
    readonly Material floorMaterial;
    Texture2D moundFloor;
    internal RackDaylight Daylight;
    Color32[] floorColours;
    Vector2[] floorUV;
    readonly List<Vector3> visible = new();
    readonly List<int> indices = new();
    Vector3 lastEye = Vector3.positiveInfinity;

    internal RackRootMoss(WoodlandFloor floor, Rect area, Material litter)
    {
        ground = floor.Rack;
        floorMaterial = litter;
        origin = area.min;
        // A 40 m wood takes about 640 KB. Keep the largest possible floor bounded.
        pixels = Mathf.Min(20, 4096 / Mathf.Max(area.width, area.height));
        width = Mathf.CeilToInt(area.width * pixels);
        height = Mathf.CeilToInt(area.height * pixels);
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
        // The older instanced mounds have shared vertices. Give them a small
        // copy of the floor grid to look up their own light at draw time.
        int cols = Mathf.RoundToInt(area.width * WoodlandFloor.StepsPerMetre) + 1;
        int rows = Mathf.RoundToInt(area.height * WoodlandFloor.StepsPerMetre) + 1;
        lighting = new Texture2D(cols, rows, TextureFormat.RGBA32, false, true)
            { name = "Mound light", wrapMode = TextureWrapMode.Clamp };
        var step = new Vector2(WoodlandFloor.StepsPerMetre / (float)cols, WoodlandFloor.StepsPerMetre / (float)rows);
        void Bind(Material material)
        {
            material.SetTexture("_MoundLight", lighting);
            material.SetTextureScale("_MoundLight", step);
            material.SetTextureOffset("_MoundLight", new Vector2(.5f / cols, .5f / rows) - Vector2.Scale(origin, step));
        }
        Bind(Cushion);
        Bind(Scatter);
        var holder = new GameObject("Root cushions");
        holder.transform.SetParent(floor.transform, false);
        Mesh = new Mesh { name = "Root cushions", indexFormat = IndexFormat.UInt32 };
        holder.AddComponent<MeshFilter>().sharedMesh = Mesh;
        var renderer = holder.AddComponent<MeshRenderer>();
        // Draw root tufts as part of the litter, with exactly the same world
        // texture, mask and lighting on both sides of their buried rim.
        litter.EnableKeyword("_RACK_LITTER");
        renderer.sharedMaterial = litter;
        renderer.shadowCastingMode = ShadowCastingMode.Off;
    }

    internal void SetFloor(Color32[] cover, Vector2[] uv)
    {
        floorColours = cover;
        floorUV = uv;
        lighting.SetPixelData(cover, 0);
        lighting.Apply(false);
        if (!moundFloor) BindMoundFloor(uv);
        Dirty = true;
    }

    // Give the instanced cushions the same litter as the triangle beneath
    // them. Geometry stays fixed for a walk, even when preview shade changes.
    void BindMoundFloor(Vector2[] uv)
    {
        int cols = lighting.width, rows = lighting.height;
        moundFloor = new Texture2D(cols, rows, TextureFormat.RGBAHalf, false, true)
            { name = "Mound contact", wrapMode = TextureWrapMode.Clamp };
        var pixels = moundFloor.GetRawTextureData<ushort>();
        for (int row = 0; row < rows; row++)
        for (int col = 0; col < cols; col++)
        {
            int i = row * cols + col;
            pixels[4 * i] = Mathf.FloatToHalf(ground.Vertex(col, row));
            pixels[4 * i + 1] = Mathf.FloatToHalf(ground.Bump(col, row));
            pixels[4 * i + 2] = Mathf.FloatToHalf(uv[i].x);
            // The fourth channel is free. The same snapshot lasts for the whole walk.
            pixels[4 * i + 3] = Mathf.FloatToHalf(RackRegeneration.FloorGain(floorColours[i]));
        }
        moundFloor.Apply(false, true);
        Cushion.SetTexture("_MoundFloor", moundFloor);
        if (Daylight) Daylight.BindFloor(moundFloor, Cushion.GetTextureScale("_MoundLight"), Cushion.GetTextureOffset("_MoundLight"));
        // The species map is bound after the cushion material is created.
        Cushion.SetTexture("_FloorLayer", floorMaterial.GetTexture("_FloorLayer"));
        Cushion.SetTextureScale("_FloorLayer", floorMaterial.GetTextureScale("_FloorLayer"));
        Cushion.SetTextureOffset("_FloorLayer", floorMaterial.GetTextureOffset("_FloorLayer"));
    }

    // Match the southwest-to-northeast split of WoodlandFloor.AddGrid. Sample
    // both light and bump at the buried footprint, not at the raised crown.
    void SampleFloor(Vector2 p, float groundY)
    {
        if (floorColours == null) return;
        int stride = lighting.width;
        Vector2 grid = (p - origin) * WoodlandFloor.StepsPerMetre;
        int col = Mathf.Clamp((int)grid.x, 0, stride - 2);
        int row = Mathf.Clamp((int)grid.y, 0, lighting.height - 2);
        float x = Mathf.Clamp01(grid.x - col), z = Mathf.Clamp01(grid.y - row);
        int sw = row * stride + col, ne = sw + stride + 1, side = sw + (x > z ? 1 : stride);
        float a = 1 - Mathf.Max(x, z), b = Mathf.Min(x, z), c = Mathf.Abs(x - z);
        colours.Add((Color)floorColours[sw] * a + (Color)floorColours[ne] * b + (Color)floorColours[side] * c);
        Vector2 uv = floorUV[sw] * a + floorUV[ne] * b + floorUV[side] * c;
        if (ground.Hills == null) uv.y = groundY + 3;
        litterUV.Add(uv);
    }

    // Only bark that actually runs RootMoss can own an apron. This also covers
    // older planted broadleaves with several materials and all their LODs.
    internal void Add(Transform stem, string id, float dbhCm, bool living, string form)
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
                        Hollows.TryGetValue(form ?? "", out var hollows);
                        roots.Add(new Root(part, p, dbhCm * .005f, seed, hollows));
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
        normals.Clear();
        tangents.Clear();
        triangles.Clear();
        colours.Clear();
        litterUV.Clear();
        lastEye = Vector3.positiveInfinity;
        foreach (var root in roots)
            if (root.bark && root.bark.gameObject.activeInHierarchy && !root.bark.forceRenderingOff)
                Spread(root);
        Mask.SetPixelData(weights, 0);
        Mask.Apply(false);
        Mesh.Clear();
        Mesh.SetVertices(points);
        Mesh.SetNormals(normals);
        Mesh.SetTangents(tangents);
        Mesh.SetUVs(0, litterUV);
        Mesh.SetColors(colours);
        Mesh.SetTriangles(triangles, 0);
        visible.Clear();
        visible.AddRange(points);
        if (indices.Capacity < triangles.Count) indices.Capacity = triangles.Count;
    }

    // Like rack scatter, update the visible set only after walking a metre.
    // From 7 to 14 m lower each tuft into its apron before omitting it from
    // both depth and colour. The full-detail positions never accumulate drift.
    internal void ShowNear(Vector3 eye)
    {
        if ((eye - lastEye).sqrMagnitude < 1 || points.Count == 0) return;
        lastEye = eye;
        indices.Clear();
        const int stride = Sides * 5 * 3;
        for (int i = 0, start = 0; i < points.Count; i += VerticesPerCushion, start += stride)
        {
            float distance = (points[i] - eye).sqrMagnitude;
            if (distance >= 14 * 14) continue;
            float sink = .09f * Mathf.SmoothStep(0, 1, (Mathf.Sqrt(distance) - 7) / 7);
            for (int k = i; k < i + VerticesPerCushion; k++) visible[k] = points[k] - Vector3.up * sink;
            for (int k = start; k < start + stride; k++) indices.Add(triangles[k]);
        }
        Mesh.SetVertices(visible);
        Mesh.SetTriangles(indices, 0, false);
    }

    void Spread(Root root)
    {
        var random = new System.Random(unchecked((int)root.seed));
        float Unit() => (float)random.NextDouble();
        float flare = root.radius * 1.55f;
        Stamp(root.centre, flare + .055f, flare + .21f);
        int count = 2 + random.Next(4);
        float start = Unit() * 2 * Mathf.PI;
        float turn = root.bark.transform.eulerAngles.y;
        for (int i = 0; i < count; i++)
        {
            // Step two pockets at a time to spread even a pair around the
            // trunk. Older displays without measured pockets use a free angle.
            float angle = root.hollows == null ? start + (i + .52f * Unit()) * 2 * Mathf.PI / count
                : (root.hollows[((int)(root.seed % 5) + i * 2) % 5] - turn + 8 * Unit() - 4) * Mathf.Deg2Rad;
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
        for (int y = Mathf.Max(0, (int)c.y - radius); y <= Mathf.Min(height - 1, (int)c.y + radius); y++)
        for (int x = Mathf.Max(0, (int)c.x - radius); x <= Mathf.Min(width - 1, (int)c.x + radius); x++)
        {
            float distance = (new Vector2(x, y) - c).magnitude / pixels;
            float amount = Mathf.SmoothStep(1, 0, (distance - full) / (reach - full));
            int k = y * width + x;
            weights[k] = System.Math.Max(weights[k], (byte)(255 * amount));
        }
    }

    // A scalloped crown and two shoulders. Sample every vertex on the drawn
    // triangles, including a buried skirt, so no rigid rim bridges a hollow.
    internal const int Sides = 10, VerticesPerCushion = 1 + 3 * Sides;
    void Mound(Vector2 centre, Vector2 way, float radius, float shape)
    {
        int top = points.Count;
        float height = Mathf.Clamp(radius * (.21f + .14f * shape), .032f, .055f);
        var across = new Vector2(-way.y, way.x);
        void Point(Vector2 p, float rise, float roll)
        {
            var slope = Gradient(p, .035f);
            var up = new Vector3(-slope.x, 1, -slope.y).normalized;
            // Tilt the nap out over each shoulder, then merge it back into
            // the ground normal. The buried skirt must not shade the rim.
            Vector2 offset = p - centre;
            var outward = new Vector3(offset.x, Vector2.Dot(slope, offset), offset.y).normalized;
            var normal = (up + roll * outward).normalized;
            var east = Vector3.ProjectOnPlane(new Vector3(1, slope.x, 0), normal).normalized;
            float groundY = ground.Height(p.x, p.y);
            SampleFloor(p, groundY);
            points.Add(new Vector3(p.x, groundY + rise / up.y, p.y));
            normals.Add(normal);
            tangents.Add(new Vector4(east.x, east.y, 0, -1));
        }
        Point(centre, height, 0);
        for (int ring = 0; ring < 3; ring++)
        for (int i = 0; i < Sides; i++)
        {
            float a = i * (2 * Mathf.PI / Sides);
            float lobe = 1 + .21f * Mathf.Cos(3 * a + shape * 6) + .1f * Mathf.Sin(4 * a);
            var spoke = way * Mathf.Cos(a) + across * (Mathf.Sin(a) * (.58f + .34f * shape));
            Point(centre + spoke * (radius * lobe * (.43f + .285f * ring)), ring == 2 ? -.03f : height * (.76f - .36f * ring),
                ring == 2 ? 0 : ring == 0 ? .27f : .09f);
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
        CoreUtils.Destroy(lighting);
        CoreUtils.Destroy(moundFloor);
        CoreUtils.Destroy(Cushion);
        CoreUtils.Destroy(Scatter);
    }
}
