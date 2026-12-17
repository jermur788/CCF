#if UNITY_EDITOR
using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;

// Stage in an Editor folder for import only, then remove it with its .meta.
// Builds the shared shelter material and the two shelter prefabs the live rack
// walk loads. The FBXs come from the locked regeneration and shelter workshop
// through convert_workshop.py. Run with -executeMethod ImportShelters.Run.
public static class ImportShelters
{
    const string Root = "Assets/ForestPrototype/Art/WoodlandUpgrade/";
    const string Folder = Root + "Shelters/";
    const string Shared = Root + "Resources/Woodland/";

    static Texture2D Map(string file, bool normal)
    {
        string path = Folder + file;
        var importer = (TextureImporter)AssetImporter.GetAtPath(path);
        if (!importer) throw new FileNotFoundException(path);
        importer.textureType = normal ? TextureImporterType.NormalMap : TextureImporterType.Default;
        importer.sRGBTexture = !normal;
        importer.mipmapEnabled = true;
        importer.wrapMode = TextureWrapMode.Repeat;
        importer.maxTextureSize = 1024;
        importer.anisoLevel = 4;
        importer.filterMode = FilterMode.Trilinear;
        importer.textureCompression = TextureImporterCompression.CompressedHQ;
        if (AssetDatabase.WriteImportSettingsIfDirty(path)) AssetDatabase.ImportAsset(path);
        return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
    }

    static Mesh Model(string file)
    {
        string path = Folder + file;
        var importer = (ModelImporter)AssetImporter.GetAtPath(path);
        if (!importer) throw new FileNotFoundException(path);
        importer.importAnimation = false;
        importer.animationType = ModelImporterAnimationType.None;
        importer.importCameras = importer.importLights = importer.addCollider = false;
        importer.materialImportMode = ModelImporterMaterialImportMode.None;
        importer.importNormals = ModelImporterNormals.Import;
        importer.importTangents = ModelImporterTangents.CalculateMikk;
        importer.bakeAxisConversion = true;
        importer.isReadable = false;
        if (AssetDatabase.WriteImportSettingsIfDirty(path)) AssetDatabase.ImportAsset(path);
        var mesh = AssetDatabase.LoadAllAssetsAtPath(path).OfType<Mesh>().Single();
        Debug.Log($"SHELTER {file} {mesh.name} {mesh.subMeshCount} submesh triangles={mesh.triangles.Length / 3} " +
            $"min={mesh.bounds.min:F3} max={mesh.bounds.max:F3} tangents={mesh.HasVertexAttribute(VertexAttribute.Tangent)}");
        if (mesh.subMeshCount != 1 || !mesh.HasVertexAttribute(VertexAttribute.Tangent))
            throw new InvalidOperationException("Unexpected shelter mesh " + file);
        return mesh;
    }

    public static void Run()
    {
        Shader shader = Shader.Find("Universal Render Pipeline/Lit");
        if (!shader || ShaderUtil.ShaderHasError(shader)) throw new InvalidOperationException("URP Lit");
        string materialPath = Folder + "ShelterWood.mat";
        var material = AssetDatabase.LoadAssetAtPath<Material>(materialPath);
        if (material == null)
        {
            material = new Material(shader);
            AssetDatabase.CreateAsset(material, materialPath);
        }
        // One opaque, single-sided material for tube, stake and ties. The atlas
        // roughness map is not used: URP Lit takes smoothness in a different channel.
        material.shader = shader;
        material.enableInstancing = true;
        material.SetColor("_BaseColor", Color.white);
        material.SetTexture("_BaseMap", Map("ccf_regen_wood_albedo.jpg", normal: false));
        material.SetTexture("_BumpMap", Map("ccf_regen_wood_normal.png", normal: true));
        material.SetFloat("_BumpScale", 1);
        material.SetFloat("_Smoothness", .3f);
        material.SetFloat("_Metallic", 0);
        material.EnableKeyword("_NORMALMAP");
        EditorUtility.SetDirty(material);

        Prefab("ShelterActive", Model("tree_shelter_active.fbx"), material);
        Prefab("ShelterExpired", Model("tree_shelter_expired.fbx"), material);
        AssetDatabase.SaveAssets();
        Debug.Log("SHELTER_IMPORT_PASS");
    }

    static void Prefab(string name, Mesh mesh, Material material)
    {
        var root = new GameObject(name);
        try
        {
            var part = new GameObject(mesh.name);
            part.transform.SetParent(root.transform, false);
            part.AddComponent<MeshFilter>().sharedMesh = mesh;
            part.AddComponent<MeshRenderer>().sharedMaterial = material;
            PrefabUtility.SaveAsPrefabAsset(root, Shared + name + ".prefab", out bool saved);
            if (!saved) throw new InvalidOperationException("Failed to save " + name);
        }
        finally { UnityEngine.Object.DestroyImmediate(root); }
    }
}
#endif
