using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

// Copy only the bark faces crossing the stroke. Pigment uses a repeating
// cutout along the circumference and clamps to transparent above and below.
internal sealed class RackPaintMarks
{
    const float Lift = .003f;
    const float PatchHeight = .28f;
    readonly Dictionary<(Mesh, int), Bark> surfaces = new();
    readonly Dictionary<string, Material> paints = new();

    // Imported models discard their CPU copy. Read each shared bark surface
    // once, on first use, without changing import settings for the whole forest.
    sealed class Bark
    {
        public readonly Vector3[] points;
        public readonly int[] indices;

        public Bark(Mesh mesh, int part, bool broadleaf)
        {
            int stream = mesh.GetVertexAttributeStream(VertexAttribute.Position);
            int stride = mesh.GetVertexBufferStride(stream) / sizeof(float);
            int offset = mesh.GetVertexAttributeOffset(VertexAttribute.Position) / sizeof(float);
            using var vertices = mesh.GetVertexBuffer(stream);
            using var triangles = mesh.GetIndexBuffer();
            var positions = AsyncGPUReadback.Request(vertices);
            var faces = AsyncGPUReadback.Request(triangles);
            positions.WaitForCompletion();
            faces.WaitForCompletion();
            var data = positions.GetData<float>();
            points = new Vector3[mesh.vertexCount];
            for (int i = 0; i < points.Length; i++)
            {
                int start = i * stride + offset;
                points[i] = new Vector3(data[start], data[start + 1], data[start + 2]);
            }

            var section = mesh.GetSubMesh(part);
            indices = new int[section.indexCount];
            var small = faces.GetData<ushort>();
            var large = faces.GetData<int>();
            for (int i = 0; i < indices.Length; i++)
            {
                int index = section.indexStart + i;
                indices[i] = section.baseVertex + (mesh.indexFormat == IndexFormat.UInt16 ? small[index] : large[index]);
            }
            if (broadleaf) indices = TrunkOnly();
        }

        // Oak and beech pack thousands of disconnected twigs into the bark
        // submesh. In each mature model the trunk is the largest connected
        // piece. Join coincident positions across UV seams before counting.
        int[] TrunkOnly()
        {
            var parent = new int[points.Length];
            var size = new int[points.Length];
            int Root(int i)
            {
                while (parent[i] != i)
                {
                    parent[i] = parent[parent[i]];
                    i = parent[i];
                }
                return i;
            }

            var first = new Dictionary<Vector3, int>();
            for (int i = 0; i < points.Length; i++)
            {
                if (first.TryGetValue(points[i], out int same)) parent[i] = same;
                else
                {
                    first.Add(points[i], i);
                    parent[i] = i;
                    size[i] = 1;
                }
            }

            int trunk = 0;
            for (int i = 0; i < indices.Length; i += 3)
            {
                int a = Root(indices[i]);
                for (int j = 1; j <= 2; j++)
                {
                    int b = Root(indices[i + j]);
                    if (a == b) continue;
                    if (size[a] < size[b]) (a, b) = (b, a);
                    parent[b] = a;
                    size[a] += size[b];
                }
                if (size[a] > size[trunk]) trunk = a;
            }
            return System.Array.FindAll(indices, i => Root(i) == trunk);
        }
    }

    public GameObject Apply(Transform root, float dbhCm, string mark, Material template)
    {
        bool triangle = mark == "HabitatTree";
        float height = triangle ? 1.5f : 2f;
        int repeats = triangle && dbhCm < 30 ? 3 : 4;
        var paint = new GameObject("Bark paint");
        paint.transform.SetParent(root, false);
        foreach (var filter in root.GetComponentsInChildren<MeshFilter>())
        {
            var wood = filter.GetComponent<MeshRenderer>();
            if (!wood) continue;
            var materials = wood.sharedMaterials;
            int part = filter.name == "Trunk" || filter.name == "Cylinder" ? 0 :
                System.Array.FindIndex(materials, m => m && (m.name == "BeechBark" || m.name == "OakBark"));
            if (part < 0) continue;

            var key = (filter.sharedMesh, part);
            if (!surfaces.TryGetValue(key, out var bark))
                surfaces.Add(key, bark = new Bark(filter.sharedMesh, part, materials[part].name is "BeechBark" or "OakBark"));
            var style = new MaterialPropertyBlock();
            wood.GetPropertyBlock(style);
            float fit = filter.name == "Trunk" ? style.GetVector("_TreeData").x : 1f;
            var mesh = Patch(bark, root.worldToLocalMatrix * filter.transform.localToWorldMatrix, fit, height, repeats);
            if (!mesh) continue;
            var patch = new GameObject(mark);
            patch.transform.SetParent(paint.transform, false);
            patch.AddComponent<MeshFilter>().sharedMesh = mesh;
            var display = patch.AddComponent<MeshRenderer>();
            display.shadowCastingMode = ShadowCastingMode.Off;
            display.sharedMaterial = Pigment(mark, template);
            MatchLod(wood, display);
        }
        return paint;
    }

    // Some older models swap trunks at distance. Swap the matching patch too.
    static void MatchLod(Renderer wood, Renderer display)
    {
        var group = wood.GetComponentInParent<LODGroup>();
        if (!group) return;
        var levels = group.GetLODs();
        for (int i = 0; i < levels.Length; i++)
        {
            var parts = new List<Renderer>(levels[i].renderers);
            if (!parts.Contains(wood)) continue;
            parts.RemoveAll(r => !r || !r.gameObject.activeInHierarchy);
            parts.Add(display);
            levels[i].renderers = parts.ToArray();
        }
        group.SetLODs(levels);
    }

    public void Remove(GameObject paint)
    {
        paint.SetActive(false);
        foreach (var part in paint.GetComponentsInChildren<MeshFilter>(true)) Object.Destroy(part.sharedMesh);
        Object.Destroy(paint);
    }

    static Mesh Patch(Bark bark, Matrix4x4 toStem, float fit, float height, int repeats)
    {
        // Match Spruce.shader FitStem before applying the model's yaw and scale.
        Vector3 Fitted(int index)
        {
            Vector3 p = bark.points[index];
            float radius = new Vector2(p.x, p.z).magnitude;
            float scale = Mathf.SmoothStep(fit, 1, (radius - .35f) / .8f);
            return toStem.MultiplyPoint3x4(new Vector3(p.x * scale, p.y, p.z * scale));
        }

        var vertices = new List<Vector3>();
        var uv = new List<Vector2>();
        var faces = new List<int>();
        // A radial lift can point into the bark on a lean or near a fork.
        // Average by position so that even split UV seams stay joined.
        var directions = new Dictionary<Vector3, Vector3>();
        void Add(Vector3 p, Vector3 normal)
        {
            directions.TryGetValue(p, out var sum);
            directions[p] = sum + normal;
            faces.Add(vertices.Count);
            vertices.Add(p);
        }

        // Centre the pattern on this section of the leaning trunk.
        Vector3 min = Vector3.positiveInfinity, max = Vector3.negativeInfinity;
        void Section(Vector3 a, Vector3 b)
        {
            if ((a.y < height) == (b.y < height)) return;
            Vector3 hit = Vector3.Lerp(a, b, (height - a.y) / (b.y - a.y));
            min = Vector3.Min(min, hit);
            max = Vector3.Max(max, hit);
        }

        var indices = bark.indices;
        for (int i = 0; i < indices.Length; i += 3)
        {
            var a = Fitted(indices[i]);
            var b = Fitted(indices[i + 1]);
            var c = Fitted(indices[i + 2]);
            if (Mathf.Min(a.y, Mathf.Min(b.y, c.y)) > height + PatchHeight / 2 ||
                Mathf.Max(a.y, Mathf.Max(b.y, c.y)) < height - PatchHeight / 2) continue;
            Section(a, b);
            Section(b, c);
            Section(c, a);
            Vector3 normal = Vector3.Cross((b - a) * 100, (c - a) * 100).normalized;
            Add(a, normal);
            Add(b, normal);
            Add(c, normal);
        }
        if (!float.IsFinite(min.x)) return null;
        Vector3 centre = (min + max) / 2;
        float lift = Mathf.Clamp((max.x - min.x) * .03f, .0012f, Lift);

        var normals = new List<Vector3>();
        float reference = 0;
        for (int i = 0; i < vertices.Count; i++)
        {
            Vector3 p = vertices[i];
            float angle = Mathf.Atan2(p.z - centre.z, p.x - centre.x) * Mathf.Rad2Deg;
            // Keep each triangle continuous where the angle wraps around.
            if (i % 3 == 0) reference = angle;
            angle = reference + Mathf.DeltaAngle(reference, angle);
            uv.Add(new Vector2(angle * repeats / 360, .5f + (p.y - height) / PatchHeight));
            Vector3 outward = directions[p].normalized;
            normals.Add(outward);
            vertices[i] = p + outward * lift;
        }
        var mesh = new Mesh { name = "Fitted bark paint" };
        mesh.SetVertices(vertices);
        mesh.SetUVs(0, uv);
        mesh.SetTriangles(faces, 0);
        mesh.SetNormals(normals);
        return mesh;
    }

    Material Pigment(string mark, Material template)
    {
        if (mark == "ApprovedFell") mark = "PendingFell";
        if (paints.TryGetValue(mark, out var cached)) return cached;
        var colour = mark switch {
            "CropTree" => new Color(.08f, .52f, 1f),
            "HabitatTree" => new Color(.97f, .96f, .90f),
            _ => new Color(1f, .36f, .035f)
        };
        var paint = new Material(template) { name = mark, color = colour, renderQueue = (int)RenderQueue.AlphaTest };
        paint.SetFloat("_Smoothness", .09f);
        paint.SetFloat("_AlphaClip", 1);
        paint.SetFloat("_Cutoff", .45f);
        paint.EnableKeyword("_ALPHATEST_ON");
        paint.SetTexture("_BaseMap", Spray(mark));
        paints.Add(mark, paint);
        return paint;
    }

    static float Stroke(Vector2 p, Vector2 a, Vector2 b)
    {
        Vector2 line = b - a;
        float along = Mathf.Clamp01(Vector2.Dot(p - a, line) / line.sqrMagnitude);
        return (p - a - line * along).magnitude;
    }

    static Texture2D Spray(string mark)
    {
        const int size = 128;
        var map = new Texture2D(size, size, TextureFormat.RGBA32, true) {
            name = mark + " spray", wrapModeU = TextureWrapMode.Repeat, wrapModeV = TextureWrapMode.Clamp
        };
        Vector2 left = new(-.35f, -.31f), right = new(.35f, -.31f), peak = new(0, .34f);
        var pixels = new Color32[size * size];
        // Leave a clear border for the clamp and distant mip levels.
        for (int y = 5; y < size - 5; y++)
        for (int x = 0; x < size; x++)
        {
            Vector2 p = new Vector2(x, y) / size - Vector2.one * .5f;
            float edge = mark switch {
                "CropTree" => Mathf.Abs(p.y) - .16f,
                "HabitatTree" => Mathf.Min(Stroke(p, left, right),
                    Mathf.Min(Stroke(p, left, peak), Stroke(p, right, peak))) - .076f,
                _ => Stroke(p, left, -left) - .105f
            };
            float grain = Mathf.PerlinNoise(x * .63f, y * .63f);
            float drift = Mathf.PerlinNoise(x * .075f, y * .075f);
            float coverage = Mathf.Clamp01(.5f - edge * 13 + (grain - .5f) * 2 + drift - .5f);
            float tone = .65f + .35f * grain;
            pixels[y * size + x] = new Color(tone, tone, tone, coverage);
        }
        map.SetPixels32(pixels);
        map.Apply(true, true);
        return map;
    }
}
