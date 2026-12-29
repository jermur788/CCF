using System.Collections.Generic;
using UnityEngine;

// A lower stem is drawn once, as a child of its fitted tree. No physics,
// growth records, aim targets or update loop. The next walk plants a new
// snapshot, so a harvested tree has only its separate stump.
internal static class RackDeadBranches
{
    // The highest Crop and Fell patches end at 2.14 m. Reserve space below
    // even the drooping tips, independently of whether a mark is present yet.
    internal const float ClearBole = 2.3f;
    const int Variants = 8;
    static readonly Dictionary<(int whorls, int variant), Mesh> shapes = new();
    static Material deadwood;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ClearCache()
    {
        foreach (var mesh in shapes.Values)
            if (mesh) Object.Destroy(mesh);
        shapes.Clear();
        deadwood = null;
    }

    // The last Crown submesh on these conifers is the green foliage. Its
    // lowest spray includes the form's actual droop and live crown ratio.
    internal static float CrownBase(WoodlandSpruce tree)
    {
        var crown = tree.transform.Find("Crown").GetComponent<MeshFilter>().sharedMesh;
        var leaves = crown.GetSubMesh(crown.subMeshCount - 1).bounds;
        return (leaves.size.y > 0 ? leaves : crown.bounds).min.y * tree.transform.localScale.y;
    }

    internal static void Attach(WoodlandSpruce tree, string id, string form, float dbhCm, bool pruned)
    {
        if (!tree || form == null) return;
        bool pine = form is "PineInterior" or "PineEdge" or "PineOpen";
        if (!pine && form is not ("CropInterior" or "CropInteriorB" or "CropReleased" or
            "Habitat" or "BrokenTop" or "Forked" or "ForkedB" or "Wolf" or "CoarseWolf" or "YoungSitkaPole")) return;

        if (!deadwood)
        {
            // The workshop bark already has its normal map, 0.15 smoothness,
            // nonmetallic URP lighting and instancing enabled.
            var spruce = Resources.Load<GameObject>("SitkaB11/SitkaCropInterior");
            deadwood = spruce.transform.Find("Trunk").GetComponent<MeshRenderer>().sharedMaterials[1];
        }
        if (pruned)
        {
            // B11 also carries older dead stubs in a dedicated material slot.
            // Suppress that slot alone, keeping bark, live limbs and fractures.
            var trunk = tree.transform.Find("Trunk").GetComponent<MeshRenderer>();
            int slot = System.Array.IndexOf(trunk.sharedMaterials, deadwood);
            if (slot >= 0)
            {
                var block = new MaterialPropertyBlock();
                trunk.GetPropertyBlock(block);
                var style = block.GetVector("_TreeData");
                style.x = -style.x;
                block.SetVector("_TreeData", style);
                trunk.SetPropertyBlock(block, slot);
            }
            return;
        }

        uint seed = WoodlandSpruce.Variation(id + "/deadwood");
        float Unit(int shift) => ((seed >> shift) & 255) / 255f;
        Vector3 scale = tree.transform.localScale;
        float height = tree.sourceHeight * scale.y;
        float crown = CrownBase(tree);
        // Keep the entire attachment on the single bole below each B11 fork.
        float top = form switch {
            "Forked" => Mathf.Min(crown, 3.65f * scale.y),
            "ForkedB" => Mathf.Min(crown, 3.35f * scale.y),
            _ => crown
        };
        top -= .07f + .13f * Unit(8);
        float bottom = ClearBole + .24f * Unit(16);
        if (top - bottom < .5f) return;

        float crownRatio = 1 - crown / height;
        float width = Mathf.Clamp(.52f + dbhCm * .021f, .68f, 1.28f) * Mathf.Lerp(.86f, 1.16f, Unit(0));
        width *= Mathf.Lerp(.89f, 1.08f, Mathf.InverseLerp(.4f, .75f, crownRatio));
        width = Mathf.Min(width, tree.sourceRadius * scale.x * .66f);
        float span = Mathf.Min(7.5f, top - bottom);
        int whorls = pine ? 0 : span switch
        {
            < 1.5f => 2,
            < 3 => 4,
            < 5.3f => 7,
            _ => 10
        };
        int variant = (int)(seed >> 24) % Variants;
        if (!shapes.TryGetValue((whorls, variant), out Mesh mesh) || !mesh)
            shapes[(whorls, variant)] = mesh = RackBranchMesh.Build(whorls, variant);

        float vertical = span / mesh.bounds.size.y;
        if (pine) vertical = Mathf.Min(width, vertical);
        // A swept trunk needs its actual bark axis above the soil pivot.
        Vector3 origin = Vector3.up * ((top - mesh.bounds.max.y * vertical) / scale.y);
        if (pine || form == "CoarseWolf")
        {
            var profile = tree.GetComponent<RackBroadleafStem>();
            // The picking profiles stop at 7 m or below. The narrow interior
            // model bends back towards the pivot at its 12.6 m crown base.
            origin.x = form == "PineInterior" ? .018f : profile.centreX.Evaluate(origin.y);
            origin.z = form == "PineInterior" ? -.04f : profile.centreZ.Evaluate(origin.y);
            float fit = dbhCm * .01f / tree.stemDiameter.Evaluate(1.3f / scale.y) / scale.x;
            origin = RackPaintMarks.FitStem(origin, fit);
        }

        // The dead lower crown shares the green crown's axes and lifetime.
        // Crown parts are airborne. Only the trunk has a ground-contact edge.
        var holder = new GameObject("Dead Crown");
        holder.transform.SetParent(tree.transform.Find("Crown"), false);
        holder.transform.localPosition = origin;
        holder.transform.localRotation = Quaternion.Euler(0, Unit(4) * 360, 0);
        // Cancel the prefab fit so the twig spread and clearance stay in metres.
        holder.transform.localScale = new Vector3(width / scale.x, vertical / scale.y, width / scale.z);
        holder.AddComponent<MeshFilter>().sharedMesh = mesh;
        var wood = holder.AddComponent<MeshRenderer>();
        wood.sharedMaterial = deadwood;
        WoodlandSpruce.StyleExisting(wood, id);
    }
}
