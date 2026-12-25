using System;
using System.Collections.Generic;
using UnityEngine;
using Object = UnityEngine.Object;

// Display only. Established Scots pine, downy birch and common alder. Picked once from the walk
// snapshot; staged marks only change the paint, so a tree never changes shape during a walk.
internal static class RackMixedForms
{
    const string Folder = "MixedWoodland/";
    // The share of unmarked stems, out of 100, that take the second form of their species. The snapshot
    // carries no stem-form traits for these species, so this is display variety, not engine data.
    const int SecondShare = 28;
    // Crown radius as a share of height above which the open-grown model suits a tree better than the
    // forest-grown one: about midway between the proportions of the two models.
    internal const float OpenPine = .22f, OpenBroadleaf = .2f;

    static readonly Dictionary<string, WoodlandSpruce> prefabs = new();

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ClearCache() => prefabs.Clear();

    public static bool Shows(string species) => species is "scots-pine" or "downy-birch" or "common-alder";

    // There is no pole-stage model of these species. From 4 m up they use the mature one at their size.
    internal static string Pick(string species, string id, float heightM, float crownM, bool habitatTree, bool cropTree)
    {
        bool open = crownM / heightM > (species == "scots-pine" ? OpenPine : OpenBroadleaf);
        // A separate hash from the yaw and tone, so the form does not follow them.
        bool second = !cropTree && WoodlandSpruce.Variation(id + "/form") % 100 < SecondShare;
        switch (species)
        {
            case "scots-pine": return habitatTree ? "PineHabitat" : open ? "PineOpen" : second ? "PineEdge" : "PineInterior";
            // Birch and alder have no Habitat model. The fuller one marks the tree out a little.
            case "downy-birch": return open || second || habitatTree ? "BirchOpen" : "BirchInterior";
            case "common-alder": return open || second || habitatTree ? "AlderOpen" : "AlderInterior";
            default: throw new FormatException();
        }
    }

    internal static WoodlandSpruce Prefab(string form)
    {
        if (!prefabs.TryGetValue(form, out WoodlandSpruce prefab))
        {
            prefab = Resources.Load<GameObject>(Folder + form).GetComponent<WoodlandSpruce>();
            prefabs.Add(form, prefab);
        }
        return prefab;
    }

    // These models reach 16 mm into the ground at their own size, unlike the deep-rooted Sitka and P5 ones.
    internal static float Burial(WoodlandSpruce tree, float heightM) => RackRelief.BurialM * heightM / tree.sourceHeight;

    public static WoodlandSpruce Create(string id, string form, Transform parent)
    {
        var instance = Object.Instantiate(Prefab(form), parent, false);
        // The same per-tree yaw as every other form.
        float turn = ((WoodlandSpruce.Variation(id) >> 8) & 255) / 255f;
        instance.transform.localRotation = Quaternion.Euler(0, turn * 360f, 0);
        return instance;
    }
}
