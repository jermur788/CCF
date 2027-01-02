using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

// Both FBXs are in metres, upright, with the origin at the root collar.
// Instantiate the hierarchy so the meshes and the opaque material stay shared.
internal static class RackPlantingStock
{
    const float Scale = 1f;
    const float NurseryM = .6f;
    const float InLeafM = .9f;

    internal static bool Matches(string species, float height = NurseryM) =>
        species is "beech" or "sessile-oak" && height < InLeafM;

    internal static GameObject Create(string species, Transform parent, bool bareRoots = false)
    {
        string name = species == "beech" ? "Beech" : "Oak";
        var plant = Object.Instantiate(Resources.Load<GameObject>("Planting/Stock/fbx/" + name), parent, false);
        plant.transform.localScale = Vector3.one * Scale;
        var bark = Resources.Load<Material>("Planting/Stock/" + name);
        foreach (var part in plant.GetComponentsInChildren<MeshRenderer>())
        {
            part.sharedMaterial = bark;
            part.shadowCastingMode = ShadowCastingMode.Off;
            if (part.name.EndsWith("_Roots")) part.gameObject.SetActive(bareRoots);
        }
        return plant;
    }

    internal static float Seat(GameObject plant, bool sheltered, float height = NurseryM)
    {
        // The held-tool shader reads this flag for world depth. A material
        // property block breaks SRP batching and loses the sky reflection.
        plant.GetComponentInChildren<MeshRenderer>().SetShaderUserValue(1);
        var stem = plant.GetComponentInChildren<MeshFilter>().sharedMesh.bounds;
        float nominal = stem.size.y * Scale;
        // Match the supplied stock at planting, then meet the leafy model at
        // exactly its engine height. Browsing below nursery size scales down.
        float shown = height < NurseryM ? nominal * height / NurseryM :
            Mathf.Lerp(nominal, InLeafM, Mathf.InverseLerp(NurseryM, InLeafM, height));
        float scale = shown / stem.size.y;
        float width = scale;
        if (sheltered)
        {
            // The crown is off-centre. Fit even the furthest corner inside
            // the tube at every yaw, leaving the vertical scale untouched.
            float x = Mathf.Abs(stem.center.x) + stem.extents.x;
            float z = Mathf.Abs(stem.center.z) + stem.extents.z;
            width = Mathf.Min(width, .05f / Mathf.Sqrt(x * x + z * z));
        }
        plant.transform.localScale = new Vector3(width, scale, width);
        return shown;
    }
}
