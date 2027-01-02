using System.Linq;
using Newtonsoft.Json.Linq;
using NUnit.Framework;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.UIElements;
using Object = UnityEngine.Object;

public sealed class RackSurveyStakeTests
{
    static GameObject Model => Resources.Load<GameObject>("Waymark/fbx/SurveyStake");

    [Test]
    public void ImportedTailsRunLeftAndBothMeshesStayVisibleWithoutCollision()
    {
        Assert.That(Model.GetComponentsInChildren<Collider>(true), Is.Empty);
        Assert.That(Model.GetComponentsInChildren<LODGroup>(true), Is.Empty);
        var parts = Model.GetComponentsInChildren<MeshRenderer>();
        Assert.That(parts.Length, Is.EqualTo(2));
        foreach (var part in parts)
        {
            Assert.That(part.enabled && part.receiveShadows, Is.True);
            Assert.That(part.shadowCastingMode, Is.EqualTo(ShadowCastingMode.On));
        }
        var ribbon = parts.Single(r => r.name == "Ribbon").bounds;
        var post = parts.Single(r => r.name == "Stake").bounds;
        Assert.That(ribbon.min.x, Is.EqualTo(-.5764f).Within(.001f));
        Assert.That(ribbon.max.x, Is.LessThan(.061f));
        Assert.That(post.min.y, Is.EqualTo(-.1f).Within(.0001f));
        Assert.That(post.max.y, Is.EqualTo(1.14f).Within(.001f));
        Debug.Log($"Survey ribbon X {ribbon.min.x:F4} to {ribbon.max.x:F4} m, post Y {post.min.y:F4} to {post.max.y:F4} m");
    }

    [TestCase("Stake", "Timber", .78f, .90f)]
    [TestCase("Ribbon", "Flagging", .73f, .87f)]
    public void LitMaterialsUseTheImportedLinearMask(string mesh, string name, float minimum, float maximum)
    {
        var mat = Model.GetComponentsInChildren<MeshRenderer>().Single(r => r.name == mesh).sharedMaterial;
        Assert.That(mat, Is.EqualTo(Resources.Load<Material>("Waymark/" + name)));
        Assert.That(mat.shader.name, Is.EqualTo("Universal Render Pipeline/Lit"));
        foreach (string key in new[] { "_METALLICSPECGLOSSMAP", "_OCCLUSIONMAP", "_NORMALMAP" })
            Assert.That(mat.IsKeywordEnabled(key), Is.True, key);
        Assert.That(mat.GetFloat("_Cull"), Is.EqualTo((float)CullMode.Back));
        Assert.That(mat.GetFloat("_Surface"), Is.Zero);
        Assert.That(mat.GetFloat("_Smoothness"), Is.EqualTo(1));
        var mask = (Texture2D)mat.GetTexture("_MetallicGlossMap");
        Assert.That(mask, Is.Not.Null);
        Assert.That(mask.name, Is.EqualTo(name + "_Mask"));
        Assert.That(mat.GetTexture("_OcclusionMap"), Is.EqualTo(mask));
        Assert.That(mask.isDataSRGB, Is.False);
        var colour = (Texture2D)mat.GetTexture("_BaseMap");
        Assert.That(colour.isDataSRGB && colour.mipmapCount > 1, Is.True);
        var normal = (TextureImporter)AssetImporter.GetAtPath(AssetDatabase.GetAssetPath(mat.GetTexture("_BumpMap")));
        Assert.That(normal.textureType, Is.EqualTo(TextureImporterType.NormalMap));
        Assert.That(normal.flipGreenChannel, Is.False);

        // A compressed BC3 texture cannot be read back directly. Sample it at full resolution.
        if (SystemInfo.graphicsDeviceType == GraphicsDeviceType.Null) return;
        var previous = RenderTexture.active;
        var copy = RenderTexture.GetTemporary(mask.width, mask.height, 0, RenderTextureFormat.ARGB32, RenderTextureReadWrite.Linear);
        var pixels = new Texture2D(mask.width, mask.height, TextureFormat.RGBA32, false, true);
        int low = 255, high = 0, metallic = 0;
        try
        {
            Graphics.Blit(mask, copy);
            RenderTexture.active = copy;
            pixels.ReadPixels(new Rect(0, 0, mask.width, mask.height), 0, 0);
            foreach (var pixel in pixels.GetRawTextureData<Color32>())
            {
                low = Mathf.Min(low, pixel.a);
                high = Mathf.Max(high, pixel.a);
                metallic = Mathf.Max(metallic, pixel.r);
            }
        }
        finally
        {
            RenderTexture.active = previous;
            RenderTexture.ReleaseTemporary(copy);
            Object.DestroyImmediate(pixels);
        }
        Debug.Log($"{name} imported smoothness {low}..{high}/255, metallic max {metallic}/255");
        Assert.That(metallic, Is.Zero);
        Assert.That(1 - high / 255f, Is.EqualTo(minimum).Within(.01f));
        Assert.That(1 - low / 255f, Is.EqualTo(maximum).Within(.01f));
    }

    [TestCase(0f)]
    [TestCase(2.5f)]
    public void PlantedAndPlannedTreesKeepThePostAndTailsClearOnASlope(float grade)
    {
        var ground = new GameObject("Waymark test ground");
        ground.transform.localScale = new Vector3(4, 1, 4);
        var hills = RackTerrain.Read(JObject.FromObject(new {
            contract = "ccf-elevation-grid", version = 1, isFlat = false, originXM = -2, originZM = -2,
            cellSizeM = 4, cols = 2, rows = 2, heightsM = new[] { 0, grade * 4, 0, grade * 4 }
        }));
        var floor = new RackRelief(ground.transform, new(),
            Resources.Load<GameObject>("Woodland/ForestFloor").GetComponent<WoodlandFloor>().relief, hills: hills);
        var tree = new[] { Vector2.zero };
        var marker = new RackSurveyStake(Vector2.zero, Vector3.back, floor, new(), new Vector2[0], new Vector2[0]);
        var living = new RackSurveyStake(Vector2.zero, Vector3.back, floor, new(), new Vector2[0], tree);
        try
        {
            marker.Place(null);
            var centre = marker.Model.position;
            Assert.That(centre.x, Is.Zero);
            Assert.That(centre.z, Is.Zero);
            Assert.That(marker.Model.localScale, Is.EqualTo(Vector3.one));
            Assert.That(marker.Model.up, Is.EqualTo(Vector3.up));
            foreach (var part in marker.Model.GetComponentsInChildren<MeshFilter>())
            {
                if (part.name != "Stake") continue;
                var foot = part.sharedMesh.vertices.Where(v => v.y <= -.099f).ToArray();
                Assert.That(foot, Is.Not.Empty);
                foreach (var vertex in foot)
                {
                    var p = part.transform.TransformPoint(vertex);
                    Assert.That(p.y, Is.LessThan(floor.Height(p.x, p.z)));
                }
            }
            marker.Place(tree);
            living.Place(null);
            Assert.That(marker.Model.position.x, Is.GreaterThan(.3f));
            Assert.That(marker.Model.position, Is.EqualTo(living.Model.position));
            Assert.That(marker.Model.Find("Ribbon").GetComponent<Renderer>().bounds.min.x, Is.GreaterThan(.2f));
            marker.Place(null);
            Assert.That(marker.Model.position, Is.EqualTo(centre));
        }
        finally
        {
            Object.DestroyImmediate(marker.Model.gameObject);
            Object.DestroyImmediate(living.Model.gameObject);
            Object.DestroyImmediate(ground);
        }
    }

    [Test]
    public void CompassKeepsItsBearingTrackWithoutAGroundOverlay()
    {
        var root = new VisualElement();
        new RackWalkHud(root);
        Assert.That(root.Q(className: "pin-track"), Is.Not.Null);
        Assert.That(root.Q(className: "ground-pin"), Is.Null);
    }
}
