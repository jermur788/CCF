using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEngine;

// Stage under ForestPrototype/Editor for generation only. Run ImportStumps.Run.
public static class ImportStumps
{
    const string Art = "Assets/ForestPrototype/Art/";
    const string Root = Art + "Stumps/";

    static Material Surface(string name, string bark = null)
    {
        string path = Root + "Materials/" + name + ".mat";
        var material = AssetDatabase.LoadAssetAtPath<Material>(path);
        if (!material)
        {
            material = new Material(Shader.Find("Universal Render Pipeline/Lit"));
            AssetDatabase.CreateAsset(material, path);
        }
        material.enableInstancing = true;
        material.SetFloat("_Smoothness", name.Contains("Mossy") ? .06f : .10f);
        var texture = AssetDatabase.LoadAssetAtPath<Texture2D>(Root + "Textures/" + name + ".png");
        if (!texture || texture.mipmapCount < 2) throw new InvalidDataException(name);
        material.SetTexture("_BaseMap", texture);
        material.SetColor("_BaseColor", Color.white);
        if (bark != null)
        {
            var standing = AssetDatabase.LoadAssetAtPath<Material>(Art + bark + ".mat");
            var normal = standing.GetTexture("_BumpMap");
            if (!normal) throw new InvalidDataException(bark);
            material.SetTexture("_BumpMap", normal);
            material.SetFloat("_BumpScale", name.StartsWith("Sitka") ? 1.65f : 1.1f);
            material.EnableKeyword("_NORMALMAP");
        }
        EditorUtility.SetDirty(material);
        return material;
    }

    public static void Run()
    {
        foreach (var (species, source) in new[] {
            ("Sitka", "SitkaVariationsB11/Materials/SitkaB11Bark"),
            ("Oak", "OakBeechVariations/Materials/SessileOakP5Bark"),
            ("Beech", "OakBeechVariations/Materials/BeechP5Bark") })
        {
            foreach (string state in new[] { "Clean", "Mossy" })
            {
                string name = "Stump_" + species + "_" + state;
                string path = Root + "Models/" + name + ".fbx";
                var importer = (ModelImporter)AssetImporter.GetAtPath(path);
                importer.importAnimation = false;
                importer.animationType = ModelImporterAnimationType.None;
                importer.importCameras = importer.importLights = importer.addCollider = false;
                importer.materialImportMode = ModelImporterMaterialImportMode.None;
                importer.importNormals = ModelImporterNormals.Import;
                importer.importTangents = ModelImporterTangents.CalculateMikk;
                importer.bakeAxisConversion = true;
                importer.globalScale = 1;
                importer.useFileScale = true;
                importer.isReadable = true;
                importer.SaveAndReimport();
                Mesh mesh = AssetDatabase.LoadAllAssetsAtPath(path).OfType<Mesh>().Single();
                var points = mesh.vertices;
                var normals = mesh.normals;
                var materials = new Material[mesh.subMeshCount];
                var bark = Surface(species + "Bark" + (state == "Mossy" ? "Mossy" : ""), source);
                var grain = Surface(name);
                int triangles = mesh.triangles.Length / 3;
                Debug.Log($"STUMP_IMPORT {name} triangles={triangles} bounds={mesh.bounds.ToString("F4")} parts={materials.Length}");
                if (triangles < 1400 || triangles > 2400 || materials.Length != 2
                    || Mathf.Abs(mesh.bounds.min.y + .07f) > .001f || mesh.bounds.max.y < .28f || mesh.bounds.max.y > .36f)
                    throw new InvalidDataException(name);
                for (int i = 0; i < materials.Length; i++)
                {
                    var indices = mesh.GetTriangles(i);
                    // FBX import may order slots by first occurrence.
                    materials[i] = indices.Any(k => points[k].y < -.05f) ? bark : grain;
                    for (int j = 0; j < indices.Length; j += 3)
                    {
                        int a = indices[j], b = indices[j+1], c = indices[j+2];
                        var face = Vector3.Cross(points[b] - points[a], points[c] - points[a]);
                        // Test the radial direction on flared sides, vertical on caps.
                        var outward = points[a] + points[b] + points[c];
                        outward.y = 0;
                        if (materials[i] == grain) outward = Vector3.up;
                        if (points[a].y < -.06f && points[b].y < -.06f && points[c].y < -.06f)
                            outward = Vector3.down;
                        if (Vector3.Dot(face, outward) <= 0 ||
                            Vector3.Dot(face, normals[a] + normals[b] + normals[c]) <= 0)
                            throw new InvalidDataException($"Winding or normals {name} {i} {j} {points[a]}");
                    }
                }
                if (materials.Distinct().Count() != materials.Length || !materials.Contains(grain) || !materials.Contains(bark))
                    throw new InvalidDataException("Submeshes " + name);
                importer.isReadable = false;
                importer.SaveAndReimport();
                var root = new GameObject(name);
                root.AddComponent<MeshFilter>().sharedMesh = AssetDatabase.LoadAllAssetsAtPath(path).OfType<Mesh>().Single();
                root.AddComponent<MeshRenderer>().sharedMaterials = materials;
                if (!PrefabUtility.SaveAsPrefabAsset(root, Root + "Resources/RackStumps/" + name + ".prefab"))
                    throw new InvalidDataException(name);
                UnityEngine.Object.DestroyImmediate(root);
            }
        }
        AssetDatabase.SaveAssets();
        Debug.Log("STUMP_IMPORT_PASS");
    }
}
