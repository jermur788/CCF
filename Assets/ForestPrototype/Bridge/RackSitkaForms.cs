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

    // Stand Map geometry.js uses the same independent roll. The walk also
    // has the assessment, so never contradict a recorded straight bole.
    internal static string WalkForm(string id, string form, string defect)
    {
        uint roll = WoodlandSpruce.Variation(id + "/subtle") % 100;
        return form switch {
            "CropReleased" when roll < 50 => "HeavySide",
            "CropInterior" or "CropInteriorB" when roll < 16 => "HeavySide",
            "CropInterior" when roll < 48 => "HighFork",
            "CropInteriorB" when roll < 48 && defect != "Straight bole" => "GentleSweep",
            _ => form
        };
    }

    internal static string Model(string form, bool fromEngine) =>
        fromEngine && form == "Wolf" ? "SitkaDefects/SitkaCoarseWolf" : "SitkaB11/Sitka" + form;

    public static WoodlandSpruce Create(string id, Transform parent, bool habitatTree, bool cropTree,
        string visualForm, out string form, string defect = null)
    {
        string pick = Pick(id, habitatTree, cropTree, visualForm);
        if (visualForm != null) pick = WalkForm(id, pick, defect);
        string model = Model(pick, visualForm != null);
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
