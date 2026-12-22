using System.Collections.Generic;
using UnityEngine;

// Display only. Choose once from the walk snapshot. Confirmed marks only change the band.
internal static class RackSitkaForms
{
    // Shares out of 100 among unmarked interior Sitkas. The last nine buckets
    // now use clean stems so the other B13 interior picks stay stable.
    static readonly (string form, int share)[] Interior = {
        ("CropInterior", 35), ("CropInteriorB", 29), ("Forked", 12),
        ("ForkedB", 9), ("BrokenTop", 6), ("CropInterior", 9) };

    static readonly Dictionary<string, WoodlandSpruce> prefabs = new();

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ClearCache() => prefabs.Clear();

    internal static string Pick(string id, bool habitatTree, bool cropTree, string visualForm)
    {
        // Only a missing field means the older snapshot contract. Never load a
        // resource path supplied by the bridge or infer a new form from paint.
        if (visualForm != null)
            return visualForm switch {
                "CropInterior" or "CropInteriorB" or "CropReleased" or "Wolf" or
                "Forked" or "ForkedB" or "BrokenTop" or "Habitat" => visualForm,
                _ => throw new System.FormatException()
            };
        if (habitatTree) return "Habitat";
        if (cropTree) return "CropInterior";

        // Match view25d geometry.js visualHash and the Sitka manifest. Rack
        // geometry affects facing there, not which trees get edge/open crowns.
        // WoodlandSpruce.Variation adds a final mix that visualHash omits.
        uint hash = 2166136261u;
        foreach (char c in id) hash = unchecked((hash ^ c) * 16777619u);
        switch (hash % 3u)
        {
            case 1: return "CropReleased"; // dominant -> edge
            case 2: return "Wolf";         // suppressed -> open
        }

        // A separate hash from the yaw and tone, so the form does not follow them.
        int bucket = (int)(WoodlandSpruce.Variation(id + "/form") % 100u);
        foreach (var (form, share) in Interior)
        {
            if (bucket < share) return form;
            bucket -= share;
        }
        return "CropInterior";
    }

    // The engine sends Wolf only for a tree it assessed as coarse branched, and
    // Forked or ForkedB only for a forked stem. Those take the two defect
    // models, whose fault reads from the ground. A form guessed from the ID (an
    // older snapshot) says nothing about defects, so it keeps its B11 model.
    internal static string Model(string form, bool fromEngine)
    {
        if (fromEngine && form == "Wolf") return "SitkaDefects/SitkaCoarseWolf";
        if (fromEngine && form is ("Forked" or "ForkedB")) return "SitkaDefects/SitkaLowFork";
        return "SitkaB11/Sitka" + form;
    }

    public static WoodlandSpruce Create(string id, Transform parent, bool habitatTree, bool cropTree, string visualForm, out string form)
    {
        string model = Model(Pick(id, habitatTree, cropTree, visualForm), visualForm != null);
        form = model.Substring(model.LastIndexOf('/') + "/Sitka".Length);
        if (!prefabs.TryGetValue(model, out WoodlandSpruce prefab))
        {
            prefab = Resources.Load<GameObject>(model).GetComponent<WoodlandSpruce>();
            prefabs.Add(model, prefab);
        }
        var instance = Object.Instantiate(prefab, parent, false);
        // The same per-tree yaw as the B10 interior model.
        float turn = ((WoodlandSpruce.Variation(id) >> 8) & 255) / 255f;
        instance.transform.localRotation = Quaternion.Euler(0, turn * 360f, 0);
        return instance;
    }
}
