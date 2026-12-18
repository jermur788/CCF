#if UNITY_EDITOR
using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;

// Stage in an Editor folder for import only, then remove it with its .meta.
// Builds five shared materials and one prefab per form for eight
// single-tier Sitka workshop models (18 December 2026). The FBXs come from the
// workshop GLBs through convert_workshop.py and B13 derive.py; the four maps are the GLBs' own
// embedded images, stored once. Run with -executeMethod ImportSitkaVariations.Run.
public static class ImportSitkaVariations
{
    const string Root = "Assets/ForestPrototype/Art/SitkaVariationsB11/";
    const string Shared = Root + "Resources/SitkaB11/";

    // The locked Pass 7 interior's fitted crown radius (3.42 m) is 1.085 times
    // half its mean bounding width. Use the same ratio so the engine's crown
    // radius means the same spread on every form, including the offset sweep.
    const float RadiusPerHalfWidth = 3.42f / 3.152f;

    static Texture2D Map(string file, bool normal, float cutout = 0)
    {
        string path = Root + "Textures/" + file;
        var importer = (TextureImporter)AssetImporter.GetAtPath(path);
        if (!importer) throw new FileNotFoundException(path);
        importer.textureType = normal ? TextureImporterType.NormalMap : TextureImporterType.Default;
        importer.sRGBTexture = !normal;
        importer.mipmapEnabled = true;
        importer.wrapMode = TextureWrapMode.Repeat;
        importer.mipMapsPreserveCoverage = cutout > 0;
        importer.alphaIsTransparency = cutout > 0;
        importer.alphaTestReferenceValue = cutout;
        importer.maxTextureSize = 1024;
        importer.anisoLevel = 8;
        importer.filterMode = FilterMode.Trilinear;
        importer.textureCompression = TextureImporterCompression.CompressedHQ;
        if (AssetDatabase.WriteImportSettingsIfDirty(path)) AssetDatabase.ImportAsset(path);
        return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
    }

    // glTF colour factors are linear. Material colours are given in sRGB.
    // Values above 1 are deliberate brightening factors for the shader's multiply.
    static Color Linear(float r, float g, float b) => new Color(r, g, b).gamma;

    static Material Surface(string name, Texture baseMap, Texture normal, float relief, Color tint,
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
        material.SetColor("_BaseColor", tint);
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
        // The Spruce shader always defines _NORMALMAP; a material keyword would only be noise.
        material.DisableKeyword("_NORMALMAP");
        material.SetVector("_TreeData", new Vector4(1, 1, 0, 0));
        EditorUtility.SetDirty(material);
        return material;
    }

    static Mesh[] Model(string file)
    {
        string path = Root + "Models/" + file;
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
        return AssetDatabase.LoadAllAssetsAtPath(path).OfType<Mesh>().ToArray();
    }

    static MeshRenderer Part(Transform parent, Mesh mesh, Material[] materials, int[] triangles)
    {
        if (mesh.subMeshCount != materials.Length || !mesh.HasVertexAttribute(VertexAttribute.Tangent)
            || !mesh.HasVertexAttribute(VertexAttribute.Color))
            throw new InvalidOperationException("Missing tangents, colours or unexpected slots on " + mesh.name);
        // Slot order must match the workshop's primitives (same triangle counts).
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
        Texture2D barkColour = Map("sitka_bark_albedo_1k.jpg", normal: false);
        Texture2D barkNormal = Map("sitka_bark_nor_gl_1k.jpg", normal: true);
        Texture2D needles = Map("sitka_foliage_albedo_1k.png", normal: false, cutout: .45f);
        Texture2D needleNormal = Map("sitka_foliage_normal_1k.png", normal: true);
        // Normal strengths, colour factors and the cutoff are the workshop's glTF values.
        // The workshop renders its trees at +0.5 EV under AgX. Under B10's overcast
        // light the same maps drew trunks about 2.9 and crowns about 2.2 times darker than
        // B10's Sitka at the same cameras, so each colour factor is multiplied by a linear
        // calibration: 2.4 for bark and branches, 2.0 for needles and deadwood. The
        // workshop has no roughness map. Wood smoothness is one minus its constant
        // roughness (0.15); needles use B10's tuned 0.14, because 0.45 laid a grey
        // sky sheen over the crowns.
        const float Wood = 2.4f, Needles = 2f, Dead = 2f;
        var bark = Surface("SitkaB11Bark", barkColour, barkNormal, 3.2f, Linear(Wood, Wood, Wood), .15f);
        var branch = Surface("SitkaB11Branch", barkColour, barkNormal, 2f, Linear(.62f * Wood, .6076f * Wood, .5952f * Wood), .15f);
        var deadwood = Surface("SitkaB11Deadwood", barkColour, barkNormal, 2f, Linear(.55f * Dead, .539f * Dead, .528f * Dead), .15f);
        var fracture = Surface("SitkaB11Fracture", null, barkNormal, .53f, Linear(.48f, .326f, .191f), .08f);
        var foliage = Surface("SitkaB11Foliage", needles, needleNormal, .8f, Linear(Needles, Needles, Needles), .14f, .45f);

        // Main stem sections, horizontal cuts of the bark slot in metres (see measure_stems.py).
        Form("CropInterior", "sitka-crop-interior", new[] { 1608, 7582 }, new[] { 1184, 186 },
            (1f,.3692f), (1.6f,.3521f), (2.7f,.3433f), (5f,.3255f), (6.5f,.3116f), (8.4f,.2915f));
        Form("CropReleased", "sitka-crop-released", new[] { 2363, 6802 }, new[] { 1184, 210 },
            (1f,.4038f), (1.6f,.384f), (2.7f,.374f), (5f,.3542f), (6.5f,.3387f), (8.4f,.3162f));
        // B13 lowers both forks. Stop sampling below the first split at 3.87 m.
        Form("Forked", "sitka-forked", new[] { 1897, 6674 }, new[] { 1482, 506 },
            (1f,.3924f), (1.6f,.3707f), (2.7f,.3526f));
        Form("Wolf", "sitka-wolf", new[] { 2756, 5720 }, new[] { 1308, 776 },
            (1f,.4808f), (1.6f,.4514f), (2.7f,.425f), (5f,.3749f), (6.5f,.3419f), (8.4f,.2996f));
        // The workshop's basal-sweep form is not imported: its curved butt sits up to
        // 0.9 m off the root axis, beside the straight trunk collider and mark band.
        Form("BrokenTop", "sitka-broken-top", new[] { 1561, 6454 }, new[] { 1020, 1252, 272 },
            (1f,.3991f), (1.6f,.3768f), (2.7f,.3587f), (5f,.3245f), (6.5f,.3017f), (8.4f,.2723f));
        Form("CropInteriorB", "sitka-crop-interior-b", new[] { 1641, 7538 }, new[] { 1184, 1292 },
            (1f,.3858f), (1.6f,.3663f), (2.7f,.3566f), (5f,.3374f), (6.5f,.3225f), (8.4f,.3008f));
        Form("ForkedB", "sitka-forked-b", new[] { 1699, 6766 }, new[] { 1458, 636 },
            (1f,.4153f), (1.6f,.3931f), (2.7f,.3738f));
        // The bracket shelves use the existing fracture material with vertex colours.
        Form("Habitat", "sitka-habitat", new[] { 1608, 7582 }, new[] { 1184, 186, 1260 },
            (1f,.3692f), (1.6f,.3521f), (2.7f,.3433f), (5f,.3255f), (6.5f,.3116f), (8.4f,.2915f));
        AssetDatabase.SaveAssets();
        Debug.Log("SITKA_B13_IMPORT_PASS");

        void Form(string form, string model, int[] crownSlots, int[] trunkSlots, params (float h, float d)[] profile)
        {
            var meshes = Model(model + ".fbx");
            var trunk = meshes.Single(m => m.name == "Trunk");
            var crown = meshes.Single(m => m.name == "Crown");
            Bounds all = trunk.bounds;
            all.Encapsulate(crown.bounds);
            if (Mathf.Abs(trunk.bounds.min.y + .2f) > .002f || all.max.y < 19 || all.max.y > 23)
                throw new InvalidOperationException("Check workshop units or pivot for " + model);
            var root = new GameObject("Sitka" + form);
            try
            {
                var fit = root.AddComponent<WoodlandSpruce>();
                fit.sourceHeight = all.max.y;
                fit.sourceRadius = (all.size.x + all.size.z) / 4 * RadiusPerHalfWidth;
                fit.stemDiameter = new AnimationCurve(profile.Select(p => new Keyframe(p.h, p.d)).ToArray());
                for (int i = 0; i < profile.Length; i++)
                {
                    AnimationUtility.SetKeyLeftTangentMode(fit.stemDiameter, i, AnimationUtility.TangentMode.Linear);
                    AnimationUtility.SetKeyRightTangentMode(fit.stemDiameter, i, AnimationUtility.TangentMode.Linear);
                }
                Material[] wood = trunkSlots.Length == 3 ? new[] { bark, deadwood, fracture } : new[] { bark, deadwood };
                var stem = Part(root.transform, trunk, wood, trunkSlots);
                var needlesPart = Part(root.transform, crown, new[] { branch, foliage }, crownSlots);
                fit.parts = new Renderer[] { stem, needlesPart };
                PrefabUtility.SaveAsPrefabAsset(root, Shared + root.name + ".prefab", out bool saved);
                if (!saved) throw new InvalidOperationException("Failed to save " + form);
                Debug.Log(FormattableString.Invariant(
                    $"SITKA_B13 {form} height={fit.sourceHeight:F3} radius={fit.sourceRadius:F3} trunkMinY={trunk.bounds.min.y:F3} size={all.size:F3} triangles={trunkSlots.Sum() + crownSlots.Sum()}"));
            }
            finally { UnityEngine.Object.DestroyImmediate(root); }
        }
    }
}
#endif
