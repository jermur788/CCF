using UnityEngine;

// A ground-pivoted display inside the existing plantation visual. The physical
// trunk, branch records, pruning history and save data stay on the original tree.
public sealed class WoodlandSpruce : MonoBehaviour
{
    public float sourceHeight, sourceRadius;
    public AnimationCurve stemDiameter;
    public Renderer[] parts;
    // The bark map has a set place for its roots, plates or cavity, so it must not slide up the stem.
    public bool fixedBark;

    static readonly int TreeData = Shader.PropertyToID("_TreeData"), RootSlope = Shader.PropertyToID("_RootSlope");
    static WoodlandSpruce interior;
    static MaterialPropertyBlock parameters;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ClearCache()
    {
        interior = null;
        parameters = null;
    }

    internal static uint Variation(string id)
    {
        uint value = 2166136261u;
        foreach (char c in id ?? string.Empty) value = unchecked((value ^ c) * 16777619u);
        value = unchecked((value ^ (value >> 16)) * 0x7feb352du);
        return value ^ (value >> 15);
    }

    public static WoodlandSpruce Create(ForestTree tree, Transform parent) => Create(tree.TreeId, parent);

    // All three distances belong to this same prefab, including after reload.
    public static WoodlandSpruce Create(string id, Transform parent)
    {
        if (!interior)
            interior = Resources.Load<GameObject>("Woodland/SitkaInterior").GetComponent<WoodlandSpruce>();
        var instance = Instantiate(interior, parent, false);
        float turn = ((Variation(id) >> 8) & 255) / 255f;
        instance.transform.localRotation = Quaternion.Euler(0, turn * 360f, 0);
        return instance;
    }

    public void BindLowWood(Renderer wood)
    {
        // These are already in the plantation model's metres. No stem fit or
        // crown yaw is applied, so the limbs coincide with the movement data.
        wood.sharedMaterial = parts[0].sharedMaterial;
        parameters ??= new MaterialPropertyBlock();
        parameters.SetVector(TreeData, new Vector4(1, .26f, .4f, .02f));
        wood.SetPropertyBlock(parameters);
    }

    public void Fit(ForestTree tree, float parentScale) =>
        Fit(tree.TreeId, tree.Height, tree.CrownRadius, tree.Diameter, parentScale);

    public void Fit(string id, float heightM, float radiusM, float dbhCm, float parentScale)
    {
        float height = heightM / sourceHeight;
        float crown = Mathf.Max(.001f, radiusM / sourceRadius);
        transform.localScale = new Vector3(crown, height, crown) / parentScale;
        // DBH is measured at 1.3 m in world space. A short tree intersects a
        // higher (narrower) ring of the workshop bole than a tall tree does.
        float stem = dbhCm * .01f / stemDiameter.Evaluate(1.3f / height);
        SetStyle(id, stem / crown);
        if (fixedBark)
        {
            var style = parameters.GetVector(TreeData);
            style.z = 0;
            parameters.SetVector(TreeData, style);
        }
        foreach (Renderer part in parts) part.SetPropertyBlock(parameters);
    }

    // Lets the root flare follow a hill: metres of rise per metre east and north. Call after Fit. The shader does the
    // bending, below 0.8 m only, so the trunk stays plumb and marks keep their height.
    internal void Root(Vector2 slope)
    {
        var block = new MaterialPropertyBlock();
        foreach (Renderer part in parts)
        {
            if (!part.name.Contains("Trunk")) continue;
            part.GetPropertyBlock(block);
            block.SetVector(RootSlope, slope);
            part.SetPropertyBlock(block);
        }
    }

    // Later-stage and pruned displays retain their recorded shape. Reuse
    // the same per-tree shift and exposure without fitting their vertices.
    public static void StyleExisting(Renderer part, string id, int material = -1, float exposure = 1f)
    {
        SetStyle(id, 1, exposure);
        if (material < 0) part.SetPropertyBlock(parameters);
        else part.SetPropertyBlock(parameters, material);
    }

    static void SetStyle(string id, float fit, float exposure = 1f)
    {
        uint seed = Variation(id);
        float light = .88f + ((seed >> 16) & 255) * (.24f / 255f);
        float offset = (seed & 255) / 255f;
        float warmth = (seed >> 24) * (.13f / 255f) - .065f;
        parameters ??= new MaterialPropertyBlock();
        parameters.SetVector(TreeData, new Vector4(fit, light * exposure, offset, warmth));
    }
}
