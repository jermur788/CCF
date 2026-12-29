using UnityEngine;

// Disposable display-only comparison helper: renders TreeGen v2.24.0 pilot European beech
// (seeds 334 and 335) on even racks (Rack 2, 4, 6...) while leaving odd racks (Rack 1, 3, 5...)
// and all other species on their original CCF models.
internal static class RackTreeGenBeech
{
    const string Resource334 = "TempBeechComparison/european-beech-334";
    const string Resource335 = "TempBeechComparison/european-beech-335";
    const float Height334 = 24.07574f, Radius334 = 8.48473f;
    const float Height335 = 23.28039f, Radius335 = 8.26269f;

    static GameObject prefab334, prefab335;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ClearCache()
    {
        prefab334 = null;
        prefab335 = null;
    }

    public static bool Shows(string species, int rackOneBased, bool living) =>
        living && species == "beech" && rackOneBased > 0 && rackOneBased % 2 == 0;

    public static GameObject Create(string id, float heightM, float radiusM, Transform parent, out string form)
    {
        bool use335 = (WoodlandSpruce.Variation(id + "/treegen") & 1u) == 1u;
        GameObject prefab;
        float sourceHeight, sourceRadius;
        if (use335)
        {
            prefab335 ??= Resources.Load<GameObject>(Resource335);
            prefab = prefab335;
            sourceHeight = Height335;
            sourceRadius = Radius335;
            form = "TreeGenBeech335";
        }
        else
        {
            prefab334 ??= Resources.Load<GameObject>(Resource334);
            prefab = prefab334;
            sourceHeight = Height334;
            sourceRadius = Radius334;
            form = "TreeGenBeech334";
        }

        var instance = Object.Instantiate(prefab, parent, false);
        // Disable imported child colliders so RackStand's trunk CapsuleCollider handles
        // walking collision, aiming, inspection, and marking identically to original CCF stems.
        foreach (var collider in instance.GetComponentsInChildren<Collider>(true))
            collider.enabled = false;

        float scaleY = Mathf.Max(0.001f, heightM / sourceHeight);
        float scaleXZ = Mathf.Max(0.001f, radiusM / sourceRadius);
        instance.transform.localScale = new Vector3(scaleXZ, scaleY, scaleXZ);

        float turn = ((WoodlandSpruce.Variation(id) >> 8) & 255) / 255f;
        instance.transform.localRotation = Quaternion.Euler(0, turn * 360f, 0);
        return instance;
    }
}
