using System.Collections.Generic;
using UnityEngine;

// A ground-pivoted display inside the existing plantation visual. The physical
// trunk, branch records, pruning history and save data stay on the original tree.
public sealed class WoodlandSpruce : MonoBehaviour
{
    public float sourceHeight, sourceRadius;
    public AnimationCurve stemDiameter;
    public Renderer[] parts;

    static readonly int TreeData = Shader.PropertyToID("_TreeData");
    static readonly List<Vector3> Track = new List<Vector3>();
    static int trackVersion = -1;
    static float halfWidth;
    static readonly WoodlandSpruce[] Forms = new WoodlandSpruce[3];
    static MaterialPropertyBlock parameters;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ClearCache()
    {
        trackVersion = -1;
        Track.Clear();
        System.Array.Clear(Forms, 0, Forms.Length);
        parameters = null;
    }

    static uint Variation(string id)
    {
        uint value = 2166136261u;
        foreach (char c in id ?? string.Empty) value = unchecked((value ^ c) * 16777619u);
        value = unchecked((value ^ (value >> 16)) * 0x7feb352du);
        return value ^ (value >> 15);
    }

    // Orient the longer side of an edge crown towards the road or property
    // opening. Read the actual plank positions once per approach revision.
    static Vector3 OpenSide(Transform tree)
    {
        if (trackVersion != StandApproachPath.Version)
        {
            trackVersion = StandApproachPath.Version;
            Track.Clear();
            halfWidth = 0;
            foreach (var root in tree.gameObject.scene.GetRootGameObjects())
            {
                if (root.name == "Ground") halfWidth = root.transform.lossyScale.x * .5f;
                if (root.name.StartsWith("Dirt Path ", System.StringComparison.Ordinal))
                    Track.Add(root.transform.position);
                if (root.name == "Stand Approach" && root.activeSelf)
                    foreach (Transform child in root.transform)
                        if (child.name.StartsWith("Dirt Path ", System.StringComparison.Ordinal))
                            Track.Add(child.position);
            }
        }

        Vector3 p = tree.position;
        Vector3 best = Vector3.zero;
        float distance = 3.4f * 3.4f;
        void Consider(float x, float z)
        {
            Vector3 delta = new Vector3(x - p.x, 0, z - p.z);
            if (delta.sqrMagnitude >= distance) return;
            distance = delta.sqrMagnitude;
            best = delta;
        }

        foreach (Vector3 point in Track) Consider(point.x, point.z);
        if (halfWidth > 0)
        {
            Consider(Mathf.Sign(p.x) * halfWidth, p.z);
            Consider(p.x, Mathf.Sign(p.z) * halfWidth);
        }
        if (halfWidth == StandGeometryModel.StandSizeMeters(StandGeometryModel.Enlarged80) * .5f)
        {
            Consider(ScenarioOneHeadlandGeometry.HeadlandX, Mathf.Clamp(p.z,
                ScenarioOneHeadlandGeometry.SouthZ, ScenarioOneHeadlandGeometry.NorthZ));
            Consider(Mathf.Clamp(p.x, ScenarioOneHeadlandGeometry.HeadlandX, ScenarioOneHeadlandGeometry.PathX),
                ScenarioOneHeadlandGeometry.FeederZ);
        }
        return best;
    }

    public static WoodlandSpruce Create(ForestTree tree, Transform parent)
    {
        uint seed = Variation(tree.TreeId);
        Vector3 opening = OpenSide(tree.transform);
        int roll = (int)(seed % 100);
        // Keep clear boles common even at the verge. Low skirts on every
        // neighbour would hide the trunks from the walking camera.
        int form = opening == Vector3.zero ? (roll < 5 ? 1 : 0) : (roll < 4 ? 2 : roll < 35 ? 1 : 0);
        if (Forms[form] == null)
        {
            string name = form == 0 ? "Interior" : form == 1 ? "Edge" : "Open";
            Forms[form] = Resources.Load<GameObject>("Woodland/Sitka" + name).GetComponent<WoodlandSpruce>();
        }

        var instance = Instantiate(Forms[form], parent, false);
        float turn = ((seed >> 8) & 255) / 255f;
        float yaw = form == 1 && opening != Vector3.zero
            ? Mathf.Atan2(-opening.z, opening.x) * Mathf.Rad2Deg + (turn - .5f) * 44f
            : turn * 360f;
        instance.transform.localRotation = Quaternion.Euler(0, yaw, 0);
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

    public void Fit(ForestTree tree, float parentScale)
    {
        float height = tree.Height / sourceHeight;
        float crown = Mathf.Max(.001f, tree.CrownRadius / sourceRadius);
        transform.localScale = new Vector3(crown, height, crown) / parentScale;
        // DBH is measured at 1.3 m in world space. A short tree intersects a
        // higher (narrower) ring of the workshop bole than a tall tree does.
        float stem = tree.Diameter * .01f / stemDiameter.Evaluate(1.3f / height);
        SetStyle(tree.TreeId, stem / crown);
        foreach (Renderer part in parts) part.SetPropertyBlock(parameters);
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
