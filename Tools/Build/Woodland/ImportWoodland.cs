#if UNITY_EDITOR
using System;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

// Stage in an Editor folder for import only. Only Daylight also saves ForestTest.
public static class ImportWoodland
{
    const string Root = "Assets/ForestPrototype/Art/WoodlandUpgrade/";
    const string Shared = Root + "Resources/Woodland/";

    static Texture2D Map(string relative, bool normal = false, bool data = false, float cutout = 0)
    {
        string path = Root + relative;
        var importer = (TextureImporter)AssetImporter.GetAtPath(path);
        if (!importer) throw new FileNotFoundException(path);
        importer.textureType = normal ? TextureImporterType.NormalMap : TextureImporterType.Default;
        importer.sRGBTexture = !normal && !data;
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

    static Mesh[] Model(string relative)
    {
        var path = Root + relative;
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
        var meshes = AssetDatabase.LoadAllAssetsAtPath(path).OfType<Mesh>().ToArray();
        foreach (Mesh mesh in meshes)
            Debug.Log($"WORKSHOP {relative} {mesh.name} {mesh.subMeshCount} submeshes " +
                $"min={mesh.bounds.min:F3} max={mesh.bounds.max:F3} color={mesh.HasVertexAttribute(VertexAttribute.Color)}");
        return meshes;
    }

    static Material Surface(string relative, string shaderName, Texture baseMap, Texture normal, float relief,
        Color tint, float smoothness, float cutout = 0)
    {
        Shader shader = Shader.Find(shaderName);
        if (!shader || ShaderUtil.ShaderHasError(shader)) throw new InvalidOperationException(shaderName);
        string path = Root + relative + ".mat";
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
        material.SetFloat("_Cull", cutout > 0 ? 0 : 2);
        material.SetFloat("_AlphaClip", cutout > 0 ? 1 : 0);
        material.SetFloat("_Cutoff", cutout);
        material.doubleSidedGI = cutout > 0;
        material.SetOverrideTag("RenderType", cutout > 0 ? "TransparentCutout" : "Opaque");
        material.renderQueue = (int)(cutout > 0 ? RenderQueue.AlphaTest : RenderQueue.Geometry);
        if (cutout > 0) material.EnableKeyword("_ALPHATEST_ON");
        else material.DisableKeyword("_ALPHATEST_ON");
        EditorUtility.SetDirty(material);
        return material;
    }

    static MeshRenderer Part(Transform parent, Mesh mesh, params Material[] materials)
    {
        if (mesh.subMeshCount != materials.Length || !mesh.HasVertexAttribute(VertexAttribute.Tangent))
            throw new InvalidOperationException("Missing tangents or unexpected slots on " + mesh.name);
        var child = new GameObject(mesh.name);
        child.transform.SetParent(parent, false);
        child.AddComponent<MeshFilter>().sharedMesh = mesh;
        var renderer = child.AddComponent<MeshRenderer>();
        renderer.sharedMaterials = materials;
        return renderer;
    }

    public static void Trees()
    {
        const string shader = "CCF/Woodland/Spruce";
        var bark = Surface("Sitka/Bark", shader, Map("Sitka/Bark006_2K-JPG_Color.jpg"),
            Map("Sitka/Bark006_2K-JPG_NormalGL.jpg", normal: true), .88f, new Color(1f,.96f,.9f), .38f);
        bark.SetTexture("_Roughness", Map("Sitka/Bark006_2K-JPG_Roughness.jpg", data: true));
        bark.SetTextureScale("_BaseMap", new Vector2(1, 1.65f));
        var sprays = Surface("Sitka/Needles", shader, Map("Sitka/Sprays.png", cutout: .45f),
            Map("Sitka/SpraysNormal.png", normal: true), .68f, new Color(.99f,.94f,1f), .14f, .45f);

        // Horizontal sections of the original 24-sided stem tubes in metres.
        Form("Interior", 22, 3.42f, new Keyframe(.99f,.397f), new Keyframe(1.55f,.372f),
            new Keyframe(2.68f,.350f), new Keyframe(4.94f,.315f), new Keyframe(8.4f,.263f));
        Form("Edge", 22, 4.29f, new Keyframe(1.08f,.485f), new Keyframe(1.81f,.459f),
            new Keyframe(2.77f,.440f), new Keyframe(5.16f,.395f), new Keyframe(8.35f,.335f));
        Form("Open", 20, 5.06f, new Keyframe(.97f,.5f), new Keyframe(1.30f,.490f),
            new Keyframe(2.85f,.453f), new Keyframe(4.40f,.420f), new Keyframe(7.5f,.352f));
        AssetDatabase.SaveAssets();
        Debug.Log("WOODLAND_ASSETS_TREES_PASS");

        void Form(string form, float height, float radius, params Keyframe[] profile)
        {
            string model = "Sitka/sitka-spruce-" + form.ToLowerInvariant() + "-pass7";
            var meshes = Model(model + ".fbx");
            var trunk = meshes.Single(m => m.name == "Trunk");
            var crown = meshes.Single(m => m.name == "Crown");
            if (Mathf.Abs(trunk.bounds.min.y + .05f) > .001f || Mathf.Abs(crown.bounds.max.y - height) > .001f
                || meshes.Any(m => !m.HasVertexAttribute(VertexAttribute.Color)))
                throw new InvalidOperationException("Check workshop units, pivots or colours for " + form);
            var root = new GameObject("Sitka" + form);
            try
            {
                var fit = root.AddComponent<WoodlandSpruce>();
                fit.sourceHeight = height;
                fit.sourceRadius = radius;
                fit.stemDiameter = new AnimationCurve(profile);
                for (int i = 0; i < profile.Length; i++)
                {
                    AnimationUtility.SetKeyLeftTangentMode(fit.stemDiameter, i, AnimationUtility.TangentMode.Linear);
                    AnimationUtility.SetKeyRightTangentMode(fit.stemDiameter, i, AnimationUtility.TangentMode.Linear);
                }
                var parts = new List<Renderer>();
                var group = root.AddComponent<LODGroup>();
                LOD Level(Transform pivot, Mesh[] source, float threshold)
                {
                    var wood = Part(pivot, source.Single(m => m.name == "Trunk"), bark);
                    var needles = Part(pivot, source.Single(m => m.name == "Crown"), bark, sprays);
                    parts.Add(wood);
                    parts.Add(needles);
                    return new LOD(threshold, new Renderer[] { wood, needles });
                }
                LOD Reduced(string level, float threshold)
                {
                    var pivot = new GameObject(level).transform;
                    pivot.SetParent(root.transform, false);
                    LOD reduced = Level(pivot, Model(model + "-" + level + ".fbx"), threshold);
                    // Keep the near and middle tiers in the shadow map. At the
                    // last tier only the sunlit silhouette and received shade remain.
                    if (level == "far")
                        foreach (var renderer in reduced.renderers)
                            renderer.shadowCastingMode = ShadowCastingMode.Off;
                    return reduced;
                }
                group.SetLODs(new[] { Level(root.transform, meshes, .80f), Reduced("mid", .32f), Reduced("far", .01f) });
                // Keep near detail at walking height. The PC quality tier already doubles LOD bias.
                group.localReferencePoint = Vector3.up * (height * .30f);
                group.size = height * .48f;
                fit.parts = parts.ToArray();
                PrefabUtility.SaveAsPrefabAsset(root, Shared + root.name + ".prefab", out bool saved);
                if (!saved) throw new InvalidOperationException("Failed to save " + form);
            }
            finally { UnityEngine.Object.DestroyImmediate(root); }
        }
    }

    const string Litter = "Floor/sitka_needle_litter_2048_";
    const string Atlas = "Floor/sitka_floor_scatter_atlas_1024_";
    const string Relief = "Floor/sitka_floor_microrelief_height.png";
    const string Debris = "Floor/sitka_floor_scatter_pack.fbx";

    public static void FloorMaps()
    {
        const string shader = "CCF/Woodland/Forest Floor";
        var litter = Surface("Floor/NeedleLitter", shader, Map(Litter + "albedo.png"),
            Map(Litter + "normal.png", normal: true), .94f, new Color(.86f,.86f,.87f), .7f);
        litter.SetTexture("_Roughness", Map(Litter + "roughness.png", data: true));
        var relief = Map(Relief, data: true);
        var importer = (TextureImporter)AssetImporter.GetAtPath(Root + Relief);
        importer.isReadable = true;
        importer.textureCompression = TextureImporterCompression.Uncompressed;
        if (AssetDatabase.WriteImportSettingsIfDirty(Root + Relief)) AssetDatabase.ImportAsset(Root + Relief);
        litter.SetTexture("_Relief", relief);
        var soil = AssetDatabase.LoadAssetAtPath<Texture2D>(
            "Assets/ForestPrototype/Art/ForestryGround/Textures/Forest_RootPlate_Soil_BaseColor.png");
        if (!soil || !relief || !relief.isReadable) throw new InvalidOperationException("Missing soil or readable height");
        litter.SetTexture("_Soil", soil);

        var scatter = Surface("Floor/Scatter", shader, Map(Atlas + "albedo.png", cutout: .5f),
            Map(Atlas + "normal.png", normal: true), .75f, Color.white, .65f, .5f);
        scatter.SetTexture("_Roughness", Map(Atlas + "roughness.png", data: true));
        var moss = Map("Floor/Moss002_2K-JPG_Color.jpg");
        var detail = Map("Floor/Moss002_2K-JPG_NormalGL.jpg", normal: true);
        foreach (var material in new[] { litter, scatter })
        {
            material.SetTexture("_Moss", moss);
            material.SetTexture("_MossNormal", detail);
        }
        if (Model(Debris).Length != 11) throw new InvalidOperationException("Missing a scatter mesh");
        AssetDatabase.SaveAssets();
        Debug.Log("WOODLAND_ASSETS_FLOOR_MAPS_PASS");
    }

    public static void Floor()
    {
        var root = new GameObject("ForestFloor", typeof(MeshFilter), typeof(MeshRenderer));
        try
        {
            var renderer = root.GetComponent<MeshRenderer>();
            renderer.shadowCastingMode = ShadowCastingMode.Off;
            renderer.sharedMaterial = AssetDatabase.LoadAssetAtPath<Material>(Root + "Floor/NeedleLitter.mat");
            var floor = root.AddComponent<WoodlandFloor>();
            floor.relief = AssetDatabase.LoadAssetAtPath<Texture2D>(Root + Relief);
            floor.scatterMaterial = AssetDatabase.LoadAssetAtPath<Material>(Root + "Floor/Scatter.mat");
            var meshes = Model(Debris);
            string[] names = { "cone_a", "cone_b", "cone_c", "twig_a", "twig_b", "twig_c",
                "litter_clump_a", "branch_dead_a", "moss_a", "moss_b", "hummock_moss" };
            floor.scatterMeshes = names.Select(name => meshes.Single(m => m.name == "sitka_" + name)).ToArray();
            if (!renderer.sharedMaterial || !floor.relief || !floor.scatterMaterial)
                throw new InvalidOperationException("Run FloorMaps before Floor");
            PrefabUtility.SaveAsPrefabAsset(root, Shared + "ForestFloor.prefab", out bool saved);
            if (!saved) throw new InvalidOperationException("Floor prefab");
            Debug.Log("WOODLAND_ASSETS_FLOOR_PASS");
        }
        finally { UnityEngine.Object.DestroyImmediate(root); }
    }

    public static void Borders()
    {
        const string shader = "CCF/Woodland/Spruce";
        const string source = "Boundary/stonehedge_";
        var bank = Surface("Boundary/Bank", shader, Map(source + "bank_basecolor_1k.jpg"),
            Map(source + "bank_normal_1k.jpg", normal: true), .94f, Color.white, .9f);
        bank.SetTexture("_Roughness", Map(source + "bank_mr_1k.jpg", data: true));
        var hedge = Surface("Boundary/Hedge", shader, Map(source + "shrub_basecolor_alpha_1k.png", cutout: .45f),
            Map(source + "shrub_normal_1k.jpg", normal: true), .84f, Color.white, .8f, .45f);
        hedge.SetTexture("_Roughness", Map(source + "shrub_mr_1k.jpg", data: true));
        bank.EnableKeyword("_BANK_ATLAS");
        hedge.EnableKeyword("_BANK_ATLAS");
        var bark = Surface("Boundary/ThornBark", shader, Map("Boundary/hawthorn_bark.png"),
            null, 0, Color.white, .07f);
        var blossom = Surface("Boundary/Blossom", shader, Map("Boundary/hawthorn_spring.png", cutout: .45f),
            null, 0, Color.white, .07f, .45f);
        foreach (var material in new[] { bank, hedge, bark, blossom })
            material.SetVector("_TreeData", new Vector4(1, 1, 0, 0));

        Pair("BankA", "stone_hedge_full_a", "Bank", bank, "Shrub", hedge);
        Pair("BankB", "stone_hedge_full_b", "Bank", bank, "Shrub", hedge);
        Pair("BankGap", "stone_hedge_gappy", "Bank", bank, "Shrub", hedge);
        Pair("BankEnd", "stone_hedge_endcap", "Bank", bank, "Shrub", hedge);
        Pair("HawthornA", "hawthorn_hedgerow_a_spring", "Trunk", bark, "Crown", blossom);
        Pair("HawthornC", "hawthorn_hedgerow_gnarled_c_spring", "Trunk", bark, "Crown", blossom);
        AssetDatabase.SaveAssets();
        Debug.Log("WOODLAND_ASSETS_BORDERS_PASS");

        void Pair(string prefab, string model, string solid, Material first, string leaves, Material second)
        {
            var meshes = Model("Boundary/" + model + ".fbx");
            if (meshes.Length != 2 || meshes.Any(m => !m.HasVertexAttribute(VertexAttribute.Color)))
                throw new InvalidOperationException("Check colour channels in " + model);
            var root = new GameObject(prefab);
            try
            {
                Part(root.transform, meshes.Single(m => m.name == solid), first);
                Part(root.transform, meshes.Single(m => m.name == leaves), second);
                PrefabUtility.SaveAsPrefabAsset(root, Shared + prefab + ".prefab", out bool saved);
                if (!saved) throw new InvalidOperationException("Failed to save " + prefab);
            }
            finally { UnityEngine.Object.DestroyImmediate(root); }
        }
    }

    public static void Sky()
    {
        const string image = "Sky/kloofendal_48d_partly_cloudy_puresky_2k.hdr";
        var importer = (TextureImporter)AssetImporter.GetAtPath(Root + image);
        // Mip gradients wrap across the panorama seam and smear the sun into
        // a white line. Sample this distant 2K sky at its native resolution.
        importer.textureShape = TextureImporterShape.Texture2D;
        importer.sRGBTexture = false;
        importer.mipmapEnabled = false;
        importer.anisoLevel = 1;
        importer.filterMode = FilterMode.Bilinear;
        importer.wrapModeU = TextureWrapMode.Repeat;
        importer.wrapModeV = TextureWrapMode.Clamp;
        importer.maxTextureSize = 2048;
        importer.textureCompression = TextureImporterCompression.CompressedHQ;
        if (AssetDatabase.WriteImportSettingsIfDirty(Root + image)) AssetDatabase.ImportAsset(Root + image);
        var panorama = AssetDatabase.LoadAssetAtPath<Texture2D>(Root + image);
        Shader shader = Shader.Find("Skybox/Panoramic");
        if (!panorama || panorama.width != 2048 || !shader) throw new InvalidOperationException("Panoramic sky");
        const string path = Root + "Sky/Clouds.mat";
        var material = AssetDatabase.LoadAssetAtPath<Material>(path);
        if (!material)
        {
            material = new Material(shader);
            AssetDatabase.CreateAsset(material, path);
        }
        material.SetTexture("_MainTex", panorama);
        material.SetFloat("_Mapping", 1);
        material.SetFloat("_ImageType", 0);
        // The brightest sample is at yaw 124.1°, elevation 48°. Align it with the key light.
        material.SetFloat("_Rotation", 58.1f);
        material.SetFloat("_Exposure", 1.04f);
        EditorUtility.SetDirty(material);
        AssetDatabase.SaveAssets();
        Debug.Log("WOODLAND_ASSETS_SKY_PASS " + panorama.format);
    }

    // Keep the actual scene and build-time fog selection in agreement.
    // Re-run this step only when intentionally updating ForestTest daylight.
    public static void Daylight()
    {
        Sky();
        const string file = "Assets/Scenes/ForestTest.unity";
        var scene = UnityEditor.SceneManagement.EditorSceneManager.OpenScene(file);
        var sun = GameObject.Find("Sun").GetComponent<Light>();
        var sky = AssetDatabase.LoadAssetAtPath<Material>(Root + "Sky/Clouds.mat");
        if (!Camera.main || !sun || !sky) throw new InvalidOperationException("ForestTest lighting inputs");
        Camera.main.clearFlags = CameraClearFlags.Skybox;
        var view = Camera.main.GetUniversalAdditionalCameraData();
        view.renderPostProcessing = true;
        view.antialiasing = AntialiasingMode.FastApproximateAntialiasing;
        RenderSettings.skybox = sky;
        RenderSettings.sun = sun;
        sun.transform.rotation = Quaternion.Euler(48, -114, 0);
        sun.intensity = 2.1f;
        sun.shadowStrength = .90f;
        RenderSettings.ambientSkyColor = new Color(.76f, .86f, .98f);
        RenderSettings.ambientEquatorColor = new Color(.58f, .61f, .59f);
        RenderSettings.ambientGroundColor = new Color(.40f, .40f, .33f);
        RenderSettings.fog = true;
        RenderSettings.fogMode = FogMode.ExponentialSquared;
        RenderSettings.fogColor = new Color(.67f, .75f, .81f);
        RenderSettings.fogDensity = .0115f;
        UnityEditor.SceneManagement.EditorSceneManager.MarkSceneDirty(scene);
        if (!UnityEditor.SceneManagement.EditorSceneManager.SaveScene(scene, file))
            throw new InvalidOperationException("Could not save ForestTest daylight");
        Debug.Log("WOODLAND_ASSETS_LIGHT_PASS");
    }

    public static void LaterFoliage()
    {
        const string shader = "CCF/Woodland/Spruce";
        const string shared = "Resources/Woodland/";
        const string original = "Assets/ForestPrototype/Art/SitkaPlantation02/Textures/Sitka_NeedleSprigs_BaseColorAlpha.png";
        var importer = (TextureImporter)AssetImporter.GetAtPath(original);
        if (!importer || !importer.mipmapEnabled || !importer.mipMapsPreserveCoverage
            || !Mathf.Approximately(importer.alphaTestReferenceValue, .38f))
            throw new InvalidOperationException("Check the locked Sitka atlas and coverage");
        var later = Surface(shared + "LaterSprays", shader, AssetDatabase.LoadAssetAtPath<Texture2D>(original),
            null, 0, SitkaFoliage.Tint, .08f, .38f);
        var early = Surface(shared + "EarlySprays", shader, Map("Sitka/EarlySprays.png", cutout: .35f),
            null, 0, new Color(.82f, .93f, .78f), .08f, .35f);
        later.SetVector("_TreeData", new Vector4(1, 1, 0, 0));
        early.SetVector("_TreeData", new Vector4(1, 1, 0, 0));
        AssetDatabase.SaveAssets();
        Debug.Log("WOODLAND_ASSETS_LATER_FOLIAGE_PASS");
    }

    // Keep the existing pruning meshes and their UVs. The bark sets below
    // are separate shared materials, with no change to the locked originals.
    public static void LaterTrees()
    {
        const string shader = "CCF/Woodland/Spruce";
        const string shared = "Resources/Woodland/";
        foreach (string species in new[] { "Beech", "Oak" })
        {
            string maps = "Broadleaves/" + species + "Bark";
            Material bark = Surface(shared + species + "Bark", shader,
                Map(maps + "Colour.png"), Map(maps + "Normal.png", normal: true),
                .85f, Color.white, .13f);
            if (species == "Beech")
            {
                bark.EnableKeyword("_PROJECT_BARK");
                bark.SetTextureScale("_BaseMap", new Vector2(1.3f, 1.3f));
                bark.SetColor("_BaseColor", new Color(.84f, .84f, .84f));
                bark.SetFloat("_BumpScale", 1.36f);
            }
            else bark.SetTextureScale("_BaseMap", new Vector2(1f, 1.65f));
            bark.SetVector("_TreeData", new Vector4(1, 1, 0, 0));
        }
        var original = AssetDatabase.LoadAssetAtPath<Material>(Root + "Sitka/Bark.mat");
        var spruce = Surface(shared + "LaterBark", shader, original.GetTexture("_BaseMap"),
            original.GetTexture("_BumpMap"), .88f, original.GetColor("_BaseColor"), .38f);
        spruce.SetTexture("_Roughness", original.GetTexture("_Roughness"));
        spruce.SetVector("_TreeData", new Vector4(1, 1, 0, 0));
        AssetDatabase.SaveAssets();
        Debug.Log("WOODLAND_ASSETS_LATER_TREES_PASS");
    }
}
#endif
