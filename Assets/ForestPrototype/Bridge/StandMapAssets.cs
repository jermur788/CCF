using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Threading.Tasks;
using UnityEngine;
using Object = UnityEngine.Object;

// Each species file holds its encoded images followed by a gzip stream of models.
// The Stand Map's packed vertex streams keep their original precision. The two
// procedural cluster species have unindexed float geometry and no texture maps.
internal sealed class StandMapAssets : IDisposable
{
    internal sealed class Model
    {
        public float Height, Radius, Diameter, CrownBase, Joint;
        public Vector2[] Profile;
        public readonly List<(Mesh mesh, Material material, bool crown)> Parts = new();

        public float StemDiameter(float y)
        {
            for (int i = 1; i < Profile.Length; i++)
            {
                var a = Profile[i - 1];
                var b = Profile[i];
                if (y <= b.x) return Mathf.Lerp(a.y, b.y, Mathf.InverseLerp(a.x, b.x, y));
            }
            return Profile[^1].y;
        }
    }

    readonly Dictionary<string, Dictionary<string, Model>> species = new();
    readonly HashSet<string> preparing = new();
    readonly List<Object> owned = new();
    readonly Shader shader = Resources.Load<Shader>("StandOverhead");
    internal readonly Material Floor;
    Material mixedFloor;
    internal readonly Mesh Plane;

    public StandMapAssets()
    {
        using var reader = new BinaryReader(new MemoryStream(Bytes("Ground"), false));
        Floor = Own(new Material(shader));
        Floor.SetTexture("_Albedo", Image(reader.ReadBytes(reader.ReadInt32()), false, 1));
        Floor.SetTexture("_Ruts", Image(reader.ReadBytes(reader.ReadInt32()), false, 1));
        Plane = Own(new Mesh {
            vertices = new[] { Vector3.zero, Vector3.right, Vector3.one, Vector3.up },
            triangles = new[] { 0, 1, 2, 0, 2, 3 }
        });
    }

    T Own<T>(T item) where T : Object
    {
        owned.Add(item);
        return item;
    }

    // The Stand Map draws needle litter only where Sitka fills most of a rack. Every other
    // rack has its moss, leaf and needle floor, on a larger tile (geometry.js, buildStandScene).
    internal Material MixedFloor
    {
        get
        {
            if (mixedFloor) return mixedFloor;
            mixedFloor = Own(new Material(shader));
            mixedFloor.SetTexture("_Albedo", Image(Bytes("MixedFloor"), false, 1));
            mixedFloor.SetFloat("_Tile", 8);
            // The mean of groundAttributes' slow moss and litter tint.
            mixedFloor.SetVector("_Tone", new Vector4(.960f, .990f, .921f, 1));
            // The rack between them is plainer and greyer there. Matched to a Stand Map capture.
            mixedFloor.SetVector("_Track", new Vector4(.144f, .106f, .055f, 1));
            return mixedFloor;
        }
    }

    static byte[] Bytes(string name) => Take(Resources.Load<TextAsset>("StandMap/" + name), name);

    static byte[] Take(TextAsset asset, string name)
    {
        if (!asset) throw new InvalidDataException("Missing Stand Map data for " + name);
        var bytes = asset.bytes;
        Resources.UnloadAsset(asset);
        return bytes;
    }

    Texture2D Image(byte[] encoded, bool linear, int filtering)
    {
        var image = Own(new Texture2D(2, 2, TextureFormat.RGBA32, true, linear));
        if (!image.LoadImage(encoded, true))
            throw new InvalidDataException("Invalid Stand Map texture");
        image.filterMode = FilterMode.Trilinear;
        image.anisoLevel = filtering;
        return image;
    }

    // A species as plain data. Reading it touches no Unity object, so it can run on a worker thread.
    sealed class Pack
    {
        public byte[][] Images;
        public readonly List<(string form, Model model, List<Part> parts)> Models = new();
    }

    sealed class Part
    {
        public string Name;
        public Vector3[] Positions, Normals;
        public Vector2[] Uv;
        public Color[] Colours;
        public int[] Triangles;
        public bool Crown, Foliage;
        public int Colour, Normal;
        public float Strength, Cutoff;
    }

    public Model Get(string id, string form)
    {
        // Usually prepared already. A species that first appears during the walk is loaded here.
        if (!species.ContainsKey(id))
        {
            var steps = Build(id, Read(id, Bytes(id)));
            while (steps.MoveNext()) { }
        }
        return species[id][form];
    }

    // Main-thread work to do before letting the next frame start. Every loading frame also draws the
    // growing stand behind the opening picture, so many short slices would make the walk load slower.
    const int SliceMs = 100;

    // Load these species in small steps while the opening picture still covers the walk.
    // The files are unpacked on worker threads. Only textures and meshes need the main thread.
    public IEnumerator Prepare(IEnumerable<string> ids)
    {
        var wanted = ids.Distinct().ToArray();
        // Two of these can run at once, so each species belongs to the first that asks.
        var requests = wanted.Where(id => !species.ContainsKey(id) && preparing.Add(id))
            .Select(id => (id, file: Resources.LoadAsync<TextAsset>("StandMap/" + id))).ToList();
        var reads = new List<(string id, Task<Pack> pack)>();
        foreach (var (id, file) in requests)
        {
            while (!file.isDone) yield return null;
            var bytes = Take(file.asset as TextAsset, id);
            reads.Add((id, Task.Run(() => Read(id, bytes))));
        }
        var clock = System.Diagnostics.Stopwatch.StartNew();
        foreach (var (id, pack) in reads)
        {
            while (!pack.IsCompleted) yield return null;
            var steps = Build(id, pack.GetAwaiter().GetResult());
            while (steps.MoveNext())
            {
                if (clock.ElapsedMilliseconds < SliceMs) continue;
                yield return null;
                clock.Restart();
            }
        }
        while (!wanted.All(species.ContainsKey)) yield return null;
    }

    static Pack Read(string id, byte[] bytes)
    {
        using var file = new BinaryReader(new MemoryStream(bytes, false));
        var pack = new Pack { Images = new byte[file.ReadInt32() * 2][] };
        for (int i = 0; i < pack.Images.Length; i++) pack.Images[i] = file.ReadBytes(file.ReadInt32());

        // Bulk decompression keeps the many small vertex reads in memory.
        using var gzip = new GZipStream(file.BaseStream, CompressionMode.Decompress);
        using var stream = new MemoryStream();
        gzip.CopyTo(stream);
        stream.Position = 0;
        using var reader = new BinaryReader(stream);
        int count = reader.ReadInt32();
        for (int i = 0; i < count; i++)
        {
            string key = reader.ReadString();
            var model = new Model {
                Height = reader.ReadSingle(), Radius = reader.ReadSingle(), Diameter = reader.ReadSingle(),
                CrownBase = reader.ReadSingle(), Joint = reader.ReadSingle(), Profile = new Vector2[reader.ReadInt32()]
            };
            for (int j = 0; j < model.Profile.Length; j++)
                model.Profile[j] = new Vector2(reader.ReadSingle(), reader.ReadSingle());
            var parts = new List<Part>();
            for (int left = reader.ReadInt32(); left > 0; left--) parts.Add(ReadPart(reader, id + "/" + key));
            pack.Models.Add((key, model, parts));
        }
        return pack;
    }

    static Part ReadPart(BinaryReader reader, string name)
    {
        int n = reader.ReadInt32(), indices = reader.ReadInt32();
        var part = new Part {
            Name = name, Crown = reader.ReadBoolean(), Foliage = reader.ReadBoolean(),
            Colour = reader.ReadInt32(), Normal = reader.ReadInt32(),
            Strength = reader.ReadSingle(), Cutoff = reader.ReadSingle()
        };
        var factor = new Color(reader.ReadSingle(), reader.ReadSingle(), reader.ReadSingle());
        bool packed = indices != 0;
        part.Positions = Vectors(reader, n, packed);
        var uv = packed ? Vectors(reader, n, true, 2) : null;
        var rgb = Vectors(reader, n, packed);
        part.Normals = packed ? new Vector3[n] : Vectors(reader, n, false);
        part.Uv = new Vector2[n];
        part.Colours = new Color[n];
        for (int i = 0; i < n; i++)
        {
            if (packed)
            {
                part.Normals[i] = new Vector3(reader.ReadSByte(), reader.ReadSByte(), reader.ReadSByte()) / 127f;
                part.Uv[i] = uv[i];
            }
            part.Colours[i] = new Color(rgb[i].x, rgb[i].y, rgb[i].z) * factor;
        }
        part.Triangles = new int[packed ? indices : n];
        for (int i = 0; i < part.Triangles.Length; i++) part.Triangles[i] = packed ? reader.ReadUInt16() : i;
        return part;
    }

    // One texture, or the meshes of one tree form, per step.
    IEnumerator Build(string id, Pack pack)
    {
        var textures = new Texture2D[pack.Images.Length];
        for (int i = 0; i < textures.Length; i++)
        {
            textures[i] = Image(pack.Images[i], i % 2 == 1, 4);
            pack.Images[i] = null;
            yield return null;
        }
        var models = new Dictionary<string, Model>();
        foreach (var (form, model, parts) in pack.Models)
        {
            foreach (var part in parts) model.Parts.Add(Build(part, textures));
            parts.Clear();
            models.Add(form, model);
            yield return null;
        }
        species[id] = models;
    }

    (Mesh, Material, bool) Build(Part part, Texture2D[] textures)
    {
        var mesh = Own(new Mesh { name = part.Name, vertices = part.Positions, normals = part.Normals, uv = part.Uv,
            colors = part.Colours, triangles = part.Triangles });
        mesh.UploadMeshData(true);
        var mat = Own(new Material(shader));
        mat.SetTexture("_Albedo", part.Colour < 0 ? Texture2D.whiteTexture : textures[2 * part.Colour]);
        if (part.Normal >= 0) mat.SetTexture("_Bump", textures[2 * part.Normal + 1]);
        mat.SetFloat("_Strength", part.Strength);
        mat.SetFloat("_Threshold", part.Cutoff);
        mat.SetFloat("_Trunk", part.Crown ? 0 : 1);
        mat.SetFloat("_Foliage", part.Foliage ? 1 : 0);
        return (mesh, mat, part.Crown);
    }

    // packs.js dequantises with double arithmetic before assignment into a Float32Array.
    static Vector3[] Vectors(BinaryReader reader, int count, bool packed, int width = 3)
    {
        var ends = new double[width * 2];
        if (packed)
            for (int i = 0; i < ends.Length; i++) ends[i] = reader.ReadDouble();
        var values = new Vector3[count];
        for (int i = 0; i < count; i++)
            for (int j = 0; j < width; j++)
                values[i][j] = packed
                    ? (float)(ends[j] + reader.ReadUInt16() / 65535.0 * (ends[j + width] - ends[j]))
                    : reader.ReadSingle();
        return values;
    }

    internal static void Release(Object item)
    {
        if (!item) return;
        if (item is RenderTexture target) target.Release();
        if (Application.isPlaying) Object.Destroy(item);
        else Object.DestroyImmediate(item);
    }

    public void Dispose()
    {
        foreach (var item in owned) Release(item);
        owned.Clear();
        species.Clear();
    }
}
