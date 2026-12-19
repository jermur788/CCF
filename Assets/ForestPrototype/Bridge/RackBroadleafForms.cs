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

    // An unmarked stem only takes a form whose trunk, scaled to this stem, can
    // carry a later Crop, Fell or Habitat band at least 0.9 m up, on bark and
    // clear under its own leaves. A wolf oak's trunk ends just under its low
    // crown, so an oak below about 8.5 m cannot be a wolf; a wolf beech's
    // leaves hang to under a quarter of its height, so neither can a beech
    // below about 5 m (natural regeneration joins the walk at about 3.5 m).
    // They take the next form in the list instead. Crop and Habitat forms
    // follow the management role; at 3.5 m their bands still sit 0.9 m up or higher.
    // A forked stem stays forked at every height: its band always goes under
    // the crotch, which is lower than its leaves, even below 0.9 m on a young tree.

    static readonly Dictionary<string, WoodlandSpruce> prefabs = new();

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ClearCache() => prefabs.Clear();

    // Planted trees keep their existing display, as do their shelters.
    public static bool Shows(string species, string id) =>
        (species == "sessile-oak" || species == "beech") && !id.StartsWith("PL-", StringComparison.Ordinal);

    static WoodlandSpruce Prefab(string form)
    {
        if (!prefabs.TryGetValue(form, out WoodlandSpruce prefab))
        {
            prefab = Resources.Load<GameObject>("OakBeechP5/" + form).GetComponent<WoodlandSpruce>();
            prefabs.Add(form, prefab);
        }
        return prefab;
    }

    // Model heights scale with the stem (WoodlandSpruce.Fit), so the top of the
    // trunk, where paint stops, and the lowest leaf scale by height / sourceHeight.
    // Only CPU-side mesh bounds are used, never a GPU readback, so every machine
    // picks the same form whether or not readback works. For the unmarked oak
    // forms the trunk mesh's top is its main piece's top; beech trunk meshes
    // reach higher twigs, but their leaves always set the limit first.
    static bool Readable(string form, float height)
    {
        // A forked stem stays forked at every height: its band goes under the crotch.
        if (form.EndsWith("Forked", StringComparison.Ordinal)) return true;
        var prefab = Prefab(form);
        float top = prefab.transform.Find("Trunk").GetComponent<MeshFilter>().sharedMesh.bounds.max.y;
        float scale = height / prefab.sourceHeight;
        float leaves = RackPaintMarks.LowestLeaf(prefab.transform, prefab.transform);
        return Mathf.Min(RackPaintMarks.HighestMark(top * scale), RackPaintMarks.BelowLeaves(leaves * scale))
            >= RackPaintMarks.ReadableMark;
    }

    static string Pick(string prefix, string id, float height, bool habitatTree, bool cropTree)
    {
        bool oak = prefix == "Oak";
        // A separate hash from the yaw and tone, so the form does not follow them.
        uint hash = WoodlandSpruce.Variation(id + "/form");
        bool other = ((hash >> 16) & 1) == 1;
        if (habitatTree) return other ? "HabitatBroken" : oak ? "HabitatCavity" : "HabitatRotFungi";
        if (cropTree) return other ? "CropB" : "CropA";
        int bucket = (int)(hash % 100u), first = 0;
        while (bucket >= Unmarked[first].share) bucket -= Unmarked[first++].share;
        for (int i = 0; i < Unmarked.Length; i++)
        {
            string form = Unmarked[(first + i) % Unmarked.Length].form;
            if (Readable(prefix + form, height)) return form;
        }
        return "CropA";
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
