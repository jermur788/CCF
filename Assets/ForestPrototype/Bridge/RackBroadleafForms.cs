using System;
using System.Collections.Generic;
using UnityEngine;
using Object = UnityEngine.Object;

// Display only. Established sessile oak and European beech take one of seven
// workshop forms each. Choose once from the walk snapshot. Staged marks only change the paint.
internal static class RackBroadleafForms
{
    // Shares out of 100 among unmarked stems. The snapshot carries no stem-form
    // or defect traits, so forked, swept and wolf forms are deterministic
    // display variety, not engine data. Cavities, rot pockets and broken crowns
    // stay with Habitat trees so they always match a management role.
    static readonly (string form, int share)[] Unmarked = {
        ("CropA", 30), ("CropB", 25), ("Forked", 17), ("Swept", 16), ("Wolf", 12) };

    static readonly Dictionary<string, WoodlandSpruce> prefabs = new();

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ClearCache() => prefabs.Clear();

    // Planted trees keep their existing display, as do their shelters.
    public static bool Shows(string species, string id) =>
        (species == "sessile-oak" || species == "beech") && !id.StartsWith("PL-", StringComparison.Ordinal);

    static string Pick(bool oak, string id, bool habitatTree, bool cropTree)
    {
        // A separate hash from the yaw and tone, so the form does not follow them.
        uint hash = WoodlandSpruce.Variation(id + "/form");
        bool other = ((hash >> 16) & 1) == 1;
        if (habitatTree) return other ? "HabitatBroken" : oak ? "HabitatCavity" : "HabitatRotFungi";
        if (cropTree) return other ? "CropB" : "CropA";
        int bucket = (int)(hash % 100u);
        foreach (var (form, share) in Unmarked)
        {
            if (bucket < share) return form;
            bucket -= share;
        }
        return "CropA";
    }

    public static WoodlandSpruce Create(string id, string species, Transform parent, bool habitatTree, bool cropTree,
        out string form)
    {
        string prefix = species == "sessile-oak" ? "Oak" : "Beech";
        form = prefix + Pick(prefix == "Oak", id, habitatTree, cropTree);
        if (!prefabs.TryGetValue(form, out WoodlandSpruce prefab))
        {
            prefab = Resources.Load<GameObject>("OakBeechP5/" + form).GetComponent<WoodlandSpruce>();
            prefabs.Add(form, prefab);
        }
        var instance = Object.Instantiate(prefab, parent, false);
        // The same per-tree yaw as the Sitka forms.
        float turn = ((WoodlandSpruce.Variation(id) >> 8) & 255) / 255f;
        instance.transform.localRotation = Quaternion.Euler(0, turn * 360f, 0);
        return instance;
    }
}
