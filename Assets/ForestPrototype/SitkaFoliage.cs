using System.Collections.Generic;
using UnityEngine;

// Keep the delivered originals locked. Older tree displays share one surface
// per source, with the same instanced lighting and back-face treatment as Pass 7.
// In Edit Mode the original Sitka preview tint still works without the new art.
public static class SitkaFoliage
{
    public const string NeedleMaterialName = "SS_Benchmark_Needles";

    // Multiplies the material's base colour (white): needles about sRGB (52, 80, 48), a dark conifer green.
    public static readonly Color Tint = new Color(0.62f, 0.72f, 0.56f, 1f);

    private static readonly Dictionary<Material, Material> PreviewMaterials = new Dictionary<Material, Material>();

    private static readonly Dictionary<Material, Material> DisplayMaterials = new Dictionary<Material, Material>();
    private static Material fallenBark;

    // The material a needle renderer should use: a shared darkened copy for the delivered needle material, otherwise the same one.
    public static Material Darken(Material source)
    {
        if (source == null || source.name != NeedleMaterialName)
            return source;
        if (PreviewMaterials.TryGetValue(source, out Material copy) && copy != null)
            return copy;
        copy = new Material(source) { name = source.name + " (darker foliage)" };
        Multiply(copy, "_BaseColor");
        Multiply(copy, "_Color");
        PreviewMaterials[source] = copy;
        return copy;
    }

    // Existing sapling, mature and pruning models have dedicated geometry
    // and two different spray UV layouts. Each layout has a coverage-matched map.
    internal static Material ForDisplay(Material source)
    {
        if (!Application.isPlaying || !source) return Darken(source);
        if (DisplayMaterials.TryGetValue(source, out var cached) && cached) return cached;
        string name = source.name switch
        {
            "SS_Benchmark_Bark" or "Sitka_Bark" or "Sitka_Pole_Bark" => "LaterBark",
            "Beech_Bark" => "BeechBark",
            "Oak_Bark" => "OakBark",
            NeedleMaterialName => "LaterSprays",
            "Sitka_Needles" => "EarlySprays",
            _ => null
        };
        Material surface;
        if (name != null) surface = Resources.Load<Material>("Woodland/" + name);
        else if (source.name.StartsWith("Oak_Leaf_", System.StringComparison.Ordinal)
            || source.name.StartsWith("Beech_Leaf", System.StringComparison.Ordinal)
            || source.name == "Beech_Leaves" || source.name == "Fern_Leaf")
        {
            // Geometry already supplies individual leaf outlines. Keep the
            // existing maps and colour variants, and light both faces.
            var leaf = Resources.Load<Material>("Woodland/LaterSprays");
            if (!leaf) return source;
            surface = new Material(leaf) { name = source.name + " (woodland)", enableInstancing = true };
            if (source.name == "Fern_Leaf")
            {
                // Warm the deep green leaf bake shared by ferns and brambles.
                surface.SetTexture("_BaseMap", source.GetTexture("_BaseMap"));
                surface.SetColor("_BaseColor", new Color(1.63f, 1f, 1.53f));
                surface.SetVector("_TreeData", new Vector4(1f, 1.72f, 0, .12f));
            }
            else
            {
                surface.SetTexture("_BaseMap", Texture2D.whiteTexture);
                surface.SetColor("_BaseColor", source.GetColor("_BaseColor"));
            }
        }
        else return source;
        if (!surface) return Darken(source);
        DisplayMaterials[source] = surface;
        return surface;
    }

    // The full length of a fallen stem occupies one UV tile. Repeat the
    // grain along it and retain the log's existing decay tint and cut faces.
    private static Material FallenBark(Material bark)
    {
        if (fallenBark) return fallenBark;
        fallenBark = new Material(bark) { name = "Fallen Sitka bark", enableInstancing = true };
        fallenBark.SetTextureScale("_BaseMap", new Vector2(1f, 10f));
        fallenBark.SetVector("_TreeData", new Vector4(1f, .52f, 0f, .05f));
        return fallenBark;
    }

    // Only the visual's own renderers receive the replacement materials.
    public static void Apply(GameObject visual, bool fallen = false)
    {
        if (visual == null)
            return;
        var tree = visual.GetComponentInParent<ForestTree>(true);
        foreach (Renderer renderer in visual.GetComponentsInChildren<Renderer>(true))
        {
            Material[] shared = renderer.sharedMaterials;
            bool changed = false;
            for (int i = 0; i < shared.Length; i++)
            {
                Material display = ForDisplay(shared[i]);
                if (fallen && display != shared[i] && shared[i].name == "Sitka_Bark")
                    display = FallenBark(display);
                if (display != shared[i]) { shared[i] = display; changed = true; }
            }
            if (!changed) continue;
            renderer.sharedMaterials = shared;
            if (!tree) continue;
            for (int i = 0; i < shared.Length; i++)
                if (shared[i] && shared[i].HasProperty("_TreeData"))
                    WoodlandSpruce.StyleExisting(renderer, tree.TreeId, i, tree.IsStump ? .48f : 1f);
        }
    }

    private static void Multiply(Material material, string property)
    {
        if (material.HasProperty(property))
            material.SetColor(property, material.GetColor(property) * Tint);
    }
}
