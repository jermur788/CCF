using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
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
    readonly List<Object> owned = new();
    readonly Shader shader = Resources.Load<Shader>("StandOverhead");
    internal readonly Material Floor;
    internal readonly Mesh Plane;

    public StandMapAssets()
    {
        using var reader = Open("Ground");
        Floor = Own(new Material(shader));
        Floor.SetTexture("_Albedo", Image(reader, false, 1));
        Floor.SetTexture("_Ruts", Image(reader, false, 1));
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

    static BinaryReader Open(string name)
    {
        var asset = Resources.Load<TextAsset>("StandMap/" + name);
        if (!asset) throw new InvalidDataException("Missing Stand Map data for " + name);
        var stream = new MemoryStream(asset.bytes, false);
        Resources.UnloadAsset(asset);
        return new BinaryReader(stream);
    }

    Texture2D Image(BinaryReader reader, bool linear, int filtering)
    {
        var image = Own(new Texture2D(2, 2, TextureFormat.RGBA32, true, linear));
        if (!image.LoadImage(reader.ReadBytes(reader.ReadInt32()), true))
            throw new InvalidDataException("Invalid Stand Map texture");
        image.filterMode = FilterMode.Trilinear;
        image.anisoLevel = filtering;
        return image;
    }

    public Model Get(string id, string form)
    {
        if (!species.TryGetValue(id, out var models))
        {
            models = Load(id);
            species.Add(id, models);
        }
        return models[form];
    }

    Dictionary<string, Model> Load(string id)
    {
        using var file = Open(id);
        var textures = new Texture2D[file.ReadInt32() * 2];
        for (int i = 0; i < textures.Length; i++) textures[i] = Image(file, i % 2 == 1, 4);

        // Bulk decompression keeps the many small vertex reads in memory.
        using var gzip = new GZipStream(file.BaseStream, CompressionMode.Decompress);
        using var stream = new MemoryStream();
        gzip.CopyTo(stream);
        stream.Position = 0;
        using var reader = new BinaryReader(stream);
        var models = new Dictionary<string, Model>();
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
            int parts = reader.ReadInt32();
            for (int j = 0; j < parts; j++) ReadPart(reader, id + "/" + key, textures, model);
            models.Add(key, model);
        }
        return models;
    }

    void ReadPart(BinaryReader reader, string name, Texture2D[] textures, Model model)
    {
        int n = reader.ReadInt32(), indices = reader.ReadInt32();
        bool crown = reader.ReadBoolean(), foliage = reader.ReadBoolean();
        int colour = reader.ReadInt32(), normal = reader.ReadInt32();
        float strength = reader.ReadSingle(), cutoff = reader.ReadSingle();
        var factor = new Color(reader.ReadSingle(), reader.ReadSingle(), reader.ReadSingle());
        bool packed = indices != 0;
        var positions = Vectors(reader, n, packed);
        var uv = packed ? Vectors(reader, n, true, 2) : null;
        var rgb = Vectors(reader, n, packed);
        var normals = packed ? new Vector3[n] : Vectors(reader, n, false);
        var coords = new Vector2[n];
        var colors = new Color[n];
        for (int i = 0; i < n; i++)
        {
            if (packed)
            {
                normals[i] = new Vector3(reader.ReadSByte(), reader.ReadSByte(), reader.ReadSByte()) / 127f;
                coords[i] = uv[i];
            }
            colors[i] = new Color(rgb[i].x, rgb[i].y, rgb[i].z) * factor;
        }
        var triangles = new int[packed ? indices : n];
        for (int i = 0; i < triangles.Length; i++) triangles[i] = packed ? reader.ReadUInt16() : i;
        var mesh = Own(new Mesh { name = name, vertices = positions, normals = normals, uv = coords,
            colors = colors, triangles = triangles });
        mesh.UploadMeshData(true);
        var mat = Own(new Material(shader));
        mat.SetTexture("_Albedo", colour < 0 ? Texture2D.whiteTexture : textures[2 * colour]);
        if (normal >= 0) mat.SetTexture("_Bump", textures[2 * normal + 1]);
        mat.SetFloat("_Strength", strength);
        mat.SetFloat("_Threshold", cutoff);
        mat.SetFloat("_Trunk", crown ? 0 : 1);
        mat.SetFloat("_Foliage", foliage ? 1 : 0);
        model.Parts.Add((mesh, mat, crown));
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
