using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

// Display only. Where the visible trunk of an oak or beech variant stands.
// Swept and forked stems leave the soil pivot's axis, and thin young stems
// leave it by more than their own width, so a vertical capsule cannot follow
// them. The tree is aimed at and walked into through a collider made from its
// own visible trunk instead.
public sealed class RackBroadleafStem : MonoBehaviour
{
    // Centre of the main trunk's cross-section (model X and Z) by model height
    // in metres, measured from the bark when the model was imported. Kept as a
    // record of each form's lean; aiming uses the trunk itself.
    public AnimationCurve centreX, centreZ;

    // One GPU read per imported trunk mesh, shared by every tree of that form.
    static readonly Dictionary<Mesh, (Vector3[] points, int[] indices)> trunks = new();
    Mesh fitted;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ClearCache() => trunks.Clear();

    // Call after WoodlandSpruce.Fit. Returns a collider on the Trunk that matches
    // the drawn bark (the shader narrows the stem; this applies the same fit),
    // or null where the trunk cannot be read back from the GPU.
    public MeshCollider TrunkCollider()
    {
        var trunk = transform.Find("Trunk");
        var filter = trunk ? trunk.GetComponent<MeshFilter>() : null;
        if (!filter || !filter.sharedMesh || !SystemInfo.supportsAsyncGPUReadback) return null;
        if (!trunks.TryGetValue(filter.sharedMesh, out var source))
        {
            try { source = RackPaintMarks.Read(filter.sharedMesh, 0); }
            catch (System.InvalidOperationException) { return null; }
            trunks.Add(filter.sharedMesh, source);
        }

        var style = new MaterialPropertyBlock();
        filter.GetComponent<Renderer>().GetPropertyBlock(style);
        float fit = style.GetVector("_TreeData").x;
        var points = new Vector3[source.points.Length];
        for (int i = 0; i < points.Length; i++) points[i] = RackPaintMarks.FitStem(source.points[i], fit);
        fitted = new Mesh { name = "Aimed trunk", indexFormat = IndexFormat.UInt32 };
        fitted.vertices = points;
        fitted.triangles = source.indices;
        var collider = trunk.gameObject.AddComponent<MeshCollider>();
        collider.sharedMesh = fitted;
        return collider;
    }

    void OnDestroy()
    {
        if (fitted) Destroy(fitted);
    }
}
