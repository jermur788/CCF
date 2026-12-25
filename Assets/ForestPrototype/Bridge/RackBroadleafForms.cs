using System;
using System.Collections.Generic;
using UnityEngine;
using Object = UnityEngine.Object;

// Display only. Established sessile oak and European beech take one of five workshop forms each, or
// their Habitat model. Choose once from the walk snapshot. Staged marks only change the paint.
internal static class RackBroadleafForms
{
    // Shares out of 100 among unmarked stems. The snapshot carries no stem-form
    // or defect traits, so forked, swept and wolf forms are deterministic
    // display variety, not engine data. Cavities and dead tops
    // stay with Habitat trees so they always match a management role.
    static readonly (string form, int share)[] Unmarked = {
        ("CropA", 30), ("CropB", 25), ("Forked", 17), ("Swept", 16), ("Wolf", 12) };

    // The form follows the management role (Crop and Habitat forms) or else
    // the tree ID's bucket above, at every height, so a tree keeps one form as
    // it grows. Paint never chooses the form: where no mark fits a small stem,
    // RackPaintMarks skips the stroke and the staged mark still applies.
    //
    // Owner-approved minimum-height rule for the wolf form (not a paint fit):
    // a wolf oak's trunk ends just under its low crown and a wolf beech's leaves hang to under a quarter of its
    // height, so an oak below about 8.5 m and a beech below about 5 m in the
    // wolf bucket show CropA instead, as the approved build did. Both
    // thresholds come from the models' CPU-side bounds, never a GPU readback.

    // Every Habitat oak and beech takes the reworked model of its species, so that whoever marks or meets
    // one sees it, whatever its height or origin. The older broken, cavity and rot-fungi forms are no longer picked.
    internal const string Habitat = "Habitat";

    static readonly Dictionary<string, WoodlandSpruce> prefabs = new();

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ClearCache() => prefabs.Clear();

    // Planted trees keep their existing display, as do their shelters, until one is kept as a Habitat tree.
    public static bool Shows(string species, string id, bool habitatTree) =>
        (species == "sessile-oak" || species == "beech") && (habitatTree || !id.StartsWith("PL-", StringComparison.Ordinal));

    internal static bool IsHabitat(string form) => form is "OakHabitat" or "BeechHabitat";

    internal static string Folder(string form) => IsHabitat(form) ? "MixedWoodland/" : "OakBeechP5/";

    // Only the Habitat models have a shallow foot of their own (RackRelief.Lift). The others have deep roots.
    internal static float Burial(WoodlandSpruce tree, string form, float heightM) =>
        IsHabitat(form) ? RackMixedForms.Burial(tree, heightM) : 0;

    static WoodlandSpruce Prefab(string form)
    {
        if (!prefabs.TryGetValue(form, out WoodlandSpruce prefab))
        {
            prefab = Resources.Load<GameObject>(Folder(form) + form).GetComponent<WoodlandSpruce>();
            prefabs.Add(form, prefab);
        }
        return prefab;
    }

    // Whether a wolf model at this height keeps a band centre at least 0.9 m
    // up on its trunk and under its leaves. Model heights scale with the stem
    // (WoodlandSpruce.Fit), so the trunk top and lowest leaf scale by
    // height / sourceHeight. Only CPU-side mesh and submesh bounds are used, so
    // every machine picks the same form whether or not readback works.
    static bool WolfFits(string prefix, float height)
    {
        var prefab = Prefab(prefix + "Wolf");
        float top = prefab.transform.Find("Trunk").GetComponent<MeshFilter>().sharedMesh.bounds.max.y;
        float scale = height / prefab.sourceHeight;
        float leaves = RackPaintMarks.LowestLeaf(prefab.transform, prefab.transform);
        return Mathf.Min(RackPaintMarks.HighestMark(top * scale), RackPaintMarks.BelowLeaves(leaves * scale))
            >= RackPaintMarks.ReadableMark;
    }

    internal static string Pick(string prefix, string id, float height, bool habitatTree, bool cropTree)
    {
        // A separate hash from the yaw and tone, so the form does not follow them.
        uint hash = WoodlandSpruce.Variation(id + "/form");
        bool other = ((hash >> 16) & 1) == 1;
        if (habitatTree) return Habitat;
        if (cropTree) return other ? "CropB" : "CropA";
        int bucket = (int)(hash % 100u), index = 0;
        while (bucket >= Unmarked[index].share) bucket -= Unmarked[index++].share;
        string form = Unmarked[index].form;
        if (form == "Wolf" && !WolfFits(prefix, height)) return "CropA";
        return form;
    }

    public static WoodlandSpruce Create(string id, string species, float height, Transform parent, bool habitatTree,
        bool cropTree, out string form)
    {
        string prefix = species == "sessile-oak" ? "Oak" : "Beech";
        form = prefix + Pick(prefix, id, height, habitatTree, cropTree);
        var instance = Object.Instantiate(Prefab(form), parent, false);
        // The same per-tree yaw as the Sitka forms.
        float turn = ((WoodlandSpruce.Variation(id) >> 8) & 255) / 255f;
        instance.transform.localRotation = Quaternion.Euler(0, turn * 360f, 0);
        return instance;
    }
}
