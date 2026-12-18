using System.Collections.Generic;
using UnityEngine;

// Display only: which of eight single-tier Sitka workshop forms stands for a
// living Sitka in the live rack walk. Management sends no stem-form, damage or
// role field. Its crop and habitat flags are marks the player can change in this
// walk, so they do not choose a form: a tree never changes shape because it was
// marked. The pick comes from the tree ID alone. These forms are visual cues
// only; none of them carries a timber grade or habitat value.
internal static class RackSitkaForms
{
    // Wolf and released-crop crowns grow with open space on one side. They stand
    // only within this distance of the stand's outer boundary, never in the
    // closed interior.
    public const float EdgeBandM = 4f;

    // Shares out of 100. A visual calibration for readability, not stand statistics.
    // The workshop's basal-sweep form is not used: its curved butt leaves the
    // straight trunk collider and mark band beside the visible wood.
    static readonly (string form, int share)[] Interior = {
        ("CropInterior", 35), ("CropInteriorB", 29), ("Forked", 12),
        ("ForkedB", 9), ("BrokenTop", 6), ("Habitat", 9) };
    static readonly (string form, int share)[] Edge = {
        ("CropReleased", 40), ("Wolf", 30), ("CropInterior", 30) };

    static readonly Dictionary<string, WoodlandSpruce> prefabs = new();

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ClearCache() => prefabs.Clear();

    public static string Pick(string id, bool edge)
    {
        // A separate hash from the yaw and tone, so the form does not follow them.
        int bucket = (int)(WoodlandSpruce.Variation(id + "/form") % 100u);
        foreach (var (form, share) in edge ? Edge : Interior)
        {
            if (bucket < share) return form;
            bucket -= share;
        }
        return "CropInterior";
    }

    public static WoodlandSpruce Create(string id, Transform parent, bool edge, out string form)
    {
        form = Pick(id, edge);
        if (!prefabs.TryGetValue(form, out WoodlandSpruce prefab))
        {
            prefab = Resources.Load<GameObject>("SitkaB11/Sitka" + form).GetComponent<WoodlandSpruce>();
            prefabs.Add(form, prefab);
        }
        var instance = Object.Instantiate(prefab, parent, false);
        // The same per-tree yaw as the B10 interior model.
        float turn = ((WoodlandSpruce.Variation(id) >> 8) & 255) / 255f;
        instance.transform.localRotation = Quaternion.Euler(0, turn * 360f, 0);
        return instance;
    }
}
