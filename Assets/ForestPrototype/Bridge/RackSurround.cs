using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

// Only the shared far meshes. Never instantiate a tree, a collider or a
// component that could register an extra stem with the walk or its maps.
internal static class RackSurround
{
    internal static bool SitkaLed(List<RackUndergrowthSites.Trunk> trees)
    {
        int balance = 0;
        foreach (var tree in trees)
            if (tree.living) balance += tree.sitka ? 1 : -1;
        return balance > 0;
    }

    internal static void Plant(Rect bank, RackTerrain hills, float? gate)
    {
        var parent = new GameObject("Sitka surround").transform;
        var edge = Resources.Load<GameObject>("Woodland/SitkaEdge").GetComponent<WoodlandSpruce>();
        var open = Resources.Load<GameObject>("Woodland/SitkaOpen").GetComponent<WoodlandSpruce>();
        var interior = Resources.Load<GameObject>("Woodland/SitkaInterior").GetComponent<WoodlandSpruce>();
        int treeNumber = 0;
        var random = new System.Random(6149);
        float Range(float a, float b) => Mathf.Lerp(a, b, (float)random.NextDouble());

        foreach (var side in RackHedge.Sides(bank))
        for (int row = 0; row < 3; row++)
        {
            // Extend the outer rows round the corners. The gate keeps a clear
            // approach with a backdrop beyond it, even on an oblique view.
            float depth = 4.9f + row * 3.3f;
            for (float along = -depth + Range(0, 3); along < side.length + depth; along += Range(2.6f, 4))
            {
                var point = side.corner + side.along * along - side.inward * (depth + Range(-.65f, .65f));
                if (gate.HasValue && side.inward == Vector3.forward && row < 2 &&
                    Mathf.Abs(point.x - gate.Value) < RackHedge.GateHalfWidth + 3) continue;

                bool small = row == 0 && Range(0, 1) < .24f;
                var source = small ? open : row == 2 ? interior : Range(0, 1) < .48f ? open : edge;
                float height = small ? Range(4, 8) : Range(11, 17) + row * .7f;
                float radius = small ? Range(1.25f, 1.9f) : Range(2.15f, 2.85f);
                if (row > 0) radius *= 1.16f;
                point.y = RackGround.Pasture(bank, hills, point.x, point.z) - .08f;
                var turn = Quaternion.Euler(0, Range(0, 360), 0);
                float width = radius / source.sourceRadius;
                var scale = new Vector3(width, height / source.sourceHeight, width);
                var far = source.transform.Find("far");
                string id = "edge" + treeNumber++;
                float light = Range(.65f, .94f);
                foreach (Transform part in far)
                {
                    var copy = new GameObject("Edge " + part.name);
                    copy.transform.SetParent(parent, false);
                    copy.transform.SetPositionAndRotation(point, turn);
                    copy.transform.localScale = scale;
                    copy.AddComponent<MeshFilter>().sharedMesh = part.GetComponent<MeshFilter>().sharedMesh;
                    var renderer = copy.AddComponent<MeshRenderer>();
                    renderer.sharedMaterials = part.GetComponent<MeshRenderer>().sharedMaterials;
                    renderer.shadowCastingMode = ShadowCastingMode.Off;
                    WoodlandSpruce.StyleExisting(renderer, id, exposure: light);
                }
            }
        }
    }
}
