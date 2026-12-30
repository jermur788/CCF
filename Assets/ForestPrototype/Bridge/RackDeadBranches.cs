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
    static readonly Dictionary<(int whorls, int variant, int steps), Mesh> shapes = new();
    static readonly int PruneCut = Shader.PropertyToID("_PruneCut");
    static Material deadwood, filtered;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ClearCache()
    {
        foreach (var mesh in shapes.Values)
            if (mesh) Object.Destroy(mesh);
        shapes.Clear();
        if (filtered) Object.Destroy(filtered);
        filtered = deadwood = null;
    }

    // The last Crown submesh on these conifers is the green foliage. Its
    // lowest spray includes the form's actual droop and live crown ratio.
    internal static float CrownBase(WoodlandSpruce tree)
    {
        var crown = tree.transform.Find("Crown").GetComponent<MeshFilter>().sharedMesh;
        var leaves = crown.GetSubMesh(crown.subMeshCount - 1).bounds;
        return (leaves.size.y > 0 ? leaves : crown.bounds).min.y * tree.transform.localScale.y;
    }

    // A shared mesh keeps its original pose. Compare collars in mesh space
    // so drooping tips survive even when they hang below the cut.
    static void Prune(Renderer wood, float heightM, float localCut)
    {
        var block = new MaterialPropertyBlock();
        wood.GetPropertyBlock(block);
        block.SetVector(PruneCut, new Vector4(heightM, localCut, 0, 0));
        wood.SetPropertyBlock(block);
    }

    internal static void Attach(WoodlandSpruce tree, string id, string form, float dbhCm, float prunedHeightM)
    {
        if (!tree || form == null) return;
        bool pine = form is "PineInterior" or "PineEdge" or "PineOpen";
        if (!pine && form is not ("CropInterior" or "CropInteriorB" or "CropReleased" or
            "Habitat" or "BrokenTop" or "Forked" or "ForkedB" or "Wolf" or "CoarseWolf" or
            "GentleSweep" or "HeavySide" or "HighFork" or "YoungSitkaPole")) return;

        if (!deadwood)
        {
            // The workshop bark already has its normal map, 0.15 smoothness,
            // nonmetallic URP lighting and instancing enabled.
            var spruce = Resources.Load<GameObject>("SitkaB11/SitkaCropInterior");
            deadwood = spruce.transform.Find("Trunk").GetComponent<MeshRenderer>().sharedMaterials[1];
        }
        Vector3 scale = tree.transform.localScale;
        uint seed = WoodlandSpruce.Variation(id + "/deadwood");
        float Unit(int shift) => ((seed >> shift) & 255) / 255f;
        float height = tree.sourceHeight * scale.y;
        float crown = CrownBase(tree);
        float bottom = pine ? ClearBole + .24f * Unit(16) : 2.42f + .065f * Unit(16);
        float top = crown - (.07f + .13f * Unit(8));
        bool fork = form is "Forked" or "ForkedB";
        if (fork)
        {
            // The two workshop butts end at different model heights. Stay
            // below the split wherever the paint clearance permits it.
            bottom = 2.39f;
            top = Mathf.Min(top, (form == "Forked" ? 3.65f : 4.12f) * scale.y);
        }
        bool lowCrown = form is "CoarseWolf" or "Wolf" or "YoungSitkaPole";
        if (lowCrown) top = Mathf.Max(top, Mathf.Min(height - .4f, bottom + .8f));
        if (pine ? top - bottom < .5f : height < bottom + .4f) return;

        float crownRatio = 1 - crown / height;
        float width = Mathf.Clamp(.52f + dbhCm * .021f, .68f, 1.28f) * Mathf.Lerp(.86f, 1.16f, Unit(0));
        width *= Mathf.Lerp(.89f, 1.08f, Mathf.InverseLerp(.4f, .75f, crownRatio));
        width = Mathf.Min(width, tree.sourceRadius * scale.x * .66f);
        // Keep the workshop diameters in metres. A broad tree can carry
        // more wood, but must never stretch these limbs past their design size.
        if (!pine) width = Mathf.Clamp(width, .88f, 1);
        // Share sets in quarter-metre bands and leave space above the
        // last collar for its upward arch. Pines keep their old high pegs.
        float span = top - bottom;
        int steps = pine ? 0 : Mathf.Max(0, Mathf.FloorToInt((span - .22f) * 4));
        int whorls = pine ? 0 : steps switch
        {
            < 4 => 1,
            < 9 => 2,
            < 15 => 4,
            < 22 => 7,
            _ => 10
        };
        int variant = (int)(seed >> 24) % Variants;
        var key = (whorls, variant, steps);
        if (!shapes.TryGetValue(key, out Mesh mesh) || !mesh)
            shapes[key] = mesh = RackBranchMesh.Build(whorls, variant, steps * .25f);

        float vertical = pine ? Mathf.Min(width, Mathf.Min(7.5f, span) / mesh.bounds.size.y) : 1;
        float baseM = pine ? top - mesh.bounds.max.y * vertical : bottom;
        if (prunedHeightM >= baseM + mesh.bounds.max.y * vertical) return;
        // A swept trunk needs its actual bark axis above the soil pivot.
        Vector3 origin = Vector3.up * (baseM / scale.y);
        // Where the short Forked butt ends below paint, follow the centre
        // of its positive-X leader from the split to the first free ring.
        if (form == "Forked" && origin.y > 3.87f)
        {
            float fit = dbhCm * .01f / tree.stemDiameter.Evaluate(1.3f / scale.y) / scale.x;
            float offset = .07f + .35f * (origin.y - 3.87f);
            origin += RackPaintMarks.FitStem(new Vector3(offset, 0, offset * .25f), fit);
        }
        if (pine)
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
        if (form == "GentleSweep")
        {
            // Translate each entire limb by its own collar, including all
            // twigs and caps. Tilting the whole set cuts across the bow.
            var profile = tree.GetComponent<RackBroadleafStem>();
            mesh = profile.CopyForFit(mesh);
            var vertices = mesh.vertices;
            var collars = mesh.uv4;
            float fit = dbhCm * .01f / tree.stemDiameter.Evaluate(1.3f / scale.y) / scale.x;
            var toWood = holder.transform.worldToLocalMatrix * tree.transform.localToWorldMatrix;
            for (int i = 0; i < vertices.Length; i++)
            {
                float y = origin.y + collars[i].x * vertical / scale.y;
                Vector3 centre = new(profile.centreX.Evaluate(y), 0, profile.centreZ.Evaluate(y));
                vertices[i] += toWood.MultiplyVector(RackPaintMarks.FitStem(centre, fit));
            }
            mesh.vertices = vertices;
            mesh.RecalculateBounds();
        }
        holder.AddComponent<MeshFilter>().sharedMesh = mesh;
        var wood = holder.AddComponent<MeshRenderer>();
        // Guard the tiny projected silhouettes here, leaving the walk
        // camera, opaque pine pegs, scene materials and overlays alone.
        if (!pine && !filtered)
            filtered = new Material(deadwood)
            {
                shader = Resources.Load<Shader>("RackDeadwood"),
                name = "Filtered Sitka deadwood",
                renderQueue = 2950
            };
        wood.sharedMaterial = pine ? deadwood : filtered;
        WoodlandSpruce.StyleExisting(wood, id);
        if (prunedHeightM > 0)
            Prune(wood, prunedHeightM, (prunedHeightM - origin.y * scale.y) / vertical);
    }
}
