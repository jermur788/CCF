#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;

// Stage in an Editor folder for import only, then remove it with its .meta.
// Builds four shared materials and one prefab per form for the fourteen
// single-tier Sessile oak and European beech workshop models (18 December
// 2026). The FBXs and foliage maps are byte copies of the Unity handoff
// bundle. Its bark maps are byte-identical to the existing Pass 5 bark maps in
// WoodlandUpgrade/Broadleaves, so those files are reused as they are.
// Run with -executeMethod ImportOakBeechVariations.Run.
public static class ImportOakBeechVariations
{
    const string Root = "Assets/ForestPrototype/Art/OakBeechVariations/";
    const string Shared = Root + "Resources/OakBeechP5/";
    const string Bark = "Assets/ForestPrototype/Art/WoodlandUpgrade/Broadleaves/";

    static Texture2D Map(string path, bool normal, float cutout = 0)
    {
        var importer = (TextureImporter)AssetImporter.GetAtPath(path);
        if (!importer) throw new FileNotFoundException(path);
        importer.textureType = normal ? TextureImporterType.NormalMap : TextureImporterType.Default;
        importer.sRGBTexture = !normal;
        importer.mipmapEnabled = true;
        importer.wrapMode = TextureWrapMode.Repeat;
        importer.mipMapsPreserveCoverage = cutout > 0;
        importer.alphaIsTransparency = cutout > 0;
        importer.alphaTestReferenceValue = cutout;
        importer.maxTextureSize = 2048;
        importer.anisoLevel = 8;
        importer.filterMode = FilterMode.Trilinear;
        importer.textureCompression = TextureImporterCompression.CompressedHQ;
        if (AssetDatabase.WriteImportSettingsIfDirty(path)) AssetDatabase.ImportAsset(path);
        return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
    }

    // The existing bark maps already have the required settings. Check, never change them.
    static Texture2D Existing(string file, bool normal)
    {
        string path = Bark + file;
        var importer = (TextureImporter)AssetImporter.GetAtPath(path);
        if (!importer || !importer.mipmapEnabled || importer.sRGBTexture == normal ||
            (importer.textureType == TextureImporterType.NormalMap) != normal)
            throw new InvalidOperationException("Unexpected import settings on " + path);
        return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
    }

    static Material Surface(string name, Texture baseMap, Texture normal, float relief, float tint,
        float smoothness, float cutout = 0)
    {
        const string shaderName = "CCF/Woodland/Spruce";
        Shader shader = Shader.Find(shaderName);
        if (!shader || ShaderUtil.ShaderHasError(shader)) throw new InvalidOperationException(shaderName);
        string path = Root + "Materials/" + name + ".mat";
        var material = AssetDatabase.LoadAssetAtPath<Material>(path);
        if (material == null)
        {
            material = new Material(shader);
            AssetDatabase.CreateAsset(material, path);
        }
        material.shader = shader;
        material.enableInstancing = true;
        material.SetColor("_BaseColor", new Color(tint, tint, tint));
        material.SetTexture("_BaseMap", baseMap);
        material.SetTexture("_BumpMap", normal);
        material.SetFloat("_BumpScale", relief);
        material.SetFloat("_Smoothness", smoothness);
        material.SetFloat("_Metallic", 0);
        material.SetFloat("_Cull", cutout > 0 ? 0 : 2);
        material.SetFloat("_AlphaClip", cutout > 0 ? 1 : 0);
        material.SetFloat("_Cutoff", cutout);
        material.doubleSidedGI = cutout > 0;
        material.SetOverrideTag("RenderType", cutout > 0 ? "TransparentCutout" : "Opaque");
        material.renderQueue = (int)(cutout > 0 ? RenderQueue.AlphaTest : RenderQueue.Geometry);
        if (cutout > 0) material.EnableKeyword("_ALPHATEST_ON");
        else material.DisableKeyword("_ALPHATEST_ON");
        material.DisableKeyword("_NORMALMAP");
        material.SetVector("_TreeData", new Vector4(1, 1, 0, 0));
        EditorUtility.SetDirty(material);
        return material;
    }

    static Mesh[] Model(string path)
    {
        var importer = (ModelImporter)AssetImporter.GetAtPath(path);
        if (!importer) throw new FileNotFoundException(path);
        importer.importAnimation = false;
        importer.animationType = ModelImporterAnimationType.None;
        importer.importCameras = importer.importLights = importer.addCollider = false;
        importer.materialImportMode = ModelImporterMaterialImportMode.None;
        importer.importNormals = ModelImporterNormals.Import;
        importer.importTangents = ModelImporterTangents.CalculateMikk;
        importer.bakeAxisConversion = true;
        importer.globalScale = 1;
        importer.useFileScale = true;
        importer.isReadable = false;
        if (AssetDatabase.WriteImportSettingsIfDirty(path)) AssetDatabase.ImportAsset(path);
        return AssetDatabase.LoadAllAssetsAtPath(path).OfType<Mesh>().ToArray();
    }

    // Positions and triangles of the trunk's largest connected piece. Root flares
    // and bracket fungi are separate pieces in these models.
    static (Vector3[] points, int[] faces) MainTrunk(Mesh mesh)
    {
        using var data = Mesh.AcquireReadOnlyMeshData(mesh);
        var points = new Vector3[mesh.vertexCount];
        using (var positions = new Unity.Collections.NativeArray<Vector3>(points.Length, Unity.Collections.Allocator.Temp))
        {
            data[0].GetVertices(positions);
            positions.CopyTo(points);
        }
        var faces = new List<int>();
        for (int part = 0; part < mesh.subMeshCount; part++)
        {
            using var indices = new Unity.Collections.NativeArray<int>(data[0].GetSubMesh(part).indexCount, Unity.Collections.Allocator.Temp);
            data[0].GetIndices(indices, part);
            faces.AddRange(indices);
        }
        var parent = new int[points.Length];
        var first = new Dictionary<Vector3, int>();
        for (int i = 0; i < points.Length; i++)
            parent[i] = first.TryGetValue(points[i], out int same) ? same : first[points[i]] = i;
        int Root(int i)
        {
            while (parent[i] != i) i = parent[i] = parent[parent[i]];
            return i;
        }
        for (int i = 0; i < faces.Count; i += 3)
            for (int j = 1; j <= 2; j++) parent[Root(faces[i + j])] = Root(faces[i]);
        var size = new Dictionary<int, int>();
        foreach (int f in faces) size[Root(f)] = size.TryGetValue(Root(f), out int n) ? n + 1 : 1;
        int trunk = size.OrderByDescending(pair => pair.Value).First().Key;
        return (points, faces.Where((f, i) => Root(faces[i - i % 3]) == trunk).ToArray());
    }

    // Section of the main trunk at a model height: bounding centre and mean width.
    static (Vector2 centre, float diameter)? Section((Vector3[] points, int[] faces) trunk, float height)
    {
        Vector2 min = Vector2.positiveInfinity, max = Vector2.negativeInfinity;
        var (points, faces) = trunk;
        for (int i = 0; i < faces.Length; i += 3)
            for (int j = 0; j < 3; j++)
            {
                Vector3 a = points[faces[i + j]], b = points[faces[i + (j + 1) % 3]];
                if ((a.y < height) == (b.y < height)) continue;
                Vector3 hit = Vector3.Lerp(a, b, (height - a.y) / (b.y - a.y));
                min = Vector2.Min(min, new Vector2(hit.x, hit.z));
                max = Vector2.Max(max, new Vector2(hit.x, hit.z));
            }
        if (!float.IsFinite(min.x)) return null;
        return ((min + max) / 2, (max.x - min.x + max.y - min.y) / 2);
    }

    static AnimationCurve Linear(IEnumerable<(float time, float value)> keys)
    {
        var curve = new AnimationCurve(keys.Select(k => new Keyframe(k.time, k.value)).ToArray());
        for (int i = 0; i < curve.length; i++)
        {
            AnimationUtility.SetKeyLeftTangentMode(curve, i, AnimationUtility.TangentMode.Linear);
            AnimationUtility.SetKeyRightTangentMode(curve, i, AnimationUtility.TangentMode.Linear);
        }
        return curve;
    }

    static MeshRenderer Part(Transform parent, Mesh mesh, Material[] materials, int[] triangles)
    {
        if (mesh.subMeshCount != materials.Length || !mesh.HasVertexAttribute(VertexAttribute.Tangent)
            || !mesh.HasVertexAttribute(VertexAttribute.Color)
            || mesh.GetVertexAttributeFormat(VertexAttribute.Position) != VertexAttributeFormat.Float32)
            throw new InvalidOperationException("Missing tangents, colours, Float32 positions or unexpected slots on " + mesh.name);
        for (int i = 0; i < materials.Length; i++)
            if (mesh.GetSubMesh(i).indexCount / 3 != triangles[i])
                throw new InvalidOperationException($"{mesh.name} slot {i}: {mesh.GetSubMesh(i).indexCount / 3} != {triangles[i]}");
        var child = new GameObject(mesh.name);
        child.transform.SetParent(parent, false);
        child.AddComponent<MeshFilter>().sharedMesh = mesh;
        var renderer = child.AddComponent<MeshRenderer>();
        renderer.sharedMaterials = materials;
        return renderer;
    }

    public static void Run()
    {
        // The manifest's cutoffs. Normal maps as Normal Map, colour as sRGB, mipmaps on.
        // No roughness or metallic maps exist, so smoothness is a fixed matte value.
        // Bark tints offset the models' pale vertex colours (about 0.9 in Unity) so
        // the trunks match the existing oak and beech bark under the walk's light.
        var oakLeaves = Map(Root + "SessileOak/Textures/sessile-oak-foliage.png", false, .5f);
        var oakLeafNormal = Map(Root + "SessileOak/Textures/sessile-oak-foliage-normal.png", true);
        var beechLeaves = Map(Root + "EuropeanBeech/Textures/beech-foliage.png", false, .45f);
        var beechLeafNormal = Map(Root + "EuropeanBeech/Textures/beech-foliage-normal.png", true);
        var oakBark = Surface("SessileOakP5Bark", Existing("OakBarkColour.png", false),
            Existing("OakBarkNormal.png", true), .85f, 1.1f, .13f);
        var oakFoliage = Surface("SessileOakP5Foliage", oakLeaves, oakLeafNormal, .8f, LeafTint, .1f, .5f);
        var beechBark = Surface("BeechP5Bark", Existing("BeechBarkColour.png", false),
            Existing("BeechBarkNormal.png", true), 1f, .95f, .13f);
        var beechFoliage = Surface("BeechP5Foliage", beechLeaves, beechLeafNormal, .8f, LeafTint, .1f, .45f);

        // Triangles per slot from the handoff manifest: Trunk, then Crown.
        Form("Oak", "CropA", "SessileOak/Models/Oak_crop_a.fbx", new[] { 1632 }, null);
        Form("Oak", "CropB", "SessileOak/Models/Oak_crop_b.fbx", new[] { 1632 }, null);
        Form("Oak", "Forked", "SessileOak/Models/Oak_forked.fbx", new[] { 2080 }, null);
        Form("Oak", "Wolf", "SessileOak/Models/Oak_wolf.fbx", new[] { 1120 }, null);
        Form("Oak", "Swept", "SessileOak/Models/Oak_swept.fbx", new[] { 1632 }, null);
        Form("Oak", "HabitatCavity", "SessileOak/Models/Oak_habitat_cavity.fbx", new[] { 22040 }, null);
        Form("Oak", "HabitatBroken", "SessileOak/Models/Oak_habitat_broken.fbx", new[] { 5682 }, null);
        Form("Beech", "CropA", "EuropeanBeech/Models/Beech_crop_a.fbx", new[] { 15166 }, new[] { 6544 });
        Form("Beech", "CropB", "EuropeanBeech/Models/Beech_crop_b.fbx", new[] { 15166 }, new[] { 6544 });
        Form("Beech", "Forked", "EuropeanBeech/Models/Beech_forked.fbx", new[] { 29284 }, new[] { 13088 });
        Form("Beech", "Wolf", "EuropeanBeech/Models/Beech_wolf.fbx", new[] { 20306 }, new[] { 11116 });
        Form("Beech", "Swept", "EuropeanBeech/Models/Beech_swept.fbx", new[] { 15166 }, new[] { 6544 });
        Form("Beech", "HabitatRotFungi", "EuropeanBeech/Models/Beech_habitat_rot_fungi.fbx", new[] { 44632 }, new[] { 13088 });
        Form("Beech", "HabitatBroken", "EuropeanBeech/Models/Beech_habitat_broken.fbx", new[] { 16920 }, new[] { 6544 });
        AssetDatabase.SaveAssets();
        Debug.Log("OAK_BEECH_P5_IMPORT_PASS");

        // crownSlots null: the oak crown's two slots are checked by their total only.
        void Form(string species, string form, string model, int[] trunkSlots, int[] crownSlots)
        {
            var meshes = Model(Root + model);
            var trunk = meshes.Single(m => m.name == "Trunk");
            var crown = meshes.Single(m => m.name == "Crown");
            Bounds all = trunk.bounds;
            all.Encapsulate(crown.bounds);
            // Upright, metres and soil pivot: the buried base sits 4-5 cm below ground.
            if (trunk.bounds.min.y > -.04f || trunk.bounds.min.y < -.051f || all.max.y < 11 || all.max.y > 21)
                throw new InvalidOperationException("Check units, axis or pivot for " + model);
            bool oak = species == "Oak";
            Material[] wood = oak ? new[] { oakBark } : new[] { beechBark };
            Material[] leaves = oak ? new[] { oakBark, oakFoliage } : new[] { beechFoliage };
            if (crownSlots == null)
            {
                int total = (crown.GetSubMesh(0).indexCount + crown.GetSubMesh(1).indexCount) / 3;
                crownSlots = new[] { crown.GetSubMesh(0).indexCount / 3, crown.GetSubMesh(1).indexCount / 3 };
                if (crown.subMeshCount != 2 || total != Expected[model])
                    throw new InvalidOperationException($"{model} crown triangles {total}");
            }

            var main = MainTrunk(trunk);
            float top = main.faces.Max(i => main.points[i].y);
            var centres = new List<(float, Vector2)>();
            var widths = new List<(float, float)>();
            for (float h = .2f; h < Mathf.Min(top - .05f, 6.01f); h += .2f)
            {
                var section = Section(main, h);
                if (section == null) continue;
                centres.Add((h, section.Value.centre));
                if (h >= .39f && h <= 2.01f) widths.Add((h, section.Value.diameter));
            }

            var root = new GameObject(species + form);
            try
            {
                var fit = root.AddComponent<WoodlandSpruce>();
                fit.sourceHeight = all.max.y;
                // The greatest horizontal reach of the crown from the stem axis, as
                // the manifest measures it, so the engine radius bounds every form.
                using (var data = Mesh.AcquireReadOnlyMeshData(crown))
                {
                    using var positions = new Unity.Collections.NativeArray<Vector3>(crown.vertexCount, Unity.Collections.Allocator.Temp);
                    data[0].GetVertices(positions);
                    fit.sourceRadius = positions.Max(p => new Vector2(p.x, p.z).magnitude);
                }
                fit.stemDiameter = Linear(widths);
                var axis = root.AddComponent<RackBroadleafStem>();
                axis.centreX = Linear(centres.Select(c => (c.Item1, c.Item2.x)));
                axis.centreZ = Linear(centres.Select(c => (c.Item1, c.Item2.y)));
                var stem = Part(root.transform, trunk, wood, trunkSlots);
                var crownPart = Part(root.transform, crown, leaves, crownSlots);
                fit.parts = new Renderer[] { stem, crownPart };
                PrefabUtility.SaveAsPrefabAsset(root, Shared + root.name + ".prefab", out bool saved);
                if (!saved) throw new InvalidOperationException("Failed to save " + root.name);
                var lean = centres.Where(c => c.Item1 <= 2.01f).Select(c => c.Item2.magnitude).DefaultIfEmpty().Max();
                Debug.Log(FormattableString.Invariant(
                    $"OAK_BEECH_P5 {root.name} height={fit.sourceHeight:F3} radius={fit.sourceRadius:F3} trunkTop={top:F3} trunkMinY={trunk.bounds.min.y:F3} size={all.size:F3} d1.3={fit.stemDiameter.Evaluate(1.3f):F3} lean2m={lean:F3} triangles={trunkSlots.Sum() + crownSlots.Sum()}"));
            }
            finally { UnityEngine.Object.DestroyImmediate(root); }
        }
    }

    // A neutral multiplier: the foliage maps and vertex colours carry the colour.
    const float LeafTint = 1f;

    static readonly Dictionary<string, int> Expected = new()
    {
        ["SessileOak/Models/Oak_crop_a.fbx"] = 27684, ["SessileOak/Models/Oak_crop_b.fbx"] = 27684,
        ["SessileOak/Models/Oak_forked.fbx"] = 55368, ["SessileOak/Models/Oak_wolf.fbx"] = 34112,
        ["SessileOak/Models/Oak_swept.fbx"] = 27684, ["SessileOak/Models/Oak_habitat_cavity.fbx"] = 27684,
        ["SessileOak/Models/Oak_habitat_broken.fbx"] = 27684,
    };
}
#endif
